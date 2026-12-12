import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {PuzzleLibrary,MemoryContentCache} from '../js/library.js';import {decodeChunk,sha256,validateCatalog,selectable,clueCount} from '../js/library-format.js';
import {parsePack} from '../js/engine/packfile.js';import {codeFor} from '../js/code.js';import {dailyPuzzle} from '../js/daily.js';import {openStore} from '../js/store.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),catalog=JSON.parse(read('packs/catalog.json'));
function fixture(){const calls=[],cache=new MemoryContentCache(),meta=new Map();let fail=false,corrupt=null;
 const fetchFn=async(path,options)=>{calls.push(path);if(fail&&!['puzzles/library-bootstrap-v1.json','puzzles/starter-v1.json'].includes(path))throw Error('offline');return new Response(path===corrupt?'corrupt':read(path));};
 const options={cache,fetchFn,store:{getMeta:async k=>meta.get(k),setMeta:async(k,v)=>meta.set(k,v)}};return{calls,cache,meta,options,offline:v=>fail=v,corrupt:v=>corrupt=v};}

test('catalog partitions distinct audited bases, meets all quotas, and Easy has 36+ givens except the explicit 32+ Challenging pool',async()=>{
 validateCatalog(catalog);const all=[],ids=new Set(),givens=new Set();
 for(const descriptor of [catalog.starter,...catalog.entries]){const rows=await decodeChunk(read(descriptor.url),descriptor);all.push(...rows);for(const p of rows){assert.ok(!ids.has(p.id));ids.add(p.id);assert.ok(!givens.has(p.givens));givens.add(p.givens);}}
 assert.equal(all.length,5149);assert.equal(catalog.entries.length,22);
 const banks=new Map([3,4].map(v=>[v,parsePack(read(`puzzles/pack-v${v}.txt`))])),audits=new Map([3,4].map(v=>[v,JSON.parse(read(`calibration/pack-se-v${v}.json`))]));
 const counts=[0,0,0,0,0,0];for(const p of all){const [version,index]=p.id.slice(1).split('-').map(Number),base=banks.get(version).puzzles[index-1];assert.equal(p.givens,base.givens);assert.equal(p.maxScore,base.maxScore);assert.equal(p.effort,base.effort);assert.equal(p.seScore,audits.get(version).ratings[p.givens]);const level=p.seScore<15?1:p.seScore<25?2:p.seScore<50?3:p.seScore<65?4:5;counts[level]++;if(level===1)assert.ok(clueCount(p)>=(catalog.entries.some(e=>e.challengeOnly&&e.bankVersion===version&&e.indices.includes(index-1))?32:36));}
 assert.deepEqual(counts.slice(1),[1065,750,1834,750,750]);const starter=await decodeChunk(read(catalog.starter.url),catalog.starter);assert.equal(starter.length,250);assert.ok(starter.filter(p=>p.seScore<15).every(p=>clueCount(p)>=40));
});

test('startup fetches only bootstrap, starter and challenge metadata, with all five levels usable offline',async()=>{
 const f=fixture(),library=await new PuzzleLibrary(f.options).init();assert.deepEqual(f.calls,['puzzles/library-bootstrap-v1.json','puzzles/starter-v1.json','puzzles/challenge-v1.json']);assert.equal(library.pack.puzzles.length,250);assert.deepEqual(Object.values(library.status().counts),[50,50,50,50,50]);assert.ok(library.pack.puzzles.every(p=>selectable(p)));
});

test('automatic reserves refill below 25 unplayed and manual download can target one level',async()=>{
 const f=fixture(),library=await new PuzzleLibrary(f.options).init();await library.start();assert.equal(library.resident.size,5);const before=f.calls.length;await library.start();assert.equal(f.calls.length,before,'no repeated catalog or pack request while reserves suffice');
 const easy=library.pack.puzzles.filter(p=>p.seScore<15);f.meta.set('playedPack',Object.fromEntries(easy.slice(0,-24).map(p=>[p.id,1])));await library.start();assert.equal([...library.resident.keys()].filter(id=>catalog.entries.find(e=>e.id===id).level===1).length,2);
 const other=fixture(),manual=await new PuzzleLibrary(other.options).init();await manual.start({force:true,level:2});assert.equal(manual.resident.size,1);assert.equal(manual.status().counts[1],50);assert.equal(manual.status().counts[2],300);
});

test('per-level eviction keeps two packs and leaves independent saved-game data intact',async()=>{
 const f=fixture(),library=await new PuzzleLibrary(f.options).init();f.meta.set('current',{puzzle:{id:'saved'},cells:[1,2,3]});
 for(let i=0;i<3;i++)await library.start({force:true,level:2});assert.equal(library.resident.size,2);assert.deepEqual(f.meta.get('current'),{puzzle:{id:'saved'},cells:[1,2,3]});
 const cached=await f.cache.entries();assert.equal(cached.filter(r=>catalog.entries.some(e=>e.url===r.key)).length,2);
});

test('downloads fail closed on corruption, and offline failures never remove starter puzzles',async()=>{
 const f=fixture(),library=await new PuzzleLibrary(f.options).init(),entry=catalog.entries[0];f.corrupt(entry.url);assert.equal(await library.loadEntry(entry),null);assert.equal(library.pack.puzzles.length,250);assert.equal(await f.cache.get(entry.url),null);
 f.corrupt(null);f.offline(true);await library.start({force:true});assert.equal(library.pack.puzzles.length,250);assert.equal(library.running,false);assert.ok(library.status().error);f.offline(false);await library.start({force:true});assert.equal(library.resident.size,5);
});

test('a stopped download cannot admit data and a restarted run is independent',async()=>{
 const f=fixture();let release,requested;const wait=new Promise(resolve=>requested=resolve);let first=true;
 const fetchFn=async(path,options)=>{if(path===catalog.entries[0].url&&first){first=false;requested();return new Promise((resolve,reject)=>{release=()=>resolve(new Response(read(path)));options.signal.addEventListener('abort',()=>reject(Error('aborted')));});}return f.options.fetchFn(path,options);};
 const library=await new PuzzleLibrary({...f.options,fetchFn}).init(),old=library.start();await wait;library.stop();const newer=library.start({force:true});release();await old;await newer;assert.equal(library.running,false);assert.equal(library.halted,false);assert.equal(library.resident.size,5);
});

test('legacy and current codes resolve online once, then cached packs work offline',async()=>{
 const f=fixture(),library=await new PuzzleLibrary(f.options).init();
 for(const version of [1,2]){const actual=await library.resolve(version,0),expected=parsePack(read(`puzzles/pack-v${version}.txt`)).puzzles[0];assert.equal(actual.givens,expected.givens);}
 const sparse=parsePack(read('puzzles/pack-v3.txt')).puzzles.find(p=>p.stars===1&&clueCount(p)<36);assert.equal((await library.resolve(3,Number(sparse.id.split('-')[1])-1)).givens,sparse.givens,'old sparse code still opens');
 f.offline(true);const offline=await new PuzzleLibrary(f.options).init();for(const version of [1,2])assert.ok(await offline.resolve(version,0));assert.ok(await offline.resolve(3,Number(sparse.id.split('-')[1])-1));
 const current=offline.starter.find(p=>p.id.startsWith('p4-'));assert.equal((await offline.resolve(4,Number(current.id.split('-')[1])-1)).givens,current.givens);
});

test('catalog identity changes and chunks with the wrong level are rejected',async()=>{
 const changed=structuredClone(catalog);changed.entries[0].sha256='0'.repeat(64);assert.throws(()=>validateCatalog(changed,catalog),/changed/);
 const external=structuredClone(catalog);external.entries[0].url='https://example.com/pack.json';assert.throws(()=>validateCatalog(external),/Invalid/);
 const e=catalog.entries[0],data=JSON.parse(read(e.url));data.puzzles[0][6]=74;const text=JSON.stringify(data);await assert.rejects(decodeChunk(text,{...e,bytes:new TextEncoder().encode(text).length,sha256:await sha256(text)}),/selection policy/);
});

test('legacy pinned daily printed codes need only immutable bank metadata, not the archive body',async()=>{
 const pack=parsePack(read('puzzles/pack-v1.txt')),store=await openStore({indexedDB:null}),p=await dailyPuzzle('2026-12-06',2,{pack,store});assert.equal(codeFor(p,{header:pack.header,puzzles:[]}),codeFor(p,pack));
});

test('global optional-data byte cap never evicts the separately cached starter bank',async()=>{
 const f=fixture(),library=await new PuzzleLibrary({...f.options,maxBytes:80000}).init();await library.start({force:true});assert.ok((await f.cache.entries()).reduce((n,e)=>n+e.bytes,0)<=80000);assert.equal(library.starter.length,250);assert.ok(library.pack.puzzles.length>=250);
});

test('storage write failures retain a bounded temporary reserve without breaking play',async()=>{
 const f=fixture();f.cache.put=async()=>{throw Error('quota');};const library=await new PuzzleLibrary(f.options).init();for(let i=0;i<3;i++)await library.start({force:true,level:2});assert.equal(library.resident.size,2);assert.ok(library.pack.puzzles.length>=250);assert.ok(library.lastError?.includes('storage'));
});

test('legacy archive pruning immediately refreshes resident view and counts',async()=>{
 const f=fixture(),library=await new PuzzleLibrary({...f.options,maxBytes:500000}).init();await library.start({force:true,level:2});assert.equal(library.pack.puzzles.length,500);
 await library.verifiedLegacy(3);assert.equal(library.resident.size,0);assert.equal(library.pack.puzzles.length,250);assert.equal(library.status().total,250);
});

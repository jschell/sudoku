import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {validateProfiles,matchesChallenge} from '../js/challenge.js';
import {easyTrace} from '../tools/challenge-trace.mjs';
import {randomTransform,applyTransform} from '../js/engine/transforms.js';import {rngFromString} from '../js/engine/prng.js';
import {PuzzleLibrary,MemoryContentCache} from '../js/library.js';import {PuzzleSource} from '../js/puzzles.js';import {openStore,normaliseSettings} from '../js/store.js';import {difficultyOf} from '../js/difficulty.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),catalog=JSON.parse(read('packs/catalog.json')),data=validateProfiles(JSON.parse(read('puzzles/challenge-v1.json'))),report=JSON.parse(read('calibration/challenge-v1.json'));
const all=[catalog.starter,...catalog.entries].flatMap(d=>JSON.parse(read(d.url)).puzzles.map(([v,i,givens,stars,maxScore,effort,seScore])=>({id:`p${v}-${i+1}`,givens,stars,maxScore,effort,seScore,challenge:data.profiles[`p${v}-${i+1}`]})));
async function library(preference='any'){
 const calls=[],cache=new MemoryContentCache(),store=await openStore({indexedDB:null});
 const l=await new PuzzleLibrary({cache,store,preference:()=>preference,fetchFn:async p=>{calls.push(p);return new Response(read(p));}}).init();return{l,calls,store,cache};
}
test('every selectable base has exactly one relative group; all groups preserve SE and Easy minimum',()=>{
 assert.equal(Object.keys(data.profiles).length,all.length);assert.deepEqual(new Set(report.puzzles.map(p=>p.id)),new Set(all.map(p=>p.id)));
 for(let level=1;level<=5;level++)for(const tier of ['gentle','standard','challenging']){const rows=all.filter(p=>difficultyOf(p)===level&&p.challenge===tier);assert.ok(rows.length>=200);if(level===1)assert.ok(rows.every(p=>p.seScore===12&&p.givens.replace(/\./g,'').length>=(tier==='challenging'?32:36)));}
 for(const row of report.puzzles)assert.equal(row.tier,data.profiles[row.id]);
 // Highest key in one group must not exceed the lowest in the next; ties stay together.
 const compare=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;};
 for(const groups of Object.values(report.summary)){assert.ok(compare(groups.gentle.maxKey,groups.standard.minKey)<0);assert.ok(compare(groups.standard.maxKey,groups.challenging.minKey)<0);}
});
test('Easy trace reproduces all published metrics and is invariant under shuffling',()=>{
 for(const row of report.puzzles.filter(p=>p.level===1)){const p=all.find(p=>p.id===row.id);assert.deepEqual(easyTrace(p.givens),row.metrics);}
 for(const tier of ['gentle','standard','challenging'])for(const p of all.filter(p=>difficultyOf(p)===1&&p.challenge===tier).slice(0,5)){
  const expected=easyTrace(p.givens);for(let n=0;n<3;n++)assert.deepEqual(easyTrace(applyTransform(randomTransform(rngFromString(`${tier}:${n}`)),p.givens)),expected);
 }
});
test('preference filters unplayed and replayed games without changing codes or difficulty',async()=>{
 const store=await openStore({indexedDB:null}),pack={puzzles:all},source=new PuzzleSource({pack,store,salt:'challenge'});
 for(let level=1;level<=5;level++)for(const preference of ['gentle','standard','challenging']){const p=await source.nextDifficulty(level,preference);assert.equal(p.challenge,preference);assert.equal(difficultyOf(p),level);}
 const pool=all.filter(p=>difficultyOf(p)===1&&p.challenge==='challenging').slice(0,1),replay=new PuzzleSource({pack:{puzzles:pool},store,salt:'replay'});await replay.nextDifficulty(1,'challenging');const p=await replay.nextDifficulty(1,'challenging');assert.equal(p.source,'shuffled');assert.equal(p.challenge,'challenging');
 assert.equal(await source.nextDifficulty(1,'missing'),null);
});
test('specific preferences never consume an unranked generated buffer or silently fall back',async()=>{
 const store=await openStore({indexedDB:null});const p=all.find(p=>difficultyOf(p)===1);await store.bufferPut({...p,id:'g-unranked',engineVersion:4,challenge:undefined});
 const source=new PuzzleSource({pack:{puzzles:[]},store,salt:'x',useGenerated:()=>true});assert.equal(await source.nextDifficulty(1,'challenging'),null);assert.equal((await store.bufferList()).length,1);
 assert.equal(normaliseSettings({challenge:'invalid'}).challenge,'any');assert.equal(normaliseSettings({challenge:'challenging'}).challenge,'challenging');assert.ok(matchesChallenge(p,'any'));
});
test('targeted downloads contain the requested group, survive offline restore, and refill by matching unplayed count',async()=>{
 const {l,cache,store}=await library('challenging');await l.start({force:true,level:1});const matching=l.pack.puzzles.filter(p=>difficultyOf(p)===1&&p.challenge==='challenging');assert.ok(matching.length>0);
 const first=l.resident.size;await store.setMeta('playedPack',Object.fromEntries(matching.map(p=>[p.id,1])));await l.start();assert.ok(l.resident.size>first);assert.ok(l.pack.puzzles.some(p=>p.challenge==='challenging'&&difficultyOf(p)===1&&!matching.some(x=>x.id===p.id)));
 const offline=await new PuzzleLibrary({cache,store,preference:()=> 'challenging',fetchFn:async p=>{if(p.startsWith('packs/'))throw Error('offline');return new Response(read(p));}}).init();assert.ok(offline.status().challengeCounts[1]>0);assert.equal(offline.starter.length,250);
});
test('profile updates reject changed identities, malformed tiers and integrity failures',async()=>{
 const changed=structuredClone(data);changed.profiles[all[0].id]='invalid';assert.throws(()=>validateProfiles(changed),/Invalid/);changed.profiles[all[0].id]=all[0].challenge==='gentle'?'challenging':'gentle';assert.throws(()=>validateProfiles(changed,data),/changed/);
 const {l}=await library();l.fetchFn=async p=>new Response(p===catalog.challenge.url?'corrupt':read(p));assert.equal(await l.refreshCatalog(),false);assert.equal(l.pack.puzzles.length,250);
});

test('32-given Easy expansion is exclusive to Challenging; Any and other groups retain 36',async()=>{
 const sparse=all.filter(p=>difficultyOf(p)===1&&p.givens.replace(/\./g,'').length<36);assert.equal(sparse.length,315);assert.ok(sparse.every(p=>p.challenge==='challenging'&&p.givens.replace(/\./g,'').length>=32));
 const store=await openStore({indexedDB:null}),source=new PuzzleSource({pack:{puzzles:sparse},store,salt:'sparse'});
 for(const tier of ['any','gentle','standard']){assert.equal(source.availableDifficulty(1,[],tier),false);assert.equal(await source.nextDifficulty(1,tier),null);}
 assert.equal((await source.nextDifficulty(1,'challenging')).challenge,'challenging');
 const {l,calls}=await library('challenging');await l.start({force:true,level:1});assert.ok(calls.some(p=>p.includes('b3-l1-challenging-')));
 for(const tier of ['any','gentle','standard']){const {l,calls}=await library(tier);await l.start({force:true,level:1});assert.ok(!calls.some(p=>p.includes('b3-l1-challenging-')));}
});

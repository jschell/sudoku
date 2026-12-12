// Optional puzzle content is kept outside the versioned application cache.
import {matchesChallenge,validateProfiles} from './challenge.js';
import {parsePack} from './engine/packfile.js';
import {difficultyOf} from './difficulty.js';
import {DATA_CACHE,decodeChunk,sha256,validateCatalog,selectable} from './library-format.js';
export {DATA_CACHE};
const baseURL=new URL('../',import.meta.url).href;
export class MemoryContentCache{
 constructor(){this.data=new Map();this.persistent=false;}
 async get(key){const row=this.data.get(key);if(row)row.used=Date.now();return row?.text??null;}
 async put(key,text){this.data.set(key,{text,bytes:new TextEncoder().encode(text).length,used:Date.now()});}
 async remove(key){this.data.delete(key);}
 async entries(){return [...this.data].map(([key,r])=>({key,bytes:r.bytes,used:r.used}));}
}
export class BrowserContentCache{
 constructor(cache,base=baseURL){this.cache=cache;this.base=base;this.persistent=true;}
 url(key){return new URL(key,this.base).href;}
 async get(key){const response=await this.cache.match(this.url(key));if(!response)return null;const text=await response.text();try{await this.put(key,text);}catch{}return text;}
 async put(key,text){await this.cache.put(this.url(key),new Response(text,{headers:{'Content-Type':'application/json','X-Sudoku-Bytes':String(new TextEncoder().encode(text).length),'X-Sudoku-Used':String(Date.now())}}));}
 async remove(key){await this.cache.delete(this.url(key));}
 async entries(){const out=[];for(const request of await this.cache.keys()){
  const path=new URL(request.url),base=new URL(this.base);if(path.origin!==base.origin||!path.pathname.startsWith(base.pathname))continue;
  const response=await this.cache.match(request),bytes=Number(response.headers.get('X-Sudoku-Bytes'))||new TextEncoder().encode(await response.clone().text()).length;
  out.push({key:path.pathname.slice(base.pathname.length),bytes,used:Number(response.headers.get('X-Sudoku-Used'))||0});
 }return out;}
}
export async function contentCache(){try{if(globalThis.caches)return new BrowserContentCache(await caches.open(DATA_CACHE));}catch{}return new MemoryContentCache();}
export class PuzzleLibrary{
 constructor({fetchFn=(...args)=>globalThis.fetch(...args),cache,store=null,canWrite=()=>true,onChange=()=>{},preference=()=> 'any',maxPerLevel=2,maxBytes=2*1024*1024,timeoutMs=8000}={}){
  Object.assign(this,{fetchFn,cache,store,canWrite,onChange,preference,maxPerLevel,maxBytes,timeoutMs});this.resident=new Map();this.inflight=new Map();this.controllers=new Set();this.downloaded=new Set();this.epoch=0;this.runId=0;this.running=false;this.halted=false;this.lastError=null;this.lastCatalogCheck=0;
 }
 async fetchText(url){const controller=new AbortController();this.controllers.add(controller);const timer=setTimeout(()=>controller.abort(),this.timeoutMs);
  try{const r=await this.fetchFn(url,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Puzzle download unavailable');return await r.text();}finally{clearTimeout(timer);this.controllers.delete(controller);}
 }
 async init(){
  const r=await this.fetchFn('puzzles/library-bootstrap-v1.json');if(!r.ok)throw Error('Starter catalog unavailable');this.bootstrap=validateCatalog(await r.json());this.catalog=this.bootstrap;
  try{const stored=await this.cache.get('packs/catalog.json');if(stored)this.catalog=validateCatalog(JSON.parse(stored),this.bootstrap);}catch{await this.cache.remove('packs/catalog.json').catch(()=>{});}
  const response=await this.fetchFn(this.bootstrap.starter.url);if(!response.ok)throw Error('Starter puzzles unavailable');this.starter=await decodeChunk(await response.text(),this.bootstrap.starter);
  const history=await this.store?.getMeta('downloadedPacks');this.downloaded=new Set(Array.isArray(history)?history.filter(v=>typeof v==='string'):[]);
  this.pack={header:{packVersion:this.catalog.bankVersion},puzzles:[...this.starter],dailyPuzzles:[...this.starter]};
  await this.prune();
  for(const e of this.catalog.entries){const text=await this.cache.get(e.url).catch(()=>null);if(!text)continue;try{this.resident.set(e.id,await decodeChunk(text,e));}catch{await this.cache.remove(e.url).catch(()=>{});}}
  try {const response=await this.fetchFn('puzzles/challenge-v1.json');if(response.ok)this.profiles=validateProfiles(await response.json());}catch{}
  if(this.catalog.challenge){try{const d=this.catalog.challenge,text=await this.cache.get(d.url);if(text&&new TextEncoder().encode(text).length===d.bytes&&await sha256(text)===d.sha256)this.profiles=validateProfiles(JSON.parse(text),this.profiles);}catch{}}
  this.updateView();return this;
 }
 updateView(){this.pack.header={packVersion:this.catalog.bankVersion};this.pack.puzzles=[...this.starter,...this.resident.values()].flat();for(const p of this.pack.puzzles)p.challenge=this.profiles?.profiles[p.id];this.onChange(this.status());}
 status(){const counts={};for(let n=1;n<=5;n++)counts[n]=this.pack?.puzzles.filter(p=>difficultyOf(p)===n).length??0;const challengeCounts={};for(let n=1;n<=5;n++)challengeCounts[n]=this.pack?.puzzles.filter(p=>selectable(p,n,this.preference())&&matchesChallenge(p,this.preference())).length??0;return{challengeCounts,preference:this.preference(),counts,total:Object.values(counts).reduce((a,b)=>a+b,0),downloaded:this.resident.size,persistent:this.cache.persistent,busy:this.running,error:this.lastError};}
 packForVersion(version){const descriptor=this.catalog?.banks[version];if(!descriptor)return null;return{header:{packVersion:version,engine:descriptor.engine,counts:descriptor.counts},puzzles:this.pack.puzzles.filter(p=>p.id.startsWith(`p${version}-`))};}
 async refreshCatalog(epoch=this.epoch){
  try{const text=await this.fetchText('packs/catalog.json'),next=validateCatalog(JSON.parse(text),this.catalog);if(!this.canWrite()||epoch!==this.epoch)return false;if(next.challenge){const d=next.challenge,cached=await this.cache.get(d.url).catch(()=>null),text=cached&&await sha256(cached)===d.sha256?cached:await this.fetchText(d.url);if(new TextEncoder().encode(text).length!==d.bytes||await sha256(text)!==d.sha256)throw Error('Challenge integrity');const profiles=validateProfiles(JSON.parse(text),this.profiles);if(epoch!==this.epoch||!this.canWrite())return false;this.profiles=profiles;await this.cache.put(d.url,text).catch(()=>{});}
   this.catalog=next;await this.cache.put('packs/catalog.json',text).catch(()=>{});this.updateView();return true;}
  catch{if(epoch===this.epoch)this.lastError='More puzzles will download when connected.';return false;}
 }
 async prune(){
  const entries=(await this.cache.entries().catch(()=>[])).sort((a,b)=>b.used-a.used||a.key.localeCompare(b.key)),perLevel={},keep=[];
  for(const row of entries){const descriptor=this.catalog.entries.find(e=>e.url===row.key);if(descriptor){const level=descriptor.level;perLevel[level]=(perLevel[level]??0)+1;if(perLevel[level]>this.maxPerLevel){await this.cache.remove(row.key).catch(()=>{});this.resident.delete(descriptor.id);continue;}}
   keep.push(row);
  }
  for(let level=1;level<=5;level++){const ids=[...this.resident.keys()].filter(id=>this.catalog.entries.find(e=>e.id===id)?.level===level);while(ids.length>this.maxPerLevel){const id=ids.shift();this.resident.delete(id);const e=this.catalog.entries.find(e=>e.id===id);await this.cache.remove(e.url).catch(()=>{});}}
  let bytes=keep.reduce((n,r)=>n+r.bytes,0);
  for(const row of [...keep].reverse()){if(bytes<=this.maxBytes)break;if(row.key==='packs/catalog.json')continue;
   await this.cache.remove(row.key).catch(()=>{});bytes-=row.bytes;const descriptor=this.catalog.entries.find(e=>e.url===row.key);if(descriptor)this.resident.delete(descriptor.id);
  }
 }
 async loadEntry(entry,{network=true}={}){
  if(this.resident.has(entry.id))return this.resident.get(entry.id);
  if(this.inflight.has(entry.id))return this.inflight.get(entry.id);
  const epoch=this.epoch;
  const run=(async()=>{
   let text=await this.cache.get(entry.url).catch(()=>null),rows=null;
   if(text)try{rows=await decodeChunk(text,entry);}catch{await this.cache.remove(entry.url).catch(()=>{});text=null;}
   if(!rows&&network){try{text=await this.fetchText(entry.url);rows=await decodeChunk(text,entry);}catch{this.lastError='More puzzles will download when connected.';return null;}}
   if(!rows||epoch!==this.epoch||!this.canWrite())return null;
   let stored=true;try{await this.cache.put(entry.url,text);}catch{stored=false;this.lastError='Downloaded puzzles are available for this visit; device storage is full.';}
   this.resident.set(entry.id,rows);this.downloaded.add(entry.id);await this.store?.setMeta('downloadedPacks',[...this.downloaded]);
   await this.prune();if(stored)this.lastError=null;this.updateView();return rows;
  })();
  this.inflight.set(entry.id,run);try{return await run;}finally{if(this.inflight.get(entry.id)===run)this.inflight.delete(entry.id);}
 }
 async start({force=false,level:requestedLevel=null,preference:requestedPreference=this.preference()}={}){
  if(this.running||!this.canWrite()||(this.halted&&!force))return;
  if(!force&&(globalThis.navigator?.onLine===false||globalThis.navigator?.connection?.saveData))return;
  const run=++this.runId;this.running=true;this.halted=false;this.lastError=null;const epoch=this.epoch;this.onChange(this.status());
  try{
   if(force||Date.now()-this.lastCatalogCheck>15*60*1000){if(!await this.refreshCatalog(epoch)){if(epoch===this.epoch)this.halted=true;return;}this.lastCatalogCheck=Date.now();}
   const preference=requestedPreference;
   const played=await this.store?.getMeta('playedPack')??{};
   for(let level=1;level<=5&&epoch===this.epoch;level++){
    if(requestedLevel&&requestedLevel!==level)continue;
    const fresh=this.pack.puzzles.filter(p=>selectable(p,level,preference)&&matchesChallenge(p,preference)&&!Object.hasOwn(played,p.id)).length;
    const cached=this.catalog.entries.some(e=>e.level===level&&this.resident.has(e.id));if(!force&&cached&&fresh>=25)continue;
    const available=this.catalog.entries.filter(e=>e.level===level&&(!e.challengeOnly||e.challengeOnly===preference)&&!this.resident.has(e.id)&&e.indices.some(i=>!Object.hasOwn(played,`p${e.bankVersion}-${i+1}`)&&(preference==='any'||this.profiles?.profiles[`p${e.bankVersion}-${i+1}`]===preference)));
    available.sort((a,b)=>Number(Boolean(b.challengeOnly))-Number(Boolean(a.challengeOnly)));
    const next=available.find(e=>!this.downloaded.has(e.id))??available[0];
    if(next&&!await this.loadEntry(next)){if(epoch===this.epoch)this.halted=true;break;}
   }
  }finally{if(run===this.runId){this.running=false;this.onChange(this.status());}}
 }
 stop(){this.epoch++;this.runId++;this.inflight.clear();for(const c of this.controllers)c.abort();this.controllers.clear();this.running=false;}
 async verifiedLegacy(version,{network=true}={}){
  const d=this.catalog.banks[version];if(!d)return null;
  let text=await this.cache.get(d.url).catch(()=>null);
  if(text&&await sha256(text)!==d.sha256){await this.cache.remove(d.url).catch(()=>{});text=null;}
  if(!text&&network){try{text=await this.fetchText(d.url);if(new TextEncoder().encode(text).length!==d.bytes||await sha256(text)!==d.sha256)return null;await this.cache.put(d.url,text).catch(()=>{});}catch{return null;}}
  if(!text)return null;
  const pack=parsePack(text);if(pack.header.packVersion!==version||pack.puzzles.length!==d.count)return null;
  if(d.ratingsURL){let ratingsText=await this.cache.get(d.ratingsURL).catch(()=>null);if(ratingsText&&await sha256(ratingsText)!==d.ratingsSha256)ratingsText=null;
   if(!ratingsText&&network)try{ratingsText=await this.fetchText(d.ratingsURL);if(await sha256(ratingsText)!==d.ratingsSha256)return null;await this.cache.put(d.ratingsURL,ratingsText).catch(()=>{});}catch{return null;}
   if(ratingsText){const evidence=JSON.parse(ratingsText);if(evidence.packSha256!==d.sha256||pack.puzzles.some(p=>!Number.isInteger(evidence.ratings[p.id])))return null;for(const p of pack.puzzles)p.seScore=evidence.ratings[p.id];}
   else return null;
  }
  await this.prune();this.updateView();return pack;
 }
 async resolve(version,index){
  if(!Number.isInteger(index)||index<0||index>=(this.catalog.banks[version]?.count??0))return null;
  const id=`p${version}-${index+1}`,local=this.pack.puzzles.find(p=>p.id===id);if(local)return local;
  const entry=this.catalog.entries.find(e=>e.bankVersion===version&&e.indices.includes(index));
  if(entry){const cached=await this.loadEntry(entry,{network:false});if(cached)return cached.find(p=>p.id===id);}
  const migrated=await this.verifiedLegacy(version,{network:false});if(migrated)return migrated.puzzles[index];
  if(entry){const rows=await this.loadEntry(entry);return rows?.find(p=>p.id===id)??null;}
  return(await this.verifiedLegacy(version))?.puzzles[index]??null;
 }
}
export async function openLibrary(options={}){const cache=options.cache??await contentCache();return new PuzzleLibrary({...options,cache}).init();}

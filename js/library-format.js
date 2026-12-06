// Selection policy is separate from the SE rating and never rewrites old puzzles.
import {difficultyOf} from './difficulty.js';
export const EASY_MIN_GIVENS=36;
export const CHALLENGING_EASY_MIN_GIVENS=32;
export const clueCount=p=>(p.givens??'').replace(/\./g,'').length;
export const selectable=(p,level=difficultyOf(p),preference='any')=>difficultyOf(p)===level&&(level!==1||clueCount(p)>=(preference==='challenging'?CHALLENGING_EASY_MIN_GIVENS:EASY_MIN_GIVENS));
export const DATA_CACHE='sudoku-content-v1';
export async function sha256(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('');}
const validHash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const safeURL=s=>typeof s==='string'&&/^(packs|puzzles)\/[a-zA-Z0-9_./-]+$/.test(s)&&!s.includes('..');
export function validateCatalog(catalog,previous=null){
 if(catalog?.format!==1||catalog.policy?.easyMinGivens!==EASY_MIN_GIVENS||!catalog.banks||!Array.isArray(catalog.entries)||!catalog.starter)throw Error('Unsupported puzzle catalog');
 if(catalog.policy.challengingEasyMinGivens!=null&&catalog.policy.challengingEasyMinGivens!==CHALLENGING_EASY_MIN_GIVENS)throw Error('Invalid challenging minimum');
 if(!Number.isInteger(catalog.bankVersion)||!catalog.banks[catalog.bankVersion])throw Error('Invalid current bank');
 if(catalog.challenge&&(!safeURL(catalog.challenge.url)||!catalog.challenge.url.startsWith('packs/')||!validHash(catalog.challenge.sha256)||!Number.isInteger(catalog.challenge.bytes)||catalog.challenge.bytes<1||catalog.challenge.bytes>1048576))throw Error('Invalid challenge descriptor');
 const ids=new Set(),keys=new Set();
 for(const [version,b]of Object.entries(catalog.banks))if(!/^[1-8]$/.test(version)||b.version!==Number(version)||!validHash(b.sha256)||!safeURL(b.url)||!Number.isInteger(b.count)||b.count<1||b.count>8192||!Array.isArray(b.counts)||b.counts.length!==5||b.counts.reduce((a,n)=>a+n,0)!==b.count)throw Error('Invalid bank descriptor');
 const starter=catalog.starter;if(!Number.isInteger(starter.bytes)||starter.bytes<1||!Number.isInteger(starter.count)||starter.count<1||starter.count>500||!safeURL(starter.url)||!validHash(starter.sha256)||!Array.isArray(starter.ids)||starter.ids.length!==starter.count)throw Error('Invalid starter descriptor');
 for(const id of starter.ids){if(!/^p[1-8]-\d+$/.test(id)||ids.has(id))throw Error('Invalid starter identity');ids.add(id);}
 for(const entry of catalog.entries){
  const bank=catalog.banks[entry.bankVersion];
  if(entry.challengeOnly && (entry.challengeOnly!=='challenging'||entry.level!==1))throw Error('Invalid challenge-only chunk');
  if(!bank||!Number.isInteger(entry.level)||entry.level<1||entry.level>5||!Array.isArray(entry.indices)||entry.indices.length!==entry.count||entry.count<1||entry.count>500||!validHash(entry.sha256)||!safeURL(entry.url)||!entry.url.startsWith('packs/')||!Number.isInteger(entry.bytes)||entry.bytes<1||keys.has(entry.id))throw Error('Invalid chunk descriptor');
  keys.add(entry.id);
  for(const index of entry.indices){const id=`p${entry.bankVersion}-${index+1}`;if(!Number.isInteger(index)||index<0||index>=bank.count||ids.has(id))throw Error('Duplicate or invalid puzzle identity');ids.add(id);}
 }
 if(previous){
  if(JSON.stringify(previous.starter)!==JSON.stringify(starter))throw Error('Starter identity changed');
  for(const [v,b]of Object.entries(previous.banks))if(JSON.stringify(b)!==JSON.stringify(catalog.banks[v]))throw Error('Published bank changed');
  for(const e of previous.entries)if(JSON.stringify(e)!==JSON.stringify(catalog.entries.find(n=>n.id===e.id)))throw Error('Published chunk changed');
 }
 return catalog;
}
export async function decodeChunk(text,descriptor){
 if(new TextEncoder().encode(text).length!==descriptor.bytes||await sha256(text)!==descriptor.sha256)throw Error('Puzzle download failed integrity check');
 const data=JSON.parse(text);if(data.format!==1||!Array.isArray(data.puzzles)||data.puzzles.length!==descriptor.count)throw Error('Invalid puzzle chunk');
 const expected=descriptor.ids??descriptor.indices.map(index=>`p${descriptor.bankVersion}-${index+1}`),seen=new Set();
 return data.puzzles.map((r,i)=>{
  if(!Array.isArray(r)||r.length!==7)throw Error('Invalid puzzle row');
  const [version,index,givens,stars,maxScore,effort,seScore]=r,id=`p${version}-${index+1}`;
  if(!Number.isInteger(version)||version<1||version>8||!Number.isInteger(index)||index<0||index>=8192||id!==expected[i]||seen.has(id)||!/^[1-9.]{81}$/.test(givens)||!Number.isInteger(stars)||stars<1||stars>5||![maxScore,effort,seScore].every(n=>Number.isInteger(n)&&n>0))throw Error('Invalid puzzle row');
  seen.add(id);const p={id,givens,stars,maxScore,effort,seScore};
  if(!selectable(p,descriptor.level??difficultyOf(p),descriptor.challengeOnly??'any'))throw Error('Puzzle outside selection policy');return p;
 });
}

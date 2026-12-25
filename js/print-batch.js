import {selectable} from './library-format.js';
import {matchesChallenge,basePuzzleId} from './challenge.js';
import {rngFromString} from './engine/prng.js';

export const validPrintCount = count => count===2 || (Number.isInteger(count)&&count>=4&&count<=20&&count%4===0);

/** Read-only selection: never consumes generated buffers or changes play history. */
export function selectPrintBatch(puzzles,{level,preference='any',count=2,seed='print',excludeId=null}={}){
 if(!validPrintCount(count)||!Number.isInteger(level)||level<1||level>5)throw Error('Choose a level and two puzzles or one to five double-sided sheets.');
 const ids=new Set(),givens=new Set(),excluded=basePuzzleId(excludeId);
 const pool=puzzles.filter(p=>selectable(p,level,preference)&&matchesChallenge(p,preference)&&p.id!==excluded).sort((a,b)=>a.id.localeCompare(b.id));
 const rng=rngFromString(seed);for(let i=pool.length-1;i>0;i--){const j=rng.int(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
 const result=[];for(const p of pool){if(ids.has(p.id)||givens.has(p.givens))continue;ids.add(p.id);givens.add(p.givens);result.push(p);if(result.length===count)return result;}
 throw Error(`Only ${result.length} distinct matching puzzles available offline. Download more in Settings or choose another challenge.`);
}
/** Zero-based page indices, front/back pairs in physical sheet order. */
export function foldedOrder(count,layout='booklet'){
 if(!validPrintCount(count)||!['booklet','separate'].includes(layout))throw Error('Unsupported folded sheet');
 if(count===2)return [[0,1]];
 const faces=[];
 for(let sheet=0;sheet<count/4;sheet++){
  if(layout==='separate'){
   const first=sheet*4;faces.push([first+3,first],[first+1,first+2]);
  }else faces.push([count-1-sheet*2,sheet*2],[sheet*2+1,count-2-sheet*2]);
 }
 return faces;
}

import {selectable} from './library-format.js';
import {matchesChallenge,basePuzzleId} from './challenge.js';
import {rngFromString} from './engine/prng.js';

/** Read-only selection: never consumes generated buffers or changes play history. */
export function selectPrintBatch(puzzles,{level,preference='any',count=2,seed='print',excludeId=null}={}){
 if(![2,4].includes(count)||!Number.isInteger(level)||level<1||level>5)throw Error('Choose a level and two or four puzzles.');
 const ids=new Set(),givens=new Set(),excluded=basePuzzleId(excludeId);
 const pool=puzzles.filter(p=>selectable(p,level,preference)&&matchesChallenge(p,preference)&&p.id!==excluded).sort((a,b)=>a.id.localeCompare(b.id));
 const rng=rngFromString(seed);for(let i=pool.length-1;i>0;i--){const j=rng.int(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
 const result=[];for(const p of pool){if(ids.has(p.id)||givens.has(p.givens))continue;ids.add(p.id);givens.add(p.givens);result.push(p);if(result.length===count)return result;}
 throw Error(`Only ${result.length} distinct matching puzzles available offline. Download more in Settings or choose another challenge.`);
}
/** Four portrait pages imposed as a one-sheet booklet, left to right on each face. */
export function foldedOrder(count){if(count===2)return [[0,1]];if(count===4)return [[3,0],[1,2]];throw Error('Unsupported folded sheet');}

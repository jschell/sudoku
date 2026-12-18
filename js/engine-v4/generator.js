// Engine 4 targets the application's SE bands. Engines 2/3 remain byte-frozen.
// Dig a unique grid, restore clues down into the requested range, then search
// nearby clue masks by restoring one removal group and digging another order.
import {SHAPE_9x9,makeGeometry} from '../engine/shapes.js';
import {rngFromString} from '../engine/prng.js';
import {fillGrid} from '../engine/fill.js';
import {countSolutions} from '../engine/uniqueness.js';
import {valuesToString} from '../engine/grid.js';
import {removalGroups,puzzleId} from '../engine/generator.js';
import {grade} from './grader.js';
import {ENGINE_VERSION} from './version.js';
export const CLUE_RANGES=Object.freeze({1:[30,45],2:[30,45],3:[24,40],4:[22,32],5:[22,32]});
export const MIN_HARD_STEPS=Object.freeze({1:1,2:1,3:1,4:1,5:2});
export function acceptable(g,level,clues,{expertHardSteps=1}={}){
 const [lo,hi]=CLUE_RANGES[level];return g.status==='solved'&&g.stars===level&&clues>=lo&&clues<=hi&&g.hardSteps>=(level===4?expertHardSteps:MIN_HARD_STEPS[level]);
}
class Abort extends Error {constructor(reason){super(reason);this.reason=reason;}}
const clock=()=>performance.now();
function* run(level,seed,options){
 const {symmetry='rot180',budgetMs=Infinity,maxAttempts=Infinity,isStopped=()=>false,now=clock,shape=SHAPE_9x9,expertHardSteps=1,mutations=3}=options;
 if(shape.id!=='9x9'||!Number.isInteger(level)||level<1||level>5)throw RangeError('generation requires level 1..5 and shape 9x9');
 if(!['rot180','none'].includes(symmetry))throw RangeError('unknown symmetry');
 if(!Number.isFinite(budgetMs)&&!Number.isFinite(maxAttempts))throw RangeError('set budgetMs or maxAttempts');
 if(![1,2].includes(expertHardSteps)||!Number.isInteger(mutations)||mutations<0||mutations>8)throw RangeError('invalid generation policy');
 const geo=makeGeometry(shape),start=now();let attempts=0,graded=0;
 const check=()=>{if(isStopped())throw new Abort('stopped');if(now()-start>=budgetMs)throw new Abort('timeout');};
 const finish=(puzzle,reason)=>({puzzle,reason,attempts,graded,elapsedMs:now()-start});
 try{
  while(attempts<maxAttempts){
   check();const rng=rngFromString(`${seed}#${attempts++}`),solution=fillGrid(rng,geo),initial=solution.slice();
   // Neighbor searches reuse the unique solution, never an existing puzzle bank.
   for(let neighborhood=0;neighborhood<=(level>=4?mutations:0);neighborhood++){
    const values=neighborhood?initial.slice():solution.slice(),removed=[];
    if(neighborhood){
     const blanks=[];for(let c=0;c<geo.cellCount;c++)if(!values[c])blanks.push(c);
     if(!blanks.length)break;
     const c=rng.shuffle(blanks)[0];values[c]=solution[c];
     if(symmetry==='rot180')values[geo.cellCount-1-c]=solution[geo.cellCount-1-c];
    }
    for(const group of removalGroups(rng,symmetry,geo)){
     check();if(group.some(c=>values[c]===0))continue;
     for(const c of group)values[c]=0;
     if(countSolutions(values,2,geo)!==1)for(const c of group)values[c]=solution[c];
     else removed.push(group);
     yield null;
    }
    if(!neighborhood)initial.set(values);
    check();let g=grade(values,shape,undefined,{verifyUnique:true,check});graded++;yield null;
    if(g.status!=='solved')continue;
    while(g.stars>level&&removed.length){
     check();for(const c of removed.pop())values[c]=solution[c];
     g=grade(values,shape,undefined,{verifyUnique:true,check});graded++;yield null;
    }
    let clues=values.reduce((n,v)=>n+Boolean(v),0);
    while(g.status==='solved'&&g.stars===level&&clues<CLUE_RANGES[level][0]&&removed.length){
     check();const group=removed.pop();for(const c of group)values[c]=solution[c];
     const next=grade(values,shape,undefined,{verifyUnique:true,check});graded++;yield null;
     if(next.status!=='solved'||next.stars!==level){for(const c of group)values[c]=0;break;}
     g=next;clues+=group.length;
    }
    if(acceptable(g,level,clues,{expertHardSteps})){
     check();const givens=valuesToString(values);
     return finish({id:puzzleId(givens),givens,solution:valuesToString(solution),stars:level,difficulty:level,maxScore:g.maxScore,effort:g.effort,source:'generated',seed,engineVersion:ENGINE_VERSION,symmetry},'ok');
    }
    yield null;
   }
  }
  return finish(null,'attempts');
 }catch(error){if(error instanceof Abort)return finish(null,error.reason);throw error;}
}
export function generateWithStats(level,seed,options={}){
 const it=run(level,seed,options);for(;;){const r=it.next();if(r.done)return r.value;}
}
export function generate(level,seed,options={}){return generateWithStats(level,seed,options).puzzle;}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function generateAsync(level,seed,options={}){
 const it=run(level,seed,options);let n=0;
 const shouldYield=options.shouldYield??(steps=>steps%4===0);
 try{for(;;){const r=it.next();if(r.done)return r.value;if(shouldYield(++n))await (options.yieldFn??tick)();}}
 finally{it.return();}
}

import {createTaskScheduler,normalizeScheduler} from './scheduler.js';
// Experimental hybrid prototype; isolated copy of engine-4 traversal. Only clue-removal
// uniqueness is replaceable. Existing production/frozen engines remain untouched.
// Engine 4 targets the application's SE bands. Engines 2/3 remain byte-frozen.
// Dig a unique grid, restore clues down into the requested range, then search
// nearby clue masks by restoring one removal group and digging another order.
import {SHAPE_9x9,makeGeometry} from '../engine/shapes.js';
import {rngFromString} from '../engine/prng.js';
import {fillGrid} from '../engine/fill.js';
import {countSolutions as jsCountSolutions} from '../engine/uniqueness.js';
import {valuesToString} from '../engine/grid.js';
import {removalGroups,puzzleId} from '../engine/generator.js';
import {grade} from '../engine-v4/grader.js';
import {gradeProfiled} from './grader.js';
import {createGenerationProfile,measureMetric} from './profile.js';
import {ENGINE_VERSION} from '../engine-v4/version.js';
export const CLUE_RANGES=Object.freeze({1:[30,45],2:[30,45],3:[24,40],4:[22,32],5:[22,32]});
export const MIN_HARD_STEPS=Object.freeze({1:1,2:1,3:1,4:1,5:2});
export function acceptable(g,level,clues,{expertHardSteps=1}={}){
 const [lo,hi]=CLUE_RANGES[level];return g.status==='solved'&&g.stars===level&&clues>=lo&&clues<=hi&&g.hardSteps>=(level===4?expertHardSteps:MIN_HARD_STEPS[level]);
}
class Abort extends Error {constructor(reason){super(reason);this.reason=reason;}}
const clock=()=>performance.now();
function* run(level,seed,options,countSolutions,profile){
 const {symmetry='rot180',budgetMs=Infinity,maxAttempts=Infinity,isStopped=()=>false,now=clock,shape=SHAPE_9x9,expertHardSteps=1,mutations=3}=options;
 if(shape.id!=='9x9'||!Number.isInteger(level)||level<1||level>5)throw RangeError('generation requires level 1..5 and shape 9x9');
 if(!['rot180','none'].includes(symmetry))throw RangeError('unknown symmetry');
 if(!Number.isFinite(budgetMs)&&!Number.isFinite(maxAttempts))throw RangeError('set budgetMs or maxAttempts');
 if(![1,2].includes(expertHardSteps)||!Number.isInteger(mutations)||mutations<0||mutations>8)throw RangeError('invalid generation policy');
 const geo=makeGeometry(shape),start=now();let attempts=0,graded=0;
 const phases=profile?.phases;
 const measure=(phase,fn)=>profile?measureMetric(phases[phase],fn):fn();
 const gradeValues=values=>profile?gradeProfiled(values,shape,undefined,{verifyUnique:true,check,profile:profile.grading}):grade(values,shape,undefined,{verifyUnique:true,check});
 const check=()=>{if(isStopped())throw new Abort('stopped');if(now()-start>=budgetMs)throw new Abort('timeout');};
 const finish=(puzzle,reason)=>({puzzle,reason,attempts,graded,elapsedMs:now()-start,...(profile?{phases,profile}:{})});
 try{
  while(attempts<maxAttempts){
   check();const rng=rngFromString(`${seed}#${attempts++}`),solution=measure('fill',()=>fillGrid(rng,geo)),initial=solution.slice();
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
     if(measure('uniqueness',()=>countSolutions(values,2,geo))!==1)for(const c of group)values[c]=solution[c];
     else removed.push(group);
     yield null;
    }
    if(!neighborhood)initial.set(values);
    check();let g=measure('grade',()=>gradeValues(values));graded++;yield null;
    if(g.status!=='solved')continue;
    while(g.stars>level&&removed.length){
     check();for(const c of removed.pop())values[c]=solution[c];
     g=measure('grade',()=>gradeValues(values));graded++;yield null;
    }
    let clues=values.reduce((n,v)=>n+Boolean(v),0);
    while(g.status==='solved'&&g.stars===level&&clues<CLUE_RANGES[level][0]&&removed.length){
     check();const group=removed.pop();for(const c of group)values[c]=solution[c];
     const next=measure('grade',()=>gradeValues(values));graded++;yield null;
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
/** Experimental only: same search policy, with an optional Wasm clue-removal kernel.
 * A Wasm instance is not shared between workers. Grading still includes JS uniqueness.
 * profile timings are attributed wall time (not CPU), and include instrumentation overhead.
 */
export async function createGenerationBackend({backend='js',solverOptions,profile=false}={}) {
 if(!['js','wasm-uniqueness'].includes(backend))throw RangeError('unknown experimental generation backend');
 const start=clock();
 const solver=backend==='wasm-uniqueness' ? await (await import('../wasm/solver.js')).createWasmSolver(profile?{...solverOptions,profile:true}:solverOptions) : null;
 const countSolutions=solver ? (values,limit,geo)=>solver.countSolutions(values,limit,geo) : jsCountSolutions;
 const metadata={...solver?.metadata,backend,kind:solver?'hybrid':'javascript',
  scope:'Clue-removal uniqueness only; filling and grading remain JavaScript',initMs:clock()-start};
 function generateWithStats(level,seed,options={}) {
  const profile=options.profile?createGenerationProfile():null;
  const it=run(level,seed,options,countSolutions,profile);for(;;){const r=it.next();if(r.done)return r.value;}
 }
 async function generateAsync(level,seed,options={}) {
  const policy=normalizeScheduler(options.scheduler??'timer-checkpoints');
  if(policy.policy==='sync')return {...generateWithStats(level,seed,options),scheduler:{requested:'sync',actual:'sync',chunkMs:null}};
  const profile=options.profile?createGenerationProfile():null;
  const scheduler=createTaskScheduler(policy,{yieldFn:options.yieldFn});
  const it=run(level,seed,options,countSolutions,profile);let n=0;
  try{
   for(;;){const r=it.next();if(r.done)return {...r.value,scheduler:scheduler.descriptor};if(scheduler.shouldYield(++n)){
    if(!profile)await scheduler.yield();
    else{const start=clock();profile.yield.calls++;try{await scheduler.yield();}catch(error){profile.yield.errors++;throw error;}finally{profile.yield.elapsedMs+=clock()-start;}}
   }}
  }finally{scheduler.close();it.return();}
 }

 return {generateWithStats,generateAsync,metadata};
}

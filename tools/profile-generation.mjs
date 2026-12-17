// Diagnostic attribution, separate from the uninstrumented paired benchmark.
// Fixed attempts preserve work; instrumented wall times include scheduling waits.
import {createGenerationBackend} from '../js/experimental/generator.js';
const args=process.argv.slice(2),option=(name,fallback)=>args.find(a=>a.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
for(const arg of args)if(!/^--(?:schedule|timer-ms|max-attempts|repeats)=/.test(arg))throw Error(`Unknown option: ${arg}`);
const schedule=option('schedule','timer'),timerMs=Number(option('timer-ms','0')),maxAttempts=Number(option('max-attempts','3')),repeats=Number(option('repeats','1'));
if(!['sync','timer','microtask'].includes(schedule)||!Number.isFinite(timerMs)||timerMs<0||timerMs>1000||!Number.isInteger(maxAttempts)||maxAttempts<1||!Number.isInteger(repeats)||repeats<1||repeats>100)throw Error('Use --schedule=sync|timer|microtask --timer-ms=0 --max-attempts=3 --repeats=1');
const engines={};for(const backend of ['js','wasm-uniqueness'])engines[backend]=await createGenerationBackend({backend,profile:true});
const rows=[];
for(let repeat=0;repeat<repeats;repeat++){
 let cell=0;
 for(const level of [4,5])for(const symmetry of ['rot180','none']){
  const order=(cell++ + repeat)%2===0?['js','wasm-uniqueness']:['wasm-uniqueness','js'];
  for(const backend of order){
   const engine=engines[backend],seed=`synthetic-se-v1:${symmetry}:${level}:0`;
   const yieldFn=schedule==='microtask'?()=>Promise.resolve():()=>new Promise(resolve=>setTimeout(resolve,timerMs));
   const options={symmetry,maxAttempts,mutations:3,profile:true,yieldFn};
   const result=schedule==='sync'?engine.generateWithStats(level,seed,options):await engine.generateAsync(level,seed,options);
   const {puzzle,...stats}=result;
   rows.push({backend,metadata:engine.metadata,repeat,order,level,symmetry,seed,...stats,puzzle:puzzle?{id:puzzle.id,stars:puzzle.stars}:null});
  }
 }
}
console.log(JSON.stringify({format:1,instrumented:true,scope:'Instrumented fixed-work wall-time attribution; nested grading counters overlap the grade phase. No device/adoption claim.',policy:{schedule,timerMs,maxAttempts,repeats,ordering:'Alternating sequential backend order'},rows},null,2));

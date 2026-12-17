// Diagnostic wall-clock attribution. Grading counters are nested within phase.grade;
// they must not be added to that phase again. No collector is used by normal runs.
const metric=()=>({calls:0,elapsedMs:0,errors:0});
export const createGradingProfile=()=>({finders:{},stateInit:metric(),uniqueness:metric(),applyStep:metric()});
export const createGenerationProfile=()=>({
 format:1,instrumented:true,
 scope:'Instrumented wall time, not CPU time. Grading metrics are nested within the grade phase; yield time is awaited scheduling time.',
 phases:Object.fromEntries(['fill','uniqueness','grade'].map(name=>[name,metric()])),
 grading:createGradingProfile(),yield:metric(),
});
export function measureMetric(stats,fn){
 const start=performance.now();stats.calls++;
 try{return fn();}catch(error){stats.errors++;throw error;}finally{stats.elapsedMs+=performance.now()-start;}
}
export function measureFinder(profile,id,fn){
 const stats=profile.finders[id]??={calls:0,elapsedMs:0,hits:0,nulls:0,errors:0};
 return measureMetric(stats,()=>{const result=fn();if(!result)stats.nulls++;else stats.hits++;return result;});
}

import {grade} from '../engine-v4/grader.js';
import {gradeWithSharedGraphs,gradeWithScratchTraversal} from '../experimental/shared-graph-grader.js';
const graders={reference:grade,'shared-graphs':gradeWithSharedGraphs,scratch:gradeWithScratchTraversal};
const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
self.onmessage=async({data:{id,task}})=>{
 const start=performance.now();
 try{
  if(task.kind!=='grade-fixture'||!Object.hasOwn(graders,task.implementation))throw Error('Unknown grading task');
  const check=()=>{if(performance.now()-start>=task.budgetMs){const e=Error('Grading deadline exceeded');e.code='TIMEOUT';throw e;}};
  const result=graders[task.implementation](task.fixture.givens,undefined,undefined,{verifyUnique:true,check}),computeMs=performance.now()-start;
  // Serialization and SHA-256 run after the grading clock stops.
  const traceSha256=await digest(new TextEncoder().encode(JSON.stringify(result)));
  self.postMessage({id,status:'ok',computeMs,result:{traceSha256,status:result.status,stars:result.stars,maxScore:result.maxScore,effort:result.effort,hardSteps:result.hardSteps,steps:result.steps.length}});
 }catch(error){self.postMessage({id,status:error.code==='TIMEOUT'?'timeout':'error',computeMs:performance.now()-start,error:String(error?.message??error)});}
};
self.postMessage({ready:true});

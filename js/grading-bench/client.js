import {BenchWorker} from '../synthetic-bench/client.js';
import {gradingPlan} from './core.js';
export async function runGradingStudy(corpus,{mode='quick',signal,onRow=()=>{},onProgress=()=>{}}={}){
 const plan=gradingPlan(corpus,mode),rows=[],hashes=new Map(),worker=new BenchWorker({workerURL:new URL('./worker.js',import.meta.url)});
 let failed=false;
 try{
  for(const task of plan.tasks){
   if(signal?.aborted)break;
   onProgress({completed:rows.length,total:plan.total,task});
   const response=await worker.request({kind:'grade-fixture',fixture:task.fixture,implementation:task.implementation,budgetMs:8000},{signal});
   const row={...response,phase:task.phase,fixture:task.fixture.id,implementation:task.implementation,repeat:task.repeat,position:task.position};
   if(row.status==='ok'&&(!/^[a-f0-9]{64}$/.test(row.result?.traceSha256??'')||!['solved','stuck','invalid'].includes(row.result?.status)||!Number.isFinite(row.computeMs)||row.computeMs<0)){row.status='error';row.error='Malformed grading worker result';}
   if(row.status==='ok'){
    const prior=hashes.get(row.fixture),hash=row.result.traceSha256;
    if(prior&&prior!==hash){row.status='mismatch';row.error='Complete grading result differs from another implementation or repeat';}
    else hashes.set(row.fixture,hash);
   }
   rows.push(row);await onRow(row,rows);onProgress({completed:rows.length,total:plan.total,task:null});
   // Do not quietly replace a failed worker and mix cold/unbalanced samples.
   if(row.status!=='ok'){failed=true;break;}
  }
  return {rows,failure:rows.find(r=>r.status!=='ok')??null,complete:!signal?.aborted&&!failed&&rows.length===plan.total,total:plan.total,workerStartupMs:worker.startupMs??null};
 }finally{worker.close();}
}

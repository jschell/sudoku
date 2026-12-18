import {mountReleaseView} from '../synthetic-bench/release-view.js';
import {sourceIdentity} from '../synthetic-bench/identity.js';
import {observeEnvironment,detectDevice} from '../synthetic-bench/device.js';
import {gradingPlan,gradingSummary,IMPLEMENTATIONS} from './core.js';
import {runGradingStudy} from './client.js';
const $=id=>document.getElementById(id),release=mountReleaseView({usesKernel:false});
let controller=null,report=null,stopReason=null,start=0,tick=null;
const digest=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const observed=observeEnvironment(),detected=detectDevice(observed);
$('grading-device').textContent=`${detected.label} · ${detected.browser.label}. Exact hardware is not attested; no device answers are required.`;
window.gradingBench={runGradingStudy,get report(){return report;}};
function stop(reason){if(controller&&!controller.signal.aborted){stopReason=reason;controller.abort();}}
function progress({completed,total,task}){
 $('grading-progress').max=total;$('grading-progress').value=completed;
 $('grading-current').textContent=task?`${completed}/${total} · ${task.phase} · ${task.implementation} · ${task.fixture.id}`:`${completed}/${total} checks recorded`;
}
$('grading-run').onclick=async()=>{
 if(controller)return;
 const mode=$('grading-mode').value;controller=new AbortController();const signal=controller.signal;stopReason=null;start=performance.now();
 $('grading-run').disabled=true;$('grading-mode').disabled=true;$('grading-stop').disabled=false;$('grading-save').disabled=true;release.pause();
 report={format:1,kind:'browser-grading-study',date:new Date().toISOString(),runId:globalThis.crypto?.randomUUID?.()??`grading-${Date.now()}`,mode,
  configuration:{mode,implementations:[...IMPLEMENTATIONS],workerPolicy:'reuse-one-worker',profiling:false,budgetMs:8000,watchdogAllowanceMs:250},
  timingScope:'computeMs is grading wall time only; hashing/serialization occur afterward. elapsedMs includes replies and hashing. Warmups are separate from measured rows.',
  environment:observed,detected,diagnosticRelease:release.snapshot(),rows:[],complete:false};
 tick=setInterval(()=>{$('grading-elapsed').textContent=`Elapsed: ${((performance.now()-start)/1000).toFixed(1)} s`;},250);
 $('grading-status').textContent='Preparing comparison';$('grading-progress').value=0;
 try{
  Object.assign(report,await sourceIdentity({signal,extraPaths:['grading-bench.html','js/grading-bench/page.js','js/grading-bench/worker.js','js/grading-bench/corpus.json'],onProgress:({files})=>{$('grading-current').textContent=`Preparing ${files} source files`;}}));
  const response=await fetch('./js/grading-bench/corpus.json',{signal});if(!response.ok)throw Error('Grading corpus unavailable');const corpus=await response.json(),plan=gradingPlan(corpus,mode);
  report.corpusSha256=report.files['js/grading-bench/corpus.json'].sha256;
  report.fixtureSha256=await digest(JSON.stringify(plan.fixtures.map(({id,givens})=>({id,givens}))));
  report.configuration.repeats=plan.repeats;report.planned=plan.total;
  $('grading-status').textContent='Running comparison';
  Object.assign(report,await runGradingStudy(corpus,{mode,signal,onProgress:progress,onRow:(row,rows)=>{report.rows=[...rows];}}));
 }catch(error){if(!signal.aborted)report.error=String(error?.message??error);}
 finally{
  clearInterval(tick);tick=null;report.elapsedMs=performance.now()-start;report.finishedAt=new Date().toISOString();report.diagnosticRelease=release.snapshot();
  if(signal.aborted){report.complete=false;report.stopReason=stopReason??'cancelled';}
  report.summary=gradingSummary(report.rows);$('grading-results').textContent=JSON.stringify(report.summary,null,2);
  $('grading-status').textContent=report.error?`Could not finish: ${report.error}`:report.complete?'Completed — all grading results matched':`Stopped — partial results available${report.stopReason?` (${report.stopReason})`:report.failure?` (${report.failure.status}: ${report.failure.fixture})`:''}`;
  $('grading-elapsed').textContent=`Elapsed: ${(report.elapsedMs/1000).toFixed(1)} s`;
  $('grading-run').disabled=false;$('grading-mode').disabled=false;$('grading-stop').disabled=true;$('grading-save').disabled=false;controller=null;release.resume();
 }
};
$('grading-stop').onclick=()=>stop('user');
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')stop('hidden');});
window.addEventListener('pagehide',()=>stop('page-exit'));
navigator.serviceWorker?.addEventListener('controllerchange',()=>stop('build-changed'));
$('grading-save').onclick=()=>{
 if(!report)return;const timestamp=new Date(report.date).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),filename=`sudoku-grading-benchmark-${report.mode}-${timestamp}.json`;
 report.download={filename,timestampSource:'run-start'};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

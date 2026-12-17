import { calibration, runSuite } from './client.js';
import { summarize, MODES, TARGET } from './core.js';
import { sourceIdentity } from './identity.js';
import { observeEnvironment, assessIdentity, artifactEvidence } from './device.js';
const $=id=>document.getElementById(id);
let controller=null,report=null;
window.syntheticBench={calibration,runSuite,sourceIdentity,observeEnvironment,runId:crypto.randomUUID()};
$('run-id').textContent=window.syntheticBench.runId;
function stop(){controller?.abort();}
$('stop').onclick=stop;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});window.addEventListener('pagehide',stop);
$('run').onclick=async()=>{
  const physical=$('physical').checked;
  if(physical&&(!$('os').value.trim()||!$('browser').value.trim())){$('status').textContent='Enter the iOS and browser versions for a physical SE export.';return;}
  controller=new AbortController();const signal=controller.signal,mode=$('mode').value;
  $('run').disabled=true;$('stop').disabled=false;$('save').disabled=true;
  window.syntheticBench.runId=crypto.randomUUID();$('run-id').textContent=window.syntheticBench.runId;
  report={format:1,runId:window.syntheticBench.runId,kind:physical?'physical-device':'local-browser',date:new Date().toISOString(),mode,policy:MODES[mode],
    target:physical?{...TARGET,os:$('os').value.trim(),browser:$('browser').value.trim(),calibrationStatus:'measured',modelNumber:$('model-number').value.trim().toUpperCase()||null}:null,
    environment:observeEnvironment(),
    cache:'Assets primed by identity hashing; cold starts mean fresh workers, not cold network downloads.',rows:[],complete:false};
  try{
    if($('artifact').files[0])report.deviceArtifact=await artifactEvidence($('artifact').files[0]);
    report.deviceIdentity=assessIdentity(report.environment,report.target,report.deviceArtifact);
    if(report.deviceIdentity.status==='inconsistent')throw Error(report.deviceIdentity.inconsistencies.join(' '));
    $('status').textContent='Hashing source and calibrating page and worker…';
    Object.assign(report,await sourceIdentity());
    if(signal.aborted)throw Error('Stopped');
    report.calibration=await calibration({signal});
    const corpus=await (await fetch('./js/synthetic-bench/corpus.json')).json();
    report.rows=await runSuite(corpus,{mode,signal,onRow:(row,rows)=>{
      report.rows=[...rows];report.summary=summarize(rows);
      $('status').textContent=`${rows.length} trials recorded: ${row.group} (${row.status})`;
      $('results').textContent=JSON.stringify(report.summary,null,2);
    }});
    report.complete=!signal.aborted;
    $('status').textContent=report.complete?'Completed. Download JSON for comparison.':'Stopped. Partial results are available.';
  }catch(error){report.error=String(error?.message??error);$('status').textContent=report.error;}
  finally{report.summary=summarize(report.rows);$('run').disabled=false;$('stop').disabled=true;$('save').disabled=false;controller=null;}
};
$('save').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='sudoku-device-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

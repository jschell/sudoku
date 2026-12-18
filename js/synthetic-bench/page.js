import {normalizeConfiguration} from './config.js';
import {downloadIdentity} from './download.js';
import {mountReleaseView} from './release-view.js';
import { calibration, runSuite } from './client.js';
import { summarize, summarizeDiagnostics, compareGenerationPairs, MODES, TARGET, suiteSize } from './core.js';
import { sourceIdentity } from './identity.js';
import { observeEnvironment, detectDevice, assessIdentity, artifactEvidence, SE2022_MODELS } from './device.js';
const $ = id => document.getElementById(id);
const newRunId = () => globalThis.crypto?.randomUUID?.() ?? `run-${Date.now()}-${Math.round((globalThis.performance?.now?.()??0)*1000)}`;
const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
let controller = null, report = null, tick = null, runStarted = 0, taskStarted = 0, activeTask = null;
let stopReason = null;
window.syntheticBench = { calibration, runSuite, sourceIdentity, observeEnvironment, runId:newRunId(), get report(){ return report; } };
$('run-id').textContent = window.syntheticBench.runId;
const releaseView=mountReleaseView();

function showDetection(environment) {
  const detected = detectDevice(environment);
  $('detected-device').textContent = detected.label;
  $('detected-browser').textContent = detected.browser.label;
  $('detected-os').textContent = detected.os.label;
  $('detected-display').textContent = detected.display;
  $('detection-note').textContent = [...detected.notes, ...(detected.automationReported ? ['Browser reports automation.'] : [])].join(' ');
  $('browser').placeholder = `${detected.browser.label} (detected)`;
  $('os').placeholder = detected.os.version ? `${detected.os.label} (reported)` : 'Optional — actual version is hidden by the browser';
  return detected;
}
const initialEnvironment = observeEnvironment();
showDetection(initialEnvironment);
const required = {worker:'Web Workers',webCrypto:'Web Crypto',monotonicClock:'performance.now'};
const missing = Object.entries(required).filter(([key])=>!initialEnvironment.capabilities[key]).map(([,label])=>label);
if (missing.length) {
  $('run').disabled = true;
  $('detection-note').textContent += ` This browser cannot run the benchmark: ${missing.join(', ')} unavailable. Use HTTPS and a supported browser.`;
}
function stop(reason='user') {
  if (!controller || controller.signal.aborted) return;
  stopReason = reason;
  controller.abort();
  $('status').textContent = 'Stopping…';
}
$('stop').onclick = () => stop('user');
document.addEventListener('visibilitychange',()=>{ if(document.hidden) stop('page-hidden'); });
window.addEventListener('pagehide',()=>stop('page-left'));
const seconds = ms => `${(ms/1000).toFixed(1)} s`;
function updateClock() {
  if (!runStarted) return;
  const elapsed = `Total elapsed: ${seconds(performance.now()-runStarted)}`;
  const taskTime = activeTask ? ` · Current check: ${seconds(performance.now()-taskStarted)}${activeTask.budgetMs?` / ${seconds(activeTask.budgetMs)} budget`:''}` : '';
  $('timing').textContent = elapsed + taskTime;
}
function taskLabel(task) {
  if (task.kind === 'cold-count') return `Worker startup ${task.repeat+1}`;
  if (task.kind === 'backend-init') return `Preparing ${task.backend==='js'?'JavaScript':'Wasm uniqueness hybrid'} backend`;
  if (task.kind === 'generate') return `${task.level===4?'Expert':'Master'} generation · ${task.symmetry==='rot180'?'rotational symmetry':'no symmetry'}${task.backend?` · ${task.backend==='js'?'JavaScript':'Wasm uniqueness hybrid'}`:''}${task.scheduler&&task.scheduler.policy!=='timer-checkpoints'?' · '+task.scheduler.policy:''}${task.profile?' · instrumented':''}`;
  const kind = task.kind==='warmup' ? 'Warmup' : task.kind==='grade' ? 'Import grading' : 'Solution counting';
  return `${kind} · ${task.fixture?.id ?? task.group}${task.limit?` · cap ${task.limit}`:''}${task.repeat!=null?` · repeat ${task.repeat+1}`:''}`;
}
function suiteProgress(event) {
  $('status').textContent = report?.diagnosticInstrumentation?'Running diagnostic checks':'Running checks';
  $('progress').max = event.total;
  $('progress').value = event.completed;
  $('completed').textContent = `${event.completed} / ${event.total} checks recorded (${Math.floor(event.completed/event.total*100)}%)`;
  const categoryNames={'cold-count':'Worker startups','backend-init':'Backend preparation',warmup:'Warmups',count:'Solution counting',grade:'Import grading',generate:'Generation'};
  $('phase-progress').textContent = `${categoryNames[event.category]}: ${event.categoryCompleted} / ${event.categoryTotal} checks recorded`;
  if (event.phase === 'running') {
    activeTask = event.task;
    taskStarted = performance.now();
    $('current-test').textContent = `${taskLabel(event.task)} · check ${event.categoryCompleted+1} of ${event.categoryTotal}`;
  } else activeTask = null;
  if (report) report.progress = {stage:event.stage,completed:event.completed,total:event.total,currentCheck:taskLabel(event.task),category:event.category,categoryCompleted:event.categoryCompleted,categoryTotal:event.categoryTotal};
  updateClock();
}
const detailData=()=>report?.pairedGeneration||report?.diagnosticInstrumentation?{summary:report.summary,...(report.pairedGeneration?{generationPairs:report.generationPairs}:{}),...(report.diagnosticInstrumentation?{diagnostics:report.diagnostics}: {})}:report?.summary??[];
function updateResults() {
  releaseView.observeRows(report.rows);
  report.diagnosticRelease=releaseView.snapshot();
  report.summary = summarize(report.rows);
  if(report.pairedGeneration)report.generationPairs=compareGenerationPairs(report.rows);
  if(report.diagnosticInstrumentation)report.diagnostics=summarizeDiagnostics(report.rows);
  const problems = report.rows.filter(r=>r.status!=='ok'&&r.status!=='cancelled').length;
  const timeouts = report.rows.filter(r=>['timeout','watchdog'].includes(r.status)).length;
  $('outcomes').textContent = `${report.rows.length} recorded · ${problems} unsuccessful · ${timeouts} timed out`;
  if ($('results').parentElement.open) $('results').textContent = JSON.stringify(detailData(),null,2);
}
$('results').parentElement.addEventListener('toggle',()=>{ if(report) $('results').textContent=JSON.stringify(detailData(),null,2); });

$('run').onclick = async () => {
  releaseView.pause();
  controller = new AbortController();
  const signal = controller.signal, configuration=normalizeConfiguration({mode:$('mode').value,backend:$('backend').value,scope:$('test-scope').value,diagnosticProfile:$('diagnostic-profile').checked,workerPolicy:$('reuse-workers').checked?'reuse-per-backend':'fresh',scheduler:$('scheduler').value});
  const {mode,scope,diagnosticProfile}=configuration,pairedGeneration=configuration.backend==='paired',reuseWorkers=configuration.workerPolicy==='reuse-per-backend';
  runStarted = performance.now(); activeTask = null; stopReason = null;
  $('run').disabled = true; $('configuration').disabled = true; $('stop').disabled = false; $('save').disabled = true;
  $('run-progress').hidden = false; $('progress').removeAttribute('value');
  $('stop').focus({preventScroll:true});
  $('run-progress').scrollIntoView({block:'start',behavior:'auto'});
  $('completed').textContent = 'Preparing…'; $('current-test').textContent = ''; $('outcomes').textContent = '';
  $('results').textContent = 'No checks recorded yet.'; $('phase-progress').textContent = '';
  $('status').textContent = diagnosticProfile?'Preparing diagnostic benchmark':'Preparing benchmark';
  $('diagnostic-state').textContent=diagnosticProfile?`Diagnostic profiling: generation phases, technique searches and timer waits. ${reuseWorkers?'Workers reused within each backend.':'Fresh worker for each generation.'} Timings include instrumentation overhead.`:`Scheduler: ${configuration.scheduler.policy}. Workers: ${configuration.workerPolicy}.`;
  window.syntheticBench.runId = newRunId(); $('run-id').textContent = window.syntheticBench.runId;
  const environment = observeEnvironment(), detected = showDetection(environment);
  const declared = {physicalSE:$('physical').checked,os:$('os').value.trim()||null,browser:$('browser').value.trim()||null,modelNumber:$('model-number').value.trim().toUpperCase()||null};
  const physical = declared.physicalSE || SE2022_MODELS.includes(declared.modelNumber);
  const target = physical ? {...TARGET,os:declared.os??detected.os.label,browser:declared.browser??detected.browser.label,
    osSource:declared.os?'declared':detected.os.source,browserSource:declared.browser?'declared':detected.browser.source,
    calibrationStatus:'pending',modelNumber:declared.modelNumber} : null;
  report = {format:1,runId:window.syntheticBench.runId,kind:physical?'physical-device':'local-browser',date:new Date().toISOString(),
    configurationVersion:2,configuration,diagnosticRelease:releaseView.snapshot(),mode,pairedGeneration,diagnosticInstrumentation:diagnosticProfile,workerPolicy:reuseWorkers?'reuse-per-backend':'fresh-per-generation',comparison:pairedGeneration?'Sequential balanced pairs; same generation seeds; JavaScript grading with Wasm clue-removal uniqueness only':null,policy:MODES[mode],target,declared,detected,environment,rows:[],complete:false,metadataWarnings:[],
    cache:'Assets primed by identity hashing; cold starts mean fresh workers, not cold network downloads.'};
  tick = setInterval(updateClock,250); updateClock();
  try {
    await paint();
    if ($('artifact').files[0]) {
      try { report.deviceArtifact = await artifactEvidence($('artifact').files[0]); }
      catch { report.metadataWarnings.push('Optional device artifact could not be read; benchmark measurements can still run.'); }
    }
    report.deviceIdentity = assessIdentity(environment,target,report.deviceArtifact);
    if(report.deviceIdentity.inconsistencies.length) report.metadataWarnings.push(...report.deviceIdentity.inconsistencies);
    if(report.metadataWarnings.length) $('detection-note').textContent=report.metadataWarnings.join(' ');
    Object.assign(report,await sourceIdentity({signal,pairedGeneration:configuration.backend!=='js',onProgress:({files})=>{
      $('status').textContent='Preparing test files'; $('completed').textContent=`${files} source files checked`;
    }}));
    if(signal.aborted) throw Error('Stopped');
    const response = await fetch('./js/synthetic-bench/corpus.json',{signal});
    if(!response.ok) throw Error('Could not load the benchmark corpus');
    const corpus = await response.json();
    report.generationPolicy={scheduler:configuration.scheduler,...corpus.generation,expertHardSteps:1,mutations:3,initializationTimeoutMs:15000,watchdogAllowanceMs:250};
    report.planned = suiteSize(corpus,mode,configuration);
    report.calibration = scope==='generation'?{status:'not-requested'}:!environment.capabilities.webAssembly?{status:'unavailable',reason:'WebAssembly unavailable for calibration probes'}:await calibration({signal,onProgress:async({scope})=>{
      $('status').textContent=scope==='page'?'Calibrating browser':'Calibrating worker';
      $('completed').textContent=`${report.planned.total} checks queued`;
      await paint();
    }});
    if(target) target.calibrationStatus=report.calibration.worker?'probe-measured':report.calibration.status;
    report.rows = await runSuite(corpus,{...configuration,signal,onProgress:suiteProgress,onRow:(row,rows)=>{
      report.rows=[...rows]; updateResults();
    }});
    report.complete = !signal.aborted;
  } catch(error) {
    if(!signal.aborted) report.error = String(error?.message??error);
  } finally {
    clearInterval(tick); tick=null; activeTask=null;
    report.elapsedMs = performance.now()-runStarted; report.finishedAt=new Date().toISOString();
    if(signal.aborted) report.stopReason=stopReason??'cancelled';
    updateResults(); updateClock();
    $('status').textContent=report.error?`Could not finish: ${report.error}`:report.complete?`Completed — ${report.rows.filter(r=>r.status!=='ok').length} unsuccessful checks`:'Stopped — partial results available';
    $('current-test').textContent=report.stopReason==='page-hidden'?'Stopped because this page became hidden.':report.stopReason==='user'?'Stopped by you.':report.complete?'All scheduled checks finished.':'';
    if(report.complete){$('progress').max=report.planned.total;$('progress').value=report.planned.total;}
    else if(!report.rows.length){$('progress').max=1;$('progress').value=0;}
    $('results').textContent=JSON.stringify(detailData(),null,2);
    $('run').disabled=false;$('configuration').disabled=false;$('stop').disabled=true;$('save').disabled=false;controller=null;releaseView.resume();
  }
};
$('save').onclick = () => {
  report.diagnosticRelease=releaseView.snapshot();
  report.download=downloadIdentity(report);
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download=report.download.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

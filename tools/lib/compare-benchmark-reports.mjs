// Offline analysis of canonical browser exports. Never attests physical hardware.
import {isDeepStrictEqual as equal} from 'node:util';
import {buildTasks,timings,quantile,compareGenerationPairs} from '../../js/synthetic-bench/core.js';
import {normalizeConfiguration} from '../../js/synthetic-bench/config.js';
const key=r=>JSON.stringify([r.backend,r.level,r.symmetry,r.seed]);
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const metrics=['elapsedMs','computeMs','initializationElapsedMs','totalElapsedMs'];
function distribution(rows){
 return Object.fromEntries(metrics.map(metric=>[metric,{allAttempts:timings(rows.map(r=>r?.[metric]).filter(finite)),successfulOnly:timings(rows.filter(r=>r?.status==='ok').map(r=>r[metric]).filter(finite))}]));
}
function statuses(rows){const counts={};for(const r of rows){const status=r?.status??'not-run';counts[status]=(counts[status]??0)+1;}return counts;}
function snapshot(r){return {date:r.date??null,kind:r.kind??null,complete:r.complete===true,configuration:r.configuration??null,release:r.diagnosticRelease??null,sourceSha256:r.sourceSha256??null,corpusSha256:r.corpusSha256??null,declared:r.declared??null,detected:r.detected??null,environment:r.environment??null,deviceIdentity:r.deviceIdentity??null,stopReason:r.stopReason??null,error:r.error??null};}
export function compareBenchmarkReports(baseline,candidate){
 const blockers=[],warnings=['Device identity and comparable temperature, power and background activity require external review; browser exports do not attest these conditions.'];
 const block=(code,detail)=>blockers.push({code,detail});
 const configs=[];
 for(const [name,r] of [['baseline',baseline],['candidate',candidate]]){
  if(r?.format!==1||r?.configurationVersion!==2||!r.configuration||!Array.isArray(r.rows))throw Error(`${name}: requires a canonical configurationVersion 2 browser export`);
  const c=normalizeConfiguration(r.configuration);configs.push(c);
  if(!['physical-device','local-browser'].includes(r.kind))block('report-kind',`${name}: not a browser measurement`);
  if(r.complete!==true||r.error)block('partial-run',`${name}: incomplete or errored run`);
  if(c.diagnosticProfile||r.diagnosticInstrumentation)block('instrumented',`${name}: diagnostic profiling cannot establish performance`);
  if(r.environment?.webdriver===true)block('automation',`${name}: browser automation reported`);
  if((r.identityWarnings??[]).length)block('identity-warnings',`${name}: source identity warnings present`);
  if(r.diagnosticRelease?.identityConsistent!==true)block('release-identity',`${name}: release identities not confirmed consistent`);
 }
 const [a,b]=configs;
 const strip=c=>{const {scheduler,...rest}=c;return rest;};
 if(!equal(strip(a),strip(b)))block('configuration-mismatch','Only scheduler policy/parameters may change in a scheduler comparison');
 if(!equal(baseline.environment,candidate.environment)||!equal(baseline.declared,candidate.declared))warnings.push('Recorded environment or declared metadata differ; review conditions before interpreting timing.');
 if(equal(a.scheduler,b.scheduler))warnings.push('The same scheduler was selected in both runs; this is a repeatability comparison.');
 for(const field of ['sourceSha256','corpusSha256'])if(typeof baseline[field]!=='string'||!baseline[field]||baseline[field]!==candidate[field])block('identity-mismatch',`${field} missing or different`);
 if(!equal(baseline.generationPolicy&&{...baseline.generationPolicy,scheduler:null},candidate.generationPolicy&&{...candidate.generationPolicy,scheduler:null})||!baseline.generationPolicy)block('generation-policy','Generation/search policy missing or different');
 for(const field of ['version','buildId','loadedKernel'])if(!equal(baseline.diagnosticRelease?.[field],candidate.diagnosticRelease?.[field])||baseline.diagnosticRelease?.[field]==null&&field!=='loadedKernel')block('release-mismatch',`${field} missing or different`);
 if(a.backend!=='js'&&(!baseline.diagnosticRelease?.loadedKernel?.binarySha256||!candidate.diagnosticRelease?.loadedKernel?.binarySha256))block('kernel-missing','Actual loaded kernel digest required for hybrid work');
 for(const [name,r] of [['baseline',baseline],['candidate',candidate]])for(const pair of compareGenerationPairs(r.rows))if(pair.bothSucceeded&&!pair.samePuzzle)block('backend-puzzle-mismatch',`${name}: ${pair.pairId}`);
 const maps=[],expected=new Map();
 for(const [name,r,c] of [['baseline',baseline,a],['candidate',candidate,b]]){
  const map=new Map();maps.push(map);
  let tasks=[];
  try{tasks=buildTasks({cases:[],generation:r.generationPolicy},c.mode,c).filter(t=>t.kind==='generate');}
  catch{block('task-plan',`${name}: cannot reconstruct expected generation tasks`);}
  if(!tasks.length)block('empty-plan',`${name}: no generation tasks planned`);
  const planned=new Set(tasks.map(key));
  for(const t of tasks)expected.set(key(t),t);
  for(const row of r.rows.filter(x=>x.kind==='generate')){
   const k=key(row);
   if(map.has(k))block('duplicate-trial',`${name}: ${k}`);
   map.set(k,row);
   if(!planned.has(k))block('unexpected-trial',`${name}: ${k}`);
   expected.set(k,row);
   if(!equal(row.requestedScheduler,c.scheduler))block('requested-policy',`${name}: ${k}`);
   if(row.effectiveScheduler){
    const actual=row.effectiveScheduler;
    if(actual.actual!==c.scheduler.policy||actual.requested!==c.scheduler.policy||actual.chunkMs!==c.scheduler.chunkMs)block('effective-policy',`${name}: ${k}`);
   }else if(row.status==='ok')block('effective-policy',`${name}: successful trial lacks effective policy: ${k}`);
   if(!finite(row.elapsedMs))block('invalid-timing',`${name}: ${k}`);
   if(row.backend==='wasm-uniqueness'&&row.status==='ok'&&row.backendMetadata?.binarySha256!==r.diagnosticRelease?.loadedKernel?.binarySha256)block('row-kernel',`${name}: ${k}`);
   if(row.status==='ok'&&!row.result?.puzzle)block('missing-puzzle',`${name}: ${k}`);
  }
  for(const t of tasks)if(!map.has(key(t)))block('missing-trial',`${name}: ${key(t)}`);
  if(c.backend==='paired')for(const t of tasks.filter(t=>t.backend==='js')){
   const js=map.get(key(t)),wasm=map.get(key({...t,backend:'wasm-uniqueness'}));
   if(js?.status==='ok'&&wasm?.status==='ok'&&!equal(js.result?.puzzle,wasm.result?.puzzle))block('backend-puzzle-mismatch',`${name}: ${t.seed}`);
  }
 }
 const cells=new Map();
 for(const [k,t] of expected){
  const id=JSON.stringify([t.backend,t.level,t.symmetry]);
  if(!cells.has(id))cells.set(id,{backend:t.backend,level:t.level,symmetry:t.symmetry,baseline:[],candidate:[],pairs:[]});
  const cell=cells.get(id),left=maps[0].get(k),right=maps[1].get(k);
  cell.baseline.push(left);cell.candidate.push(right);
  const common=left?.status==='ok'&&right?.status==='ok',same=common?equal(left.result?.puzzle,right.result?.puzzle):null;
  if(common&&!same)block('puzzle-mismatch',k);
  if(left&&right&&(!equal(left.pairOrder,right.pairOrder)||left.pairPosition!==right.pairPosition))block('trial-order',k);
  cell.pairs.push({seed:t.seed,baselineStatus:left?.status??'not-run',candidateStatus:right?.status??'not-run',samePuzzle:same,
   elapsedSavedMs:common&&finite(left.elapsedMs)&&finite(right.elapsedMs)?left.elapsedMs-right.elapsedMs:null,
   improvementPercent:common&&finite(left.elapsedMs)&&left.elapsedMs>0&&finite(right.elapsedMs)?100*(left.elapsedMs-right.elapsedMs)/left.elapsedMs:null});
 }
 const output=[...cells.values()].map(c=>{
  const summarize=rows=>({trials:rows.length,observed:rows.filter(Boolean).length,statusCounts:statuses(rows),timing:distribution(rows)});
  return {backend:c.backend,level:c.level,symmetry:c.symmetry,baseline:summarize(c.baseline),candidate:summarize(c.candidate),commonSuccesses:c.pairs.filter(p=>p.samePuzzle!==null).length,
   pairedElapsedSavedMs:timings(c.pairs.map(p=>p.elapsedSavedMs).filter(Number.isFinite)),pairedImprovementPercent:{n:c.pairs.filter(p=>Number.isFinite(p.improvementPercent)).length,p50:quantile(c.pairs.map(p=>p.improvementPercent),.5),p95:quantile(c.pairs.map(p=>p.improvementPercent),.95)},pairs:c.pairs};
 });
 return {format:1,kind:'scheduler-report-comparison',eligibleForPerformanceReview:blockers.length===0,blockers,warnings,
  interpretation:'Positive paired savings favor the candidate. Timings are observed wall time, not CPU. Eligibility is a consistency check, not physical attestation or adoption approval. Quick runs are smoke evidence only. Puzzle equality is observational, not an independent uniqueness or solution proof. Raw inputs and every failed/missing trial must be retained.',baseline:snapshot(baseline),candidate:snapshot(candidate),backendPairs:{baseline:compareGenerationPairs(baseline.rows),candidate:compareGenerationPairs(candidate.rows)},cells:output};
}

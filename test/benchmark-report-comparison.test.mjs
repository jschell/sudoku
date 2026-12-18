import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compareBenchmarkReports} from '../tools/lib/compare-benchmark-reports.mjs';
import {buildTasks} from '../js/synthetic-bench/core.js';
import {normalizeConfiguration} from '../js/synthetic-bench/config.js';
function report(scheduler='timer-checkpoints'){
 const configuration=normalizeConfiguration({backend:'paired',scope:'generation',scheduler});
 const generationPolicy={levels:[4,5],symmetries:['none','rot180'],seedPrefix:'fixture',budgetMs:8000,scheduler:configuration.scheduler};
 const rows=buildTasks({generation:generationPolicy},'quick',configuration).map(t=>({...t,status:'ok',elapsedMs:scheduler==='timer-checkpoints'?100:70,computeMs:60,initializationElapsedMs:20,totalElapsedMs:scheduler==='timer-checkpoints'?120:90,
  backendMetadata:t.backend==='wasm-uniqueness'?{binarySha256:'kernel'}:{},requestedScheduler:configuration.scheduler,effectiveScheduler:{requested:scheduler,actual:scheduler,chunkMs:configuration.scheduler.chunkMs},result:{puzzle:{givens:t.seed,solution:'fixture'}}}));
 return {format:1,configurationVersion:2,configuration,generationPolicy,kind:'local-browser',complete:true,sourceSha256:'source',corpusSha256:'corpus',diagnosticRelease:{version:'1.2.0',buildId:'build',identityConsistent:true,loadedKernel:{binarySha256:'kernel'}},rows};
}
const compare=(change=()=>{})=>{const a=report(),b=report('message-chunks');change(a,b);return compareBenchmarkReports(a,b);};
test('scheduler comparison keeps all cells, timing scopes and paired improvement without mutation',()=>{
 const a=report(),b=report('message-chunks'),copy=structuredClone([a,b]),r=compareBenchmarkReports(a,b);
 assert.equal(r.eligibleForPerformanceReview,true);assert.equal(r.cells.length,8);
 assert.equal(r.cells[0].pairedImprovementPercent.p50,30);assert.equal(r.cells[0].pairedElapsedSavedMs.p50Ms,30);
 assert.equal(r.cells[0].baseline.timing.totalElapsedMs.allAttempts.p50Ms,120);
 assert.deepEqual([a,b],copy);
});
test('failed and missing trials remain visible with separate successful distributions',()=>{
 const r=compare((a,b)=>{a.rows[0].status='timeout';b.rows.shift();b.complete=false;});
 assert.equal(r.eligibleForPerformanceReview,false);
 const cell=r.cells[0];assert.deepEqual(cell.baseline.statusCounts,{timeout:1});assert.deepEqual(cell.candidate.statusCounts,{'not-run':1});
 assert.equal(cell.baseline.timing.elapsedMs.allAttempts.n,1);assert.equal(cell.baseline.timing.elapsedMs.successfulOnly.n,0);assert.equal(cell.candidate.timing.elapsedMs.allAttempts.n,0);
 assert.equal(cell.pairs[0].improvementPercent,null);assert(r.blockers.some(x=>x.code==='missing-trial'));
});
for(const [code,mutate] of [
 ['identity-mismatch',(a,b)=>b.sourceSha256='other'],
 ['generation-policy',(a,b)=>b.generationPolicy.budgetMs=9000],
 ['configuration-mismatch',(a,b)=>b.configuration={...b.configuration,workerPolicy:'reuse-per-backend'}],
 ['instrumented',(a,b)=>b.diagnosticInstrumentation=true],
 ['effective-policy',(a,b)=>b.rows[0].effectiveScheduler.actual='timer-checkpoints'],
 ['duplicate-trial',(a,b)=>b.rows.push(b.rows[0])],
 ['puzzle-mismatch',(a,b)=>b.rows[0].result.puzzle.solution='other'],
 ['release-identity',(a,b)=>b.diagnosticRelease.identityConsistent=false],
 ['kernel-missing',(a,b)=>b.diagnosticRelease.loadedKernel=null],
 ['row-kernel',(a,b)=>b.rows.find(r=>r.backend==='wasm-uniqueness').backendMetadata.binarySha256='other'],
 ['empty-plan',(a,b)=>b.generationPolicy.levels=[]],
 ['invalid-timing',(a,b)=>b.rows[0].elapsedMs=null],
 ['trial-order',(a,b)=>b.rows[0].pairPosition=1],
])test(`incompatible ${code} is explicitly blocked`,()=>{const r=compare(mutate);assert.equal(r.eligibleForPerformanceReview,false);assert(r.blockers.some(x=>x.code===code));});
test('legacy reports require a fresh canonical export rather than guessed configuration',()=>{
 assert.throws(()=>compareBenchmarkReports({format:1,rows:[]},report()),/configurationVersion 2/);
});
test('CLI hashes exact artifacts, exits nonzero for blockers and cannot overwrite raw inputs',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'benchmark-compare-'));
 try{
  const a=join(dir,'a.json'),b=join(dir,'b.json'),out=join(dir,'out.json');
  await writeFile(a,JSON.stringify(report()));const candidate=report('message-chunks');candidate.complete=false;await writeFile(b,JSON.stringify(candidate));
  const result=spawnSync(process.execPath,['tools/compare-benchmark-reports.mjs',a,b,`--out=${out}`],{encoding:'utf8'});
  assert.equal(result.status,2,result.stderr);const saved=JSON.parse(await readFile(out));assert.match(saved.artifacts[0].sha256,/^[a-f0-9]{64}$/);
  const original=await readFile(a,'utf8');const overwrite=spawnSync(process.execPath,['tools/compare-benchmark-reports.mjs',a,b,`--out=${join(dir,'.','a.json')}`],{encoding:'utf8'});
  assert.notEqual(overwrite.status,0);assert.equal(await readFile(a,'utf8'),original);
 }finally{await rm(dir,{recursive:true,force:true});}
});

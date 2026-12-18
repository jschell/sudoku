import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
test('grading study retains matched traces, balanced rows, provenance and separate attribution',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'grading-study-'));
 try{
  const out=join(dir,'report.json'),r=spawnSync(process.execPath,['tools/bench-grading.mjs','--repeats=1','--sample=corpus',`--out=${out}`],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
  const p=JSON.parse(await readFile(out));assert.equal(p.complete,true);assert.equal(p.rows.length,p.fixtures.length*2);assert.equal(p.pairs.length,p.fixtures.length);assert.equal(p.attribution.length,p.fixtures.length);
  assert.match(p.fixtureSha256,/^[a-f0-9]{64}$/);assert(p.files['js/engine-v4/grader.js']);
  for(const pair of p.pairs){const rows=p.rows.filter(r=>r.fixture===pair.fixture);assert.equal(rows[0].traceSha256,rows[1].traceSha256);assert.notEqual(rows[0].implementation,rows[1].implementation);}
  assert.deepEqual(new Set(p.rows.filter(r=>r.implementation==='reference').map(r=>r.position)),new Set([0,1]));
  const bad=spawnSync(process.execPath,['tools/bench-grading.mjs','--sample=holdout'],{encoding:'utf8'});assert.notEqual(bad.status,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
for(const candidate of ['all','scratch'])test(`grading study ${candidate} preserves controls, paired contrasts and cohort data`,async()=>{
 const dir=await mkdtemp(join(tmpdir(),'scratch-study-'));
 try{
  const out=join(dir,'report.json'),r=spawnSync(process.execPath,['tools/bench-grading.mjs','--repeats=1','--sample=corpus',`--candidate=${candidate}`,`--out=${out}`],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
  const p=JSON.parse(await readFile(out)),n=p.fixtures.length,k=candidate==='all'?3:2;assert.equal(p.candidate,candidate);assert.equal(p.rows.length,n*k);assert.equal(p.pairs.length,n*(k-1));assert.equal(p.fixtureSummary.length,n*k);
  for(const f of p.fixtures){const rows=p.rows.filter(r=>r.fixture===f.id);assert.equal(new Set(rows.map(r=>r.traceSha256)).size,1);assert.equal(new Set(rows.map(r=>r.implementation)).size,k);}
  assert.equal(p.traversalPairs.length,candidate==='all'?n:0);assert(p.attribution.every(a=>a.scratch));
  for(const name of new Set(p.rows.map(r=>r.implementation))){const positions=[...new Set(p.rows.filter(r=>r.implementation===name).map(r=>r.position))];assert.equal(positions.length,k);}
  assert(p.cohortSummary.every(x=>Number.isFinite(x.totalMs)&&x.n>0));
  const bad=spawnSync(process.execPath,['tools/bench-grading.mjs','--candidate=invalid'],{encoding:'utf8'});assert.notEqual(bad.status,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});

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

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {gradingPlan,gradingSummary,IMPLEMENTATIONS} from '../js/grading-bench/core.js';
const corpus=JSON.parse(readFileSync(new URL('../js/grading-bench/corpus.json',import.meta.url)));
test('phone corpus is reproducible from development inputs and balanced plans preserve explicit counts',()=>{
 const check=spawnSync(process.execPath,['tools/build-grading-corpus.mjs','--check'],{encoding:'utf8'});assert.equal(check.status,0,check.stderr);
 for(const [mode,total,fixtures,repeats]of[['quick',72,12,1],['full',1092,52,6]]){
  const plan=gradingPlan(corpus,mode);assert.equal(plan.total,total);assert.equal(plan.fixtures.length,fixtures);assert.equal(plan.repeats,repeats);
  assert.equal(plan.tasks.filter(t=>t.phase==='warmup').length,fixtures*3);
  for(const impl of IMPLEMENTATIONS){const rows=plan.tasks.filter(t=>t.phase==='measured'&&t.implementation===impl);assert.equal(rows.length,fixtures*repeats);for(const pos of [0,1,2])assert.equal(rows.filter(r=>r.position===pos).length,rows.length/3);}
 }
 assert.throws(()=>gradingPlan(corpus,'invalid'));
});
test('grading summaries omit warmup timing but retain failures and unobserved successful data',()=>{
 const rows=[{phase:'warmup',implementation:'reference',status:'ok',computeMs:999},{phase:'measured',implementation:'reference',fixture:'a',status:'ok',computeMs:10},{phase:'measured',implementation:'reference',fixture:'b',status:'watchdog'}];
 const summary=gradingSummary(rows).find(r=>r.implementation==='reference');assert.equal(summary.trials,2);assert.equal(summary.succeeded,1);assert.equal(summary.allObserved.n,1);assert.equal(summary.allObserved.p50Ms,10);assert.equal(summary.failures[0].status,'watchdog');
});

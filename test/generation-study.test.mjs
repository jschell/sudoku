import { test } from 'node:test';
import assert from 'node:assert/strict';
import { studyCases, summarizeStudy } from '../js/generation-study.js';
test('study covers both hard levels and symmetries with distinct reproducible seeds',()=>{
  const trials=studyCases();assert.equal(trials.length,20);assert.equal(new Set(trials.map(t=>t.seed)).size,20);
  assert.deepEqual(studyCases(),trials);for(const t of trials)assert.equal(t.budgetMs,8000);
});
test('study reports failures, watchdogs and deadline overruns instead of only successful timing',()=>{
  const rows=[{level:4,symmetry:'rot180',elapsedMs:100,succeeded:true,withinBudget:true,rejectedOffTarget:2},
    {level:4,symmetry:'rot180',elapsedMs:8100,succeeded:true,withinBudget:false},
    {level:4,symmetry:'rot180',elapsedMs:10500,succeeded:false,withinBudget:false,watchdog:true}];
  const s=summarizeStudy(rows)[0];assert.equal(s.runs,3);assert.equal(s.succeeded,2);assert.equal(s.withinBudget,1);assert.equal(s.watchdogTerminations,1);
  assert.equal(s.successP95Ms,8100);assert.equal(s.allRunP95Ms,10500);assert.equal(s.rejectedOffTarget,2);
  assert.equal(summarizeStudy([])[0].successP95Ms,null);
});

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

test('checked-in pilot reports every trial and independent rating without hiding misses', async()=>{
  const {readFileSync}=await import('node:fs');const {createHash}=await import('node:crypto');
  const {difficultyForScore}=await import('../js/difficulty.js');
  const {SE_JAR_SHA256,parseSETraces}=await import('../tools/se-audit-lib.mjs');
  const read=p=>readFileSync(new URL('../calibration/'+p,import.meta.url),'utf8');
  const r=JSON.parse(read('generation-study-node.json')),a=JSON.parse(read('generation-study-se.json'));
  const raw=parseSETraces(read('generation-study-se-output.txt'));
  assert.equal(a.jarSha256,SE_JAR_SHA256);assert.equal(r.rows.length,20);assert.deepEqual(r.summary,summarizeStudy(r.rows));
  const accepted=r.rows.filter(row=>row.puzzle);
  assert.equal(Object.keys(a.records).length,accepted.length);
  assert.equal(a.inputSha256,createHash('sha256').update(accepted.map(row=>row.puzzle.givens).join('\n')+'\n').digest('hex'));
  for(const row of accepted){const entry=a.records[row.puzzle.givens];assert.equal(entry.se,raw[row.puzzle.givens].se);assert.equal(row.independentSE.score,entry.se);assert.equal(row.independentSE.level,difficultyForScore(entry.se));assert.equal(row.independentSE.matchesRequestedLevel,difficultyForScore(entry.se)===row.level);}
  for(const summary of r.independentSummary){const trials=r.rows.filter(row=>row.level===summary.level),rated=trials.filter(row=>row.independentSE);assert.equal(summary.trials,trials.length);assert.equal(summary.locallyAccepted,rated.length);assert.equal(summary.independentMatches,rated.filter(row=>row.independentSE.matchesRequestedLevel).length);}
});

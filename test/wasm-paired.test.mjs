import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildTasks,suiteSize,compareGenerationPairs,summarizeDiagnostics} from '../js/synthetic-bench/core.js';
const corpus=JSON.parse(await readFile(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));
test('paired generation preserves fixtures and seeds with balanced sequential ordering',()=>{
  for(const mode of ['quick','full']){
    const baseline=buildTasks(corpus,mode),paired=buildTasks(corpus,mode,{pairedGeneration:true});
    assert.deepEqual(paired.filter(t=>t.kind!=='generate'),baseline.filter(t=>t.kind!=='generate'));
    const generation=paired.filter(t=>t.kind==='generate'),original=baseline.filter(t=>t.kind==='generate');
    assert.equal(generation.length,original.length*2);
    for(let i=0;i<original.length;i++){
      const pair=generation.slice(i*2,i*2+2);
      assert.deepEqual(new Set(pair.map(t=>t.backend)),new Set(['js','wasm-uniqueness']));
      assert.ok(pair.every(t=>t.seed===original[i].seed&&t.budgetMs===original[i].budgetMs&&t.pairId===original[i].seed));
      assert.equal(pair[0].backend,i%2===0?'js':'wasm-uniqueness');
      assert.equal(pair[0].pairPosition,0);assert.equal(pair[1].pairPosition,1);
    }
  }
  assert.deepEqual(suiteSize(corpus,'quick'),{measured:114,warmups:36,total:150});
  assert.deepEqual(suiteSize(corpus,'quick',{pairedGeneration:true}),{measured:118,warmups:36,initializations:8,total:162});
  assert.deepEqual(suiteSize(corpus,'full',{pairedGeneration:true}),{measured:1490,warmups:36,initializations:400,total:1926});
});
test('pair comparison retains failures and unfinished pairs instead of asserting equivalence',()=>{
  const rows=[
    {kind:'generate',backend:'js',pairId:'a',status:'ok',elapsedMs:10,result:{puzzle:{givens:'test'}},totalElapsedMs:13},
    {kind:'generate',backend:'wasm-uniqueness',pairId:'a',status:'ok',elapsedMs:8,result:{puzzle:{givens:'test'}},totalElapsedMs:15},
    {kind:'generate',backend:'js',pairId:'b',status:'timeout',elapsedMs:8000},
    {kind:'generate',backend:'wasm-uniqueness',pairId:'b',status:'unavailable',elapsedMs:0},
    {kind:'generate',backend:'js',pairId:'c',status:'cancelled',elapsedMs:1},
  ];
  const pairs=compareGenerationPairs(rows);
  assert.equal(pairs.length,3);assert.equal(pairs[0].samePuzzle,true);assert.equal(pairs[0].elapsedSavedMs,2);
  assert.equal(pairs[1].complete,true);assert.equal(pairs[1].bothSucceeded,false);assert.equal(pairs[1].samePuzzle,null);
  assert.equal(pairs[2].complete,false);assert.equal(pairs[2].wasmStatus,'not-run');
});

test('diagnostics preserve workload accounting and finder errors without mixing ordinary runs',()=>{
 assert.deepEqual(suiteSize(corpus,'quick',{diagnosticProfile:true}),{measured:114,warmups:36,initializations:4,total:154});
 assert.equal(suiteSize(corpus,'full',{diagnosticProfile:true}).total,1526);
 assert.equal(suiteSize(corpus,'quick',{pairedGeneration:true,diagnosticProfile:true}).total,162);
 const plain=buildTasks(corpus,'quick'),diagnostic=buildTasks(corpus,'quick',{diagnosticProfile:true});
 assert.ok(plain.every(t=>!t.profile));
 assert.deepEqual(plain.filter(t=>t.kind!=='generate'),diagnostic.filter(t=>t.kind!=='generate'));
 assert.ok(diagnostic.filter(t=>t.kind==='generate').every(t=>t.profile===true&&t.backend==='js'));
 const profile={phases:{grade:{calls:2,elapsedMs:10,errors:1}},yield:{calls:3,elapsedMs:6,errors:0},grading:{finders:{search:{calls:2,elapsedMs:7,hits:0,nulls:1,errors:1}}}};
 const r=summarizeDiagnostics([
  {kind:'generate',backend:'js',status:'timeout',diagnosticInstrumentation:true,result:{elapsedMs:20,profile}},
  {kind:'generate',backend:'js',status:'watchdog',diagnosticInstrumentation:true},
  {kind:'generate',backend:'wasm-uniqueness',status:'unavailable',diagnosticInstrumentation:true},
  {kind:'generate',backend:'ignored',status:'ok'},
 ]);
 const a=r.backends.find(b=>b.backend==='js');
 assert.equal(r.backends.length,2);assert.equal(a.trials,2);assert.equal(a.observedTrials,1);assert.equal(a.unobservedTrials,1);
 assert.equal(a.grading.finders.search.errors,1);assert.equal(a.grading.finders.search.nulls,1);
 assert.equal(a.phases.grade.elapsedMs,10);assert.equal(a.otherAndInstrumentationMs,4);
 assert.deepEqual(a.statusCounts,{timeout:1,watchdog:1});
 assert.equal(r.backends.find(b=>b.backend==='wasm-uniqueness').unobservedTrials,1);
});

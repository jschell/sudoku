import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildTasks,suiteSize,compareGenerationPairs} from '../js/synthetic-bench/core.js';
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

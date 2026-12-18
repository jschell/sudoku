import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeConfiguration} from '../js/synthetic-bench/config.js';
import {buildTasks,suiteSize} from '../js/synthetic-bench/core.js';
const corpus=JSON.parse(readFileSync(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));
test('all 48 configurations retain the exact workload with truthful preparation and totals',()=>{
 let combinations=0;
 for(const backend of ['js','wasm-uniqueness','paired'])for(const scope of ['suite','generation'])for(const mode of ['quick','full'])for(const diagnosticProfile of [false,true])for(const workerPolicy of ['fresh','reuse-per-backend']){
  const c=normalizeConfiguration({backend,scope,mode,diagnosticProfile,workerPolicy});combinations++;
  const tasks=buildTasks(corpus,mode,c),size=suiteSize(corpus,mode,c),gen=tasks.filter(t=>t.kind==='generate');
  const n=mode==='quick'?4:200;assert.equal(gen.length,n*(backend==='paired'?2:1));
  assert.ok(gen.every(t=>t.budgetMs===8000&&Boolean(t.profile)===diagnosticProfile));
  assert.deepEqual(new Set(gen.map(t=>t.backend)),new Set(backend==='paired'?['js','wasm-uniqueness']:[backend]));
  assert.equal(size.total,size.measured+size.warmups+(size.initializations??0));
  if(scope==='generation'){assert.equal(tasks.length,gen.length);assert.equal(size.warmups,0);assert.equal(size.total,gen.length*2);}
  else assert.equal(tasks.filter(t=>t.kind!=='generate').length,(mode==='quick'?3:30)*corpus.cases.length*3);
  if(backend!=='paired')assert.ok(gen.every(t=>t.pairId===undefined));
  else for(let i=0;i<gen.length;i+=2){assert.equal(gen[i].seed,gen[i+1].seed);assert.equal(gen[i].backend,i/2%2===0?'js':'wasm-uniqueness');}
  assert.equal(Object.isFrozen(c),true);
 }
 assert.equal(combinations,48);
});
test('legacy adapters remain explicit and conflicting selections are rejected',()=>{
 assert.equal(normalizeConfiguration({pairedGeneration:true}).backend,'paired');
 assert.equal(normalizeConfiguration({reuseWorkers:true}).workerPolicy,'reuse-per-backend');
 for(const c of [{backend:'wasm'},{scope:'unknown'},{mode:'small'},{workerPolicy:'shared'},{diagnosticProfile:'true'},{backend:'js',pairedGeneration:true},{workerPolicy:'fresh',reuseWorkers:true}])assert.throws(()=>normalizeConfiguration(c));
 assert.equal(suiteSize(corpus).total,150);assert.equal(suiteSize(corpus,'full').total,1326);
});

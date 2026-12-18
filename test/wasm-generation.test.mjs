import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGenerationBackend} from '../js/experimental/generator.js';
import {generateWithStats as reference} from '../js/engine-v4/generator.js';

const stable=({elapsedMs,phases,profile,scheduler,...r})=>r;
const cases=[
 [1,'parity:easy:雪','rot180'],
 [4,'synthetic-se-v1:rot180:4:0','rot180'],
 [5,'synthetic-se-v1:none:5:0','none'],
];
test('experimental JS preserves reference generation at a fixed work budget',async()=>{
 const js=await createGenerationBackend();
 for(const [level,seed,symmetry] of cases){
  const options={maxAttempts:2,mutations:1,symmetry};
  assert.deepEqual(stable(js.generateWithStats(level,seed,options)),stable(reference(level,seed,options)));
 }
});
test('hybrid Wasm uniqueness preserves generation and asynchronous checkpoints',async()=>{
 const js=await createGenerationBackend();
 const wasm=await createGenerationBackend({backend:'wasm-uniqueness'});
 assert.equal(wasm.metadata.kind,'hybrid');
 assert.match(wasm.metadata.binarySha256,/^[a-f0-9]{64}$/);
 for(const [level,seed,symmetry] of cases){
  const options={maxAttempts:2,mutations:1,symmetry};
  assert.deepEqual(stable(wasm.generateWithStats(level,seed,options)),stable(js.generateWithStats(level,seed,options)));
 }
 let yields=0;
 const options={maxAttempts:1,mutations:0,yieldFn:async()=>{yields++;}};
 assert.deepEqual(stable(await wasm.generateAsync(4,'async',options)),stable(wasm.generateWithStats(4,'async',options)));
 assert.ok(yields>0);
});
test('generation stops at policy bounds and optional profiling leaves results unchanged',async()=>{
 for(const backend of ['js','wasm-uniqueness']){
  const b=await createGenerationBackend({backend});
  assert.equal(b.generateWithStats(4,'timeout',{budgetMs:0}).reason,'timeout');
  assert.equal(b.generateWithStats(4,'stop',{maxAttempts:1,isStopped:()=>true}).reason,'stopped');
  let stopped=false;
  const cancelled=await b.generateAsync(4,'cancel',{maxAttempts:1,isStopped:()=>stopped,yieldFn:async()=>{stopped=true;}});
  assert.equal(cancelled.reason,'stopped');
  const options={maxAttempts:1,mutations:0};
  const plain=b.generateWithStats(4,'profile',options),profiled=b.generateWithStats(4,'profile',{...options,profile:true});
  assert.deepEqual(stable(plain),stable(profiled));
  assert.equal(profiled.phases.fill.calls,1);assert.ok(profiled.phases.uniqueness.calls>0);assert.ok(profiled.phases.grade.calls>0);
  assert.equal(plain.phases,undefined);assert.equal(plain.profile,undefined);
  assert.equal(profiled.profile.instrumented,true);assert.equal(profiled.profile.phases,profiled.phases);
  assert.equal(profiled.profile.yield.calls,0);
  assert.equal(profiled.profile.grading.stateInit.calls,profiled.graded);
  assert.equal(profiled.profile.grading.uniqueness.calls,profiled.graded);
  assert.ok(Object.keys(profiled.profile.grading.finders).length>0);
 }
 await assert.rejects(createGenerationBackend({backend:'pretend'}),RangeError);
});

test('diagnostic async runs retain timer waits, cancellation and deterministic output',async()=>{
 const b=await createGenerationBackend();
 const options={maxAttempts:1,mutations:0,symmetry:'none'};
 let calls=0;
 const observed=await b.generateAsync(4,'profile-yields',{...options,profile:true,yieldFn:async()=>{calls++;await new Promise(resolve=>setTimeout(resolve,1));}});
 assert.deepEqual(stable(observed),stable(b.generateWithStats(4,'profile-yields',options)));
 assert.ok(calls>0);assert.equal(observed.profile.yield.calls,calls);
 assert.ok(observed.profile.yield.elapsedMs>0);assert.equal(observed.profile.yield.errors,0);
 let stopped=false;
 const cancelled=await b.generateAsync(4,'profile-cancel',{...options,profile:true,isStopped:()=>stopped,yieldFn:async()=>{stopped=true;}});
 assert.equal(cancelled.reason,'stopped');assert.equal(cancelled.profile.yield.calls,1);
 const expired=b.generateWithStats(4,'profile-timeout',{budgetMs:0,profile:true});
 assert.equal(expired.reason,'timeout');assert.equal(expired.profile.yield.calls,0);
 assert.equal(expired.profile.grading.stateInit.calls,0);
});

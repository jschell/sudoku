import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTaskScheduler,normalizeScheduler} from '../js/experimental/scheduler.js';
import {createGenerationBackend} from '../js/experimental/generator.js';
const stable=({elapsedMs,phases,profile,scheduler,...r})=>r;
test('scheduler task boundaries and port cleanup are explicit and deterministic',async()=>{
 let clock=0,closed=0,messages=0,receive;
 const channelFactory=()=>({port1:{set onmessage(fn){receive=fn;},close(){closed++;}},port2:{postMessage(){messages++;queueMicrotask(()=>receive());},close(){closed++;}}});
 const s=createTaskScheduler({policy:'message-chunks',chunkMs:8},{now:()=>clock,channelFactory});
 assert.equal(s.shouldYield(100),false);clock=9;assert.equal(s.shouldYield(1),true);
 await s.yield();assert.equal(messages,1);assert.equal(s.shouldYield(999),false);s.close();assert.equal(closed,2);
 const timer=createTaskScheduler('timer-checkpoints',{yieldFn:()=>Promise.resolve()});
 assert.equal(timer.shouldYield(3),false);assert.equal(timer.shouldYield(4),true);timer.close();
 assert.throws(()=>normalizeScheduler({policy:'message-chunks',chunkMs:0}));
 assert.throws(()=>createTaskScheduler('message-chunks',{channelFactory:()=>{throw Error('blocked');}}),e=>e.code==='SCHEDULER_UNAVAILABLE');
});
test('all schedulers preserve fixed-work generation for both backends and release task ports',async()=>{
 for(const backend of ['js','wasm-uniqueness']){
  const engine=await createGenerationBackend({backend});
  for(const [level,seed,symmetry] of [[1,'scheduler:雪','rot180'],[2,'scheduler:medium','none'],[3,'scheduler:hard','rot180'],[4,'scheduler:expert','none'],[5,'scheduler:master','rot180']]){
   const opts={symmetry,maxAttempts:1,mutations:1};const reference=engine.generateWithStats(level,seed,opts);
   for(const scheduler of ['timer-checkpoints','message-chunks','sync']){
    const r=await engine.generateAsync(level,seed,{...opts,scheduler,profile:true});
    assert.deepEqual(stable(r),stable(reference));assert.equal(r.scheduler.actual,scheduler);
    if(scheduler==='sync')assert.equal(r.profile.yield.calls,0);
   }
  }
 }
});

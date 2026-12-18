import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateAsync,generateWithStats} from '../js/engine-v4/generator.js';
import {createTaskScheduler} from '../js/task-scheduler.js';
const stable=({elapsedMs,...r})=>r;
test('engine checkpoint predicate preserves deterministic traversal and closes after yield errors',async()=>{
 let checkpoints=0,yields=0;
 const options={maxAttempts:1,mutations:0};
 const result=await generateAsync(4,'checkpoint:雪',{...options,shouldYield:n=>{checkpoints=n;return n%7===0;},yieldFn:async()=>{yields++;}});
 assert.deepEqual(stable(result),stable(generateWithStats(4,'checkpoint:雪',options)));
 assert.equal(yields,Math.floor(checkpoints/7));assert(yields>0);
 const error=Error('yield failed');await assert.rejects(generateAsync(4,'checkpoint:雪',{...options,shouldYield:()=>true,yieldFn:()=>{throw error;}}),e=>e===error);
});
test('shared scheduler is the same implementation exported to diagnostics',async()=>{
 const experimental=await import('../js/experimental/scheduler.js');assert.equal(createTaskScheduler,experimental.createTaskScheduler);
});

test('production worker owns and releases message ports on completion and generation errors',async()=>{
 const {createGenWorkerHandler}=await import('../js/gen-protocol.js');let opened=0,closed=0;
 const channelFactory=()=>{opened+=2;const c=new MessageChannel();for(const port of [c.port1,c.port2]){const close=port.close.bind(port);port.close=()=>{closed++;close();};}return c;};
 const rows=[],handle=createGenWorkerHandler(r=>rows.push(r),{channelFactory});
 await handle({type:'generate',stars:1,seed:'production:雪',budgetMs:2000});
 assert.equal(rows[0].type,'generated');assert.equal(rows[0].scheduling.actual,'message-chunks');assert.equal(rows[0].scheduling.chunkMs,8);
 await handle({type:'generate',stars:0,seed:'invalid',budgetMs:100});assert.equal(rows[1].type,'error');assert.equal(opened,4);assert.equal(closed,4);
});
test('production worker explicitly reports timer fallback when MessageChannel fails',async()=>{
 const {createGenWorkerHandler}=await import('../js/gen-protocol.js');const rows=[];
 const handle=createGenWorkerHandler(r=>rows.push(r),{channelFactory:()=>{throw Error('restricted');}});
 await handle({type:'generate',stars:1,seed:'fallback',budgetMs:2000});
 assert.equal(rows[0].type,'generated');assert.equal(rows[0].scheduling.requested,'message-chunks');assert.equal(rows[0].scheduling.actual,'timer-checkpoints');assert.match(rows[0].scheduling.fallbackReason,/restricted/);
});
test('busy message worker cooperatively stops queued work and frees its channel',async()=>{
 const {createGenWorkerHandler}=await import('../js/gen-protocol.js');const rows=[];let handle,closed=0,clock=0;
 const channelFactory=()=>{const c=new MessageChannel();c.port2.postMessage=()=>{handle({type:'stop'});queueMicrotask(()=>c.port1.onmessage());};for(const p of [c.port1,c.port2]){const close=p.close.bind(p);p.close=()=>{closed++;close();};}return c;};
 handle=createGenWorkerHandler(r=>rows.push(r),{now:()=>++clock,channelFactory});
 const first=handle({type:'generate',requestId:'first',stars:5,seed:'busy',budgetMs:8000});
 const next=handle({type:'generate',requestId:'next',stars:5,seed:'busy',budgetMs:8000});await first;await next;
 assert(rows.every(r=>r.type==='generateFailed'&&r.reason==='stopped'));assert.equal(closed,2);
});
test('time-chunk scheduling preserves all levels, both symmetries and repeated Unicode seeds',async()=>{
 for(const level of [1,2,3,4,5])for(const symmetry of ['rot180','none']){
  const opts={maxAttempts:2,mutations:1,symmetry},seed=`production:雪:${level}:${symmetry}`;
  const scheduler=createTaskScheduler('message-chunks');
  try{assert.deepEqual(stable(await generateAsync(level,seed,{...opts,shouldYield:n=>scheduler.shouldYield(n),yieldFn:()=>scheduler.yield()})),stable(generateWithStats(level,seed,opts)));}
  finally{scheduler.close();}
 }
});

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

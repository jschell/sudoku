import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorkerClient } from '../js/worker-client.js';

function worker() {
  const w = new EventTarget();
  w.sent = [];
  w.postMessage = (msg) => w.sent.push(msg);
  w.terminate = () => { w.terminated = true; };
  return w;
}

test('worker replies resolve only their request', async () => {
  const w = worker(), c = new WorkerClient(w);
  const a = c.request({ type: 'grade' }), b = c.request({ type: 'generate' });
  w.onmessage({ data: { type: 'graded', requestId: 'r1' } });
  assert.equal((await a).type, 'graded');
  assert.equal(c.pending.size, 1);
  w.onmessage({ data: { type: 'generated', requestId: 'r2' } });
  assert.equal((await b).type, 'generated');
  assert.equal(c.pending.size, 0);
});

for (const event of ['error', 'messageerror']) test(`${event} settles pending and future requests`, async () => {
  const w = worker(); let failures = 0;
  const c = new WorkerClient(w, { onFailure: () => failures++ });
  const pending = [c.request({ type: 'grade' }), c.request({ type: 'generate' })];
  w.dispatchEvent(new Event(event));
  assert.ok((await Promise.all(pending)).every((r) => r.type === 'error'));
  assert.equal((await c.request({ type: 'grade' })).type, 'error');
  c.stop();
  assert.equal(c.pending.size, 0);
  assert.equal(w.terminated, true);
  assert.equal(failures, 1);
});

test('postMessage failures and silent worker timeouts settle requests', async () => {
  const w = worker(), c = new WorkerClient(w);
  w.postMessage = () => { throw new Error('cannot post'); };
  assert.equal((await c.request({ type: 'grade' })).type, 'error');
  const silent = new WorkerClient(worker(), { timeoutMs: 5 });
  assert.match((await silent.request({ type: 'grade' })).message, /timed out/);
});

test('parent terminates and replaces an unresponsive generation worker on deadline', async()=>{
 const first=worker(),next=worker(),c=new WorkerClient(first,{workerFactory:()=>next,generationGraceMs:1});
 const r=await c.request({type:'generate',budgetMs:5});assert.equal(r.type,'generateFailed');assert.equal(r.reason,'timeout');assert.ok(first.terminated);assert.equal(c.worker,next);
 const grade=c.request({type:'grade'});first.onmessage({data:{type:'graded',requestId:'r2'}});assert.equal(c.pending.size,1);
 next.onmessage({data:{type:'graded',requestId:'r2'}});assert.equal((await grade).type,'graded');
});
test('stop immediately kills a busy worker and settles all queued generation', async()=>{
 const first=worker(),c=new WorkerClient(first,{workerFactory:worker});const a=c.request({type:'generate'}),b=c.request({type:'generate'});c.stop();
 assert.ok(first.terminated);for(const r of await Promise.all([a,b]))assert.deepEqual({type:r.type,reason:r.reason},{type:'generateFailed',reason:'stopped'});assert.equal(c.pending.size,0);assert.equal(c.failed,null);
});

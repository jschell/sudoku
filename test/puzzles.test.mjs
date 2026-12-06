import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PuzzleSource, BufferFiller, loadPack, nextScoreBucket } from '../js/puzzles.js';
import { openStore } from '../js/store.js';
import { createGenWorkerHandler } from '../js/gen-protocol.js';
import { WorkerClient } from '../js/worker-client.js';
import { countSolutions } from '../js/engine/uniqueness.js';
import { fromString } from '../js/engine/grid.js';
import { grade } from '../js/engine/grader.js';

const packText = readFileSync(new URL('../puzzles/pack-v2.txt', import.meta.url), 'utf8');
const pack = await loadPack(async () => ({ ok: true, text: async () => packText }));

function checkPuzzle(p, stars) {
  assert.equal(p.stars, stars);
  assert.equal(p.shape, '9x9');
  assert.equal(countSolutions(fromString(p.givens).values), 1);
  for (let i = 0; i < p.givens.length; i++) if (p.givens[i] !== '.') assert.equal(p.givens[i], p.solution[i]);
  if (p.source !== 'generated') assert.equal(grade(p.givens).stars, stars);
}

test('pack puzzles interleave scores, then shuffle least recently played', async () => {
  const store = await openStore({ indexedDB: null });
  const mini = { header: pack.header, puzzles: [pack.puzzles.find((p) => p.stars === 2 && p.maxScore === 30), pack.puzzles.find((p) => p.stars === 2 && p.maxScore === 26)] };
  let t = 0;
  const src = new PuzzleSource({ pack: mini, store, salt: 'abc', now: () => ++t });
  const a = await src.next(2), b = await src.next(2), c = await src.next(2), d = await src.next(2);
  assert.deepEqual([a.source, b.source, c.source, d.source], ['pack', 'pack', 'shuffled', 'shuffled']);
  assert.equal(a.id, mini.puzzles[1].id); // lower score first, then the other score bucket
  assert.ok(c.id.startsWith(`${mini.puzzles[1].id}~`)); // least recently played
  assert.ok(d.id.startsWith(`${mini.puzzles[0].id}~`));
  assert.equal(c.seed, 'xf:abc:1');
  checkPuzzle(a, 2); checkPuzzle(c, 2);
});

test('5★ always shuffles', async () => {
  const store = await openStore({ indexedDB: null });
  const src = new PuzzleSource({ pack, store, salt: 's' });
  const p = await src.next(5);
  assert.equal(p.source, 'shuffled');
  checkPuzzle(p, 5);
});

test('no pack: levels without a buffer are unavailable', async () => {
  const store = await openStore({ indexedDB: null });
  const src = new PuzzleSource({ pack: null, store, salt: 's' });
  assert.equal(await src.next(4), null);
  assert.equal(src.available(4), false);
  assert.equal(src.available(1, 1), true);
  assert.equal(await loadPack(async () => ({ ok: false })), null);
});

test('buffer filler tops up each level, then games come from the buffer', async () => {
  const store = await openStore({ indexedDB: null });
  const worker = { onmessage: null, postMessage(m) { handle(m); } };
  const handle = createGenWorkerHandler((m) => queueMicrotask(() => worker.onmessage({ data: m })), { yieldFn: async () => {} });
  const filler = new BufferFiller({ client: new WorkerClient(worker), store, bufferSize: 1, levels: [1, 2], budgetMs: 30000 });
  await filler.start();
  const list = await store.bufferList();
  assert.deepEqual(list.map((p) => p.stars).sort(), [1, 2]);
  const src = new PuzzleSource({ pack, store, salt: 'z' });
  const g = await src.next(2);
  assert.equal(g.source, 'generated');
  assert.match(g.seed, /^g4-2-[0-9a-f]{10}$/); // codeable seed (js/code.js)
  checkPuzzle(g, 2);
  assert.equal((await store.bufferList()).length, 1);
});

test('a timed-out level stops filling until the next launch', async () => {
  const store = await openStore({ indexedDB: null });
  const worker = { onmessage: null, postMessage(m) { if (m.type === 'generate') queueMicrotask(() => worker.onmessage({ data: { type: 'generateFailed', requestId: m.requestId, reason: 'timeout' } })); } };
  const filler = new BufferFiller({ client: new WorkerClient(worker), store, bufferSize: 2, levels: [1, 2] });
  await filler.start();
  assert.deepEqual([...filler.disabled], [1, 2]);
});

test('stop then start again: one fill loop, and the stopped request never hangs', async () => {
  const store = await openStore({ indexedDB: null });
  const worker = { onmessage: null, postMessage(m) { handle(m); } };
  const handle = createGenWorkerHandler((m) => queueMicrotask(() => worker.onmessage({ data: m })), { yieldFn: () => new Promise((r) => setTimeout(r, 0)) });
  const filler = new BufferFiller({ client: new WorkerClient(worker), store, bufferSize: 1, levels: [4], budgetMs: 30000 });
  const first = filler.start();
  await new Promise((r) => setTimeout(r, 5));
  filler.stop();
  const second = filler.start();
  await first; // ends via 'stopped'
  assert.equal(filler.running, true); // the second loop is still the active one
  await second;
  assert.equal(filler.running, false);
  assert.equal((await store.bufferList()).length, 1);
});


test('available score buckets are interleaved without replaying puzzles', () => {
  const level = [{id:'a',maxScore:40},{id:'b',maxScore:40},{id:'c',maxScore:32},{id:'d',maxScore:34}];
  const played = {}, ids = [];
  for (let i=0; i<4; i++) { const p=nextScoreBucket(level,played); ids.push(p.id); played[p.id]=i; }
  assert.deepEqual(ids,['c','d','a','b']);
  assert.equal(nextScoreBucket(level,played),null);
});

test('hard levels keep at most one buffered puzzle and reject stale or off-target replies', async()=>{
 const {ENGINE_VERSION}=await import('../js/engine-v4/version.js');const store=await openStore({indexedDB:null});let n=0;
 const client={request:async m=>({type:'generated',puzzle:{id:`cap-${++n}`,stars:m.stars,maxScore:m.stars===4?55:71,engineVersion:ENGINE_VERSION}}),stop(){}};
 const filler=new BufferFiller({client,store,bufferSize:5,levels:[4,5]});await filler.start();assert.deepEqual((await store.bufferList()).map(p=>p.stars).sort(),[4,5]);await filler.start();assert.equal((await store.bufferList()).length,2);
 const empty=await openStore({indexedDB:null});const bad=new BufferFiller({client:{...client,request:async()=>({type:'generated',puzzle:{id:'wrong',stars:4,maxScore:23,engineVersion:ENGINE_VERSION}})},store:empty,bufferSize:1,levels:[4]});await bad.start();assert.equal((await empty.bufferList()).length,0);assert.ok(bad.disabled.has(4));
});

test('new Easy selection rejects sparse generated buffers and uses the dense prebuilt bank',async()=>{
 const {ENGINE_VERSION}=await import('../js/engine-v4/version.js');const store=await openStore({indexedDB:null});const sparse=pack.puzzles.find(p=>p.maxScore===12&&p.givens.replace(/\./g,'').length===30),dense=pack.puzzles.find(p=>p.maxScore===12&&p.givens.replace(/\./g,'').length>=36);assert.ok(sparse&&dense);
 await store.bufferPut({...sparse,id:'sparse-generated',engineVersion:ENGINE_VERSION});const source=new PuzzleSource({pack:{header:pack.header,puzzles:[sparse,dense]},store,salt:'min-givens',useGenerated:()=>true});const p=await source.nextDifficulty(1);assert.equal(p.id,dense.id);assert.ok(p.givens.replace(/\./g,'').length>=36);
});

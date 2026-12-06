import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, normaliseSettings, DEFAULT_SETTINGS, Store } from '../js/store.js';

const state = (id, stars = 2) => ({ puzzle: { id, stars, source: 'pack' }, status: 'playing', startedAt: 10, cells: [], history: [] });

test('settings: defaults and range checks', () => {
  assert.deepEqual(normaliseSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(normaliseSettings({ theme: 'neon', bufferSize: 99, highlightUnits: false }), { ...DEFAULT_SETTINGS, highlightUnits: false });
  assert.equal(normaliseSettings({ bufferSize: 0 }).bufferSize, 0);
});

test('memory store: current, stats, history in one finish', async () => {
  const s = await openStore({ indexedDB: null });
  assert.equal(s.kind, 'memory');
  await s.saveSettings({ theme: 'dark' });
  assert.equal((await s.loadSettings()).theme, 'dark');
  s.scheduleSave(state('a'));
  await s.flush();
  assert.equal((await s.loadCurrent()).puzzle.id, 'a');
  await s.recordPlayed(2);
  await s.recordPlayed(null);
  await s.finishGame(state('a'), 'solved');
  assert.equal(await s.loadCurrent(), undefined);
  assert.deepEqual((await s.loadStats())[2], { stars: 2, played: 1, completed: 1 });
  await s.setMeta('k', { x: 1 });
  assert.deepEqual(await s.getMeta('k'), { x: 1 });
  await s.bufferPut({ id: 'g-1', stars: 1 });
  assert.equal((await s.bufferList()).length, 1);
  await s.bufferDelete('g-1');
  assert.equal((await s.bufferList()).length, 0);
});

test('write failures warn once, then recover', async () => {
  const bus = new EventTarget();
  const seen = [];
  bus.addEventListener('store:warning', (e) => seen.push(['warning', e.detail.reason]));
  bus.addEventListener('store:recovered', () => seen.push(['recovered']));
  let fail = true;
  const backend = { kind: 'test', run: async (names, mode, fn) => { if (fail && mode === 'readwrite') throw new Error('x'); const stub = { get: async () => undefined, getAll: async () => [], put: async () => {}, delete: async () => {} };
    return fn(Object.fromEntries(names.map((n) => [n, stub]))); } };
  const s = new Store(backend, bus);
  await s.setMeta('a', 1);
  await s.setMeta('a', 1);
  fail = false;
  await s.recordPlayed(null);
  await s.saveSettings({});
  assert.deepEqual(seen, [['warning', 'write-failed'], ['recovered']]);
});

test('open failure falls back to memory with a warning', async () => {
  const bus = new EventTarget();
  let reason = null;
  bus.addEventListener('store:warning', (e) => { reason = e.detail.reason; });
  const broken = { open() { const r = {}; setTimeout(() => { r.error = new Error('no'); r.onerror(); }); return r; } };
  const s = await openStore({ indexedDB: broken, bus });
  assert.equal(s.kind, 'memory');
  assert.equal(reason, 'open-failed');
});

test('history list, and the no-Web-Locks guard refuses to overwrite a newer save', async () => {
  const bus = new EventTarget();
  let stale = 0;
  bus.addEventListener('store:stale', () => stale++);
  const s = await openStore({ indexedDB: null, bus, guardSavedAt: true });
  await s.finishGame(state('h'), 'abandoned');
  assert.equal((await s.historyList())[0].status, 'abandoned');
  s.scheduleSave(state('mine'));
  await s.flush();
  // Another window writes later.
  const later = { ...state('theirs'), savedAt: Date.now() + 60000 };
  await s.backend.run(['current'], 'readwrite', (st) => st.current.put('current', later));
  s.scheduleSave(state('mine'));
  await s.flush();
  assert.equal(stale, 1);
  assert.equal((await s.loadCurrent()).puzzle.id, 'theirs');
});

test('a game solved after seeing the solution is in history but not counted as completed', async () => {
  const s = await openStore({ indexedDB: null });
  await s.recordPlayed(2);
  await s.finishGame({ ...state('seen'), solutionSeen: true }, 'solved');
  assert.deepEqual((await s.loadStats())[2], { stars: 2, played: 1, completed: 0 });
  const h = await s.historyList();
  assert.equal(h[0].status, 'solved');
  assert.equal(h[0].solutionSeen, true);
});

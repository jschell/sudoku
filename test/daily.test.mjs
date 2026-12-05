import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailyPuzzle, localDate, dailyKey } from '../js/daily.js';
import { openStore } from '../js/store.js';
import { parsePack } from '../js/engine/packfile.js';
import { grade } from '../js/engine/grader.js';

const pack = parsePack(readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url), 'utf8'));

test('daily puzzle: deterministic per date and level, shuffled, pinned', async () => {
  const s1 = await openStore({ indexedDB: null });
  const s2 = await openStore({ indexedDB: null });
  const a = await dailyPuzzle('2026-12-05', 3, { pack, store: s1 });
  const b = await dailyPuzzle('2026-12-05', 3, { pack, store: s2 });
  assert.deepEqual(a, b); // same on every install with the same pack
  assert.equal(a.source, 'daily');
  assert.equal(a.seed, 'daily:2026-12-05:3');
  assert.equal(a.dailyDate, '2026-12-05');
  assert.match(a.id, /^p1-\d+~[0-9a-f]{8}$/);
  assert.equal(grade(a.givens).stars, 3);
  assert.notEqual((await dailyPuzzle('2026-12-06', 3, { pack, store: s1 })).id, a.id);
  // Pinned: a different pack later in the day does not change it.
  const other = { header: pack.header, puzzles: pack.puzzles.slice().reverse() };
  assert.deepEqual(await dailyPuzzle('2026-12-05', 3, { pack: other, store: s1 }), a);
  assert.deepEqual(await s1.getMeta(dailyKey('2026-12-05', 3)), a);
  assert.equal(await dailyPuzzle('2026-12-05', 3, { pack: null, store: await openStore({ indexedDB: null }) }), null);
});

test('localDate uses the local calendar', () => {
  assert.equal(localDate(new Date(2026, 0, 2, 23, 59)), '2026-01-02');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cyrb128, seedFromString, sfc32, rngFromString } from '../js/engine/prng.js';

// Golden values: changing these breaks every daily puzzle and generated seed (spec §3).
test('golden: first 10 outputs for seed "test"', () => {
  const rng = sfc32(seedFromString('test'));
  const out = Array.from({ length: 10 }, () => rng.next());
  assert.deepEqual(out, [
    3163801733, 2858547325, 1385078621, 3425972448, 3451453896,
    1571327470, 617933456, 173272816, 2282578666, 1007886779,
  ]);
});

test('cyrb128 hashes UTF-8 bytes', () => {
  // "é" is two UTF-8 bytes; the same text must always give the same words.
  assert.deepEqual(cyrb128('é'), cyrb128('é'));
  assert.notDeepEqual(cyrb128('é'), cyrb128('e'));
  assert.ok(cyrb128('x').every((w) => Number.isInteger(w) && w >= 0 && w < 2 ** 32));
});

test('same seed, same sequence; different seed, different sequence', () => {
  const a = rngFromString('daily:2026-12-05:3');
  const b = rngFromString('daily:2026-12-05:3');
  const c = rngFromString('daily:2026-12-06:3');
  const sa = Array.from({ length: 20 }, () => a.next());
  assert.deepEqual(sa, Array.from({ length: 20 }, () => b.next()));
  assert.notDeepEqual(sa, Array.from({ length: 20 }, () => c.next()));
});

test('int(n) stays in range and covers every value', () => {
  const rng = rngFromString('int');
  for (const n of [1, 2, 3, 7, 9, 81, 1000]) {
    const seen = new Set();
    for (let i = 0; i < 20000; i++) {
      const x = rng.int(n);
      assert.ok(Number.isInteger(x) && x >= 0 && x < n);
      seen.add(x);
    }
    assert.equal(seen.size, n);
  }
  assert.throws(() => rng.int(0), RangeError);
  assert.throws(() => rng.int(1.5), RangeError);
});

test('int(n) is roughly uniform', () => {
  const rng = rngFromString('uniform');
  const counts = new Array(9).fill(0);
  const trials = 90000;
  for (let i = 0; i < trials; i++) counts[rng.int(9)]++;
  for (const c of counts) assert.ok(Math.abs(c - trials / 9) < 500, `bucket ${c}`);
});

test('shuffle is a deterministic permutation', () => {
  const base = Array.from({ length: 81 }, (_, i) => i);
  const a = rngFromString('s').shuffle(base.slice());
  const b = rngFromString('s').shuffle(base.slice());
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort((x, y) => x - y), base);
  assert.notDeepEqual(a, base);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SE_LEVELS, difficultyForScore, difficultyOf, difficultyLabel, withPackRating } from '../js/difficulty.js';
import { loadDifficultyPack, PuzzleSource } from '../js/puzzles.js';
import { openStore } from '../js/store.js';
import { seDailyPuzzle, seDailyKey, dailyKey } from '../js/daily.js';
import { codeFor, decodeCode } from '../js/code.js';
import { applyTransform } from '../js/engine/transforms.js';
import { ENGINE_VERSION } from '../js/engine-v4/version.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fetchFile = async p => ({ ok: true, text: async () => read(p), json: async () => JSON.parse(read(p)) });
const pack = await loadDifficultyPack(fetchFile);

test('SE category boundaries and displayed star counts are exact', () => {
  for (const [score, expected] of [[10,1],[14,1],[15,2],[24,2],[25,3],[49,3],[50,4],[64,4],[65,5],[110,5]]) assert.equal(difficultyForScore(score), expected);
  for (const value of [null, undefined, 0, -1, 1.5, NaN]) assert.equal(difficultyForScore(value), null);
  assert.equal(difficultyOf({ stars: 1, maxScore: 15 }), 2);
  assert.equal(difficultyOf({ stars: null, maxScore: 70 }), null);
  SE_LEVELS.forEach(({ id, name }) => assert.equal(difficultyLabel({ stars: 5, maxScore: [0,12,20,40,60,70][id] }), `${name} ${'★'.repeat(id)}`));
});

test('every bundled category uses independently audited SE ratings for exactly this pack', () => {
  const evidence = JSON.parse(read('puzzles/se-ratings-v3.json'));
  const audit = JSON.parse(read('calibration/pack-se-v3.json'));
  assert.equal(evidence.packSha256, createHash('sha256').update(read('puzzles/pack-v3.txt')).digest('hex'));
  assert.equal(evidence.packSha256, audit.packSha256);
  assert.equal(evidence.release, audit.release);
  assert.ok(pack.puzzles.length >= 3750);
  assert.equal(Object.keys(evidence.ratings).length, pack.puzzles.length);
  const counts = [0,0,0,0,0,0];
  for (const p of pack.puzzles) {
    assert.equal(p.seScore, audit.ratings[p.givens]);
    counts[difficultyOf(p)]++;
  }
  assert.ok(counts.slice(1).every(n => n >= 750));
  console.log('SE category counts:', counts.slice(1));
});

test('missing or incomplete SE evidence fails closed', async () => {
  assert.equal(await loadDifficultyPack(async p => p.endsWith('.json') ? { ok: false } : fetchFile(p)), null);
  assert.equal(await loadDifficultyPack(async p => p.endsWith('.json') ? { ok: true, json: async () => ({ ratings: {} }) } : fetchFile(p)), null);
});

test('new and recycled puzzles stay in their SE category and preserve original codes', async () => {
  const store = await openStore({ indexedDB: null });
  for (let level = 1; level <= 5; level++) {
    const base = pack.puzzles.find(p => difficultyOf(p) === level);
    const mini = { ...pack, puzzles: [base] };
    const source = new PuzzleSource({ pack: mini, store, salt: 'se-test' });
    for (let i = 0; i < 2; i++) {
      const p = await source.nextDifficulty(level);
      assert.equal(difficultyOf(p), level);
      assert.equal(p.stars, base.stars);
      const d = decodeCode(codeFor(p, pack));
      assert.equal(d.ok, true);
      assert.equal(applyTransform(d.transform, base.givens), p.givens);
    }
  }
  await store.bufferPut({ id: 'g-boundary', stars: 1, maxScore: 15, engineVersion: ENGINE_VERSION });
  const source = new PuzzleSource({ pack: null, store, salt: 'se', useGenerated:()=>true });
  assert.equal(source.availableDifficulty(1, await store.bufferList()), false);
  assert.equal(source.availableDifficulty(2, await store.bufferList()), true);
  assert.equal(await source.nextDifficulty(1), null);
  assert.equal((await source.nextDifficulty(2)).stars, 1);
});

test('SE daily pins use separate keys and their printed codes reproduce all five levels', async () => {
  const store = await openStore({ indexedDB: null });
  await store.setMeta(dailyKey('2026-12-05', 1), { id: 'legacy-pin' });
  for (let level = 1; level <= 5; level++) {
    const p = await seDailyPuzzle('2026-12-05', level, { pack, store });
    assert.equal(difficultyOf(p), level);
    assert.deepEqual(await store.getMeta(seDailyKey('2026-12-05', level)), p);
    assert.deepEqual(await seDailyPuzzle('2026-12-05', level, { pack: null, store }), p);
    const d = decodeCode(codeFor(p, pack));
    const base = pack.puzzles.find(p => p.id === `p3-${d.index + 1}`);
    assert.equal(applyTransform(d.transform, base.givens), p.givens);
  }
  assert.equal((await store.getMeta(dailyKey('2026-12-05', 1))).id, 'legacy-pin');
});

test('SE statistics are separate from earlier five-star aggregates', async () => {
  const store = await openStore({ indexedDB: null });
  await store.recordPlayed(1);
  await store.recordPlayed(1, 2);
  await store.finishGame({ puzzle: { id: 'se-stat', stars: 1, difficulty: 2 }, startedAt: 1, cells: [], history: [] }, 'solved');
  assert.deepEqual((await store.loadStats())[1], { stars: 1, played: 1, completed: 0 });
  assert.deepEqual((await store.loadSEStats())[2], { difficulty: 2, played: 1, completed: 1 });
});


test('saved pack games get audited labels while retaining legacy statistics identity', () => {
  const base = pack.puzzles.find(p => p.seScore !== p.maxScore);
  assert.ok(base);
  const saved = { id: `${base.id}~original-transform`, stars: base.stars, maxScore: base.maxScore };
  const restored = withPackRating(saved, pack);
  assert.equal(restored.seScore, base.seScore);
  assert.equal(restored.difficulty, undefined);
  assert.equal(saved.seScore, undefined);
  assert.equal(withPackRating(saved, null), saved);
});

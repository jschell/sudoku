import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomTransform, identityTransform, applyTransform, transformHash, transformId, dailyChoice } from '../js/engine/transforms.js';
import { grade } from '../js/engine/grader.js';
import { countSolutions, solve } from '../js/engine/uniqueness.js';
import { fromString, valuesToString, isSolvedGrid } from '../js/engine/grid.js';
import { SHAPE_9x9, SHAPE_6x6, SHAPE_4x4, makeGeometry } from '../js/engine/shapes.js';
import { rngFromString } from '../js/engine/prng.js';
import { makeUniquePuzzle } from './helpers.mjs';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const WIKI_SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

test('identity transform leaves a puzzle unchanged', () => {
  assert.equal(applyTransform(identityTransform(), WIKI), WIKI);
  assert.equal(applyTransform(identityTransform(SHAPE_4x4), '1234341221434321', SHAPE_4x4), '1234341221434321');
});

test('transformed solutions stay valid and match the transformed givens', () => {
  const rng = rngFromString('tf');
  for (let i = 0; i < 50; i++) {
    const t = randomTransform(rng);
    const sol = applyTransform(t, WIKI_SOLUTION);
    assert.ok(isSolvedGrid(fromString(sol).values));
    const giv = applyTransform(t, WIKI);
    for (let c = 0; c < giv.length; c++) if (giv[c] !== '.') assert.equal(giv[c], sol[c]);
    assert.equal(countSolutions(fromString(giv).values), 1);
    assert.equal(valuesToString(solve(fromString(giv).values)), sol);
  }
});

test('transform shape: 9×9 parts and permutations', () => {
  const t = randomTransform(rngFromString('parts'));
  assert.deepEqual([...t.digitMap].sort(), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual([...t.bandOrder].sort(), [0, 1, 2]);
  assert.equal(t.rowOrder.length, 3);
  assert.equal(t.colOrder.length, 3);
  assert.equal(typeof t.transpose, 'boolean');
});

test('6×6 and 4×4: transforms keep grids valid; 6×6 never transposes', () => {
  for (const shape of [SHAPE_6x6, SHAPE_4x4]) {
    const geo = makeGeometry(shape);
    const rng = rngFromString(`small:${shape.id}`);
    const { solution } = makeUniquePuzzle(rng, geo);
    const s = valuesToString(solution);
    for (let i = 0; i < 30; i++) {
      const t = randomTransform(rng, shape);
      if (shape === SHAPE_6x6) assert.equal(t.transpose, false);
      assert.ok(isSolvedGrid(fromString(applyTransform(t, s, shape), shape).values, geo));
    }
  }
});

test('grades are invariant: stars and maxScore', () => {
  const rng = rngFromString('inv');
  for (let i = 0; i < 20; i++) {
    const { givens } = makeUniquePuzzle(rng, makeGeometry(SHAPE_9x9));
    const s = valuesToString(givens);
    const a = grade(s);
    const b = grade(applyTransform(randomTransform(rng), s));
    assert.equal(b.status, a.status);
    assert.equal(b.stars, a.stars);
    assert.equal(b.maxScore, a.maxScore);
  }
});

test('transform hashes and ids', () => {
  const t = randomTransform(rngFromString('h'));
  assert.match(transformHash(t), /^[0-9a-f]{8}$/);
  assert.equal(transformHash(t), transformHash(structuredClone(t)));
  assert.notEqual(transformHash(t), transformHash(identityTransform()));
  assert.equal(transformId('p-0042', t), `p-0042~${transformHash(t)}`);
});

test('dailyChoice is deterministic and pinned (golden)', () => {
  const a = dailyChoice('2026-12-05', 3, 500);
  assert.deepEqual(dailyChoice('2026-12-05', 3, 500), a);
  assert.notDeepEqual(dailyChoice('2026-12-06', 3, 500), a);
  assert.notDeepEqual(dailyChoice('2026-12-05', 4, 500), a);
  assert.ok(a.index >= 0 && a.index < 500);
  // Golden: changing draw order changes every player's daily puzzle (bump ENGINE_VERSION).
  assert.deepEqual({ index: a.index, hash: transformHash(a.transform) }, GOLDEN);
  assert.throws(() => dailyChoice('5/12/2026', 3, 500), RangeError);
});

const GOLDEN = { index: 297, hash: '1460fe5b' };

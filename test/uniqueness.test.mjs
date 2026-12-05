import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSolutions, solve } from '../js/engine/uniqueness.js';
import { fromString, isSolvedGrid, valuesToString } from '../js/engine/grid.js';
import { GEO_9x9, SHAPE_4x4, SHAPE_6x6, makeGeometry } from '../js/engine/shapes.js';
import { rngFromString } from '../js/engine/prng.js';
import { referenceCount, makeUniquePuzzle } from './helpers.mjs';

const KNOWN = {
  wikipedia: [
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ],
};
// Well-known hard puzzles; checked for uniqueness against the reference solver.
const HARD = [
  '1....7.9..3..2...8..96..5....53..9...1..8...26....4...3......1..4......7..7...3..',
  '8..........36......7..9.2...5...7.......457.....1...3...1....68..85...1..9....4..',
];

const valuesOf = (s, shape) => fromString(s, shape).values;

test('known puzzle solves to its published solution', () => {
  const [puzzle, solution] = KNOWN.wikipedia;
  assert.equal(countSolutions(valuesOf(puzzle)), 1);
  assert.equal(valuesToString(solve(valuesOf(puzzle))), solution);
});

test('hard puzzles are unique and solve to valid grids', () => {
  for (const p of HARD) {
    const givens = valuesOf(p);
    assert.equal(countSolutions(givens), 1, p);
    assert.equal(referenceCount(givens, GEO_9x9), 1, p);
    const sol = solve(givens);
    assert.ok(isSolvedGrid(sol));
    for (let i = 0; i < 81; i++) if (givens[i]) assert.equal(sol[i], givens[i]);
  }
});

test('multiple solutions return 2', () => {
  assert.equal(countSolutions(new Uint8Array(81)), 2);
  // Remove two givens from a solved grid that form a swappable rectangle.
  const g = valuesOf(KNOWN.wikipedia[1]);
  // r1c1=5, r1c2=3; find r?c1=3 and r?c2=5 in the same band... use an empty-ish grid instead:
  const sparse = valuesOf('1........' + '.'.repeat(72));
  assert.equal(countSolutions(sparse), 2);
  assert.equal(countSolutions(g, 2), 1);
});

test('contradictions return 0 and solve returns null', () => {
  const dup = valuesOf('11' + '.'.repeat(79));
  assert.equal(countSolutions(dup), 0);
  assert.equal(solve(dup), null);
  const noRoom = valuesOf('12345678.' + '........9' + '.'.repeat(63));
  assert.equal(countSolutions(noRoom), 0);
  assert.equal(solve(noRoom), null);
});

test('limit is respected', () => {
  assert.equal(countSolutions(new Uint8Array(81), 5), 5);
  assert.equal(countSolutions(new Uint8Array(81), 1), 1);
});

test('rejects wrong input types and sizes', () => {
  assert.throws(() => countSolutions(new Uint8Array(80)), TypeError);
  assert.throws(() => countSolutions([0, 0]), TypeError);
  const bad = new Uint8Array(81);
  bad[0] = 10;
  assert.throws(() => countSolutions(bad), RangeError);
});

test('4x4: the empty grid has exactly 288 solutions', () => {
  const geo = makeGeometry(SHAPE_4x4);
  assert.equal(countSolutions(new Uint8Array(16), 1000, geo), 288);
  assert.equal(referenceCount(new Uint8Array(16), geo, 1000), 288);
});

test('4x4 and 6x6 puzzles solve and count like 9x9', () => {
  for (const shape of [SHAPE_4x4, SHAPE_6x6]) {
    const geo = makeGeometry(shape);
    const rng = rngFromString(`small:${shape.id}`);
    for (let k = 0; k < 50; k++) {
      const { givens, solution } = makeUniquePuzzle(rng, geo);
      assert.equal(countSolutions(givens, 2, geo), 1);
      assert.equal(referenceCount(givens, geo), 1);
      assert.deepEqual(solve(givens, geo), solution);
    }
  }
});

test('agrees with the reference solver on random partial grids (unique and not)', () => {
  const rng = rngFromString('cross-check');
  for (let k = 0; k < 150; k++) {
    const { givens } = makeUniquePuzzle(rng, GEO_9x9);
    // Also test non-unique variants by removing extra givens.
    const variant = givens.slice();
    const filled = [...variant.keys()].filter((i) => variant[i]);
    for (let r = 0; r < k % 4; r++) variant[filled[rng.int(filled.length)]] = 0;
    for (const g of [givens, variant]) {
      assert.equal(countSolutions(g, 2), referenceCount(g, GEO_9x9, 2), valuesToString(g));
    }
  }
});

test('solves 1,000 puzzles to their generating grid', () => {
  // Phase 1 corpus: generated puzzles. Their solutions are checked independently
  // with isSolvedGrid; an outside corpus is added for calibration (spec §9.3).
  const rng = rngFromString('corpus-1000');
  for (let k = 0; k < 1000; k++) {
    const { givens, solution } = makeUniquePuzzle(rng, GEO_9x9);
    assert.ok(isSolvedGrid(solution));
    const sol = solve(givens);
    assert.deepEqual(sol, solution);
  }
});

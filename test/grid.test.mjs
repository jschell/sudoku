import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fromString, toString, place, eliminate, computeCandidates, isContradiction, isSolvedGrid,
  InvalidPuzzleError, popcount, lowestDigit, digitsOf, bit, createState,
} from '../js/engine/grid.js';
import { SHAPE_4x4, GEO_9x9, makeGeometry } from '../js/engine/shapes.js';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const WIKI_SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

test('mask helpers', () => {
  assert.equal(popcount(0), 0);
  assert.equal(popcount(0x1ff), 9);
  assert.equal(lowestDigit(0b100100), 3);
  assert.equal(lowestDigit(0), 0);
  assert.deepEqual(digitsOf(0b100000101), [1, 3, 9]);
  assert.equal(bit(1), 1);
  assert.equal(bit(9), 256);
});

test('fromString / toString round trip, with 0 and . and whitespace', () => {
  const s = fromString(WIKI.replace(/\./g, '0').replace(/(.{9})/g, '$1\n'));
  assert.equal(toString(s), WIKI);
  assert.equal(s.givens.reduce((a, b) => a + b, 0), 30);
  assert.equal(s.geo, GEO_9x9);
});

test('fromString rejects bad length and characters', () => {
  assert.throws(() => fromString(WIKI.slice(1)), InvalidPuzzleError);
  assert.throws(() => fromString(WIKI.slice(0, 80) + 'x'), InvalidPuzzleError);
  assert.throws(() => fromString('5'.repeat(15) + '.', SHAPE_4x4), InvalidPuzzleError); // 5 > size 4
});

test('candidates follow the placed values', () => {
  const s = fromString(WIKI);
  // r1c3: row has 5,3,7; column has 8; box has 5,3,6,9,8 -> {1,2,4}
  assert.deepEqual(digitsOf(s.cands[2]), [1, 2, 4]);
  assert.equal(s.cands[0], 0);
});

test('place clears the digit from every peer, and eliminate clears one bit', () => {
  const s = fromString(WIKI);
  place(s, 2, 4);
  assert.equal(s.values[2], 4);
  for (const p of GEO_9x9.PEERS[2]) assert.equal(s.cands[p] & bit(4), 0);
  const before = s.cands[3];
  eliminate(s, 3, digitsOf(before)[0]);
  assert.equal(popcount(s.cands[3]), popcount(before) - 1);
});

test('isContradiction detects empty candidates, duplicates and missing places', () => {
  assert.equal(isContradiction(fromString(WIKI)), false);
  // Duplicate digit in row 1.
  assert.equal(isContradiction(fromString('55' + '.'.repeat(79))), true);
  // Row 1 holds 1..8; column 9 already has a 9 lower down -> r1c9 has no candidates.
  assert.equal(isContradiction(fromString('12345678.' + '........9' + '.'.repeat(63))), true);
  // Cell left with no candidates after manual elimination.
  const s = fromString(WIKI);
  s.cands[2] = 0;
  assert.equal(isContradiction(s), true);
});

test('isSolvedGrid', () => {
  const solved = fromString(WIKI_SOLUTION);
  assert.equal(isSolvedGrid(solved.values), true);
  const broken = solved.values.slice();
  [broken[0], broken[1]] = [broken[1], broken[0]];
  assert.equal(isSolvedGrid(broken), false);
});

test('4x4 grid works with the same functions', () => {
  const geo = makeGeometry(SHAPE_4x4);
  const s = fromString('1...' + '..3.' + '.4..' + '...2', SHAPE_4x4);
  assert.equal(s.geo, geo);
  assert.equal(toString(s), '1.....3..4.....2');
  assert.deepEqual(digitsOf(s.cands[1]), [2, 3]);
  assert.equal(isContradiction(s), false);
  assert.equal(createState(geo).values.length, 16);
  computeCandidates(s);
  assert.equal(s.cands[0], 0);
});

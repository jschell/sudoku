import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, starsFor } from '../js/engine/grader.js';
import { lengthIncrement, MAX_CHAIN_NODES } from '../js/engine/techniques/chains.js';
import { fromString } from '../js/engine/grid.js';
import { GEO_9x9 } from '../js/engine/shapes.js';
import { solve } from '../js/engine/uniqueness.js';
import { rngFromString } from '../js/engine/prng.js';
import { makeUniquePuzzle } from './helpers.mjs';

function assertStepsConsistent(result, solution) {
  for (const step of result.steps) {
    for (const { cell, digit } of step.placements) {
      assert.equal(digit, solution[cell], `${step.technique} placed a wrong digit at ${cell}`);
    }
    for (const { cell, digit } of step.eliminations) {
      assert.notEqual(digit, solution[cell], `${step.technique} eliminated the solution digit at ${cell}`);
    }
  }
}

test('chain length increment matches the formula by hand', () => {
  // nodes: 4–6 → 0, 7–8 → 1, 9–10 → 2, 11–14 → 3, 15–16 → 4 (tenths)
  const expected = { 4: 0, 5: 0, 6: 0, 7: 1, 8: 1, 9: 2, 10: 2, 11: 3, 12: 3, 13: 3, 14: 3, 15: 4, 16: 4 };
  for (const [nodes, inc] of Object.entries(expected)) assert.equal(lengthIncrement(Number(nodes)), inc, `${nodes} nodes`);
  assert.equal(MAX_CHAIN_NODES, 16);
});

test('puzzles that need excluded techniques are stuck, with no wrong steps', () => {
  // Both need forcing chains or nets well beyond the technique list (SE ratings above 10).
  for (const p of [
    '1....7.9..3..2...8..96..5....53..9...1..8...26....4...3......1..4......7..7...3..', // AI Escargot
    '8..........36......7..9.2...5...7.......457.....1...3...1....68..85...1..9....4..', // Inkala 2012
  ]) {
    const r = grade(p);
    assert.equal(r.status, 'stuck', p);
    assert.equal(r.stars, null);
    assertStepsConsistent(r, solve(fromString(p).values));
  }
});

test('random minimal puzzles: every step at every level agrees with the solution', (t) => {
  const rng = rngFromString('phase3-corpus');
  const byStars = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, stuck: 0 };
  const seen = new Set();
  const chainLengths = [];
  for (let k = 0; k < 400; k++) {
    const { givens, solution } = makeUniquePuzzle(rng, GEO_9x9);
    const r = grade(givens);
    assert.notEqual(r.status, 'invalid');
    assertStepsConsistent(r, solution);
    if (r.status === 'solved') {
      assert.deepEqual(r.solution, solution);
      assert.equal(r.stars, starsFor(r.maxScore));
      byStars[r.stars]++;
    } else {
      byStars.stuck++;
    }
    for (const s of r.steps) {
      seen.add(s.technique);
      if (s.pattern.chain && s.pattern.chain.length > 4) chainLengths.push(s.pattern.chain.length);
      if (s.pattern.chain) assert.ok(s.pattern.chain.length <= 16);
    }
  }
  t.diagnostic(`stars ${JSON.stringify(byStars)}`);
  t.diagnostic(`techniques ${[...seen].join(', ')}`);
  t.diagnostic(`long chains ${chainLengths.length}, max ${Math.max(0, ...chainLengths)} nodes`);
  assert.ok(byStars[4] > 0, 'no 4★ puzzles in the corpus');
});

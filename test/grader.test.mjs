import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, starsFor, findEasiestStep, applyStep, STAR_BOUNDS } from '../js/engine/grader.js';
import { fromString, valuesToString } from '../js/engine/grid.js';
import { GEO_9x9, SHAPE_4x4, SHAPE_6x6, makeGeometry } from '../js/engine/shapes.js';
import { countSolutions, solve } from '../js/engine/uniqueness.js';
import { rngFromString } from '../js/engine/prng.js';
import { makeUniquePuzzle } from './helpers.mjs';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const WIKI_SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const ESCARGOT = '1....7.9..3..2...8..96..5....53..9...1..8...26....4...3......1..4......7..7...3..';

/** Every step must agree with the known solution: placements equal it, eliminations never remove it. */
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

test('star mapping follows the decided boundaries', () => {
  assert.deepEqual(STAR_BOUNDS, [23, 30, 40, 64]);
  const cases = [[10, 1], [23, 1], [24, 2], [30, 2], [31, 3], [40, 3], [41, 4], [64, 4], [65, 5], [90, 5]];
  for (const [score, stars] of cases) assert.equal(starsFor(score), stars, `score ${score}`);
});

test('Wikipedia example: solved with singles, 1 star', () => {
  const r = grade(WIKI);
  assert.equal(r.status, 'solved');
  assert.equal(r.stars, 1);
  assert.equal(valuesToString(r.solution), WIKI_SOLUTION);
  assert.equal(r.effort, r.steps.reduce((a, s) => a + s.score, 0));
  assert.equal(r.maxScore, Math.max(...r.steps.map((s) => s.score)));
  assert.equal(Object.values(r.techniqueCounts).reduce((a, b) => a + b, 0), r.steps.length);
  assert.equal(r.hardSteps, r.steps.filter((s) => starsFor(s.score) === 1).length);
  assertStepsConsistent(r, fromString(WIKI_SOLUTION).values);
});

test('a puzzle needing techniques beyond the list is stuck, not wrong', () => {
  const r = grade(ESCARGOT);
  assert.equal(r.status, 'stuck');
  assert.equal(r.stars, null);
  assertStepsConsistent(r, solve(fromString(ESCARGOT).values));
});

test('grading is deterministic and accepts strings or Uint8Arrays', () => {
  const a = grade(WIKI);
  const b = grade(fromString(WIKI).values);
  assert.deepEqual(a, b);
});

test('contradictory givens are invalid', () => {
  const r = grade('11' + '.'.repeat(79));
  assert.equal(r.status, 'invalid');
  assert.equal(r.stars, null);
});

test('a full grid is solved with no steps and no rating', () => {
  const r = grade(WIKI_SOLUTION);
  assert.equal(r.status, 'solved');
  assert.equal(r.steps.length, 0);
  assert.equal(r.stars, null);
});

test('findEasiestStep returns the cheapest technique first', () => {
  // Row 1 has a full house and many other singles; the full house (1.0) must win.
  const s = fromString('12345678.' + '.'.repeat(72));
  assert.equal(findEasiestStep(s).technique, 'fullHouse');
  const s2 = fromString(WIKI);
  const step = findEasiestStep(s2);
  applyStep(step, s2);
  assert.equal(s2.values[step.placements[0].cell], step.placements[0].digit);
});

test('other shapes grade without stars', () => {
  for (const shape of [SHAPE_4x4, SHAPE_6x6]) {
    const geo = makeGeometry(shape);
    const rng = rngFromString(`grade:${shape.id}`);
    for (let k = 0; k < 20; k++) {
      const { givens, solution } = makeUniquePuzzle(rng, geo);
      const r = grade(givens, shape);
      assert.notEqual(r.status, 'invalid');
      assert.equal(r.stars, null);
      assertStepsConsistent(r, solution);
      if (r.status === 'solved') assert.deepEqual(r.solution, solution);
    }
  }
});

test('grader solves a 1–3★ corpus, every step consistent with the solution', (t) => {
  // Corpus: random minimal puzzles; clues are restored in reverse removal order
  // (as the generator does) until the grade is solved at 3★ or below.
  const rng = rngFromString('corpus-1-3');
  const byStars = { 1: 0, 2: 0, 3: 0 };
  const techniquesSeen = new Set();
  let stuckMinimal = 0;
  for (let k = 0; k < 300; k++) {
    const { givens, solution, removed } = makeUniquePuzzle(rng, GEO_9x9);
    let r = grade(givens);
    assertStepsConsistent(r, solution);
    if (r.status !== 'solved') stuckMinimal++;
    while ((r.status !== 'solved' || r.stars > 3) && removed.length) {
      const cell = removed.pop();
      givens[cell] = solution[cell];
      r = grade(givens);
      assertStepsConsistent(r, solution);
    }
    assert.equal(r.status, 'solved');
    assert.ok(r.stars >= 1 && r.stars <= 3);
    assert.deepEqual(r.solution, solution);
    assert.equal(countSolutions(givens), 1);
    byStars[r.stars]++;
    for (const t of Object.keys(r.techniqueCounts)) techniquesSeen.add(t);
  }
  // The corpus must exercise every level and more than the singles.
  for (const s of [1, 2, 3]) assert.ok(byStars[s] > 0, `no ${s}★ puzzles in corpus`);
  assert.ok(techniquesSeen.size >= 8, `only ${[...techniquesSeen].join(', ')}`);
  t.diagnostic(`stars ${JSON.stringify(byStars)}; techniques ${[...techniquesSeen].join(', ')}; minimal puzzles stuck: ${stuckMinimal}/300`);
});

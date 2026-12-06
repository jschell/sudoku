import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findEasiestStep, grade } from '../js/engine/grader.js';
import { fromString } from '../js/engine/grid.js';
import { solve } from '../js/engine/uniqueness.js';
import { readFileSync } from 'node:fs';
import { parseReference } from '../tools/calibrate-lib.mjs';

test('actual chain scores override lower-bound finder order, ties are stable', () => {
  const step = (technique, score) => ({ technique, score });
  const techniques = [
    { score: 65, find: () => step('long-cycle', 69) },
    { score: 66, find: () => step('short-chain', 67) },
    { score: 67, find: () => step('tie', 67) },
    { score: 70, find: () => { throw new Error('cannot beat the best'); } },
  ];
  assert.equal(findEasiestStep({}, techniques).technique, 'short-chain');
});

test('all deductions on the disjoint v2 development set agree with independently solved grids', () => {
  const refs = parseReference(readFileSync(new URL('../calibration/stratified-v2.txt', import.meta.url), 'utf8'));
  const seen = new Set();
  for (const { givens } of refs) {
    const solution = solve(fromString(givens).values);
    assert.ok(solution);
    const result = grade(givens);
    assert.notEqual(result.status, 'invalid', givens);
    for (const step of result.steps) {
      seen.add(step.technique);
      for (const p of step.placements) assert.equal(p.digit, solution[p.cell], `${step.technique}: ${givens}`);
      for (const e of step.eliminations) assert.notEqual(e.digit, solution[e.cell], `${step.technique}: ${givens}`);
    }
  }
  for (const id of ['directPointing', 'directHiddenPair', 'directHiddenTriple', 'groupedTurbot']) assert.ok(seen.has(id), `${id} not exercised`);
});

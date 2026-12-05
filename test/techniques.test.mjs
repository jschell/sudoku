import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { TECHNIQUES, TECHNIQUE_BY_ID } from '../js/engine/techniques/index.js';
import { buildState, describeStep } from './fixture-dsl.mjs';
import { fromString, isContradiction } from '../js/engine/grid.js';
import { SHAPE_4x4 } from '../js/engine/shapes.js';
import { findNakedSet, findHiddenSet } from '../js/engine/techniques/sets.js';
import { findFish } from '../js/engine/techniques/fish.js';

const dir = new URL('./fixtures/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

test('every technique has 2–3 positive fixtures and a not-applicable one', () => {
  for (const t of TECHNIQUES) {
    assert.ok(files.includes(`${t.id}.json`), `missing fixtures for ${t.id}`);
    const fxs = JSON.parse(readFileSync(new URL(`${t.id}.json`, dir)));
    const positive = fxs.filter((f) => f.expect !== null).length;
    assert.ok(positive >= 2 && positive <= 3, `${t.id}: ${positive} positive fixtures`);
    assert.ok(fxs.some((f) => f.expect === null), `${t.id}: no not-applicable fixture`);
  }
});

test('technique list is in ascending score order with unique ids', () => {
  for (let i = 1; i < TECHNIQUES.length; i++) assert.ok(TECHNIQUES[i].score >= TECHNIQUES[i - 1].score);
  assert.equal(new Set(TECHNIQUES.map((t) => t.id)).size, TECHNIQUES.length);
});

for (const file of files) {
  for (const fx of JSON.parse(readFileSync(new URL(file, dir)))) {
    test(`${fx.technique}: ${fx.name}`, () => {
      const technique = TECHNIQUE_BY_ID[fx.technique];
      assert.ok(technique, `unknown technique ${fx.technique}`);
      const state = buildState(fx);
      assert.equal(isContradiction(state), false, 'fixture state is itself contradictory');
      const before = state.cands.slice();
      const step = technique.find(state);
      assert.deepEqual(state.cands, before, 'find() must not modify the state');
      if (fx.expect === null) {
        assert.equal(step, null);
        return;
      }
      assert.ok(step, 'expected a step');
      assert.equal(step.technique, fx.technique);
      // Chains add a length increment to the base score; everything else scores exactly.
      const { score, ...effects } = fx.expect;
      if (score !== undefined) assert.equal(step.score, score);
      else assert.equal(step.score, technique.score);
      assert.deepEqual(describeStep(step), effects);
      // Every elimination must remove a digit that is actually a candidate.
      for (const { cell, digit } of step.eliminations) assert.ok(before[cell] & (1 << (digit - 1)));
      assert.ok(step.pattern.cells.length > 0);
      assert.ok(step.pattern.digits.length > 0);
    });
  }
}

test('sets and fish larger than N/2 are not searched (4x4 allows pairs only)', () => {
  const s = fromString('.'.repeat(16), SHAPE_4x4);
  assert.equal(findNakedSet(s, 3, 'nakedTriple', 36), null);
  assert.equal(findHiddenSet(s, 3, 'hiddenTriple', 40), null);
  assert.equal(findFish(s, 3, 'swordfish', 38), null);
});

test('naked pair on a 4x4 grid', () => {
  const s = fromString('.'.repeat(16), SHAPE_4x4);
  s.cands[0] = 0b0011; // r1c1 {1,2}
  s.cands[1] = 0b0011; // r1c2 {1,2}: shares row 1 and box 1
  const step = TECHNIQUE_BY_ID.nakedPair.find(s);
  assert.deepEqual(describeStep(step, 4).eliminations, [
    'r1c3-1', 'r1c3-2', 'r1c4-1', 'r1c4-2', 'r2c1-1', 'r2c1-2', 'r2c2-1', 'r2c2-2',
  ]);
});

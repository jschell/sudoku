import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGeometry, SHAPE_4x4 } from '../js/engine/shapes.js';
import { fromString, bit } from '../js/engine/grid.js';
import { fillGrid } from '../js/engine/fill.js';
import { rngFromString } from '../js/engine/prng.js';
import { TECHNIQUES } from '../js/engine/techniques/index.js';

test('new deductions preserve every candidate solution, without assuming uniqueness', () => {
  const geo = makeGeometry(SHAPE_4x4), rng = rngFromString('v3-multiple-solutions');
  const techniques = TECHNIQUES.filter((t) => t.id.startsWith('direct') || t.id === 'groupedTurbot');
  let checked = 0;
  for (let k = 0; k < 600; k++) {
    const solutions = Array.from({ length: 2 + k % 4 }, () => fillGrid(rng, geo));
    const state = fromString('.'.repeat(geo.cellCount), SHAPE_4x4);
    for (let c = 0; c < geo.cellCount; c++) {
      state.cands[c] = solutions.reduce((mask, s) => mask | bit(s[c]), 0);
      // Extra candidates remain possible from the solver's perspective, but the
      // known solutions must all survive any deductions that remove this noise.
      if (rng.int(3) === 0) state.cands[c] |= bit(1 + rng.int(geo.size));
    }
    for (const t of techniques) {
      const step = t.find(state);
      if (!step) continue;
      checked++;
      for (const solution of solutions) {
        for (const p of step.placements) assert.equal(p.digit, solution[p.cell], t.id);
        for (const e of step.eliminations) assert.notEqual(e.digit, solution[e.cell], t.id);
      }
    }
  }
  assert.ok(checked > 0, 'no deductions exercised');
});

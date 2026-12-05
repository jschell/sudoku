import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillGrid } from '../js/engine/fill.js';
import { isSolvedGrid, valuesToString } from '../js/engine/grid.js';
import { SHAPE_4x4, SHAPE_6x6, SHAPE_9x9, makeGeometry } from '../js/engine/shapes.js';
import { rngFromString } from '../js/engine/prng.js';

for (const shape of [SHAPE_9x9, SHAPE_6x6, SHAPE_4x4]) {
  test(`fillGrid ${shape.id}: valid, deterministic, varied`, () => {
    const geo = makeGeometry(shape);
    const seen = new Set();
    for (let k = 0; k < 100; k++) {
      const a = fillGrid(rngFromString(`fill:${k}`), geo);
      const b = fillGrid(rngFromString(`fill:${k}`), geo);
      assert.ok(isSolvedGrid(a, geo));
      assert.deepEqual(a, b);
      seen.add(valuesToString(a));
    }
    // 4x4 has only 288 grids, so 100 random draws repeat (expected ~85 distinct).
    const min = shape.size === 4 ? 70 : 95;
    assert.ok(seen.size >= min, `only ${seen.size} distinct grids`);
  });
}

test('every digit appears in the first cell across seeds', () => {
  const first = new Set();
  for (let k = 0; k < 200; k++) first.add(fillGrid(rngFromString(`first:${k}`))[0]);
  assert.equal(first.size, 9);
});

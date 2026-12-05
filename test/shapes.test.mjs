import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHAPE_9x9, SHAPE_6x6, SHAPE_4x4, GEO_9x9, makeGeometry, shapeForLength, InvalidShapeError,
} from '../js/engine/shapes.js';

const cases = [
  // shape, units, peers per cell, intersections (box/line overlaps of >= 2 cells)
  [SHAPE_9x9, 27, 20, 54],
  [SHAPE_6x6, 18, 12, 30],
  [SHAPE_4x4, 12, 7, 16],
];

for (const [shape, unitCount, peerCount, intersectionCount] of cases) {
  test(`geometry ${shape.id}`, () => {
    const geo = makeGeometry(shape);
    const n = shape.size;
    assert.equal(geo.cellCount, n * n);
    assert.equal(geo.unitCount, unitCount);
    assert.equal(geo.UNITS.length, unitCount);
    assert.equal(geo.all, (1 << n) - 1);
    for (const unit of geo.UNITS) {
      assert.equal(unit.length, n);
      assert.equal(new Set(unit).size, n);
      assert.deepEqual([...unit], [...unit].sort((a, b) => a - b));
    }
    // Every cell is in exactly one row, one column and one box.
    const membership = new Array(geo.cellCount).fill(0);
    for (const unit of geo.UNITS) for (const c of unit) membership[c]++;
    assert.ok(membership.every((m) => m === 3));
    for (let i = 0; i < geo.cellCount; i++) {
      assert.equal(geo.PEERS[i].length, peerCount);
      assert.ok(!geo.PEERS[i].includes(i));
      const [r, c, b] = geo.CELL_UNITS[i];
      assert.ok(geo.UNITS[r].includes(i) && geo.UNITS[c].includes(i) && geo.UNITS[b].includes(i));
      assert.ok(r < n && c >= n && c < 2 * n && b >= 2 * n);
    }
    assert.equal(geo.INTERSECTIONS.length, intersectionCount);
    for (const { box, line, cells } of geo.INTERSECTIONS) {
      for (const c of cells) assert.ok(geo.UNITS[box].includes(c) && geo.UNITS[line].includes(c));
    }
  });
}

test('9x9 box numbering is row-major by band', () => {
  assert.equal(GEO_9x9.CELL_BOX[0], 0);
  assert.equal(GEO_9x9.CELL_BOX[8], 2);
  assert.equal(GEO_9x9.CELL_BOX[40], 4);
  assert.equal(GEO_9x9.CELL_BOX[80], 8);
});

test('6x6 boxes are 2 rows by 3 columns', () => {
  const geo = makeGeometry(SHAPE_6x6);
  assert.deepEqual([...geo.UNITS[12]], [0, 1, 2, 6, 7, 8]);
  assert.deepEqual([...geo.UNITS[13]], [3, 4, 5, 9, 10, 11]);
});

test('jigsaw regions replace boxes', () => {
  // 4x4 with irregular regions; each region has 4 cells.
  const regions = [0, 0, 0, 1, 2, 0, 1, 1, 2, 3, 3, 1, 2, 2, 3, 3];
  const geo = makeGeometry({ id: 'jig4-test', size: 4, boxRows: 2, boxCols: 2, regions });
  assert.deepEqual([...geo.UNITS[8]], [0, 1, 2, 5]);
  assert.deepEqual([...geo.UNITS[11]], [9, 10, 14, 15]);
});

test('invalid shapes throw', () => {
  assert.throws(() => makeGeometry({ id: 'x', size: 3, boxRows: 1, boxCols: 3 }), InvalidShapeError);
  assert.throws(() => makeGeometry({ id: 'x', size: 10, boxRows: 2, boxCols: 5 }), InvalidShapeError);
  assert.throws(() => makeGeometry({ id: 'x', size: 6, boxRows: 2, boxCols: 2 }), InvalidShapeError);
  assert.throws(() => makeGeometry({ id: 'x', size: 4, regions: new Array(15).fill(0) }), InvalidShapeError);
  assert.throws(() => makeGeometry({ id: 'x', size: 4, regions: new Array(16).fill(0) }), InvalidShapeError);
  assert.throws(() => makeGeometry(null), InvalidShapeError);
});

test('geometry is cached per shape', () => {
  assert.equal(makeGeometry(SHAPE_9x9), GEO_9x9);
});

test('shapeForLength infers shapes from puzzle length', () => {
  assert.equal(shapeForLength(81), SHAPE_9x9);
  assert.equal(shapeForLength(36), SHAPE_6x6);
  assert.equal(shapeForLength(16), SHAPE_4x4);
  assert.equal(shapeForLength(80), null);
});

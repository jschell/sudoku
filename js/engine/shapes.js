// Grid shapes and derived geometry (engine spec §2.0).
// No other module may hard-code grid sizes: take them from a Geometry.

export const SHAPE_9x9 = Object.freeze({ id: '9x9', size: 9, boxRows: 3, boxCols: 3 });
export const SHAPE_6x6 = Object.freeze({ id: '6x6', size: 6, boxRows: 2, boxCols: 3 });
export const SHAPE_4x4 = Object.freeze({ id: '4x4', size: 4, boxRows: 2, boxCols: 2 });

export const SHAPES = Object.freeze({
  [SHAPE_9x9.id]: SHAPE_9x9,
  [SHAPE_6x6.id]: SHAPE_6x6,
  [SHAPE_4x4.id]: SHAPE_4x4,
});

export class InvalidShapeError extends Error {
  constructor(reason) {
    super(`Invalid grid shape: ${reason}`);
    this.name = 'InvalidShapeError';
    this.reason = reason;
  }
}

const cache = new Map();

/** Region index (box or jigsaw region) for every cell. */
function regionMap(shape) {
  const n = shape.size;
  const cellCount = n * n;
  if (shape.regions != null) {
    if (shape.regions.length !== cellCount) {
      throw new InvalidShapeError(`regions must have ${cellCount} entries`);
    }
    const sizes = new Array(n).fill(0);
    for (let i = 0; i < cellCount; i++) {
      const r = shape.regions[i];
      if (!Number.isInteger(r) || r < 0 || r >= n) {
        throw new InvalidShapeError(`region index ${r} at cell ${i} is outside 0..${n - 1}`);
      }
      sizes[r]++;
    }
    if (sizes.some((s) => s !== n)) {
      throw new InvalidShapeError(`every region must have exactly ${n} cells`);
    }
    return Int8Array.from(shape.regions);
  }
  const { boxRows, boxCols } = shape;
  if (!Number.isInteger(boxRows) || !Number.isInteger(boxCols) || boxRows * boxCols !== n) {
    throw new InvalidShapeError('boxRows * boxCols must equal size');
  }
  const boxesPerBand = n / boxCols;
  const map = new Int8Array(cellCount);
  for (let i = 0; i < cellCount; i++) {
    const row = Math.floor(i / n);
    const col = i % n;
    map[i] = Math.floor(row / boxRows) * boxesPerBand + Math.floor(col / boxCols);
  }
  return map;
}

/**
 * Build (and cache) the geometry for a shape.
 * Unit indices: rows 0..N-1, columns N..2N-1, boxes/regions 2N..3N-1.
 */
export function makeGeometry(shape) {
  if (shape == null || typeof shape !== 'object') throw new InvalidShapeError('shape is required');
  if (typeof shape.id !== 'string' || shape.id === '') throw new InvalidShapeError('id is required');
  const cached = cache.get(shape.id);
  if (cached && cached.shape === shape) return cached;

  const n = shape.size;
  if (!Number.isInteger(n) || n < 4 || n > 9) throw new InvalidShapeError('size must be 4..9');
  const cellCount = n * n;
  const unitCount = 3 * n;
  const region = regionMap(shape);

  const CELL_ROW = new Int8Array(cellCount);
  const CELL_COL = new Int8Array(cellCount);
  const CELL_BOX = region;
  const UNITS = [];
  for (let u = 0; u < unitCount; u++) UNITS.push([]);
  for (let i = 0; i < cellCount; i++) {
    const row = Math.floor(i / n);
    const col = i % n;
    CELL_ROW[i] = row;
    CELL_COL[i] = col;
    UNITS[row].push(i);
    UNITS[n + col].push(i);
    UNITS[2 * n + region[i]].push(i);
  }
  const units = UNITS.map((cells) => Int8Array.from(cells)); // already ascending

  const CELL_UNITS = [];
  const PEERS = [];
  for (let i = 0; i < cellCount; i++) {
    CELL_UNITS.push(Int8Array.of(CELL_ROW[i], n + CELL_COL[i], 2 * n + region[i]));
    const peers = new Set();
    for (const u of CELL_UNITS[i]) for (const c of units[u]) if (c !== i) peers.add(c);
    PEERS.push(Int8Array.from([...peers].sort((a, b) => a - b)));
  }

  // Box/line overlaps with at least 2 shared cells (used by locked candidates).
  const INTERSECTIONS = [];
  for (let b = 0; b < n; b++) {
    const boxUnit = 2 * n + b;
    const boxCells = units[boxUnit];
    for (let line = 0; line < 2 * n; line++) {
      const lineSet = new Set(units[line]);
      const shared = boxCells.filter((c) => lineSet.has(c));
      if (shared.length >= 2) INTERSECTIONS.push({ box: boxUnit, line, cells: Int8Array.from(shared) });
    }
  }

  const geo = Object.freeze({
    shape,
    size: n,
    cellCount,
    unitCount,
    all: (1 << n) - 1,
    UNITS: Object.freeze(units),
    CELL_ROW,
    CELL_COL,
    CELL_BOX,
    CELL_UNITS: Object.freeze(CELL_UNITS),
    PEERS: Object.freeze(PEERS),
    INTERSECTIONS: Object.freeze(INTERSECTIONS),
  });
  cache.set(shape.id, geo);
  return geo;
}

/** Shape for a givens string length (puzzle links, entered puzzles). */
export function shapeForLength(length) {
  for (const shape of Object.values(SHAPES)) if (shape.size * shape.size === length) return shape;
  return null;
}

export const GEO_9x9 = makeGeometry(SHAPE_9x9);

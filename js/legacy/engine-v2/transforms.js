// Logic-preserving transforms (engine spec §8): digit relabelling, band/row and
// stack/column permutations, and transpose. The grade of a puzzle is unchanged.
import { SHAPE_9x9, makeGeometry } from './shapes.js';
import { cyrb128, rngFromString } from './prng.js';

const range = (k) => Array.from({ length: k }, (_, i) => i);

/**
 * Random transform. Draw order is fixed (digitMap, bandOrder, rowOrder per band,
 * stackOrder, colOrder per stack, transpose) because daily puzzles depend on it.
 * Jigsaw shapes get a digit relabelling only; transpose needs square boxes.
 */
export function randomTransform(rng, shape = SHAPE_9x9) {
  const geo = makeGeometry(shape);
  const n = geo.size;
  const digitMap = rng.shuffle(range(n).map((i) => i + 1));
  if (shape.regions != null) {
    return { digitMap, bandOrder: [0], rowOrder: [range(n)], stackOrder: [0], colOrder: [range(n)], transpose: false };
  }
  const { boxRows, boxCols } = shape;
  const bands = n / boxRows, stacks = n / boxCols;
  const bandOrder = rng.shuffle(range(bands));
  const rowOrder = range(bands).map(() => rng.shuffle(range(boxRows)));
  const stackOrder = rng.shuffle(range(stacks));
  const colOrder = range(stacks).map(() => rng.shuffle(range(boxCols)));
  const transpose = boxRows === boxCols ? rng.int(2) === 1 : false;
  return { digitMap, bandOrder, rowOrder, stackOrder, colOrder, transpose };
}

export function identityTransform(shape = SHAPE_9x9) {
  const n = makeGeometry(shape).size;
  const regular = shape.regions == null;
  const bands = regular ? n / shape.boxRows : 1, stacks = regular ? n / shape.boxCols : 1;
  const rowsPer = regular ? shape.boxRows : n, colsPer = regular ? shape.boxCols : n;
  return {
    digitMap: range(n).map((i) => i + 1),
    bandOrder: range(bands), rowOrder: range(bands).map(() => range(rowsPer)),
    stackOrder: range(stacks), colOrder: range(stacks).map(() => range(colsPer)),
    transpose: false,
  };
}

function lineOrder(groupOrder, withinOrder, groupSize) {
  const out = [];
  for (const g of groupOrder) for (const i of withinOrder[g]) out.push(g * groupSize + i);
  return out;
}

/** Apply a transform to a givens or solution string ('.' or '0' empty; '.' in the output). */
export function applyTransform(t, s, shape = SHAPE_9x9) {
  const geo = makeGeometry(shape);
  const n = geo.size;
  const str = String(s).replace(/\s+/g, '');
  if (str.length !== geo.cellCount) throw new RangeError(`expected ${geo.cellCount} characters`);
  const rowsPer = t.rowOrder[0].length, colsPer = t.colOrder[0].length;
  const rows = lineOrder(t.bandOrder, t.rowOrder, rowsPer);
  const cols = lineOrder(t.stackOrder, t.colOrder, colsPer);
  let out = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const [sr, sc] = t.transpose ? [rows[c], cols[r]] : [rows[r], cols[c]];
      const ch = str[sr * n + sc];
      out += ch === '.' || ch === '0' ? '.' : String(t.digitMap[Number(ch) - 1]);
    }
  }
  return out;
}

/** Short hash of a transform: 8 hex characters. */
export function transformHash(t) {
  return cyrb128(JSON.stringify(t))[0].toString(16).padStart(8, '0');
}

/** Id of a shuffled pack puzzle: '<packId>~<transform hash>' (spec §8). */
export const transformId = (packId, t) => `${packId}~${transformHash(t)}`;

/**
 * Daily puzzle choice (spec §8): pack index and transform for a local date
 * (YYYY-MM-DD) and star level, given the number of pack puzzles at that level.
 */
export function dailyChoice(date, stars, count, shape = SHAPE_9x9) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError('date must be YYYY-MM-DD');
  const rng = rngFromString(`daily:${date}:${stars}`);
  const index = rng.int(count);
  return { index, transform: randomTransform(rng, shape) };
}

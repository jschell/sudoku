// Test-only helpers. The reference solver is deliberately simple and shares no
// code with the engine, so it is an independent check of uniqueness.js.
import { countSolutions } from '../js/engine/uniqueness.js';
import { fillGrid } from '../js/engine/fill.js';

/** Plain backtracking solution counter over a values array, stopping at `limit`. */
export function referenceCount(values, geo, limit = 2) {
  const grid = Array.from(values);
  const n = geo.size;
  const ok = (cell, d) => {
    for (const p of geo.PEERS[cell]) if (grid[p] === d) return false;
    return true;
  };
  for (let i = 0; i < grid.length; i++) if (grid[i] !== 0 && !ok(i, grid[i])) return 0;
  let count = 0;
  const rec = () => {
    let best = -1, bestOpts = null;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== 0) continue;
      const opts = [];
      for (let d = 1; d <= n; d++) if (ok(i, d)) opts.push(d);
      if (bestOpts === null || opts.length < bestOpts.length) { best = i; bestOpts = opts; }
      if (opts.length === 0) return false;
    }
    if (best === -1) return ++count >= limit;
    for (const d of bestOpts) {
      grid[best] = d;
      if (rec()) return true;
    }
    grid[best] = 0;
    return false;
  };
  rec();
  return count;
}

/**
 * Random unique puzzle: fill a grid, then try to clear every cell once in random
 * order, keeping each removal only if the puzzle stays unique.
 * Returns { givens, solution, removed } where `removed` lists the cleared cells in
 * removal order (so clues can be restored in reverse, as the generator does).
 */
export function makeUniquePuzzle(rng, geo) {
  const solution = fillGrid(rng, geo);
  const givens = solution.slice();
  const removed = [];
  const order = rng.shuffle(Array.from({ length: geo.cellCount }, (_, i) => i));
  for (const cell of order) {
    const keep = givens[cell];
    givens[cell] = 0;
    if (countSolutions(givens, 2, geo) !== 1) givens[cell] = keep;
    else removed.push(cell);
  }
  return { givens, solution, removed };
}

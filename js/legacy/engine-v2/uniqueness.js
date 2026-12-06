// Uniqueness solver (engine spec §6): depth-first search over bitmask candidates,
// singles as propagation, MRV branching, preallocated frame stack.
import { GEO_9x9 } from './shapes.js';
import { bit } from './grid.js';

/**
 * Core search. Returns { count, first } where `first` is the first solution found
 * (Uint8Array) or null. `rng` (optional) shuffles the digit order at each branch;
 * without it digits are tried in ascending order.
 */
export function searchSolutions(givens, limit, geo = GEO_9x9, rng = null) {
  const { cellCount, size, all, PEERS, UNITS } = geo;
  if (!(givens instanceof Uint8Array) || givens.length !== cellCount) {
    throw new TypeError(`givens must be a Uint8Array(${cellCount})`);
  }
  const depthMax = cellCount + 1;
  const vals = new Uint8Array(cellCount * depthMax);
  const cands = new Uint16Array(cellCount * depthMax);
  const order = new Uint8Array(size * depthMax);
  let count = 0;
  let first = null;

  // Frame 0 from the givens; duplicate givens mean no solution.
  for (let i = 0; i < cellCount; i++) {
    const v = givens[i];
    if (v > size) throw new RangeError(`givens[${i}] = ${v} is outside 0..${size}`);
    vals[i] = v;
  }
  for (let i = 0; i < cellCount; i++) {
    if (vals[i] !== 0) {
      cands[i] = 0;
      for (const p of PEERS[i]) if (vals[p] === vals[i]) return { count: 0, first: null };
      continue;
    }
    let used = 0;
    for (const p of PEERS[i]) if (vals[p] !== 0) used |= bit(vals[p]);
    cands[i] = all & ~used;
  }

  function assign(off, cell, digit) {
    vals[off + cell] = digit;
    cands[off + cell] = 0;
    const clear = ~bit(digit);
    for (const p of PEERS[cell]) cands[off + p] &= clear;
  }

  // Naked and hidden singles until nothing changes. False on contradiction.
  function propagate(off) {
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < cellCount; i++) {
        if (vals[off + i] !== 0) continue;
        const m = cands[off + i];
        if (m === 0) return false;
        if ((m & (m - 1)) === 0) {
          assign(off, i, 31 - Math.clz32(m) + 1);
          changed = true;
        }
      }
      for (const unit of UNITS) {
        let placed = 0, once = 0, twice = 0;
        for (const c of unit) {
          const v = vals[off + c];
          if (v !== 0) {
            const b = bit(v);
            if (placed & b) return false;
            placed |= b;
          } else {
            const m = cands[off + c];
            twice |= once & m;
            once |= m;
          }
        }
        if ((placed | once) !== all) return false;
        let hidden = once & ~twice & ~placed;
        while (hidden) {
          const b = hidden & -hidden;
          hidden ^= b;
          for (const c of unit) {
            if (vals[off + c] === 0 && (cands[off + c] & b)) {
              assign(off, c, 31 - Math.clz32(b) + 1);
              changed = true;
              break;
            }
          }
        }
      }
    }
    return true;
  }

  // Returns true when the search should stop.
  function search(depth) {
    const off = depth * cellCount;
    if (!propagate(off)) return false;
    let best = -1, bestCount = size + 1;
    for (let i = 0; i < cellCount; i++) {
      if (vals[off + i] !== 0) continue;
      const m = cands[off + i];
      let k = 0;
      for (let x = m; x; x &= x - 1) k++;
      if (k < bestCount) {
        bestCount = k;
        best = i;
        if (k === 2) break;
      }
    }
    if (best === -1) {
      count++;
      if (first === null) first = vals.slice(off, off + cellCount);
      return count >= limit;
    }
    const m = cands[off + best];
    const ob = depth * size;
    let n = 0;
    for (let d = 1; d <= size; d++) if (m & bit(d)) order[ob + n++] = d;
    if (rng) {
      for (let i = n - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const t = order[ob + i];
        order[ob + i] = order[ob + j];
        order[ob + j] = t;
      }
    }
    const next = off + cellCount;
    for (let k = 0; k < n; k++) {
      vals.copyWithin(next, off, off + cellCount);
      cands.copyWithin(next, off, off + cellCount);
      assign(next, best, order[ob + k]);
      if (search(depth + 1)) return true;
    }
    return false;
  }

  search(0);
  return { count, first };
}

/** Number of solutions, stopping at `limit` (default 2): 0, 1 or 2 for the default. */
export function countSolutions(givens, limit = 2, geo = GEO_9x9) {
  return searchSolutions(givens, limit, geo).count;
}

/** First solution found, or null if there is none. */
export function solve(givens, geo = GEO_9x9) {
  return searchSolutions(givens, 1, geo).first;
}

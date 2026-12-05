// Naked and hidden sets of size k (techniques 7, 9, 10, 12, 16, 18).
import { bit, digitsOf, popcount } from '../grid.js';
import { commonUnits, forEachCombination, makeStep, maxSetSize, placedMask } from './common.js';

/**
 * Naked set: k empty cells in a unit whose candidates together are exactly k digits.
 * Those digits are removed from the other cells of every unit the k cells share.
 */
export function findNakedSet(state, k, technique, score) {
  const { geo } = state;
  if (k > maxSetSize(geo)) return null;
  for (let u = 0; u < geo.unitCount; u++) {
    const cells = Array.from(geo.UNITS[u]).filter((c) => {
      if (state.values[c] !== 0) return false;
      const p = popcount(state.cands[c]);
      return p >= 2 && p <= k;
    });
    let step = null;
    forEachCombination(cells, k, (combo) => {
      let union = 0;
      for (const c of combo) union |= state.cands[c];
      if (popcount(union) !== k) return false;
      const units = commonUnits(geo, combo);
      const seen = new Set(combo);
      const eliminations = [];
      for (const uu of units) {
        for (const c of geo.UNITS[uu]) {
          if (seen.has(c) || state.values[c] !== 0) continue;
          seen.add(c);
          for (const d of digitsOf(state.cands[c] & union)) eliminations.push({ cell: c, digit: d });
        }
      }
      if (eliminations.length === 0) return false;
      step = makeStep(technique, score, {
        eliminations,
        pattern: { cells: [...combo], digits: [...digitsOf(union)], units },
      });
      return true;
    });
    if (step) return step;
  }
  return null;
}

/**
 * Hidden set: k digits whose candidates in a unit lie in exactly k cells.
 * All other digits are removed from those cells.
 */
export function findHiddenSet(state, k, technique, score) {
  const { geo } = state;
  if (k > maxSetSize(geo)) return null;
  const n = geo.size;
  for (let u = 0; u < geo.unitCount; u++) {
    const unit = geo.UNITS[u];
    const placed = placedMask(state, unit);
    const positions = new Array(n + 1).fill(0); // digit -> bitmask of unit positions
    for (let p = 0; p < n; p++) {
      const c = unit[p];
      if (state.values[c] !== 0) continue;
      for (const d of digitsOf(state.cands[c])) positions[d] |= 1 << p;
    }
    const digits = [];
    for (let d = 1; d <= n; d++) {
      if (placed & bit(d)) continue;
      const cnt = popcount(positions[d]);
      if (cnt >= 2 && cnt <= k) digits.push(d);
    }
    let step = null;
    forEachCombination(digits, k, (combo) => {
      let posUnion = 0, digitMask = 0;
      for (const d of combo) {
        posUnion |= positions[d];
        digitMask |= bit(d);
      }
      if (popcount(posUnion) !== k) return false;
      const cells = [];
      for (let p = 0; p < n; p++) if (posUnion & (1 << p)) cells.push(unit[p]);
      const eliminations = [];
      for (const c of cells) {
        for (const d of digitsOf(state.cands[c] & ~digitMask)) eliminations.push({ cell: c, digit: d });
      }
      if (eliminations.length === 0) return false;
      step = makeStep(technique, score, {
        eliminations,
        pattern: { cells, digits: [...combo], units: [u] },
      });
      return true;
    });
    if (step) return step;
  }
  return null;
}

export const findNakedPair = (s) => findNakedSet(s, 2, 'nakedPair', 30);
export const findHiddenPair = (s) => findHiddenSet(s, 2, 'hiddenPair', 34);
export const findNakedTriple = (s) => findNakedSet(s, 3, 'nakedTriple', 36);
export const findHiddenTriple = (s) => findHiddenSet(s, 3, 'hiddenTriple', 40);
export const findNakedQuad = (s) => findNakedSet(s, 4, 'nakedQuad', 50);
export const findHiddenQuad = (s) => findHiddenSet(s, 4, 'hiddenQuad', 54);

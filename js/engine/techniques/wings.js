// Techniques 14–15: XY-Wing and XYZ-Wing. Pivots are searched in cell order,
// pincer pairs in lexicographic cell order.
import { digitsOf, lowestDigit, popcount } from '../grid.js';
import { makeStep, peerMatrix } from './common.js';

function eliminateSeeingAll(state, digit, seen, exclude) {
  const N = state.geo.cellCount;
  const peers = peerMatrix(state.geo);
  const b = 1 << (digit - 1);
  const out = [];
  for (let c = 0; c < N; c++) {
    if (exclude.includes(c) || state.values[c] !== 0 || !(state.cands[c] & b)) continue;
    if (seen.every((s) => peers[c * N + s])) out.push({ cell: c, digit });
  }
  return out;
}

/** Pivot {x,y}; pincers {x,z} and {y,z} that each see the pivot: remove z from cells seeing both pincers. */
export function findXYWing(state) {
  const { geo } = state;
  for (let p = 0; p < geo.cellCount; p++) {
    if (state.values[p] !== 0 || popcount(state.cands[p]) !== 2) continue;
    const P = state.cands[p];
    const pincers = Array.from(geo.PEERS[p]).filter((c) =>
      state.values[c] === 0 && popcount(state.cands[c]) === 2 && popcount(state.cands[c] & P) === 1);
    for (let i = 0; i < pincers.length; i++) {
      for (let j = i + 1; j < pincers.length; j++) {
        const A = state.cands[pincers[i]], B = state.cands[pincers[j]];
        const zA = A & ~P, zB = B & ~P;
        if (zA !== zB || (A & P) === (B & P)) continue;
        const z = lowestDigit(zA);
        const eliminations = eliminateSeeingAll(state, z, [pincers[i], pincers[j]], [p, pincers[i], pincers[j]]);
        if (eliminations.length === 0) continue;
        return makeStep('xyWing', 42, {
          eliminations,
          pattern: { cells: [p, pincers[i], pincers[j]], digits: [...digitsOf(P), z], units: [] },
        });
      }
    }
  }
  return null;
}

/** Pivot {x,y,z}; pincers {x,z} and {y,z} that see the pivot: remove z from cells seeing all three. */
export function findXYZWing(state) {
  const { geo } = state;
  for (let p = 0; p < geo.cellCount; p++) {
    if (state.values[p] !== 0 || popcount(state.cands[p]) !== 3) continue;
    const P = state.cands[p];
    const pincers = Array.from(geo.PEERS[p]).filter((c) =>
      state.values[c] === 0 && popcount(state.cands[c]) === 2 && (state.cands[c] & ~P) === 0);
    for (let i = 0; i < pincers.length; i++) {
      for (let j = i + 1; j < pincers.length; j++) {
        const A = state.cands[pincers[i]], B = state.cands[pincers[j]];
        if ((A | B) !== P || popcount(A & B) !== 1) continue;
        const z = lowestDigit(A & B);
        const cells = [p, pincers[i], pincers[j]];
        const eliminations = eliminateSeeingAll(state, z, cells, cells);
        if (eliminations.length === 0) continue;
        return makeStep('xyzWing', 44, {
          eliminations,
          pattern: { cells, digits: [...digitsOf(P)], units: [] },
        });
      }
    }
  }
  return null;
}

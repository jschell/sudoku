// Basic fish of size k: X-Wing (2), Swordfish (3), Jellyfish (4).
import { bit, popcount } from '../grid.js';
import { forEachCombination, makeStep, maxSetSize } from './common.js';

/**
 * For digit d, k base lines (rows, or columns) whose candidates for d lie within
 * the same k cross lines. d is removed from those cross lines outside the base lines.
 * Search order: digits ascending; rows as base before columns; base combinations
 * in lexicographic order.
 */
export function findFish(state, k, technique, score) {
  const { geo } = state;
  if (k > maxSetSize(geo)) return null;
  const n = geo.size;
  for (let d = 1; d <= n; d++) {
    const b = bit(d);
    for (const baseStart of [0, n]) {
      const crossStart = baseStart === 0 ? n : 0;
      const masks = new Array(n).fill(0); // base line -> positions holding d
      const bases = [];
      for (let i = 0; i < n; i++) {
        const unit = geo.UNITS[baseStart + i];
        let m = 0;
        for (let p = 0; p < n; p++) {
          const c = unit[p];
          if (state.values[c] === 0 && (state.cands[c] & b)) m |= 1 << p;
        }
        masks[i] = m;
        const cnt = popcount(m);
        if (cnt >= 2 && cnt <= k) bases.push(i);
      }
      let step = null;
      forEachCombination(bases, k, (combo) => {
        let cover = 0;
        for (const i of combo) cover |= masks[i];
        if (popcount(cover) !== k) return false;
        const baseSet = new Set(combo);
        const covers = [];
        for (let p = 0; p < n; p++) if (cover & (1 << p)) covers.push(p);
        const eliminations = [];
        for (const p of covers) {
          const crossUnit = geo.UNITS[crossStart + p];
          for (let q = 0; q < n; q++) {
            if (baseSet.has(q)) continue; // position q in a cross line is base line q
            const c = crossUnit[q];
            if (state.values[c] === 0 && (state.cands[c] & b)) eliminations.push({ cell: c, digit: d });
          }
        }
        if (eliminations.length === 0) return false;
        const cells = [];
        for (const i of combo) {
          const unit = geo.UNITS[baseStart + i];
          for (let p = 0; p < n; p++) if (masks[i] & (1 << p)) cells.push(unit[p]);
        }
        step = makeStep(technique, score, {
          eliminations,
          pattern: {
            cells: cells.sort((x, y) => x - y),
            digits: [d],
            units: [...combo.map((i) => baseStart + i), ...covers.map((p) => crossStart + p)],
          },
        });
        return true;
      });
      if (step) return step;
    }
  }
  return null;
}

export const findXWing = (s) => findFish(s, 2, 'xWing', 32);
export const findSwordfish = (s) => findFish(s, 3, 'swordfish', 38);
export const findJellyfish = (s) => findFish(s, 4, 'jellyfish', 52);

// Shared helpers for technique finders (engine spec §4–5).
import { bit } from '../grid.js';

/**
 * Build a Step record (spec §5.1). Eliminations are sorted by cell, then digit.
 * Scores are integers in tenths.
 */
export function makeStep(technique, score, { placements = [], eliminations = [], pattern }) {
  eliminations.sort((a, b) => a.cell - b.cell || a.digit - b.digit);
  return {
    technique,
    score,
    placements,
    eliminations,
    pattern: {
      cells: pattern.cells ?? [],
      digits: pattern.digits ?? [],
      units: pattern.units ?? [],
      ...(pattern.chain ? { chain: pattern.chain } : {}),
      ...(pattern.groups ? { groups: pattern.groups.map((g) => [...g]) } : {}),
    },
  };
}

/** Bitmask of digits placed in a unit. */
export function placedMask(state, unit) {
  let m = 0;
  for (const c of unit) if (state.values[c] !== 0) m |= bit(state.values[c]);
  return m;
}

/**
 * Call fn(combo) for every k-combination of items in lexicographic order.
 * `combo` is a reused array; stops early and returns true when fn returns true.
 */
export function forEachCombination(items, k, fn) {
  const n = items.length;
  if (k < 1 || k > n) return false;
  const idx = Array.from({ length: k }, (_, i) => i);
  const combo = idx.map((i) => items[i]);
  for (;;) {
    if (fn(combo)) return true;
    let i = k - 1;
    while (i >= 0 && idx[i] === n - k + i) i--;
    if (i < 0) return false;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
    for (let j = i; j < k; j++) combo[j] = items[idx[j]];
  }
}

/** Unit indices (ascending) that contain every cell in `cells`. */
export function commonUnits(geo, cells) {
  const out = [];
  for (const u of geo.CELL_UNITS[cells[0]]) {
    if (cells.every((c) => geo.CELL_UNITS[c].includes(u))) out.push(u);
  }
  return out.sort((a, b) => a - b);
}

/** Largest set or fish size searched for a shape: k ≤ N/2 (spec §2.0). */
export const maxSetSize = (geo) => Math.floor(geo.size / 2);

const peerCache = new WeakMap();
/** peers[a * cellCount + b] === 1 when cells a and b share a unit (a !== b). */
export function peerMatrix(geo) {
  let m = peerCache.get(geo);
  if (!m) {
    m = new Uint8Array(geo.cellCount * geo.cellCount);
    for (let a = 0; a < geo.cellCount; a++) for (const b of geo.PEERS[a]) m[a * geo.cellCount + b] = 1;
    peerCache.set(geo, m);
  }
  return m;
}

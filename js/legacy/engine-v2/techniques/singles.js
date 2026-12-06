// Techniques 1–4: full house, hidden singles (box, then row/column), naked single.
import { bit, lowestDigit, popcount } from '../grid.js';
import { makeStep, placedMask } from './common.js';

/** A unit with exactly one empty cell: place the missing digit. */
export function findFullHouse(state) {
  const { UNITS, all } = state.geo;
  for (let u = 0; u < UNITS.length; u++) {
    let empty = -1, emptyCount = 0;
    for (const c of UNITS[u]) {
      if (state.values[c] === 0) {
        emptyCount++;
        empty = c;
      }
    }
    if (emptyCount !== 1) continue;
    const missing = all & ~placedMask(state, UNITS[u]);
    if (popcount(missing) !== 1) continue; // duplicate digits: a contradiction, not a full house
    const digit = lowestDigit(missing);
    return makeStep('fullHouse', 10, {
      placements: [{ cell: empty, digit }],
      pattern: { cells: [empty], digits: [digit], units: [u] },
    });
  }
  return null;
}

/** Digit with exactly one candidate cell in a unit, searching units from..to-1. */
function findHiddenSingle(state, from, to, technique, score) {
  const { UNITS } = state.geo;
  for (let u = from; u < to; u++) {
    const unit = UNITS[u];
    let once = 0, twice = 0;
    for (const c of unit) {
      if (state.values[c] !== 0) continue;
      const m = state.cands[c];
      twice |= once & m;
      once |= m;
    }
    const single = once & ~twice & ~placedMask(state, unit);
    if (!single) continue;
    const digit = lowestDigit(single);
    const b = bit(digit);
    const cell = unit.find((c) => state.values[c] === 0 && (state.cands[c] & b));
    return makeStep(technique, score, {
      placements: [{ cell, digit }],
      pattern: { cells: [cell], digits: [digit], units: [u] },
    });
  }
  return null;
}

export function findHiddenSingleBox(state) {
  const n = state.geo.size;
  return findHiddenSingle(state, 2 * n, 3 * n, 'hiddenSingleBox', 12);
}

export function findHiddenSingleLine(state) {
  const n = state.geo.size;
  return findHiddenSingle(state, 0, 2 * n, 'hiddenSingleLine', 15);
}

/** A cell with exactly one candidate. */
export function findNakedSingle(state) {
  const { cellCount } = state.geo;
  for (let cell = 0; cell < cellCount; cell++) {
    if (state.values[cell] !== 0 || popcount(state.cands[cell]) !== 1) continue;
    const digit = lowestDigit(state.cands[cell]);
    return makeStep('nakedSingle', 23, {
      placements: [{ cell, digit }],
      pattern: { cells: [cell], digits: [digit], units: [] },
    });
  }
  return null;
}

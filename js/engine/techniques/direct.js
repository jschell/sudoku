// Immediate hidden-single consequences of locked candidates and hidden sets.
// These steps place the proved digit only; a lower score is never attached to
// an elimination merely because an unrelated single happens to be available.
import { bit } from '../grid.js';
import { commonUnits, forEachCombination, makeStep, maxSetSize } from './common.js';

const candidates = (s, unit, digit) => Array.from(s.geo.UNITS[unit])
  .filter((c) => !s.values[c] && (s.cands[c] & bit(digit)));

function directLock(s, pointing) {
  const { geo } = s, n = geo.size;
  const start = pointing ? 2 * n : 0, end = pointing ? geo.unitCount : 2 * n;
  for (let source = start; source < end; source++) {
    for (let digit = 1; digit <= n; digit++) {
      const cells = candidates(s, source, digit);
      if (cells.length < 2) continue;
      for (const target of commonUnits(geo, cells)) {
        if (pointing ? target >= 2 * n : target < 2 * n) continue;
        const sourceSet = new Set(geo.UNITS[source]);
        const removed = new Set(candidates(s, target, digit).filter((c) => !sourceSet.has(c)));
        if (!removed.size) continue;
        const familyStart = pointing ? 2 * n : source < n ? 0 : n;
        for (let unit = familyStart; unit < familyStart + n; unit++) {
          if (unit === source) continue;
          const before = candidates(s, unit, digit);
          if (before.length < 2) continue;
          const after = before.filter((c) => !removed.has(c));
          if (after.length !== 1 || before.length === after.length) continue;
          return makeStep(pointing ? 'directPointing' : 'directClaiming', pointing ? 17 : 19, {
            placements: [{ cell: after[0], digit }],
            pattern: { cells: [...new Set([...cells, ...before])], digits: [digit], units: [source, target, unit] },
          });
        }
      }
    }
  }
  return null;
}

export const findDirectPointing = (s) => directLock(s, true);
export const findDirectClaiming = (s) => directLock(s, false);

export function findDirectHiddenSet(s, k, technique, score) {
  const { geo } = s;
  if (k > maxSetSize(geo)) return null;
  for (let unit = 0; unit < geo.unitCount; unit++) {
    const positions = new Map();
    for (let digit = 1; digit <= geo.size; digit++) positions.set(digit, candidates(s, unit, digit));
    const choices = [...positions].filter(([, cells]) => cells.length >= 2 && cells.length <= k).map(([d]) => d);
    let found = null;
    forEachCombination(choices, k, (digits) => {
      const cells = new Set(digits.flatMap((d) => positions.get(d)));
      if (cells.size !== k) return false;
      for (let digit = 1; digit <= geo.size; digit++) {
        if (digits.includes(digit)) continue;
        const before = positions.get(digit);
        if (before.length < 2) continue;
        const after = before.filter((c) => !cells.has(c));
        if (after.length !== 1 || after.length === before.length) continue;
        found = makeStep(technique, score, {
          placements: [{ cell: after[0], digit }],
          pattern: { cells: [...cells, after[0]], digits: [...digits, digit], units: [unit] },
        });
        return true;
      }
      return false;
    });
    if (found) return found;
  }
  return null;
}
export const findDirectHiddenPair = (s) => findDirectHiddenSet(s, 2, 'directHiddenPair', 20);
export const findDirectHiddenTriple = (s) => findDirectHiddenSet(s, 3, 'directHiddenTriple', 25);
export const findDirectHiddenQuad = (s) => findDirectHiddenSet(s, 4, 'directHiddenQuad', 43);

// Techniques 5–6: pointing (box → line) and claiming (line → box).
import { bit } from '../grid.js';
import { makeStep } from './common.js';

const byBox = new WeakMap();
function intersectionsByBox(geo) {
  let map = byBox.get(geo);
  if (!map) {
    map = new Map();
    for (const it of geo.INTERSECTIONS) {
      if (!map.has(it.box)) map.set(it.box, []);
      map.get(it.box).push(it);
    }
    byBox.set(geo, map);
  }
  return map;
}

// Units are Int8Arrays; return a plain array so .map() can build objects.
function cellsWith(state, unit, b) {
  return Array.from(unit).filter((c) => state.values[c] === 0 && (state.cands[c] & b));
}

/** In a box, all candidates for d lie in one row or column: remove d from the rest of that line. */
export function findPointing(state) {
  const { geo } = state;
  const n = geo.size;
  const map = intersectionsByBox(geo);
  for (let box = 2 * n; box < 3 * n; box++) {
    for (let d = 1; d <= n; d++) {
      const b = bit(d);
      const inBox = cellsWith(state, geo.UNITS[box], b);
      if (inBox.length < 2) continue;
      for (const { line, cells } of map.get(box) ?? []) {
        if (!inBox.every((c) => cells.includes(c))) continue;
        const eliminations = cellsWith(state, geo.UNITS[line], b)
          .filter((c) => geo.CELL_BOX[c] + 2 * n !== box)
          .map((cell) => ({ cell, digit: d }));
        if (eliminations.length === 0) continue;
        return makeStep('pointing', 26, {
          eliminations,
          pattern: { cells: inBox, digits: [d], units: [box, line] },
        });
      }
    }
  }
  return null;
}

/** In a row or column, all candidates for d lie in one box: remove d from the rest of that box. */
export function findClaiming(state) {
  const { geo } = state;
  const n = geo.size;
  for (let line = 0; line < 2 * n; line++) {
    for (let d = 1; d <= n; d++) {
      const b = bit(d);
      const inLine = cellsWith(state, geo.UNITS[line], b);
      if (inLine.length < 2) continue;
      const region = geo.CELL_BOX[inLine[0]];
      if (!inLine.every((c) => geo.CELL_BOX[c] === region)) continue;
      const box = 2 * n + region;
      const lineSet = new Set(geo.UNITS[line]);
      const eliminations = cellsWith(state, geo.UNITS[box], b)
        .filter((c) => !lineSet.has(c))
        .map((cell) => ({ cell, digit: d }));
      if (eliminations.length === 0) continue;
      return makeStep('claiming', 28, {
        eliminations,
        pattern: { cells: inLine, digits: [d], units: [line, box] },
      });
    }
  }
  return null;
}

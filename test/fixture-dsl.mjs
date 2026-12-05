// Builds GridStates from the compact fixture format used in test/fixtures/*.json.
//
// Fixture: {
//   "name": "...", "technique": "<technique id>",
//   "givens": "<81 chars>"            optional, default empty grid; candidates computed from it
//   "remove": ["<digits>:<area>[!<area>]", ...]   remove digits from the area, except the cells after "!"
//   "only": { "r1c1": "12", ... }      set a cell's candidates exactly
//   "expect": null | { "placements": ["r5c9=3"], "eliminations": ["r2c4-5", ...] }
// }
// Area: comma-separated refs. rXcY, ranges r1-3c4, r5c1-8, whole rows r5, whole columns c3, boxes b5.
import { fromString, digitsOf, bit } from '../js/engine/grid.js';
import { SHAPE_9x9, makeGeometry } from '../js/engine/shapes.js';

const range = (spec) => {
  const [a, b] = spec.split('-').map(Number);
  const out = [];
  for (let i = a; i <= (b ?? a); i++) out.push(i);
  return out;
};

export function cellsOf(area, geo) {
  const n = geo.size;
  const out = new Set();
  for (const ref of area.split(',').map((s) => s.trim()).filter(Boolean)) {
    let m;
    if ((m = /^r([\d-]+)c([\d-]+)$/.exec(ref))) {
      for (const r of range(m[1])) for (const c of range(m[2])) out.add((r - 1) * n + (c - 1));
    } else if ((m = /^r([\d-]+)$/.exec(ref))) {
      for (const r of range(m[1])) for (let c = 0; c < n; c++) out.add((r - 1) * n + c);
    } else if ((m = /^c([\d-]+)$/.exec(ref))) {
      for (const c of range(m[1])) for (let r = 0; r < n; r++) out.add(r * n + (c - 1));
    } else if ((m = /^b(\d+)$/.exec(ref))) {
      for (const cell of geo.UNITS[2 * n + Number(m[1]) - 1]) out.add(cell);
    } else {
      throw new Error(`bad area ref: ${ref}`);
    }
  }
  return [...out].sort((a, b) => a - b);
}

export const cellName = (cell, n = 9) => `r${Math.floor(cell / n) + 1}c${(cell % n) + 1}`;

export function buildState(fx, shape = SHAPE_9x9) {
  const geo = makeGeometry(shape);
  const state = fromString(fx.givens ?? '.'.repeat(geo.cellCount), shape);
  for (const rule of fx.remove ?? []) {
    const [digits, areaSpec] = rule.split(':');
    const [area, except = ''] = areaSpec.split('!');
    const skip = new Set(except ? cellsOf(except, geo) : []);
    for (const cell of cellsOf(area, geo)) {
      if (skip.has(cell) || state.values[cell] !== 0) continue;
      for (const d of digits) state.cands[cell] &= ~bit(Number(d));
    }
  }
  for (const [ref, digits] of Object.entries(fx.only ?? {})) {
    const [cell] = cellsOf(ref, geo);
    state.cands[cell] = [...digits].reduce((m, d) => m | bit(Number(d)), 0);
  }
  return state;
}

/** Step effects as sorted strings, for comparison with fixture expectations. */
export function describeStep(step, n = 9) {
  return {
    placements: step.placements.map(({ cell, digit }) => `${cellName(cell, n)}=${digit}`),
    eliminations: step.eliminations.map(({ cell, digit }) => `${cellName(cell, n)}-${digit}`),
  };
}

export { digitsOf };

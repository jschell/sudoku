// Technique 13: turbot fish family — two strong links on one digit joined by a weak link.
// Scores by the two strong links' unit types (Sukaku Explainer TurbotFishHint values):
// row+row or column+column 4.0 (Skyscraper), row+column 4.1 (Two-string Kite),
// any box link 4.2 (Turbot Fish).
import { bit } from '../grid.js';
import { makeStep, peerMatrix } from './common.js';

const unitType = (geo, u) => (u < geo.size ? 'row' : u < 2 * geo.size ? 'col' : 'box');

function kindOf(t1, t2) {
  if (t1 === 'box' || t2 === 'box') return 'turbotFish';
  return t1 === t2 ? 'skyscraper' : 'twoStringKite';
}

/** Strong links on digit d: units (in index order) where d has exactly two candidate cells. */
export function conjugatePairs(state, d) {
  const b = bit(d);
  const links = [];
  for (let u = 0; u < state.geo.unitCount; u++) {
    const cells = [];
    for (const c of state.geo.UNITS[u]) {
      if (state.values[c] === 0 && (state.cands[c] & b)) {
        cells.push(c);
        if (cells.length > 2) break;
      }
    }
    if (cells.length === 2) links.push({ unit: u, a: cells[0], b: cells[1] });
  }
  return links;
}

function findTurbotKind(state, wanted, score) {
  const { geo } = state;
  const n = geo.size;
  const N = geo.cellCount;
  const peers = peerMatrix(geo);
  for (let d = 1; d <= n; d++) {
    const b = bit(d);
    const links = conjugatePairs(state, d);
    for (let i = 0; i < links.length; i++) {
      for (let j = i + 1; j < links.length; j++) {
        const L1 = links[i], L2 = links[j];
        if (kindOf(unitType(geo, L1.unit), unitType(geo, L2.unit)) !== wanted) continue;
        if (new Set([L1.a, L1.b, L2.a, L2.b]).size !== 4) continue;
        for (const [bridge1, end1] of [[L1.a, L1.b], [L1.b, L1.a]]) {
          for (const [bridge2, end2] of [[L2.a, L2.b], [L2.b, L2.a]]) {
            if (!peers[bridge1 * N + bridge2]) continue;
            const eliminations = [];
            for (let c = 0; c < N; c++) {
              if (c === end1 || c === end2 || c === bridge1 || c === bridge2) continue;
              if (state.values[c] !== 0 || !(state.cands[c] & b)) continue;
              if (peers[c * N + end1] && peers[c * N + end2]) eliminations.push({ cell: c, digit: d });
            }
            if (eliminations.length === 0) continue;
            return makeStep(wanted, score, {
              eliminations,
              pattern: {
                cells: [end1, bridge1, bridge2, end2],
                digits: [d],
                units: [L1.unit, L2.unit],
                chain: [
                  { cell: end1, digit: d, link: 'strong' },
                  { cell: bridge1, digit: d, link: 'weak' },
                  { cell: bridge2, digit: d, link: 'strong' },
                  { cell: end2, digit: d },
                ],
              },
            });
          }
        }
      }
    }
  }
  return null;
}

export const findSkyscraper = (s) => findTurbotKind(s, 'skyscraper', 40);
export const findTwoStringKite = (s) => findTurbotKind(s, 'twoStringKite', 41);
export const findTurbotFish = (s) => findTurbotKind(s, 'turbotFish', 42);

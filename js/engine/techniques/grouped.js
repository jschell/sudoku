// A group is the proposition "digit d occurs in one of these cells".
// A unit split into two groups supplies a strong link (at least one is true).
// Two groups are weakly linked only when every cell of one sees every cell of the other.
// S-W-S therefore proves at least one endpoint group true. This covers grouped
// skyscrapers/kites and empty rectangles without assuming puzzle uniqueness.
import { bit } from '../grid.js';
import { commonUnits, makeStep, peerMatrix } from './common.js';

const partitionCache = new WeakMap();
function partitionsFor(geo) {
  if (partitionCache.has(geo)) return partitionCache.get(geo);
  const partitions = new Map();
  for (const it of geo.INTERSECTIONS) {
    for (const [unit, other] of [[it.box, it.line], [it.line, it.box]]) {
      if (!partitions.has(unit)) partitions.set(unit, []);
      partitions.get(unit).push(other);
    }
  }
  partitionCache.set(geo, partitions);
  return partitions;
}

export function groupedLinks(s, digit) {
  const { geo } = s, links = [], seen = new Set(), partitions = partitionsFor(s.geo);
  for (let unit = 0; unit < geo.unitCount; unit++) {
    const cells = Array.from(geo.UNITS[unit]).filter((c) => !s.values[c] && (s.cands[c] & bit(digit)));
    if (cells.length < 2) continue;
    if (cells.length === 2) { links.push({ unit, a: [cells[0]], b: [cells[1]], grouped: false }); continue; }
    for (const other of partitions.get(unit) ?? []) {
      const included = new Set(geo.UNITS[other]);
      let a = cells.filter((c) => included.has(c)), b = cells.filter((c) => !included.has(c));
      if (!a.length || !b.length) continue;
      // Each multi-cell group must itself be a box/line intersection.
      if (b.length > 1 && !commonUnits(geo, b).some((u) => u !== unit)) continue;
      if (a[0] > b[0]) [a, b] = [b, a];
      const key = `${unit}:${a.join(',')}/${b.join(',')}`;
      if (seen.has(key)) continue;
      seen.add(key); links.push({ unit, a, b, grouped: true });
    }
  }
  return links;
}

export function findGroupedTurbot(s) {
  const { geo } = s, N = geo.cellCount, peers = peerMatrix(geo);
  const seesAll = (cell, group) => group.every((c) => peers[cell * N + c]);
  for (let digit = 1; digit <= geo.size; digit++) {
    const links = groupedLinks(s, digit);
    for (let i = 0; i < links.length; i++) for (let j = i + 1; j < links.length; j++) {
      const left = links[i], right = links[j];
      if (!left.grouped && !right.grouped) continue;
      for (const [a, b] of [[left.a, left.b], [left.b, left.a]]) {
        for (const [c, d] of [[right.a, right.b], [right.b, right.a]]) {
          const cells = [...a, ...b, ...c, ...d], used = new Set(cells);
          if (used.size !== cells.length || !b.every((x) => seesAll(x, c))) continue;
          const eliminations = [];
          for (let cell = 0; cell < N; cell++) {
            if (used.has(cell) || s.values[cell] || !(s.cands[cell] & bit(digit))) continue;
            if (seesAll(cell, a) && seesAll(cell, d)) eliminations.push({ cell, digit });
          }
          if (eliminations.length) return makeStep('groupedTurbot', 43, {
            eliminations, pattern: { cells, digits: [digit], units: [left.unit, right.unit], groups: [a, b, c, d] },
          });
        }
      }
    }
  }
  return null;
}

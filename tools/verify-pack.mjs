#!/usr/bin/env node
// Verify the bundled pack (README CI plan, phase 6): header and counts, engine version,
// sort order, no duplicates, each puzzle unique and re-grading to its recorded values.
//   node tools/verify-pack.mjs [puzzles/pack-v1.txt]
import { readFileSync } from 'node:fs';
import { parsePack, comparePackPuzzles } from '../js/engine/packfile.js';
import { grade } from '../js/engine/grader.js';
import { grade as legacyGrade } from '../js/legacy/engine-v2/grader.js';
import { countSolutions } from '../js/engine/uniqueness.js';
import { fromString } from '../js/engine/grid.js';
import { ENGINE_VERSION } from '../js/engine/version.js';

export function verifyPack(text, { allowLegacy = false } = {}) {
  const errors = [];
  const { header, puzzles } = parsePack(text);
  const useLegacy = allowLegacy && header.engine === 2 && header.packVersion === 1;
  if (header.engine !== ENGINE_VERSION && !useLegacy) {
    errors.push(`pack was built with engine ${header.engine}, current engine is ${ENGINE_VERSION}: rebuild it (npm run build-pack)`);
  }
  const seen = new Set();
  puzzles.forEach((p, i) => {
    if (seen.has(p.givens)) errors.push(`${p.id}: duplicate`);
    seen.add(p.givens);
    if (i > 0 && comparePackPuzzles(puzzles[i - 1], p) > 0) errors.push(`${p.id}: out of order`);
    const n = countSolutions(fromString(p.givens).values, 2);
    if (n !== 1) { errors.push(`${p.id}: ${n} solutions`); return; }
    const g = (useLegacy ? legacyGrade : grade)(p.givens);
    if (g.status !== 'solved') errors.push(`${p.id}: grades as ${g.status}`);
    else if (g.stars !== p.stars || g.maxScore !== p.maxScore || g.effort !== p.effort) {
      errors.push(`${p.id}: recorded ${p.stars}★ ${p.maxScore}/${p.effort}, grades ${g.stars}★ ${g.maxScore}/${g.effort}`);
    }
  });
  return { header, count: puzzles.length, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2] ?? new URL('../puzzles/pack-v2.txt', import.meta.url).pathname;
  const r = verifyPack(readFileSync(file, 'utf8'), { allowLegacy: process.argv.includes('--legacy') });
  for (const e of r.errors.slice(0, 50)) console.error(e);
  console.log(`${file}: ${r.count} puzzles, counts ${r.header.counts.join(',')}, engine ${r.header.engine}: ${r.errors.length ? `${r.errors.length} errors` : 'OK'}`);
  process.exit(r.errors.length ? 1 : 0);
}

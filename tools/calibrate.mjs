#!/usr/bin/env node
// Calibration against serate (engine spec §9.3). serate runs on a developer PC; see README.
//
//   node tools/calibrate.mjs corpus  [--per-level=1000] [--seed=calib-v1] [--external=FILE] --out=FILE
//   node tools/calibrate.mjs command --jar=SukakuExplainer.jar --input=FILE
//   node tools/calibrate.mjs compare --input=FILE --se=FILE [--json=FILE] [--md=FILE] [--title=TEXT]
import { readFileSync, writeFileSync } from 'node:fs';
import { RESTRICTED_TECHS, serateCommand, parseSerate, compare, generateCorpus, toMarkdown } from './calibrate-lib.mjs';
import { fromString } from '../js/engine/grid.js';

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name, dflt) => {
  const a = rest.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const need = (name) => opt(name) ?? fail(`--${name}= is required`);
function fail(msg) { console.error(`calibrate: ${msg}`); process.exit(2); }
const readPuzzles = (file) => readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim().split(/\s+/)[0]).filter((l) => l && !l.startsWith('#'));

if (cmd === 'corpus') {
  const perLevel = Number(opt('per-level', '1000'));
  const seed = opt('seed', 'calib-v1');
  const out = need('out');
  const lines = [];
  const t0 = Date.now();
  for (const { stars, givens } of generateCorpus(perLevel, seed)) {
    lines.push(givens);
    if (lines.length % 100 === 0) console.error(`${lines.length} puzzles (${stars}★), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  const ext = opt('external');
  if (ext) {
    const extra = readPuzzles(ext);
    for (const p of extra) fromString(p); // throws on a malformed line
    lines.push(...extra);
    console.error(`${extra.length} external puzzles added`);
  }
  writeFileSync(out, lines.join('\n') + '\n');
  console.error(`wrote ${lines.length} puzzles to ${out}`);
} else if (cmd === 'command') {
  const jar = opt('jar', 'SukakuExplainer.jar'), input = need('input');
  const base = input.replace(/\.txt$/, '');
  console.log('# Restricted technique set (our techniques only) — used for acceptance:');
  console.log(serateCommand(jar, input, `${base}.se-restricted.txt`, RESTRICTED_TECHS));
  console.log('# Default technique set — for reference:');
  console.log(serateCommand(jar, input, `${base}.se-default.txt`, null));
} else if (cmd === 'compare') {
  const puzzles = readPuzzles(need('input'));
  const report = compare(puzzles, parseSerate(readFileSync(need('se'), 'utf8')));
  const md = toMarkdown(report, opt('title', 'Calibration (M6)'));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(report, null, 2) + '\n');
  if (opt('md')) writeFileSync(opt('md'), md);
  console.log(md);
  process.exit(report.acceptance.pass ? 0 : 1);
} else {
  fail('usage: calibrate.mjs corpus|command|compare (see the comment at the top of the file)');
}

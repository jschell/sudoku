#!/usr/bin/env node
// M6: compare our grades with published SE ratings (engine spec §9.3). No Java.
//   node tools/calibrate.mjs [--file=calibration/reference-se-v1.txt] [--md=FILE] [--json=FILE]
// Exits 1 when a check fails.
import { readFileSync, writeFileSync } from 'node:fs';
import { grade as legacyGrade } from '../js/legacy/engine-v2/grader.js';
import { parseReference, compareReference, referenceMarkdown } from './calibrate-lib.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const file = opt('file', new URL('../calibration/reference-se-v1.txt', import.meta.url).pathname);
const traces = JSON.parse(readFileSync(new URL('../calibration/reference-traces-v2.json', import.meta.url), 'utf8')).records;
const report = compareReference(parseReference(readFileSync(file, 'utf8')), { traces, gradeFn: legacyGrade });
const md = referenceMarkdown(report, `SE reference check (${file.split('/').pop()})`);
if (opt('md')) writeFileSync(opt('md'), md);
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(report, null, 2) + '\n');
console.log(md);
process.exit(report.pass ? 0 : 1);

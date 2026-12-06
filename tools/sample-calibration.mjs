// Rebuild the v2 reference/holdout splits from a pinned public-domain bank checkout.
// node tools/sample-calibration.mjs /path/to/sudoku-exchange-puzzle-bank
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { parseReference } from './calibrate-lib.mjs';
const bank = process.argv[2];
const version = process.argv.includes('--v3') ? 'v3' : 'v2';
const commit = 'd8c8ebaee0c08c412cfba96af1923dfa61c83317';
if (!bank || execFileSync('git', ['-C', bank, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== commit) throw new Error(`use bank commit ${commit}`);
const base = new URL('../calibration/', import.meta.url);
const prior = version === 'v3' ? ['reference-se-v1', 'stratified-v2', 'holdout-v2'] : ['reference-se-v1'];
const legacy = new Set(prior.flatMap((f) => parseReference(readFileSync(new URL(`${f}.txt`, base), 'utf8')).map((p) => p.givens)));
const groups = new Map();
for (const file of ['easy.txt', 'medium.txt', 'hard.txt', 'diabolical.txt']) {
  for (const line of readFileSync(join(bank, file), 'utf8').trim().split('\n')) {
    const [, raw, rating] = line.trim().split(/\s+/);
    const givens = raw.replace(/0/g, '.');
    if (legacy.has(givens)) continue;
    if (!groups.has(rating)) groups.set(rating, new Map());
    groups.get(rating).set(givens, createHash('sha256').update(`sudoku-calibration-${version}:${givens}`).digest('hex'));
  }
}
const sets = [[], []];
for (const [rating, items] of [...groups].sort((a, b) => Number(a[0]) - Number(b[0]))) {
  const n = Number(rating) <= 7.4 ? 12 : 2;
  [...items].sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0).slice(0, n * 2)
    .forEach(([givens], i) => sets[i % 2].push(`${givens} ${rating}`));
}
for (const [i, name] of [`stratified-${version}`, `holdout-${version}`].entries()) {
  const header = `# Public-domain Sudoku Exchange Puzzle Bank, commit ${commit}\n# Disjoint from all prior reference sets and the other split. SHA256(sudoku-calibration-${version}:<givens>) order, alternating splits per exact SE score.\n# Up to 12 per score <=7.4; up to 2 per score >7.4. Rare scores use all available records, split alternately.\n`;
  writeFileSync(new URL(`${name}.txt`, base), header + sets[i].join('\n') + '\n');
  console.log(`${name}: ${sets[i].length} puzzles`);
}

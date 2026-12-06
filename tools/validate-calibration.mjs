// Expanded, independent calibration checks. Uses checked-in public-domain ratings and SE traces;
// Java is needed only to refresh the evidence with tools/audit-se.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parseReference, compareReference, referenceMarkdown } from './calibrate-lib.mjs';
import { parsePack } from '../js/engine/packfile.js';
import { starsFor } from '../js/engine/grader.js';
import { grade as legacyGrade } from '../js/legacy/engine-v2/grader.js';
import { SE_RELEASE, SE_JAR_SHA256, SE_PROFILE_MASK_V2 as SE_PROFILE_MASK } from './se-audit-lib.mjs';
const dir = new URL('../calibration/', import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const evidence = load('reference-traces-v2.json'), audit = load('pack-se-v1.json'), profile = load('pack-profile-se-v1.json');
assert.equal(profile.release, SE_RELEASE);
assert.equal(profile.jarSha256, SE_JAR_SHA256);
assert.deepEqual(profile.options, { threads: 1, revisedRating: 0, batch: 0, techniques: SE_PROFILE_MASK });
for (const item of [evidence, audit]) {
  assert.equal(item.release, SE_RELEASE);
  assert.equal(item.jarSha256, SE_JAR_SHA256);
  assert.deepEqual(item.options, { threads: 1, revisedRating: 0, batch: 0, techniques: 'default' });
}
const names = ['reference-se-v1', 'stratified-v2', 'holdout-v2'];
const datasets = names.map((name) => parseReference(readFileSync(new URL(`${name}.txt`, dir), 'utf8')));
const seen = new Set();
for (const list of datasets) for (const p of list) { assert.ok(!seen.has(p.givens), 'reference/holdout overlap'); seen.add(p.givens); }
assert.equal(Object.keys(evidence.records).length, seen.size, 'trace coverage differs from reference sets');
// Scores missing in the first sample must remain represented, including upper Expert.
const requiredScores = [12, 15, 17, 20, 23, 25, 26, 28, 30, 32, 34, 36, 38, 40, 41, 42, 43, 44, 50, 52, 54, 66, 67, 68, 69, 70, 71, 72, 73, 74];
for (const list of datasets.slice(1)) for (const score of requiredScores) assert.ok(list.some((p) => p.se === score), `missing SE ${score / 10}`);
let pass = true; const sections = [];
for (const [i, entries] of datasets.entries()) {
  const report = compareReference(entries, { traces: evidence.records, gradeFn: legacyGrade });
  pass &&= report.pass;
  sections.push(referenceMarkdown(report, names[i]));
}
const packBytes = readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url));
assert.equal(createHash('sha256').update(packBytes).digest('hex'), audit.packSha256, 'refresh the independent audit when pack content changes');
assert.equal(profile.packSha256, audit.packSha256);
const pack = parsePack(packBytes.toString());
assert.equal(Object.keys(profile.records).length, pack.puzzles.length);
assert.equal(Object.keys(audit.ratings).length, pack.puzzles.length);
const levels = {}, scoped = {}, gaps = [], under = [];
for (const p of pack.puzzles) {
  const independent = profile.records[p.givens];
  assert.ok(independent && Number.isInteger(independent.se) && independent.se > 0 && independent.se < 200);
  const scope = scoped[p.stars] ??= { total: 0, n: 0, sameStars: 0, sameScore: 0 };
  scope.total++;
  if (independent.outsideProfile.length === 0) {
    scope.n++;
    if (starsFor(independent.se) === p.stars) scope.sameStars++;
    if (independent.se === p.maxScore) scope.sameScore++;
  }
  const se = audit.ratings[p.givens];
  assert.ok(Number.isInteger(se) && se > 0 && se < 200, 'missing/invalid independent rating');
  const row = levels[p.stars] ??= { n: 0, sameStars: 0, sameScore: 0, scores: {} };
  row.n++; row.scores[p.maxScore] = (row.scores[p.maxScore] ?? 0) + 1;
  if (starsFor(se) === p.stars) row.sameStars++;
  if (se === p.maxScore) row.sameScore++;
  if (starsFor(se) > p.stars) under.push(p.id);
  if (p.stars - starsFor(se) > 1) gaps.push([p.id, p.maxScore, se]);
}
assert.deepEqual(under, [], 'independent SE assigns higher stars than the app');
const pct = (a, b) => `${(100 * a / b).toFixed(1)}%`;
sections.push('## Independent audit of the shipped pack\n\nSE v1.18.1, default techniques. These are unfiltered results, not same-profile grades. The app deliberately omits direct variants and some advanced techniques.\n\n| App stars | Puzzles | Same stars as SE | Same numeric score |\n|---|---:|---:|---:|\n' + Object.entries(levels).map(([s, r]) => `| ${s} | ${r.n} | ${pct(r.sameStars, r.n)} | ${pct(r.sameScore, r.n)} |`).join('\n') + `\n\n${gaps.length} puzzles have app ratings more than one star above default SE. None are below SE. These gaps remain visible; they are not evidence of a proven scoring defect without comparing paths.\n\n| App stars | Maximum-score distribution |\n|---|---|\n` + Object.entries(levels).map(([s, r]) => `| ${s} | ${Object.entries(r.scores).map(([score, n]) => `${Number(score) / 10}: ${n}`).join(', ')} |`).join('\n') + '\n');
for (const [stars, r] of Object.entries(scoped)) {
  assert.ok(r.n >= 50 && r.n >= r.total / 2, `insufficient restricted-profile evidence at ${stars} stars`);
  assert.ok(r.sameStars / r.n >= 0.9, `restricted-profile star agreement below 90% at ${stars} stars`);
}
sections.push('## Independent restricted-profile pack check\n\nSE direct variants, uniqueness, advanced wings and forcing nets are disabled using the pinned 46-switch mask. SE still permits grouped turbot variants under a shared switch; traces using them are explicitly screened. Chain search implementations can differ. Each level must have at least 50 screened puzzles, cover at least half its pack, and achieve at least 90% star agreement.\n\n| App stars | Pack puzzles | Trace-screened | Same stars | Same score |\n|---|---:|---:|---:|---:|\n' + Object.entries(scoped).map(([s, r]) => `| ${s} | ${r.total} | ${r.n} | ${pct(r.sameStars, r.n)} | ${pct(r.sameScore, r.n)} |`).join('\n') + '\n');
const reportText = '# Difficulty validation\n\nRaw external agreement and technique-profile checks are distinct. No star boundaries or engine scores were tuned to these new samples. Holdout here means disjoint from the original calibration and the stratified development sample; it becomes a regression set after this release. No human solving-time validation has been performed.\n\n' + sections.join('\n');
console.log(reportText);
if (process.argv.includes('--write-report')) writeFileSync(new URL('difficulty-validation.md', dir), reportText);
if (!pass) process.exitCode = 1;

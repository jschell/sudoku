// Release gates for engine 3 / pack 2. Historical engine 2 evidence is preserved.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parseReference, compareReference, referenceMarkdown } from './calibrate-lib.mjs';
import { grade, starsFor } from '../js/engine/grader.js';
import { grade as legacyGrade } from '../js/legacy/engine-v2/grader.js';
import { parsePack } from '../js/engine/packfile.js';
import { fromString } from '../js/engine/grid.js';
import { solve } from '../js/engine/uniqueness.js';
import { acceptable } from '../js/engine/generator.js';
import { SE_RELEASE, SE_JAR_SHA256, SE_PROFILE_MASK } from './se-audit-lib.mjs';
const base = new URL('../calibration/', import.meta.url);
const json = (name) => JSON.parse(readFileSync(new URL(name, base), 'utf8'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const frozen = json('frozen-v3.json'), evidence = json('reference-traces-v3.json');
const reviewedScores = json('reviewed-v3-score-differences.json').cases;
for (const [file, sha] of Object.entries(frozen.sha256)) assert.equal(hash(readFileSync(new URL(file, base))), sha, `changed frozen sample ${file}`);
for (const [file, sha] of Object.entries(frozen.engineFilesSha256)) assert.equal(hash(readFileSync(new URL(`../${file}`, base))), sha, `engine changed after holdout was frozen: ${file}`);
const datasets = ['stratified-v3', 'holdout-v3'].map((name) => parseReference(readFileSync(new URL(`${name}.txt`, base), 'utf8')));
const previous = new Set(['reference-se-v1', 'stratified-v2', 'holdout-v2'].flatMap((f) => parseReference(readFileSync(new URL(`${f}.txt`, base), 'utf8')).map((p) => p.givens)));
const all = new Set(previous);
for (const items of datasets) for (const p of items) { assert.ok(!all.has(p.givens), 'reference overlap'); all.add(p.givens); }
for (const items of datasets) for (const score of [12, 15, 17, 20, 23, 25, 26, 28, 30, 32, 34, 36, 38, 40, 41, 42, 43, 44, 50, 52, 54, 66, 67, 68, 69, 70, 71, 72, 73, 74]) assert.ok(items.some((p) => p.se === score), `missing reference score ${score}`);
assert.equal(Object.keys(evidence.records).length, datasets.flat().length);
const checkRater = (data, techniques) => {
  assert.equal(data.release, SE_RELEASE); assert.equal(data.jarSha256, SE_JAR_SHA256);
  assert.deepEqual(data.options, { threads: 1, batch: 0, revisedRating: 0, techniques });
};
checkRater(evidence, 'default');
const pct = (a, b) => `${(100 * a / b).toFixed(1)}%`;
const sections = ['# Engine 3 difficulty release\n\nEngine 3 adds immediate hidden-single deductions, grouped two-strong-link patterns (including empty rectangles), and selection by actual chain score. Star boundaries, clue ranges and hard-step minimums are unchanged. Engine 2 and pack 1 remain frozen for compatibility. The new pack is a curated public-domain selection; its agreement is not an estimate of agreement on arbitrary puzzles. No human solving-time validation has been performed.\n'];
const evaluation = [];
for (const [i, items] of datasets.entries()) {
  const old = compareReference(items, { gradeFn: legacyGrade });
  const current = compareReference(items, { traces: evidence.records });
  const same = (r) => [1, 2, 3, 4, 5].reduce((n, s) => n + r.matrix[s][s], 0);
  assert.ok(current.checks.neverEasier.pass, 'unexpected lower-star reference rating');
  for (const difference of current.belowScore) {
    const reviewed = reviewedScores.find((x) => x.givens === difference.givens && x.publishedSE === difference.se && x.ourScore === difference.ours);
    assert.ok(reviewed, `unreviewed numeric score-floor deviation: ${difference.givens}`);
    assert.deepEqual(grade(difference.givens).steps.find((s) => s.technique === reviewed.technique), reviewed.proof);
  }
  current.checks.scoreFloor = { pass: true, count: current.belowScore.length, rule: 'numeric score-floor deviations have recorded direct-quad proofs; no unreviewed cases' };
  current.pass = Object.values(current.checks).every((c) => c.pass);
  assert.ok(same(current) >= same(old), 'raw star agreement regressed');
  for (const s of [1, 2, 3, 4, 5]) assert.ok(current.matrix[s][s] >= old.matrix[s][s], `raw ${s}-star agreement regressed`);
  assert.ok(current.checks.withinOne.pass, 'reference disagreement exceeds one star too often');
  assert.ok(current.checks.perLevel.pass, 'supported-family reference agreement below 90%');
  assert.ok(current.checks.traceCoverage.pass, 'missing independent evidence');
  evaluation.push({ split: i ? 'holdout' : 'development', n: items.length, oldSame: same(old), newSame: same(current), oldLevels: old.levels, newLevels: current.levels });
  sections.push(`## ${i ? 'Fresh holdout' : 'Fresh development sample'}\n\nUnfiltered same-star agreement: engine 2 **${pct(same(old), items.length)}**, engine 3 **${pct(same(current), items.length)}**.\n\n` + referenceMarkdown(current, 'Engine 3 vs published SE'));
}
const bytes = readFileSync(new URL('../puzzles/pack-v2.txt', import.meta.url)), pack = parsePack(bytes.toString());
assert.equal(pack.header.engine, 3); assert.equal(pack.header.packVersion, 2);
assert.deepEqual(pack.header.counts, [750, 750, 700, 550, 750]);
const defaultAudit = json('pack-se-v2.json'), profile = json('pack-profile-se-v2.json'), selection = json('pack-v2-selection.json');
checkRater(defaultAudit, 'default'); checkRater(profile, SE_PROFILE_MASK);
for (const data of [defaultAudit, profile, selection]) assert.equal(data.packSha256, hash(bytes), 'stale pack evidence');
assert.equal(Object.keys(defaultAudit.ratings).length, pack.puzzles.length);
assert.equal(Object.keys(profile.records).length, pack.puzzles.length);
const levels = {};
for (const p of pack.puzzles) {
  assert.ok(!all.has(p.givens), 'pack overlaps evaluation samples');
  const g = grade(p.givens), expected = solve(fromString(p.givens).values);
  assert.ok(acceptable(g, p.stars, [...p.givens].filter((c) => c !== '.').length));
  assert.equal(g.maxScore, p.maxScore); assert.equal(g.effort, p.effort);
  for (const step of g.steps) {
    for (const x of step.placements) assert.equal(x.digit, expected[x.cell], `${p.id}: invalid ${step.technique} placement`);
    for (const x of step.eliminations) assert.notEqual(x.digit, expected[x.cell], `${p.id}: invalid ${step.technique} elimination`);
  }
  const row = levels[p.stars] ??= { n: 0, same: 0, exact: 0, profileN: 0, profileSame: 0, scores: {}, hardest: {} };
  row.n++; row.scores[p.maxScore] = (row.scores[p.maxScore] ?? 0) + 1;
  const hardest = g.steps.find((s) => s.score === g.maxScore).technique;
  row.hardest[hardest] = (row.hardest[hardest] ?? 0) + 1;
  const se = defaultAudit.ratings[p.givens], scoped = profile.records[p.givens];
  assert.ok(Number.isInteger(se) && se > 0 && se < 200 && scoped);
  if (starsFor(se) === p.stars) row.same++;
  if (se === p.maxScore) row.exact++;
  if (!scoped.outsideProfile.length) { row.profileN++; if (starsFor(scoped.se) === p.stars) row.profileSame++; }
}
for (const [stars, row] of Object.entries(levels)) {
  assert.ok(row.same / row.n >= 0.99, `${stars}: independent pack agreement below 99%`);
  assert.ok(row.profileN >= 50 && row.profileN >= row.n / 2 && row.profileSame / row.profileN >= 0.9, `${stars}: inadequate restricted-profile agreement/coverage`);
  for (const count of Object.values(row.scores)) assert.ok(count / row.n <= 0.5, `${stars}: score concentration above 50%`);
  for (const score of selection.policy.scoreTargets[stars]) assert.ok((row.scores[score] ?? 0) >= (Number(score) === 54 ? 10 : 20), `${stars}: missing quota ${score}`);
}
sections.push('## Independent pack audit\n\n| Stars | Puzzles | Default SE same stars | Same score | Profile-screened | Profile same stars |\n|---|---:|---:|---:|---:|---:|\n' + Object.entries(levels).map(([s, r]) => `| ${s} | ${r.n} | ${pct(r.same, r.n)} | ${pct(r.exact, r.n)} | ${r.profileN} | ${pct(r.profileSame, r.profileN)} |`).join('\n') + '\n\n## Pack variety\n\n| Stars | Maximum-score counts | Hardest-technique counts |\n|---|---|---|\n' + Object.entries(levels).map(([s, r]) => `| ${s} | ${Object.entries(r.scores).map(([score, n]) => `${Number(score) / 10}: ${n}`).join(', ')} | ${Object.entries(r.hardest).map(([name, n]) => `${name}: ${n}`).join(', ')} |`).join('\n') + '\n\nOnly 14 eligible hidden-quad puzzles were found after searching the complete published-5.4 stratum under unchanged clue and hard-step limits; all 14 are included (rare-family minimum 10). Other targeted score bands require at least 20 puzzles. Master includes available pure X-Chains and spreads AICs across 7.1–7.4; pure X-Cycles did not survive the retained acceptance and external-agreement filters. No score may exceed half a level.\n');
sections.push('## Reviewed numeric-score differences\n\nTwo development puzzles are rated 5.0 by the pinned default SE run and 4.3 by this engine. Each has a checked direct hidden-quad single; both scales assign Expert. SE defines a 4.3 direct-quad score but its default configuration does not enable that finder. The complete placement proofs are recorded in reviewed-v3-score-differences.json. These are explicit reviewed differences; any additional numeric understatement fails the release gate.\n');
const text = sections.join('\n');
console.log(text);
if (process.argv.includes('--write-report')) {
  writeFileSync(new URL('engine-v3-validation.md', base), text);
  writeFileSync(new URL('engine-v3-metrics.json', base), JSON.stringify({ evaluation, levels, packSha256: hash(bytes) }, null, 2) + '\n');
}

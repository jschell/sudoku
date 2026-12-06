// Independent development-only rater. No Java or SE code is shipped to browsers.
// node tools/audit-se.mjs --jar=/path/SukakuExplainer.jar [--from-trace=/path/trace.txt]
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseReference } from './calibrate-lib.mjs';
import { parsePack } from '../js/engine/packfile.js';
import { SE_RELEASE, SE_JAR_SHA256, SE_PROFILE_MASK_V2 as SE_PROFILE_MASK, parseSETracesV2 as parseSETraces } from './se-audit-lib.mjs';
const opt = (name) => process.argv.find((x) => x.startsWith(`--${name}=`))?.slice(name.length + 3);
const evidenceJSON = (item) => {
  const key = item.records ? 'records' : 'ratings';
  const { [key]: rows, ...meta } = item;
  return JSON.stringify(meta, null, 2).slice(0, -2) + ',\n  ' + JSON.stringify(key) + ': {\n'
    + Object.entries(rows).map(([id, value]) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(value)).join(',\n') + '\n  }\n}';
};
const hash = (s) => createHash('sha256').update(s).digest('hex');
const jar = opt('jar');
if (!jar || hash(readFileSync(jar)) !== SE_JAR_SHA256) throw new Error('use the pinned SE v1.18.1 jar (see calibration/README.md)');
const base = new URL('../calibration/', import.meta.url);
const datasets = ['reference-se-v1', 'stratified-v2', 'holdout-v2'];
const refs = datasets.flatMap((name) => parseReference(readFileSync(new URL(`${name}.txt`, base), 'utf8')));
const packBytes = readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url));
const pack = parsePack(packBytes.toString());
const work = mkdtempSync(join(tmpdir(), 'sudoku-se-'));
try {
  const input = join(work, 'input.txt'), output = join(work, 'output.txt');
  const run = (givens, trace, mask = null) => {
    writeFileSync(input, givens.join('\n') + '\n');
    execFileSync('java', ['-Xmx512m', '-Djava.awt.headless=true', '-cp', jar, 'diuf.sudoku.test.serate',
      '--threads=1', ...(mask ? [`--techs=${mask}`] : []), ...(trace ? ['--after=STEP|%r|%s'] : []), '--format=FINAL|%g|%r|%R', `--input=${input}`, `--output=${output}`], { stdio: 'inherit' });
    return parseSETraces(readFileSync(output, 'utf8'));
  };
  const traces = opt('from-trace') ? parseSETraces(readFileSync(opt('from-trace'), 'utf8')) : run(refs.map((p) => p.givens), true);
  if (Object.keys(traces).length !== refs.length || refs.some((p) => !traces[p.givens])) throw new Error('incomplete reference trace coverage');
  writeFileSync(new URL('reference-traces-v2.json', base), evidenceJSON({
    release: SE_RELEASE, jarSha256: SE_JAR_SHA256, options: { threads: 1, revisedRating: 0, batch: 0, techniques: 'default' },
    note: 'outsideProfile records techniques observed on this SE path; it does not prove they are necessary. Chain families may differ in search scope.', records: traces,
  }) + '\n');
  const ratings = opt('from-pack-trace') ? parseSETraces(readFileSync(opt('from-pack-trace'), 'utf8')) : run(pack.puzzles.map((p) => p.givens), false);
  if (Object.keys(ratings).length !== pack.puzzles.length) throw new Error('incomplete independent pack audit');
  writeFileSync(new URL('pack-se-v1.json', base), evidenceJSON({ release: SE_RELEASE, jarSha256: SE_JAR_SHA256,
    packSha256: hash(packBytes), options: { threads: 1, revisedRating: 0, batch: 0, techniques: 'default' },
    ratings: Object.fromEntries(Object.entries(ratings).map(([givens, r]) => [givens, r.se])),
  }) + '\n');
  const profile = opt('from-profile-trace') ? parseSETraces(readFileSync(opt('from-profile-trace'), 'utf8')) : run(pack.puzzles.map((p) => p.givens), true, SE_PROFILE_MASK);
  if (Object.keys(profile).length !== pack.puzzles.length || pack.puzzles.some((p) => !profile[p.givens])) throw new Error('incomplete restricted-profile audit');
  writeFileSync(new URL('pack-profile-se-v1.json', base), evidenceJSON({ release: SE_RELEASE, jarSha256: SE_JAR_SHA256, packSha256: hash(packBytes),
    options: { threads: 1, revisedRating: 0, batch: 0, techniques: SE_PROFILE_MASK },
    note: 'Restricted SE switches approximate our profile. Grouped turbot and chain search differences remain; observed outside-profile steps are screened explicitly.', records: profile }) + '\n');
  console.log(`Audited ${refs.length} reference traces and ${pack.puzzles.length} pack puzzles with SE ${SE_RELEASE}.`);
} finally { rmSync(work, { recursive: true, force: true }); }

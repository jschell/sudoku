// Independent audit for engine 3 / pack 2, preserving all previous evidence.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseReference } from './calibrate-lib.mjs';
import { parsePack } from '../js/engine/packfile.js';
import { parseSETraces, SE_JAR_SHA256, SE_RELEASE, SE_PROFILE_MASK } from './se-audit-lib.mjs';
const opt = (key) => process.argv.find((a) => a.startsWith(`--${key}=`))?.slice(key.length + 3);
const hash = (s) => createHash('sha256').update(s).digest('hex');
const jar = opt('jar');
if (!jar || hash(readFileSync(jar)) !== SE_JAR_SHA256) throw new Error('use pinned SE v1.18.1 jar');
const dir = new URL('../calibration/', import.meta.url);
const reference = ['stratified-v3', 'holdout-v3'].flatMap((f) => parseReference(readFileSync(new URL(`${f}.txt`, dir), 'utf8')));
const bytes = readFileSync(new URL('../puzzles/pack-v2.txt', import.meta.url)), pack = parsePack(bytes.toString());
const work = mkdtempSync(join(tmpdir(), 'sudoku-se-v3-'));
const json = (item) => {
  const key = item.records ? 'records' : 'ratings', { [key]: rows, ...meta } = item;
  return JSON.stringify(meta, null, 2).slice(0, -2) + ',\n  ' + JSON.stringify(key) + ': {\n' +
    Object.entries(rows).map(([k, v]) => '    ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n  }\n}\n';
};
try {
  const run = (items, trace, mask) => {
    const input = join(work, 'in.txt'), output = join(work, 'out.txt');
    writeFileSync(input, items.map((p) => p.givens).join('\n') + '\n');
    execFileSync('java', ['-Xmx512m', '-Djava.awt.headless=true', '-cp', jar, 'diuf.sudoku.test.serate', '--threads=1',
      ...(mask ? [`--techs=${mask}`] : []), ...(trace ? ['--after=STEP|%r|%s'] : []), '--format=FINAL|%g|%r|%R', `--input=${input}`, `--output=${output}`], { stdio: 'inherit' });
    return parseSETraces(readFileSync(output, 'utf8'));
  };
  for (const [name, items, trace, mask, arg] of [
    ['reference-traces-v3', reference, true, null, 'reference'],
    ['pack-se-v2', pack.puzzles, false, null, 'default'],
    ['pack-profile-se-v2', pack.puzzles, true, SE_PROFILE_MASK, 'profile'],
  ]) {
    const records = opt(arg) ? parseSETraces(readFileSync(opt(arg), 'utf8')) : run(items, trace, mask);
    if (Object.keys(records).length !== items.length || items.some((p) => !records[p.givens])) throw new Error(`incomplete ${name}`);
    const metadata = { release: SE_RELEASE, jarSha256: SE_JAR_SHA256,
      options: { threads: 1, batch: 0, revisedRating: 0, techniques: mask ?? 'default' },
      ...(name.startsWith('pack') ? { packSha256: hash(bytes) } : {}),
      ...(trace ? { records } : { ratings: Object.fromEntries(Object.entries(records).map(([g, r]) => [g, r.se])) }),
    };
    writeFileSync(new URL(`${name}.json`, dir), json(metadata));
    console.log(`${name}: ${items.length} independently rated puzzles`);
  }
} finally { rmSync(work, { recursive: true, force: true }); }

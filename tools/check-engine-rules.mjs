// Guardrails from the engine spec, run in CI before the tests:
//  - no Math.random in the engine (seeded PRNG only, spec §3)
//  - no hard-coded 9×9 geometry outside shapes.js (spec §2.0)
//  - engine modules import only other engine modules (no dependencies, spec §1)
// A line ending in the comment `engine-rules: allow-number` is exempt from the number
// rules; use it only for constants that are not grid geometry.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const engineDir = join(root, 'js', 'engine');
const engineDirs = [engineDir, join(root, 'js', 'engine-v4')];

const RULES = [
  { re: /Math\.random\s*\(/, msg: 'Math.random is not allowed in the engine; use prng.js' },
  { re: /\b(81|27|80)\b/, msg: 'hard-coded 9×9 size; use geo.cellCount / geo.unitCount', skip: ['shapes.js'] },
  { re: /[%/*]\s*[39]\b/, msg: 'hard-coded 3 or 9 in arithmetic; use geo.size / shape.boxRows / boxCols', skip: ['shapes.js'] },
  { re: /\bimport\b[^'"]*['"](?!\.\.?\/)[^'"]+['"]/, msg: 'engine modules may only import relative engine modules' },
];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
  });
}

/** Remove comments and string contents so they never trigger a rule. */
function stripNoise(line) {
  return line
    .replace(/\/\/.*$/, '')
    .replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, (m) =>
      m.startsWith("'") || m.startsWith('"') ? m : '``');
}

const problems = [];
// Board-touching UI modules follow the geometry rules too (README "Grid shape").
const uiDir = join(root, 'js');
const UI_FILES = ['game.js', 'board.js', 'store.js', 'puzzles.js', 'main.js'].map((f) => join(uiDir, f));
const NUMBER_RULES = new Set(RULES.filter((r) => r.msg.startsWith('hard-coded')));

for (const file of [...engineDirs.flatMap(files), ...UI_FILES]) {
  const rel = relative(root, file);
  const base = file.split('/').pop();
  const isUi = !engineDirs.some(dir => file.startsWith(dir));
  let inBlock = false;
  readFileSync(file, 'utf8').split('\n').forEach((raw, i) => {
    let line = raw;
    if (inBlock) {
      const end = line.indexOf('*/');
      if (end === -1) return;
      line = line.slice(end + 2);
      inBlock = false;
    }
    line = line.replace(/\/\*.*?\*\//g, '');
    const start = line.indexOf('/*');
    if (start !== -1) { line = line.slice(0, start); inBlock = true; }
    line = stripNoise(line);
    const allowNumber = /engine-rules: allow-number\s*$/.test(raw);
    for (const rule of RULES) {
      if (rule.skip?.includes(base)) continue;
      if (isUi && !NUMBER_RULES.has(rule)) continue;
      if (allowNumber && !rule.msg.startsWith('engine modules') && !rule.msg.startsWith('Math.random')) continue;
      // Number rules ignore string literals; the import rule needs them.
      const subject = rule.msg.startsWith('engine modules') ? line : line.replace(/'[^']*'|"[^"]*"/g, "''");
      if (rule.re.test(subject)) problems.push(`${rel}:${i + 1}: ${rule.msg}\n    ${raw.trim()}`);
    }
  });
}

if (problems.length) {
  console.error(`Engine rule check failed (${problems.length}):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('Engine rule check passed.');

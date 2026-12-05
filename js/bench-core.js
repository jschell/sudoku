// Benchmarks M1–M4 and M7 (engine spec §10), shared by tools/bench.mjs and bench.html.
import { GEO_9x9 } from './engine/shapes.js';
import { rngFromString } from './engine/prng.js';
import { fillGrid } from './engine/fill.js';
import { countSolutions } from './engine/uniqueness.js';
import { grade } from './engine/grader.js';
import { valuesToString } from './engine/grid.js';
import { removalGroups, generateWithStats } from './engine/generator.js';
import { randomTransform, applyTransform } from './engine/transforms.js';
import { ENGINE_VERSION } from './engine/version.js';

export const PROFILES = Object.freeze({
  quick: { corpus: 60, genRuns: 5, invariance: 50, budgetMs: 20000 },
  full: { corpus: 300, genRuns: 30, invariance: 200, budgetMs: 20000 },
});

const now = () => (globalThis.performance ? performance.now() : Date.now());
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const i = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, i)];
}

function summary(times) {
  const s = [...times].sort((a, b) => a - b);
  const r = (x) => (x == null ? null : Math.round(x * 100) / 100);
  return { n: s.length, p50: r(percentile(s, 50)), p95: r(percentile(s, 95)), max: r(s[s.length - 1] ?? null) };
}

/** A random minimal puzzle (no symmetry), as values. Each countSolutions call is timed. */
function minimalPuzzle(rng, timings) {
  const geo = GEO_9x9;
  const solution = fillGrid(rng, geo);
  const values = solution.slice();
  for (const [c] of removalGroups(rng, 'none', geo)) {
    values[c] = 0;
    const t0 = now();
    const n = countSolutions(values, 2, geo);
    timings.push(now() - t0);
    if (n !== 1) values[c] = solution[c];
  }
  return values;
}

/**
 * Run the benchmark. options: { profile: 'quick' | 'full', seed, onProgress(text), env }.
 * Returns a JSON-serialisable report.
 */
export async function runBench({ profile = 'quick', seed = 'bench', onProgress = () => {}, env = {} } = {}) {
  const cfg = PROFILES[profile];
  if (!cfg) throw new RangeError(`unknown profile '${profile}'`);
  const started = now();
  const report = { engineVersion: ENGINE_VERSION, profile, seed, date: new Date().toISOString(), env, config: cfg };

  // M1 + M2: corpus of random minimal puzzles.
  const rng = rngFromString(`${seed}:corpus`);
  const csTimes = [];
  const gradeTimes = { 1: [], 2: [], 3: [], 4: [], 5: [], stuck: [] };
  const corpus = [];
  for (let i = 0; i < cfg.corpus; i++) {
    const values = minimalPuzzle(rng, csTimes);
    const t0 = now();
    const g = grade(values);
    const ms = now() - t0;
    gradeTimes[g.status === 'solved' ? g.stars : 'stuck'].push(ms);
    if (g.status === 'solved') corpus.push({ givens: valuesToString(values), stars: g.stars, maxScore: g.maxScore, effort: g.effort });
    if (i % 10 === 9) { onProgress(`M1/M2 corpus ${i + 1}/${cfg.corpus}`); await tick(); }
  }
  report.M1 = { countSolutionsMs: summary(csTimes) };
  report.M2 = { gradeMs: Object.fromEntries(Object.entries(gradeTimes).map(([k, v]) => [k, summary(v)])) };

  // M3 + M4: generation per star level and symmetry.
  report.M3 = {};
  for (const symmetry of ['rot180', 'none']) {
    report.M3[symmetry] = {};
    for (let stars = 1; stars <= 5; stars++) {
      const times = [];
      let ok = 0, attempts = 0;
      for (let k = 0; k < cfg.genRuns; k++) {
        const r = generateWithStats(stars, `${seed}:gen:${symmetry}:${stars}:${k}`, { symmetry, budgetMs: cfg.budgetMs });
        attempts += r.attempts;
        if (r.puzzle) { ok++; times.push(r.elapsedMs); }
        onProgress(`M3 ${symmetry} ${stars}★ ${k + 1}/${cfg.genRuns}`);
        await tick();
      }
      report.M3[symmetry][stars] = {
        runs: cfg.genRuns, succeeded: ok, attempts,
        successPerAttempt: attempts ? Math.round((ok / attempts) * 1000) / 1000 : null,
        timeToSuccessMs: summary(times),
      };
    }
  }
  report.M4 = {
    budgetMs: 8000,
    rot180p95Ms: report.M3.rot180[4].timeToSuccessMs.p95,
    nonep95Ms: report.M3.none[4].timeToSuccessMs.p95,
    allSucceeded: report.M3.rot180[4].succeeded === cfg.genRuns,
  };

  // M7: transform invariance. stars and maxScore must match; effort depends on the
  // step path (which single is found first), so only its deviation is reported.
  const trng = rngFromString(`${seed}:transforms`);
  let sameStars = 0, sameScore = 0, checked = 0;
  const effortDev = [];
  const failures = [];
  for (let i = 0; checked < cfg.invariance && corpus.length; i++) {
    const p = corpus[i % corpus.length];
    const t = randomTransform(trng);
    const g = grade(applyTransform(t, p.givens));
    checked++;
    const s = g.stars === p.stars, m = g.maxScore === p.maxScore;
    effortDev.push((Math.abs(g.effort - p.effort) / p.effort) * 100);
    sameStars += s; sameScore += m;
    if (!(s && m) && failures.length < 5) failures.push({ givens: p.givens, transform: t, before: p, after: { stars: g.stars, maxScore: g.maxScore, effort: g.effort } });
    if (checked % 20 === 0) { onProgress(`M7 ${checked}/${cfg.invariance}`); await tick(); }
  }
  const pct = (x) => (checked ? Math.round((x / checked) * 1000) / 10 : null);
  report.M7 = { checked, starsSamePct: pct(sameStars), maxScoreSamePct: pct(sameScore), effortDeviationPct: summary(effortDev), failures };
  report.totalMs = Math.round(now() - started);
  onProgress('done');
  return report;
}

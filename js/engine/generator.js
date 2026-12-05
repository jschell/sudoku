// Generator (engine spec §7): fill a grid, dig to a minimal unique puzzle, grade,
// then restore clues in reverse removal order until the target star level fits.
import { SHAPE_9x9, makeGeometry } from './shapes.js';
import { cyrb128, rngFromString } from './prng.js';
import { fillGrid } from './fill.js';
import { countSolutions } from './uniqueness.js';
import { grade } from './grader.js';
import { valuesToString } from './grid.js';
import { ENGINE_VERSION } from './version.js';

/** Givens allowed per star level, 9×9 (spec §7.4, measure). */
export const CLUE_RANGES = Object.freeze({ 1: [30, 45], 2: [26, 40], 3: [24, 36], 4: [22, 32], 5: [22, 32] });
/** Steps at the puzzle's own star level (spec §7.4, measure). */
export const MIN_HARD_STEPS = Object.freeze({ 1: 1, 2: 1, 3: 1, 4: 2, 5: 2 });
/** How often the dig loop checks the clock and the stop flag. */
const CHECK_EVERY = 64;

const hex8 = (w) => w.toString(16).padStart(8, '0');

/** Stable id for a givens string: 'g-' + 16 hex characters of cyrb128(givens). */
export function puzzleId(givens, prefix = 'g-') {
  const [a, b] = cyrb128(givens);
  return prefix + hex8(a) + hex8(b);
}

/** Removal groups in shuffled order (spec §7.3). */
export function removalGroups(rng, symmetry, geo) {
  const N = geo.cellCount;
  const groups = [];
  if (symmetry === 'none') {
    for (let i = 0; i < N; i++) groups.push([i]);
  } else if (symmetry === 'rot180') {
    for (let i = 0; i < N - 1 - i; i++) groups.push([i, N - 1 - i]);
    if (N % 2 === 1) groups.push([(N - 1) / 2]);
  } else {
    throw new RangeError(`unknown symmetry '${symmetry}'`);
  }
  return rng.shuffle(groups);
}

const givensCount = (values) => values.reduce((n, v) => n + (v !== 0), 0);

/** Acceptance filter (spec §7.4) for a graded puzzle. */
export function acceptable(g, stars, clues) {
  if (g.status !== 'solved' || g.stars !== stars) return false;
  const [lo, hi] = CLUE_RANGES[stars];
  if (clues < lo || clues > hi) return false;
  return g.hardSteps >= MIN_HARD_STEPS[stars];
}

/**
 * One attempt. Returns { puzzle } on success, { abort: 'timeout' | 'stopped' } when the
 * clock or stop flag ends it, or null when this grid did not yield an acceptable puzzle.
 */
function attempt(rng, stars, geo, symmetry, check) {
  const solution = fillGrid(rng, geo);
  const values = solution.slice();
  const removed = [];
  const groups = removalGroups(rng, symmetry, geo);
  for (let i = 0; i < groups.length; i++) {
    if (i % CHECK_EVERY === 0) {
      const abort = check();
      if (abort) return { abort };
    }
    const group = groups[i];
    for (const c of group) values[c] = 0;
    if (countSolutions(values, 2, geo) !== 1) for (const c of group) values[c] = solution[c];
    else removed.push(group);
  }
  let g = grade(values);
  if (g.status !== 'solved') return null; // needs excluded techniques
  while (g.stars > stars && removed.length) {
    for (const c of removed.pop()) values[c] = solution[c];
    g = grade(values);
  }
  if (g.status !== 'solved' || g.stars !== stars) return null;
  // Top up clues for levels whose minimum this minimal puzzle is below, as long as
  // the star level does not change (restoring clues never makes a puzzle harder).
  let clues = givensCount(values);
  const [lo] = CLUE_RANGES[stars];
  while (clues < lo && removed.length) {
    const group = removed.pop();
    for (const c of group) values[c] = solution[c];
    const g2 = grade(values);
    if (g2.status === 'solved' && g2.stars === stars) {
      g = g2;
      clues += group.length;
    } else {
      for (const c of group) values[c] = 0;
      break;
    }
  }
  if (!acceptable(g, stars, clues)) return null;
  const givens = valuesToString(values);
  return {
    puzzle: {
      id: puzzleId(givens),
      givens,
      solution: valuesToString(solution),
      stars,
      maxScore: g.maxScore,
      effort: g.effort,
      source: 'generated',
      seed: null, // filled in by the caller
      engineVersion: ENGINE_VERSION,
    },
  };
}

function validate(stars, shape, symmetry) {
  if (shape.id !== SHAPE_9x9.id) throw new RangeError('generation is defined for 9×9 only (spec §2.0)');
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new RangeError(`stars must be 1..5, got ${stars}`);
  if (symmetry !== 'rot180' && symmetry !== 'none') throw new RangeError(`unknown symmetry '${symmetry}'`);
}

const defaultNow = () => (globalThis.performance ? performance.now() : Date.now());

/**
 * Run the generator and report statistics. Attempt k draws from the seed string
 * `${seed}#${k}`, so the sync and async versions produce the same puzzle for a seed.
 * options: { symmetry = 'rot180', budgetMs, maxAttempts, isStopped = () => false, now, shape }
 * At least one of budgetMs / maxAttempts must be finite.
 * Returns { puzzle | null, attempts, elapsedMs, reason: 'ok' | 'timeout' | 'stopped' | 'attempts' }.
 */
export function generateWithStats(stars, seed, options = {}) {
  const run = startRun(stars, seed, options);
  for (;;) {
    const r = run.step();
    if (r) return r;
  }
}

function startRun(stars, seed, options) {
  const { symmetry = 'rot180', budgetMs = Infinity, maxAttempts = Infinity,
    isStopped = () => false, now = defaultNow, shape = SHAPE_9x9 } = options;
  validate(stars, shape, symmetry);
  if (budgetMs === Infinity && maxAttempts === Infinity) {
    throw new RangeError('set budgetMs or maxAttempts');
  }
  const geo = makeGeometry(shape);
  const start = now();
  const check = () => (isStopped() ? 'stopped' : now() - start > budgetMs ? 'timeout' : null);
  let attempts = 0;
  const done = (puzzle, reason) => ({ puzzle, attempts, elapsedMs: now() - start, reason });
  return {
    /** One attempt; returns the final result, or null to continue. */
    step() {
      const abort = check();
      if (abort) return done(null, abort);
      if (attempts >= maxAttempts) return done(null, 'attempts');
      const rng = rngFromString(`${seed}#${attempts}`);
      attempts++;
      const r = attempt(rng, stars, geo, symmetry, check);
      if (r?.abort) return done(null, r.abort);
      if (r?.puzzle) {
        r.puzzle.seed = seed;
        return done(r.puzzle, 'ok');
      }
      return null;
    },
  };
}

/** generate(stars, seed, options) -> GeneratedPuzzle | null (spec §7.1). */
export function generate(stars, seed, options = {}) {
  return generateWithStats(stars, seed, options).puzzle;
}

const defaultYield = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Worker version of generateWithStats: yields to the event loop between attempts
 * so a 'stop' message can be handled. Extra option: yieldFn.
 */
export async function generateAsync(stars, seed, options = {}) {
  const run = startRun(stars, seed, options);
  const yieldFn = options.yieldFn ?? defaultYield;
  for (;;) {
    const r = run.step();
    if (r) return r;
    await yieldFn();
  }
}

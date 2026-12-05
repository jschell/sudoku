// Calibration against Sukaku Explainer's serate (engine spec §9.2, §9.3). Node only, never shipped.
import { grade, starsFor } from '../js/engine/grader.js';
import { generateWithStats } from '../js/engine/generator.js';

/**
 * serate technique switches, in SolvingTechnique enum order (Sukaku Explainer source,
 * diuf/sudoku/SolvingTechnique.java). The --techs string has one '0'/'1' per entry.
 * RESTRICTED turns on only what our grader implements (spec §4.1–4.3): no direct
 * variants, uniqueness, BUG, wings beyond XYZ, multi-fish, APE/ATE or forcing nets.
 * ForcingChainCycle is SE's X-Cycle/X-Chain/AIC finder (it also has forcing chains,
 * which our grader lacks: a known difference).
 */
export const SERATE_TECHNIQUES = [
  'HiddenSingle', 'DirectPointing', 'DirectHiddenPair', 'NakedSingle', 'forcingCellNC', 'lockedNC',
  'forcingCellFNC', 'lockedFNC', 'DirectHiddenTriplet', 'PointingClaiming', 'VLocking', 'NakedPair',
  'NakedPairGen', 'XWing', 'HiddenPair', 'NakedTriplet', 'NakedTripletGen', 'Swordfish', 'HiddenTriplet',
  'TurbotFish', 'XYWing', 'XYZWing', 'WXYZWing', 'UniqueLoop', 'NakedQuad', 'NakedQuadGen', 'Jellyfish',
  'HiddenQuad', 'ThreeStrongLinks', 'NakedQuintGen', 'NakedSextGen', 'VWXYZWing', 'BivalueUniversalGrave',
  'FourStrongLinks', 'AlignedPairExclusion', 'FiveStrongLinks', 'SixStrongLinks', 'UVWXYZWing',
  'ForcingChainCycle', 'TUVWXYZWing', 'AlignedTripletExclusion', 'NishioForcingChain',
  'MultipleForcingChain', 'DynamicForcingChain', 'DynamicForcingChainPlus', 'NestedForcingChain',
];
const RESTRICTED = new Set([
  'HiddenSingle', 'NakedSingle', 'PointingClaiming', 'NakedPair', 'XWing', 'HiddenPair', 'NakedTriplet',
  'Swordfish', 'HiddenTriplet', 'TurbotFish', 'XYWing', 'XYZWing', 'NakedQuad', 'Jellyfish', 'HiddenQuad',
  'ForcingChainCycle',
]);
export const RESTRICTED_TECHS = SERATE_TECHNIQUES.map((t) => (RESTRICTED.has(t) ? '1' : '0')).join('');

/** serate: 0.0 = processing error, 20.0 = valid but unsolvable with the enabled techniques. */
export const SE_ERROR = 0, SE_UNSOLVABLE = 200;

export function serateCommand(jar, input, output, techs) {
  const t = techs == null ? '' : ` --techs=${techs}`;
  return `java -Xrs -Xmx500m -cp ${jar} diuf.sudoku.test.serate --revisedRating=0${t} --format="%g %r %R" --input=${input} --output=${output}`;
}

/** Parse serate output lines '<givens> <rating> <technique name...>' into Map(givens -> {tenths, technique}). */
export function parseSerate(text) {
  const out = new Map();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(\S+)\s+(\d+(?:\.\d)?)\s*(.*)$/.exec(line);
    if (!m) throw new SyntaxError(`unreadable serate line: ${line.slice(0, 120)}`);
    out.set(normalise(m[1]), { tenths: Math.round(Number(m[2]) * 10), technique: m[3] || null });
  }
  return out;
}

const normalise = (g) => g.replace(/[0]/g, '.');

/** SE rating → our label: 1..5, 'stuck' (unsolvable with the set) or 'error'. */
export function seLabel(tenths) {
  if (tenths === SE_ERROR) return 'error';
  if (tenths >= SE_UNSOLVABLE) return 'stuck';
  return starsFor(tenths);
}

const LABELS = [1, 2, 3, 4, 5, 'stuck'];

/** Grade every puzzle with our engine and compare with serate. Returns a report object. */
export function compare(puzzles, se) {
  const matrix = Object.fromEntries(LABELS.map((a) => [a, Object.fromEntries([...LABELS, 'error'].map((b) => [b, 0]))]));
  const disagreements = [];
  const missing = [];
  for (const givens of puzzles) {
    const s = se.get(normalise(givens));
    if (!s) { missing.push(givens); continue; }
    const g = grade(givens);
    const ours = g.status === 'solved' ? g.stars : 'stuck';
    if (g.status === 'invalid') throw new Error(`invalid puzzle in corpus: ${givens}`);
    const theirs = seLabel(s.tenths);
    matrix[ours][theirs]++;
    if (ours !== theirs) {
      const hardest = g.steps.reduce((a, st) => (st.score > (a?.score ?? -1) ? st : a), null);
      disagreements.push({
        givens, ours, se: theirs, oursScore: g.maxScore, seScore: s.tenths,
        oursTechnique: hardest?.technique ?? null, seTechnique: s.technique,
        gap: typeof ours === 'number' && typeof theirs === 'number' ? Math.abs(ours - theirs) : null,
      });
    }
  }
  return { matrix, disagreements, missing, acceptance: acceptance(matrix) };
}

/** Spec §9.3 step 4, over puzzles both raters solved (1–5★ on both sides). */
export function acceptance(matrix) {
  let total = 0, exact = 0, withinOne = 0;
  const perLevel = {};
  for (let a = 1; a <= 5; a++) {
    let rowTotal = 0, rowExact = 0;
    for (let b = 1; b <= 5; b++) {
      const n = matrix[a][b];
      rowTotal += n; total += n;
      if (a === b) { rowExact += n; exact += n; }
      if (Math.abs(a - b) <= 1) withinOne += n;
    }
    perLevel[a] = { n: rowTotal, exactPct: rowTotal ? pct(rowExact, rowTotal) : null };
  }
  const exactPct = total ? pct(exact, total) : null;
  const withinOnePct = total ? pct(withinOne, total) : null;
  const levelsOk = Object.values(perLevel).every((l) => l.n === 0 || l.exactPct >= 85);
  let stuckMismatch = 0; // solved by one rater only
  for (let s = 1; s <= 5; s++) stuckMismatch += matrix[s].stuck + matrix.stuck[s];
  return {
    compared: total, exactPct, withinOnePct, perLevel, stuckMismatch,
    pass: total > 0 && exactPct >= 90 && levelsOk && withinOnePct >= 99,
  };
}

const pct = (a, b) => Math.round((a / b) * 1000) / 10;

/** Corpus: perLevel puzzles per star level from our generator (rot180, no time limit per level). */
export function* generateCorpus(perLevel, seed, levels = [1, 2, 3, 4, 5]) {
  for (const stars of levels) {
    for (let k = 0; k < perLevel; k++) {
      const r = generateWithStats(stars, `${seed}:${stars}:${k}`, { maxAttempts: 100000 });
      if (!r.puzzle) throw new Error(`no ${stars}★ puzzle for seed ${seed}:${stars}:${k}`);
      yield { stars, givens: r.puzzle.givens };
    }
  }
}

/** Markdown summary of a report. */
export function toMarkdown(report, title) {
  const cols = [...LABELS, 'error'];
  const lines = [`## ${title}`, '', `Rows: our grade. Columns: serate, mapped with the same STAR_BOUNDS.`, ''];
  lines.push(`| ours \\ SE | ${cols.map((c) => (typeof c === 'number' ? `${c}★` : c)).join(' | ')} |`);
  lines.push(`|---|${cols.map(() => '---:').join('|')}|`);
  for (const a of LABELS) lines.push(`| ${typeof a === 'number' ? `${a}★` : a} | ${cols.map((b) => report.matrix[a][b]).join(' | ')} |`);
  const ac = report.acceptance;
  lines.push('', `Compared (both solved): ${ac.compared}. Exact: ${ac.exactPct}% (≥ 90). Within one star: ${ac.withinOnePct}% (≥ 99). ` +
    `Per level exact: ${Object.entries(ac.perLevel).map(([k, v]) => `${k}★ ${v.exactPct ?? '–'}%`).join(', ')} (each ≥ 85). ` +
    `Solved by one rater only: ${ac.stuckMismatch}. Missing from serate output: ${report.missing.length}. **${ac.pass ? 'PASS' : 'FAIL'}**`);
  const far = report.disagreements.filter((d) => d.gap == null || d.gap > 1);
  if (far.length) {
    lines.push('', 'Disagreements more than one star apart, or solved by one rater only (each must be explained or fixed):', '',
      '| givens | ours | SE | our technique | SE technique |', '|---|---|---|---|---|');
    for (const d of far.slice(0, 200)) lines.push(`| \`${d.givens}\` | ${d.ours} (${d.oursScore / 10}) | ${d.se} (${d.seScore / 10}) | ${d.oursTechnique ?? ''} | ${d.seTechnique ?? ''} |`);
  }
  return lines.join('\n') + '\n';
}

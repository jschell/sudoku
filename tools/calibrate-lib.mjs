// Calibration against published Sudoku Explainer (SE) ratings (engine spec §9.3, M6).
// Pure JavaScript: the reference ratings are data, read from calibration/reference-se-*.txt.
import { grade, starsFor } from '../js/engine/grader.js';

/**
 * SE ratings (tenths) whose hardest step can be a technique our grader does not use,
 * with the reason. These are possible differences, not verified technique identities.
 * The screened metric is exploratory; unfiltered results must always be reported.
 * SE's default set also has "direct" variants (1.7–2.5) that can lower any rating.
 */
export const SE_POSSIBLE_DIFFERENCES = [
  { from: 43, to: 43, reason: 'possible grouped turbot / empty rectangle / direct hidden quad' },
  { from: 45, to: 49, reason: 'possible unique rectangle or loop' },
  { from: 55, to: 59, reason: 'possible WXYZ-Wing or BUG' },
  { from: 62, to: 64, reason: 'aligned pair exclusion, VWXYZ-Wing (not implemented)' },
  { from: 75, to: 200, reason: 'forcing chains, nets, aligned triple exclusion (excluded, 4.3)' },
];
export const possibleSEProfileDifference = (tenths) => SE_POSSIBLE_DIFFERENCES.find((r) => tenths >= r.from && tenths <= r.to) ?? null;

/** Parse '<givens81> <rating>' lines (rating like 4.2); '#' lines are comments. 0 or '.' = empty. */
export function parseReference(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([0-9.]{81})\s+(\d+(?:\.\d)?)(?:\s|$)/.exec(line);
    if (!m) throw new SyntaxError(`unreadable reference line: ${line.slice(0, 120)}`);
    out.push({ givens: m[1].replace(/0/g, '.'), se: Math.round(Number(m[2]) * 10) });
  }
  return out;
}

const LABELS = [1, 2, 3, 4, 5, 'stuck'];
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

/** Grade every reference puzzle and compare (columns: SE stars; rows: ours). */
export function compareReference(entries, { traces = null, gradeFn = grade } = {}) {
  const matrix = Object.fromEntries(LABELS.map((a) => [a, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }]));
  const easier = [], belowScore = [], disagreements = [];
  const bySe = {}; // Counts per published SE star level
  for (let s = 1; s <= 5; s++) bySe[s] = { n: 0, exact: 0, ratingScreened: 0, screenedExact: 0, traceScreened: 0, traceExact: 0 };
  let bothSolved = 0, withinOne = 0, exactScores = 0, missingTraces = 0;
  const scores = {};
  for (const { givens, se } of entries) {
    const g = gradeFn(givens);
    if (g.status === 'invalid') throw new Error(`invalid reference puzzle: ${givens}`);
    const seStars = starsFor(se);
    const ours = g.status === 'solved' ? g.stars : 'stuck';
    matrix[ours][seStars]++;
    const b = bySe[seStars];
    const other = possibleSEProfileDifference(se);
    const trace = traces?.[givens];
    if (traces && !trace) missingTraces++;
    const screenedByTrace = trace && trace.se === se && trace.outsideProfile.length === 0;
    if (screenedByTrace) { b.traceScreened++; if (ours === seStars) b.traceExact++; }
    const scoreRow = scores[se] ??= { n: 0, sameStars: 0, sameScore: 0, stuck: 0 };
    scoreRow.n++;
    if (ours === seStars) scoreRow.sameStars++;
    if (g.status !== 'solved') scoreRow.stuck++;
    else if (g.maxScore === se) { scoreRow.sameScore++; exactScores++; }
    b.n++;
    if (ours === seStars) b.exact++;
    if (!other) { b.ratingScreened++; if (ours === seStars) b.screenedExact++; }
    if (g.status === 'solved') {
      bothSolved++;
      if (Math.abs(g.stars - seStars) <= 1) withinOne++;
      if (g.stars < seStars) easier.push({ givens, se, ours: g.maxScore });
      if (g.maxScore < se - 1) belowScore.push({ givens, se, ours: g.maxScore });
    }
    if (ours !== seStars) {
      const hardest = g.steps.reduce((a, st) => (st.score > (a?.score ?? -1) ? st : a), null);
      disagreements.push({ givens, ours, se: seStars, oursScore: g.maxScore, seScore: se, oursTechnique: hardest?.technique ?? null, possibleDifference: other?.reason ?? null, observedOutsideProfile: trace?.outsideProfile ?? null });
    }
  }
  const levels = Object.fromEntries(Object.entries(bySe).map(([s, b]) => [s, {
    n: b.n, exactPct: pct(b.exact, b.n), ratingScreened: b.ratingScreened, screenedExactPct: pct(b.screenedExact, b.ratingScreened), traceScreened: b.traceScreened, traceExactPct: pct(b.traceExact, b.traceScreened),
  }]));
  const checks = {
    neverEasier: { pass: easier.length === 0, count: easier.length, rule: 'legacy regression: no lower stars than published SE in this sample' },
    scoreFloor: { pass: belowScore.length === 0, count: belowScore.length, rule: 'regression: no maxScore more than 0.1 below published SE in this sample' },
    withinOne: { pass: pct(withinOne, bothSolved) >= 99, pct: pct(withinOne, bothSolved), rule: '≥ 99% within one star where both solve' },
    perLevel: {
      pass: Object.values(levels).every((l) => traces
        ? l.traceScreened === 0 || l.traceExactPct >= 90
        : l.ratingScreened === 0 || l.screenedExactPct >= 90),
      rule: traces
        ? '≥ 90% star agreement per level on SE traces using supported named technique families'
        : 'legacy regression: ≥ 90% per level after rating-based screening (not proof of comparable techniques)',
    },
  };
  if (traces) checks.traceCoverage = { pass: missingTraces === 0, count: missingTraces, rule: 'every reference has independent SE trace evidence' };
  return {
    matrix, levels, scores, exactScorePct: pct(exactScores, bothSolved), traceEvidence: Boolean(traces), checks, pass: Object.values(checks).every((c) => c.pass),
    stuckPct: pct(matrix.stuck[1] + matrix.stuck[2] + matrix.stuck[3] + matrix.stuck[4] + matrix.stuck[5], entries.length),
    easier, belowScore, disagreements,
  };
}

/** Markdown summary. */
export function referenceMarkdown(r, title) {
  const lines = [`## ${title}`, '', 'Rows: our grade. Columns: published SE rating mapped through our app boundaries, not external difficulty labels.', '', 'Unfiltered agreement is the external-alignment result. Screening only describes the observed SE path; it does not prove an excluded technique is necessary. Chain-family search limits may differ.', ''];
  lines.push('| ours \\ SE | 1★ | 2★ | 3★ | 4★ | 5★ |', '|---|---:|---:|---:|---:|---:|');
  for (const a of LABELS) lines.push(`| ${typeof a === 'number' ? `${a}★` : a} | ${[1, 2, 3, 4, 5].map((b) => r.matrix[a][b]).join(' | ')} |`);
  lines.push('', '| SE level | puzzles | exact | rating-screened | exact (screened) |', '|---|---:|---:|---:|---:|');
  for (const [s, l] of Object.entries(r.levels)) lines.push(`| ${s}★ | ${l.n} | ${l.exactPct ?? '–'}% | ${l.ratingScreened} | ${l.screenedExactPct ?? '–'}% |`);
  if (r.traceEvidence) {
    lines.push('', '| SE level | trace-screened puzzles | same stars |', '|---|---:|---:|');
    for (const [s, l] of Object.entries(r.levels)) lines.push(`| ${s}★ | ${l.traceScreened} | ${l.traceExactPct ?? '–'}% |`);
  }
  lines.push('', `Exact numeric score agreement among puzzles our grader solves: ${r.exactScorePct}%.`, '', '| Check | Result |', '|---|---|');
  for (const c of Object.values(r.checks)) lines.push(`| ${c.rule} | ${c.pass ? 'pass' : 'FAIL'}${c.count != null ? ` (${c.count})` : ''}${c.pct != null ? ` (${c.pct}%)` : ''} |`);
  lines.push('', '| Published SE score | puzzles | same stars | same score | stuck |', '|---|---:|---:|---:|---:|');
  for (const [score, x] of Object.entries(r.scores)) lines.push(`| ${(Number(score) / 10).toFixed(1)} | ${x.n} | ${pct(x.sameStars, x.n)}% | ${pct(x.sameScore, x.n)}% | ${x.stuck} |`);
  const why = {};
  for (const d of r.disagreements) { const k = d.possibleDifference ?? 'no score-only hypothesis; see recorded trace evidence'; why[k] = (why[k] ?? 0) + 1; }
  lines.push('', 'Possible differences inferred from scores (not verified causes):', '', '| Cause | Puzzles |', '|---|---:|');
  for (const [k, n] of Object.entries(why).sort((a, b) => b[1] - a[1])) lines.push(`| ${k} | ${n} |`);
  lines.push('', `Unsolved by our grader: ${r.stuckPct}%. **${r.pass ? 'PASS' : 'FAIL'}**`);
  return lines.join('\n') + '\n';
}

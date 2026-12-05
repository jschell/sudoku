// Calibration against published Sudoku Explainer (SE) ratings (engine spec §9.3, M6).
// Pure JavaScript: the reference ratings are data, read from calibration/reference-se-*.txt.
import { grade, starsFor } from '../js/engine/grader.js';

/**
 * SE ratings (tenths) whose hardest step can be a technique our grader does not use,
 * with the reason. Puzzles at these ratings are reported, not held to agreement.
 * SE's default set also has "direct" variants (1.7–2.5) that can lower any rating.
 */
export const SE_NOT_OURS = [
  { from: 43, to: 43, reason: 'grouped turbot fish / empty rectangle (not implemented)' },
  { from: 45, to: 50, reason: 'unique rectangles and loops (excluded, 4.3)' },
  { from: 55, to: 56, reason: 'WXYZ-Wing (not implemented)' },
  { from: 56, to: 59, reason: 'BUG (excluded, 4.3)' },
  { from: 62, to: 64, reason: 'aligned pair exclusion, VWXYZ-Wing (not implemented)' },
  { from: 75, to: 200, reason: 'forcing chains, nets, aligned triple exclusion (excluded, 4.3)' },
];
export const seNotOurs = (tenths) => SE_NOT_OURS.find((r) => tenths >= r.from && tenths <= r.to) ?? null;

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
export function compareReference(entries) {
  const matrix = Object.fromEntries(LABELS.map((a) => [a, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }]));
  const easier = [], belowScore = [], disagreements = [];
  const bySe = {}; // SE star -> {n, exact, comparable, comparableExact}
  for (let s = 1; s <= 5; s++) bySe[s] = { n: 0, exact: 0, comparable: 0, comparableExact: 0 };
  let bothSolved = 0, withinOne = 0;
  for (const { givens, se } of entries) {
    const g = grade(givens);
    if (g.status === 'invalid') throw new Error(`invalid reference puzzle: ${givens}`);
    const seStars = starsFor(se);
    const ours = g.status === 'solved' ? g.stars : 'stuck';
    matrix[ours][seStars]++;
    const b = bySe[seStars];
    const other = seNotOurs(se);
    b.n++;
    if (ours === seStars) b.exact++;
    if (!other) { b.comparable++; if (ours === seStars) b.comparableExact++; }
    if (g.status === 'solved') {
      bothSolved++;
      if (Math.abs(g.stars - seStars) <= 1) withinOne++;
      if (g.stars < seStars) easier.push({ givens, se, ours: g.maxScore });
      if (g.maxScore < se - 1) belowScore.push({ givens, se, ours: g.maxScore });
    }
    if (ours !== seStars) {
      const hardest = g.steps.reduce((a, st) => (st.score > (a?.score ?? -1) ? st : a), null);
      disagreements.push({ givens, ours, se: seStars, oursScore: g.maxScore, seScore: se, oursTechnique: hardest?.technique ?? null, explained: other?.reason ?? null });
    }
  }
  const levels = Object.fromEntries(Object.entries(bySe).map(([s, b]) => [s, {
    n: b.n, exactPct: pct(b.exact, b.n), comparable: b.comparable, comparableExactPct: pct(b.comparableExact, b.comparable),
  }]));
  const checks = {
    neverEasier: { pass: easier.length === 0, count: easier.length, rule: 'our stars are never below SE stars (SE default set ⊇ ours)' },
    scoreFloor: { pass: belowScore.length === 0, count: belowScore.length, rule: 'our maxScore is never more than 0.1 below SE' },
    withinOne: { pass: pct(withinOne, bothSolved) >= 99, pct: pct(withinOne, bothSolved), rule: '≥ 99% within one star where both solve' },
    perLevel: {
      pass: Object.values(levels).every((l) => l.comparable === 0 || l.comparableExactPct >= 90),
      rule: '≥ 90% exact per SE level, on puzzles whose SE rating only our techniques can produce',
    },
  };
  return {
    matrix, levels, checks, pass: Object.values(checks).every((c) => c.pass),
    stuckPct: pct(matrix.stuck[1] + matrix.stuck[2] + matrix.stuck[3] + matrix.stuck[4] + matrix.stuck[5], entries.length),
    easier, belowScore, disagreements,
  };
}

/** Markdown summary. */
export function referenceMarkdown(r, title) {
  const lines = [`## ${title}`, '', 'Rows: our grade. Columns: SE rating mapped with the same STAR_BOUNDS.', ''];
  lines.push('| ours \\ SE | 1★ | 2★ | 3★ | 4★ | 5★ |', '|---|---:|---:|---:|---:|---:|');
  for (const a of LABELS) lines.push(`| ${typeof a === 'number' ? `${a}★` : a} | ${[1, 2, 3, 4, 5].map((b) => r.matrix[a][b]).join(' | ')} |`);
  lines.push('', '| SE level | puzzles | exact | comparable | exact (comparable) |', '|---|---:|---:|---:|---:|');
  for (const [s, l] of Object.entries(r.levels)) lines.push(`| ${s}★ | ${l.n} | ${l.exactPct ?? '–'}% | ${l.comparable} | ${l.comparableExactPct ?? '–'}% |`);
  lines.push('', '| Check | Result |', '|---|---|');
  for (const c of Object.values(r.checks)) lines.push(`| ${c.rule} | ${c.pass ? 'pass' : 'FAIL'}${c.count != null ? ` (${c.count})` : ''}${c.pct != null ? ` (${c.pct}%)` : ''} |`);
  const why = {};
  for (const d of r.disagreements) { const k = d.explained ?? 'not explained by SE rating'; why[k] = (why[k] ?? 0) + 1; }
  lines.push('', 'Disagreements by cause:', '', '| Cause | Puzzles |', '|---|---:|');
  for (const [k, n] of Object.entries(why).sort((a, b) => b[1] - a[1])) lines.push(`| ${k} | ${n} |`);
  lines.push('', `Unsolved by our grader: ${r.stuckPct}%. **${r.pass ? 'PASS' : 'FAIL'}**`);
  return lines.join('\n') + '\n';
}

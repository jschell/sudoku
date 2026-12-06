import { difficultyOf } from './difficulty.js';
// Daily puzzle per star level (README "Daily puzzle", engine §8). Always a shuffled pack puzzle,
// chosen from seed 'daily:<YYYY-MM-DD>:<stars>' and pinned in meta the first time it is opened.
import { fromString, valuesToString } from './engine/grid.js';
import { solve } from './engine/uniqueness.js';
import { applyTransform, transformId, dailyChoice } from './engine/transforms.js';

/** Local calendar date as YYYY-MM-DD. */
export function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const dailyKey = (date, stars) => `daily:${date}:${stars}`;

/** The day's puzzle at a level, or null when the pack has none. The whole Puzzle is pinned. */
export async function dailyPuzzle(date, stars, { pack, store }) {
  const key = dailyKey(date, stars);
  const pinned = await store.getMeta(key);
  if (pinned) return pinned;
  const level = pack?.puzzles.filter((p) => p.stars === stars) ?? [];
  if (level.length === 0) return null;
  const { index, transform } = dailyChoice(date, stars, level.length);
  const base = level[index];
  const solution = valuesToString(solve(fromString(base.givens).values));
  const puzzle = {
    id: transformId(base.id, transform), shape: '9x9',
    givens: applyTransform(transform, base.givens), solution: applyTransform(transform, solution),
    stars, maxScore: base.maxScore, effort: base.effort, source: 'daily', seed: key, dailyDate: date,
  };
  await store.setMeta(key, puzzle);
  return puzzle;
}

export const seDailyKey = (date, level) => `daily-se5:${date}:${level}`;
export async function seDailyPuzzle(date, level, { pack, store }) {
  const key = seDailyKey(date, level), pinned = await store.getMeta(key);
  if (pinned) return pinned;
  const eligible = (pack?.dailyPuzzles ?? pack?.puzzles)?.filter((p) => difficultyOf(p) === level) ?? [];
  if (!eligible.length) return null;
  const { index, transform } = dailyChoice(date, level, eligible.length);
  const base = eligible[index];
  const puzzle = {
    id: transformId(base.id, transform), shape: '9x9',
    givens: applyTransform(transform, base.givens), solution: applyTransform(transform, valuesToString(solve(fromString(base.givens).values))),
    stars: base.stars, seScore: base.seScore, maxScore: base.maxScore, effort: base.effort,
    source: 'daily', seed: key, dailyDate: date, transform,
  };
  await store.setMeta(key, puzzle);
  return puzzle;
}

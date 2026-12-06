import { matchesChallenge } from './challenge.js';
import { selectable } from './library-format.js';
import { difficultyOf } from './difficulty.js';
// Choosing a puzzle for a new game (README "Puzzle source"):
//   1. a generated puzzle from the buffer; 2. the next unplayed pack puzzle (not 5★);
//   3. the least recently played pack puzzle at that level, shuffled. Never waits on generation.
import { parsePack } from './engine/packfile.js';
import { fromString, valuesToString } from './engine/grid.js';
import { solve } from './engine/uniqueness.js';
import { rngFromString } from './engine/prng.js';
import { randomTransform, applyTransform, transformId } from './engine/transforms.js';
import { ENGINE_VERSION } from './engine-v4/version.js';
import { genSeed } from './code.js';

/** 40 random bits as 10 hex digits: the per-puzzle part of a generator seed (puzzle codes). */
export function randomHex40() {
  const b = new Uint8Array(5);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Bounded background attempts; higher levels have a one-puzzle buffer and pack fallback. */
export const GEN_LEVELS = Object.freeze([1, 2, 3, 4, 5]);
export const SHAPE_ID = '9x9';

export async function loadPack(fetchFn = globalThis.fetch, url = 'puzzles/pack-v3.txt') {
  try {
    const res = await fetchFn(url);
    if (!res.ok) return null;
    return parsePack(await res.text());
  } catch {
    return null; // missing or unsupported: generation and buffer only
  }
}

export const solutionOf = (givens) => valuesToString(solve(fromString(givens).values));

// Interleave the available maximum-score buckets instead of exhausting the easiest first.
// Puzzle content/ids, daily choices, and deterministic generated codes stay unchanged.
export function nextScoreBucket(level, played) {
  const fresh = level.filter((p) => !Object.hasOwn(played, p.id));
  const scores = [...new Set(level.map((p) => p.seScore ?? p.maxScore))].sort((a, b) => a - b);
  const seen = level.filter((p) => Object.hasOwn(played, p.id)).length;
  for (let offset = 0; offset < scores.length; offset++) {
    const score = scores[(seen + offset) % scores.length];
    const next = fresh.find((p) => (p.seScore ?? p.maxScore) === score);
    if (next) return next;
  }
  return null;
}

export class PuzzleSource {
  /** pack: parsed pack or null; store: Store; salt: device salt string. */
  constructor({ pack, store, salt, useGenerated = () => false, now = () => Date.now() }) {
    this.pack = pack;
    this.store = store;
    this.salt = salt;
    this.now = now;
    this.useGenerated = useGenerated;
  }

  /** True if a new game at this level can start now. */
  available(stars, bufferCount = 0) {
    return Boolean(this.pack?.puzzles.some((p) => p.stars === stars)) || (GEN_LEVELS.includes(stars) && bufferCount > 0);
  }

  async next(stars) { return this.choose(stars, false); }

  availableDifficulty(level, buffered = [], preference = 'any') {
    return Boolean(this.pack?.puzzles.some((p) => selectable(p, level, preference) && matchesChallenge(p,preference))) || (preference === 'any' && this.useGenerated() && buffered.some((p) => selectable(p, level)));
  }

  async nextDifficulty(level, preference = 'any') { return this.choose(level, true, preference); }

  async choose(stars, aligned, preference = 'any') {
    if (preference === 'any' && (!aligned || this.useGenerated()) && (aligned || GEN_LEVELS.includes(stars))) {
      const buffered = (await this.store.bufferList()).filter((p) => (aligned ? selectable(p, stars) : p.stars === stars) && p.engineVersion === ENGINE_VERSION).sort((a, b) => a.id.localeCompare(b.id));
      if (buffered.length) {
        await this.store.bufferDelete(buffered[0].id);
        const g = buffered[0];
        return { id: g.id, shape: SHAPE_ID, givens: g.givens, solution: g.solution, stars: g.stars, maxScore: g.maxScore, effort: g.effort, source: 'generated', seed: g.seed, dailyDate: null };
      }
    }
    const level = this.pack?.puzzles.filter((p) => aligned ? selectable(p, stars, preference) && matchesChallenge(p,preference) : p.stars === stars) ?? [];
    if (level.length === 0) return null;
    const played = (await this.store.getMeta('playedPack')) ?? {};
    if (stars !== 5) {
      const fresh = nextScoreBucket(level, played);
      if (fresh) {
        await this.#markPlayed(played, fresh.id);
        return { id: fresh.id, shape: SHAPE_ID, givens: fresh.givens, solution: solutionOf(fresh.givens), stars: fresh.stars, seScore: fresh.seScore, maxScore: fresh.maxScore, effort: fresh.effort, challenge: fresh.challenge, source: 'pack', seed: null, dailyDate: null };
      }
    }
    // Least recently played (never played counts as oldest); ties keep pack order.
    const unplayed = nextScoreBucket(level, played);
    let base = unplayed ?? level[0];
    if (!unplayed) {
      for (const p of level) if ((played[p.id] ?? 0) < (played[base.id] ?? 0)) base = p;
    }
    await this.#markPlayed(played, base.id);
    const n = ((await this.store.getMeta('shuffleCounter')) ?? 0) + 1;
    await this.store.setMeta('shuffleCounter', n);
    const seed = `xf:${this.salt}:${n}`;
    const t = randomTransform(rngFromString(seed));
    return {
      id: transformId(base.id, t), shape: SHAPE_ID, givens: applyTransform(t, base.givens), solution: applyTransform(t, solutionOf(base.givens)),
      stars: base.stars, seScore: base.seScore, maxScore: base.maxScore, effort: base.effort, challenge: base.challenge, source: 'shuffled', seed, dailyDate: null,
    };
  }

  async #markPlayed(played, id) {
    played[id] = this.now();
    await this.store.setMeta('playedPack', played);
  }
}

/**
 * Keeps the generated-puzzle buffer topped up (README startup step 8), one puzzle at a time,
 * through a WorkerClient.
 */
export class BufferFiller {
  constructor({ client, store, bufferSize, levels = GEN_LEVELS, budgetMs = 8000, randomHex = randomHex40 }) {
    this.client = client;
    this.store = store;
    this.randomHex = randomHex;
    this.bufferSize = bufferSize;
    this.levels = levels;
    this.budgetMs = budgetMs;
    this.disabled = new Set(); // levels that timed out: stop until the next launch
    this.run = 0;               // id of the active fill loop; 0 = idle
    this.runs = 0;
  }

  get running() { return this.run !== 0; }

  /** Fill every level up to bufferSize. Safe to call repeatedly. Resolves when this loop ends. */
  async start() {
    if (this.run !== 0 || this.bufferSize <= 0) return;
    const searches = new Map();
    const me = ++this.runs;
    this.run = me;
    try {
      while (this.run === me) {
        const list = await this.store.bufferList();
        const level = this.levels.find((s) => !this.disabled.has(s) && list.filter((p) => p.stars === s && p.engineVersion === ENGINE_VERSION).length < (s >= 4 ? Math.min(1, this.bufferSize) : this.bufferSize));
        if (level == null) break;
        // A short random seed, so a puzzle code can name the puzzle (js/code.js).
        const search=searches.get(level)??{start:performance.now(),tries:0};searches.set(level,search);
        const remaining=this.budgetMs-(performance.now()-search.start);
        if(remaining<=0||search.tries++>=50){this.disabled.add(level);continue;}
        const seed = genSeed(ENGINE_VERSION, level, this.randomHex());
        const r = await this.client.request({ type: 'generate', stars: level, seed, budgetMs: remaining, symmetry: 'rot180' });
        if (r.type === 'generated') {
          if (r.puzzle.engineVersion === ENGINE_VERSION && difficultyOf(r.puzzle) === level) {
            if(!selectable(r.puzzle,level)) continue;
            await this.store.bufferPut(r.puzzle);searches.delete(level);
          }
          else this.disabled.add(level);
        }
        else if (r.type === 'generateFailed' && r.reason === 'stopped') break;
        else this.disabled.add(level); // timeout or error: stop filling this level
      }
    } finally {
      if (this.run === me) this.run = 0;
    }
  }

  /** Page hidden, shutting down, or the worker is needed for a grade: stop filling now. */
  stop() {
    if (this.run === 0) return;
    this.run = 0;
    this.client.stop();
  }
}

// Independent published/default-SE ratings are bundled for current pack selection.
export async function loadDifficultyPack(fetchFn = globalThis.fetch, version = 3) {
  const pack = await loadPack(fetchFn, `puzzles/pack-v${version}.txt`);
  if (!pack) return null;
  try {
    const response = await fetchFn(`puzzles/se-ratings-v${version}.json`);
    if (!response.ok) return null;
    const evidence = await response.json();
    if (pack.puzzles.some((p) => !difficultyOf({ ...p, seScore: evidence.ratings?.[p.id] ?? 0 }))) return null;
    pack.puzzles.forEach((p) => { p.seScore = evidence.ratings[p.id]; });
    return pack;
  } catch { return null; }
}

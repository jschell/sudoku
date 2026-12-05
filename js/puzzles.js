// Choosing a puzzle for a new game (README "Puzzle source"):
//   1. a generated puzzle from the buffer; 2. the next unplayed pack puzzle (not 5★);
//   3. the least recently played pack puzzle at that level, shuffled. Never waits on generation.
import { parsePack } from './engine/packfile.js';
import { fromString, valuesToString } from './engine/grid.js';
import { solve } from './engine/uniqueness.js';
import { rngFromString } from './engine/prng.js';
import { randomTransform, applyTransform, transformId } from './engine/transforms.js';

/** Levels generated on the device. 4★ joins only if M4 passes on the minimum iPhone. */
export const GEN_LEVELS = Object.freeze([1, 2, 3]);
export const SHAPE_ID = '9x9';

export async function loadPack(fetchFn = globalThis.fetch, url = 'puzzles/pack-v1.txt') {
  try {
    const res = await fetchFn(url);
    if (!res.ok) return null;
    return parsePack(await res.text());
  } catch {
    return null; // missing or unsupported: generation and buffer only
  }
}

const solutionOf = (givens) => valuesToString(solve(fromString(givens).values));

export class PuzzleSource {
  /** pack: parsed pack or null; store: Store; salt: device salt string. */
  constructor({ pack, store, salt, now = () => Date.now() }) {
    this.pack = pack;
    this.store = store;
    this.salt = salt;
    this.now = now;
  }

  /** True if a new game at this level can start now. */
  available(stars, bufferCount = 0) {
    return Boolean(this.pack?.puzzles.some((p) => p.stars === stars)) || (GEN_LEVELS.includes(stars) && bufferCount > 0);
  }

  async next(stars) {
    if (GEN_LEVELS.includes(stars)) {
      const buffered = (await this.store.bufferList()).filter((p) => p.stars === stars).sort((a, b) => a.id.localeCompare(b.id));
      if (buffered.length) {
        await this.store.bufferDelete(buffered[0].id);
        const g = buffered[0];
        return { id: g.id, shape: SHAPE_ID, givens: g.givens, solution: g.solution, stars: g.stars, maxScore: g.maxScore, effort: g.effort, source: 'generated', seed: g.seed, dailyDate: null };
      }
    }
    const level = this.pack?.puzzles.filter((p) => p.stars === stars) ?? [];
    if (level.length === 0) return null;
    const played = (await this.store.getMeta('playedPack')) ?? {};
    if (stars !== 5) {
      const fresh = level.find((p) => !played[p.id]);
      if (fresh) {
        await this.#markPlayed(played, fresh.id);
        return { id: fresh.id, shape: SHAPE_ID, givens: fresh.givens, solution: solutionOf(fresh.givens), stars, maxScore: fresh.maxScore, effort: fresh.effort, source: 'pack', seed: null, dailyDate: null };
      }
    }
    // Least recently played (never played counts as oldest); ties keep pack order.
    let base = level[0];
    for (const p of level) if ((played[p.id] ?? 0) < (played[base.id] ?? 0)) base = p;
    await this.#markPlayed(played, base.id);
    const n = ((await this.store.getMeta('shuffleCounter')) ?? 0) + 1;
    await this.store.setMeta('shuffleCounter', n);
    const seed = `xf:${this.salt}:${n}`;
    const t = randomTransform(rngFromString(seed));
    return {
      id: transformId(base.id, t), shape: SHAPE_ID, givens: applyTransform(t, base.givens), solution: applyTransform(t, solutionOf(base.givens)),
      stars, maxScore: base.maxScore, effort: base.effort, source: 'shuffled', seed, dailyDate: null,
    };
  }

  async #markPlayed(played, id) {
    played[id] = this.now();
    await this.store.setMeta('playedPack', played);
  }
}

/**
 * Keeps the generated-puzzle buffer topped up (README startup step 8). `worker` is anything
 * with postMessage and an onmessage property (a Worker, or a test double).
 */
export class BufferFiller {
  constructor({ worker, store, salt, bufferSize, levels = GEN_LEVELS, budgetMs = 8000 }) {
    this.worker = worker;
    this.store = store;
    this.salt = salt;
    this.bufferSize = bufferSize;
    this.levels = levels;
    this.budgetMs = budgetMs;
    this.disabled = new Set(); // levels that timed out: stop until the next launch
    this.running = false;
    this.inFlight = null;
    this.waiters = [];
    worker.onmessage = (e) => this.#onMessage(e.data);
  }

  /** Fill every level up to bufferSize, one puzzle at a time. Safe to call repeatedly. */
  async start() {
    if (this.running || this.bufferSize <= 0) return;
    this.running = true;
    try {
      for (;;) {
        const list = await this.store.bufferList();
        const level = this.levels.find((s) => !this.disabled.has(s) && list.filter((p) => p.stars === s).length < this.bufferSize);
        if (!this.running || level == null) break;
        const result = await this.#request(level);
        if (result.type === 'generated') await this.store.bufferPut(result.puzzle);
        else if (result.type === 'generateFailed' && result.reason === 'stopped') break;
        else this.disabled.add(level); // timeout or error: stop filling this level
      }
    } finally {
      this.running = false;
    }
  }

  /** Page hidden or shutting down: stop the running request; half-made puzzles are discarded. */
  stop() {
    this.running = false;
    this.worker.postMessage({ type: 'stop' });
    const pending = this.inFlight;
    this.inFlight = null; // a late reply for it is ignored
    pending?.resolve({ type: 'generateFailed', requestId: pending.requestId, reason: 'stopped' });
  }

  async #request(stars) {
    const n = ((await this.store.getMeta('genCounter')) ?? 0) + 1;
    await this.store.setMeta('genCounter', n);
    const requestId = `gen-${n}`;
    return new Promise((resolve) => {
      this.inFlight = { requestId, resolve };
      this.worker.postMessage({ type: 'generate', requestId, stars, seed: `gen:${this.salt}:${stars}:${n}`, budgetMs: this.budgetMs, symmetry: 'rot180' });
    });
  }

  #onMessage(msg) {
    if (!this.inFlight || (msg.requestId && msg.requestId !== this.inFlight.requestId)) return;
    const { resolve } = this.inFlight;
    this.inFlight = null;
    resolve(msg);
  }
}

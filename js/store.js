// Persistence (README "store.js"): IndexedDB database 'sudoku', with a memory backend used when
// IndexedDB is missing or fails to open (and by Node tests). Writes that fail keep the game
// playable in memory and fire store:warning; the next successful write fires store:recovered.
import { emit } from './events.js';
import {normaliseAssistance,completionKind} from './assistance.js';

export const DB_NAME = 'sudoku';
export const DB_VERSION = 1;
export const STORES = ['current', 'history', 'stats', 'buffer', 'settings', 'meta'];
export const SAVE_DEBOUNCE_MS = 250;

export const DEFAULT_SETTINGS = Object.freeze({
  checking: 'conflicts', inputMode: 'cell',
  printPreferences: null, challenge: 'any', theme: 'system', autoRemoveNotes: true, highlightSameDigit: true, highlightUnits: true, showClashes: true, generateOffline: false, bufferSize: 5,
});

/** Settings from storage, with defaults for anything missing or out of range. */
export function normaliseSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    if (['conflicts','request','immediate'].includes(raw.checking)) s.checking=raw.checking;
    if (['cell', 'digit'].includes(raw.inputMode)) s.inputMode = raw.inputMode;
    const p=raw.printPreferences;
    if(p&&Number.isInteger(p.level)&&p.level>=1&&p.level<=5&&['any','gentle','standard','challenging'].includes(p.preference)&&[2,4].includes(p.count))s.printPreferences={level:p.level,preference:p.preference,count:p.count};
    if (['any','gentle','standard','challenging'].includes(raw.challenge)) s.challenge = raw.challenge;
    if (['system', 'light', 'dark'].includes(raw.theme)) s.theme = raw.theme;
    for (const k of ['autoRemoveNotes', 'highlightSameDigit', 'highlightUnits', 'showClashes', 'generateOffline']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
    if (Number.isInteger(raw.bufferSize) && raw.bufferSize >= 0 && raw.bufferSize <= 20) s.bufferSize = raw.bufferSize;
  }
  return s;
}

function memoryBackend() {
  const data = Object.fromEntries(STORES.map((n) => [n, new Map()]));
  const api = (name) => ({
    get: async (k) => structuredClone(data[name].get(k)),
    getAll: async () => [...data[name].values()].map((v) => structuredClone(v)),
    put: async (k, v) => { data[name].set(k, structuredClone(v)); },
    delete: async (k) => { data[name].delete(k); },
  });
  return { kind: 'memory', run: async (names, mode, fn) => fn(Object.fromEntries(names.map((n) => [n, api(n)]))) };
}

const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

function idbBackend(db) {
  return {
    kind: 'indexeddb',
    run: (names, mode, fn) => new Promise((resolve, reject) => {
      const tx = db.transaction(names, mode);
      const stores = Object.fromEntries(names.map((n) => {
        const os = tx.objectStore(n);
        return [n, {
          get: (k) => req(os.get(k)), getAll: () => req(os.getAll()),
          put: (k, v) => req(os.put(v, k)), delete: (k) => req(os.delete(k)),
        }];
      }));
      let result;
      Promise.resolve(fn(stores)).then((r) => { result = r; }, (e) => { try { tx.abort(); } catch { /* already done */ } reject(e); });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
    }),
  };
}

function openIdb(idb) {
  return new Promise((resolve, reject) => {
    const r = idb.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const n of STORES) if (!db.objectStoreNames.contains(n)) db.createObjectStore(n);
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('database open blocked'));
  });
}

/** Open the store. options: { indexedDB, bus }. Never throws: falls back to memory. */
export async function openStore({ indexedDB = globalThis.indexedDB, bus = new EventTarget(), guardSavedAt = false, canWrite = () => true } = {}) {
  let backend;
  let warned = false;
  if (indexedDB) {
    try { backend = idbBackend(await openIdb(indexedDB)); }
    catch { backend = memoryBackend(); warned = true; emit(bus, 'store:warning', { reason: 'open-failed' }); }
  } else {
    backend = memoryBackend();
    warned = true;
    emit(bus, 'store:warning', { reason: 'unavailable' });
  }
  const store = new Store(backend, bus, warned);
  store.guard = guardSavedAt;
  store.canWrite = canWrite;
  return store;
}

export class Store {
  constructor(backend, bus, warned = false) {
    this.backend = backend;
    this.bus = bus;
    this.warned = warned;
    this.pending = null;
    this.timer = null;
    // Fallback when Web Locks are unavailable (README "Single-instance behaviour"): before
    // writing, check that no other window saved after this page last loaded or saved.
    this.guard = false;
    this.lastSeen = Date.now();
    this.canWrite = () => true;
  }

  get kind() { return this.backend.kind; }

  async #write(names, fn) {
    if (!this.canWrite()) return undefined;
    try {
      const r = await this.backend.run(names, 'readwrite', fn);
      if (this.warned && this.backend.kind !== 'memory') { this.warned = false; emit(this.bus, 'store:recovered', {}); }
      return r;
    } catch (err) {
      if (!this.warned) {
        this.warned = true;
        emit(this.bus, 'store:warning', { reason: err?.name === 'QuotaExceededError' ? 'quota' : 'write-failed' });
      }
      return undefined;
    }
  }

  async #read(name, fn) {
    try { return await this.backend.run([name], 'readonly', (s) => fn(s[name])); }
    catch { return undefined; }
  }

  // Settings and meta
  async loadSettings() { return normaliseSettings(await this.#read('settings', (s) => s.get('settings'))); }
  saveSettings(settings) { return this.#write(['settings'], (s) => s.settings.put('settings', normaliseSettings(settings))); }
  getMeta(key) { return this.#read('meta', (s) => s.get(key)); }
  setMeta(key, value) { return this.#write(['meta'], (s) => s.meta.put(key, value)); }

  // Current game
  loadCurrent() { return this.#read('current', (s) => s.get('current')); }
  /** Debounced save of the game in progress (about 250 ms). */
  scheduleSave(state) {
    if (!this.canWrite()) return;
    this.pending = state;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), SAVE_DEBOUNCE_MS);
  }
  /** Save any pending game now (visibilitychange to hidden). */
  async flush() {
    clearTimeout(this.timer);
    const state = this.pending;
    this.pending = null;
    if (this.canWrite() && state && state.status === 'playing') {
      if (this.guard) {
        const stored = await this.#read('current', (s) => s.get('current'));
        if (stored?.savedAt > this.lastSeen) { emit(this.bus, 'store:stale', {}); return; }
      }
      state.savedAt = Date.now();
      this.lastSeen = state.savedAt;
      await this.#write(['current'], (s) => s.current.put('current', state));
    }
  }

  /** Discard work owned by a window that has handed control to another window. */
  cancelPending() {
    clearTimeout(this.timer);
    this.pending = null;
  }

  /** Count a game as played (its first move). Unrated games are not counted. */
  recordPlayed(stars, difficulty = null) {
    if (!stars) return Promise.resolve();
    return this.#write(['stats'], async (s) => {
      if (difficulty) {
        const key = `se5:${difficulty}`, row = (await s.stats.get(key)) ?? { difficulty, played: 0, completed: 0 };
        row.played++; await s.stats.put(key, row); return;
      }
      const st = (await s.stats.get(stars)) ?? { stars, played: 0, completed: 0 };
      st.played++;
      await s.stats.put(stars, st);
    });
  }

  /** End a game ('solved' or 'abandoned'): history, stats and current in one transaction. */
  finishGame(state, status) {
    clearTimeout(this.timer);
    this.pending = null;
    const { puzzle } = state;
    const endedAt = state.endedAt ?? Date.now();
    return this.#write(['history', 'stats', 'current'], async (s) => {
      await s.history.put(`${state.startedAt}-${puzzle.id}`, {
        puzzleId: puzzle.id, stars: puzzle.stars, source: puzzle.source, status, startedAt: state.startedAt, endedAt,
        solutionSeen: Boolean(state.solutionSeen), difficulty: puzzle.difficulty ?? null,
        assistance: normaliseAssistance(state.assistance), completionKind: completionKind(state),
      });
      // A game finished after looking at the solution is in history but is not "completed".
      if (status === 'solved' && puzzle.stars && completionKind(state)!=='solution') {
        const key = puzzle.difficulty ? `se5:${puzzle.difficulty}` : puzzle.stars;
        const st = (await s.stats.get(key)) ?? { ...(puzzle.difficulty ? { difficulty: puzzle.difficulty } : { stars: puzzle.stars }), played: 0, completed: 0 };
        st.completed++;
        const kind=completionKind(state);
        if (kind==='guided'||kind==='unassisted') st[kind]=(st[kind]??0)+1;
        await s.stats.put(key, st);
      }
      await s.current.delete('current');
    });
  }

  async historyList() { return (await this.#read('history', (s) => s.getAll())) ?? []; }

  async loadStats() {
    const all = (await this.#read('stats', (s) => s.getAll())) ?? [];
    return Object.fromEntries([1, 2, 3, 4, 5].map((k) => [k, all.find((x) => x.stars === k) ?? { stars: k, played: 0, completed: 0 }]));
  }

  async loadSEStats() {
    const all = (await this.#read('stats', (s) => s.getAll())) ?? [];
    return Object.fromEntries([1, 2, 3, 4, 5].map((difficulty) => [difficulty, all.find((r) => r.difficulty === difficulty) ?? { difficulty, played: 0, completed: 0 }]));
  }

  // Generated-puzzle buffer
  async bufferList() { return (await this.#read('buffer', (s) => s.getAll())) ?? []; }
  bufferPut(puzzle) { return this.#write(['buffer'], (s) => s.buffer.put(puzzle.id, puzzle)); }
  bufferDelete(id) { return this.#write(['buffer'], (s) => s.buffer.delete(id)); }
}

// Game state, moves, undo/redo and completion (README "game.js"). No DOM; testable in Node.
import { makeGeometry, SHAPE_9x9 } from './engine/shapes.js';
import { emit } from './events.js';

export const SCHEMA_VERSION = 1;
const SHAPES = { [SHAPE_9x9.id]: SHAPE_9x9 };

export function shapeById(id) {
  const s = SHAPES[id];
  if (!s) throw new RangeError(`unsupported shape '${id}'`);
  return s;
}

const copyCell = (c) => ({ value: c.value, notes: c.notes, given: c.given });
const sameCell = (a, b) => a.value === b.value && a.notes === b.notes;

/** A fresh GameState for a Puzzle (README data model). */
export function createGameState(puzzle, now = Date.now()) {
  const cells = Array.from(puzzle.givens, (ch) => {
    const v = ch === '.' || ch === '0' ? 0 : Number(ch);
    return { value: v, notes: 0, given: v !== 0 };
  });
  return {
    schemaVersion: SCHEMA_VERSION, puzzle, cells, history: [], redo: [],
    status: 'playing', startedAt: now, firstMoveMade: false, solutionSeen: false,
  };
}

/**
 * Wraps one GameState. Methods are synchronous; events go to `bus`.
 * `settings()` returns the current settings (autoRemoveNotes is read per move).
 */
export class Game {
  constructor(state, { bus, settings = () => ({ autoRemoveNotes: true }), now = () => Date.now() } = {}) {
    this.state = state;
    this.bus = bus ?? new EventTarget();
    this.settings = settings;
    this.now = now;
    this.notesMode = false;
    this.geo = makeGeometry(shapeById(state.puzzle.shape));
  }

  get playing() { return this.state.status === 'playing'; }

  setNotesMode(on) { this.notesMode = Boolean(on); }

  /** The player looked at the solution: the game no longer counts as completed in Statistics. */
  markSolutionSeen() { this.state.solutionSeen = true; }

  /** Cells whose value differs from the solution (player digits only). */
  wrongCells() {
    const sol = this.state.puzzle.solution;
    const out = new Set();
    this.state.cells.forEach((c, i) => { if (!c.given && c.value && String(c.value) !== sol[i]) out.add(i); });
    return out;
  }

  /** Digits placed in the peers of a cell, as a bitmask. */
  peerMask(cell) {
    let m = 0;
    for (const p of this.geo.PEERS[cell]) {
      const v = this.state.cells[p].value;
      if (v) m |= 1 << (v - 1);
    }
    return m;
  }

  /**
   * Cells whose digit repeats in their row, column or box: both the player's digit and the
   * digit it repeats, given or not. Says nothing about whether a digit matches the solution.
   */
  clashes() {
    const out = new Set();
    this.state.cells.forEach((c, i) => {
      if (!c.value) return;
      for (const p of this.geo.PEERS[i]) if (this.state.cells[p].value === c.value) { out.add(i); break; }
    });
    return out;
  }

  /** Count of each digit on the board, index 1..size. */
  digitCounts() {
    const counts = new Array(this.geo.size + 1).fill(0);
    for (const c of this.state.cells) if (c.value) counts[c.value]++;
    return counts;
  }

  input(cell, digit, { toggle = true } = {}) {
    if (!this.playing || !Number.isInteger(digit) || digit < 1 || digit > this.geo.size) return null;
    const c = this.state.cells[cell];
    if (!c || c.given) return null;
    const bit = 1 << (digit - 1);
    const next = new Map();
    if (this.notesMode) {
      if (c.value) return null;
      next.set(cell, { ...c, notes: c.notes ^ bit });
    } else if (c.value === digit) {
      if (!toggle) return null;
      next.set(cell, { ...c, value: 0, notes: 0 });
    } else {
      next.set(cell, { ...c, value: digit, notes: 0 });
      if (this.settings().autoRemoveNotes) {
        for (const p of this.geo.PEERS[cell]) {
          const pc = this.state.cells[p];
          if (!pc.value && pc.notes & bit) next.set(p, { ...pc, notes: pc.notes & ~bit });
        }
      }
    }
    return this.#commit(next);
  }

  erase(cell) {
    if (!this.playing) return null;
    const c = this.state.cells[cell];
    if (!c || c.given) return null;
    if (c.value) return this.#commit(new Map([[cell, { ...c, value: 0, notes: 0 }]]));
    if (c.notes) return this.#commit(new Map([[cell, { ...c, notes: 0 }]]));
    return null;
  }

  /** Explicit add/remove across empty cells, recorded as one undo transaction. */
  editNotes(cells, digit, action = 'add') {
    if (!this.playing || !Number.isInteger(digit) || digit < 1 || digit > this.geo.size || !['add', 'remove'].includes(action)) return null;
    const bit = 1 << (digit - 1), next = new Map();
    for (const cell of new Set(cells)) {
      const c = this.state.cells[cell];
      if (!Number.isInteger(cell) || !c || c.given || c.value) continue;
      next.set(cell, { ...c, notes: action === 'add' ? c.notes | bit : c.notes & ~bit });
    }
    return this.#commit(next);
  }

  fillCandidates({ replace = false } = {}) {
    if (!this.playing) return null;
    const all = (1 << this.geo.size) - 1;
    const next = new Map();
    this.state.cells.forEach((c, i) => {
      if (c.given || c.value || (!replace && c.notes)) return;
      const notes = all & ~this.peerMask(i);
      next.set(i, { ...c, notes });
    });
    return this.#commit(next);
  }

  undo() { return this.#step(this.state.history, this.state.redo, 'before', 'undo'); }
  redo() { return this.#step(this.state.redo, this.state.history, 'after', 'redo'); }

  #step(from, to, side, kind) {
    if (!this.playing || from.length === 0) return null;
    const move = from.pop();
    for (const ch of move.changes) this.state.cells[ch.cell] = copyCell(ch[side]);
    to.push(move);
    this.#after(move, kind, false);
    return move;
  }

  #commit(next) {
    const changes = [];
    for (const [cell, after] of [...next].sort((a, b) => a[0] - b[0])) {
      const before = this.state.cells[cell];
      if (sameCell(before, after)) continue;
      changes.push({ cell, before: copyCell(before), after: copyCell(after) });
    }
    if (changes.length === 0) return null;
    const move = { changes, at: this.now() };
    for (const ch of changes) this.state.cells[ch.cell] = copyCell(ch.after);
    this.state.history.push(move);
    this.state.redo = [];
    const first = !this.state.firstMoveMade;
    this.state.firstMoveMade = true;
    this.#after(move, 'apply', first);
    return move;
  }

  #after(move, kind, first) {
    emit(this.bus, 'game:changed', { move, kind, first });
    const cells = this.state.cells;
    if (cells.some((c) => c.value === 0)) return;
    const { puzzle } = this.state;
    if (cells.every((c, i) => String(c.value) === puzzle.solution[i])) {
      this.state.status = 'solved';
      this.state.endedAt = this.now();
      emit(this.bus, 'game:solved', { puzzleId: puzzle.id, stars: puzzle.stars, source: puzzle.source });
    } else {
      emit(this.bus, 'game:fullButWrong', { puzzleId: puzzle.id });
    }
  }
}

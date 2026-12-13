// Game state, moves, undo/redo and completion (README "game.js"). No DOM; testable in Node.
import { makeGeometry, SHAPE_9x9 } from './engine/shapes.js';
import { emit } from './events.js';
import { normaliseAssistance } from './assistance.js';
import { currentHint, valuesOf, HINT_VERSION } from './hint-state.js';
import {newSessionId,legacySessionId,normaliseActiveTime} from './session-state.js';

import { normaliseNotation, annotationAt, setAnnotation, MARKS } from './notation.js';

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
    status: 'playing', startedAt: now, lastPlayedAt: now, firstMoveMade: false, solutionSeen: false,
    assistance: normaliseAssistance(null, true), hintProgress: null,
    sessionId:newSessionId(),activeTime:normaliseActiveTime(null,true),paused:false,
  };
}

/**
 * Wraps one GameState. Methods are synchronous; events go to `bus`.
 * `settings()` returns the current settings (autoRemoveNotes is read per move).
 */
export class Game {
  constructor(state, { bus, settings = () => ({ autoRemoveNotes: true }), now = () => Date.now() } = {}) {
    state.annotations = normaliseNotation(state.annotations, state.cells);
    this.state = state;
    state.assistance = normaliseAssistance(state.assistance);
    state.sessionId??=legacySessionId(state);state.activeTime=normaliseActiveTime(state.activeTime);state.paused=Boolean(state.paused);
    this.bus = bus ?? new EventTarget();
    this.settings = settings;
    this.now = now;
    this.notesMode = false;
    this.geo = makeGeometry(shapeById(state.puzzle.shape));
  }

  get playing() { return this.state.status === 'playing'; }

  setNotesMode(on) { this.notesMode = Boolean(on); }

  /** The player looked at the solution: the game no longer counts as completed in Statistics. */
  markSolutionSeen() { this.state.solutionSeen = true; this.recordAssistance('solutionReveals'); }

  recordAssistance(kind) {
    if (!this.playing || !['hintRequests','hintsApplied','checks','immediateChecks','solutionReveals'].includes(kind)) return;
    this.state.assistance[kind]++;
  }

  applyHint(result) {
    if (!this.playing || typeof this.state.puzzle.solution!=='string' || !currentHint(this.state,result) || result.status !== 'hint') return null;
    const placements=result.placements, eliminations=result.eliminations;
    if (!Array.isArray(placements)||!Array.isArray(eliminations)||placements.length>1||(!placements.length&&!eliminations.length)) return null;
    const valid=({cell,digit})=>Number.isInteger(cell)&&cell>=0&&cell<this.geo.cellCount&&Number.isInteger(digit)&&digit>=1&&digit<=this.geo.size&&!this.state.cells[cell].given&&!this.state.cells[cell].value;
    if (![...placements,...eliminations].every(valid)||placements.some(e=>Number(this.state.puzzle.solution[e.cell])!==e.digit)||eliminations.some(e=>Number(this.state.puzzle.solution[e.cell])===e.digit)) return null;
    let next=new Map(), progress=null;
    if (placements.length) next=this.#placement(placements[0].cell,placements[0].digit);
    else {
      if (!Number.isInteger(result.progressUsed)||result.progressUsed<0||result.progressUsed>729) return null;
      for (const {cell,digit} of eliminations) {
        const c=next.get(cell)??this.state.cells[cell], mask=result.notesAfter?.[cell];
        if (!Number.isInteger(mask)||mask<0||mask>this.geo.all||(mask&(1<<(digit-1)))) return null;
        next.set(cell,{...c,notes:(c.notes||mask)&~(1<<(digit-1))});
      }
      progress={version:HINT_VERSION,values:valuesOf(this.state),steps:result.progressUsed+1};
    }
    // Assistance is historical usage, so undo reverses the move but not its usage count.
    this.recordAssistance('hintsApplied');
    return this.#commit(next,{progress});
  }

  #placement(cell,digit) {
    const c=this.state.cells[cell], bit=1<<(digit-1), next=new Map([[cell,{...c,value:digit,notes:0}]]);
    if (this.settings().autoRemoveNotes) for (const p of this.geo.PEERS[cell]) {
      const pc=this.state.cells[p];
      if (!pc.value&&(pc.notes&bit)) next.set(p,{...pc,notes:pc.notes&~bit});
    }
    return next;
  }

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
      return this.#commit(this.#placement(cell,digit));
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

  /** One layer per transaction; annotations never alter digits or legacy notes. */
  editAnnotations(cells, layer, digit, action = 'toggle') {
    if (!this.playing || !['corner','centre','mark'].includes(layer) || !['add','remove','toggle','clear'].includes(action)) return null;
    if (action!=='clear' && (!Number.isInteger(digit) || digit < (layer==='mark'?0:1) || digit > (layer==='mark'?MARKS.length-1:9))) return null;
    const annotations=structuredClone(this.state.annotations);
    for (const cell of new Set(cells)) {
      const c=this.state.cells[cell];
      if (!Number.isInteger(cell)||!c||c.given||(layer!=='mark'&&c.value)) continue;
      const a={...annotationAt(this.state,cell)}, bit=1<<(digit-1);
      a[layer]=action==='clear'?0:layer==='mark'?digit:action==='add'?a[layer]|bit:action==='remove'?a[layer]&~bit:a[layer]^bit;
      setAnnotation(annotations,cell,a);
    }
    return this.#commit(new Map(),{annotations});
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
    if ('annotationsBefore' in move) this.state.annotations=normaliseNotation(side==='before'?move.annotationsBefore:move.annotationsAfter,this.state.cells);
    if ('hintProgressBefore' in move) this.state.hintProgress=structuredClone(side==='before'?move.hintProgressBefore:move.hintProgressAfter);
    else if (move.changes.some(ch=>ch.before.value!==ch.after.value)) this.state.hintProgress=null;
    to.push(move);
    this.#after(move, kind, false);
    return move;
  }

  #commit(next, { progress, annotations } = {}) {
    const changes = [];
    for (const [cell, after] of [...next].sort((a, b) => a[0] - b[0])) {
      const before = this.state.cells[cell];
      if (sameCell(before, after)) continue;
      changes.push({ cell, before: copyCell(before), after: copyCell(after) });
    }
    const beforeAnnotations=this.state.annotations;
    // Placement clears only the target's digit annotations, retaining its mark.
    const afterAnnotations=annotations ?? structuredClone(beforeAnnotations);
    for (const ch of changes) if (ch.after.value && ch.before.value!==ch.after.value) {
      setAnnotation(afterAnnotations,ch.cell,{...annotationAt({annotations:afterAnnotations},ch.cell),corner:0,centre:0});
    }
    const annotationsChanged=JSON.stringify(beforeAnnotations)!==JSON.stringify(afterAnnotations);
    const beforeProgress=this.state.hintProgress??null;
    const afterProgress=progress!==undefined?progress:changes.some(ch=>ch.before.value!==ch.after.value)?null:beforeProgress;
    const progressChanged=JSON.stringify(beforeProgress)!==JSON.stringify(afterProgress);
    if (changes.length === 0 && !progressChanged && !annotationsChanged) return null;
    const move = { changes, at: this.now() };
    if (annotationsChanged) {
      move.annotationsBefore=structuredClone(beforeAnnotations);move.annotationsAfter=structuredClone(afterAnnotations);
      this.state.annotations=afterAnnotations;
    }
    if (progressChanged) {
      move.hintProgressBefore=structuredClone(beforeProgress);move.hintProgressAfter=structuredClone(afterProgress);
      this.state.hintProgress=structuredClone(afterProgress);
    }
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

// Grid representation (engine spec §2.2–2.4). Geometry comes from shapes.js.
import { GEO_9x9, SHAPE_9x9, makeGeometry } from './shapes.js';

// Lookup tables for 9-bit masks (enough for every shape up to 9×9).
const TABLE_SIZE = 512;
const POPCOUNT = new Uint8Array(TABLE_SIZE);
const LOWEST = new Uint8Array(TABLE_SIZE); // lowest digit (1-based), 0 for empty mask
const DIGITS = [];
for (let m = 0; m < TABLE_SIZE; m++) {
  const digits = [];
  for (let d = 1; d <= 9; d++) if (m & (1 << (d - 1))) digits.push(d);
  POPCOUNT[m] = digits.length;
  LOWEST[m] = digits.length ? digits[0] : 0;
  DIGITS.push(Object.freeze(digits));
}

export const bit = (digit) => 1 << (digit - 1);
export const popcount = (mask) => POPCOUNT[mask];
export const lowestDigit = (mask) => LOWEST[mask];
export const digitsOf = (mask) => DIGITS[mask];

export class InvalidPuzzleError extends Error {
  constructor(reason) {
    super(`Invalid puzzle: ${reason}`);
    this.name = 'InvalidPuzzleError';
    this.reason = reason;
  }
}

/** Empty GridState for a geometry. */
export function createState(geo = GEO_9x9) {
  return {
    geo,
    values: new Uint8Array(geo.cellCount),
    cands: new Uint16Array(geo.cellCount),
    givens: new Uint8Array(geo.cellCount),
  };
}

/**
 * Parse a givens string. `1..N` are digits; `0` or `.` are empty; whitespace is ignored.
 * Throws InvalidPuzzleError for a wrong length or character.
 */
export function fromString(s, shape = SHAPE_9x9) {
  const geo = makeGeometry(shape);
  const str = String(s).replace(/\s+/g, '');
  if (str.length !== geo.cellCount) {
    throw new InvalidPuzzleError(`expected ${geo.cellCount} characters, found ${str.length}`);
  }
  const state = createState(geo);
  for (let i = 0; i < geo.cellCount; i++) {
    const ch = str[i];
    if (ch === '0' || ch === '.') continue;
    const d = ch.charCodeAt(0) - 48;
    if (d < 1 || d > geo.size) {
      throw new InvalidPuzzleError(`character '${ch}' at position ${i + 1} is not 1..${geo.size}, 0 or .`);
    }
    state.values[i] = d;
    state.givens[i] = 1;
  }
  computeCandidates(state);
  return state;
}

/** `N*N` characters, `.` for empty cells. */
export function toString(state) {
  let out = '';
  for (const v of state.values) out += v === 0 ? '.' : String(v);
  return out;
}

/** Values array to a digit string with a chosen empty character. */
export function valuesToString(values, empty = '.') {
  let out = '';
  for (const v of values) out += v === 0 ? empty : String(v);
  return out;
}

export function place(state, cell, digit) {
  const { PEERS } = state.geo;
  state.values[cell] = digit;
  state.cands[cell] = 0;
  const clear = ~bit(digit);
  for (const p of PEERS[cell]) state.cands[p] &= clear;
}

export function eliminate(state, cell, digit) {
  state.cands[cell] &= ~bit(digit);
}

/** Rebuild every candidate mask from the placed values. */
export function computeCandidates(state) {
  const { cellCount, PEERS, all } = state.geo;
  const { values, cands } = state;
  for (let i = 0; i < cellCount; i++) {
    if (values[i] !== 0) {
      cands[i] = 0;
      continue;
    }
    let used = 0;
    for (const p of PEERS[i]) if (values[p] !== 0) used |= bit(values[p]);
    cands[i] = all & ~used;
  }
}

/**
 * True if the state cannot lead to a solution: an empty cell without candidates,
 * a unit with a digit placed twice, or a unit with no place left for a missing digit.
 */
export function isContradiction(state) {
  const { cellCount, UNITS, all } = state.geo;
  const { values, cands } = state;
  for (let i = 0; i < cellCount; i++) if (values[i] === 0 && cands[i] === 0) return true;
  for (const unit of UNITS) {
    let placed = 0;
    let possible = 0;
    for (const c of unit) {
      const v = values[c];
      if (v !== 0) {
        const b = bit(v);
        if (placed & b) return true;
        placed |= b;
      } else {
        possible |= cands[c];
      }
    }
    if ((placed | possible) !== all) return true;
  }
  return false;
}

/** True if every cell is filled and every unit holds each digit once. */
export function isSolvedGrid(values, geo = GEO_9x9) {
  if (values.length !== geo.cellCount) return false;
  for (const unit of geo.UNITS) {
    let seen = 0;
    for (const c of unit) {
      const v = values[c];
      if (v < 1 || v > geo.size) return false;
      seen |= bit(v);
    }
    if (seen !== geo.all) return false;
  }
  return true;
}

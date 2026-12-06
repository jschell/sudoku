// Puzzle strings: normalising, the local checks of puzzle-string validation (README steps 1–4),
// and puzzle links '#p=<givens>' with 0 for empty cells.
import { SHAPE_9x9, SHAPE_6x6, SHAPE_4x4, makeGeometry } from './engine/shapes.js';

const SHAPE_BY_LENGTH = new Map([SHAPE_4x4, SHAPE_6x6, SHAPE_9x9].map((s) => [makeGeometry(s).cellCount, s]));
/** Shapes offered in this version. */
export const OFFERED_SHAPES = new Set([SHAPE_9x9.id]);

/** Strip ignored characters and map empty-cell characters to 0. */
export function normalisePuzzleString(input) {
  return String(input).replace(/[\s|+]/g, '').replace(/[.\-_]/g, '0');
}

export const shapeFromLength = (n) => SHAPE_BY_LENGTH.get(n) ?? null;

const UNIT_NAMES = ['row', 'column', 'box'];

/**
 * Steps 1–4 of puzzle-string validation, on the main thread.
 * Returns { ok: true, givens ('.' for empty), shape } or { ok: false, message }.
 */
export function checkPuzzleString(input) {
  const s = normalisePuzzleString(input);
  const shape = shapeFromLength(s.length);
  const nine = makeGeometry(SHAPE_9x9).cellCount;
  if (!shape) return { ok: false, message: `This puzzle isn’t ${nine} digits long (found ${s.length}).` };
  const geo = makeGeometry(shape);
  if (!new RegExp(`^[0-${geo.size}]+$`).test(s)) {
    const bad = [...s].find((ch) => !(ch >= '0' && ch <= String(geo.size)));
    return { ok: false, message: `This puzzle has a character that isn’t a digit or an empty cell (“${bad}”).` };
  }
  if (!OFFERED_SHAPES.has(shape.id)) return { ok: false, message: 'Only 9×9 puzzles are supported in this version.' };
  for (let u = 0; u < geo.unitCount; u++) {
    const seen = new Set();
    for (const c of geo.UNITS[u]) {
      const ch = s[c];
      if (ch === '0') continue;
      if (seen.has(ch)) {
        const kind = Math.floor(u / geo.size);
        return { ok: false, message: `This puzzle repeats a digit in ${UNIT_NAMES[kind]} ${(u % geo.size) + 1}.` };
      }
      seen.add(ch);
    }
  }
  return { ok: true, givens: s.replace(/0/g, '.'), shape };
}

/** Message for the worker's invalid reasons (steps 5). */
export function invalidMessage(reason) {
  return reason === 'no-solution' ? 'This puzzle has no solution.'
    : reason === 'multiple-solutions' ? 'This puzzle has more than one solution.'
      : 'This puzzle could not be read.';
}

/** '<origin><path>#p=<givens with 0>' */
export function buildLink(givens, base) {
  return `${base}#p=${givens.replace(/\./g, '0')}`;
}

/**
 * The fragment that names a game: '#p=<givens>' plus '&e=<entries>' when the player has placed
 * digits. Entries are one character per cell: the player's digit, or 0 (givens are 0 here too).
 * The address bar shows it while a game is on screen, so "Open in browser" or sharing the page
 * carries the same puzzle and digits.
 */
export function gameHash(state) {
  const p = `#p=${state.puzzle.givens.replace(/\./g, '0')}`;
  const e = state.cells.map((c) => (c.given || !c.value ? '0' : String(c.value))).join('');
  return /[1-9]/.test(e) ? `${p}&e=${e}` : p;
}

/** The e= value of a location hash (the player's digits), or null. */
export function entriesFromHash(hash) {
  const m = /^#(?:.*&)?e=([0-9]*)(?:&|$)/.exec(hash ?? '');
  return m ? m[1] : null;
}

/** The p= value of a location hash, or null. */
export function linkFromHash(hash) {
  const m = /^#(?:.*&)?p=([^&]*)/.exec(hash ?? '');
  return m ? decodeURIComponent(m[1]) : null;
}

/** The value of a #c= (puzzle code) fragment, or null. */
export function codeFromHash(hash) {
  const m = /^#(?:.*&)?c=([^&]*)/.exec(hash ?? '');
  return m ? decodeURIComponent(m[1]) : null;
}

/** Text pasted into Enter a puzzle may be a whole link: return its #p= or #c= value, else the text. */
export function unwrapLink(text) {
  const i = String(text).indexOf('#');
  if (i < 0) return String(text);
  const hash = String(text).slice(i).trim();
  return linkFromHash(hash) ?? codeFromHash(hash) ?? String(text);
}

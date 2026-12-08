// Puzzle codes (README "Puzzle codes"): a short, typeable name for a puzzle, printed on the sheet
// and accepted by Enter a puzzle and #c= links. Crockford base 32 with a Luhn mod 32 check symbol.
// Single-symbol substitutions are detected after normalization. Adjacent 0/Z swaps
// can pass the checksum; retain this format for compatibility with printed codes.
//   P + 12 + check: a pack puzzle and a transform (pack, shuffled and daily puzzles)
//   G + 10 + check: an engine version, a star level and a 40-bit generator seed (generated puzzles)
// Linked and imported puzzles have no code; their link (and QR code) carries the givens.
import { randomTransform, dailyChoice, identityTransform } from './engine/transforms.js';
import { rngFromString } from './engine/prng.js';

export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const N = ALPHABET.length;
const BOX = 3; // 9×9 only: band, row-in-band, stack and column-in-stack orders are permutations of 3
const PERM3 = 6; // 3!
const DIGITS = 9;
const FACT9 = 362880; // 9!
// Mixed-radix layouts, most significant first. Radices must not change: printed codes depend on them.
const PACK_RADICES = [8, 8192, FACT9, PERM3, PERM3, PERM3, PERM3, PERM3, PERM3, PERM3, PERM3, 2];
const PACK_LEN = 12;
const GEN_RADICES = [32, 8, 2 ** 40];
const GEN_LEN = 10;
const GEN_SEED = /^g(\d+)-([1-5])-([0-9a-f]{10})$/;

/** Generator seed for a generated puzzle that can be named by a code. */
export const genSeed = (engine, stars, hex) => `g${engine}-${stars}-${hex}`;

// ---- permutation ranks (Lehmer code) ----
function rankPerm(p) {
  const rest = [...p].sort((a, b) => a - b);
  let r = 0;
  for (const v of p) {
    const i = rest.indexOf(v);
    r = r * rest.length + i;
    rest.splice(i, 1);
  }
  return r;
}
function unrankPerm(r, n) {
  const rest = Array.from({ length: n }, (_, i) => i);
  const radices = rest.map((_, i) => n - i);
  const idx = [];
  for (let k = n - 1; k >= 0; k--) { idx[k] = r % radices[k]; r = Math.floor(r / radices[k]); }
  return idx.map((i) => rest.splice(i, 1)[0]);
}

// ---- symbols ----
function luhnCheck(symbols) {
  let factor = 2, sum = 0;
  for (let i = symbols.length - 1; i >= 0; i--) {
    let a = factor * symbols[i];
    factor = factor === 2 ? 1 : 2;
    a = Math.floor(a / N) + (a % N);
    sum += a;
  }
  return (N - (sum % N)) % N;
}
function toSymbols(value, len) {
  const out = [];
  for (let i = 0; i < len; i++) { out.unshift(Number(value % BigInt(N))); value /= BigInt(N); }
  if (value !== 0n) throw new RangeError('value does not fit');
  return out;
}
function pack(fields, radices) {
  return fields.reduce((acc, f, i) => {
    if (!Number.isInteger(f) || f < 0 || f >= radices[i]) throw new RangeError(`field ${i} out of range`);
    return acc * BigInt(radices[i]) + BigInt(f);
  }, 0n);
}
function unpack(value, radices) {
  const out = [];
  for (let i = radices.length - 1; i >= 0; i--) { out[i] = Number(value % BigInt(radices[i])); value /= BigInt(radices[i]); }
  return value === 0n ? out : null;
}
function finish(kind, payload) {
  const syms = [ALPHABET.indexOf(kind), ...payload];
  const all = [...syms, luhnCheck(syms)].map((s) => ALPHABET[s]).join('');
  return all.match(/.{1,4}/g).join('-');
}

// ---- encode ----
export function encodePackCode({ packVersion, index, transform: t }) {
  const fields = [
    packVersion - 1, index, rankPerm(t.digitMap.map((d) => d - 1)),
    rankPerm(t.bandOrder), ...t.rowOrder.map(rankPerm), rankPerm(t.stackOrder), ...t.colOrder.map(rankPerm), t.transpose ? 1 : 0,
  ];
  return finish('P', toSymbols(pack(fields, PACK_RADICES), PACK_LEN));
}

export function encodeGenCode({ engine, stars, hex }) {
  return finish('G', toSymbols(pack([engine - 1, stars - 1, parseInt(hex, 16)], GEN_RADICES), GEN_LEN));
}

// ---- decode ----
/** Uppercase, drop spaces and dashes, read O as 0 and I/L as 1. */
export function normaliseCode(input) {
  return String(input).toUpperCase().replace(/[\s-]+/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

/** Canonical display form: uppercase, groups of four joined by dashes. */
export const formatCode = (input) => normaliseCode(input).match(/.{1,4}/g)?.join('-') ?? '';

/** True if the text looks like a code rather than a digit string. */
export const looksLikeCode = (text) => /^[PG]/i.test(String(text).trim()) && /[A-Z]/i.test(String(text).slice(1));

const BAD = 'This puzzle code isn’t right. Check it for typos.';

/**
 * { ok: true, kind: 'pack', packVersion, index, transform } |
 * { ok: true, kind: 'gen', engine, stars, seed } | { ok: false, message }
 */
export function decodeCode(input) {
  const s = normaliseCode(input);
  const kind = s[0];
  const len = kind === 'P' ? PACK_LEN : kind === 'G' ? GEN_LEN : -1;
  if (len < 0 || s.length !== len + 2 || [...s].some((ch) => !ALPHABET.includes(ch))) return { ok: false, message: BAD };
  const syms = [...s].map((ch) => ALPHABET.indexOf(ch));
  if (luhnCheck(syms.slice(0, -1)) !== syms.at(-1)) return { ok: false, message: BAD };
  const value = syms.slice(1, -1).reduce((acc, v) => acc * BigInt(N) + BigInt(v), 0n);
  if (kind === 'G') {
    const f = unpack(value, GEN_RADICES);
    if (!f || f[1] > 4) return { ok: false, message: BAD };
    const hex = f[2].toString(16).padStart(10, '0');
    return { ok: true, kind: 'gen', engine: f[0] + 1, stars: f[1] + 1, seed: genSeed(f[0] + 1, f[1] + 1, hex) };
  }
  const f = unpack(value, PACK_RADICES);
  if (!f) return { ok: false, message: BAD };
  const [v, index, digits, band, r0, r1, r2, stack, c0, c1, c2, tr] = f;
  const transform = {
    digitMap: unrankPerm(digits, DIGITS).map((d) => d + 1),
    bandOrder: unrankPerm(band, BOX), rowOrder: [r0, r1, r2].map((r) => unrankPerm(r, BOX)),
    stackOrder: unrankPerm(stack, BOX), colOrder: [c0, c1, c2].map((r) => unrankPerm(r, BOX)),
    transpose: tr === 1,
  };
  return { ok: true, kind: 'pack', packVersion: v + 1, index, transform };
}

// ---- the code of a Puzzle record ----
const packRef = (id) => {
  const m = /^p(\d+)-(\d+)(?:~|$)/.exec(id ?? '');
  return m ? { packVersion: Number(m[1]), index: Number(m[2]) - 1 } : null;
};

/**
 * The code for a Puzzle, or null (linked and imported puzzles, generated puzzles from before
 * codes existed, and anything not 9×9). Uses puzzle.code when set (puzzles started from a code).
 */
export function codeFor(puzzle, pack) {
  if (puzzle.code) return puzzle.code;
  if (puzzle.shape !== '9x9') return null;
  try {
    if (puzzle.source === 'generated') {
      const m = GEN_SEED.exec(puzzle.seed ?? '');
      return m ? encodeGenCode({ engine: Number(m[1]), stars: Number(m[2]), hex: m[3] }) : null;
    }
    if (puzzle.source === 'daily' && puzzle.dailyDate && pack) {
      const original = packRef(puzzle.id);
      if (pack.header && original?.packVersion !== pack.header.packVersion) return null;
      if (puzzle.transform && original) return encodePackCode({ ...original, transform: puzzle.transform });
      const count = pack.header?.counts?.[puzzle.stars - 1];
      if (original && count > 0) return encodePackCode({ ...original, transform: dailyChoice(puzzle.dailyDate, puzzle.stars, count).transform });
      const level = pack.puzzles.filter((p) => p.stars === puzzle.stars);
      const { index, transform } = dailyChoice(puzzle.dailyDate, puzzle.stars, level.length);
      const base = level[index];
      const baseRef = packRef(base?.id);
      return baseRef ? encodePackCode({ ...baseRef, transform }) : null;
    }
    const ref = packRef(puzzle.id);
    if (!ref) return null;
    if (puzzle.source === 'pack') return encodePackCode({ ...ref, transform: identityTransform() });
    if (puzzle.source === 'shuffled' && puzzle.seed?.startsWith('xf:')) {
      return encodePackCode({ ...ref, transform: randomTransform(rngFromString(puzzle.seed)) });
    }
  } catch { /* fields out of range: no code */ }
  return null;
}

// Pack file format (engine spec §9.1). Parsed by the app on load; written by tools/build-pack.mjs.
//
//   #sudoku-pack v1 shape=9x9 engine=<n> created=<ISO date> counts=<c1>,<c2>,...
//   <givens> <stars> <maxScore tenths> <effort tenths>
//
// Puzzle ids are 'p1-' + the 1-based index of the puzzle line (the header is not counted).
import { SHAPE_9x9, makeGeometry } from './shapes.js';

export const PACK_FORMAT_VERSION = 1;

export class PackFormatError extends Error {
  constructor(message) {
    super(`Invalid pack: ${message}`);
    this.name = 'PackFormatError';
  }
}

const SHAPES = { [SHAPE_9x9.id]: SHAPE_9x9 };

export function packId(index, version = PACK_FORMAT_VERSION) {
  return `p${version}-${index + 1}`;
}

/** Header fields -> header line. */
export function headerLine({ shape = SHAPE_9x9.id, engine, created, counts, packVersion = 1 }) {
  return `#sudoku-pack v${PACK_FORMAT_VERSION} shape=${shape}${packVersion === 1 ? '' : ` pack=${packVersion}`} engine=${engine} created=${created} counts=${counts.join(',')}`;
}

/** Parse only the header line (the app reads it first, spec §9.1). */
export function parseHeader(line) {
  const m = /^#sudoku-pack v(\d+)((?: \w+=\S+)*)\s*$/.exec(line ?? '');
  if (!m) throw new PackFormatError('missing #sudoku-pack header');
  const version = Number(m[1]);
  if (version !== PACK_FORMAT_VERSION) throw new PackFormatError(`unsupported version v${version}`);
  const fields = Object.fromEntries(m[2].trim().split(' ').filter(Boolean).map((kv) => kv.split('=')));
  if (!SHAPES[fields.shape]) throw new PackFormatError(`unsupported shape '${fields.shape}'`);
  const counts = (fields.counts ?? '').split(',').map(Number);
  if (counts.length === 0 || counts.some((c) => !Number.isInteger(c) || c < 0)) throw new PackFormatError('bad counts');
  const engine = Number(fields.engine);
  if (!Number.isInteger(engine)) throw new PackFormatError('bad engine version');
  const packVersion = fields.pack === undefined ? 1 : Number(fields.pack);
  if (!Number.isInteger(packVersion) || packVersion < 1 || packVersion > 8) throw new PackFormatError('bad pack identity');
  return { version, packVersion, shape: fields.shape, engine, created: fields.created ?? null, counts };
}

/**
 * Parse a pack. Returns { header, puzzles: [{ id, givens, stars, maxScore, effort }] }.
 * Checks line format and that the per-level counts match the header; it does not solve.
 */
export function parsePack(text) {
  const lines = text.split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  const header = parseHeader(lines[0]);
  const geo = makeGeometry(SHAPES[header.shape]);
  const re = new RegExp(`^([1-${geo.size}.]{${geo.cellCount}}) ([1-9]\\d*) (\\d+) (\\d+)$`);
  const puzzles = [];
  const seen = header.counts.map(() => 0);
  for (let i = 1; i < lines.length; i++) {
    const m = re.exec(lines[i]);
    if (!m) throw new PackFormatError(`line ${i + 1} is malformed`);
    const stars = Number(m[2]);
    if (stars > header.counts.length) throw new PackFormatError(`line ${i + 1}: stars ${stars} out of range`);
    seen[stars - 1]++;
    puzzles.push({ id: packId(puzzles.length, header.packVersion), givens: m[1], stars, maxScore: Number(m[3]), effort: Number(m[4]) });
  }
  header.counts.forEach((c, k) => {
    if (seen[k] !== c) throw new PackFormatError(`header says ${c} puzzles at ${k + 1}★, found ${seen[k]}`);
  });
  return { header, puzzles };
}

/** Sort order of a pack: stars, then effort, then givens (so the file is deterministic). */
export function comparePackPuzzles(a, b) {
  return a.stars - b.stars || a.effort - b.effort || (a.givens < b.givens ? -1 : a.givens > b.givens ? 1 : 0);
}

/** Serialise a pack; puzzles are sorted, counts derived from them. */
export function serializePack({ engine, created, puzzles, levels = 5, shape = SHAPE_9x9.id, packVersion = 1 }) {
  const sorted = [...puzzles].sort(comparePackPuzzles);
  const counts = Array.from({ length: levels }, (_, k) => sorted.filter((p) => p.stars === k + 1).length);
  const body = sorted.map((p) => `${p.givens} ${p.stars} ${p.maxScore} ${p.effort}`);
  return [headerLine({ shape, engine, created, counts, packVersion }), ...body].join('\n') + '\n';
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodePackCode, encodeGenCode, decodeCode, normaliseCode, looksLikeCode, codeFor, genSeed, ALPHABET } from '../js/code.js';
import { randomTransform, identityTransform, applyTransform, transformId, dailyChoice } from '../js/engine/transforms.js';
import { rngFromString } from '../js/engine/prng.js';
import { encodeQR, qrSvg } from '../js/qr.js';

test('pack codes round-trip index and transform, and look like P###-####-####-##', () => {
  for (let k = 0; k < 200; k++) {
    const t = randomTransform(rngFromString(`code-test:${k}`));
    const index = (k * 37) % 8192;
    const code = encodePackCode({ packVersion: 1 + (k % 8), index, transform: t });
    assert.match(code, /^P[0-9A-Z]{3}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{2}$/);
    const d = decodeCode(code);
    assert.equal(d.ok, true);
    assert.deepEqual({ v: d.packVersion, i: d.index, t: d.transform }, { v: 1 + (k % 8), i: index, t });
  }
});

test('generated codes round-trip engine, stars and seed', () => {
  const hexes = ['0000000000', 'ffffffffff', 'a1b2c3d4e5'];
  for (const hex of hexes) for (const stars of [1, 3, 5]) {
    const code = encodeGenCode({ engine: 2, stars, hex });
    assert.match(code, /^G[0-9A-Z]{3}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    assert.deepEqual(decodeCode(code), { ok: true, kind: 'gen', engine: 2, stars, seed: genSeed(2, stars, hex) });
  }
});

test('typing slips: case, spacing and O/I/L are forgiven; any single wrong symbol is caught', () => {
  const code = encodePackCode({ packVersion: 1, index: 1003, transform: randomTransform(rngFromString('x')) });
  const sloppy = code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l');
  assert.deepEqual(decodeCode(sloppy), decodeCode(code));
  const plain = normaliseCode(code);
  for (let i = 1; i < plain.length; i++) {
    for (const ch of ALPHABET) {
      if (ch === plain[i]) continue;
      const typo = plain.slice(0, i) + ch + plain.slice(i + 1);
      assert.equal(decodeCode(typo).ok, false, typo);
    }
  }
  // This fixture's adjacent swaps are caught; 0/Z is a known Luhn exception.
  for (let i = 1; i + 1 < plain.length; i++) {
    if (plain[i] === plain[i + 1]) continue;
    const swapped = plain.slice(0, i) + plain[i + 1] + plain[i] + plain.slice(i + 2);
    assert.equal(decodeCode(swapped).ok, false, swapped);
  }
  assert.equal(decodeCode('P12').ok, false);
  assert.equal(decodeCode('X' + plain.slice(1)).ok, false);
});

test('legacy Luhn codes retain the documented 0/Z adjacent-swap limitation', () => {
  const original = decodeCode('G0S0-0000-00ZD');
  const swapped = decodeCode('G0S0-0000-0Z0D');
  assert.equal(original.ok, true);
  assert.equal(swapped.ok, true);
  assert.notEqual(original.seed, swapped.seed);
  assert.equal(encodeGenCode({ engine: original.engine, stars: original.stars, hex: original.seed.split('-').at(-1) }), 'G0S0-0000-00ZD');
});

test('looksLikeCode tells codes from digit strings and links', () => {
  assert.equal(looksLikeCode('P3K7-Q2M9-XA3P-FD'), true);
  assert.equal(looksLikeCode(' g7k2 m9xa 3pfd'), true);
  assert.equal(looksLikeCode('530070000600195000'), false);
  assert.equal(looksLikeCode('53..7....6..195....'), false);
});

test('codeFor: pack, shuffled, daily and generated puzzles; none for links', () => {
  const t = randomTransform(rngFromString('xf:salt:4'));
  const shuffled = { id: transformId('p1-1004', t), shape: '9x9', source: 'shuffled', seed: 'xf:salt:4', stars: 2 };
  const d = decodeCode(codeFor(shuffled));
  assert.deepEqual([d.index, d.transform], [1003, t]);
  assert.deepEqual(decodeCode(codeFor({ id: 'p1-7', shape: '9x9', source: 'pack', seed: null })).transform, identityTransform());
  const gen = { id: 'g-1', shape: '9x9', source: 'generated', seed: genSeed(2, 3, '00000000ff') };
  assert.equal(decodeCode(codeFor(gen)).seed, gen.seed);
  assert.equal(codeFor({ ...gen, seed: 'gen:oldsalt:3:7' }), null);
  assert.equal(codeFor({ id: 'l-1', shape: '9x9', source: 'link', seed: null }), null);
  assert.equal(codeFor({ id: 'l-1', shape: '9x9', source: 'link', seed: null, code: 'GIVEN' }), 'GIVEN');
  // daily: recomputed from the date and the pack level
  const pack = { puzzles: Array.from({ length: 30 }, (_, i) => ({ id: `p1-${i + 1}`, stars: i < 10 ? 1 : 2, givens: '.'.repeat(81) })) };
  const { index, transform } = dailyChoice('2026-12-05', 2, 20);
  const daily = { id: 'x', shape: '9x9', source: 'daily', seed: 'daily:2026-12-05:2', dailyDate: '2026-12-05', stars: 2 };
  const dd = decodeCode(codeFor(daily, pack));
  assert.deepEqual([dd.index, dd.transform], [10 + index, transform]);
  assert.equal(codeFor(daily, null), null);
});

test('a decoded pack code rebuilds the same givens', () => {
  const base = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
  const t = randomTransform(rngFromString('rebuild'));
  const d = decodeCode(encodePackCode({ packVersion: 1, index: 0, transform: t }));
  assert.equal(applyTransform(d.transform, base), applyTransform(t, base));
});

test('QR: version chosen by length, fixed structure, deterministic', () => {
  const short = encodeQR('https://jschell.github.io/sudoku/');
  assert.equal(short.version, 3);
  assert.equal(short.size, 29);
  const link = encodeQR('https://jschell.github.io/sudoku/#p=' + '0'.repeat(81));
  assert.equal(link.version, 7);
  // finder pattern corners and the always-dark module
  for (const q of [short, link]) {
    const m = q.modules, n = q.size;
    assert.equal(m[0][0] && m[0][6] && m[6][0] && !m[1][1] && m[3][3], true);
    assert.equal(m[0][n - 1] && m[n - 1][0] && m[n - 8][8], true);
  }
  assert.deepEqual(encodeQR('same').modules, encodeQR('same').modules);
  assert.throws(() => encodeQR('x'.repeat(214)), RangeError);
  assert.match(qrSvg('a"b'), /^<svg [^>]*aria-label="QR code"/);
});

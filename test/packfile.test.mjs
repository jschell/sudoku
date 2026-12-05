import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePack, parseHeader, serializePack, headerLine, packId, PackFormatError } from '../js/engine/packfile.js';
import { generate } from '../js/engine/generator.js';
import { verifyPack } from '../tools/verify-pack.mjs';
import { ENGINE_VERSION } from '../js/engine/version.js';

const puzzles = [3, 1, 1].map((s, i) => {
  const p = generate(s, `pack-test:${i}`, { budgetMs: 30000 });
  return { givens: p.givens, stars: p.stars, maxScore: p.maxScore, effort: p.effort };
});

test('serialize → parse round trip, sorted, counts in header, ids by line', () => {
  const text = serializePack({ engine: ENGINE_VERSION, created: '2026-12-05', puzzles });
  const { header, puzzles: out } = parsePack(text);
  assert.deepEqual(header.counts, [2, 0, 1, 0, 0]);
  assert.equal(header.engine, ENGINE_VERSION);
  assert.equal(header.shape, '9x9');
  assert.deepEqual(out.map((p) => p.stars), [1, 1, 3]);
  assert.deepEqual(out.map((p) => p.id), ['p1-1', 'p1-2', 'p1-3']);
  assert.ok(out[0].effort <= out[1].effort);
  assert.equal(packId(2209), 'p1-2210');
  assert.deepEqual(verifyPack(text).errors, []);
});

test('header and body errors', () => {
  assert.throws(() => parseHeader('#sudoku-pack v2 shape=9x9 engine=1 created=x counts=1'), /unsupported version/);
  assert.throws(() => parseHeader('#sudoku-pack v1 shape=6x6 engine=1 created=x counts=1'), /unsupported shape/);
  assert.throws(() => parseHeader('hello'), PackFormatError);
  const h = headerLine({ engine: 1, created: 'x', counts: [1] });
  assert.throws(() => parsePack(`${h}\n`), /found 0/);
  assert.throws(() => parsePack(`${h}\nabc 1 1 1\n`), /line 2 is malformed/);
});

test('verifyPack flags wrong grades, duplicates, order and stale engine', () => {
  const text = serializePack({ engine: ENGINE_VERSION, created: 'x', puzzles });
  const lines = text.trimEnd().split('\n');
  const tampered = [lines[0], lines[1].replace(/ \d+$/, ' 1'), lines[2], lines[3]].join('\n');
  assert.match(verifyPack(tampered).errors.join(), /grades/);
  const dup = serializePack({ engine: ENGINE_VERSION, created: 'x', puzzles: [puzzles[1], puzzles[1]] });
  assert.match(verifyPack(dup).errors.join(), /duplicate/);
  const stale = serializePack({ engine: ENGINE_VERSION - 1, created: 'x', puzzles });
  assert.match(verifyPack(stale).errors.join(), /rebuild/);
});

test('bundled pack parses (full verification runs as its own CI step)', () => {
  const { header, puzzles: p } = parsePack(readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url), 'utf8'));
  assert.equal(header.engine, ENGINE_VERSION);
  assert.equal(p.length, header.counts.reduce((a, b) => a + b, 0));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { generateVersion, generateVersionAsync } from '../js/generate-version.js';
import { generate as legacyGenerate } from '../js/legacy/engine-v2/generator.js';
import { parsePack, serializePack } from '../js/engine/packfile.js';
import { createGameState, Game } from '../js/game.js';
import { openStore } from '../js/store.js';
import { dailyPuzzle } from '../js/daily.js';
import { codeFor, decodeCode, encodeGenCode } from '../js/code.js';
import { applyTransform } from '../js/engine/transforms.js';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
test('frozen engine 2 and pack 1 bytes remain unchanged', () => {
  const pinned = JSON.parse(readFileSync(new URL('./legacy-v2-sha256.json', import.meta.url)));
  for (const [path, expected] of Object.entries(pinned.engineFiles)) assert.equal(hash(readFileSync(new URL(`../js/legacy/engine-v2/${path}`, import.meta.url))), expected, path);
  assert.equal(hash(readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url))), pinned.packV1);
});

test('previously issued generated codes reproduce engine 2 puzzles, sync and worker paths', async () => {
  for (const stars of [1, 2, 3]) {
    const decoded = decodeCode(encodeGenCode({ engine: 2, stars, hex: '0123456789' }));
    const expected = legacyGenerate(stars, decoded.seed, { maxAttempts: 100000 });
    assert.deepEqual(generateVersion(stars, decoded.seed, { engineVersion: 2, maxAttempts: 100000 }), expected);
    assert.deepEqual((await generateVersionAsync(stars, decoded.seed, { engineVersion: 2, maxAttempts: 100000, yieldFn: async () => {} })).puzzle, expected);
  }
  assert.throws(() => generateVersion(1, 'g2-1-0123456789', { engineVersion: 3, maxAttempts: 1 }), /disagree/);
  assert.throws(() => generateVersion(1, 'x', { engineVersion: 99, maxAttempts: 1 }), /unsupported/);
});

test('format version and pack identity are distinct; old codes retain their puzzle', () => {
  const old = parsePack(readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url), 'utf8'));
  const p = old.puzzles[0];
  const changed = parsePack(serializePack({ packVersion: 2, engine: 3, created: 'test', puzzles: [{ ...p, givens: old.puzzles[1].givens }] }));
  assert.equal(changed.header.version, 1);
  assert.equal(changed.header.packVersion, 2);
  assert.equal(changed.puzzles[0].id, 'p2-1');
  const code = decodeCode(codeFor({ ...p, shape: '9x9', source: 'pack' }, old));
  assert.equal(code.packVersion, 1);
  assert.equal(applyTransform(code.transform, old.puzzles[code.index].givens), p.givens);
  assert.notEqual(changed.puzzles[0].givens, p.givens);
});

test('saved engine 2 games and pinned daily ratings survive an engine/pack update', async () => {
  const old = parsePack(readFileSync(new URL('../puzzles/pack-v1.txt', import.meta.url), 'utf8'));
  const store = await openStore({ indexedDB: null });
  const daily = await dailyPuzzle('2026-12-05', 2, { pack: old, store });
  const state = createGameState(daily, 123), game = new Game(state);
  const empty = state.cells.findIndex((c) => !c.given);
  game.input(empty, Number(daily.solution[empty]));
  store.scheduleSave(state); await store.flush();
  const restored = new Game(await store.loadCurrent());
  assert.equal(restored.state.puzzle.stars, daily.stars);
  restored.undo(); assert.equal(restored.state.cells[empty].value, 0);
  assert.deepEqual(await dailyPuzzle('2026-12-05', 2, { pack: { puzzles: [] }, store }), daily);
  assert.equal(decodeCode(codeFor(daily, old)).packVersion, 1);
  assert.equal(codeFor(daily, { header: { packVersion: 2 }, puzzles: [] }), null);
});

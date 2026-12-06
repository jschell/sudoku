import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePack } from '../js/engine/packfile.js';
import { grade } from '../js/engine/grader.js';
import { rngFromString } from '../js/engine/prng.js';
import { randomTransform, applyTransform } from '../js/engine/transforms.js';

test('two deterministic transforms of every new pack puzzle preserve its stars and score', () => {
  const pack = parsePack(readFileSync(new URL('../puzzles/pack-v2.txt', import.meta.url), 'utf8'));
  for (const p of pack.puzzles) for (let i = 0; i < 2; i++) {
    const transformed = applyTransform(randomTransform(rngFromString(`v3-transform:${p.id}:${i}`)), p.givens);
    const g = grade(transformed);
    assert.equal(g.status, 'solved', p.id);
    assert.equal(g.stars, p.stars, `${p.id}: transformed stars`);
    assert.equal(g.maxScore, p.maxScore, `${p.id}: transformed score`);
  }
});

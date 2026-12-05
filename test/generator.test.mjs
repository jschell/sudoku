import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, generateWithStats, generateAsync, removalGroups, acceptable, puzzleId, CLUE_RANGES, MIN_HARD_STEPS } from '../js/engine/generator.js';
import { grade } from '../js/engine/grader.js';
import { countSolutions } from '../js/engine/uniqueness.js';
import { fromString } from '../js/engine/grid.js';
import { GEO_9x9, SHAPE_4x4 } from '../js/engine/shapes.js';
import { rngFromString } from '../js/engine/prng.js';
import { ENGINE_VERSION } from '../js/engine/version.js';

const clues = (s) => s.replace(/\./g, '').length;

for (const stars of [1, 2, 3, 4, 5]) {
  test(`generate ${stars}★: unique, graded at the level, within clue range`, () => {
    for (const k of [0, 1]) {
      const p = generate(stars, `test:${stars}:${k}`, { budgetMs: 30000 });
      assert.ok(p, 'generated');
      assert.equal(p.givens.length, GEO_9x9.cellCount);
      assert.equal(countSolutions(fromString(p.givens).values), 1);
      const g = grade(p.givens);
      assert.equal(g.status, 'solved');
      assert.equal(g.stars, stars);
      assert.equal(p.stars, stars);
      assert.equal(p.maxScore, g.maxScore);
      assert.equal(p.effort, g.effort);
      assert.ok(g.hardSteps >= MIN_HARD_STEPS[stars]);
      const [lo, hi] = CLUE_RANGES[stars];
      assert.ok(clues(p.givens) >= lo && clues(p.givens) <= hi, `clues ${clues(p.givens)}`);
      assert.equal(p.solution, g.solution.join(''));
      for (let i = 0; i < p.givens.length; i++) if (p.givens[i] !== '.') assert.equal(p.givens[i], p.solution[i]);
      assert.equal(p.source, 'generated');
      assert.equal(p.seed, `test:${stars}:${k}`);
      assert.equal(p.engineVersion, ENGINE_VERSION);
      assert.match(p.id, /^g-[0-9a-f]{16}$/);
      assert.equal(p.id, puzzleId(p.givens));
    }
  });
}

test('generate is deterministic for a seed', () => {
  const a = generate(3, 'det', { budgetMs: 30000 });
  const b = generate(3, 'det', { budgetMs: 30000 });
  assert.deepEqual(a, b);
  assert.notEqual(generate(3, 'det2', { budgetMs: 30000 }).givens, a.givens);
});

test('rot180 puzzles are symmetric; none is accepted', () => {
  const p = generate(2, 'sym', { budgetMs: 30000 });
  const N = p.givens.length;
  for (let i = 0; i < N; i++) assert.equal(p.givens[i] === '.', p.givens[N - 1 - i] === '.');
  assert.ok(generate(2, 'sym', { budgetMs: 30000, symmetry: 'none' }));
});

test('removalGroups covers every cell once', () => {
  for (const sym of ['none', 'rot180']) {
    const cells = removalGroups(rngFromString('g'), sym, GEO_9x9).flat().sort((a, b) => a - b);
    assert.deepEqual(cells, Array.from({ length: GEO_9x9.cellCount }, (_, i) => i));
  }
  assert.equal(removalGroups(rngFromString('g'), 'rot180', GEO_9x9).length, (GEO_9x9.cellCount + 1) / 2);
});

test('budget, attempts and stop end a run without a puzzle', () => {
  let t = 0;
  const now = () => (t += 10);
  assert.equal(generateWithStats(4, 'x', { budgetMs: 5, now }).reason, 'timeout');
  assert.equal(generateWithStats(4, 'x', { budgetMs: 1e9, isStopped: () => true }).reason, 'stopped');
  const r = generateWithStats(4, 'x', { maxAttempts: 1 });
  assert.ok(r.reason === 'ok' || r.reason === 'attempts');
  assert.equal(r.attempts, 1);
});

test('argument checks', () => {
  assert.throws(() => generate(0, 's', { budgetMs: 1 }), RangeError);
  assert.throws(() => generate(6, 's', { budgetMs: 1 }), RangeError);
  assert.throws(() => generate(1, 's', { budgetMs: 1, symmetry: 'diag' }), RangeError);
  assert.throws(() => generate(1, 's', { budgetMs: 1, shape: SHAPE_4x4 }), RangeError);
  assert.throws(() => generate(1, 's'), RangeError); // unbounded
});

test('generateAsync matches generate and yields between attempts', async () => {
  let yields = 0;
  const r = await generateAsync(4, 'async', { budgetMs: 30000, yieldFn: async () => { yields++; } });
  assert.equal(r.reason, 'ok');
  assert.deepEqual(r.puzzle, generate(4, 'async', { budgetMs: 30000 }));
  assert.equal(yields, r.attempts - 1);
});

test('acceptable', () => {
  const g = { status: 'solved', stars: 2, hardSteps: 1 };
  assert.ok(acceptable(g, 2, 30));
  assert.ok(!acceptable(g, 3, 30));
  assert.ok(!acceptable(g, 2, 20));
  assert.ok(!acceptable({ ...g, hardSteps: 0 }, 2, 30));
  assert.ok(!acceptable({ ...g, status: 'stuck' }, 2, 30));
});

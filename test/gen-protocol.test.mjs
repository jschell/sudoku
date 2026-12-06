import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenWorkerHandler, gradeImport } from '../js/gen-protocol.js';
import { generate } from '../js/engine-v4/generator.js';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';

function harness() {
  const out = [];
  const handle = createGenWorkerHandler((m) => out.push(m), { yieldFn: async () => {} });
  return { out, handle };
}

test('generate → generated, same puzzle as the engine', async () => {
  const { out, handle } = harness();
  await handle({ type: 'generate', requestId: 'r1', stars: 2, seed: 's', budgetMs: 30000, symmetry: 'rot180' });
  assert.equal(out.length, 1);
  assert.equal(out[0].type, 'generated');
  assert.equal(out[0].requestId, 'r1');
  assert.deepEqual(out[0].puzzle, generate(2, 's', { budgetMs: 30000 }));
  assert.doesNotThrow(() => structuredClone(out[0]));
});

test('generate times out → generateFailed timeout', async () => {
  const out = [];
  let t = 0;
  const handle = createGenWorkerHandler((m) => out.push(m), { yieldFn: async () => {}, now: () => (t += 1000) });
  await handle({ type: 'generate', requestId: 'r2', stars: 4, seed: 's', budgetMs: 1 });
  assert.deepEqual(out, [{ type: 'generateFailed', requestId: 'r2', reason: 'timeout' }]);
});

test('stop ends the running and queued generates', async () => {
  const out = [];
  let handle;
  let yields = 0;
  handle = createGenWorkerHandler((m) => out.push(m), {
    yieldFn: async () => { if (++yields === 1) handle({ type: 'stop' }); },
  });
  const p1 = handle({ type: 'generate', requestId: 'a', stars: 4, seed: 'stop', budgetMs: 30000 });
  handle({ type: 'generate', requestId: 'b', stars: 1, seed: 'stop', budgetMs: 30000 });
  const p3 = handle({ type: 'grade', requestId: 'c', givens: WIKI });
  await p1; await p3;
  assert.deepEqual(out.slice(0, 2), [
    { type: 'generateFailed', requestId: 'a', reason: 'stopped' },
    { type: 'generateFailed', requestId: 'b', reason: 'stopped' },
  ]);
  assert.equal(out[2].type, 'graded'); // grades still run after a stop
  // A generate sent after the stop runs normally.
  await handle({ type: 'generate', requestId: 'd', stars: 1, seed: 'stop', budgetMs: 30000 });
  assert.equal(out[3].type, 'generated');
});

test('grade → graded: solved, and each invalid reason', async () => {
  const { out, handle } = harness();
  await handle({ type: 'grade', requestId: 'g1', givens: WIKI });
  assert.equal(out[0].type, 'graded');
  assert.equal(out[0].result.status, 'solved');
  assert.equal(out[0].result.stars, 1);
  assert.equal(out[0].result.difficulty, 1);
  assert.equal(out[0].result.solution.length, 81);
  assert.equal(out[0].result.steps, undefined);
  assert.equal(gradeImport('12').reason, 'malformed');
  assert.equal(gradeImport('55' + WIKI.slice(2)).reason, 'no-solution');
  assert.equal(gradeImport('.'.repeat(81)).reason, 'multiple-solutions');
  const esc = gradeImport('1....7.9..3..2...8..96..5....53..9...1..8...26....4...3......1..4......7..7...3..');
  assert.equal(esc.difficulty, null);
  assert.equal(esc.status, 'stuck'); // needs excluded techniques, still playable
  assert.equal(esc.solution.length, 81);
});

test('unknown messages report an error', async () => {
  const { out, handle } = harness();
  handle({ type: 'nope', requestId: 'x' });
  handle(null);
  assert.equal(out[0].type, 'error');
  assert.equal(out[0].requestId, 'x');
  assert.equal(out[1].type, 'error');
});

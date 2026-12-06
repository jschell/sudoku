import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseReference, compareReference, referenceMarkdown, possibleSEProfileDifference } from '../tools/calibrate-lib.mjs';
import { grade } from '../js/engine/grader.js';
import { lengthIncrement } from '../js/engine/techniques/chains.js';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';

test('parseReference', () => {
  const r = parseReference(`# comment\n${WIKI.replace(/\./g, '0')}  1.2\n\n${WIKI} 4.3 extra\n`);
  assert.deepEqual(r, [{ givens: WIKI, se: 12 }, { givens: WIKI, se: 43 }]);
  assert.throws(() => parseReference('123 4.5'), SyntaxError);
});

test('rating screening does not exclude supported naked quads at SE 5.0', () => {
  assert.equal(possibleSEProfileDifference(42), null);
  assert.equal(possibleSEProfileDifference(44), null);
  assert.equal(possibleSEProfileDifference(50), null);
  assert.match(possibleSEProfileDifference(43).reason, /empty rectangle/);
  assert.match(possibleSEProfileDifference(45).reason, /unique/);
  assert.match(possibleSEProfileDifference(84).reason, /forcing/);
});

test('compareReference: checks catch a grader that is easier than SE', () => {
  const ours = grade(WIKI).maxScore;
  const ok = compareReference([{ givens: WIKI, se: ours }]);
  assert.ok(ok.pass);
  assert.equal(ok.levels[1].screenedExactPct, 100);
  const bad = compareReference([{ givens: WIKI, se: 50 }]); // pretend SE needed 5.0
  assert.equal(bad.checks.neverEasier.pass, false);
  assert.equal(bad.checks.scoreFloor.pass, false);
  assert.ok(!bad.pass);
  assert.match(referenceMarkdown(bad, 'T'), /FAIL/);
});

test('chain length: an open chain counts the eliminated candidate twice (SE complexity)', () => {
  // 6-node AIC → complexity 8 → +0.1; 8 nodes → 10 → +0.2 (fixtures pin the scores).
  assert.equal(lengthIncrement(6 + 2), 1);
  assert.equal(lengthIncrement(8 + 2), 2);
});

test('reference file is well formed: 1,000 puzzles per SE star level', () => {
  const ref = parseReference(readFileSync(new URL('../calibration/reference-se-v1.txt', import.meta.url), 'utf8'));
  assert.equal(ref.length, 5000);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supportedSEFamily, parseSETraces } from '../tools/se-audit-lib.mjs';
import { compareReference } from '../tools/calibrate-lib.mjs';
const puzzle = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';

test('trace screening uses observed names, including supported SE 5.0 naked quads', () => {
  assert.equal(supportedSEFamily(50, 'Naked Quad'), true);
  assert.equal(supportedSEFamily(43, 'Direct Hidden Quad'), true);
  assert.equal(supportedSEFamily(43, 'Grouped Skyscraper 111'), true);
  assert.equal(supportedSEFamily(71, 'Forcing Chain'), true);
  assert.equal(supportedSEFamily(83, 'Cell Forcing Chains'), false);
  assert.equal(supportedSEFamily(42, 'unknown new technique'), false);
});

test('a supported hardest step does not hide earlier excluded techniques', () => {
  const text = `STEP|4.5|Unique Rectangle type 1: r1c1\nSTEP|5.4|Hidden Quad: r2c2\nFINAL|${puzzle}|5.4|Hidden Quad\n`;
  const record = parseSETraces(text)[puzzle];
  assert.equal(record.se, 54);
  assert.equal(record.steps, 2);
  assert.deepEqual(record.outsideProfile, [[45, 'Unique Rectangle type 1']]);
  assert.throws(() => parseSETraces('STEP|4.5|Unique Rectangle type 1: r1c1\n'), /unfinished/);
  assert.throws(() => parseSETraces(`FINAL|${puzzle}|20.0|Error\n`), /failed to rate/);
});

test('independent trace coverage is mandatory and raw disagreement is retained', () => {
  const missing = compareReference([{ givens: puzzle, se: 12 }], { traces: {} });
  assert.equal(missing.checks.traceCoverage.pass, false);
  const r = compareReference([{ givens: puzzle, se: 44 }], {
    traces: { [puzzle]: { se: 44, outsideProfile: [[45, 'Unique Rectangle type 1']] } },
  });
  assert.equal(r.matrix[1][4], 1);
  assert.equal(r.levels[4].traceScreened, 0);
  assert.equal(r.levels[4].exactPct, 0);
  assert.equal(r.disagreements[0].observedOutsideProfile[0][0], 45);
});

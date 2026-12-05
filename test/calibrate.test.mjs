import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSerate, seLabel, compare, acceptance, serateCommand, RESTRICTED_TECHS, SERATE_TECHNIQUES, generateCorpus, toMarkdown } from '../tools/calibrate-lib.mjs';
import { grade } from '../js/engine/grader.js';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const ESCARGOT = '1....7.9..3..2...8..96..5....53..9...1..8...26....4...3......1..4......7..7...3..';

test('restricted --techs string: one switch per serate technique, ours only', () => {
  assert.equal(RESTRICTED_TECHS.length, SERATE_TECHNIQUES.length);
  const on = SERATE_TECHNIQUES.filter((_, i) => RESTRICTED_TECHS[i] === '1');
  assert.ok(on.includes('TurbotFish') && on.includes('ForcingChainCycle'));
  for (const t of ['DirectPointing', 'UniqueLoop', 'BivalueUniversalGrave', 'AlignedPairExclusion', 'NishioForcingChain', 'DynamicForcingChain']) {
    assert.ok(!on.includes(t), t);
  }
  assert.match(serateCommand('se.jar', 'in.txt', 'out.txt', RESTRICTED_TECHS), /--techs=[01]{46} --format="%g %r %R"/);
});

test('parseSerate and seLabel', () => {
  const m = parseSerate(`${WIKI} 1.5 Hidden Single\n${ESCARGOT.replace(/\./g, '0')} 20.0\n\n`);
  assert.deepEqual(m.get(WIKI), { tenths: 15, technique: 'Hidden Single' });
  assert.equal(m.get(ESCARGOT).tenths, 200);
  assert.equal(seLabel(15), 1);
  assert.equal(seLabel(40), 3);
  assert.equal(seLabel(200), 'stuck');
  assert.equal(seLabel(0), 'error');
  assert.throws(() => parseSerate('garbage'), SyntaxError);
});

test('compare builds the confusion matrix and lists disagreements', () => {
  const w = grade(WIKI);
  const se = parseSerate(`${WIKI} ${w.maxScore / 10} Hidden Single\n${ESCARGOT} 20.0\n`);
  const r = compare([WIKI, ESCARGOT, '4' + WIKI.slice(1)], se);
  assert.equal(r.matrix[w.stars][w.stars], 1);
  assert.equal(r.missing.length, 1);
  const e = grade(ESCARGOT);
  const ours = e.status === 'solved' ? e.stars : 'stuck';
  assert.equal(r.matrix[ours].stuck, 1);
  if (ours !== 'stuck') assert.equal(r.disagreements[0].se, 'stuck');
  assert.match(toMarkdown(r, 'T'), /\| ours \\ SE \|/);
});

test('acceptance thresholds', () => {
  const empty = () => Object.fromEntries([1, 2, 3, 4, 5, 'stuck'].map((a) => [a, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, stuck: 0, error: 0 }]));
  const m = empty();
  for (let s = 1; s <= 5; s++) m[s][s] = 90;
  for (let s = 1; s <= 5; s++) m[s][Math.min(5, s + 1) === s ? s - 1 : s + 1] = 10;
  let a = acceptance(m);
  assert.equal(a.exactPct, 90);
  assert.equal(a.withinOnePct, 100);
  assert.ok(a.pass);
  m[1][4] = 10; // far disagreement pushes within-one under 99%
  a = acceptance(m);
  assert.ok(!a.pass);
  assert.equal(acceptance(empty()).pass, false);
});

test('generateCorpus yields puzzles at each requested level', () => {
  const got = [...generateCorpus(2, 'cal-test', [1, 3])];
  assert.deepEqual(got.map((p) => p.stars), [1, 1, 3, 3]);
  for (const p of got) assert.equal(grade(p.givens).stars, p.stars);
});

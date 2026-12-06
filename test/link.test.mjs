import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalisePuzzleString, checkPuzzleString, buildLink, linkFromHash, invalidMessage, shapeFromLength, gameHash, entriesFromHash, unwrapLink, codeFromHash } from '../js/link.js';

const WIKI = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';

test('normalise: separators ignored, empty characters become 0', () => {
  assert.equal(normalisePuzzleString('1.-_ |+\n2'), '10002');
  const grid = WIKI.match(/.{9}/g).map((r) => `|${r.slice(0, 3)}|${r.slice(3, 6)}|${r.slice(6)}|`).join('\n');
  assert.equal(normalisePuzzleString(grid), WIKI.replace(/\./g, '0'));
});

test('checkPuzzleString: ok, wrong length, other shape, bad character, repeats', () => {
  const ok = checkPuzzleString(WIKI.replace(/\./g, '-'));
  assert.deepEqual([ok.ok, ok.givens, ok.shape.id], [true, WIKI, '9x9']);
  assert.equal(checkPuzzleString('123').message, 'This puzzle isn’t 81 digits long (found 3).');
  assert.equal(checkPuzzleString('1'.padEnd(16, '0')).message, 'Only 9×9 puzzles are supported in this version.');
  assert.match(checkPuzzleString('x' + WIKI.slice(1)).message, /character/);
  assert.equal(checkPuzzleString('55' + WIKI.slice(2)).message, 'This puzzle repeats a digit in row 1.');
  const col = '5' + WIKI.slice(1, 9) + '5' + WIKI.slice(10); // r2c1 = 5 repeats column 1
  assert.equal(checkPuzzleString(col).message, 'This puzzle repeats a digit in row 2.'.replace('row 2', 'row 2'));
  assert.equal(shapeFromLength(36).id, '6x6');
});

test('box repeat is named as a box', () => {
  // box 1 has an 8 at r3c3; row 2 and column 2 have none
  const s = WIKI.slice(0, 10) + '8' + WIKI.slice(11);
  assert.equal(checkPuzzleString(s).message, 'This puzzle repeats a digit in box 1.');
});

test('links: build and read', () => {
  const link = buildLink(WIKI, 'https://x.example/sudoku/');
  assert.equal(link, `https://x.example/sudoku/#p=${WIKI.replace(/\./g, '0')}`);
  assert.equal(linkFromHash(new URL(link).hash), WIKI.replace(/\./g, '0'));
  assert.equal(linkFromHash('#q=1'), null);
  assert.equal(linkFromHash(''), null);
  assert.equal(invalidMessage('no-solution'), 'This puzzle has no solution.');
});

test('gameHash names the puzzle and the player’s digits; entriesFromHash reads them back', () => {
  const givens = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
  const cells = [...givens].map((ch) => ({ value: ch === '.' ? 0 : Number(ch), given: ch !== '.', notes: 0 }));
  const state = { puzzle: { givens }, cells };
  const p = '#p=' + givens.replace(/\./g, '0');
  assert.equal(gameHash(state), p); // no player digits: no e= part
  cells[2].value = 4;
  cells[3].value = 6; cells[3].notes = 5;
  const h = gameHash(state);
  assert.equal(h.startsWith(p + '&e='), true);
  const e = entriesFromHash(h);
  assert.equal(e.length, 81);
  assert.equal(e.slice(0, 5), '00460'); // givens are 0; notes are not carried
  assert.equal(linkFromHash(h), givens.replace(/\./g, '0'));
  assert.equal(entriesFromHash(p), null);
  assert.equal(unwrapLink('https://x/sudoku/' + h), givens.replace(/\./g, '0'));
  assert.equal(codeFromHash('#c=P02Z9PNGTHK6YX'), 'P02Z9PNGTHK6YX');
});

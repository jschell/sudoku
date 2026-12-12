import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, createGameState, SCHEMA_VERSION } from '../js/game.js';

const GIVENS = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const puzzle = { id: 'p1-1', shape: '9x9', givens: GIVENS, solution: SOLUTION, stars: 1, maxScore: 12, effort: 500, source: 'pack', seed: null, dailyDate: null };

function setup(settings = { autoRemoveNotes: true }) {
  const bus = new EventTarget();
  const events = [];
  for (const t of ['game:changed', 'game:solved', 'game:fullButWrong']) bus.addEventListener(t, (e) => events.push([t, e.detail]));
  let t = 1000;
  const g = new Game(createGameState(puzzle, 1), { bus, settings: () => settings, now: () => t++ });
  return { g, events };
}
const r1c3 = 2, r1c4 = 3, r2c2 = 10;

test('initial state', () => {
  const s = createGameState(puzzle, 5);
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  assert.equal(s.status, 'playing');
  assert.equal(s.cells[0].given, true);
  assert.equal(s.cells[r1c3].value, 0);
  assert.equal(s.firstMoveMade, false);
});

test('digit: place, same digit clears, other digit replaces; givens untouched', () => {
  const { g, events } = setup();
  assert.equal(g.input(0, 1), null); // given
  const m = g.input(r1c3, 4);
  assert.deepEqual(m.changes, [{ cell: r1c3, before: { value: 0, notes: 0, given: false }, after: { value: 4, notes: 0, given: false } }]);
  assert.equal(events[0][1].first, true);
  g.input(r1c3, 6);
  assert.equal(g.state.cells[r1c3].value, 6);
  g.input(r1c3, 6);
  assert.deepEqual(g.state.cells[r1c3], { value: 0, notes: 0, given: false });
  assert.equal(events.at(-1)[1].first, false);
  assert.equal(g.input(r1c3, 0), null);
});

test('notes mode toggles notes on empty cells only; placing clears notes and auto-removes from peers', () => {
  const { g } = setup();
  g.setNotesMode(true);
  g.input(r1c3, 4); g.input(r1c3, 2); g.input(r1c4, 4); g.input(r2c2, 4);
  assert.equal(g.state.cells[r1c3].notes, 0b1010);
  g.input(r1c3, 2);
  assert.equal(g.state.cells[r1c3].notes, 0b1000);
  g.setNotesMode(false);
  const m = g.input(r1c3, 4);
  assert.deepEqual(m.changes.map((c) => c.cell), [r1c3, r1c4, r2c2]); // one move, sorted
  assert.equal(g.state.cells[r1c4].notes, 0);
  g.setNotesMode(true);
  assert.equal(g.input(r1c3, 5), null); // notes on a filled cell: no effect
});

test('autoRemoveNotes off leaves peer notes', () => {
  const { g } = setup({ autoRemoveNotes: false });
  g.setNotesMode(true); g.input(r1c4, 4); g.setNotesMode(false);
  assert.equal(g.input(r1c3, 4).changes.length, 1);
  assert.equal(g.state.cells[r1c4].notes, 0b1000);
});

test('erase: value, then notes, then nothing', () => {
  const { g } = setup();
  g.setNotesMode(true); g.input(r1c3, 1); g.setNotesMode(false);
  assert.equal(g.erase(r1c3).changes[0].after.notes, 0);
  assert.equal(g.erase(r1c3), null);
  g.input(r1c3, 4);
  assert.equal(g.erase(r1c3).changes[0].after.value, 0);
  assert.equal(g.erase(0), null);
});

test('fill candidates keeps existing notes; one move', () => {
  const { g } = setup();
  g.setNotesMode(true); g.input(r1c3, 1); g.setNotesMode(false);
  const m = g.fillCandidates();
  assert.ok(m.changes.length > 40);
  assert.equal(g.state.cells[r1c3].notes, 1); // kept
  assert.equal(g.state.cells[r1c4].notes, (1 << 1) | (1 << 5)); // r1c4: 2 or 6
  assert.equal(g.fillCandidates(), null);
});

test('undo/redo reverse whole moves; a new move clears redo', () => {
  const { g, events } = setup();
  g.setNotesMode(true); g.input(r1c4, 4); g.setNotesMode(false);
  g.input(r1c3, 4);
  assert.equal(g.undo().changes.length, 2);
  assert.equal(g.state.cells[r1c4].notes, 0b1000);
  assert.equal(events.at(-1)[1].kind, 'undo');
  g.redo();
  assert.equal(g.state.cells[r1c3].value, 4);
  g.undo();
  g.input(r1c3, 1);
  assert.equal(g.redo(), null);
  g.undo(); g.undo();
  assert.equal(g.undo(), null);
});

test('completion: full but wrong, then solved; solved is read-only', () => {
  const { g, events } = setup();
  const empties = [...GIVENS].map((ch, i) => (ch === '.' ? i : -1)).filter((i) => i >= 0);
  const last = empties.pop();
  for (const i of empties) g.input(i, Number(SOLUTION[i]));
  const wrong = SOLUTION[last] === '1' ? 2 : 1;
  g.input(last, wrong);
  assert.equal(events.at(-1)[0], 'game:fullButWrong');
  assert.equal(g.state.status, 'playing');
  g.input(last, Number(SOLUTION[last]));
  assert.deepEqual(events.at(-1), ['game:solved', { puzzleId: 'p1-1', stars: 1, source: 'pack' }]);
  assert.equal(g.state.status, 'solved');
  assert.equal(g.input(last, 1), null);
  assert.equal(g.undo(), null);
});

test('state survives JSON round trip (saved with history)', () => {
  const { g } = setup();
  g.input(r1c3, 4);
  const g2 = new Game(JSON.parse(JSON.stringify(g.state)));
  g2.undo();
  assert.equal(g2.state.cells[r1c3].value, 0);
});

test('clashes: a repeated digit marks both cells, givens included; wrong-but-legal digits do not', () => {
  const { g } = setup();
  assert.deepEqual([...g.clashes()], []);
  g.input(r1c3, 6); // r1c3 shares box 1 with the given 6 at r2c1 (cell 9) and column 3 with nothing else
  assert.deepEqual([...g.clashes()].sort((a, b) => a - b), [r1c3, 9]);
  g.input(r1c3, 1); // legal here, though the solution has 4: not a clash
  assert.deepEqual([...g.clashes()], []);
  g.input(r1c4, 5); // row 1 has a given 5 at r1c1, and box 2 one at r2c6 (cell 14)
  assert.deepEqual([...g.clashes()].sort((a, b) => a - b), [0, r1c4, 14]);
  g.undo();
  assert.deepEqual([...g.clashes()], []);
});

test('solution: wrongCells lists only player digits that differ; solutionSeen starts false', () => {
  const { g } = setup();
  assert.equal(g.state.solutionSeen, false);
  g.input(r1c3, 4); // correct (solution r1c3 = 4)
  g.input(r1c4, 5); // wrong (solution 6)
  assert.deepEqual([...g.wrongCells()], [r1c4]);
  g.markSolutionSeen();
  assert.equal(g.state.solutionSeen, true);
});

test('bulk notes skip givens/filled/invalid cells, deduplicate and preserve whole-move undo', () => {
 const {g}=setup();g.input(3,6);const before=structuredClone(g.state.cells);
 const m=g.editNotes([0,2,2,3,5,-1,81,1.5],4,'add');assert.deepEqual(m.changes.map(c=>c.cell),[2,5]);
 assert.equal(g.editNotes([2,5],4,'add'),null);g.undo();assert.deepEqual(g.state.cells,before);g.redo();assert.equal(g.state.cells[5].notes,8);
 assert.equal(g.editNotes([2],0,'add'),null);assert.equal(g.editNotes([2],4,'toggle'),null);
});
test('replace notes restores legal candidates and is one reversible transaction', () => {
 const {g}=setup();g.editNotes([2],1,'add');g.fillCandidates();const before=structuredClone(g.state.cells),length=g.state.history.length;
 const legal=((1<<9)-1)&~g.peerMask(2);assert.notEqual(legal,1);g.fillCandidates({replace:true});
 assert.equal(g.state.history.length,length+1);assert.equal(g.state.cells[2].notes,legal);g.undo();assert.deepEqual(g.state.cells,before);g.redo();assert.equal(g.state.cells[2].notes,legal);
});

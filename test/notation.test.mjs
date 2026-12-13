import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,createGameState} from '../js/game.js';
import {InputController} from '../js/input.js';
import {normaliseNotation,annotationAt} from '../js/notation.js';
import {hintRevision} from '../js/hint-state.js';
const givens='53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const solution='534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const make=()=>new Game(createGameState({id:'notation',shape:'9x9',givens,solution}));
test('legacy notes/history/redo retain exact meaning through additive annotation migration',()=>{
 const g=make();g.setNotesMode(true);g.input(2,4);g.input(3,6);g.undo();
 const old=structuredClone(g.state);delete old.annotations;const {cells,history,redo}=structuredClone(old);
 const migrated=new Game(old);assert.deepEqual(old.cells,cells);assert.deepEqual(old.history,history);assert.deepEqual(old.redo,redo);assert.deepEqual(old.annotations,{version:1,cells:{}});
 migrated.redo();assert.equal(old.cells[3].notes,32);migrated.undo();migrated.undo();assert.equal(old.cells[2].notes,0);
});
test('independent corner, centre, notes and marks have atomic undo/redo',()=>{
 const g=make();g.editNotes([2],4);g.editAnnotations([2],'corner',3);g.editAnnotations([2],'centre',6);g.editAnnotations([2],'mark',2,'add');
 const expected=structuredClone(g.state);g.undo();assert.equal(annotationAt(g.state,2).mark,0);g.redo();assert.deepEqual(g.state.cells,expected.cells);assert.deepEqual(g.state.annotations,expected.annotations);
 g.editAnnotations([2],'corner',0,'clear');assert.deepEqual(annotationAt(g.state,2),{corner:0,centre:32,mark:2});assert.equal(g.state.cells[2].notes,8);g.undo();assert.deepEqual(g.state.annotations,expected.annotations);
 const reloaded=new Game(JSON.parse(JSON.stringify(g.state)));reloaded.undo();assert.equal(annotationAt(reloaded.state,2).mark,0);reloaded.redo();assert.deepEqual(reloaded.state.annotations,expected.annotations);
});
test('placing a value clears target numeric annotations but preserves peer annotations and marks, in one undo',()=>{
 const g=make();g.editAnnotations([2,3],'corner',4);g.editAnnotations([2,3],'centre',6);g.editAnnotations([2],'mark',1,'add');g.editNotes([2,3],4);
 const before=structuredClone(g.state),n=g.state.history.length;g.input(2,4);
 assert.equal(g.state.history.length,n+1);assert.deepEqual(annotationAt(g.state,2),{corner:0,centre:0,mark:1});assert.deepEqual(annotationAt(g.state,3),{corner:8,centre:32,mark:0});assert.equal(g.state.cells[3].notes,0);
 g.undo();assert.deepEqual(g.state.cells,before.cells);assert.deepEqual(g.state.annotations,before.annotations);g.redo();assert.equal(g.state.cells[2].value,4);assert.equal(annotationAt(g.state,2).corner,0);
});
test('bulk edits validate inputs, skip givens and filled cells, and stay atomic',()=>{
 const g=make();g.input(5,8);const n=g.state.history.length;g.editAnnotations([0,2,2,3,5,-1,999,2.5],'centre',9,'add');assert.equal(g.state.history.length,n+1);assert.deepEqual(Object.keys(g.state.annotations.cells),['2','3']);
 assert.equal(g.editAnnotations([2],'centre',10),null);assert.equal(g.editAnnotations([2],'bad',1),null);assert.equal(g.editAnnotations([2],'mark',4),null);g.editAnnotations([2,3],'centre',9,'remove');assert.deepEqual(g.state.annotations.cells,{});g.undo();assert.equal(annotationAt(g.state,2).centre,256);
});
test('automatic and manual simple notes do not alter advanced annotations; invalid data is bounded',()=>{
 const g=make();g.editAnnotations([2],'corner',3);g.editAnnotations([2],'centre',7);g.editAnnotations([2],'mark',3,'add');const a=structuredClone(g.state.annotations);g.fillCandidates({replace:true});g.editNotes([2],4,'remove');g.erase(2);assert.deepEqual(g.state.annotations,a);
 assert.deepEqual(normaliseNotation({version:1,cells:{0:{corner:511},2:{corner:1024,centre:-1,mark:99},3:{corner:511,centre:1,mark:3}}},g.state.cells),{version:1,cells:{3:{corner:511,centre:1,mark:3}}});
 assert.throws(()=>normaliseNotation({version:2},g.state.cells),/newer annotation/);
});
test('advanced controller guards selection, sticky entry, layer erase and ownership',()=>{
 const g=make();let owned=true,enabled=true;const input=new InputController(g,{canEdit:()=>owned,advanced:()=>enabled,mode:()=> 'digit'});
 input.setLayer('corner');input.digit(4);input.select(2);assert.equal(annotationAt(g.state,2).corner,8);assert.equal(g.state.cells[2].value,0);
 input.toggleMulti();input.select(2);input.select(3);input.setLayer('centre');input.digit(6);input.mark(2);assert.equal(annotationAt(g.state,3).centre,32);const n=g.state.history.length;input.erase();assert.equal(g.state.history.length,n+1);assert.equal(annotationAt(g.state,3).centre,0);assert.equal(annotationAt(g.state,2).corner,8);input.undo();
 const saved=structuredClone(g.state);owned=false;input.digit(3);input.mark(1);input.erase();input.undo();input.setLayer('values');assert.deepEqual(g.state,saved);input.reset();assert.equal(input.layer,'values');assert.equal(input.selection.size,0);
 owned=true;enabled=false;input.setLayer('corner');input.mark(1);assert.equal(input.layer,'values');assert.deepEqual(g.state,saved);
});
test('all annotation mutations invalidate pending hint revisions without changing solver progress',()=>{
 const g=make(),revision=hintRevision(g.state);g.state.hintProgress={version:1,values:'example',steps:1};const progress=structuredClone(g.state.hintProgress);g.editAnnotations([2],'corner',4);assert.notEqual(hintRevision(g.state),revision);assert.deepEqual(g.state.hintProgress,progress);g.undo();assert.deepEqual(g.state.hintProgress,progress);
});
test('verified hint eliminations change ordinary notes without touching any advanced layer',async()=>{
 const {readFileSync}=await import('node:fs');const fixtures=JSON.parse(readFileSync(new URL('./hint-fixtures/positions.json',import.meta.url)));const f=fixtures.pointing;
 const g=new Game(createGameState({id:f.source,givens:f.givens,solution:f.solution,shape:'9x9'}));g.state.cells.forEach((c,i)=>{c.value=f.values[i]==='.'?0:Number(f.values[i]);});g.state.hintProgress=f.progress;
 const empty=g.state.cells.map((c,i)=>!c.value?i:-1).filter(i=>i>=0);g.editAnnotations(empty,'corner',4,'add');g.editAnnotations(empty,'centre',6,'add');g.editAnnotations(empty,'mark',2,'add');const annotations=structuredClone(g.state.annotations);
 const {runHintRequest}=await import('../js/hints.js');const {makeHintRequest}=await import('../js/hint-state.js');const r=runHintRequest(makeHintRequest(g.state));assert.equal(r.status,'hint');assert.ok(r.eliminations.length);assert.ok(g.applyHint(r));assert.deepEqual(g.state.annotations,annotations);g.undo();assert.deepEqual(g.state.annotations,annotations);
});

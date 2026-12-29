import {test} from 'node:test';
import assert from 'node:assert/strict';
import {InputController} from '../js/input.js';
import {Game,createGameState} from '../js/game.js';
const givens='53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const solution='534678912672195348198342567859761423426853791713924856961537284287419635345286179';
function setup(initial='cell'){
 const game=new Game(createGameState({givens,solution,shape:'9x9'}));let mode=initial,owner=true;
 const input=new InputController(game,{mode:()=>mode,canEdit:()=>owner});
 return {game,input,setMode:m=>{mode=m;input.reset();},lose:()=>{owner=false;input.reset();}};
}
test('digit first arms once, places five times, repeats safely and protects givens',()=>{
 const {game,input}=setup('digit');input.digit(4);assert.equal(game.state.history.length,0);
 for(const i of [2,3,5,6,7])input.select(i);
 assert.equal(game.state.history.length,5);assert.equal(input.armedDigit,4);
 input.select(7);assert.equal(game.state.cells[7].value,4);assert.equal(game.state.history.length,5);
 input.select(0);assert.equal(game.state.cells[0].value,5);
 input.select(8,{navigate:true});assert.equal(game.state.cells[8].value,0);
 input.select(7);input.erase();assert.equal(game.state.cells[7].value,0);
});
test('default cell-first behavior and explicit mode transitions',()=>{
 const {game,input,setMode}=setup();input.select(2);input.digit(4);input.digit(4);assert.equal(game.state.cells[2].value,0);
 setMode('digit');input.digit(6);input.toggleNotes();assert.equal(input.highlightDigit,6);input.select(2);
 assert.equal(game.state.cells[2].value,0);assert.equal(game.state.cells[2].notes,32);
 setMode('cell');assert.equal(input.armedDigit,0);assert.equal(game.notesMode,false);input.digit(4);assert.equal(game.state.cells[2].value,4);
});
test('selection edits mixed notes deterministically and each action undoes atomically',()=>{
 const {game,input}=setup();game.editNotes([2],4,'add');input.toggleMulti();input.select(2);input.select(3);input.select(0);
 assert.deepEqual([...input.selection],[2,3]);const before=game.state.history.length;input.digit(4);
 assert.equal(game.state.history.length,before+1);assert.equal(game.state.cells[2].notes,8);assert.equal(game.state.cells[3].notes,8);
 input.undo();assert.equal(game.state.cells[2].notes,8);assert.equal(game.state.cells[3].notes,0);input.redo();
 input.setNoteAction('remove');input.digit(4);assert.equal(game.state.cells[2].notes,0);assert.equal(game.state.cells[3].notes,0);
 input.undo();assert.equal(game.state.cells[2].notes,8);assert.equal(game.state.cells[3].notes,8);
 input.clearSelection();input.digit(5);assert.equal(input.selection.size,0);assert.equal(game.state.cells[2].value,0);
});
test('modifier selection and keyboard navigation never place armed values',()=>{
 const {game,input}=setup('digit');input.digit(4);input.select(3,{navigate:true,extend:true});
 assert.deepEqual([...input.selection],[2,3]);assert.equal(game.state.cells[3].value,0);
 input.select(5,{navigate:true});assert.equal(input.selection.size,2);input.select(3,{toggle:true});assert.deepEqual([...input.selection],[2]);
});
test('ownership loss clears transient tools and blocks every edit path',()=>{
 const {game,input,lose}=setup('digit');input.digit(4);input.select(2);const snapshot=JSON.stringify(game.state);
 lose();input.digit(5);input.select(3);input.toggleMulti();input.toggleNotes();input.erase();input.undo();input.redo();input.fill(true);
 assert.equal(JSON.stringify(game.state),snapshot);assert.equal(input.armedDigit,0);assert.equal(input.multi,false);
});
test('reloaded games keep their notes/history but have no armed digit or selection',()=>{
 const {game,input}=setup('digit');input.toggleMulti();input.select(2);input.digit(4);
 const restored=new Game(JSON.parse(JSON.stringify(game.state)));const next=new InputController(restored,{mode:()=> 'digit'});
 assert.equal(restored.state.cells[2].notes,8);assert.equal(next.armedDigit,0);assert.equal(next.selection.size,0);next.undo();assert.equal(restored.state.cells[2].notes,0);
});
test('notes toggle preserves the cell and armed digit, and exits multi-selection without editing',()=>{
 const {game,input}=setup('digit');input.selected=3;input.digit(4);const before=JSON.stringify(game.state);
 input.toggleNotes();assert.equal(input.selected,3);assert.equal(input.armedDigit,4);assert.equal(input.layer,'notes');
 input.toggleNotes();assert.equal(input.selected,3);assert.equal(input.armedDigit,4);assert.equal(input.layer,'values');
 input.toggleMulti();input.select(2);input.select(3);assert.equal(input.selection.size,2);
 input.toggleNotes();assert.equal(input.multi,false);assert.equal(input.selection.size,0);assert.equal(input.layer,'values');assert.equal(input.selected,3);assert.equal(JSON.stringify(game.state),before);
});

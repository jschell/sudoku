import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game,createGameState} from '../js/game.js';
import {makeHintRequest,hintRevision,validHintReply} from '../js/hint-state.js';
import {runHintRequest,cellName,unitName} from '../js/hints.js';
import {fromString,bit,popcount} from '../js/engine/grid.js';
import {countSolutions} from '../js/engine/uniqueness.js';
import {completionKind,normaliseAssistance} from '../js/assistance.js';
const fixtures=JSON.parse(readFileSync(new URL('./hint-fixtures/positions.json',import.meta.url)));
function gameFor(name='fullHouse'){
 const f=fixtures[name],s=createGameState({id:f.source,givens:f.givens,solution:f.solution,shape:'9x9',stars:1,difficulty:1});
 s.cells.forEach((c,i)=>{c.value=f.values[i]==='.'?0:Number(f.values[i]);});s.hintProgress=f.progress;return new Game(s);
}
for(const technique of ['fullHouse','nakedSingle','hiddenSingleBox','hiddenSingleLine','pointing','claiming'])test(`verified ${technique} fixture has sound effects and a matching explanation`,()=>{
 const game=gameFor(technique),request=makeHintRequest(game.state),before=JSON.stringify(game.state),r=runHintRequest(request);
 assert.equal(r.status,'hint');assert.equal(r.technique,technique);assert.ok(validHintReply(request,r));assert.equal(JSON.stringify(game.state),before);
 const grid=fromString(request.values);assert.equal(countSolutions(grid.values),1);
 for(const e of r.placements){assert.equal(Number(game.state.puzzle.solution[e.cell]),e.digit);const without=grid.values.slice();without[e.cell]=e.digit===9?1:e.digit+1;assert.equal(countSolutions(without),0);assert.ok(r.explanation.includes(cellName(e.cell)));}
 for(const e of r.eliminations){const forced=grid.values.slice();forced[e.cell]=e.digit;assert.equal(countSolutions(forced),0);assert.ok(r.explanation.includes(cellName(e.cell)));}
 if(technique==='fullHouse')assert.equal(grid.geo.UNITS[r.pattern.units[0]].filter(i=>!grid.values[i]).length,1);
 if(technique==='nakedSingle'&&!request.progress?.steps)assert.equal(popcount(grid.cands[r.placements[0].cell]),1);
 if(technique.startsWith('hidden')&&!request.progress?.steps){const d=r.pattern.digits[0];assert.deepEqual(Array.from(grid.geo.UNITS[r.pattern.units[0]]).filter(i=>!grid.values[i]&&(grid.cands[i]&bit(d))),[r.placements[0].cell]);}
 if(['pointing','claiming'].includes(technique)){
  const [source,target]=r.pattern.units;assert.ok(r.explanation.includes(unitName(source)));assert.ok(r.explanation.includes(unitName(target)));
  if(!request.progress?.steps){const candidates=Array.from(grid.geo.UNITS[source]).filter(i=>grid.cands[i]&bit(r.pattern.digits[0]));assert.ok(candidates.length>=2);assert.ok(candidates.every(i=>grid.geo.UNITS[target].includes(i)));}
 }
});
test('incomplete, incorrect and completely missing pencil marks do not change a hint',()=>{
 const game=gameFor('hiddenSingleBox'),a=runHintRequest(makeHintRequest(game.state));game.state.cells.forEach((c,i)=>{if(!c.value)c.notes=i%2?511:1;});const b=runHintRequest(makeHintRequest(game.state));
 assert.deepEqual({...a,revision:null},{...b,revision:null});
});
test('wrong entries including legal-looking ones block hints and checks reveal no solution digits',()=>{
 const game=gameFor(),i=game.state.cells.findIndex(c=>!c.value);game.input(i,Number(game.state.puzzle.solution[i])===1?2:1);
 assert.equal(runHintRequest(makeHintRequest(game.state)).status,'incorrect');const r=runHintRequest(makeHintRequest(game.state,'check'));assert.deepEqual(r.wrong,[i]);assert.equal(r.solution,undefined);assert.equal(r.placements,undefined);
});
test('malformed, unsatisfiable, multi-solution and mismatched saved puzzles get no deduction',()=>{
 const request=makeHintRequest(gameFor().state);
 for(const change of [{givens:'invalid'},{givens:'11'+'.'.repeat(79)},{givens:'.'.repeat(81)},{solution:'1'.repeat(81)},{solution:null},{shape:'4x4'},{version:99}])assert.equal(runHintRequest({...request,...change}).status,'unavailable');
 const values=request.values.split('');const given=request.givens.search(/[1-9]/);values[given]='.';assert.equal(runHintRequest({...request,values:values.join('')}).status,'unavailable');
});
test('unsupported and completed positions return honest statuses without a fallback digit',()=>{
 for(const name of ['stuck','solved']){const r=runHintRequest(makeHintRequest(gameFor(name).state));assert.equal(r.status,name);assert.equal(r.placements,undefined);}
});
test('single hint is one move, cleans peer notes, and preserves assistance through undo/reload',()=>{
 const game=gameFor('nakedSingle');game.state.cells.forEach(c=>{if(!c.value)c.notes=511;});const before=structuredClone(game.state.cells),r=runHintRequest(makeHintRequest(game.state));game.setNotesMode(true);assert.ok(game.applyHint(r));assert.equal(game.state.history.length,1);assert.equal(game.state.cells[r.placements[0].cell].value,r.placements[0].digit);assert.equal(game.state.assistance.hintsApplied,1);
 game.undo();assert.deepEqual(game.state.cells,before);assert.equal(game.state.assistance.hintsApplied,1);const restored=new Game(JSON.parse(JSON.stringify(game.state)));restored.redo();assert.equal(restored.state.cells[r.placements[0].cell].value,r.placements[0].digit);assert.equal(completionKind(restored.state),'guided');
});
test('locked-candidate progress is independently replayed, atomic and reversed with its notes',()=>{
 const game=gameFor('claiming'),before=structuredClone(game.state.cells),beforeProgress=structuredClone(game.state.hintProgress),r=runHintRequest(makeHintRequest(game.state));assert.ok(game.applyHint(r));
 assert.equal(game.state.hintProgress.steps,r.progressUsed+1);for(const e of r.eliminations)assert.equal(game.state.cells[e.cell].notes&bit(e.digit),0);
 const next=runHintRequest(makeHintRequest(game.state));assert.notDeepEqual(next.eliminations,r.eliminations);game.undo();assert.deepEqual(game.state.cells,before);assert.deepEqual(game.state.hintProgress,beforeProgress);game.redo();assert.equal(game.state.hintProgress.steps,r.progressUsed+1);
 const i=game.state.cells.findIndex(c=>!c.value);game.input(i,Number(game.state.puzzle.solution[i]));assert.equal(game.state.hintProgress,null);game.undo();assert.equal(game.state.hintProgress.steps,r.progressUsed+1);
});
test('already-annotated eliminations still advance one reversible logical step',()=>{
 const game=gameFor('pointing'),r=runHintRequest(makeHintRequest(game.state));for(const e of r.eliminations)game.state.cells[e.cell].notes=r.notesAfter[e.cell];const current=runHintRequest(makeHintRequest(game.state));const before=game.state.hintProgress;
 assert.ok(game.applyHint(current));assert.equal(game.state.history.length,1);assert.equal(game.state.history[0].changes.length,0);game.undo();assert.deepEqual(game.state.hintProgress,before);game.redo();assert.equal(game.state.hintProgress.steps,current.progressUsed+1);
});
test('changed values, notes and provenance invalidate an earlier Apply',()=>{
 for(const change of [g=>g.state.cells.find(c=>!c.value).notes=1,g=>g.state.puzzle.id+='changed',g=>g.state.hintProgress={version:1,steps:2,values:''}]){const game=gameFor(),r=runHintRequest(makeHintRequest(game.state));change(game);const before=JSON.stringify(game.state);assert.equal(game.applyHint(r),null);assert.equal(JSON.stringify(game.state),before);}
});
test('tampered logical counters cannot manufacture candidates or deductions',()=>{
 const game=gameFor('claiming');for(const steps of [-1,100000,NaN,2]){game.state.hintProgress={version:1,values:makeHintRequest(game.state).values,steps};const r=runHintRequest(makeHintRequest(game.state));if(r.status==='hint'){for(const e of r.placements)assert.equal(Number(game.state.puzzle.solution[e.cell]),e.digit);for(const e of r.eliminations)assert.notEqual(Number(game.state.puzzle.solution[e.cell]),e.digit);}}
});
test('fresh, legacy, guided and full-solution assistance classifications stay distinct',()=>{
 const game=gameFor();assert.equal(completionKind(game.state),'unassisted');delete game.state.assistance;const old=new Game(game.state);assert.equal(completionKind(old.state),'unknown');old.recordAssistance('checks');assert.equal(completionKind(old.state),'guided');old.markSolutionSeen();assert.equal(completionKind(old.state),'solution');assert.equal(normaliseAssistance({version:99,prior:'known'}).prior,'unknown');
});

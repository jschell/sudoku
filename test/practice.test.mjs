import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PRACTICE_DATA} from '../js/practice-data.js';
import {EXAMPLES,GLOSSARY,PracticeSession,exampleById,practicePrompt,learningSequence,learningStage,exerciseLabel,nextPracticeId} from '../js/practice.js';
import {buildPracticeData,serialisePracticeData} from '../tools/build-practice-data.mjs';
import {fromString} from '../js/engine/grid.js';
import {countSolutions,searchSolutions} from '../js/engine/uniqueness.js';
import {makeGeometry,SHAPE_9x9} from '../js/engine/shapes.js';
const geo=makeGeometry(SHAPE_9x9),data=new URL('../js/practice-data.js',import.meta.url);
test('practice data is exactly reproducible from six audited positions and covers every glossary topic',()=>{
 const fixtures=JSON.parse(readFileSync(new URL('./hint-fixtures/positions.json',import.meta.url)));
 assert.equal(readFileSync(data,'utf8'),serialisePracticeData(buildPracticeData(fixtures,JSON.parse(readFileSync(new URL('./practice-fixtures/additional.json',import.meta.url))))));assert.equal(PRACTICE_DATA.version,1);assert.equal(EXAMPLES.length,24);assert.equal(GLOSSARY.length,5);
 assert.deepEqual(new Set(GLOSSARY.flatMap(t=>learningSequence(t))),new Set(EXAMPLES.map(e=>e.id)));for(const topic of GLOSSARY)assert.ok(topic.rule&&topic.before&&topic.pitfall);
});
for(const e of EXAMPLES)test(`practice ${e.id}: independent uniqueness, candidate and forced-value proof audit`,()=>{
 const original=fromString(e.givens),position=fromString(e.values),proof=searchSolutions(original.values,2);
 assert.equal(proof.count,1);assert.equal(Array.from(proof.first).join(''),e.solution);assert.equal(countSolutions(position.values),1);
 for(let i=0;i<geo.cellCount;i++){
  if(original.values[i])assert.equal(position.values[i],original.values[i]);if(position.values[i])assert.equal(String(position.values[i]),e.solution[i]);
  // Independently enumerate legality from units, without the candidate helper.
  const peers=new Set(Array.from(geo.CELL_UNITS[i]).flatMap(u=>Array.from(geo.UNITS[u])).filter(j=>j!==i));let mask=0;
  if(!position.values[i])for(let d=1;d<=geo.size;d++)if(![...peers].some(j=>position.values[j]===d))mask|=1<<(d-1);
  assert.equal(e.candidates[i],mask);
 }
 for(const {cell,digit} of e.step.placements){assert.equal(position.values[cell],0);for(let d=1;d<=geo.size;d++){if(d===digit)continue;const forced=position.values.slice();forced[cell]=d;assert.equal(countSolutions(forced),0);}}
 for(const {cell,digit} of e.step.eliminations){assert.equal(position.values[cell],0);assert.ok(e.candidates[cell]&(1<<(digit-1)));const forced=position.values.slice();forced[cell]=digit;assert.equal(countSolutions(forced),0);}
 const step=e.step,d=step.pattern.digits[0],source=Array.from(geo.UNITS[step.pattern.units[0]]??[]),target=Array.from(geo.UNITS[step.pattern.units[1]]??[]);
 const options=source.filter(i=>e.candidates[i]&(1<<(d-1)));
 if(step.technique==='fullHouse')assert.deepEqual(source.filter(i=>!position.values[i]),step.placements.map(p=>p.cell));
 if(step.technique==='nakedSingle')assert.equal(e.candidates[step.placements[0].cell],1<<(step.placements[0].digit-1));
 if(step.technique.startsWith('hiddenSingle'))assert.deepEqual(options,step.placements.map(p=>p.cell));
 if(['pointing','claiming'].includes(step.technique)){
  assert.ok(options.length>=2);assert.ok(options.every(i=>target.includes(i)));
  assert.ok(step.technique==='pointing'?step.pattern.units[0]>=18&&step.pattern.units[1]<18:step.pattern.units[0]<18&&step.pattern.units[1]>=18);
  assert.deepEqual(new Set(step.eliminations.map(p=>p.cell)),new Set(target.filter(i=>!source.includes(i)&&(e.candidates[i]&(1<<(d-1))))));
 }
 assert.ok(e.id.startsWith(e.step.technique));assert.ok(e.step.placements.length||e.step.eliminations.length);assert.ok(practicePrompt(e).length>20);assert.ok(e.step.explanation.length>30);
});
test('all effects in an audited step are accepted without mutating the board or the frozen example',()=>{
 for(const e of EXAMPLES){const effects=e.step.placements.length?e.step.placements:e.step.eliminations,before=JSON.stringify(e);
  for(const answer of effects){const s=new PracticeSession(e.id);s.select(answer.cell);s.choose(answer.digit);assert.equal(s.check(),'correct');assert.equal(s.attempts,1);s.choose(1);s.select(0);assert.equal(s.selected,answer.cell);assert.equal(s.digit,answer.digit);assert.equal(s.check(),'done');assert.equal(s.attempts,1);assert.equal(JSON.stringify(e),before);}
 }
});
test('incomplete and out-of-focus answers make no unsupported correctness claim; help is staged',()=>{
 const s=new PracticeSession('pointing');assert.equal(s.check(),'choose');assert.equal(s.attempts,0);s.select(0);s.choose(1);assert.equal(s.check(),'focus');assert.match(s.feedback,/Other valid moves may exist/);
 s.reveal();assert.equal(s.stage,1);s.reveal();s.reveal();assert.equal(s.stage,2);const a=s.effects[0];s.select(a.cell);s.choose(a.digit);assert.equal(s.check(),'reviewed');assert.match(s.feedback,/Reviewed/);s.restart();assert.equal(s.stage,0);assert.equal(s.selected,-1);assert.equal(s.digit,0);assert.equal(s.attempts,0);assert.equal(s.done,false);
});
test('practice validates selections and ids; topic sessions are independent and assistance remains local',()=>{
 assert.throws(()=>exampleById('missing'),/unavailable/);const a=new PracticeSession('fullHouse'),b=new PracticeSession('fullHouse');a.select(-1);a.select(999);a.choose(10);a.choose(NaN);assert.equal(a.selected,-1);assert.equal(a.digit,0);
 const effect=a.effects[0];a.select(effect.cell);a.choose(effect.digit);a.reveal();assert.equal(a.check(),'correct');assert.match(a.feedback,/area help/);assert.equal(b.stage,0);assert.equal(b.done,false);assert.ok(Object.isFrozen(a.example.step.placements));assert.throws(()=>{a.example.values='';},TypeError);
});

test('learning sequences retain demonstrations first and distinguish fresh, helped, repeated and exposed work',()=>{
 for(const topic of GLOSSARY){const seq=learningSequence(topic);assert.equal(exampleById(seq[0]).stage,'demonstration');assert.ok(seq.some(id=>exampleById(id).stage==='guided'));assert.ok(seq.some(id=>exampleById(id).stage==='unseen'));}
 const a=new PracticeSession('pointing-2');assert.equal(a.resultKind,'without-help-this-visit');assert.match(learningStage(a),/earlier exposure unknown/);a.reveal();assert.equal(a.resultKind,'assisted');a.reveal();assert.equal(a.resultKind,'reviewed');a.restart();assert.equal(a.resultKind,'reviewed');assert.equal(new PracticeSession('pointing-2',{reviewed:true}).resultKind,'reviewed');assert.equal(new PracticeSession('pointing').resultKind,'reviewed');
});

test('practice shortcuts choose ordered new material, resume an unfinished topic and never reset it',()=>{
 const seen=new Set();assert.equal(nextPracticeId('fullHouse',seen),'fullHouse');seen.add('fullHouse');assert.equal(nextPracticeId('fullHouse',seen),'fullHouse-1');const current=new PracticeSession('fullHouse-2');current.select(4);current.choose(3);current.reveal();const snapshot=JSON.stringify(current);assert.equal(nextPracticeId('fullHouse',seen,current),'fullHouse-2');assert.equal(JSON.stringify(current),snapshot);assert.equal(nextPracticeId('claiming',seen,current),'claiming');current.done=true;assert.equal(nextPracticeId('fullHouse',seen,current),'fullHouse-1');for(const id of learningSequence('fullHouse'))seen.add(id);assert.equal(nextPracticeId('fullHouse',seen,current),'fullHouse');
});
test('exercise labels distinguish variants without exposing internal ids',()=>{
 assert.equal(exerciseLabel(exampleById('hiddenSingleBox-2')),'Practice 1 · Box');assert.equal(exerciseLabel(exampleById('hiddenSingleLine-3')),'Practice 2 · Line');for(const topic of GLOSSARY){const labels=learningSequence(topic).map(id=>exerciseLabel(exampleById(id)));assert.equal(new Set(labels).size,labels.length);assert.ok(labels.every(label=>!label.includes('-')&&!label.includes('hiddenSingle')));}
});

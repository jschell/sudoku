import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {grade as reference,findEasiestStep as referenceStep} from '../js/engine-v4/grader.js';
import {gradeProfiled,findEasiestStep} from '../js/experimental/grader.js';
import {createGradingProfile} from '../js/experimental/profile.js';
const corpus=JSON.parse(readFileSync(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));

test('diagnostic grader preserves complete default traces and uniqueness semantics',()=>{
 for(const fixture of corpus.cases)for(const verifyUnique of [false,true]){
  const profile=createGradingProfile();
  const result=gradeProfiled(fixture.givens,undefined,undefined,{verifyUnique,profile});
  assert.deepEqual(result,reference(fixture.givens,undefined,undefined,{verifyUnique}),fixture.id);
  assert.equal(profile.stateInit.calls,1);
  assert.equal(profile.uniqueness.calls,verifyUnique?1:0);
  assert.equal(profile.applyStep.calls,result.steps.length);
  for(const finder of Object.values(profile.finders)){
   assert.equal(finder.calls,finder.hits+finder.nulls+finder.errors);
   assert.ok(finder.elapsedMs>=0);assert.equal(finder.errors,0);
  }
 }
});

test('all attempted finders, including null results, retain lower-bound and tie order',()=>{
 const first={score:2,technique:'first'},second={score:2,technique:'second'};
 const techniques=[{id:'null',score:0,find:()=>null},{id:'first',score:1,find:()=>first},{id:'second',score:1,find:()=>second},{id:'pruned',score:2,find:()=>{throw Error('should be pruned');}}];
 const profile=createGradingProfile();
 assert.equal(findEasiestStep({},techniques,()=>{},profile),referenceStep({},techniques));
 assert.equal(profile.finders.null.calls,1);assert.equal(profile.finders.null.nulls,1);
 assert.equal(profile.finders.first.hits,1);assert.equal(profile.finders.second.hits,1);
 assert.equal(profile.finders.pruned,undefined);
});

test('profile collectors remain independent and failures keep their original error',()=>{
 const first=createGradingProfile(),second=createGradingProfile(),error=Error('finder stopped');
 assert.throws(()=>findEasiestStep({},[{id:'throws',score:1,find:()=>{throw error;}}],()=>{},first),e=>e===error);
 assert.equal(first.finders.throws.calls,1);assert.equal(first.finders.throws.errors,1);
 assert.equal(first.finders.throws.hits,0);assert.equal(first.finders.throws.nulls,0);
 assert.deepEqual(second.finders,{});
 const cancelled=Error('cancelled');
 assert.throws(()=>gradeProfiled(corpus.cases[0].givens,undefined,undefined,{verifyUnique:true,profile:second,check:()=>{throw cancelled;}}),e=>e===cancelled);
 assert.equal(second.stateInit.calls,1);assert.equal(second.uniqueness.calls,0);
});

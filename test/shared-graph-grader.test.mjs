import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {grade as reference} from '../js/engine-v4/grader.js';
import {findStrongLinks} from '../js/engine-v4/strong-links.js';
import {gradeWithSharedGraphs} from '../js/experimental/shared-graph-grader.js';
import {createStrongLinkSearch} from '../js/experimental/strong-links.js';
import {createGradingProfile} from '../js/experimental/profile.js';
import {fromString} from '../js/engine/grid.js';
import {buildState} from './fixture-dsl.mjs';
const corpus=JSON.parse(readFileSync(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));
test('shared-graph grader preserves complete default traces, scores, proofs and uniqueness semantics',()=>{
 for(const fixture of corpus.cases)for(const verifyUnique of [false,true]){
  const expected=reference(fixture.givens,undefined,undefined,{verifyUnique});
  assert.deepEqual(gradeWithSharedGraphs(fixture.givens,undefined,undefined,{verifyUnique}),expected,fixture.id);
  const profile=createGradingProfile();assert.deepEqual(gradeWithSharedGraphs(fixture.givens,undefined,undefined,{verifyUnique,profile}),expected,fixture.id);
 }
});
test('ordered strong-link results and null searches match reference on every technique fixture',()=>{
 for(const file of readdirSync(new URL('./fixtures/',import.meta.url)).filter(f=>f.endsWith('.json'))){
  for(const f of JSON.parse(readFileSync(new URL('./fixtures/'+file,import.meta.url)))){
   const state=buildState(f),values=state.values.slice(),cands=state.cands.slice(),profile={},context=createStrongLinkSearch(state,{profile});
   for(const count of [3,4,5,3])assert.deepEqual(context.find(count),findStrongLinks(state,count),`${file}/${f.name}/${count}`);
   assert.deepEqual(state.values,values);assert.deepEqual(state.cands,cands);assert.equal(profile.graph.calls,state.geo.size,'construct each digit graph once across counts/repeated calls');
  }
 }
});
test('a changed candidate/value/geometry invalidates its per-state context; independent contexts stay isolated',()=>{
 const a=fromString(corpus.cases[3].givens),b=fromString(corpus.cases[4].givens),one=createStrongLinkSearch(a),two=createStrongLinkSearch(b);
 one.find(3);assert.deepEqual(two.find(4),findStrongLinks(b,4));
 a.cands[0]^=2;assert.throws(()=>one.find(4),/state changed/);assert.deepEqual(createStrongLinkSearch(a).find(4),findStrongLinks(a,4));
 const valueContext=createStrongLinkSearch(b);b.values[0]=b.values[0]?0:1;assert.throws(()=>valueContext.find(3),/state changed/);
 const shapeContext=createStrongLinkSearch(a);a.geo={...a.geo};assert.throws(()=>shapeContext.find(3),/state changed/);
});
test('cached graph searches retain cancellation checks and reject unsupported counts',()=>{
 const state=fromString(corpus.cases[3].givens);let stop=false;const error=Error('cancelled');const context=createStrongLinkSearch(state,{check:()=>{if(stop)throw error;}});
 context.find(3);stop=true;assert.throws(()=>context.find(4),e=>e===error);assert.throws(()=>createStrongLinkSearch(state).find(2),/count/);
});
test('development score bands retain complete grading traces without touching holdout data',()=>{
 const seen=new Set();
 for(const line of readFileSync(new URL('../calibration/development-v4.txt',import.meta.url),'utf8').split('\n')){
  if(!line||line.startsWith('#'))continue;const [givens,score]=line.trim().split(/\s+/);if(seen.has(score))continue;seen.add(score);
  assert.deepEqual(gradeWithSharedGraphs(givens,undefined,undefined,{verifyUnique:true}),reference(givens,undefined,undefined,{verifyUnique:true}),score);
 }
 assert(seen.size>=20);
});
test('cached searches retain reference cancellation checkpoint counts',()=>{
 const state=fromString(corpus.cases[7].givens);let sharedChecks=0,referenceChecks=0;const context=createStrongLinkSearch(state,{check:()=>sharedChecks++});
 for(const count of [3,4,5]){context.find(count);findStrongLinks(state,count,()=>referenceChecks++);}
 assert.equal(sharedChecks,referenceChecks);
});

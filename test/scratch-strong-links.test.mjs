import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {grade} from '../js/engine-v4/grader.js';
import {findStrongLinks} from '../js/engine-v4/strong-links.js';
import {gradeWithScratchTraversal,gradeWithSharedGraphs} from '../js/experimental/shared-graph-grader.js';
import {createStrongLinkSearch} from '../js/experimental/strong-links.js';
import {createGradingProfile} from '../js/experimental/profile.js';
import {fromString,bit} from '../js/engine/grid.js';
import {rngFromString} from '../js/engine/prng.js';
import {buildState} from './fixture-dsl.mjs';
const corpus=JSON.parse(readFileSync(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));
test('scratch grading preserves complete traces and profiles across corpus, development bands and generated samples',()=>{
 const fixtures=corpus.cases.map(f=>f.givens),seen=new Set();
 for(const line of readFileSync(new URL('../calibration/development-v4.txt',import.meta.url),'utf8').split('\n')){
  if(!line||line.startsWith('#'))continue;const [givens,score]=line.trim().split(/\s+/);if(seen.has(score))continue;seen.add(score);fixtures.push(givens);
 }
 const generated=JSON.parse(readFileSync(new URL('../calibration/generated-v4-validation.json',import.meta.url)));
 for(const [i,row]of generated.rows.entries())if(i%10===0&&row.puzzle)fixtures.push(row.puzzle.givens);
 for(const givens of fixtures){const expected=grade(givens,undefined,undefined,{verifyUnique:true});assert.deepEqual(gradeWithScratchTraversal(givens,undefined,undefined,{verifyUnique:true}),expected);}
 for(const f of corpus.cases)for(const verifyUnique of [false,true]){const profile=createGradingProfile();assert.deepEqual(gradeWithScratchTraversal(f.givens,undefined,undefined,{verifyUnique,profile}),grade(f.givens,undefined,undefined,{verifyUnique}));}
});
test('scratch finder preserves fixture results, check counts and read-only state across repeated searches',()=>{
 for(const file of readdirSync(new URL('./fixtures/',import.meta.url)).filter(f=>f.endsWith('.json'))){
  for(const fixture of JSON.parse(readFileSync(new URL('./fixtures/'+file,import.meta.url)))){
   const state=buildState(fixture),values=state.values.slice(),cands=state.cands.slice();let a=0,b=0;
   const scratch=createStrongLinkSearch(state,{traversal:'scratch',check:()=>a++});
   for(const count of [3,4,5,3])assert.deepEqual(scratch.find(count),findStrongLinks(state,count,()=>b++),`${file}/${fixture.name}/${count}`);
   assert.equal(a,b);assert.deepEqual(state.values,values);assert.deepEqual(state.cands,cands);
  }
 }
});
test('deterministic pencilmark cases retain ties, grouped endpoints and positive 3/4/5 deductions',()=>{
 const rng=rngFromString('scratch-traversal-parity'),hits=new Set();let grouped=0;
 for(let trial=0;trial<40;trial++){
  const state=fromString('.'.repeat(81));for(let c=0;c<state.geo.cellCount;c++)if(rng.int(100)>=28)state.cands[c]&=~bit(5);
  const scratch=createStrongLinkSearch(state,{traversal:'scratch'}),sets=createStrongLinkSearch(state);
  for(const n of [3,4,5]){const expected=findStrongLinks(state,n),actual=scratch.find(n);assert.deepEqual(actual,expected);assert.deepEqual(actual,sets.find(n));if(actual){hits.add(n);if(actual.pattern.groups.some(g=>g.length>1))grouped++;}}
 }
 assert.deepEqual(hits,new Set([3,4,5]));assert(grouped>0,'grouped positive deductions are covered');
});
test('positive long-chain proofs remain non-vacuous under scratch traversal',()=>{
 const cells=[1,5,13,16,19,20,26,32,33,40,43,45,46,47,48,49,55,62,65,66],allowed=new Set(cells),state=fromString('.'.repeat(81));
 for(let c=0;c<state.geo.cellCount;c++)if(!allowed.has(c))state.cands[c]&=~bit(5);
 const context=createStrongLinkSearch(state,{traversal:'scratch'});
 for(const count of [4,5]){const step=context.find(count);assert.deepEqual(step,findStrongLinks(state,count));
  for(const {cell:target}of step.eliminations){const proof=[...new Set([...step.pattern.cells,target])],index=new Map(proof.map((c,i)=>[c,i]));let feasible=0;
   for(let mask=0;mask<2**proof.length;mask++){const truth=c=>Boolean(mask&(1<<index.get(c))),selected=proof.filter(truth);
    if(selected.some((c,i)=>selected.slice(i+1).some(d=>state.geo.PEERS[c].includes(d))))continue;
    if(step.pattern.groups.some((g,i)=>i%2===0&&Number(g.some(truth))+Number(step.pattern.groups[i+1].some(truth))!==1))continue;
    feasible++;assert.equal(truth(target),false);
   }assert(feasible>0);
  }
 }
});
test('scratch contexts survive thrown checks, isolate reentrant searches and reject stale state',()=>{
 const state=fromString(corpus.cases[7].givens),error=Error('stop');let calls=0,throwAt=5,reentered=false,nested;
 const context=createStrongLinkSearch(state,{traversal:'scratch',check:()=>{if(++calls===throwAt)throw error;}});
 assert.throws(()=>context.find(5),e=>e===error);throwAt=-1;assert.deepEqual(context.find(5),findStrongLinks(state,5));
 const reentrant=createStrongLinkSearch(state,{traversal:'scratch',check:()=>{if(!reentered){reentered=true;nested=reentrant.find(4);}}});
 assert.deepEqual(reentrant.find(5),findStrongLinks(state,5));assert.deepEqual(nested,findStrongLinks(state,4));
 state.cands[0]^=bit(1);assert.throws(()=>context.find(3),/state changed/);
 assert.throws(()=>createStrongLinkSearch(state,{traversal:'unknown'}),/traversal/);
 assert.deepEqual(gradeWithSharedGraphs(corpus.cases[3].givens),grade(corpus.cases[3].givens),'Set control remains default');
});

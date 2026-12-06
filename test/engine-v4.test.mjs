import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {fromString,popcount,bit} from '../js/engine/grid.js';import {countSolutions} from '../js/engine/uniqueness.js';
import {grade,starsFor} from '../js/engine-v4/grader.js';import {findWXYZWing,findVWXYZWing} from '../js/engine-v4/wings.js';
import {generate,generateWithStats,generateAsync} from '../js/engine-v4/generator.js';import {generateVersion} from '../js/generate-version.js';import {generate as oldGenerate} from '../js/engine/generator.js';
import {buildState} from './fixture-dsl.mjs';

test('engine 4 stars are the aligned SE bands, with original engine-3 bytes preserved',()=>{
 for(const [s,n]of[[14,1],[15,2],[24,2],[25,3],[49,3],[50,4],[64,4],[65,5]])assert.equal(starsFor(s),n);
 const pinned=JSON.parse(readFileSync(new URL('../calibration/frozen-v3.json',import.meta.url)));
 for(const [p,hash]of Object.entries(pinned.engineFilesSha256))assert.equal(createHash('sha256').update(readFileSync(new URL('../'+p,import.meta.url))).digest('hex'),hash,p);
 const seed='g3-2-0123456789';assert.deepEqual(generateVersion(2,seed,{engineVersion:3,maxAttempts:100000}),oldGenerate(2,seed,{maxAttempts:100000}));
});

for(const [size,finder]of[[4,findWXYZWing],[5,findVWXYZWing]])test(`${size}-digit ALS wing has an exhaustive local proof without uniqueness`,()=>{
 const only=size===4?{r1c1:'123',r1c4:'23',r1c7:'34',r2c1:'14',r2c7:'45'}:{r1c1:'123',r1c4:'23',r1c7:'34',r1c8:'45',r2c1:'15',r2c8:'56'};
 const state=buildState({only}),step=finder(state);assert.ok(step);assert.equal(step.score,size===4?56:64);
 const target=size===4?15:16,digit=size;assert.ok(step.eliminations.some(e=>e.cell===target&&e.digit===digit));
 function feasible(extra){const cells=[...new Set([...step.pattern.cells,...(extra?[extra.cell]:[])])],assigned=new Map();let found=false;
  function visit(i){if(i===cells.length){found=true;return;}const c=cells[i],digits=extra&&extra.cell===c?[extra.digit]:Array.from({length:state.geo.size},(_,d)=>d+1).filter(d=>state.cands[c]&bit(d));
   for(const d of digits){if([...assigned].some(([a,v])=>v===d&&state.geo.PEERS[c].includes(a)))continue;assigned.set(c,d);visit(i+1);assigned.delete(c);if(found)return;}}
  visit(0);return found;
 }
 assert.ok(feasible());for(const e of step.eliminations)assert.equal(feasible(e),false,JSON.stringify(e));
 state.cands[9]=bit(4)|bit(5)|bit(6);assert.equal(finder(state),null,'destroy the required bivalue link');
});

test('uniqueness rules require a uniqueness proof and correct the previous UR misrating',()=>{
 const pilot=JSON.parse(readFileSync(new URL('../calibration/generation-study-node.json',import.meta.url))),row=pilot.rows.find(r=>r.independentSE?.score===45);
 const without=grade(row.puzzle.givens),withProof=grade(row.puzzle.givens,undefined,undefined,{verifyUnique:true});
 assert.ok(!without.steps.some(s=>s.technique.startsWith('unique')));assert.equal(withProof.maxScore,45);assert.ok(withProof.steps.some(s=>s.technique==='uniqueRectangle1'));
 assert.equal(grade('.'.repeat(81),undefined,undefined,{verifyUnique:true}).status,'invalid');
 for(const step of withProof.steps){for(const e of step.eliminations)assert.notEqual(withProof.solution[e.cell],e.digit);for(const p of step.placements)assert.equal(withProof.solution[p.cell],p.digit);}
});

test('aligned generator produces unique puzzles in every requested score band',()=>{
 for(const level of [1,2,3,4,5]){const p=generate(level,`v4-smoke:${level}`,{maxAttempts:1000});assert.ok(p);assert.equal(p.engineVersion,4);assert.equal(p.stars,level);assert.equal(countSolutions(fromString(p.givens).values,2),1);
  const g=grade(p.givens,undefined,undefined,{verifyUnique:true});assert.equal(g.stars,level);assert.equal(g.maxScore,p.maxScore);
 }
});
test('async engine 4 reproduces sync results and accepts stop during clue removal',async()=>{
 const options={maxAttempts:1000},seed='g4-3-0123456789';assert.deepEqual((await generateAsync(3,seed,{...options,yieldFn:async()=>{}})).puzzle,generate(3,seed,options));
 let stopped=false,yields=0;const r=await generateAsync(5,'cancel',{maxAttempts:1000,isStopped:()=>stopped,yieldFn:async()=>{yields++;stopped=true;}});assert.equal(r.reason,'stopped');assert.equal(r.puzzle,null);assert.equal(yields,1);assert.equal(r.attempts,1);
 let t=0;assert.equal(generateWithStats(4,'clock',{budgetMs:1,now:()=>++t}).reason,'timeout');
});

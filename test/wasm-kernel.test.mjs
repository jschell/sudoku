import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createWasmSolver} from '../js/wasm/solver.js';
import {countSolutions,solve} from '../js/engine/uniqueness.js';
import {GEO_9x9,makeGeometry,SHAPE_4x4} from '../js/engine/shapes.js';
import {rngFromString} from '../js/engine/prng.js';
import {referenceCount} from './helpers.mjs';
import {fillGrid} from '../js/engine/fill.js';
const solver=await createWasmSolver();
test('Wasm kernel exactly matches counts and first solution across development corpus and seeded masks',async()=>{
 const corpus=JSON.parse(await readFile(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));
 const inputs=corpus.cases.map(f=>Uint8Array.from(f.givens,c=>c==='.'?0:Number(c)));
 for(let seed=0;seed<40;seed++){
  const rng=rngFromString(`wasm-differential:${seed}`),v=fillGrid(rng,GEO_9x9);
  for(const c of rng.shuffle(Array.from({length:81},(_,i)=>i)).slice(0,20+seed))v[c]=0;
  inputs.push(v);if(seed<12)assert.equal(solver.countSolutions(v,2),referenceCount(v,GEO_9x9,2));
 }
 const invalid=new Uint8Array(81);invalid[0]=invalid[1]=1;assert.equal(solver.countSolutions(invalid),referenceCount(invalid,GEO_9x9));
 inputs.push(new Uint8Array(81));
 for(const v of inputs){for(const limit of [1,2,5])assert.equal(solver.countSolutions(v,limit),countSolutions(v,limit));assert.deepEqual(solver.solve(v),solve(v));}
});
test('Wasm validates geometry, inputs and caps, returns independent output copies and rejects corrupt binaries',async()=>{
 assert.throws(()=>solver.countSolutions(new Uint8Array(16),2,makeGeometry(SHAPE_4x4)),RangeError);
 assert.throws(()=>solver.countSolutions(new Uint8Array(81),2,{...GEO_9x9,PEERS:[]}),RangeError);
 assert.throws(()=>solver.countSolutions(Array(81).fill(0)),TypeError);
 assert.throws(()=>solver.countSolutions(new Uint8Array(81).fill(10)),RangeError);
 for(const limit of [0,-1,1.5,Infinity,101])assert.throws(()=>solver.countSolutions(new Uint8Array(81),limit),RangeError);
 const first=solver.solve(new Uint8Array(81)),saved=first.slice();solver.solve(new Uint8Array(81));assert.deepEqual(first,saved);
 await assert.rejects(createWasmSolver({bytes:new Uint8Array([0,1,2])}),/identity mismatch/);
 assert.equal(solver.metadata.memoryBytes,262144);
});

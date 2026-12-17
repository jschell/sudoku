import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWasmSolver} from '../js/wasm/solver.js';

test('diagnostic initialization attributes stages without changing normal solver results',async()=>{
 const normal=await createWasmSolver(),diagnostic=await createWasmSolver({profile:true});
 assert.equal(normal.metadata.initializationProfile,undefined);
 const p=diagnostic.metadata.initializationProfile;
 const names=['manifestLoadMs','binaryLoadMs','hashMs','compileMs','instantiateMs'];
 for(const key of [...names,'totalMs','unattributedMs'])assert.ok(Number.isFinite(p[key])&&p[key]>=0,key);
 const sum=names.reduce((n,key)=>n+p[key],0);
 assert.ok(Math.abs(sum+p.unattributedMs-p.totalMs)<0.001);
 assert.equal(normal.metadata.binarySha256,diagnostic.metadata.binarySha256);
 const v=new Uint8Array(81);v[0]=1;v[10]=2;
 assert.equal(diagnostic.countSolutions(v,2),normal.countSolutions(v,2));
 assert.deepEqual(diagnostic.solve(v),normal.solve(v));
 assert.equal(Object.isFrozen(p),true);
});

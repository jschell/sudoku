import {test} from 'node:test';
import assert from 'node:assert/strict';
import {downloadIdentity} from '../js/synthetic-bench/download.js';
test('download names identify frozen report backend, workload and UTC ISO basic run time',()=>{
 for(const backend of ['js','wasm-uniqueness','paired'])for(const mode of ['quick','full']){
  const report={configuration:{backend,mode},mode:'wrong',date:'2026-12-17T14:55:00-08:00',complete:false};
  const d=downloadIdentity(report);assert.equal(d.filename,`sudoku-device-benchmark-${backend==='wasm-uniqueness'?'wasm':backend}-${mode}-20261217T225500Z.json`);assert.equal(d.timestampSource,'run-start');
 }
 const d=downloadIdentity({mode:'quick',date:'invalid'},new Date('2026-12-17T22:00:00Z'));
 assert.equal(d.timestampSource,'download-time');assert.match(d.filename,/20261217T220000Z.json$/);
 assert.throws(()=>downloadIdentity({mode:'invalid'}));
});

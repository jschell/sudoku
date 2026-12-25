import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {selectPrintBatch,foldedOrder} from '../js/print-batch.js';
const catalog=JSON.parse(readFileSync(new URL('../packs/catalog.json',import.meta.url))),profiles=JSON.parse(readFileSync(new URL('../puzzles/challenge-v1.json',import.meta.url))).profiles;
const puzzles=[catalog.starter,...catalog.entries].flatMap(d=>JSON.parse(readFileSync(new URL('../'+d.url,import.meta.url))).puzzles.map(([v,i,givens,stars,maxScore,effort,seScore])=>({id:`p${v}-${i+1}`,givens,stars,maxScore,effort,seScore,challenge:profiles[`p${v}-${i+1}`]})));
test('batch selection is distinct, level/preference aligned and leaves its inputs unchanged',()=>{
 const original=JSON.stringify(puzzles);for(let level=1;level<=5;level++)for(const preference of ['any','gentle','standard','challenging']){const batch=selectPrintBatch(puzzles,{level,preference,count:4});assert.equal(new Set(batch.map(p=>p.id)).size,4);assert.equal(new Set(batch.map(p=>p.givens)).size,4);if(preference!=='any')assert.ok(batch.every(p=>p.challenge===preference));const rating=p=>p.seScore<15?1:p.seScore<25?2:p.seScore<50?3:p.seScore<65?4:5;assert.ok(batch.every(p=>rating(p)===level));}assert.equal(JSON.stringify(puzzles),original);
});
test('multi-sheet booklets use every page once and keep front/back pairs in sheet order',()=>{
 assert.deepEqual(foldedOrder(8),[[7,0],[1,6],[5,2],[3,4]]);
 assert.deepEqual(foldedOrder(8,'separate'),[[3,0],[1,2],[7,4],[5,6]]);
 for(const count of [4,8,12,16,20])for(const layout of ['booklet','separate']){
  const faces=foldedOrder(count,layout);
  assert.equal(faces.length,count/2);
  assert.deepEqual(faces.flat().sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i));
  for(let i=0;i<faces.length;i+=2){
   if(layout==='booklet')for(const face of faces.slice(i,i+2))assert.equal(face[0]+face[1],count-1);
   else assert.deepEqual(faces.slice(i,i+2).flat().sort((a,b)=>a-b),[i*2,i*2+1,i*2+2,i*2+3]);
  }
  const batch=selectPrintBatch(puzzles,{level:2,count});assert.equal(new Set(batch.map(p=>p.id)).size,count);
 }
 for(const count of [0,3,5,24,8.5]){assert.throws(()=>foldedOrder(count));assert.throws(()=>selectPrintBatch(puzzles,{level:2,count}));}
 assert.throws(()=>foldedOrder(8,'unknown'));
});
test('current base is excluded, duplicate rows cannot fill a batch, and seeds vary selection',()=>{
 const opts={level:1,count:2,excludeId:puzzles[0].id+'~old'};assert.ok(selectPrintBatch(puzzles,opts).every(p=>p.id!==puzzles[0].id));assert.throws(()=>selectPrintBatch([puzzles[0],puzzles[0]],{level:1,count:2}),/Only 1/);assert.notDeepEqual(selectPrintBatch(puzzles,{level:1,seed:'one'}),selectPrintBatch(puzzles,{level:1,seed:'two'}));assert.deepEqual(foldedOrder(4),[[3,0],[1,2]]);assert.deepEqual(foldedOrder(2),[[0,1]]);
});

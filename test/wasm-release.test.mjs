import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

test('static release caches the matching Wasm binary, glue and manifest together',()=>{
 const out=mkdtempSync(join(tmpdir(),'sudoku-wasm-release-'));
 try{
  execFileSync(process.execPath,['tools/build-site.mjs',out]);
  const files=JSON.parse(readFileSync(join(out,'precache.json'),'utf8'));
  for(const path of ['js/wasm/solver.js','js/wasm/sudoku-core-v1.wasm','js/wasm/sudoku-core-v1.json','js/experimental/generator.js','js/experimental/grader.js','js/experimental/profile.js'])assert.ok(files.includes(path),`${path} missing from offline release`);
  const manifest=JSON.parse(readFileSync(join(out,'js/wasm/sudoku-core-v1.json'),'utf8'));
  const bytes=readFileSync(join(out,'js/wasm/sudoku-core-v1.wasm'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.binarySha256);
  assert.equal(bytes.length,manifest.bytes);
  assert.ok(!readFileSync(join(out,'sw.js'),'utf8').includes('__VERSION__'));
 }finally{rmSync(out,{recursive:true,force:true});}
});

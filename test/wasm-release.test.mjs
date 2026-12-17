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
  for(const path of ['release.json','js/synthetic-bench/release.js','js/wasm/solver.js','js/wasm/sudoku-core-v1.wasm','js/wasm/sudoku-core-v1.json','js/experimental/generator.js','js/experimental/grader.js','js/experimental/profile.js'])assert.ok(files.includes(path),`${path} missing from offline release`);
  const manifest=JSON.parse(readFileSync(join(out,'js/wasm/sudoku-core-v1.json'),'utf8'));
  const bytes=readFileSync(join(out,'js/wasm/sudoku-core-v1.wasm'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.binarySha256);
  assert.equal(bytes.length,manifest.bytes);
  const release=JSON.parse(readFileSync(join(out,'release.json'),'utf8')).diagnostics;
  assert.match(release.buildId,/^[a-f0-9]{12}$/);assert.equal(release.version,'1.0.0');
  assert.deepEqual(release.kernel,{abiVersion:manifest.abiVersion,bytes:manifest.bytes,binarySha256:manifest.binarySha256});
  const html=readFileSync(join(out,'synthetic-bench.html'),'utf8'),glue=readFileSync(join(out,'js/synthetic-bench/release.js'),'utf8');
  assert.ok(html.includes(`data-build="${release.buildId}"`));assert.ok(glue.includes(`'${release.buildId}'`));
  assert.ok(!html.includes('__DIAGNOSTIC_BUILD__'));assert.ok(!glue.includes('__DIAGNOSTIC_KERNEL__'));
  assert.ok(readFileSync(join(out,'sw.js'),'utf8').includes(`const VERSION = '${release.buildId}'`));
  execFileSync(process.execPath,['tools/build-site.mjs',out]);
  assert.equal(JSON.parse(readFileSync(join(out,'release.json'),'utf8')).diagnostics.buildId,release.buildId);
 }finally{rmSync(out,{recursive:true,force:true});}
});

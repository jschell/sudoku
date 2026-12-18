#!/usr/bin/env node
// Assemble the GitHub Pages site: copy the app files, write precache.json (every file the
// service worker caches) and stamp sw.js with a hash of their contents, so each deploy that
// changes any file is a new service worker version (README "Updates").
//   node tools/build-site.mjs [outDir=_site]
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { DIAGNOSTIC_VERSION } from '../js/synthetic-bench/release.js';

const root = new URL('..', import.meta.url).pathname;
const out = process.argv[2] ?? join(root, '_site');
export const SITE_FILES = ['index.html', 'app.css', 'manifest.webmanifest', 'check.html', 'bench.html', 'generation-study.html', 'synthetic-bench.html', 'grading-bench.html', 'icons', 'js', 'puzzles', 'packs'];

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of SITE_FILES) cpSync(join(root, f), join(out, f), { recursive: true });

const files = walk(out).map((p) => relative(out, p)).filter(f=>!f.startsWith('packs/')&&(!f.startsWith('puzzles/')||['puzzles/starter-v1.json','puzzles/library-bootstrap-v1.json','puzzles/challenge-v1.json'].includes(f))).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
hash.update('tools/build-site.mjs').update(readFileSync(new URL(import.meta.url)));
hash.update('sw.js').update(readFileSync(join(root,'sw.js')));
const version = hash.digest('hex').slice(0, 12);
// Stamp identity into both the HTML and the executed module. The ID hashes the
// source payload (with placeholders); generated identity files do not hash themselves.
const kernelManifest=JSON.parse(readFileSync(join(out,'js/wasm/sudoku-core-v1.json'),'utf8'));
const kernel={abiVersion:kernelManifest.abiVersion,bytes:kernelManifest.bytes,binarySha256:kernelManifest.binarySha256};
for(const path of ['synthetic-bench.html','grading-bench.html','js/synthetic-bench/release.js']){
 const source=readFileSync(join(out,path),'utf8').replaceAll('__DIAGNOSTIC_BUILD__',version).replace('null /* __DIAGNOSTIC_KERNEL__ */',JSON.stringify(kernel));
 writeFileSync(join(out,path),source);
}
writeFileSync(join(out,'release.json'),JSON.stringify({format:1,diagnostics:{version:DIAGNOSTIC_VERSION,buildId:version,kernel}},null,2)+'\n');
writeFileSync(join(out, 'precache.json'), JSON.stringify(['./', ...files, 'release.json', 'precache.json'], null, 1) + '\n');
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'sw.js'), 'utf8').replace('__VERSION__', version));
console.log(`site in ${out}: ${files.length + 3} files, version ${version}`);

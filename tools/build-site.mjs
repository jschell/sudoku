#!/usr/bin/env node
// Assemble the GitHub Pages site: copy the app files, write precache.json (every file the
// service worker caches) and stamp sw.js with a hash of their contents, so each deploy that
// changes any file is a new service worker version (README "Updates").
//   node tools/build-site.mjs [outDir=_site]
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const out = process.argv[2] ?? join(root, '_site');
export const SITE_FILES = ['index.html', 'app.css', 'manifest.webmanifest', 'check.html', 'bench.html', 'generation-study.html', 'synthetic-bench.html', 'icons', 'js', 'puzzles', 'packs'];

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
const version = hash.digest('hex').slice(0, 12);
writeFileSync(join(out, 'precache.json'), JSON.stringify(['./', ...files, 'precache.json'], null, 1) + '\n');
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'sw.js'), 'utf8').replace('__VERSION__', version));
console.log(`site in ${out}: ${files.length + 2} files, version ${version}`);

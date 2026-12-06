#!/usr/bin/env node
// Build the bundled pack (engine spec §9.1). One worker per CPU core; output is
// deterministic for a seed and counts, whatever the number of workers.
//   node tools/build-pack.mjs [--counts=750,750,700,550,750] [--seed=pack-v1]
//        [--symmetry=rot180] [--out=puzzles/pack-v1.txt] [--workers=N] [--created=YYYY-MM-DD]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import os from 'node:os';
import { generateWithStats } from '../js/engine/generator.js';
import { serializePack } from '../js/engine/packfile.js';
import { ENGINE_VERSION } from '../js/engine/version.js';

if (!isMainThread) {
  const { symmetry } = workerData;
  parentPort.on('message', ({ stars, seed, k }) => {
    const t0 = performance.now();
    const r = generateWithStats(stars, seed, { symmetry, maxAttempts: 1e6 });
    parentPort.postMessage({ k, ms: performance.now() - t0, attempts: r.attempts, puzzle: r.puzzle });
  });
} else {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => {
    const a = args.find((x) => x.startsWith(`--${name}=`));
    return a ? a.slice(name.length + 3) : dflt;
  };
  const counts = opt('counts', '750,750,700,550,750').split(',').map(Number);
  const seed = opt('seed', 'pack-v2');
  const symmetry = opt('symmetry', 'rot180');
  const out = opt('out', 'puzzles/pack-v2.txt');
  const created = opt('created', new Date().toISOString().slice(0, 10));
  const nWorkers = Number(opt('workers', String(Math.max(1, os.availableParallelism?.() ?? os.cpus().length))));

  const jobs = [];
  counts.forEach((c, i) => { for (let n = 0; n < c; n++) jobs.push({ stars: i + 1, seed: `${seed}:${i + 1}:${n}` }); });
  const results = new Array(jobs.length);
  const stats = counts.map(() => ({ ms: 0, attempts: 0, n: 0 }));
  const t0 = Date.now();
  let next = 0, done = 0;

  await new Promise((resolve, reject) => {
    const workers = [];
    const feed = (w) => {
      if (next >= jobs.length) return; // idle until all are done
      const k = next++;
      w.postMessage({ ...jobs[k], k });
    };
    for (let i = 0; i < Math.min(nWorkers, jobs.length); i++) {
      const w = new Worker(new URL(import.meta.url), { workerData: { symmetry } });
      w.on('message', ({ k, ms, attempts, puzzle }) => {
        if (!puzzle) { reject(new Error(`no puzzle for ${jobs[k].seed}`)); return; }
        results[k] = puzzle;
        const s = stats[jobs[k].stars - 1];
        s.ms += ms; s.attempts += attempts; s.n++;
        if (++done % 250 === 0) console.error(`${done}/${jobs.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
        if (done === jobs.length) { for (const x of workers) x.terminate(); resolve(); }
        else feed(w);
      });
      w.on('error', reject);
      workers.push(w);
      feed(w);
    }
  });

  // De-duplicate by exact givens (spec §9.1; transform-duplicates are not detected).
  const seen = new Set();
  const puzzles = results.filter((p) => !seen.has(p.givens) && seen.add(p.givens));
  const dupes = results.length - puzzles.length;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, serializePack({ packVersion: 2, engine: ENGINE_VERSION, created, puzzles, levels: counts.length }));

  const wall = (Date.now() - t0) / 1000;
  const summary = {
    out, seed, symmetry, engine: ENGINE_VERSION, workers: nWorkers, wallSeconds: Math.round(wall), duplicatesDropped: dupes,
    perLevel: stats.map((s, i) => ({
      stars: i + 1, puzzles: s.n, attempts: s.attempts, cpuSeconds: Math.round(s.ms / 100) / 10,
      perCpuHour: s.ms ? Math.round((s.n / s.ms) * 3600 * 1000) : null,
    })),
    cpu: os.cpus()[0]?.model ?? 'unknown', runtime: `node ${process.version}`,
  };
  console.log(JSON.stringify(summary, null, 2));
}

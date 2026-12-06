// Deterministic, public-domain bank selection, graded by this engine. Never overwrites pack v1.
// node tools/build-diverse-pack.mjs /path/to/pinned-bank [--limit=750] [--workers=4]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { grade, starsFor } from '../js/engine/grader.js';
import { acceptable } from '../js/engine/generator.js';
import { ENGINE_VERSION } from '../js/engine/version.js';
import { parsePack, serializePack } from '../js/engine/packfile.js';
import { parseReference } from './calibrate-lib.mjs';

if (!isMainThread) {
  const out = [];
  for (const item of workerData.items) {
    const g = grade(item.givens);
    const clues = [...item.givens].filter((c) => c !== '.').length;
    if (!g.stars || !acceptable(g, g.stars, clues)) continue;
    // Pack quality filter, not a change to the grader or its evaluation samples.
    if (g.stars !== starsFor(item.se) || Math.abs(g.maxScore - item.se) > 1) continue;
    out.push({ ...item, stars: g.stars, maxScore: g.maxScore, effort: g.effort,
      hardest: g.steps.find((s) => s.score === g.maxScore).technique });
  }
  parentPort.postMessage(out);
} else {
  const bank = process.argv[2], commit = 'd8c8ebaee0c08c412cfba96af1923dfa61c83317';
  if (!bank || execFileSync('git', ['-C', bank, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== commit) throw new Error(`use bank commit ${commit}`);
  const opt = (key, fallback) => Number(process.argv.find((a) => a.startsWith(`--${key}=`))?.split('=')[1] ?? fallback);
  const limit = opt('limit', 1500), workers = opt('workers', 4);
  const calibration = new URL('../calibration/', import.meta.url);
  const excluded = new Set(['reference-se-v1', 'stratified-v2', 'holdout-v2', 'stratified-v3', 'holdout-v3']
    .flatMap((f) => parseReference(readFileSync(new URL(`${f}.txt`, calibration), 'utf8')).map((p) => p.givens)));
  const countsBySE = {}, unique = new Set(), items = [];
  for (const name of ['easy.txt', 'medium.txt', 'hard.txt', 'diabolical.txt']) {
    for (const line of readFileSync(join(bank, name), 'utf8').trim().split('\n')) {
      const [, raw, rating] = line.trim().split(/\s+/), givens = raw.replace(/0/g, '.'), se = Math.round(Number(rating) * 10);
      if (se > 74 || excluded.has(givens) || unique.has(givens) || (countsBySE[se] ?? 0) >= (se === 54 ? Math.max(limit, 6000) : limit)) continue;
      unique.add(givens); countsBySE[se] = (countsBySE[se] ?? 0) + 1;
      items.push({ givens, se, order: items.length });
    }
  }
  console.error(`Grading ${items.length} candidates across ${Object.keys(countsBySE).length} published scores`);
  const chunks = Array.from({ length: workers }, (_, i) => items.filter((_, k) => k % workers === i));
  const cache = `/tmp/sudoku-v3-candidates-${limit}.json`;
  const resume = process.argv.find((a) => a.startsWith('--accepted='))?.slice(11);
  const accepted = resume ? JSON.parse(readFileSync(resume, 'utf8')) : (await Promise.all(chunks.map((items) => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { items } });
    w.on('message', resolve); w.on('error', reject); w.on('exit', (code) => { if (code) reject(new Error(`worker exit ${code}`)); });
  })))).flat().sort((a, b) => a.order - b.order);
  writeFileSync(cache, JSON.stringify(accepted));
  const goals = [750, 750, 700, 550, 750];
  const scoreTargets = { 1: [12, 15, 17, 20, 23], 2: [25, 26, 28, 30], 3: [32, 34, 36, 38, 40], 4: [41, 42, 43, 44, 50, 52, 54], 5: [71, 72, 73, 74] };
  const chosen = [], availability = {}, selection = {};
  for (let stars = 1; stars <= goals.length; stars++) {
    const pool = accepted.filter((p) => p.stars === stars), picked = new Set(), frequencies = {};
    availability[stars] = {};
    for (const p of pool) availability[stars][p.maxScore] = (availability[stars][p.maxScore] ?? 0) + 1;
    const take = (p) => { picked.add(p.givens); chosen.push(p); const key = `${p.maxScore}:${p.hardest}`; frequencies[key] = (frequencies[key] ?? 0) + 1; };
    for (const score of scoreTargets[stars] ?? []) {
      const eligible = pool.filter((p) => p.maxScore === score).slice(0, score === 54 ? 10 : 20);
      if (eligible.length < (score === 54 ? 10 : 20)) throw new Error(`insufficient quota at ${stars} stars / ${score}; availability ${JSON.stringify(availability)}`);
      for (const p of eligible) take(p);
    }
    if (stars === 5) for (const technique of ['xCycle', 'xChain', 'aic']) {
      const eligible = pool.filter((p) => p.hardest === technique).slice(0, 20);
      // Keep rare pure-chain families when available; numeric bands remain hard quotas.
      for (const p of eligible) if (!picked.has(p.givens)) take(p);
    }
    while (picked.size < goals[stars - 1]) {
      const available = pool.filter((p) => !picked.has(p.givens));
      available.sort((a, b) => (frequencies[`${a.maxScore}:${a.hardest}`] ?? 0) - (frequencies[`${b.maxScore}:${b.hardest}`] ?? 0) || a.order - b.order);
      if (!available.length) throw new Error(`insufficient ${stars}-star candidates`);
      take(available[0]);
    }
    selection[stars] = frequencies;
  }
  const text = serializePack({ packVersion: 2, engine: ENGINE_VERSION, created: '2026-12-05', puzzles: chosen });
  const parsed = parsePack(text);
  writeFileSync(new URL('../puzzles/pack-v2.txt', import.meta.url), text);
  writeFileSync(new URL('pack-v2-selection.json', calibration), JSON.stringify({
    bankCommit: commit, engine: ENGINE_VERSION, packVersion: 2, limitPerPublishedScore: limit, workers,
    policy: { counts: goals, minimumPerTargetScore: 20, rareHiddenQuadMinimum: 10, scoreTargets, masterTechniques: ['xCycle', 'xChain', 'aic'], maximumScoreShare: 0.5,
      externalFilter: 'same stars and score within 0.1 of published SE; acceptable() clue/hard-step limits retained', referenceOverlap: 0 },
    packSha256: createHash('sha256').update(text).digest('hex'), candidates: items.length, accepted: accepted.length,
    availability, selection, sourceRatings: Object.fromEntries(chosen.map((p) => [p.givens, p.se])),
  }, null, 2) + '\n');
  console.log(JSON.stringify({ counts: parsed.header.counts, availability, selection }));
}

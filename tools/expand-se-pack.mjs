// Build an expanded pack without rewriting either previously published pack identity.
// Phase 1: node tools/expand-se-pack.mjs BANK candidates.json
// Phase 2: node tools/expand-se-pack.mjs BANK candidates.json SE-output.txt
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { grade } from '../js/engine/grader.js';
import { acceptable, CLUE_RANGES } from '../js/engine/generator.js';
import { parsePack, serializePack } from '../js/engine/packfile.js';
import { difficultyForScore } from '../js/difficulty.js';
import { parseReference } from './calibrate-lib.mjs';
import { parseSETraces, SE_RELEASE, SE_JAR_SHA256 } from './se-audit-lib.mjs';
const [bank, candidatePath, auditPath] = process.argv.slice(2);
const bankCommit = 'd8c8ebaee0c08c412cfba96af1923dfa61c83317';
if (!bank || !candidatePath || execFileSync('git', ['-C', bank, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== bankCommit) throw Error('Use the pinned bank and a candidate JSON path');
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const old = parsePack(read('puzzles/pack-v2.txt'));
const prior = JSON.parse(read('calibration/pack-se-v2.json'));
const referenceNames = ['reference-se-v1', 'stratified-v2', 'holdout-v2', 'stratified-v3', 'holdout-v3'];
const excluded = new Set(referenceNames.flatMap(n => parseReference(read(`calibration/${n}.txt`)).map(p => p.givens)));
const counts = [0,0,0,0,0,0];
for (const p of old.puzzles) counts[difficultyForScore(prior.ratings[p.givens])]++;
if (!auditPath) {
  const seen = new Set([...excluded, ...old.puzzles.map(p => p.givens)]);
  const pools = Array.from({length: 6}, () => []), perPublishedScore = {};
  const targets = counts.map((n,i) => i ? Math.ceil(Math.max(0,750-n)*1.3) + (n<750 ? 10 : 0) : 0);
  for (const name of ['easy.txt','medium.txt','hard.txt','diabolical.txt']) {
    console.error('Scanning',name,pools.slice(1).map(p=>p.length));
    for (const line of readFileSync(join(bank,name),'utf8').trim().split('\n')) {
      const [,raw,rating] = line.trim().split(/\s+/);
      const givens = raw.replace(/0/g,'.'), publishedSE = Math.round(Number(rating)*10), level = difficultyForScore(publishedSE);
      if ((publishedSE > 54 && publishedSE < 65) || publishedSE > 74 || (level === 4 && (perPublishedScore[publishedSE]??0)>=350) || seen.has(givens) || pools[level].length >= targets[level]) continue;
      seen.add(givens);
      const clues = [...givens].filter(c=>c!=='.').length;
      if (clues < 22 || clues > (level < 3 ? 45 : 32)) continue;
      const g = grade(givens);
      const expertSingleStep = level === 4 && g.status === 'solved' && g.stars && g.hardSteps >= 1 && clues >= CLUE_RANGES[g.stars][0] && clues <= CLUE_RANGES[g.stars][1];
      if (!g.stars || !(acceptable(g,g.stars,clues) || expertSingleStep) || (level !== 4 && (difficultyForScore(g.maxScore)!==level || Math.abs(g.maxScore-publishedSE)>1))) continue;
      if (pools[level].length%100===0) console.error('accepted',level,pools[level].length);
      perPublishedScore[publishedSE]=(perPublishedScore[publishedSE]??0)+1;
      pools[level].push({givens,stars:g.stars,maxScore:g.maxScore,effort:g.effort,publishedSE,hardest:g.steps.find(s=>s.score===g.maxScore).technique});
    }
  }
  const candidates = pools.flat();
  writeFileSync(candidatePath, JSON.stringify(candidates,null,2)+'\n');
  writeFileSync(candidatePath+'.txt',candidates.map(p=>p.givens).join('\n')+'\n');
  console.log(JSON.stringify({before:counts.slice(1),targets:targets.slice(1),candidates:pools.slice(1).map(p=>p.length)}));
} else {
  const records = parseSETraces(readFileSync(auditPath,'utf8'));
  const candidates = JSON.parse(readFileSync(candidatePath,'utf8'));
  if (Object.keys(records).length!==candidates.length || candidates.some(p=>!records[p.givens])) throw Error('Incomplete independent audit');
  const selected=[], frequencies={};
  for (const p of old.puzzles) { const key=prior.ratings[p.givens]; frequencies[key]=(frequencies[key]??0)+1; }
  // Round-robin across available scores and hardest techniques in each target level.
  for (let level=1;level<=5;level++) {
    const pool=candidates.filter(p=>difficultyForScore(records[p.givens].se)===level);
    while(counts[level]<750) {
      pool.sort((a,b)=>(frequencies[records[a.givens].se]??0)-(frequencies[records[b.givens].se]??0)||a.givens.localeCompare(b.givens));
      const p=pool.shift();if(!p)throw Error(`Insufficient independently rated level ${level}: ${counts[level]}`);
      selected.push(p);counts[level]++;const key=records[p.givens].se;frequencies[key]=(frequencies[key]??0)+1;
    }
  }
  const text=serializePack({packVersion:3,engine:3,created:'2026-12-06',puzzles:[...old.puzzles,...selected]});
  const pack=parsePack(text), packSha256=createHash('sha256').update(text).digest('hex');
  const ratings={...prior.ratings,...Object.fromEntries(selected.map(p=>[p.givens,records[p.givens].se]))};
  writeFileSync(new URL('../puzzles/pack-v3.txt',import.meta.url),text);
  writeFileSync(new URL('../puzzles/se-ratings-v3.json',import.meta.url),JSON.stringify({packSha256,release:SE_RELEASE,ratings:Object.fromEntries(pack.puzzles.map(p=>[p.id,ratings[p.givens]]))})+'\n');
  writeFileSync(new URL('../calibration/pack-se-v3.json',import.meta.url),JSON.stringify({release:SE_RELEASE,jarSha256:SE_JAR_SHA256,options:prior.options,packSha256,priorPackSha256:prior.packSha256,ratings},null,2)+'\n');
  writeFileSync(new URL('../calibration/pack-v3-selection.json',import.meta.url),JSON.stringify({bankCommit,packSha256,counts:counts.slice(1),added:selected.length,candidates:candidates.length,referenceOverlap:0,policy:'Retain all pack-v2 bases; add distinct public-domain bank puzzles with original clue limits; Expert additions may require one hardest-level step rather than the historical two-step heuristic, and independent default-SE determines the application level even when the local solver finds a cheaper path; other additions retain numeric agreement within 0.1, independently re-rate additions with pinned default SE; require at least 750 per application level.',frequencies,additions:selected.map(p=>({givens:p.givens,publishedSE:p.publishedSE,se:records[p.givens].se,hardest:p.hardest}))},null,2)+'\n');
  console.log(JSON.stringify({counts:counts.slice(1),added:selected.length,total:pack.puzzles.length}));
}

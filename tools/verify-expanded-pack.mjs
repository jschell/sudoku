// Release gate for the expanded application bank. Prior calibration evidence stays frozen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parsePack } from '../js/engine/packfile.js';
import { grade } from '../js/engine/grader.js';
import { acceptable, CLUE_RANGES } from '../js/engine/generator.js';
import { difficultyForScore } from '../js/difficulty.js';
import { parseReference } from './calibrate-lib.mjs';
import { SE_JAR_SHA256, SE_RELEASE } from './se-audit-lib.mjs';
import { randomTransform, applyTransform } from '../js/engine/transforms.js';
import { rngFromString } from '../js/engine/prng.js';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const text=read('puzzles/pack-v3.txt'), pack=parsePack(text), old=parsePack(read('puzzles/pack-v2.txt'));
const evidence=JSON.parse(read('calibration/pack-se-v3.json')), selection=JSON.parse(read('calibration/pack-v3-selection.json'));
const digest=createHash('sha256').update(text).digest('hex');
assert.equal(evidence.packSha256,digest); assert.equal(selection.packSha256,digest);
assert.equal(evidence.jarSha256,SE_JAR_SHA256);assert.equal(evidence.release,SE_RELEASE);
assert.equal(Object.keys(evidence.ratings).length,pack.puzzles.length);
const previous=new Map(old.puzzles.map(p=>[p.givens,p]));
const excluded=new Set(['reference-se-v1','stratified-v2','holdout-v2','stratified-v3','holdout-v3'].flatMap(n=>parseReference(read(`calibration/${n}.txt`)).map(p=>p.givens)));
const counts=[0,0,0,0,0,0], scoreCounts={};let added=0;
for(const p of pack.puzzles) {
  assert.ok(!excluded.has(p.givens),p.id+': reference overlap');
  const se=evidence.ratings[p.givens];assert.ok(Number.isInteger(se)&&se>0,p.id);
  const level=difficultyForScore(se); counts[level]++; scoreCounts[level]??={};scoreCounts[level][se]=(scoreCounts[level][se]??0)+1;
  if(previous.has(p.givens)) { const base=previous.get(p.givens);assert.deepEqual([p.stars,p.maxScore,p.effort],[base.stars,base.maxScore,base.effort]);previous.delete(p.givens);continue; }
  added++;
  const g=grade(p.givens), clues=[...p.givens].filter(c=>c!=='.').length;
  const expertSingleStep=difficultyForScore(se)===4 && g.status==='solved' && g.hardSteps>=1 && clues>=CLUE_RANGES[g.stars][0] && clues<=CLUE_RANGES[g.stars][1];
  assert.ok(acceptable(g,p.stars,clues)||expertSingleStep,p.id);
  if (difficultyForScore(se)!==4) assert.equal(difficultyForScore(g.maxScore),difficultyForScore(se),p.id+': local/SE level disagreement');
  for(let i=0;i<2;i++) {
    const t=randomTransform(rngFromString(`pack3:${p.id}:${i}`)), transformed=grade(applyTransform(t,p.givens));
    assert.equal(transformed.status,'solved',p.id);assert.equal(transformed.maxScore,p.maxScore,p.id+': transformed score');assert.equal(transformed.stars,p.stars,p.id);
  }
}
assert.equal(previous.size,0,'lost prior puzzle');assert.equal(added,selection.added);
assert.ok(counts.slice(1).every(n=>n>=750),'at least 750 distinct bases per aligned level');
assert.deepEqual(counts.slice(1),selection.counts);
for (let level=2;level<=5;level++) assert.ok(Math.max(...Object.values(scoreCounts[level]))<=counts[level]/2,`level ${level}: score concentration exceeds half`);
console.log(`Expanded bank: ${pack.puzzles.length} distinct bases, ${added} additions, aligned counts ${counts.slice(1)}, two transforms per addition: OK`);

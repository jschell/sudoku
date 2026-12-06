// Independent release gate for engine 4. Historical engine-3/pack evidence stays frozen.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {grade} from '../js/engine-v4/grader.js';import {grade as oldGrade} from '../js/engine/grader.js';import {fromString} from '../js/engine/grid.js';import {solve} from '../js/engine/uniqueness.js';
import {difficultyForScore} from '../js/difficulty.js';import {applyTransform,randomTransform} from '../js/engine/transforms.js';import {rngFromString} from '../js/engine/prng.js';
import {parseReference} from './calibrate-lib.mjs';import {SE_JAR_SHA256,SE_RELEASE,parseSETraces} from './se-audit-lib.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),json=p=>JSON.parse(read(p)),hash=s=>createHash('sha256').update(s).digest('hex');
const frozen=json('calibration/frozen-v4-samples.json'),plan=json('calibration/frozen-v4-generator.json'),generated=json('calibration/generated-v4-validation.json');
for(const [file,digest]of Object.entries(plan.sourceHashes))assert.equal(hash(read(`js/engine-v4/${file}.js`)),digest,`changed engine 4 ${file}; re-evaluate on a new generated sample`);
const referenceAudit=json('calibration/reference-se-v4.json'),generatedAudit=json('calibration/generated-se-v4.json');
for(const [kind,audit]of [['reference',referenceAudit],['generated',generatedAudit]]){
 assert.equal(audit.release,SE_RELEASE);assert.equal(audit.jarSha256,SE_JAR_SHA256);assert.deepEqual(audit.options,{threads:1,batch:0,revisedRating:0,techniques:'default'});
 const raw=parseSETraces(read(`calibration/${kind}-se-v4-output.txt`));assert.equal(Object.keys(raw).length,Object.keys(audit.records).length);
 for(const [g,r]of Object.entries(audit.records))assert.equal(r.se,raw[g]?.se);
}
function checkedGrade(givens){
 const g=grade(givens,undefined,undefined,{verifyUnique:true}),solution=g.solution??solve(fromString(givens).values);assert.ok(solution,'unique reference is solvable');
 assert.notEqual(g.status,'invalid');for(const step of g.steps){for(const p of step.placements)assert.equal(solution[p.cell],p.digit,`${step.technique}: invalid placement`);for(const e of step.eliminations)assert.notEqual(solution[e.cell],e.digit,`${step.technique}: invalid elimination`);}
 return g;
}
const references=[],evaluation=[];
for(const name of ['development-v4','holdout-v4']){
 const text=read(`calibration/${name}.txt`);assert.equal(hash(text),frozen.hashes[name]);const items=parseReference(text),rows=[];
 for(const p of items){references.push(p.givens);const se=referenceAudit.records[p.givens]?.se;assert.ok(se);const expected=difficultyForScore(se),g=checkedGrade(p.givens),old=oldGrade(p.givens);
 rows.push({expected,current:g.status==='solved'?g.stars:null,old:old.status==='solved'?difficultyForScore(old.maxScore):null});}
 const summary=[1,2,3,4,5].map(level=>{const group=rows.filter(r=>r.expected===level),current=group.filter(r=>r.current===level).length,old=group.filter(r=>r.old===level).length;assert.ok(current>=old,`${name}: regression at level ${level}`);return{level,n:group.length,current,old};});evaluation.push({name,summary});
}
assert.equal(Object.keys(referenceAudit.records).length,references.length);assert.equal(hash(references.join('\n')+'\n'),referenceAudit.inputSha256);
assert.deepEqual(generated.plan,plan);assert.equal(generated.rows.length,plan.runsPerLevelAndSymmetry*4);
const generatedGivens=generated.rows.filter(r=>r.puzzle).map(r=>r.puzzle.givens);assert.equal(new Set(generatedGivens).size,generatedGivens.length);assert.equal(hash(generatedGivens.join('\n')+'\n'),generatedAudit.inputSha256);assert.equal(Object.keys(generatedAudit.records).length,generatedGivens.length);
const seen=new Set(references);for(const p of generatedGivens)assert.ok(!seen.has(p),'generated/reference overlap');
let transforms=0,numericDrift=0;
for(const row of generated.rows){
 if(!row.puzzle)continue;const p=row.puzzle,se=generatedAudit.records[p.givens]?.se;assert.ok(se);assert.equal(row.independentSE.score,se);assert.equal(row.independentSE.level,difficultyForScore(se));
 const g=checkedGrade(p.givens);assert.equal(g.status,'solved');assert.equal(g.stars,row.level);assert.equal(g.maxScore,p.maxScore);
 for(let i=0;i<2;i++){
  const transformed=applyTransform(randomTransform(rngFromString(`v4-release:${row.seed}:${i}`)),p.givens),next=checkedGrade(transformed);assert.equal(next.status,'solved');assert.equal(next.stars,g.stars,`category drift ${row.seed} transform ${i}`);transforms++;if(next.maxScore!==g.maxScore)numericDrift++;
 }
}
const generatedSummary=[4,5].map(level=>{
 const rows=generated.rows.filter(r=>r.level===level),ok=rows.filter(r=>r.puzzle),agreed=ok.filter(r=>r.independentSE.level===level).length;
 assert.ok(ok.length/rows.length>=.95,`insufficient ${level}-star generation yield`);assert.ok(agreed/ok.length>=plan.criteria.minimumIndependentCategoryAgreement,`insufficient ${level}-star independent agreement`);
 const sorted=ok.map(r=>r.elapsedMs).sort((a,b)=>a-b),result={level,runs:rows.length,generated:ok.length,independentMatches:agreed,p50Ms:sorted[Math.ceil(sorted.length*.5)-1],p95Ms:sorted[Math.ceil(sorted.length*.95)-1],maxMs:sorted.at(-1)};
 assert.deepEqual(result,generated.summary.find(s=>s.level===level));assert.ok(result.maxMs<=plan.budgetMs,'generation exceeded desktop target');return result;
});
const report={evaluation,generated:generatedSummary,transforms,numericDrift,physicalIPhone:'pending; desktop and WebKit CI do not certify physical-device timings',limitations:'SE-style estimates remain imperfect; 99% observed target agreement is not universal accuracy'};
if(process.argv.includes('--write'))writeFileSync(new URL('../calibration/engine-v4-metrics.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));

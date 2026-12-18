// Deterministic development-only phone corpus. No holdout inputs.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url),corpus=JSON.parse(readFileSync(new URL('js/synthetic-bench/corpus.json',root))),seen=new Set();
const fixtures=corpus.cases.map(f=>({id:f.id,givens:f.givens,origin:'diagnostic'}));
for(const line of readFileSync(new URL('calibration/development-v4.txt',root),'utf8').split('\n')){
 if(!line||line.startsWith('#'))continue;const [givens,score]=line.trim().split(/\s+/);if(seen.has(score))continue;seen.add(score);fixtures.push({id:`development:${score}`,givens,origin:'development'});
}
const text=JSON.stringify({format:1,purpose:'Development grading comparison, not a holdout or independent rating validation',fixtures},null,2)+'\n',path=new URL('js/grading-bench/corpus.json',root);
if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8'),text,'grading corpus must match development inputs');else writeFileSync(path,text);

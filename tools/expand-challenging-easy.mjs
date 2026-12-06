// Append previously audited sparse Easy bases. Never rewrite published puzzle chunks.
import {readFileSync,writeFileSync} from 'node:fs';import{createHash}from'node:crypto';
import{parsePack}from'../js/engine/packfile.js';import{parseReference}from'./calibrate-lib.mjs';import{easyTrace}from'./challenge-trace.mjs';
import{fromString}from'../js/engine/grid.js';import{countSolutions}from'../js/engine/uniqueness.js';import{grade}from'../js/engine/grader.js';import{validateCatalog}from'../js/library-format.js';
const read=p=>readFileSync(p,'utf8'),catalog=JSON.parse(read('packs/catalog.json')),report=JSON.parse(read('calibration/challenge-v1.json')),pack=parsePack(read('puzzles/pack-v3.txt')),ratings=JSON.parse(read('puzzles/se-ratings-v3.json'));
const names=['reference-se-v1','stratified-v2','holdout-v2','stratified-v3','holdout-v3','development-v4','holdout-v4'],excluded=new Set(names.flatMap(n=>parseReference(read(`calibration/${n}.txt`)).map(p=>p.givens)));
const cutoff=report.summary[1].challenging.minKey,compare=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;};
const candidates=pack.puzzles.filter(p=>ratings.ratings[p.id]<15&&p.givens.replace(/\./g,'').length>=32&&p.givens.replace(/\./g,'').length<36&&!excluded.has(p.givens)).filter(p=>{const t=easyTrace(p.givens);return compare([t.scarcity,t.bottlenecks,t.rounds,t.steps],cutoff)>=0;});
const ids=new Set([catalog.starter,...catalog.entries].flatMap(d=>d.ids??d.indices.map(i=>`p${d.bankVersion}-${i+1}`)));
const fresh=candidates.filter(p=>!ids.has(p.id));
for(const p of fresh){const g=grade(p.givens);if(countSolutions(fromString(p.givens).values,2)!==1||g.status!=='solved'||g.maxScore!==p.maxScore||g.effort!==p.effort)throw Error('Revalidation failed '+p.id);}
for(let i=0;i<fresh.length;i+=250){const rows=fresh.slice(i,i+250),text=JSON.stringify({format:1,puzzles:rows.map(p=>[3,Number(p.id.split('-')[1])-1,p.givens,p.stars,p.maxScore,p.effort,ratings.ratings[p.id]])})+'\n',sha256=createHash('sha256').update(text).digest('hex'),id=`b3-l1-challenging-${String(i/250+1).padStart(3,'0')}`,url=`packs/${id}-${sha256.slice(0,12)}.json`;
 writeFileSync(url,text);catalog.entries.push({id,bankVersion:3,level:1,challengeOnly:'challenging',url,sha256,bytes:Buffer.byteLength(text),count:rows.length,indices:rows.map(p=>Number(p.id.split('-')[1])-1)});
}
catalog.policy.challengingEasyMinGivens=32;catalog.counts[1]+=fresh.length;validateCatalog(catalog,JSON.parse(read('packs/catalog.json')));writeFileSync('packs/catalog.json',JSON.stringify(catalog)+'\n');console.log({added:fresh.length,totalChallengingEasy:250+candidates.length});

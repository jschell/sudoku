// Offline calibration only. Frozen engines and immutable puzzle chunks are never modified.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {easyTrace} from './challenge-trace.mjs';
import {grade} from '../js/engine/grader.js';
import {difficultyOf} from '../js/difficulty.js';
const read=p=>JSON.parse(readFileSync(p,'utf8')),catalog=read('packs/catalog.json');
const puzzles=[catalog.starter,...catalog.entries].flatMap(d=>read(d.url).puzzles.map(([v,i,givens,stars,maxScore,effort,seScore])=>({id:`p${v}-${i+1}`,givens,stars,maxScore,effort,seScore})));
const previous=existsSync('calibration/challenge-v1.json')?read('calibration/challenge-v1.json'):null;
const evidence=[],profiles={},summary={};
for(let level=1;level<=5;level++){
 const rows=puzzles.filter(p=>difficultyOf(p)===level).map(p=>{
  let metrics,key;
  if(level===1){metrics=easyTrace(p.givens);key=[metrics.scarcity,metrics.bottlenecks,metrics.rounds,metrics.steps];}
  else{const g=grade(p.givens);if(g.status!=='solved')throw Error(`Trace failed ${p.id}`);metrics={steps:g.steps.length,effort:g.effort,hardSteps:g.steps.filter(s=>s.score===g.maxScore).length};key=[p.seScore,metrics.hardSteps,g.effort,g.steps.length];}
  return{id:p.id,level,seScore:p.seScore,givens:p.givens.replace(/\./g,'').length,metrics,key};
 });
 const compare=(a,b)=>{for(let i=0;i<a.key.length;i++){const d=a.key[i]-b.key[i];if(d)return d;}return 0;};rows.sort((a,b)=>compare(a,b)||a.id.localeCompare(b.id));
 const cuts=previous?[{key:previous.summary[level].standard.minKey},{key:previous.summary[level].challenging.minKey}]:[rows[Math.floor(rows.length/3)],rows[Math.floor(rows.length*2/3)]];
 for(const p of rows){p.tier=compare(p,cuts[0])<0?'gentle':compare(p,cuts[1])<0?'standard':'challenging';const old=previous?.puzzles.find(row=>row.id===p.id);if(old&&old.tier!==p.tier)throw Error('Published tier changed '+p.id);profiles[p.id]=p.tier;}
 summary[level]=Object.fromEntries(['gentle','standard','challenging'].map(t=>{const a=rows.filter(p=>p.tier===t);if(!a.length)throw Error('Empty challenge tier');return[t,{count:a.length,minSE:Math.min(...a.map(p=>p.seScore))/10,maxSE:Math.max(...a.map(p=>p.seScore))/10,minKey:a[0].key,maxKey:a.at(-1).key}];}));evidence.push(...rows);
}
writeFileSync('puzzles/challenge-v1.json',JSON.stringify({format:1,method:'relative-trace-v1',profiles})+'\n');
writeFileSync('calibration/challenge-v1.json',JSON.stringify({method:'relative-trace-v1',status:'Heuristic relative ranking; not validated against player difficulty or completion times.',summary,puzzles:evidence},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));

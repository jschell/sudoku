// Development evaluation only; reserve holdout until the implementation is frozen.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {grade as current} from '../js/engine-v4/grader.js';import {grade as old} from '../js/engine/grader.js';
import {difficultyForScore} from '../js/difficulty.js';import {parseReference} from './calibrate-lib.mjs';
const audit=existsSync('calibration/reference-se-v4.json')?JSON.parse(readFileSync('calibration/reference-se-v4.json')).records:null;
const name=process.argv[2]??'development-v4',rows=parseReference(readFileSync(`calibration/${name}.txt`,'utf8')),out=[];
for(const item of rows){const p={...item,se:audit?.[item.givens]?.se??item.se};const t=performance.now(),g=current(p.givens,undefined,undefined,{verifyUnique:true}),legacy=old(p.givens);const solution=g.solution;
if(solution)for(const s of g.steps){for(const a of s.placements)if(solution[a.cell]!==a.digit)throw Error('invalid placement');for(const a of s.eliminations)if(solution[a.cell]===a.digit)throw Error('invalid elimination');}
out.push({givens:p.givens,se:p.se,score:g.maxScore,status:g.status,level:g.stars,oldLevel:legacy.status==='solved'?difficultyForScore(legacy.maxScore):null,ms:performance.now()-t,techniques:g.techniqueCounts});}
const summarize=level=>{const r=out.filter(p=>difficultyForScore(p.se)===level);return{level,n:r.length,current:r.filter(p=>p.status==='solved'&&p.level===level).length,old:r.filter(p=>p.oldLevel===level).length};};
const report={name,rows:out,summary:[1,2,3,4,5].map(summarize)};writeFileSync(`calibration/${name}-evaluation.json`,JSON.stringify(report,null,2)+'\n');console.log(report.summary);

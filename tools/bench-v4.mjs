// New deterministic generation validation, distinct from the eleven pilot examples.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import os from 'node:os';
import {generateWithStats} from '../js/engine-v4/generator.js';
const opt=(n,f)=>process.argv.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3)??f;
const runs=Number(opt('runs',50)),budgetMs=Number(opt('budget',8000)),tag=opt('tag','v4-validation-1'),file=opt('out','/tmp/v4-generated.json');
const plan={tag,runsPerLevelAndSymmetry:runs,budgetMs,symmetries:['rot180','none'],levels:[4,5],expertHardSteps:Number(opt('expert-steps',1)),mutations:Number(opt('mutations',3)),criteria:{minimumIndependentCategoryAgreement:0.99},sourceHashes:Object.fromEntries(['generator','grader','wings','unique','strong-links','aligned-pairs'].map(n=>[n,createHash('sha256').update(readFileSync(`js/engine-v4/${n}.js`)).digest('hex')]))};
writeFileSync(file+'.plan.json',JSON.stringify(plan,null,2)+'\n');
const report={plan,environment:{runtime:process.version,cpu:os.cpus()[0]?.model,platform:os.platform()},rows:[]};
for(const symmetry of plan.symmetries)for(const level of plan.levels)for(let i=0;i<runs;i++){
const seed=`${tag}:${symmetry}:${level}:${i}`,r=generateWithStats(level,seed,{budgetMs,symmetry,expertHardSteps:plan.expertHardSteps,mutations:plan.mutations});
report.rows.push({level,symmetry,seed,...r});writeFileSync(file,JSON.stringify(report,null,2)+'\n');console.error(`${symmetry} ${level} ${i+1}/${runs}: ${r.reason} ${Math.round(r.elapsedMs)}ms ${r.puzzle?.maxScore??'-'}`);
}

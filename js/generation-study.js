// Diagnostic only: do not change the frozen generator or its seed/code semantics.
import { generateWithStats as legacyGenerate } from './engine/generator.js';
import { generateWithStats as alignedGenerate } from './engine-v4/generator.js';
import { difficultyForScore } from './difficulty.js';
export function studyTrial({ level, symmetry, seed, budgetMs = 8000, engineVersion = 4, expertHardSteps = 1, mutations = 3 }) {
  if (![3,4].includes(engineVersion)) throw RangeError('study engine must be 3 or 4');
  const generateWithStats=engineVersion===4?alignedGenerate:legacyGenerate;
  const start=performance.now(), scores={}, attemptsByCall=[];
  let calls=0, attempts=0, rejected=0, puzzle=null;
  while(performance.now()-start<budgetMs) {
    const r=generateWithStats(level,`${seed}:call:${calls++}`,{symmetry,expertHardSteps,mutations,budgetMs:Math.max(1,budgetMs-(performance.now()-start))});
    attempts+=r.attempts;attemptsByCall.push(r.attempts);
    if(!r.puzzle) break;
    scores[r.puzzle.maxScore]=(scores[r.puzzle.maxScore]??0)+1;
    if(difficultyForScore(r.puzzle.maxScore)===level) { puzzle=r.puzzle;break; }
    rejected++;
  }
  return {level,symmetry,seed,budgetMs,engineVersion,expertHardSteps,mutations,elapsedMs:Math.round((performance.now()-start)*100)/100,
    succeeded:Boolean(puzzle),withinBudget:Boolean(puzzle)&&performance.now()-start<=budgetMs,
    calls,attempts,rejectedOffTarget:rejected,scores,attemptsByCall,puzzle};
}
export function studyCases({ runs=5,budgetMs=8000,seed='se-generation-study-1', engineVersion=4, expertHardSteps=1, mutations=3 }={}) {
  return ['rot180','none'].flatMap(symmetry=>[4,5].flatMap(level=>Array.from({length:runs},(_,i)=>({level,symmetry,budgetMs,engineVersion,expertHardSteps,mutations,seed:`${seed}:${symmetry}:${level}:${i}`}))));
}
export function summarizeStudy(rows) {
  return ['rot180','none'].flatMap(symmetry=>[4,5].map(level=>{
    const group=rows.filter(r=>r.level===level&&r.symmetry===symmetry), success=group.filter(r=>r.succeeded);
    const quantile=(items,p)=>items.length?[...items].sort((a,b)=>a-b)[Math.ceil(items.length*p)-1]:null;
    return {level,symmetry,runs:group.length,succeeded:success.length,withinBudget:group.filter(r=>r.withinBudget).length,
      watchdogTerminations:group.filter(r=>r.watchdog).length,rejectedOffTarget:group.reduce((n,r)=>n+(r.rejectedOffTarget??0),0),
      successMedianMs:quantile(success.map(r=>r.elapsedMs),0.5),successP95Ms:quantile(success.map(r=>r.elapsedMs),0.95),
      allRunP95Ms:quantile(group.map(r=>r.elapsedMs),0.95),maxMs:quantile(group.map(r=>r.elapsedMs),1)};
  }));
}

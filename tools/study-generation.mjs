// Sequential desktop baseline; a fresh worker per trial makes a hard deadline enforceable.
// node tools/study-generation.mjs --runs=5 --budget=8000 --out=calibration/generation-study-node.json
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { studyTrial, studyCases, summarizeStudy } from '../js/generation-study.js';
if(!isMainThread) { parentPort.postMessage(studyTrial(workerData)); }
else {
  const opt=(name,fallback)=>process.argv.find(a=>a.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
  const engineVersion=Number(opt('engine',4));
  const runs=Number(opt('runs',5)),budgetMs=Number(opt('budget',8000)),out=opt('out','/tmp/generation-study.json');
  const report={environment:{runtime:process.version,platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model,logicalCPUs:os.cpus().length},
    policy:{runsPerStratum:runs,budgetMs,watchdogGraceMs:250,engineVersion,concurrency:1,seed:'se-generation-study-1',rating:'local SE-style estimate; independent SE audit required before release',deviceValidation:'Desktop only; not evidence of iPhone performance'},rows:[]};
  for(const trial of studyCases({runs,budgetMs,engineVersion})) {
    const row=await new Promise((resolve,reject)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:trial});let settled=false;
      const done=row=>{if(settled)return;settled=true;clearTimeout(timer);w.terminate();resolve(row);};
      const timer=setTimeout(()=>done({...trial,succeeded:false,withinBudget:false,watchdog:true,elapsedMs:budgetMs+250}),budgetMs+250);
      w.once('message',done);w.once('error',e=>{clearTimeout(timer);reject(e);});
    });
    report.rows.push(row);report.summary=summarizeStudy(report.rows);
    writeFileSync(out,JSON.stringify(report,null,2)+'\n');
    console.error(`${trial.symmetry} level ${trial.level}: ${row.succeeded?'success':'miss'} ${row.elapsedMs}ms, off-target ${row.rejectedOffTarget??'unknown'}`);
  }
  console.log(JSON.stringify(report.summary,null,2));
}

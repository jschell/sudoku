#!/usr/bin/env node
// Sequential developer benchmark, not physical-browser/adoption evidence.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {cpus} from 'node:os';
import {createGenerationBackend} from '../js/experimental/generator.js';
import {buildTasks,summarize,summarizeDiagnostics,compareGenerationPairs} from '../js/synthetic-bench/core.js';
import {normalizeConfiguration} from '../js/synthetic-bench/config.js';
import {selectable} from '../js/library-format.js';
const args=process.argv.slice(2);
const option=(name,fallback)=>args.find(a=>a.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
for(const arg of args)if(!/^--(?:mode|backend|scope|scheduler|max-attempts|budget-ms|out)=/.test(arg)&&arg!=='--profile')throw Error(`Unknown option: ${arg}`);
const mode=option('mode','quick'),maxAttempts=Number(option('max-attempts','2')),budgetMs=Number(option('budget-ms','8000')),profile=args.includes('--profile');
if(!['quick','full'].includes(mode)||!Number.isInteger(maxAttempts)||maxAttempts<1||!Number.isFinite(budgetMs)||budgetMs<=0)throw Error('Use --mode=quick|full --max-attempts=<positive integer> --budget-ms=<positive number> [--profile] [--out=file]');
const root=new URL('../',import.meta.url),corpus=JSON.parse(await readFile(new URL('js/synthetic-bench/corpus.json',root)));
if(option('scope','generation')!=='generation')throw Error('bench:wasm runs generation only; use bench:synthetic for the complete suite');
const configuration=normalizeConfiguration({mode,backend:option('backend','paired'),scope:'generation',diagnosticProfile:profile,scheduler:option('scheduler','sync')});
const tasks=buildTasks(corpus,mode,configuration).filter(t=>t.kind==='generate');
const files={},identityWarnings=[];
async function identity(url){
 const key=fileURLToPath(url).slice(fileURLToPath(root).length);if(files[key])return;
 const bytes=await readFile(url);files[key]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 if(url.pathname.endsWith('.js'))for(const ref of bytes.toString().matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g))await identity(new URL(ref[1],url));
}
await identity(new URL('tools/bench-wasm.mjs',root));
await identity(new URL('js/experimental/generator.js',root));
await identity(new URL('js/synthetic-bench/core.js',root));await identity(new URL('js/synthetic-bench/corpus.json',root));
for(const asset of ['js/wasm/sudoku-core-v1.wasm','js/wasm/sudoku-core-v1.json'])try{await identity(new URL(asset,root));}catch(error){identityWarnings.push({path:asset,error:String(error?.message??error)});}
const report={format:1,kind:configuration.backend==='paired'?'node-paired-generation':'node-generation-benchmark',date:new Date().toISOString(),configurationVersion:2,configuration,mode,diagnosticInstrumentation:profile,
 description:'Hybrid Wasm clue-removal uniqueness; JavaScript filling and grading. Sequential selected backend(s); paired order alternates. Bounded fixed-attempt comparisons; timeouts can truncate work.',
 host:{node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model??null},
 policy:{maxAttempts,budgetMs,profile,profileOverheadIncluded:profile,watchdog:'Cooperative checks only in Node; browser benchmark additionally terminates workers at parent deadlines'},files,identityWarnings,corpusSha256:files['js/synthetic-bench/corpus.json'].sha256,sourceSha256:createHash('sha256').update(JSON.stringify(files)).digest('hex'),rows:[],complete:false};
const start=performance.now();
for(const task of tasks){
 const requestStart=performance.now();let backend,initialization;
 try{backend=await createGenerationBackend({backend:task.backend,profile});initialization={status:'ok',elapsedMs:performance.now()-requestStart,metadata:backend.metadata};}
 catch(error){initialization={status:'error',elapsedMs:performance.now()-requestStart,error:String(error?.message??error)};}
 const executionStart=performance.now();let row;
 if(!backend)row={status:'unavailable',error:initialization.error,elapsedMs:0};
 else try{
   const result=await backend.generateAsync(task.level,task.seed,{symmetry:task.symmetry,maxAttempts,budgetMs,profile,scheduler:configuration.scheduler});
   row={result,status:result.puzzle?(selectable(result.puzzle,task.level)?'ok':'off-target'):result.reason==='timeout'?'timeout':result.reason==='attempts'?'attempts':'failed',elapsedMs:performance.now()-executionStart};
 }catch(error){row={status:error?.code==='SCHEDULER_UNAVAILABLE'?'unavailable':'error',elapsedMs:performance.now()-executionStart,error:String(error?.message??error)};}
 report.rows.push({...task,...row,computeMs:row.elapsedMs,initialization,totalElapsedMs:performance.now()-requestStart,backendMetadata:backend?.metadata??null});
}
report.complete=true;report.elapsedMs=performance.now()-start;report.finishedAt=new Date().toISOString();
report.summary=summarize(report.rows);if(profile)report.diagnostics=summarizeDiagnostics(report.rows);if(configuration.backend==='paired')report.generationPairs=compareGenerationPairs(report.rows);
const out=option('out',null);
if(out){const path=resolve(out);await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify({kind:report.kind,complete:report.complete,elapsedMs:report.elapsedMs,policy:report.policy,...(profile?{diagnostics:report.diagnostics}:{}),summary:report.summary,generationPairs:report.generationPairs,...(out?{out}: {})},null,2));

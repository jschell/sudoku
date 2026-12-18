#!/usr/bin/env node
// Synthetic browser scenarios; never relabel host measurements as device observations.
import {attachThrottle} from './synthetic-throttle.mjs';
import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {normalizeConfiguration} from '../js/synthetic-bench/config.js';
import {assessIdentity} from '../js/synthetic-bench/device.js';
import {MODES,TARGET,makeProfiles,referenceFactors,deviceFactors,verifySlowdown,summarize} from '../js/synthetic-bench/core.js';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const args=Object.fromEntries(process.argv.slice(2).map(a=>{const i=a.indexOf('=');if(!a.startsWith('--')||i<0)throw Error('use --key=value');return[a.slice(2,i),a.slice(i+1)];}));
for(const key of Object.keys(args))if(!['mode','out','reference','device','executable','rates','backend','scope','scheduler'].includes(key))throw Error(`unknown option ${key}`);
const mode=args.mode??'quick';if(!MODES[mode])throw Error('mode must be quick or full');
const configuration=normalizeConfiguration({mode,backend:args.backend??'js',scope:args.scope??'suite',scheduler:args.scheduler??'timer-checkpoints'});
if(args.reference&&args.device)throw Error('use either --reference or --device');
if(args.rates&&(args.reference||args.device))throw Error('custom stress rates cannot be combined with device calibration');
const out=resolve(root,args.out??'calibration/synthetic-results/latest.json');
const report={format:1,kind:'synthetic-host',date:new Date().toISOString(),configurationVersion:2,configuration,mode,policy:MODES[mode],target:TARGET,complete:false,
  environment:{node:process.version,platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model},
  limitations:['No physical iPhone acceptance claim.','Chromium CPU throttling does not reproduce Safari or memory/thermal behavior.',
    'Wasm probe calibrates a fixed integer loop, not a Sudoku backend or expected Wasm speedup.',
    'Source identity primes asset caches. Cold counts include fresh worker startup, not cold network downloads.'],scenarios:[]};
try{report.git={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),dirty:execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim()!==''};}catch{report.git=null;}
const readJSON=p=>JSON.parse(readFileSync(resolve(p),'utf8'));
const corpus=readJSON(resolve(root,'js/synthetic-bench/corpus.json'));
report.corpusSha256=createHash('sha256').update(readFileSync(resolve(root,'js/synthetic-bench/corpus.json'))).digest('hex');
// Record all runner sources, too; browser-side identity adds the loaded dependency graph.
const runnerSources=['tools/bench-synthetic.mjs','tools/synthetic-throttle.mjs','package.json','package-lock.json'];
report.runnerHashes=Object.fromEntries(runnerSources.map(p=>[p,createHash('sha256').update(readFileSync(resolve(root,p))).digest('hex')]));
mkdirSync(dirname(out),{recursive:true});
const save=()=>writeFileSync(out,JSON.stringify(report,null,2)+'\n');save();
const mime={'.js':'text/javascript','.json':'application/json','.html':'text/html','.css':'text/css','.wasm':'application/wasm'};
const server=createServer((req,res)=>{
  try{
    const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
    if(!path.startsWith(root+sep)||!['.js','.json','.html','.css','.wasm'].includes(extname(path)))throw Error('not found');
    res.setHeader('Content-Type',mime[extname(path)]);res.setHeader('Cache-Control','no-store');res.end(readFileSync(path));
  }catch{res.writeHead(404);res.end('Not found');}
});
let browser,browserServer,throttle,interrupted=false;
const interrupt=()=>{interrupted=true;throttle?.close();browser?.close().catch(()=>{});};
process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browserServer=await chromium.launchServer({headless:true,...(args.executable?{executablePath:args.executable}:{})});
  browser=await chromium.connect(browserServer.wsEndpoint());
  report.environment.chromium=browser.version();
  const page=await browser.newPage({viewport:{width:375,height:667}});
  await page.goto(`http://127.0.0.1:${server.address().port}/synthetic-bench.html`);
  await page.waitForFunction(()=>Boolean(window.syntheticBench));
  report.runId=await page.evaluate(()=>window.syntheticBench.runId);
  Object.assign(report.environment,await page.evaluate(()=>window.syntheticBench.observeEnvironment()));
  report.deviceIdentity=assessIdentity(report.environment,null,null,{synthetic:true});
  Object.assign(report,await page.evaluate(backend=>window.syntheticBench.sourceIdentity({pairedGeneration:backend!=='js'}),configuration.backend));
  const browserControl=await browser.newBrowserCDPSession();
  const listRenderers=async()=>{
    const {processInfo}=await browserControl.send('SystemInfo.getProcessInfo');
    report.browserProcesses=processInfo.map(p=>({type:p.type,pid:p.id}));
    return processInfo.filter(p=>p.type==='renderer').map(p=>p.id);
  };
  throttle=attachThrottle(browserServer.process().pid,report,{listRenderers});
  const setRate=rate=>throttle.setRate(rate);
  const calibration=()=>page.evaluate(()=>window.syntheticBench.calibration());
  await setRate(1);report.baselineCalibration=await calibration();save();
  // A mandatory 4x sanity check catches unsupported or page-only throttling.
  await setRate(4);report.preflightCalibration=await calibration();
  report.preflight=verifySlowdown(report.baselineCalibration,report.preflightCalibration,4);save();
  if(!report.preflight.pass)throw Error('CPU throttling verification failed for page or worker; refusing synthetic timings');
  let factors=null;
  if(args.reference){report.reference=readJSON(args.reference);factors=referenceFactors(report.reference,report.environment);}
  if(args.device){report.deviceEvidence=readJSON(args.device);factors=deviceFactors(report.deviceEvidence,report.baselineCalibration.worker,report.corpusSha256);}
  report.target={...TARGET,calibrationStatus:factors?'estimated-from-evidence':'pending'};
  report.calibrationFactors=factors;report.profiles=makeProfiles(factors);
  if(args.rates){const rates=args.rates.split(',').map(Number);if(!rates.length||rates.some(r=>!Number.isFinite(r)||r<1||r>20))throw Error('rates must be 1..20');report.profiles=rates.map(rate=>({id:`stress-${rate}x`,kind:'uncalibrated-stress',rate}));}
  if(report.profiles.some(p=>p.rate>20))throw Error('calibration exceeds supported 20x slowdown; use a faster host');
  // Host score evidence must be freshly collected on this host/browser. It is
  // retained verbatim; matching the current host is an explicit operator obligation.
  await page.exposeFunction('syntheticRow',(scenarioId,row)=>{
    const s=report.scenarios.find(s=>s.id===scenarioId);s.rows.push(row);s.summary=summarize(s.rows);save();
    console.error(`${scenarioId} ${row.group}: ${row.status} ${Math.round(row.elapsedMs)}ms`);
  });
  for(const profile of report.profiles){
    if(interrupted)break;
    await setRate(profile.rate);
    const scenario={...profile,rows:[],complete:false};report.scenarios.push(scenario);save();
    scenario.calibration=await calibration();
    if(factors)scenario.targetProbeAlignment=Object.fromEntries(['js','wasm'].map(b=>[b,{observedSlowdown:scenario.calibration.worker[b].medianMs/report.baselineCalibration.worker[b].medianMs,targetSlowdown:factors[b],note:'Probe alignment only; no Safari/Sudoku equivalence claim.'}]));
    scenario.verification=profile.rate>=2?verifySlowdown(report.baselineCalibration,scenario.calibration,profile.rate):{pass:true,note:'Rate below 2x; mandatory 4x preflight applies. No precise slowdown certification.'};
    if(!scenario.verification.pass)throw Error(`${profile.id}: worker/page slowdown verification failed`);
    scenario.rows=await page.evaluate(async({corpus,configuration,id})=>window.syntheticBench.runSuite(corpus,{...configuration,onRow:row=>window.syntheticRow(id,row)}),{corpus,configuration,id:profile.id});
    scenario.summary=summarize(scenario.rows);scenario.complete=true;save();
  }
  report.complete=!interrupted;
  report.correctnessPassed=report.scenarios.every(s=>s.rows.every(r=>!['error','mismatch','off-target'].includes(r.status)));
  if(!report.correctnessPassed)process.exitCode=1;
}catch(error){report.error=String(error?.message??error);process.exitCode=1;console.error(report.error);}
finally{throttle?.close();save();await browser?.close().catch(()=>{});await browserServer?.close().catch(()=>{});await new Promise(r=>server.close(r));process.removeListener('SIGINT',interrupt);process.removeListener('SIGTERM',interrupt);}
console.log(`Report: ${out}`);

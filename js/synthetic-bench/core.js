import {normalizeConfiguration} from './config.js';
// Report/calibration math shared by browser and CLI. No puzzle-engine changes.
export const MODES = Object.freeze({
  quick: { repeats: 3, generationSeeds: 1, coldStarts: 2 },
  full: { repeats: 30, generationSeeds: 50, coldStarts: 10 },
});
export const TARGET = Object.freeze({ id: 'iphone-se-2022', model: 'iPhone SE (3rd generation, 2022)', chip: 'A15 Bionic',
  source: 'https://support.apple.com/en-us/111866', calibrationStatus: 'pending' });
export function quantile(values, p) {
  const sorted = values.filter(Number.isFinite).sort((a,b)=>a-b);
  return sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length*p)-1)] : null;
}
export const timings = values => ({ n: values.length, p50Ms: quantile(values,.5), p95Ms: quantile(values,.95), maxMs: quantile(values,1) });
export function summarize(rows) {
  return [...new Set(rows.map(r=>r.group))].map(group=>{
    const all=rows.filter(r=>r.group===group), ok=all.filter(r=>r.status==='ok');
    const work=all.filter(r=>Number.isFinite(r.result?.attempts)),observedMs=work.reduce((n,r)=>n+r.computeMs,0);
    return {group,trials:all.length,succeeded:ok.length,failures:all.length-ok.length,
      timeouts:all.filter(r=>r.status==='timeout'||r.status==='watchdog').length,
      ...(group.startsWith('generate:')?{workObservedTrials:work.length,workUnobservedTrials:all.length-work.length,attemptsObserved:work.reduce((n,r)=>n+r.result.attempts,0),gradedObserved:work.reduce((n,r)=>n+r.result.graded,0),attemptsPerSecond:observedMs>0?work.reduce((n,r)=>n+r.result.attempts,0)/(observedMs/1000):null}:{}),
      allAttempts:timings(all.map(r=>r.elapsedMs)),successfulOnly:timings(ok.map(r=>r.elapsedMs))};
  });
}
const positive = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
const text = x => typeof x === 'string' && x.trim().length > 0;
const source = x => text(x) && /^https:\/\//.test(x);
// A reference contains paired, same-version scores, separately for JS and Wasm.
// The ratio is an initial estimate only, even when the evidence is genuine.
export function validateReference(ref) {
  if(ref?.format!==1 || ref.target?.id!==TARGET.id || !text(ref.target?.os) || !text(ref.target?.browser)) throw Error('reference requires SE 2022 target, OS and browser');
  for(const backend of ['js','wasm']) {
    const pair=ref[backend];
    if(!text(pair?.benchmark)||!text(pair?.version)||!text(pair?.subtest)||!['higher','lower'].includes(pair?.better)) throw Error(`${backend}: specify benchmark, version, subtest and score direction`);
    for(const side of ['host','target']) {
      const e=pair[side];
      if(!positive(e?.score)||!source(e?.source)||!text(e?.measuredAt)||!text(e?.os)||!text(e?.browser)||!text(e?.device)) throw Error(`${backend}.${side}: missing score or provenance`);
      if(!Number.isFinite(Date.parse(e.measuredAt))) throw Error('invalid evidence date');
    }
    if(pair.target.device!==ref.target.id||pair.target.os!==ref.target.os||pair.target.browser!==ref.target.browser) throw Error('reference target metadata disagrees');
  }
  return ref;
}
export function referenceFactors(ref,host=null) {
  validateReference(ref);
  if(!text(ref.hostBinding?.cpu)||!text(ref.hostBinding?.chromium)||!text(ref.hostBinding?.platform))throw Error('reference requires hostBinding CPU, Chromium version and platform');
  if(host&&['cpu','chromium','platform'].some(key=>ref.hostBinding[key]!==host[key]))throw Error('reference hostBinding does not match this runner');
  return Object.fromEntries(['js','wasm'].map(b=>[b,ref[b].better==='higher'?ref[b].host.score/ref[b].target.score:ref[b].target.score/ref[b].host.score]));
}
export function deviceFactors(target, host, corpusHash) {
  if(target?.format!==1 || target.kind!=='physical-device' || target.target?.id!==TARGET.id || !text(target.target?.os)||!text(target.target?.browser)||target.corpusSha256!==corpusHash) throw Error('device export requires matching corpus, SE model, OS and browser');
  if(!['declared','evidence-supported'].includes(target.deviceIdentity?.status)||target.environment?.webdriver===true) throw Error('device identity is missing, inconsistent or automated');
  const t=target.calibration?.worker,h=host;
  if(t?.version!==h?.version||t?.iterations!==h?.iterations) throw Error('incompatible probe versions/work');
  return Object.fromEntries(['js','wasm'].map(b=>{
    if(!positive(t[b]?.medianMs)||!positive(h[b]?.medianMs)||t[b].checksum!==h[b].checksum) throw Error(`invalid ${b} probe evidence`);
    return [b,t[b].medianMs/h[b].medianMs];
  }));
}
export function makeProfiles(factors=null) {
  if(!factors) return [1,2,4,6].map(rate=>({id:`stress-${rate}x`,kind:'uncalibrated-stress',rate}));
  // Current Sudoku is JS. The Wasm factor is recorded separately and is never used
  // to predict a Wasm Sudoku speedup. Faster-than-host targets cannot be CPU-emulated.
  if(!positive(factors.js)||!positive(factors.wasm)) throw Error('invalid calibration factors');
  return [1,1.5,2].map((stress,i)=>({id:['estimated-se','estimated-se-slower','estimated-se-stress'][i],kind:'estimated-device',
    rate:Math.max(1,factors.js*stress),requestedRate:factors.js*stress,clamped:factors.js*stress<1,stress,factors}));
}
export function verifySlowdown(baseline, slowed, rate) {
  if(!positive(rate)||rate<2) throw Error('verification rate must be at least 2');
  const checks=Object.fromEntries(['page','worker'].map(scope=>[scope,Object.fromEntries(['js','wasm'].map(b=>{
    const a=baseline[scope]?.[b]?.medianMs,c=slowed[scope]?.[b]?.medianMs,ratio=c/a;
    return [b,{ratio:Number.isFinite(ratio)?ratio:null,pass:positive(a)&&positive(c)&&ratio>=Math.max(1.4,rate*.5)&&ratio<=rate*2}];
  }))]));
  return {rate,checks,pass:Object.values(checks).every(c=>Object.values(c).every(x=>x.pass))};
}
export function buildTasks(corpus, mode='quick', options={}) {
  const config=normalizeConfiguration({...options,mode}),{backend,scope,diagnosticProfile,workerPolicy}=config;
  const scheduler=config.scheduler;
  const pairedGeneration=backend==='paired',cfg=MODES[mode];
  const tasks=[];
  if(scope==='suite')for(const f of corpus.cases)for(const kind of ['count','grade'])for(const limit of kind==='count'?[1,2]:[null])for(let i=0;i<cfg.repeats;i++) tasks.push({kind,fixture:f,limit,group:`${kind}:${f.id}${limit?`:cap-${limit}`:''}`,repeat:i,budgetMs:8000});
  const g=corpus.generation;
  let pairIndex=0;
  for(const level of g.levels)for(const symmetry of g.symmetries)for(let i=0;i<cfg.generationSeeds;i++) {
    const seed=`${g.seedPrefix}:${symmetry}:${level}:${i}`,base={kind:'generate',level,symmetry,seed,budgetMs:g.budgetMs,scheduler,initializeBackend:scheduler.policy!=='timer-checkpoints'||pairedGeneration||backend!=='js'||scope==='generation'||diagnosticProfile||workerPolicy==='reuse-per-backend'};
    if(!pairedGeneration) tasks.push({...base,backend,group:`generate:${level}:${symmetry}${backend==='js'?'':':'+backend}`,...(diagnosticProfile?{profile:true}: {})});
    else {
      const order=pairIndex++%2===0?['js','wasm-uniqueness']:['wasm-uniqueness','js'];
      for(const [pairPosition,backend] of order.entries()) tasks.push({...base,backend,pairId:seed,pairPosition,pairOrder:order,
        group:`generate:${level}:${symmetry}:${backend}`,...(diagnosticProfile?{profile:true}: {})});
    }
  }
  return tasks;
}

export function suiteSize(corpus, mode = 'quick', options = {}) {
  const config=normalizeConfiguration({...options,mode});
  const tasks = buildTasks(corpus, mode, config);
  const warmups = tasks.filter(t => t.repeat === 0).length;
  const initializations=tasks.filter(t=>t.kind==='generate'&&t.initializeBackend).length;
  const coldStarts=config.scope==='suite'?MODES[mode].coldStarts:0;
  return { measured: tasks.length + coldStarts, warmups,
    ...(initializations?{initializations}:{}),
    total: tasks.length + coldStarts + warmups + initializations };
}

// Both backends run sequentially. Keep failed/incomplete pairs in the comparison.
// Output equality is observational here; deterministic equivalence is a separate test.
export function compareGenerationPairs(rows) {
  const pairs=new Map();
  for(const row of rows)if(row.kind==='generate'&&row.pairId){
    if(!pairs.has(row.pairId))pairs.set(row.pairId,{pairId:row.pairId,level:row.level,symmetry:row.symmetry,order:row.pairOrder});
    pairs.get(row.pairId)[row.backend]=row;
  }
  return [...pairs.values()].map(pair=>{
    const js=pair.js,wasm=pair['wasm-uniqueness'];
    const bothSucceeded=js?.status==='ok'&&wasm?.status==='ok';
    return {pairId:pair.pairId,level:pair.level,symmetry:pair.symmetry,order:pair.order,
      complete:Boolean(js&&wasm),jsStatus:js?.status??'not-run',wasmStatus:wasm?.status??'not-run',bothSucceeded,
      samePuzzle:bothSucceeded?JSON.stringify(js.result.puzzle)===JSON.stringify(wasm.result.puzzle):null,
      jsElapsedMs:js?.elapsedMs??null,wasmElapsedMs:wasm?.elapsedMs??null,
      jsTotalElapsedMs:js?.totalElapsedMs??null,wasmTotalElapsedMs:wasm?.totalElapsedMs??null,
      // Positive means the Wasm uniqueness hybrid was faster for this pair.
      elapsedSavedMs:bothSucceeded?js.elapsedMs-wasm.elapsedMs:null};
  });
}

// Diagnostic attribution is instrumented wall time. Grade subparts are nested
// inside the grade phase; do not add them again to the top-level phase total.
export function summarizeDiagnostics(rows) {
  const backends=new Map();
  const add=(target,source)=>{for(const key of ['calls','elapsedMs','hits','nulls','errors'])if(Number.isFinite(source?.[key]))target[key]=(target[key]??0)+source[key];};
  for(const row of rows){
    if(row.kind!=='generate'||(!row.diagnosticInstrumentation&&!row.result?.profile))continue;
    const p=row.result?.profile,key=row.backend??'js';
    if(!backends.has(key))backends.set(key,{backend:key,trials:0,observedTrials:0,unobservedTrials:0,statusCounts:{},phases:{},grading:{finders:{},stateInit:{},uniqueness:{},applyStep:{}},yield:{},otherAndInstrumentationMs:0});
    const out=backends.get(key);out.trials++;out.statusCounts[row.status]=(out.statusCounts[row.status]??0)+1;
    if(!p){out.unobservedTrials++;continue;}
    out.observedTrials++;
    for(const [phase,stats] of Object.entries(p.phases??{}))add(out.phases[phase]??=( {}),stats);
    for(const [id,stats] of Object.entries(p.grading?.finders??{}))add(out.grading.finders[id]??=( {}),stats);
    for(const name of ['stateInit','uniqueness','applyStep'])add(out.grading[name],p.grading?.[name]);
    add(out.yield,p.yield);
    const accounted=Object.values(p.phases??{}).reduce((n,v)=>n+(v.elapsedMs??0),0)+(p.yield?.elapsedMs??0);
    if(Number.isFinite(row.result.elapsedMs))out.otherAndInstrumentationMs+=row.result.elapsedMs-accounted;
  }
  return {scope:'Instrumented generation wall-time attribution; not adoption timings. Grading subparts overlap the grade phase.',backends:[...backends.values()]};
}

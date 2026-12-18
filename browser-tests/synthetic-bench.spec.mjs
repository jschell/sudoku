import {test,expect} from '@playwright/test';
test('benchmark exports page/worker probes without claiming a device model',async({page})=>{
  await page.goto('/synthetic-bench.html');
  await page.waitForFunction(()=>Boolean(window.syntheticBench));
  const result=await page.evaluate(async()=>{
    const identity=await window.syntheticBench.sourceIdentity();
    const calibration=await window.syntheticBench.calibration();
    return {identity,calibration};
  });
  expect(result.calibration.worker.js.checksum).toBe(result.calibration.worker.wasm.checksum);
  expect(result.calibration.page.js.checksum).toBe(result.calibration.worker.js.checksum);
  expect(result.identity.corpusSha256).toMatch(/^[0-9a-f]{64}$/);
  expect(result.identity.files['js/engine-v4/generator.js']).toBeTruthy();
  expect(result.identity.files['js/engine/uniqueness.js']).toBeTruthy();
  await expect(page.locator('#detected-browser')).not.toBeEmpty();
  await expect(page.locator('#detected-device')).not.toBeEmpty();
  await expect(page.locator('#run')).toBeEnabled();
});
test('parent watchdog terminates a blocked worker and cancellation settles pending work',async({page})=>{
  await page.goto('/synthetic-bench.html');
  const result=await page.evaluate(async()=>{
    const {BenchWorker}=await import('/js/synthetic-bench/client.js');
    const w=new BenchWorker();await w.ready;
    // 100 million fixed-work operations cannot complete inside a one millisecond parent deadline.
    const timeout=await w.request({kind:'probe',options:{iterations:100000000,repeats:3}},{timeoutMs:1});
    const fresh=new BenchWorker(),controller=new AbortController();
    const pending=fresh.request({kind:'probe'},{signal:controller.signal});controller.abort();
    const cancelled=await pending;
    return {timeout,closed:w.closed,cancelled,cancelClosed:fresh.closed};
  });
  expect(result.timeout.status).toBe('watchdog');expect(result.closed).toBe(true);
  expect(result.cancelled.status).toBe('cancelled');expect(result.cancelClosed).toBe(true);
});
test('quick suite records the whole corpus and generation failures as data',async({page})=>{
  test.setTimeout(120000);
  await page.goto('/synthetic-bench.html');await page.waitForFunction(()=>Boolean(window.syntheticBench));
  const result=await page.evaluate(async()=>{
    const corpus=await(await fetch('/js/synthetic-bench/corpus.json')).json();
    const rows=await window.syntheticBench.runSuite(corpus);
    return {rows,n:corpus.cases.length};
  });
  expect(result.rows.filter(r=>r.kind==='count')).toHaveLength(result.n*3*2);
  expect(result.rows.filter(r=>r.kind==='grade')).toHaveLength(result.n*3);
  expect(result.rows.filter(r=>r.kind==='generate')).toHaveLength(4);
  expect(result.rows.filter(r=>['mismatch','error','off-target'].includes(r.status))).toEqual([]);
  expect(result.rows.filter(r=>r.kind==='generate').every(r=>r.seed.startsWith('synthetic-se-v1:'))).toBe(true);
});

test('one-click run detects the browser and completes visible progress without manual fields',async({page})=>{
  test.setTimeout(120000);
  await page.goto('/synthetic-bench.html');
  await page.locator('#run').click();
  await expect(page.locator('#run-progress')).toBeVisible();
  await expect(page.locator('#status')).toContainText('Completed',{timeout:110000});
  await expect(page.locator('#completed')).toContainText('150 / 150');
  await expect(page.locator('#progress')).toHaveAttribute('value','150');
  await expect(page.locator('#save')).toBeEnabled();
  const r=await page.evaluate(()=>window.syntheticBench.report);
  expect(r.complete).toBe(true);expect(r.rows).toHaveLength(150);
  expect(r.target).toBeNull();expect(r.kind).toBe('local-browser');
  expect(r.deviceIdentity.status).toBe('observed');expect(r.detected.browser.version).toBeTruthy();
  expect(r.elapsedMs).toBeGreaterThan(0);expect(r.rows.every(row=>row.status==='ok')).toBe(true);
});
test('generation shows a live timer and Stop retains a clear partial-run reason',async({page})=>{
  test.setTimeout(60000);
  await page.route('**/js/synthetic-bench/worker.js',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    await route.fulfill({response,body:source+`\nconst original=self.onmessage;self.onmessage=event=>{if(event.data.task.kind==='generate')setTimeout(()=>original(event),3000);else original(event);};`});
  });
  await page.goto('/synthetic-bench.html');await page.locator('#run').click();
  await expect(page.locator('#current-test')).toContainText('Expert generation',{timeout:45000});
  await expect(page.locator('#timing')).toContainText(/Current check: [1-9][0-9]*\.[0-9] s/,{timeout:5000});
  const progress=Number(await page.locator('#progress').getAttribute('value'));
  expect(progress).toBeGreaterThan(0);expect(progress).toBeLessThan(150);
  await expect(page.locator('#phase-progress')).toContainText('Generation: 0 / 4');
  await page.locator('#stop').click();
  await expect(page.locator('#status')).toContainText('Stopped');
  await expect(page.locator('#current-test')).toHaveText('Stopped by you.');
  const r=await page.evaluate(()=>window.syntheticBench.report);
  expect(r.complete).toBe(false);expect(r.stopReason).toBe('user');
  expect(r.rows.at(-1).status).toBe('cancelled');expect(r.progress.completed).toBeLessThan(r.planned.total);
  await expect(page.locator('#save')).toBeEnabled();
});
test('optional SE confirmation needs no typed browser or OS data',async({page})=>{
  test.setTimeout(30000);
  await page.goto('/synthetic-bench.html');
  await page.getByText('Optional device details',{exact:true}).click();
  await page.locator('#physical').check();await page.locator('#run').click();
  await expect(page.locator('#run-progress')).toBeVisible();
  await page.locator('#stop').click();
  await expect(page.locator('#status')).toContainText('Stopped');
  const r=await page.evaluate(()=>window.syntheticBench.report);
  expect(r.target.id).toBe('iphone-se-2022');expect(r.target.browser).toBeTruthy();expect(r.target.os).toBeTruthy();
  expect(r.declared.os).toBeNull();expect(r.declared.browser).toBeNull();
});

test('missing and inconsistent optional metadata never block measurement',async({page})=>{
  test.setTimeout(30000);
  await page.goto('/synthetic-bench.html');
  await page.getByText('Optional device details',{exact:true}).click();
  await page.locator('#physical').check();await page.locator('#model-number').fill('A0000');
  await page.locator('#artifact').setInputFiles({name:'invalid.ips',mimeType:'application/json',buffer:Buffer.from('invalid optional file')});
  await page.locator('#run').click();
  await expect(page.locator('#detection-note')).toContainText('could not be read');
  await expect(page.locator('#progress')).toHaveAttribute('value',/^[1-9][0-9]*$/,{timeout:20000});
  await page.locator('#stop').click();
  await expect(page.locator('#status')).toContainText('Stopped');
  const r=await page.evaluate(()=>window.syntheticBench.report);
  expect(r.metadataWarnings.length).toBeGreaterThan(0);expect(r.error).toBeUndefined();
  expect(r.deviceIdentity.status).toBe('inconsistent');expect(r.rows.length).toBeGreaterThan(0);
});

test('paired generation runs sequential balanced backends and exports binary identity',async({page})=>{
  test.setTimeout(180000);
  await page.goto('/synthetic-bench.html');await page.locator('#backend').selectOption('paired');
  await page.locator('#run').click();
  await expect(page.locator('#status')).toContainText('Completed',{timeout:165000});
  const r=await page.evaluate(()=>window.syntheticBench.report);
  expect(r.complete).toBe(true);expect(r.rows).toHaveLength(162);expect(r.generationPairs).toHaveLength(4);
  expect(r.diagnosticRelease.version).toBe('1.2.0');expect(r.diagnosticRelease.buildId).toMatch(/^[a-f0-9]{12}$/);
  expect(r.diagnosticRelease.loadedKernel.binarySha256).toBe(r.files['js/wasm/sudoku-core-v1.wasm'].sha256);
  await expect(page.locator('#loaded-kernel')).toContainText(r.diagnosticRelease.loadedKernel.binarySha256);
  expect(r.files['js/wasm/sudoku-core-v1.wasm'].sha256).toMatch(/^[0-9a-f]{64}$/);
  const generated=r.rows.filter(row=>row.kind==='generate');
  expect(generated).toHaveLength(8);
  for(let i=0;i<4;i++){
    const pair=generated.slice(i*2,i*2+2);
    expect(pair.map(row=>row.backend)).toEqual(i%2===0?['js','wasm-uniqueness']:['wasm-uniqueness','js']);
    expect(pair[0].seed).toBe(pair[1].seed);
    for(const row of pair){expect(row.initializationStatus).toBe('ok');expect(row.totalElapsedMs).toBeGreaterThanOrEqual(row.elapsedMs);}
    expect(pair.find(row=>row.backend==='wasm-uniqueness').backendMetadata.binarySha256).toBe(r.files['js/wasm/sudoku-core-v1.wasm'].sha256);
    if(pair.every(row=>row.status==='ok'))expect(pair[0].result.puzzle).toEqual(pair[1].result.puzzle);
  }
  await expect(page.locator('#completed')).toContainText('162 / 162');
});

for(const diagnosticProfile of [false,true])for(const failure of ['missing','corrupt'])test(`optional ${failure} Wasm asset records unavailable while JS generation continues (diagnostics=${diagnosticProfile})`,async({page})=>{
  test.setTimeout(60000);
  await page.route('**/js/wasm/sudoku-core-v1.wasm',route=>failure==='missing'?route.abort():route.fulfill({status:200,contentType:'application/wasm',body:Buffer.from([0,1,2,3])}));
  await page.goto('/synthetic-bench.html');
  const result=await page.evaluate(async diagnosticProfile=>{
    const identity=await window.syntheticBench.sourceIdentity({pairedGeneration:true});
    const corpus=await(await fetch('/js/synthetic-bench/corpus.json')).json();
    corpus.cases=corpus.cases.slice(0,1);corpus.generation.levels=[4];corpus.generation.symmetries=['none'];
    const rows=await window.syntheticBench.runSuite(corpus,{pairedGeneration:true,diagnosticProfile});
    return {identity,rows};
  },diagnosticProfile);
  const generation=result.rows.filter(row=>row.kind==='generate');
  expect(generation).toHaveLength(2);
  expect(generation.find(row=>row.backend==='wasm-uniqueness').status).toBe('unavailable');
  expect(['ok','timeout','watchdog']).toContain(generation.find(row=>row.backend==='js').status);
  expect(result.rows.find(row=>row.kind==='backend-init'&&row.backend==='wasm-uniqueness').status).toBe('error');
  if(failure==='missing')expect(result.identity.identityWarnings.some(w=>w.path.endsWith('.wasm'))).toBe(true);
});

test('initialized Wasm worker keeps parent cancellation and hard deadline protection',async({page})=>{
  await page.goto('/synthetic-bench.html');
  const result=await page.evaluate(async()=>{
    const {BenchWorker}=await import('/js/synthetic-bench/client.js');
    const first=new BenchWorker(),init=await first.request({kind:'initialize-generation',backend:'wasm-uniqueness'});
    const timeout=await first.request({kind:'generate',backend:'wasm-uniqueness',level:5,seed:'deadline-wasm',symmetry:'rot180',budgetMs:8000},{timeoutMs:1});
    const second=new BenchWorker(),init2=await second.request({kind:'initialize-generation',backend:'wasm-uniqueness'});
    const controller=new AbortController(),pending=second.request({kind:'generate',backend:'wasm-uniqueness',level:5,seed:'cancel-wasm',symmetry:'rot180',budgetMs:8000},{signal:controller.signal});
    controller.abort();const cancelled=await pending;
    return {init,init2,timeout,cancelled,closed:first.closed&&second.closed};
  });
  expect(result.init.status).toBe('ok');expect(result.init2.status).toBe('ok');
  expect(result.timeout.status).toBe('watchdog');expect(result.cancelled.status).toBe('cancelled');expect(result.closed).toBe(true);
});

test('installed release restarts offline and generates through the Wasm backend',async({page,context})=>{
  test.setTimeout(60000);
  await page.goto('/');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.goto('/synthetic-bench.html');
  await context.setOffline(true);
  try{
    await page.reload();
    const result=await page.evaluate(async()=>{
      const {BenchWorker}=await import('/js/synthetic-bench/client.js');
      const worker=new BenchWorker();
      try{
        const init=await worker.request({kind:'initialize-generation',backend:'wasm-uniqueness'});
        const generation=await worker.request({kind:'generate',backend:'wasm-uniqueness',level:1,seed:'offline-wasm-release:2',symmetry:'rot180',budgetMs:8000,maxAttempts:1});
        return {init,generation};
      }finally{worker.close();}
    });
    expect(result.init.status).toBe('ok');expect(result.init.result.metadata.binarySha256).toMatch(/^[0-9a-f]{64}$/);
    expect(result.generation.status).toBe('ok');
    expect(result.generation.result.attempts).toBe(1);
  }finally{await context.setOffline(false);}
});

test('diagnostic paired run attributes finder and timer work with separate warm workers',async({page})=>{
  test.setTimeout(180000);
  await page.goto('/synthetic-bench.html');
  await page.locator('#backend').selectOption('paired');
  await page.getByText('Advanced diagnostics',{exact:true}).click();
  await expect(page.locator('#reuse-workers')).toBeEnabled();
  await page.locator('#diagnostic-profile').check();await page.locator('#reuse-workers').check();
  await page.locator('#run').click();
  await expect(page.locator('#diagnostic-state')).toContainText('instrumentation overhead');
  await expect(page.locator('#status')).toContainText('Completed',{timeout:165000});
  const r=await page.evaluate(()=>window.syntheticBench.report);
  expect(r.complete).toBe(true);expect(r.diagnosticInstrumentation).toBe(true);
  expect(r.workerPolicy).toBe('reuse-per-backend');expect(r.rows).toHaveLength(162);
  const generation=r.rows.filter(row=>row.kind==='generate');
  expect(generation.filter(row=>row.workerLifecycle==='fresh')).toHaveLength(2);
  expect(generation.filter(row=>row.workerLifecycle==='reused')).toHaveLength(6);
  for(const row of generation){
    expect(row.result.profile.instrumented).toBe(true);
    expect(row.result.profile.yield.calls).toBeGreaterThan(0);
    expect(row.result.profile.yield.elapsedMs).toBeGreaterThan(0);
    expect(Object.keys(row.result.profile.grading.finders).length).toBeGreaterThan(0);
    if(row.workerLifecycle==='reused'){
      expect(row.initializationTiming.workerReadyMs).toBeNull();
      expect(row.initializationTiming.backendFactoryMs).toBe(0);
    }
  }
  const wasm=generation.find(row=>row.backend==='wasm-uniqueness'&&row.workerLifecycle==='fresh');
  for(const key of ['manifestLoadMs','binaryLoadMs','hashMs','compileMs','instantiateMs'])expect(wasm.backendMetadata.initializationProfile[key]).toBeGreaterThanOrEqual(0);
  expect(r.diagnostics.backends).toHaveLength(2);
  for(const backend of r.diagnostics.backends){expect(backend.trials).toBe(4);expect(backend.observedTrials).toBe(4);expect(backend.unobservedTrials).toBe(0);}
  await expect(page.locator('#completed')).toContainText('162 / 162');
});

test('stopping diagnostic reuse terminates both backend workers and retains partial attribution',async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(()=>{
    const Original=window.Worker;window.trackedWorkers=[];
    window.Worker=function(...args){
      const worker=new Original(...args),record={terminated:false};window.trackedWorkers.push(record);
      const terminate=worker.terminate.bind(worker);worker.terminate=()=>{record.terminated=true;terminate();};
      return worker;
    };
    window.Worker.prototype=Original.prototype;
  });
  await page.route('**/js/synthetic-bench/worker.js',async route=>{
    const response=await route.fetch(),source=await response.text();
    await route.fulfill({response,body:source+`\nlet diagnosticGenerations=0;const handle=self.onmessage;self.onmessage=event=>{if(event.data.task.kind==='generate'&&event.data.task.profile&&++diagnosticGenerations>1)setTimeout(()=>handle(event),3000);else handle(event);};`});
  });
  await page.goto('/synthetic-bench.html');await page.locator('#backend').selectOption('paired');
  await page.getByText('Advanced diagnostics',{exact:true}).click();
  await page.locator('#diagnostic-profile').check();await page.locator('#reuse-workers').check();
  await page.locator('#run').click();
  await page.waitForFunction(()=>window.syntheticBench.report?.rows.some(row=>row.kind==='backend-init'&&row.result?.reused),{},{timeout:75000});
  await page.locator('#stop').click();await expect(page.locator('#status')).toContainText('Stopped');
  const state=await page.evaluate(()=>({report:window.syntheticBench.report,workers:window.trackedWorkers}));
  expect(state.report.complete).toBe(false);expect(state.report.stopReason).toBe('user');
  expect(state.report.diagnostics.backends.length).toBeGreaterThan(0);
  expect(state.workers.every(w=>w.terminated)).toBe(true);
  await expect(page.locator('#save')).toBeEnabled();
});


test('Settings links to diagnostics with stamped release and deployed build status',async({page})=>{
 await page.goto('/');await page.locator('#to-settings').click();
 await page.locator('#benchmark-link').click();
 await expect(page).toHaveURL(/synthetic-bench\.html$/);
 await expect(page.locator('#diagnostic-version')).toHaveText('Diagnostics 1.2.0');
 await expect(page.locator('#diagnostic-build')).toHaveText(/^[a-f0-9]{12}$/);
 await expect(page.locator('#kernel-version')).toContainText('6,949 bytes');
 await expect(page.locator('#release-status')).toHaveText('This build matches the deployed release.');
 await expect(page.locator('#cache-version')).toHaveText(await page.locator('#diagnostic-build').textContent(),{timeout:20000});
});

test('different deployed builds are visible and retained in exports without blocking runs',async({page})=>{
 await page.route('**/release.json',route=>route.fulfill({json:{format:1,diagnostics:{buildId:'ffffffffffff',version:'next'}}}));
 await page.goto('/synthetic-bench.html');
 await expect(page.locator('#release-status')).toContainText('A different build is deployed');
 await page.locator('#run').click();await expect(page.locator('#check-release')).toBeDisabled();
 await page.locator('#stop').click();await expect(page.locator('#status')).toContainText('Stopped');
 const r=await page.evaluate(()=>window.syntheticBench.report);
 expect(r.diagnosticRelease.update.status).toBe('different-build');
 expect(r.diagnosticRelease.update.serverBuildId).toBe('ffffffffffff');
 expect(r.diagnosticRelease.pageBuildId).toBe(r.diagnosticRelease.buildId);
});

test('unavailable update checks and mismatched cached HTML remain explicit',async({page})=>{
 await page.route('**/release.json',route=>route.abort());
 await page.route('**/synthetic-bench.html',async route=>{
  const response=await route.fetch(),html=await response.text();
  await route.fulfill({response,body:html.replace(/data-build="[a-f0-9]{12}"/,'data-build="ffffffffffff"')});
 });
 await page.goto('/synthetic-bench.html');
 await expect(page.locator('#release-status')).toContainText('could not be checked');
 await expect(page.locator('#release-consistency')).toContainText('versions differ');
 await expect(page.locator('#run')).toBeEnabled();
 await page.locator('#run').click();await page.locator('#stop').click();
 await expect(page.locator('#status')).toContainText('Stopped');
 const r=await page.evaluate(()=>window.syntheticBench.report);
 expect(r.diagnosticRelease.identityConsistent).toBe(false);
 expect(r.diagnosticRelease.update.status).toBe('unavailable');
});


test('a current diagnostic script explains an older HTML shell instead of failing startup',async({page})=>{
 await page.route('**/synthetic-bench.html',async route=>{
  const response=await route.fetch(),html=await response.text();
  await route.fulfill({response,body:html.replace(/<section aria-labelledby="release-heading">[\s\S]*?<\/section>/,'')});
 });
 await page.goto('/synthetic-bench.html');
 await expect(page.locator('#diagnostic-version')).toHaveText('Diagnostics 1.2.0');
 await expect(page.locator('#release-consistency')).toContainText('versions differ');
 await page.locator('#run').click();await page.locator('#stop').click();
 await expect(page.locator('#status')).toContainText('Stopped');
 const r=await page.evaluate(()=>window.syntheticBench.report);
 expect(r.diagnosticRelease.pageBuildId).toBe('unversioned');
 expect(r.diagnosticRelease.identityConsistent).toBe(false);
});

for(const backend of ['js','wasm-uniqueness','paired'])for(const scope of ['generation','suite'])test(`selected ${backend} ${scope} has only the requested generation backends`,async({page})=>{
 test.setTimeout(180000);
 await page.goto('/synthetic-bench.html');
 await page.locator('#backend').selectOption(backend);await page.locator('#test-scope').selectOption(scope);
 await page.locator('#run').click();await expect(page.locator('#status')).toContainText('Completed',{timeout:165000});
 const r=await page.evaluate(()=>window.syntheticBench.report),gen=r.rows.filter(row=>row.kind==='generate');
 expect(r.configuration.backend).toBe(backend);expect(r.configuration.scope).toBe(scope);
 expect(gen).toHaveLength(backend==='paired'?8:4);
 expect([...new Set(gen.map(row=>row.backend))].sort()).toEqual(backend==='paired'?['js','wasm-uniqueness']:[backend]);
 if(scope==='generation'){
  expect(r.rows.every(row=>['backend-init','generate'].includes(row.kind))).toBe(true);
  expect(r.rows).toHaveLength(backend==='paired'?16:8);expect(r.calibration.status).toBe('not-requested');
 }else expect(r.rows).toHaveLength(backend==='paired'?162:backend==='js'?150:154);
 if(backend!=='paired')expect(r.generationPairs).toBeUndefined();
 expect(r.rows.filter(row=>['error','mismatch','off-target','unavailable'].includes(row.status))).toEqual([]);
});

test('reuse does not require profiling and downloads retain the recorded selection',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/synthetic-bench.html');await page.locator('#backend').selectOption('wasm-uniqueness');
 await page.locator('#test-scope').selectOption('generation');await page.getByText('Advanced diagnostics',{exact:true}).click();
 await page.locator('#reuse-workers').check();await expect(page.locator('#diagnostic-profile')).not.toBeChecked();
 await page.locator('#run').click();await expect(page.locator('#status')).toContainText('Completed',{timeout:110000});
 const r=await page.evaluate(()=>window.syntheticBench.report),gen=r.rows.filter(row=>row.kind==='generate');
 expect(gen.filter(row=>row.workerLifecycle==='reused')).toHaveLength(3);
 expect(gen.every(row=>!row.result?.profile)).toBe(true);
 await page.locator('#backend').selectOption('js');await page.locator('#mode').selectOption('full');
 const pending=page.waitForEvent('download');await page.locator('#save').click();const download=await pending;
 expect(download.suggestedFilename()).toMatch(/^sudoku-device-benchmark-wasm-quick-\d{8}T\d{6}Z\.json$/);
});

test('a failed Wasm-only generation run cannot silently execute JS',async({page})=>{
 await page.route('**/js/wasm/sudoku-core-v1.wasm',route=>route.abort());
 await page.goto('/synthetic-bench.html');await page.locator('#backend').selectOption('wasm-uniqueness');await page.locator('#test-scope').selectOption('generation');
 await page.locator('#run').click();await expect(page.locator('#status')).toContainText('Completed');
 const r=await page.evaluate(()=>window.syntheticBench.report),gen=r.rows.filter(row=>row.kind==='generate');
 expect(gen).toHaveLength(4);expect(gen.every(row=>row.backend==='wasm-uniqueness'&&row.status==='unavailable')).toBe(true);
 expect(r.generationPairs).toBeUndefined();
});

for(const policy of ['timer-checkpoints','message-chunks','sync'])test(`experimental ${policy} executes matching paired generation with explicit policy`,async({page})=>{
 await page.goto('/synthetic-bench.html');
 const rows=await page.evaluate(async policy=>{
  const corpus=await(await fetch('/js/synthetic-bench/corpus.json')).json();
  corpus.generation.levels=[4];corpus.generation.symmetries=['none'];
  return window.syntheticBench.runSuite(corpus,{backend:'paired',scope:'generation',scheduler:policy,diagnosticProfile:true});
 },policy);
 const gen=rows.filter(r=>r.kind==='generate');expect(rows).toHaveLength(4);
 expect(gen.every(r=>r.status==='ok'&&r.effectiveScheduler.actual===policy)).toBe(true);
 expect(gen[0].result.puzzle).toEqual(gen[1].result.puzzle);
 if(policy==='sync')expect(gen.every(r=>r.result.profile.yield.calls===0)).toBe(true);
});

test('unsupported message scheduling is unavailable rather than silently timed',async({page})=>{
 await page.route('**/js/synthetic-bench/worker.js',async route=>{
  const response=await route.fetch();await route.fulfill({response,body:await response.text()+'\nself.MessageChannel=undefined;'});
 });
 await page.goto('/synthetic-bench.html');
 const rows=await page.evaluate(async()=>{
  const corpus=await(await fetch('/js/synthetic-bench/corpus.json')).json();corpus.generation.levels=[4];corpus.generation.symmetries=['none'];
  return window.syntheticBench.runSuite(corpus,{backend:'js',scope:'generation',scheduler:'message-chunks'});
 });
 const row=rows.find(r=>r.kind==='generate');expect(row.status).toBe('unavailable');
 expect(row.requestedScheduler.policy).toBe('message-chunks');expect(row.effectiveScheduler).toBeNull();
});

for(const policy of ['message-chunks','sync'])test(`${policy} retains parent deadline and cancellation protection`,async({page})=>{
 await page.goto('/synthetic-bench.html');
 const result=await page.evaluate(async policy=>{
  const {BenchWorker}=await import('/js/synthetic-bench/client.js');
  const first=new BenchWorker();await first.request({kind:'initialize-generation',backend:'js'});
  const task={kind:'generate',backend:'js',level:5,seed:'scheduler-hard-stop',symmetry:'rot180',budgetMs:8000,scheduler:{policy,chunkMs:8}};
  const timeout=await first.request(task,{timeoutMs:1});
  const second=new BenchWorker();await second.request({kind:'initialize-generation',backend:'js'});
  const controller=new AbortController(),pending=second.request(task,{signal:controller.signal});
  setTimeout(()=>controller.abort(),1);const cancelled=await pending;
  return {timeout,cancelled,closed:first.closed&&second.closed};
 },policy);
 expect(result.timeout.status).toBe('watchdog');expect(result.cancelled.status).toBe('cancelled');expect(result.closed).toBe(true);
});

for(const backend of ['js','wasm-uniqueness'])for(const scope of ['generation','suite'])test(`${backend} ${scope} executes selected tasks after offline restart`,async({page,context})=>{
 test.setTimeout(90000);
 await page.goto('/');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.goto('/synthetic-bench.html');await context.setOffline(true);
 try{
  await page.reload();
  const rows=await page.evaluate(async({backend,scope})=>{
   const corpus=await(await fetch('/js/synthetic-bench/corpus.json')).json();
   corpus.cases=corpus.cases.slice(0,1);corpus.generation.levels=[4];corpus.generation.symmetries=['none'];
   return window.syntheticBench.runSuite(corpus,{backend,scope,scheduler:'message-chunks'});
  },{backend,scope});
  expect(rows.filter(r=>['error','unavailable','mismatch','off-target'].includes(r.status))).toEqual([]);
  expect(rows.filter(r=>r.kind==='generate')).toHaveLength(1);
 }finally{await context.setOffline(false);}
});

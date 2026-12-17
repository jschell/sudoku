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

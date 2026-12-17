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
  await page.locator('#physical').check();await page.locator('#run').click();
  await expect(page.locator('#status')).toContainText('Enter the iOS and browser');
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

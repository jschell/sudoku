import {test,expect} from '@playwright/test';
async function slow(page,mismatch=false){
 await page.addInitScript(mismatch=>{globalThis.Worker=class{constructor(){setTimeout(()=>this.onmessage?.({data:{ready:true}}),0);}postMessage(data){if(mismatch){this.onmessage?.({data:{id:data.id,status:'ok',computeMs:1,result:{traceSha256:data.task.implementation==='reference'?'a'.repeat(64):'b'.repeat(64),status:'solved',stars:1}}});}}terminate(){this.closed=true;}};},mismatch);
}
test('grading page compares all paths, reports progress and downloads recorded Quick identity',async({page})=>{
 test.setTimeout(60000);await page.goto('/grading-bench.html');await expect(page.locator('#diagnostic-version')).toHaveText('Diagnostics 1.3.0');
 await page.locator('#grading-run').click();await expect(page.locator('#grading-status')).toContainText('Completed',{timeout:45000});
 const p=await page.evaluate(()=>window.gradingBench.report);expect(p.complete).toBe(true);expect(p.rows).toHaveLength(72);expect(p.rows.filter(r=>r.phase==='measured')).toHaveLength(36);expect(p.summary.every(s=>s.succeeded===12&&s.failures.length===0)).toBe(true);expect(p.workerStartupMs).toBeGreaterThanOrEqual(0);expect(p.fixtureSha256).toMatch(/^[a-f0-9]{64}$/);
 expect(p.diagnosticRelease.identityConsistent).toBe(true);await page.locator('#grading-mode').selectOption('full');const download=page.waitForEvent('download');await page.locator('#grading-save').click();expect((await download).suggestedFilename()).toMatch(/^sudoku-grading-benchmark-quick-\d{8}T\d{6}Z\.json$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
for(const reason of ['user','hidden'])test(`grading ${reason} stop preserves partial export and unlocks another run`,async({page})=>{
 await slow(page);await page.goto('/grading-bench.html');await page.locator('#grading-run').click();await expect(page.locator('#grading-current')).toContainText('warmup',{timeout:10000});
 if(reason==='user')await page.locator('#grading-stop').click();else await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
 await expect(page.locator('#grading-status')).toContainText('Stopped');const p=await page.evaluate(()=>window.gradingBench.report);expect(p.complete).toBe(false);expect(p.stopReason).toBe(reason);expect(p.rows.at(-1).status).toBe('cancelled');await expect(page.locator('#grading-save')).toBeEnabled();await expect(page.locator('#grading-run')).toBeEnabled();
});
test('grading mismatch stops comparison and retains failed warmup',async({page})=>{
 await slow(page,true);await page.goto('/grading-bench.html');await page.locator('#grading-run').click();await expect(page.locator('#grading-status')).toContainText('Stopped');const p=await page.evaluate(()=>window.gradingBench.report);expect(p.complete).toBe(false);expect(p.failure.status).toBe('mismatch');expect(p.rows.length).toBeLessThan(72);expect(p.rows.at(-1).error).toContain('differs');
});
test('installed grading comparison restarts offline with coherent identity',async({page,context})=>{
 test.setTimeout(60000);await page.goto('/');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.goto('/grading-bench.html');await context.setOffline(true);await page.reload();
 await page.locator('#grading-run').click();await expect(page.locator('#grading-status')).toContainText('Completed',{timeout:45000});expect(await page.evaluate(()=>window.gradingBench.report.complete)).toBe(true);
});

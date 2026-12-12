import {test,expect} from '@playwright/test';
async function ready(page){await expect(page.locator('#levels')).toBeVisible({timeout:15000});await expect(page.locator('#levels .level-row')).toHaveCount(5);}
const current=page=>page.evaluate(async()=>(await(await import('/js/store.js')).openStore()).loadCurrent());
async function assertContained(page,selector){
 const bounds=await page.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return{left:r.left,right:r.right,width:innerWidth,scroll:el.scrollWidth,client:el.clientWidth};});expect(bounds.left).toBeGreaterThanOrEqual(-1);expect(bounds.right).toBeLessThanOrEqual(bounds.width+1);expect(bounds.scroll).toBeLessThanOrEqual(bounds.client+1);
}
test('small-phone settings and print controls fit, including enlarged text',async({page},info)=>{
 for(const [width,height]of [[320,568],[375,667],[390,844],[667,375]]){
  await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});await page.goto('/');await ready(page);await page.locator('#to-settings').click();
  await expect(page.locator('#settings .page-header')).toBeVisible();expect(await page.locator('#settings .page-header').evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(100);
  await assertContained(page,'#settings');await expect(page.locator('#settings .help').filter({hasText:'About difficulty'})).not.toHaveAttribute('open','');
  await page.locator('#settings [data-nav="print"]').click();await expect(page.locator('#batch-go')).toBeEnabled();
  await page.locator('#batch-count').selectOption('4');await expect(page.locator('#batch-go')).toBeEnabled();
  for(const s of ['#batch-dialog','#batch-level','#batch-challenge','#batch-count','#batch-go'])await assertContained(page,s);
  const doc=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));expect(doc.scroll).toBeLessThanOrEqual(doc.width+1);
  await page.locator('#batch-cancel').click();
 }
 await page.setViewportSize({width:375,height:667});await page.evaluate(()=>document.documentElement.style.fontSize='24px');await page.locator('#settings [data-nav="print"]').click();await expect(page.locator('#batch-go')).toBeEnabled();
 for(const s of ['#batch-dialog','#batch-level','#batch-count','#batch-go'])await assertContained(page,s);
 if(info.project.name==='chromium'){
  const png=await page.screenshot();console.log('M1_PRINT_SCREENSHOT:'+png.toString('base64'));await info.attach('mobile-print.png',{body:png,contentType:'image/png'});
 }
});
test('printing auto-prepares, remembers independent options and ignores closed jobs',async({page})=>{
 await page.goto('/');await ready(page);await page.locator('#levels .level-row button').first().click();await expect(page.locator('#play')).toBeVisible();await expect.poll(async()=>(await current(page))?.puzzle.id).toBeTruthy();const id=(await current(page)).puzzle.id;
 await page.locator('#game-settings').click();await expect(page.locator('#settings')).toBeVisible();await page.locator('#settings .back').click();await expect(page.locator('#play')).toBeVisible();expect((await current(page)).puzzle.id).toBe(id);
 await page.locator('#to-home').click();await page.locator('#print-batch').click();await expect(page.locator('#batch-go')).toBeEnabled();
 await page.locator('#batch-level').selectOption('4');await page.locator('#batch-challenge').selectOption('standard');await page.locator('#batch-count').selectOption('4');await expect(page.locator('#batch-status')).toContainText('Ready: 4');
 await page.locator('#batch-cancel').click();await page.locator('#print-batch').click();await expect(page.locator('#batch-level')).toHaveValue('4');await expect(page.locator('#batch-challenge')).toHaveValue('standard');await expect(page.locator('#batch-count')).toHaveValue('4');await expect(page.locator('#batch-go')).toBeEnabled();
 const labels=await page.locator('.fold-panel > p:first-of-type').allTextContents();expect(labels.every(l=>l.includes('Expert'))).toBe(true);
 await page.locator('#batch-level').selectOption('2');await page.locator('#batch-cancel').click();await page.waitForTimeout(300);await expect(page.locator('.fold-sheet')).toHaveCount(0);
 await page.reload();await expect(page.locator('#play')).toBeVisible();expect((await current(page)).puzzle.id).toBe(id);await page.locator('#to-home').click();await page.locator('#print-batch').click();await expect(page.locator('#batch-level')).toHaveValue('2');await expect(page.locator('#batch-go')).toBeEnabled();
 expect(await page.evaluate(async()=>(await(await import('/js/store.js')).openStore()).loadSettings().then(s=>s.challenge))).toBe('any');
});
test('failed lock API shows a retry screen and never starts unguarded gameplay',async({page})=>{
 await page.addInitScript(()=>{const real=navigator.locks;let calls=0;Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(...args)=>++calls===1?Promise.reject(Error('injected')):real.request(...args)}});});
 await page.goto('/');await expect(page.locator('#locked')).toBeVisible();await expect(page.locator('#locked-text')).toContainText('could not be checked');await expect(page.locator('#home')).toBeHidden();await page.locator('#use-here').click();await ready(page);
});
test('completion starts the next puzzle of the same level with one action',async({page})=>{
 await page.goto('/');await ready(page);await page.locator('#levels .level-row').nth(1).locator('button').first().click();await expect.poll(async()=>(await current(page))?.puzzle.difficulty).toBe(2);
 const old=await current(page);await page.evaluate(async()=>{const store=await(await import('/js/store.js')).openStore();const state=await store.loadCurrent();state.cells.forEach((c,i)=>{if(!c.given)c.value=Number(state.puzzle.solution[i]);});const cell=state.cells.findIndex(c=>!c.given);state.cells[cell].value=0;store.scheduleSave(state);await store.flush();});await page.reload();await expect(page.locator('#play')).toBeVisible();
 const cell=old.cells.findIndex(c=>!c.given),digit=Number(old.puzzle.solution[cell]);await page.locator('#board .cell').nth(cell).click();await page.locator('#pad button').nth(digit-1).click();await expect(page.locator('#done')).toBeVisible();await page.locator('#done-new').click();await expect(page.locator('#done')).toBeHidden();await expect.poll(async()=>(await current(page))?.puzzle.id??old.puzzle.id).not.toBe(old.puzzle.id);expect((await current(page)).puzzle.difficulty).toBe(2);
});

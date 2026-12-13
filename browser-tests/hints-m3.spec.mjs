import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const fixtures=JSON.parse(readFileSync(new URL('../test/hint-fixtures/positions.json',import.meta.url)));
const current=page=>page.evaluate(async()=>(await(await import('/js/store.js')).openStore()).loadCurrent());
async function seed(page,name='fullHouse',checking='conflicts',legacy=false){
 await page.goto('/');await expect(page.locator('#levels')).toBeVisible({timeout:15000});
 await page.evaluate(async({f,checking,legacy})=>{
  const store=await(await import('/js/store.js')).openStore();const {createGameState}=await import('/js/game.js');await store.saveSettings({checking,bufferSize:0});
  const s=createGameState({id:'hint-fixture',shape:'9x9',givens:f.givens,solution:f.solution,stars:1,seScore:12,difficulty:1,source:'imported'});
  s.cells.forEach((c,i)=>{c.value=f.values[i]==='.'?0:Number(f.values[i]);});s.hintProgress=f.progress;if(legacy)delete s.assistance;store.scheduleSave(s);await store.flush();
 },{f:fixtures[name],checking,legacy});await page.reload();await expect(page.locator('#play')).toBeVisible();
}
async function reveal(page){await page.locator('#hint').click();await expect(page.locator('#hint-next')).toBeVisible();await page.locator('#hint-next').click();await page.locator('#hint-next').click();await expect(page.locator('#hint-apply')).toBeVisible();}
async function slowWorker(page){await page.addInitScript(()=>{
 const Real=window.Worker;window.__hintRequests=[];window.__hintStops=0;
 class Slow extends EventTarget{postMessage(msg){window.__hintRequests.push({msg,worker:this});}terminate(){this.dead=true;window.__hintStops++;}}
 window.Worker=class{constructor(url,options){return String(url).includes('hint-worker.js')?new Slow():new Real(url,options);}};
});}
test('hint reveals technique, area and explanation before applying one undoable move offline',async({page,context})=>{
 await seed(page);await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);await expect.poll(()=>page.evaluate(async()=>{const keys=await caches.keys();for(const k of keys){const c=await caches.open(k);if(await c.match(new URL('js/hint-worker.js',location.href)))return true;}return false;})).toBe(true);await context.setOffline(true);
 const before=await current(page);await page.locator('#hint').click();await expect(page.locator('#hint-technique')).toHaveText('Full house');await expect(page.locator('#hint-area')).toBeHidden();await expect(page.locator('#hint-apply')).toBeHidden();expect((await current(page)).cells).toEqual(before.cells);
 await page.locator('#hint-next').click();await expect(page.locator('#hint-area')).toBeVisible();await expect(page.locator('#board .hint-area')).not.toHaveCount(0);await expect(page.locator('#hint-explanation')).toBeHidden();
 await page.locator('#hint-next').click();await expect(page.locator('#hint-explanation')).toContainText('missing digit');await page.locator('#hint-apply').click();await expect(page.locator('#hint-dialog')).not.toBeVisible();await expect.poll(async()=>(await current(page)).history.length).toBe(1);expect((await current(page)).assistance.hintsApplied).toBe(1);
 await page.locator('#undo').click();await expect.poll(async()=>(await current(page)).cells).toEqual(before.cells);expect((await current(page)).assistance.hintsApplied).toBe(1);await page.reload();expect((await current(page)).assistance.hintRequests).toBe(1);
});
test('locked-candidate Apply updates notes and progresses through independently replayed steps',async({page})=>{
 await seed(page,'claiming');const before=await current(page);await reveal(page);await expect(page.locator('#hint-technique')).toContainText('claiming');await page.locator('#hint-apply').click();await expect.poll(async()=>(await current(page)).hintProgress?.steps).toBe(1);expect((await current(page)).cells.map(c=>c.value)).toEqual(before.cells.map(c=>c.value));
 await page.locator('#hint').click();await expect(page.locator('#hint-next')).toBeVisible();await page.locator('#hint-dialog button[value=cancel]').click();await page.locator('#undo').click();await expect.poll(async()=>(await current(page)).cells).toEqual(before.cells);await page.locator('#redo').click();await expect.poll(async()=>(await current(page)).hintProgress?.steps).toBe(1);
});
test('checks distinguish a legal wrong entry from conflicts and remember immediate mode',async({page})=>{
 await seed(page,'fullHouse','request'); // Use a fixture cell with more than one legal candidate, avoiding a rule conflict.
 const target=await page.evaluate(async()=>{const store=await(await import('/js/store.js')).openStore(),s=await store.loadCurrent(),{Game}=await import('/js/game.js'),g=new Game(s);for(let i=0;i<81;i++)if(!s.cells[i].value){const m=g.peerMask(i);for(let d=1;d<=9;d++)if(!(m&(1<<(d-1)))&&String(d)!==s.puzzle.solution[i])return {i,d};}});
 await page.locator('#board .cell').nth(target.i).click();await page.locator('#pad button').nth(target.d-1).click();await expect(page.locator('#board .clash')).toHaveCount(0);
 await page.locator('#game-more').click();await page.locator('#check-entries').click();await expect(page.locator('#check-text')).toContainText('1 placed entry');await page.locator('#check-dialog button').click();await expect(page.locator('#board .incorrect')).toHaveCount(1);
 await page.locator('#hint').click();await expect(page.locator('#hint-status')).toContainText('need correction');await expect(page.locator('#hint-apply')).toBeHidden();await page.locator('#hint-settings').click();await page.locator('[name=checking]').selectOption('immediate');await page.locator('#settings .back').click();await expect(page.locator('#board .incorrect')).toHaveCount(1);await expect.poll(async()=>(await current(page)).assistance.immediateChecks).toBeGreaterThan(0);
 await page.reload();await expect(page.locator('#board .incorrect')).toHaveCount(1);await page.locator('#game-settings').click();await expect(page.locator('[name=checking]')).toHaveValue('immediate');
});
test('closing, changing entries and hiding the page cancel late hint replies',async({page})=>{
 await slowWorker(page);await seed(page);const before=await current(page);await page.locator('#hint').click();await expect.poll(()=>page.evaluate(()=>window.__hintRequests.length)).toBe(1);await page.locator('#hint-dialog button[value=cancel]').click();
 await page.evaluate(async()=>{const {runHintRequest}=await import('/js/hints.js');const {msg,worker}=window.__hintRequests[0];worker.onmessage({data:{...runHintRequest(msg),requestId:msg.requestId}});});await expect(page.locator('#hint-dialog')).not.toBeVisible();expect((await current(page)).cells).toEqual(before.cells);
 await page.locator('#hint').click();await expect.poll(()=>page.evaluate(()=>window.__hintRequests.length)).toBe(2);
 await page.evaluate(()=>document.querySelector('#pad button').dispatchEvent(new Event('click',{bubbles:true})));await expect(page.locator('#hint-dialog')).not.toBeVisible();
 await page.evaluate(async()=>{const {runHintRequest}=await import('/js/hints.js');const {msg,worker}=window.__hintRequests[1];worker.onmessage({data:{...runHintRequest(msg),requestId:msg.requestId}});});await expect(page.locator('#hint-dialog')).not.toBeVisible();
 await page.locator('#hint').click();await expect.poll(()=>page.evaluate(()=>window.__hintRequests.length)).toBe(3);await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});await expect(page.locator('#hint-dialog')).not.toBeVisible();await expect.poll(()=>page.evaluate(()=>window.__hintStops)).toBe(3);
});
test('worker timeout is recoverable and window takeover prevents a late Apply',async({page,context})=>{
 await slowWorker(page);await seed(page);await page.locator('#hint').click();await expect(page.locator('#hint-status')).toContainText('too long',{timeout:5000});await page.locator('#hint-dialog button[value=cancel]').click();
 await page.locator('#hint').click();const other=await context.newPage();await other.goto('/');await expect(other.locator('#locked')).toBeVisible();await other.locator('#use-here').click();await expect(other.locator('#play')).toBeVisible();await expect(page.locator('#locked')).toBeVisible();const before=await current(other);
 await page.evaluate(async()=>{const {runHintRequest}=await import('/js/hints.js');const {msg,worker}=window.__hintRequests.at(-1);worker.onmessage({data:{...runHintRequest(msg),requestId:msg.requestId}});document.querySelector('#hint-apply').click();});await page.waitForTimeout(300);expect((await current(other)).cells).toEqual(before.cells);
});
test('new guided completion is classified while an older save retains unknown assistance',async({page})=>{
 const f=fixtures.fullHouse,values=f.solution.split('');const holes=[...f.givens].map((v,i)=>v==='.'?i:-1).filter(i=>i>=0).slice(-2);for(const i of holes)values[i]='.';fixtures.completion={...f,values:values.join('')};
 await seed(page,'completion');await reveal(page);await page.locator('#hint-apply').click();await expect.poll(async()=>(await current(page)).assistance.hintsApplied).toBe(1);
 const s=await current(page),i=s.cells.findIndex(c=>!c.value);await page.locator('#board .cell').nth(i).click();await page.locator('#pad button').nth(Number(s.puzzle.solution[i])-1).click();await expect(page.locator('#done-level')).toContainText('Guided');await page.locator('#to-home').click();await page.locator('#to-stats').click();await expect(page.locator('#stats-body')).toContainText('Guided 1');
 await seed(page,'completion','conflicts',true);await expect(page.locator('#check-entries')).toBeEnabled();for(const i of holes){await page.locator('#board .cell').nth(i).click();await page.locator('#pad button').nth(Number(f.solution[i])-1).click();}await expect(page.locator('#done-level')).toContainText('Earlier assistance unknown');

});
test('hint and checking dialogs fit a narrow phone and enlarged text',async({page},info)=>{
 await seed(page);for(const [width,height,font]of [[320,568,'16px'],[375,667,'24px'],[667,375,'16px']]){
  await page.setViewportSize({width,height});await page.evaluate(font=>document.documentElement.style.fontSize=font,font);await reveal(page);
  for(const selector of ['#hint-dialog','#hint-next','#hint-apply']){
   if(await page.locator(selector).isHidden())continue;
   const b=await page.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return{left:r.left,right:r.right,width:innerWidth,scroll:el.scrollWidth,client:el.clientWidth};});expect(b.left).toBeGreaterThanOrEqual(-1);expect(b.right).toBeLessThanOrEqual(b.width+1);expect(b.scroll).toBeLessThanOrEqual(b.client+1);
  }
  if(width===375&&info.project.name==='chromium'){const png=await page.screenshot();console.log('M3_HINT_SCREENSHOT:'+png.toString('base64'));await info.attach('hint-mobile.png',{body:png,contentType:'image/png'});}
  await page.locator('#hint-dialog button[value=cancel]').click();
 }
});

test('transferred progress retains unknown prior assistance across reload',async({page})=>{
 const f=fixtures.fullHouse,i=f.givens.indexOf('.'),entries=Array(81).fill('0');entries[i]=f.solution[i];
 await page.goto('/#p='+f.givens.replace(/\./g,'0')+'&e='+entries.join(''));await expect(page.locator('#play')).toBeVisible({timeout:15000});await expect.poll(async()=>(await current(page))?.assistance.prior).toBe('unknown');expect((await current(page)).cells[i].value).toBe(Number(f.solution[i]));expect((await current(page)).activeTime.prior).toBe('unknown');
 await page.reload();await expect(page.locator('#play')).toBeVisible();expect((await current(page)).assistance.prior).toBe('unknown');
});

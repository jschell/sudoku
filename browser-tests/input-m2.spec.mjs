import {test,expect} from '@playwright/test';
const givens='53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const solution='534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const current=page=>page.evaluate(async()=>(await(await import('/js/store.js')).openStore()).loadCurrent());
async function seed(page,notes={}){
 await page.goto('/');await expect(page.locator('#levels')).toBeVisible({timeout:15000});
 await page.evaluate(async({givens,solution,notes})=>{
  const store=await(await import('/js/store.js')).openStore();const {createGameState}=await import('/js/game.js');await store.saveSettings({bufferSize:0});
  const state=createGameState({id:'input-fixture',givens,solution,shape:'9x9',stars:1,maxScore:12,source:'imported'});
  for(const [i,mask]of Object.entries(notes))state.cells[i].notes=mask;store.scheduleSave(state);await store.flush();
 },{givens,solution,notes});await page.reload();await expect(page.locator('#play')).toBeVisible();
}
const cell=(page,i)=>page.locator('#board .cell').nth(i);
const digit=(page,n)=>page.locator('#pad button').nth(n-1);
test('digit first uses one choice for five cells and survives mode preference reload safely',async({page})=>{
 await seed(page);await page.locator('#input-mode').selectOption('digit');await digit(page,4).click();await expect(digit(page,4)).toHaveAttribute('aria-pressed','true');
 for(const i of [2,3,5,6,7])await cell(page,i).click();
 await expect.poll(async()=>(await current(page)).history.length).toBe(5);
 await cell(page,7).click();await cell(page,0).click();await page.waitForTimeout(300);const state=await current(page);expect([2,3,5,6,7].map(i=>state.cells[i].value)).toEqual([4,4,4,4,4]);expect(state.cells[0].value).toBe(5);expect(state.history.length).toBe(5);
 await page.reload();await expect(page.locator('#input-mode')).toHaveValue('digit');await expect(digit(page,4)).toHaveAttribute('aria-pressed','false');await cell(page,8).click();expect((await current(page)).cells[8].value).toBe(0);
 await page.locator('#input-mode').selectOption('cell');await cell(page,7).click();await digit(page,4).click();await expect.poll(async()=>(await current(page)).cells[7].value).toBe(0);
});
test('multi-cell notes use explicit add/remove, single undo and keyboard selection',async({page})=>{
 await seed(page,{2:8,3:2});await page.locator('#multi-select').click();await cell(page,2).click();await cell(page,3).click();await cell(page,0).click();await expect(page.locator('#selection-count')).toHaveText('2 cells selected');await expect(page.locator('#erase')).toBeDisabled();
 await digit(page,4).click();await expect.poll(async()=>(await current(page)).cells[3].notes).toBe(10);expect((await current(page)).history.length).toBe(1);
 await page.locator('#undo').click();await expect.poll(async()=>(await current(page)).cells[3].notes).toBe(2);await page.locator('#redo').click();await expect.poll(async()=>(await current(page)).cells[3].notes).toBe(10);
 await page.locator('#notes-remove').click();await digit(page,4).click();await expect.poll(async()=>(await current(page)).cells[2].notes).toBe(0);expect((await current(page)).cells[3].notes).toBe(2);
 await page.locator('#selection-clear').click();await cell(page,2).click();await cell(page,2).focus();await page.keyboard.press('Shift+ArrowRight');await expect(page.locator('#selection-count')).toHaveText('2 cells selected');await page.keyboard.press('Space');await expect(page.locator('#selection-count')).toHaveText('1 cells selected');
 await page.keyboard.press('Escape');await expect(page.locator('#multi-select')).toHaveAttribute('aria-pressed','false');
});
test('highlighted pencil marks persist through tools; automatic replacement is reversible',async({page})=>{
 await seed(page,{2:8,3:8});await cell(page,2).click();await page.locator('#notes-toggle').click();await digit(page,4).click();await digit(page,4).click(); // restore note after two toggles
 await expect(page.locator('.notes span.em')).toHaveCount(2);await page.locator('#notes-toggle').click();await expect(page.locator('.notes span.em')).toHaveCount(2);
 await page.locator('#game-more').click();await page.locator('#fill').click();await page.locator('#notes-fill').click();await expect.poll(async()=>(await current(page)).history.length).toBe(3);expect((await current(page)).cells[2].notes).toBe(8);const before=await current(page);
 await page.locator('#game-more').click();await page.locator('#fill').click();await page.locator('#notes-replace').click();await expect.poll(async()=>(await current(page)).cells[2].notes).not.toBe(8);await page.locator('#undo').click();await expect.poll(async()=>(await current(page)).cells).toEqual(before.cells);
 await page.locator('#game-settings').click();await page.locator('[name=highlightSameDigit]').uncheck();await page.locator('#settings .back').click();await expect(page.locator('.notes span.em')).toHaveCount(0);
});
test('digit-first keyboard navigation does not place until activation; ownership loss blocks tools',async({page,context})=>{
 await seed(page);await page.locator('#input-mode').selectOption('digit');await cell(page,2).focus();await page.keyboard.press('4');await page.keyboard.press('ArrowRight');expect((await current(page)).cells[3].value).toBe(0);await page.keyboard.press('Space');await expect.poll(async()=>(await current(page)).cells[3].value).toBe(4);
 await page.locator('#multi-select').click();await cell(page,5).click();const other=await context.newPage();await other.goto('/');await expect(other.locator('#locked')).toBeVisible();await other.locator('#use-here').click();await expect(other.locator('#play')).toBeVisible();await expect(page.locator('#locked')).toBeVisible();const before=await current(other);
 await page.evaluate(()=>{document.querySelector('#notes-toggle').click();document.querySelector('#pad button').click();document.querySelector('#undo').click();document.querySelector('#notes-replace').click();});await page.waitForTimeout(350);expect((await current(other)).cells).toEqual(before.cells);await expect(page.locator('#pad button[aria-pressed=true]')).toHaveCount(0);
});
test('input and selection controls fit narrow and enlarged phone layouts',async({page},info)=>{
 await seed(page);for(const [width,height]of [[320,568],[375,667],[667,375]]){
  await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:width===375?'dark':'light',reducedMotion:'reduce'});
  for(const multi of [false,true]){
   if(multi)await page.locator('#multi-select').click();
   const bounds=await page.locator('#play').evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth}));expect(bounds.scroll).toBeLessThanOrEqual(bounds.width+1);
   for(const selector of ['#board','#input-mode','#notes-toggle','#multi-select','#pad','#fill',...(multi?['#selection-clear','#notes-remove']:[])]){
    const b=await page.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth};});expect(b.left).toBeGreaterThanOrEqual(-1);expect(b.right).toBeLessThanOrEqual(b.width+1);
   }if(multi)await page.locator('#multi-select').click();
  }
 }
 await page.setViewportSize({width:375,height:667});await page.evaluate(()=>scrollTo(0,0));
 if(info.project.name==='chromium'){const png=await page.screenshot();console.log('M2_INPUT_PHONE_SCREENSHOT:'+png.toString('base64'));await info.attach('input-phone.png',{body:png,contentType:'image/png'});}
 await page.evaluate(()=>document.documentElement.style.fontSize='24px');await page.locator('#multi-select').click();await page.locator('#selection-clear').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 if(info.project.name==='chromium'){const png=await page.screenshot();console.log('M2_INPUT_SCREENSHOT:'+png.toString('base64'));await info.attach('input-mobile.png',{body:png,contentType:'image/png'});}
});
test('one-tap notes button switches entry and stays synchronized with keyboard and advanced tools',async({page})=>{
 await seed(page);const toggle=page.getByRole('button',{name:'Notes',exact:true});
 await expect(toggle).toHaveText('Notes off');await expect(toggle).toHaveAttribute('aria-pressed','false');await expect(page.locator('#notation-control')).toBeHidden();
 await cell(page,2).click();await toggle.click();await expect(toggle).toHaveText('Notes on');await expect(toggle).toHaveAttribute('aria-pressed','true');
 await digit(page,4).click();await expect.poll(async()=>(await current(page)).cells[2].notes).toBe(8);expect((await current(page)).cells[2].value).toBe(0);
 await toggle.click();await digit(page,4).click();await expect.poll(async()=>(await current(page)).cells[2].value).toBe(4);
 await cell(page,3).focus();await page.keyboard.press('n');await expect(toggle).toHaveText('Notes on');await page.keyboard.press('n');await expect(toggle).toHaveText('Notes off');
 await page.locator('#multi-select').click();await cell(page,3).click();await cell(page,5).click();const before=(await current(page)).cells;
 await toggle.click();await expect(page.locator('#multi-select')).toHaveAttribute('aria-pressed','false');await expect(toggle).toHaveText('Notes off');expect((await current(page)).cells).toEqual(before);
 await page.locator('#input-mode').selectOption('digit');await digit(page,6).click();await toggle.click();await expect(digit(page,6)).toHaveAttribute('aria-pressed','true');await cell(page,5).click();await expect.poll(async()=>(await current(page)).cells[5].notes).toBe(32);
 await toggle.click();await expect(digit(page,6)).toHaveAttribute('aria-pressed','true');await cell(page,6).click();await expect.poll(async()=>(await current(page)).cells[6].value).toBe(6);
 await page.locator('#game-settings').click();await page.locator('[name=advancedNotation]').check();await page.locator('#settings .back').click();await expect(page.locator('#notation-control')).toBeVisible();
 for(const value of ['corner','centre']){await page.locator('#notation-layer').selectOption(value);await expect(toggle).toHaveAttribute('aria-pressed','true');await expect(toggle).toHaveText(value==='corner'?'Corner notes on':'Centre notes on');await toggle.click();await expect(page.locator('#notation-layer')).toHaveValue('values');await expect(toggle).toHaveText('Notes off');}
 await toggle.click();await expect(page.locator('#notation-layer')).toHaveValue('notes');await page.reload();await expect(toggle).toHaveText('Notes off');await expect(toggle).toHaveAttribute('aria-pressed','false');
});

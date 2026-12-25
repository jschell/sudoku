import { test, expect } from '@playwright/test';
const givens = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const solution = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

async function ready(page) {
  await expect(page.locator('#levels')).toBeVisible();
  await expect(page.locator('#levels .level-row')).toHaveCount(5);
}
async function seed(page) {
  await page.goto('/'); await ready(page);
  await page.evaluate(async ({ givens, solution }) => {
    const { openStore } = await import('/js/store.js');
    const { createGameState } = await import('/js/game.js');
    const s = await openStore();
    await s.saveSettings({ bufferSize: 0 });
    for (const p of await s.bufferList()) await s.bufferDelete(p.id);
    const state = createGameState({ id: 'browser-test', shape: '9x9', givens, solution, stars: 1, source: 'imported' });
    s.scheduleSave(state); await s.flush();
  }, { givens, solution });
  await page.reload(); await expect(page.locator('#play')).toBeVisible();
}
async function current(page) {
  return page.evaluate(async () => (await (await import('/js/store.js')).openStore()).loadCurrent());
}
async function move(page, digit) {
  await page.locator('#board .cell').nth(2).click();
  await page.locator('#pad button').nth(digit - 1).click();
  await expect.poll(async () => (await current(page))?.cells[2].value).toBe(digit);
}

test('play, notes, undo and reload preserve progress', async ({ page }) => {
  await seed(page); await move(page, 4);
  await page.locator('#undo').click();
  await expect(page.locator('#board .cell').nth(2).locator('.v')).toHaveText('');
  await page.locator('#redo').click();
  await page.locator('#board .cell').nth(3).click();
  await page.locator('#notation-layer').selectOption('notes');
  await page.locator('#pad button').nth(1).click();
  await expect(page.locator('#board .cell').nth(3)).toHaveAttribute('aria-label', /notes 2/);
  await expect.poll(async () => (await current(page))?.cells[3].notes).toBe(2);
  await page.reload();
  await expect(page.locator('#board .cell').nth(2).locator('.v')).toHaveText('4');
  await expect(page.locator('#board .cell').nth(3)).toHaveAttribute('aria-label', /notes 2/);
});

test('completed daily preview retains the unfinished game', async ({ page }) => {
  await seed(page); await move(page, 4);
  await page.evaluate(async () => {
    const store = await (await import('/js/store.js')).openStore();
    const { seDailyPuzzle: dailyPuzzle, localDate } = await import('/js/daily.js');
    const pack = (await (await import('/js/library.js')).openLibrary()).pack;
    const p = await dailyPuzzle(localDate(), 1, { pack, store });
    // Seed a previously completed daily without deleting the unfinished current game.
    await store.backend.run(['history'], 'readwrite', (s) => s.history.put('daily-fixture', {
      puzzleId: p.id, stars: 1, status: 'solved', startedAt: 1,
    }));
  });
  await page.locator('#to-home').click();
  await page.locator('#levels .daily').first().click();
  await expect(page.locator('#done')).toBeVisible();
  await page.locator('#done-new').click();
  await expect(page.locator('#continue')).toBeVisible();
  await page.locator('#continue').click();
  await expect(page.locator('#board .cell').nth(2).locator('.v')).toHaveText('4');
  expect((await current(page)).puzzle.id).toBe('browser-test');
});

test('window takeover revokes lifecycle writes from the old window', async ({ page, context }) => {
  await seed(page);
  const other = await context.newPage(); await other.goto('/');
  await expect(other.locator('#locked')).toBeVisible();
  await other.locator('#use-here').click();
  await expect(other.locator('#play')).toBeVisible();
  await expect(page.locator('#locked')).toBeVisible();
  await move(other, 4);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
  });
  await page.waitForTimeout(350);
  expect((await current(other)).cells[2].value).toBe(4);
});

test('restored page reloads the newer persisted state', async ({ page, context }) => {
  await seed(page);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  const other = await context.newPage(); await other.goto('/');
  await expect(other.locator('#play')).toBeVisible(); await move(other, 4);
  await other.close();
  // Closing a tab and releasing its Web Lock are asynchronous in WebKit.
  await expect.poll(() => page.evaluate(async () => (await navigator.locks.query()).held.length)).toBe(0);
  await Promise.all([
    page.waitForEvent('load'),
    page.evaluate(() => {
      const event = new Event('pageshow');
      Object.defineProperty(event, 'persisted', { value: true });
      window.dispatchEvent(event);
    }),
  ]);
  await expect(page.locator('#board .cell').nth(2).locator('.v')).toHaveText('4');
});

test('memory fallback keeps its storage warning after successful memory writes', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'indexedDB', { value: {
      open() { const r = {}; setTimeout(() => { r.error = new Error('unavailable'); r.onerror?.(); }, 0); return r; },
    } });
  });
  await page.goto('/'); await ready(page);
  await expect(page.locator('#banner')).toContainText('Games are kept for this visit only');
  await page.locator('#levels .level-row button').first().click();
  await page.locator('#pad button').first().click();
  await page.waitForTimeout(350);
  await expect(page.locator('#banner')).toBeVisible();
});

test('failed worker falls back when checking an imported puzzle', async ({ page }) => {
  await page.addInitScript(() => {
    globalThis.Worker = class extends EventTarget {
      constructor() { super(); setTimeout(() => this.dispatchEvent(new Event('error')), 0); }
      postMessage() {}
      terminate() {}
    };
  });
  await page.goto('/'); await ready(page);
  await page.locator('#enter').click();
  await page.locator('#enter-dialog textarea').fill(givens);
  await page.locator('#enter-go').click();
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#level-label')).toContainText('Easy');
});

test('built site supports an offline reload and prepares the print sheet', async ({ page, context }) => {
  await seed(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await move(page, 4);
  await context.setOffline(true); await page.reload();
  await expect(page.locator('#board .cell').nth(2).locator('.v')).toHaveText('4');
  await context.setOffline(false);
  await page.evaluate(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')); });
  await page.locator('#game-more').click();await page.locator('#print').click(); await page.locator('#print-go').click();
  await expect(page.locator('#print-sheet .print-grid.main td')).toHaveCount(81);
  // emulation is supported by Chromium; WebKit still checks the generated print content.
  if (test.info().project.name === 'chromium') {
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-sheet')).toBeVisible();
    await expect(page.locator('#play')).toBeHidden();
  }
});

test('old printed pack and engine 2 generated codes reopen their original puzzles offline', async ({ page, context }) => {
  await page.goto('/'); await ready(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const old = await page.evaluate(async () => {
    const { encodePackCode, encodeGenCode } = await import('/js/code.js');
    const { identityTransform } = await import('/js/engine/transforms.js');
    const { parsePack } = await import('/js/engine/packfile.js');
    const { generate } = await import('/js/legacy/engine-v2/generator.js');
    const pack = parsePack(await (await fetch('/puzzles/pack-v1.txt')).text());
    const pack2 = parsePack(await (await fetch('/puzzles/pack-v2.txt')).text());
    const library = await (await import('/js/library.js')).openLibrary();
    await library.resolve(1,0); await library.resolve(2,0);
    const generated = generate(2, 'g2-2-0123456789', { maxAttempts: 100000 });
    return { packCode: encodePackCode({ packVersion: 1, index: 0, transform: identityTransform() }),
      packGivens: pack.puzzles[0].givens,
      pack2Code: encodePackCode({ packVersion: 2, index: 0, transform: identityTransform() }), pack2Givens: pack2.puzzles[0].givens,
      genCode: encodeGenCode({ engine: 2, stars: 2, hex: '0123456789' }), genGivens: generated.givens };
  });
  await context.setOffline(true); await page.reload(); await ready(page);
  await page.locator('#enter').click(); await page.locator('#enter-dialog textarea').fill(old.packCode);
  await page.locator('#enter-go').click(); await expect(page.locator('#play')).toBeVisible();
  await expect.poll(async () => (await current(page))?.puzzle.givens).toBe(old.packGivens);
  expect((await current(page)).puzzle.id).toBe('p1-1');
  await page.locator('#to-home').click(); await page.locator('#enter').click();
  await page.locator('#enter-dialog textarea').fill(old.pack2Code); await page.locator('#enter-go').click();
  await expect(page.locator('#play')).toBeVisible();
  await expect.poll(async () => (await current(page))?.puzzle.givens).toBe(old.pack2Givens);
  expect((await current(page)).puzzle.id).toBe('p2-1');
  await page.locator('#to-home').click(); await page.locator('#enter').click();
  await page.locator('#enter-dialog textarea').fill(old.genCode); await page.locator('#enter-go').click();
  await expect(page.locator('#play')).toBeVisible();
  await expect.poll(async () => (await current(page))?.puzzle.givens).toBe(old.genGivens);
  expect((await current(page)).puzzle.seed).toBe('g2-2-0123456789');
});


test('five star levels follow SE categories for new and daily games', async ({ page }) => {
  await page.goto('/'); await ready(page);
  const labels = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
  for (let i = 0; i < 5; i++) {
    const row = page.locator('#levels .level-row').nth(i);
    await expect(row).toContainText(labels[i]);
    await expect(row.locator('.stars')).toContainText('★'.repeat(i + 1));
    await row.locator('button').first().click();
    await expect(page.locator('#level-label')).toContainText(`${labels[i]} ${'★'.repeat(i + 1)}`);
    await expect.poll(async () => (await current(page))?.puzzle.difficulty).toBe(i + 1);
    await page.locator('#to-home').click();
    await page.locator('#levels .daily').nth(i).click();
    await expect(page.locator('#level-label')).toHaveText(`Daily · ${labels[i]} ${'★'.repeat(i + 1)}`);
    await page.locator('#to-home').click();
    await expect(page.locator('#home')).toBeVisible();
    // Each pair is removed explicitly so this rating test stays within five slots.
    while(await page.locator('#session-list .saved-game').count()){
      const count=await page.locator('#session-list .saved-game').count();await page.locator('#session-list .saved-game button').filter({hasText:'Remove'}).first().click();await page.locator('#confirm-ok').click();await expect(page.locator('#session-list .saved-game')).toHaveCount(count-1);
    }
  }
});

test('on-device generation study starts and cancels without changing the game', async ({ page }) => {
  await seed(page); await move(page, 4);
  await page.goto('/generation-study.html');
  await page.locator('#run').click();
  await expect(page.locator('#status')).toContainText('Trial');
  await page.locator('#stop').click();
  await expect(page.locator('#status')).toContainText('Stopped');
  await expect(page.locator('#run')).toBeEnabled();
  await expect(page.locator('#stop')).toBeDisabled();
  expect((await current(page)).puzzle.id).toBe('browser-test');
  expect((await current(page)).cells[2].value).toBe(4);
});

test('G3 and aligned G4 codes reproduce their puzzles offline', async({page,context})=>{
 await page.goto('/');await ready(page);await page.evaluate(()=>navigator.serviceWorker.ready);
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 const examples=await page.evaluate(async()=>{
  const {generateVersion}=await import('/js/generate-version.js');const {encodeGenCode}=await import('/js/code.js');
  return [3,4].map(engine=>{const stars=engine===4?4:2,hex='0123456789',seed=`g${engine}-${stars}-${hex}`;const p=generateVersion(stars,seed,{engineVersion:engine,maxAttempts:100000});return {engine,stars,givens:p.givens,code:encodeGenCode({engine,stars,hex})};});
 });
 await context.setOffline(true);await page.reload();await ready(page);
 for(const [i,p]of examples.entries()){
  if(i)await page.locator('#to-home').click();await page.locator('#enter').click();await page.locator('#enter-dialog textarea').fill(p.code);await page.locator('#enter-go').click();
  await expect(page.locator('#play')).toBeVisible();await expect.poll(async()=>(await current(page))?.puzzle.givens).toBe(p.givens);
  if(p.engine===4)await expect(page.locator('#level-label')).toContainText('Expert');
 }
});

test('starter is offline-ready without archive precaching or default generation; new Easy has 36+ givens',async({page,context})=>{
 await page.addInitScript(()=>{window.__generateRequests=0;const Native=Worker;window.Worker=class extends Native{postMessage(m){if(m.type==='generate')window.__generateRequests++;super.postMessage(m);}};});
 const archiveRequests=[];page.on('request',r=>{if(/\/puzzles\/(pack-v|se-ratings)/.test(r.url()))archiveRequests.push(r.url());});
 await page.goto('/');await ready(page);await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 const precache=await page.evaluate(async()=>await(await fetch('/precache.json')).json());expect(precache.some(p=>p.startsWith('packs/'))).toBe(false);expect(precache.some(p=>/^puzzles\/(pack-v|se-ratings)/.test(p))).toBe(false);
 await page.waitForTimeout(1200);expect(await page.evaluate(()=>window.__generateRequests)).toBe(0);expect(archiveRequests).toEqual([]);
 await context.setOffline(true);await page.reload();await ready(page);await page.locator('#levels .level-row button').first().click();await expect(page.locator('#play')).toBeVisible();
 await expect.poll(async()=>(await current(page))?.puzzle.givens.replace(/\./g,'').length??0).toBeGreaterThanOrEqual(36);
});

test('manual pack download works with data saver, targets a level and preserves the game offline',async({page,context})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true}}));
 await page.route('**/packs/**',r=>r.abort());await seed(page);await move(page,4);await page.locator('#to-home').click();await page.locator('#to-settings').click();await expect(page.locator('#pack-status')).toContainText('250 puzzles');
 await page.unroute('**/packs/**');const automaticRequests=[];page.on('request',r=>{if(r.url().includes('/packs/'))automaticRequests.push(r.url());});
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.waitForTimeout(1100);expect(automaticRequests).toEqual([]);
 await page.locator('#download-level').selectOption('2');await page.locator('#download-packs').click();await expect(page.locator('#pack-status')).toContainText('500 puzzles');
 expect((await current(page)).cells[2].value).toBe(4);await context.setOffline(true);await page.reload();await expect(page.locator('#play')).toBeVisible();expect((await current(page)).puzzle.id).toBe('browser-test');expect((await current(page)).cells[2].value).toBe(4);
 await page.locator('#to-home').click();await page.locator('#to-settings').click();await expect(page.locator('#pack-status')).toContainText('500 puzzles');
});

test('challenge preference selects matching Easy, persists offline, and leaves Daily unchanged',async({page,context})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true}}));
 await page.goto('/');await ready(page);
 const dailyBefore=await page.evaluate(async()=>{const {openLibrary}=await import('/js/library.js');const {openStore}=await import('/js/store.js');const {seDailyPuzzle}=await import('/js/daily.js');const s=await openStore(),library=await openLibrary();return (await seDailyPuzzle('2026-12-09',1,{pack:library.pack,store:s})).givens;});
 await page.locator('#challenge').selectOption('challenging');
 await page.locator('#levels .level-row button').first().click();await expect(page.locator('#play')).toBeVisible();
 await expect.poll(async()=>(await current(page))?.puzzle?.challenge).toBe('challenging');
 const puzzle=(await current(page)).puzzle;expect(puzzle.challenge).toBe('challenging');expect(puzzle.seScore).toBe(12);expect(puzzle.givens.replace(/\./g,'').length).toBeGreaterThanOrEqual(36);
 await expect(page.locator('#level-label')).toContainText('Challenging');
 await page.locator('#to-home').click();await page.locator('#to-settings').click();
 const chunks=[];page.on('request',r=>{if(/\/packs\/b[34]-l1-/.test(r.url()))chunks.push(r.url());});
 await page.locator('#download-level').selectOption('1');await page.locator('#download-packs').click();await expect.poll(()=>chunks.length).toBeGreaterThan(0);await expect(page.locator('#download-packs')).toBeEnabled();
 expect((await current(page)).puzzle.id).toBe(puzzle.id);
 await context.setOffline(true);await page.reload();await expect(page.locator('#play')).toBeVisible();expect((await current(page)).puzzle.givens).toBe(puzzle.givens);
 await page.locator('#to-home').click();await expect(page.locator('#challenge')).toHaveValue('challenging');
 const dailyAfter=await page.evaluate(async()=>{const {openLibrary}=await import('/js/library.js');const {openStore}=await import('/js/store.js');const {seDailyPuzzle}=await import('/js/daily.js');const s=await openStore(),library=await openLibrary();return (await seDailyPuzzle('2026-12-09',1,{pack:library.pack,store:s})).givens;});expect(dailyAfter).toBe(dailyBefore);
 // Exhaust the dense matches; a cached sparse Challenging game must work offline.
 await page.evaluate(async()=>{const {openLibrary}=await import('/js/library.js');const {openStore}=await import('/js/store.js');const store=await openStore(),library=await openLibrary();const sparse=new Set(library.catalog.entries.filter(e=>e.challengeOnly).flatMap(e=>e.indices.map(i=>`p${e.bankVersion}-${i+1}`)));await store.setMeta('playedPack',Object.fromEntries(Object.keys(library.profiles.profiles).filter(id=>!sparse.has(id)).map(id=>[id,1])));});
 await page.locator('#levels .level-row button').first().click();await expect(page.locator('#play')).toBeVisible();await expect.poll(async()=>(await current(page))?.puzzle?.id ?? puzzle.id).not.toBe(puzzle.id);
 const sparse=(await current(page)).puzzle;expect(sparse.challenge).toBe('challenging');expect(sparse.seScore).toBe(12);expect(sparse.givens.replace(/\./g,'').length).toBeGreaterThanOrEqual(32);expect(sparse.givens.replace(/\./g,'').length).toBeLessThan(36);
});

test('folded batch prints distinct same-level panels without changing the current game',async({page},testInfo)=>{
 await seed(page);await move(page,4);const before=await current(page);await page.locator('#to-home').click();
 await page.locator('#print-batch').click();await page.locator('#batch-level').selectOption('2');await page.locator('#batch-count').selectOption('4');await page.locator('#batch-prepare').click();await expect(page.locator('#batch-go')).toBeEnabled();
 await expect(page.locator('#print-sheet .fold-sheet')).toHaveCount(2);await expect(page.locator('#print-sheet .fold-panel')).toHaveCount(4);
 const panels=await page.locator('.fold-panel').evaluateAll(rows=>rows.map(p=>({id:p.dataset.puzzleId,title:p.querySelector('h1').textContent,label:p.querySelector('p').textContent})));
 expect(new Set(panels.map(p=>p.id)).size).toBe(4);expect(panels.map(p=>p.title)).toEqual(['Sudoku 4','Sudoku 1','Sudoku 2','Sudoku 3']);expect(panels.every(p=>p.label.startsWith('Medium ★★'))).toBe(true);expect((await current(page)).cells).toEqual(before.cells);expect((await current(page)).puzzle.id).toBe(before.puzzle.id);
 await page.evaluate(()=>{window.print=()=>window.dispatchEvent(new Event('beforeprint'));});await page.locator('#batch-go').click();
 if(testInfo.project.name==='chromium'){
  const pdf=await page.pdf({preferCSSPageSize:true,displayHeaderFooter:false});await testInfo.attach('folded-sheet.pdf',{body:pdf,contentType:'application/pdf'});
  const text=pdf.toString('latin1'),box=/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(text);expect(box).not.toBeNull();expect(Number(box[1])).toBeGreaterThan(Number(box[2]));expect((text.match(/\/Type\s*\/Page\b/g)||[]).length).toBe(2);
  console.log('FOLDED_PDF_BASE64:'+pdf.toString('base64'));
 }
 await page.locator('#print-batch').click();await page.locator('#batch-count').selectOption('2');await page.locator('#batch-prepare').click();await expect(page.locator('#batch-go')).toBeEnabled();await expect(page.locator('.fold-sheet')).toHaveCount(1);
 // WebKit cannot export PDFs through Playwright. Check its print layout at the
 // enlargement observed in iOS output, including the complete footer bounds.
 await page.setViewportSize({width:1056,height:816});await page.emulateMedia({media:'print'});
 await page.evaluate(()=>{document.body.style.width='calc((11in - 20mm) / 1.2)';document.body.style.zoom='1.2';});
 const bounds=await page.locator('.fold-sheet').evaluate(sheet=>{const r=sheet.getBoundingClientRect();return{height:r.height,panels:[...sheet.querySelectorAll('.fold-panel')].map(p=>{const b=p.getBoundingClientRect(),f=p.querySelector('.fold-footer').getBoundingClientRect();return{bottom:b.bottom-r.top,footerBottom:f.bottom-r.top,left:b.left-r.left,right:b.right-r.left};}),width:r.width};});
 expect(bounds.height).toBeLessThan(700);for(const p of bounds.panels){expect(p.footerBottom).toBeLessThanOrEqual(bounds.height);expect(p.bottom).toBeLessThanOrEqual(bounds.height);expect(p.left).toBeGreaterThanOrEqual(0);expect(p.right).toBeLessThanOrEqual(bounds.width+1);}
 await page.evaluate(()=>{document.body.style.width='';document.body.style.zoom='';});
 if(testInfo.project.name==='chromium'){
  for(const count of [2,4]){
   await page.evaluate(count=>{const sheet=document.querySelector('.fold-sheet');document.querySelectorAll('.fold-sheet').forEach((s,i)=>{if(i)s.remove();});if(count===4)sheet.parentNode.append(sheet.cloneNode(true));},count);
   const pdf=await page.pdf({preferCSSPageSize:true,scale:1.2,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font-size:8px;width:100%;text-align:center">Sudoku · <span class="pageNumber"></span></div>'});
   expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length).toBe(count/2);
   await testInfo.attach(`folded-${count}-enlarged.pdf`,{body:pdf,contentType:'application/pdf'});
   if(count===2)console.log('FOLDED_ENLARGED_PDF_BASE64:'+pdf.toString('base64'));
  }
 }
});

test('multi-sheet printing remembers assembly and rotates only back faces',async({page},testInfo)=>{
 await seed(page);const before=await current(page);await page.locator('#to-home').click();
 await page.locator('#print-batch').click();
 await page.locator('#batch-count').selectOption('4');await page.locator('#batch-sheets').selectOption('2');
 await page.locator('#batch-rotate').check();await expect(page.locator('#batch-go')).toBeEnabled();
 const titles=()=>page.locator('.fold-panel h1').allTextContents();
 expect(await titles()).toEqual([8,1,2,7,6,3,4,5].map(n=>`Sudoku ${n}`));
 await expect(page.locator('.fold-sheet')).toHaveCount(4);await expect(page.locator('.rotate-back')).toHaveCount(2);
 const ids=await page.locator('.fold-panel').evaluateAll(rows=>rows.map(p=>p.dataset.puzzleId));expect(new Set(ids).size).toBe(8);
 await page.emulateMedia({media:'print'});
 expect(await page.locator('.fold-sheet').evaluateAll(rows=>rows.map(p=>getComputedStyle(p).transform))).toEqual(['none','matrix(-1, 0, 0, -1, 0, 0)','none','matrix(-1, 0, 0, -1, 0, 0)']);
 if(testInfo.project.name==='chromium')for(const format of ['Letter','A4']){
  const pdf=await page.pdf({format,preferCSSPageSize:true,displayHeaderFooter:false});
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length).toBe(4);
 }
 await page.emulateMedia({media:'screen'});
 await page.locator('#batch-binding').selectOption('separate');await expect(page.locator('#batch-go')).toBeEnabled();
 expect(await titles()).toEqual([4,1,2,3,8,5,6,7].map(n=>`Sudoku ${n}`));
 await page.locator('#batch-cancel').click();await page.reload();await expect(page.locator('#play')).toBeVisible();await page.locator('#to-home').click();await page.locator('#print-batch').click();
 await expect(page.locator('#batch-sheets')).toHaveValue('2');await expect(page.locator('#batch-binding')).toHaveValue('separate');await expect(page.locator('#batch-rotate')).toBeChecked();
 await page.locator('#batch-sheets').selectOption('5');await expect(page.locator('#batch-go')).toBeEnabled();
 await expect(page.locator('.fold-panel')).toHaveCount(20);await expect(page.locator('.fold-sheet')).toHaveCount(10);
 expect(new Set(await page.locator('.fold-panel').evaluateAll(rows=>rows.map(p=>p.dataset.puzzleId))).size).toBe(20);
 await page.emulateMedia({media:'print'});
 if(testInfo.project.name==='chromium')for(const format of ['Letter','A4']){
  const pdf=await page.pdf({format,preferCSSPageSize:true,scale:1.2,displayHeaderFooter:false});
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length).toBe(10);
 }
 await page.emulateMedia({media:'screen'});
 await page.locator('#batch-count').selectOption('2');await expect(page.locator('#batch-go')).toBeEnabled();
 await expect(page.locator('#batch-rotate')).toBeDisabled();await expect(page.locator('.rotate-back')).toHaveCount(0);await expect(page.locator('.fold-panel')).toHaveCount(2);
 expect((await current(page)).cells).toEqual(before.cells);expect((await current(page)).puzzle.id).toBe(before.puzzle.id);
});

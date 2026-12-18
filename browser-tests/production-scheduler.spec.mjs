import {test,expect} from '@playwright/test';

test('production worker generates offline with explicit message policy and responsive parent Stop/deadline',async({page,context})=>{
 await page.goto('/');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await context.setOffline(true);await page.reload();
 const result=await page.evaluate(async()=>{
  const {WorkerClient}=await import('/js/worker-client.js');const factory=()=>new Worker('/js/gen-worker.js',{type:'module'});
  const client=new WorkerClient(factory(),{workerFactory:factory});
  const generated=await client.request({type:'generate',stars:1,seed:'browser-production:雪',budgetMs:2000});
  const busy=client.request({type:'generate',stars:5,seed:'synthetic-se-v1:rot180:5:0',budgetMs:8000});
  let heartbeat=false;setTimeout(()=>{heartbeat=true;client.stop();},1);const stopped=await busy;
  const recreated=await client.request({type:'generate',stars:1,seed:'after-stop',budgetMs:2000});
  client.worker.terminate();
  const hard=new WorkerClient(factory(),{workerFactory:factory,timeoutMs:1,generationGraceMs:0});
  const timed=await hard.request({type:'generate',stars:5,seed:'busy',budgetMs:8000});hard.worker.terminate();
  return {generated,stopped,recreated,timed,heartbeat};
 });
 expect(result.generated.type).toBe('generated');expect(result.generated.scheduling.actual).toBe('message-chunks');expect(result.generated.scheduling.chunkMs).toBe(8);
 expect(result.heartbeat).toBe(true);expect(result.stopped.reason).toBe('stopped');expect(result.recreated.type).toBe('generated');expect(result.timed.reason).toBe('timeout');
});

test.describe('capability fallback in isolation',()=>{
 test.use({serviceWorkers:'block'});
 test('production worker reports compatibility fallback without changing generated puzzle',async({page})=>{
 await page.route('**/js/gen-worker.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:await r.text()+'\nself.MessageChannel=undefined;'});});
 await page.goto('/');
 const r=await page.evaluate(()=>new Promise(resolve=>{const w=new Worker('/js/gen-worker.js',{type:'module'});w.onmessage=e=>{w.terminate();resolve(e.data);};w.postMessage({type:'generate',requestId:'fallback',stars:1,seed:'fallback',budgetMs:2000});}));
 expect(r.type).toBe('generated');expect(r.scheduling.requested).toBe('message-chunks');expect(r.scheduling.actual).toBe('timer-checkpoints');expect(r.scheduling.fallbackReason).toContain('unavailable');
});
});

for(const event of ['hidden','pagehide'])for(const buffered of [false,true])test(`${event} (buffer ${buffered}) stops foreground code generation and rejects stale replies`,async({page})=>{
 await page.addInitScript(()=>{window.workers=[];window.requests=[];globalThis.Worker=class extends EventTarget{constructor(){super();window.workers.push(this);}postMessage(m){if(m.type==='generate'){this.request=m;window.requests.push(m);window.busy=this;}}terminate(){this.terminated=true;}};});
 await page.goto('/');await expect(page.locator('#levels .level-row')).toHaveCount(5);
 if(buffered){await page.evaluate(async()=>{const s=await(await import('/js/store.js')).openStore();await s.saveSettings({...await s.loadSettings(),generateOffline:true});});await page.reload();await expect(page.locator('#levels .level-row')).toHaveCount(5);}
 const code=await page.evaluate(async()=>(await import('/js/code.js')).encodeGenCode({engine:4,stars:5,hex:'0123456789'}));
 await page.locator('#enter').click();await page.locator('#enter-dialog textarea').fill(code);await page.locator('#enter-go').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.busy))).toBe(true);
 await page.evaluate(event=>{window.foreground=window.busy;window.beforeHide=window.requests.length;if(event==='hidden'){Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));}else window.dispatchEvent(new Event('pagehide'));},event);
 expect(await page.evaluate(()=>window.foreground.terminated)).toBe(true);
 await expect(page.locator('#enter-go')).toBeEnabled();await expect(page.locator('#banner')).toBeHidden();
 await page.evaluate(async()=>{await new Promise(r=>setTimeout(r,50));window.foreground.onmessage?.({data:{type:'generated',requestId:window.foreground.request.requestId,puzzle:{id:'stale'}}});});
 expect(await page.evaluate(()=>window.requests.length)).toBe(await page.evaluate(()=>window.beforeHide));
 await expect(page.locator('#play')).toBeHidden();
});

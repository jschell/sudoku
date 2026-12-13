import {test} from 'node:test';import assert from 'node:assert/strict';
import {openStore,Store} from '../js/store.js';import {createGameState,Game} from '../js/game.js';import {PlayClock,normaliseActiveTime,activeTimeLabel} from '../js/session-state.js';
const givens='53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',solution='534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const fresh=(id='same')=>createGameState({id,shape:'9x9',givens,solution,stars:1,difficulty:1},100);
test('migration is atomic, idempotent and retains an exact legacy recovery copy',async()=>{
 const base=await openStore({indexedDB:null}),legacy=fresh();delete legacy.sessionId;delete legacy.activeTime;legacy.cells[2].notes=8;legacy.redo=[{changes:[],at:42}];
 await base.backend.run(['current','meta','stats'],'readwrite',async s=>{await s.current.put('current',legacy);await s.meta.delete('sessionSchema');await s.meta.put('daily-pin',{id:'pinned'});await s.stats.put('se5:1',{difficulty:1,played:9,completed:7});});
 let fail=true;const backend={kind:'test',run:(names,mode,fn)=>base.backend.run(names,mode,async s=>{if(fail&&mode==='readwrite'&&s.meta){const put=s.meta.put;s.meta.put=async(k,v)=>{if(k==='sessionSchema')throw Error('injected');return put(k,v);};}return fn(s);})};
 const store=new Store(backend,new EventTarget());assert.equal(await store.migrateSessions(),undefined);assert.equal((await store.loadCurrent()).sessionId,undefined);assert.equal((await store.sessionList()).length,0);assert.equal(await base.backend.run(['current'],'readonly',s=>s.current.get('legacy-current-v1')),undefined);
 fail=false;assert.equal(await store.migrateSessions(),true);assert.equal(await store.migrateSessions(),true);const list=await store.sessionList();assert.equal(list.length,1);assert.deepEqual(list[0].cells,legacy.cells);assert.deepEqual(list[0].redo,legacy.redo);assert.equal(list[0].activeTime.prior,'unknown');assert.deepEqual(await base.backend.run(['current'],'readonly',s=>s.current.get('legacy-current-v1')),legacy);assert.deepEqual(await store.getMeta('daily-pin'),{id:'pinned'});assert.equal((await store.loadSEStats())[1].completed,7);assert.equal((await store.historyList()).length,0);
});
test('five slots are reserved transactionally and only explicit removal frees one',async()=>{
 const s=await openStore({indexedDB:null});const states=Array.from({length:6},(_,i)=>fresh('p'+i));const results=await Promise.all(states.map(st=>s.createSession(st)));assert.equal(results.filter(r=>r.ok).length,5);assert.equal(results.at(-1).reason,'capacity');assert.equal((await s.sessionList()).length,5);const active=(await s.loadCurrent()).sessionId;
 await s.finishGame(states[0],'abandoned');assert.equal((await s.loadCurrent()).sessionId,active);assert.equal((await s.historyList())[0].status,'abandoned');assert.ok((await s.createSession(states[5])).ok);assert.equal((await s.sessionList()).length,5);
});
test('identical puzzles retain independent states, histories and finish identities',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh(),b=fresh();assert.notEqual(a.sessionId,b.sessionId);await s.createSession(a);const g=new Game(a);g.setNotesMode(true);g.input(2,4);g.undo();s.scheduleSave(g.state);await s.flush();await s.createSession(b);
 const loaded=await s.activateSession(a.sessionId);assert.deepEqual(loaded.cells,a.cells);assert.deepEqual(loaded.redo,a.redo);assert.equal(loaded.sessionId,a.sessionId);await s.finishGame(a,'solved');assert.equal((await s.finishGame(a,'solved')).reason,'already');await s.finishGame(b,'solved');assert.equal((await s.historyList()).length,2);assert.equal((await s.loadSEStats())[1].completed,2);assert.equal((await s.sessionList()).length,0);
});
test('a delayed save of an inactive session does not reactivate it or overwrite the active mirror',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh('a'),b=fresh('b');await s.createSession(a);await s.createSession(b);a.cells[2].notes=8;s.scheduleSave(a);await s.flush();assert.equal((await s.loadCurrent()).sessionId,b.sessionId);assert.equal((await s.loadSession(a.sessionId)).cells[2].notes,8);assert.equal((await s.loadSession(b.sessionId)).cells[2].notes,0);
});
test('cancelled and lost-owner session transactions roll back every pointer and record',async()=>{
 const base=await openStore({indexedDB:null}),a=fresh('a');await base.createSession(a);let valid=true;
 const backend={kind:'test',run:(names,mode,fn)=>base.backend.run(names,mode,async s=>{if(mode==='readwrite'&&s.current){const put=s.current.put;s.current.put=async(k,v)=>{await put(k,v);if(k.startsWith('session:'))valid=false;};}return fn(s);})};
 const guarded=new Store(backend,new EventTarget()),b=fresh('b');assert.equal((await guarded.createSession(b,{isCurrent:()=>valid})).ok,false);assert.equal((await base.sessionList()).length,1);assert.equal((await base.loadCurrent()).sessionId,a.sessionId);guarded.canWrite=()=>false;assert.equal(await guarded.activateSession(a.sessionId),undefined);assert.equal((await guarded.finishGame(a,'abandoned')).reason,'ownership');assert.equal((await base.historyList()).length,0);
});
test('fallback writer revision detects changes to inactive sessions',async()=>{
 const a=await openStore({indexedDB:null}),first=fresh('a'),second=fresh('b');await a.createSession(first);await a.createSession(second);
 const bus=new EventTarget();let stale=0;bus.addEventListener('store:stale',()=>stale++);const b=new Store(a.backend,bus);b.guard=true;b.lastRevision=await b.getMeta('sessionRevision');b.lastSeen=Date.now();
 first.cells[2].notes=8;a.scheduleSave(first);await a.flush();assert.equal(await b.activateSession(first.sessionId),undefined);assert.equal(stale,1);assert.equal((await a.loadCurrent()).sessionId,second.sessionId);
});
test('monotonic active time excludes pauses, repeated pause calls and wall-clock changes',()=>{
 const state=fresh();let now=100,wall=1000;const c=new PlayClock(state,{now:()=>now,wall:()=>wall});c.resume();c.resume();now+=1200;assert.equal(c.elapsed(),1200);c.checkpoint();assert.equal(state.activeTime.elapsedMs,1200);now+=300;c.pause();assert.equal(state.activeTime.elapsedMs,1500);now+=900000;wall+=99999999;c.pause();assert.equal(c.elapsed(),1500);c.resume();now+=500;c.pause();assert.equal(c.elapsed(),2000);assert.equal(state.activeTime.runningSince,null);
});
test('restoring an interrupted interval never invents elapsed wall time',()=>{
 const state=fresh();state.activeTime={version:1,prior:'known',elapsedMs:4200,runningSince:1};let now=10000000;const c=new PlayClock(state,{now:()=>now,wall:()=>20000000});assert.equal(c.elapsed(),4200);assert.equal(state.activeTime.runningSince,null);c.resume();now+=100;c.pause();assert.equal(c.elapsed(),4300);const again=new PlayClock(JSON.parse(JSON.stringify(state)),{now:()=>now});assert.equal(again.elapsed(),4300);
});
test('older games retain unknown earlier time and paused/completed games do not run',()=>{
 const state=fresh();delete state.activeTime;let now=0;const c=new PlayClock(state,{now:()=>now});assert.equal(activeTimeLabel(state.activeTime),'Active time unknown');c.resume();now=1000;c.pause();assert.match(activeTimeLabel(state.activeTime),/earlier time unknown/);state.paused=true;c.resume();assert.equal(c.running,false);state.paused=false;state.status='solved';c.resume();assert.equal(c.running,false);assert.equal(normaliseActiveTime(null).elapsedMs,0);
});
test('only an already-owned pagehide snapshot may complete after lock release',async()=>{
 let owner=true;const s=await openStore({indexedDB:null,canWrite:()=>owner}),state=fresh();await s.createSession(state);state.cells[2].notes=8;s.scheduleSave(state);const finishing=s.flush({handoff:true});owner=false;await finishing;assert.equal((await s.loadCurrent()).cells[2].notes,8);state.cells[2].notes=1;s.scheduleSave(state);await s.flush({handoff:true});assert.equal((await s.loadCurrent()).cells[2].notes,8);
});
test('an older client mirror is reconciled even after a backwards wall-clock change',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh('a'),b=fresh('b');await s.createSession(a);await s.createSession(b);const older={...a,cells:structuredClone(a.cells),savedAt:1};older.cells[2].notes=8;
 await s.backend.run(['current'],'readwrite',t=>t.current.put('current',older));await s.migrateSessions();assert.equal((await s.loadSession(a.sessionId)).cells[2].notes,8);assert.equal(await s.getMeta('activeSession'),a.sessionId);assert.equal((await s.loadSession(b.sessionId)).cells[2].notes,0);assert.equal((await s.sessionList()).length,2);
 const restored=await s.loadCurrent();restored.cells[3].notes=2;s.scheduleSave(restored);await s.flush();assert.equal((await s.loadCurrent()).cells[3].notes,2);assert.equal((await s.loadSession(a.sessionId)).cells[3].notes,2);
});
test('an ended session cannot be resurrected by a delayed owned snapshot',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh();await s.createSession(a);await s.finishGame(a,'abandoned');s.scheduleSave(a);await s.flush();assert.equal((await s.sessionList()).length,0);assert.equal(await s.loadCurrent(),undefined);assert.equal((await s.historyList()).length,1);
});

import {test} from 'node:test';import assert from 'node:assert/strict';
import {openStore,Store} from '../js/store.js';import {Game,createGameState} from '../js/game.js';import {Navigation} from '../js/navigation.js';
const givens='53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',solution='534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const fresh=id=>createGameState({id,shape:'9x9',givens,solution,stars:1,difficulty:1});
function failWrites(s,predicate){const run=s.backend.run.bind(s.backend);let failing=true;s.backend.run=(names,mode,fn)=>failing&&mode==='readwrite'&&predicate(names)?Promise.reject(new Error('injected')):run(names,mode,fn);return()=>{failing=false;};}
test('failed flush retains the exact dirty game and blocks replacing its only copy',async()=>{
 const s=await openStore({indexedDB:null}),a=new Game(fresh('a'));await s.createSession(a.state);a.editAnnotations([2],'corner',4);a.input(3,6);a.undo();s.scheduleSave(a.state);const expected=structuredClone(a.state),recover=failWrites(s,n=>n.includes('history'));
 assert.equal((await s.flush()).ok,false);assert.equal(s.hasUnsaved,true);assert.equal(s.pending,a.state);assert.equal((await s.createSession(fresh('b'))).reason,'unsaved');assert.equal((await s.loadCurrent()).sessionId,a.state.sessionId);
 recover();assert.equal((await s.flush()).ok,true);const saved=await s.loadSession(a.state.sessionId);for(const key of ['cells','annotations','history','redo','assistance'])assert.deepEqual(saved[key],expected[key]);assert.equal(s.hasUnsaved,false);assert.equal((await s.createSession(fresh('b'))).ok,true);
});
test('a newer move during a delayed save is retained until its own snapshot commits',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh('a');await s.createSession(a);a.cells[2].notes=8;s.scheduleSave(a);const run=s.backend.run.bind(s.backend);let release;const gate=new Promise(r=>release=r);let wait=true;
 s.backend.run=(names,mode,fn)=>run(names,mode,async stores=>{if(wait&&mode==='readwrite'&&names.includes('history')){wait=false;await gate;}return fn(stores);});
 const pending=s.flush();a.cells[3].notes=4;s.scheduleSave(a);release();assert.equal((await pending).reason,'dirty');assert.equal(s.hasUnsaved,true);await s.flush();assert.equal((await s.loadSession(a.sessionId)).cells[3].notes,4);assert.equal(s.hasUnsaved,false);
});
test('completion journal survives a failed final transaction and retries exactly once after reopening',async()=>{
 const s=await openStore({indexedDB:null}),a=new Game(fresh('finish'));await s.createSession(a.state);a.state.cells.forEach((c,i)=>c.value=Number(solution[i]));a.state.status='solved';a.state.activeTime.elapsedMs=4234;const recover=failWrites(s,n=>n.includes('stats')&&n.includes('history'));
 assert.equal((await s.finishGame(a.state,'solved')).ok,false);const journal=await s.loadCurrent();assert.equal(journal.status,'solved');assert.equal(journal.completionPending.version,1);assert.deepEqual(journal.cells,a.state.cells);assert.equal((await s.historyList()).length,0);
 const reopened=new Store(s.backend,new EventTarget());reopened.pendingEnds.set(journal.sessionId,journal);assert.equal((await reopened.flush()).ok,false);recover();assert.equal((await reopened.flush()).ok,true);assert.equal((await reopened.finishGame(journal,'solved')).reason,'already');assert.equal((await reopened.historyList()).length,1);assert.equal((await reopened.loadSEStats())[1].completed,1);assert.equal((await reopened.historyList())[0].activeTime.elapsedMs,4234);assert.equal(await reopened.loadCurrent(),undefined);
});
test('failed journal writes retain final state in memory and block navigation until retry',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh('finish');await s.createSession(a);const recover=failWrites(s,n=>n.includes('current'));
 assert.equal((await s.finishGame(a,'solved')).ok,false);assert.equal(s.pendingEnds.get(a.sessionId),a);assert.equal((await s.createSession(fresh('b'))).reason,'unsaved');recover();assert.equal((await s.flush()).ok,true);assert.equal((await s.historyList()).length,1);
});
test('legacy finish identity remains idempotent after assigning a session id',async()=>{
 const s=await openStore({indexedDB:null}),a=fresh('old');delete a.sessionId;await s.finishGame(a,'solved');assert.equal((await s.finishGame(a,'solved')).reason,'already');assert.equal((await s.historyList()).length,1);assert.equal((await s.loadSEStats())[1].completed,1);
});
test('navigation tokens reject earlier destinations and ownership loss',()=>{
 let owner=true;const nav=new Navigation(()=>owner),home=nav.begin(),settings=nav.begin();assert.equal(nav.valid(home),false);assert.equal(nav.valid(settings),true);owner=false;assert.equal(nav.valid(settings),false);
});
test('window handoff keeps ownership when the final save refuses or fails',async()=>{
 const {TabLock}=await import('../js/lock.js'),descriptor=Object.getOwnPropertyDescriptor(globalThis,'BroadcastChannel');let listener;
 class Channel{addEventListener(type,fn){listener=fn;}postMessage(){}close(){}}
 Object.defineProperty(globalThis,'BroadcastChannel',{value:Channel,configurable:true});
 try{let released=false,lost=false;const lock=new TabLock({beforeRelease:()=>false,onLost:()=>lost=true});lock.release=()=>released=true;await listener({data:{type:'takeover'}});assert.equal(released,false);assert.equal(lost,false);lock.beforeRelease=()=>{throw Error('save failed');};await listener({data:{type:'takeover'}});assert.equal(released,false);lock.beforeRelease=()=>true;await listener({data:{type:'takeover'}});assert.equal(released,true);assert.equal(lost,true);}
 finally{if(descriptor)Object.defineProperty(globalThis,'BroadcastChannel',descriptor);else delete globalThis.BroadcastChannel;}
});

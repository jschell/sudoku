// Persistence (README "store.js"): IndexedDB database 'sudoku', with a memory backend used when
// IndexedDB is missing or fails to open (and by Node tests). Writes that fail keep the game
// playable in memory and fire store:warning; the next successful write fires store:recovered.
import { emit } from './events.js';
import {normaliseAssistance,completionKind} from './assistance.js';
import {SESSION_LIMIT,SESSION_DATA_VERSION,sessionKey,legacySessionId,normaliseActiveTime} from './session-state.js';
import {validPrintCount} from './print-batch.js';

export const DB_NAME = 'sudoku';
export const DB_VERSION = 1;
export const STORES = ['current', 'history', 'stats', 'buffer', 'settings', 'meta'];
export const SAVE_DEBOUNCE_MS = 250;

export const DEFAULT_SETTINGS = Object.freeze({
  advancedNotation: false, showTimer: false, checking: 'conflicts', inputMode: 'cell',
  printPreferences: null, challenge: 'any', theme: 'system', autoRemoveNotes: true, highlightSameDigit: true, highlightUnits: true, showClashes: true, generateOffline: false, bufferSize: 5,
});

/** Settings from storage, with defaults for anything missing or out of range. */
export function normaliseSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    if (['conflicts','request','immediate'].includes(raw.checking)) s.checking=raw.checking;
    if (['cell', 'digit'].includes(raw.inputMode)) s.inputMode = raw.inputMode;
    const p=raw.printPreferences;
    if(p&&Number.isInteger(p.level)&&p.level>=1&&p.level<=5&&['any','gentle','standard','challenging'].includes(p.preference)&&validPrintCount(p.count))s.printPreferences={level:p.level,preference:p.preference,count:p.count,layout:p.layout==='separate'?'separate':'booklet',rotateBacks:p.rotateBacks===true};
    if (['any','gentle','standard','challenging'].includes(raw.challenge)) s.challenge = raw.challenge;
    if (['system', 'light', 'dark'].includes(raw.theme)) s.theme = raw.theme;
    for (const k of ['advancedNotation', 'showTimer', 'autoRemoveNotes', 'highlightSameDigit', 'highlightUnits', 'showClashes', 'generateOffline']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
    if (Number.isInteger(raw.bufferSize) && raw.bufferSize >= 0 && raw.bufferSize <= 20) s.bufferSize = raw.bufferSize;
  }
  return s;
}

function memoryBackend() {
  const data=Object.fromEntries(STORES.map(n=>[n,new Map()]));let writes=Promise.resolve();
  return {kind:'memory',run(names,mode,fn){
    const execute=async()=>{
      const working=Object.fromEntries(names.map(n=>[n,structuredClone(data[n])]));
      const api=name=>({get:async k=>structuredClone(working[name].get(k)),getAll:async()=>[...working[name].values()].map(v=>structuredClone(v)),put:async(k,v)=>{working[name].set(k,structuredClone(v));},delete:async k=>{working[name].delete(k);}});
      const result=await fn(Object.fromEntries(names.map(n=>[n,api(n)])));
      if(mode==='readwrite')for(const n of names)data[n]=working[n];return result;
    };
    const operation=writes.then(execute);if(mode==='readwrite')writes=operation.catch(()=>{});return operation;
  }};
}
function cancelled(){const error=new Error('Session operation cancelled');error.name='SessionCancelled';throw error;}
function sessionState(state){return {...state,sessionId:state.sessionId??legacySessionId(state),activeTime:normaliseActiveTime(state.activeTime)};}
async function migrateSessionsIn(s,valid){
  const mirror=await s.current.get('current');if(!valid())cancelled();
  if(mirror?.status==='playing'){
    if(!await s.current.get('legacy-current-v1')&&!await s.meta.get('sessionSchema'))await s.current.put('legacy-current-v1',mirror);
    const state=sessionState(mirror),record=await s.current.get(sessionKey(state.sessionId)),active=await s.meta.get('activeSession');
    // A compatible older app can update the mirror without session metadata.
    // Compare contents, not wall-clock ordering, so clock changes cannot hide it.
    if(!record||active!==state.sessionId||JSON.stringify(mirror)!==JSON.stringify(record.state)){
      await s.current.put(sessionKey(state.sessionId),{kind:'session',state});await s.current.put('current',state);await s.meta.put('activeSession',state.sessionId);
    }
  }
  if(!valid())cancelled();
  if(await s.meta.get('sessionSchema')!==SESSION_DATA_VERSION)await s.meta.put('sessionSchema',SESSION_DATA_VERSION);
}

const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

function idbBackend(db) {
  return {
    kind: 'indexeddb',
    run: (names, mode, fn) => new Promise((resolve, reject) => {
      const tx = db.transaction(names, mode);
      const stores = Object.fromEntries(names.map((n) => {
        const os = tx.objectStore(n);
        return [n, {
          get: (k) => req(os.get(k)), getAll: () => req(os.getAll()),
          put: (k, v) => req(os.put(v, k)), delete: (k) => req(os.delete(k)),
        }];
      }));
      let result;
      Promise.resolve(fn(stores)).then((r) => { result = r; }, (e) => { try { tx.abort(); } catch { /* already done */ } reject(e); });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
    }),
  };
}

function openIdb(idb) {
  return new Promise((resolve, reject) => {
    const r = idb.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const n of STORES) if (!db.objectStoreNames.contains(n)) db.createObjectStore(n);
    };
    r.onsuccess = () => { r.result.onversionchange=()=>r.result.close(); resolve(r.result); };
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('database open blocked'));
  });
}

/** Open the store. options: { indexedDB, bus }. Never throws: falls back to memory. */
export async function openStore({ indexedDB = globalThis.indexedDB, bus = new EventTarget(), guardSavedAt = false, canWrite = () => true } = {}) {
  let backend;
  let warned = false;
  if (indexedDB) {
    try { backend = idbBackend(await openIdb(indexedDB)); }
    catch { backend = memoryBackend(); warned = true; emit(bus, 'store:warning', { reason: 'open-failed' }); }
  } else {
    backend = memoryBackend();
    warned = true;
    emit(bus, 'store:warning', { reason: 'unavailable' });
  }
  const store = new Store(backend, bus, warned);
  store.guard = guardSavedAt;
  store.canWrite = canWrite;
  store.lastRevision=await store.getMeta('sessionRevision')??0;
  await store.migrateSessions();
  const records=await store.backend.run(['current'],'readonly',s=>s.current.getAll()).catch(()=>[]);
  for(const r of records)if(r?.kind==='session'&&r.state?.completionPending?.version===1)store.pendingEnds.set(r.state.sessionId??legacySessionId(r.state),r.state);
  const mirror=await store.loadCurrent();store.lastSeen=Math.max(store.lastSeen,mirror?.savedAt??0);
  return store;
}

export class Store {
  constructor(backend, bus, warned = false) {
    this.backend = backend;
    this.bus = bus;
    this.warned = warned;
    this.pending = null;
    this.dirty = new Map();this.pendingEnds=new Map();this.saveSequence=0;
    this.timer = null;
    // Fallback when Web Locks are unavailable (README "Single-instance behaviour"): before
    // writing, check that no other window saved after this page last loaded or saved.
    this.guard = false;
    this.lastSeen = Date.now();
    this.lastRevision=0;
    this.canWrite = () => true;
  }

  get kind() { return this.backend.kind; }

  async #write(names, fn) {
    if (!this.canWrite()) return undefined;
    try {
      const r = await this.backend.run(names, 'readwrite', fn);
      if (this.warned && this.backend.kind !== 'memory') { this.warned = false; emit(this.bus, 'store:recovered', {}); }
      return r;
    } catch (err) {
      if(err?.name==='SessionCancelled')return undefined;
      if (!this.warned) {
        this.warned = true;
        emit(this.bus, 'store:warning', { reason: err?.name === 'QuotaExceededError' ? 'quota' : 'write-failed' });
      }
      return undefined;
    }
  }

  async #read(name, fn) {
    try { return await this.backend.run([name], 'readonly', (s) => fn(s[name])); }
    catch { return undefined; }
  }

  async #sessionWrite(names,fn,{handoff=false}={}){
    const outcome=await this.#write(names,async s=>{
      const revision=await s.meta.get('sessionRevision')??0;
      if(this.guard&&revision!==this.lastRevision){emit(this.bus,'store:stale',{});return null;}
      const result=await fn(s);if(!handoff&&!this.canWrite())cancelled();if(result===false||result?.ok===false||result?.ended)return {result,revision};
      const next=revision+1;await s.meta.put('sessionRevision',next);if(!handoff&&!this.canWrite())cancelled();return {result,revision:next};
    });if(outcome){this.lastRevision=outcome.revision;return outcome.result;}
    return undefined;
  }

  // Settings and meta
  async loadSettings() { return normaliseSettings(await this.#read('settings', (s) => s.get('settings'))); }
  saveSettings(settings) { return this.#write(['settings'], (s) => s.settings.put('settings', normaliseSettings(settings))); }
  getMeta(key) { return this.#read('meta', (s) => s.get(key)); }
  setMeta(key, value) { return this.#write(['meta'], (s) => s.meta.put(key, value)); }

  // Session collection, legacy mirror and active pointer commit together. DB v1
  // avoids upgrade blocking by an older app tab; this is a versioned data migration.
  migrateSessions(){return this.#write(['current','meta'],async s=>{await migrateSessionsIn(s,()=>this.canWrite());return true;});}
  loadCurrent(){return this.#read('current',s=>s.get('current'));}
  async sessionList(){const all=await this.#read('current',s=>s.getAll())??[];return all.filter(r=>r?.kind==='session'&&r.state?.status==='playing').map(r=>r.state).sort((a,b)=>(b.savedAt??b.startedAt)-(a.savedAt??a.startedAt));}
  async loadSession(id){return (await this.#read('current',s=>s.get(sessionKey(id))))?.state;}
  async createSession(state,{isCurrent=()=>true}={}){
    if(!(await this.flush()).ok)return {ok:false,reason:'unsaved'};
    state.sessionId??=legacySessionId(state);const valid=()=>this.canWrite()&&isCurrent();
    const result=await this.#sessionWrite(['current','meta'],async s=>{
      await migrateSessionsIn(s,valid);const records=(await s.current.getAll()).filter(r=>r?.kind==='session'&&r.state?.status==='playing');if(!valid())cancelled();
      if(!records.some(r=>r.state.sessionId===state.sessionId)&&records.length>=SESSION_LIMIT)return {ok:false,reason:'capacity'};
      state.savedAt=Date.now();const saved=structuredClone(state);
      await s.current.put(sessionKey(state.sessionId),{kind:'session',state:saved});await s.current.put('current',saved);await s.meta.put('activeSession',state.sessionId);if(!valid())cancelled();return {ok:true,state};
    });if(result?.ok)this.lastSeen=state.savedAt;return result??{ok:false,reason:valid()?'storage':'cancelled'};
  }
  async activateSession(id){
    if(!(await this.flush()).ok)return undefined;
    const state=await this.#sessionWrite(['current','meta'],async s=>{
      await migrateSessionsIn(s,()=>this.canWrite());const record=await s.current.get(sessionKey(id));if(!record||record.state.status!=='playing')return null;
      if(!this.canWrite())cancelled();const saved=sessionState(record.state);saved.savedAt=Date.now();
      await s.current.put(sessionKey(id),{kind:'session',state:saved});await s.current.put('current',saved);await s.meta.put('activeSession',id);if(!this.canWrite())cancelled();return saved;
    });if(state)this.lastSeen=state.savedAt;return state;
  }
  get hasUnsaved(){return this.dirty.size>0||this.pendingEnds.size>0;}
  notifySave(status){emit(this.bus,'store:save',{status,pending:this.hasUnsaved,visitOnly:this.kind==='memory'});}
  scheduleSave(state){
    if(!this.canWrite()||state.status!=='playing'||state.completionPending)return;
    state.sessionId??=legacySessionId(state);this.pending=state;
    this.dirty.set(state.sessionId,{state,version:++this.saveSequence});
    clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),SAVE_DEBOUNCE_MS);this.notifySave('saving');
  }
  async flush({handoff=false}={}){
    clearTimeout(this.timer);
    if(!this.canWrite())return {ok:false,reason:'ownership'};
    if(this.pendingEnds.size){
      for(const state of [...this.pendingEnds.values()]){const result=await this.persistEnd(state,{handoff});if(!result.ok){this.notifySave('error');return result;}}
    }
    // Start an owned pagehide snapshot before releasing the lock. Its transaction
    // may finish afterwards; operations initiated by an inactive page cannot.
    for(const [id,entry]of [...this.dirty]){
      const state=entry.state;if(state.status!=='playing'){this.dirty.delete(id);continue;}
      const ownedHandoff=handoff&&this.canWrite(),valid=()=>ownedHandoff||this.canWrite();
      const savedAt=Date.now(),snapshot=structuredClone(state);snapshot.savedAt=savedAt;
      const result=await this.#sessionWrite(['current','meta','history'],async s=>{
        if(await s.history.get('session:'+id)||(id===legacySessionId(snapshot)&&await s.history.get(`${snapshot.startedAt}-${snapshot.puzzle.id}`)))return {ended:true};
        const mirror=await s.current.get('current');
        if(this.guard&&mirror?.savedAt>this.lastSeen){emit(this.bus,'store:stale',{});return false;}
        await migrateSessionsIn(s,valid);const active=await s.meta.get('activeSession');if(!valid())cancelled();
        await s.current.put(sessionKey(id),{kind:'session',state:snapshot});
        if(!active||active===id){await s.current.put('current',snapshot);await s.meta.put('activeSession',id);}
        if(!valid())cancelled();return {saved:true};
      },{handoff:ownedHandoff});
      if(!result){this.notifySave('error');return {ok:false,reason:valid()?'storage':'ownership'};}
      if(!result.ended){this.lastSeen=savedAt;state.savedAt=savedAt;}
      if(this.dirty.get(id)?.version===entry.version){this.dirty.delete(id);if(this.pending===state)this.pending=null;}
    }
    this.notifySave(this.hasUnsaved?'saving':'saved');
    return {ok:!this.hasUnsaved,reason:this.hasUnsaved?'dirty':this.kind==='memory'?'memory':'saved',durable:this.kind!=='memory'};
  }

  /** Discard work owned by a window that has handed control to another window. */
  cancelPending() {
    clearTimeout(this.timer);
    this.pending = null;this.dirty.clear();this.pendingEnds.clear();
  }

  /** Count a game as played (its first move). Unrated games are not counted. */
  recordPlayed(stars, difficulty = null) {
    if (!stars) return Promise.resolve();
    return this.#write(['stats'], async (s) => {
      if (difficulty) {
        const key = `se5:${difficulty}`, row = (await s.stats.get(key)) ?? { difficulty, played: 0, completed: 0 };
        row.played++; await s.stats.put(key, row); return;
      }
      const st = (await s.stats.get(stars)) ?? { stars, played: 0, completed: 0 };
      st.played++;
      await s.stats.put(stars, st);
    });
  }

  /** End a game ('solved' or 'abandoned'): history, stats and current in one transaction. */
  async finishGame(state,status){
    if(!this.canWrite())return {ok:false,reason:'ownership'};
    if(!['solved','abandoned'].includes(status))return {ok:false,reason:'invalid'};
    const previousId=state.sessionId,id=previousId??legacySessionId(state);
    const historyKey=state.completionPending?.historyKey??(id===legacySessionId(state)?`${state.startedAt}-${state.puzzle.id}`:'session:'+id);
    state.sessionId=id;state.endedAt??=Date.now();state.status=status;
    state.completionPending={version:1,status,historyKey};
    this.dirty.delete(id);if(this.pending?.sessionId===id)this.pending=null;
    this.pendingEnds.set(id,state);this.notifySave('saving');
    const result=await this.persistEnd(state);this.notifySave(result.ok?'saved':'error');return result;
  }
  async persistEnd(state,{handoff=false}={}){
    if(!this.canWrite())return {ok:false,reason:'ownership'};
    const id=state.sessionId??legacySessionId(state),pending=state.completionPending;
    if(pending?.version!==1)return {ok:false,reason:'invalid'};
    const {status,historyKey}=pending,{puzzle}=state,ownedHandoff=handoff&&this.canWrite();
    // Write-ahead journal: if the final history/stats transaction fails, reload
    // still has the completed cells, annotations, undo history and elapsed time.
    const journal=await this.#sessionWrite(['current','meta'],async s=>{
      const saved=structuredClone(state);saved.savedAt=Date.now();
      await s.current.put(sessionKey(id),{kind:'session',state:saved});
      const mirror=await s.current.get('current');if(mirror&&(mirror.sessionId??legacySessionId(mirror))===id)await s.current.put('current',saved);
      return true;
    },{handoff:ownedHandoff});if(!journal)return {ok:false,reason:this.canWrite()?'storage':'ownership'};
    const result=await this.#sessionWrite(['history','stats','current','meta'],async s=>{
      const already=Boolean(await s.history.get(historyKey));
      if(!already){
        await s.history.put(historyKey,{sessionId:id,puzzleId:puzzle.id,stars:puzzle.stars,source:puzzle.source,status,startedAt:state.startedAt,endedAt:state.endedAt,solutionSeen:Boolean(state.solutionSeen),difficulty:puzzle.difficulty??null,assistance:normaliseAssistance(state.assistance),completionKind:completionKind(state),activeTime:normaliseActiveTime(state.activeTime)});
        if(status==='solved'&&puzzle.stars&&completionKind(state)!=='solution'){
          const key=puzzle.difficulty?`se5:${puzzle.difficulty}`:puzzle.stars;
          const st=await s.stats.get(key)??{...(puzzle.difficulty?{difficulty:puzzle.difficulty}:{stars:puzzle.stars}),played:0,completed:0};st.completed++;
          const kind=completionKind(state);if(kind==='guided'||kind==='unassisted')st[kind]=(st[kind]??0)+1;await s.stats.put(key,st);
        }
      }
      await s.current.delete(sessionKey(id));const mirror=await s.current.get('current');
      if(mirror&&(mirror.sessionId??legacySessionId(mirror))===id){await s.current.delete('current');await s.meta.put('activeSession',null);}
      return {ok:true,reason:already?'already':'saved',durable:this.kind!=='memory'};
    });
    if(result?.ok){this.pendingEnds.delete(id);delete state.completionPending;emit(this.bus,'store:finished',{id,status});return result;}
    return {ok:false,reason:this.canWrite()?'storage':'ownership'};
  }

  async historyList() { return (await this.#read('history', (s) => s.getAll())) ?? []; }

  async loadStats() {
    const all = (await this.#read('stats', (s) => s.getAll())) ?? [];
    return Object.fromEntries([1, 2, 3, 4, 5].map((k) => [k, all.find((x) => x.stars === k) ?? { stars: k, played: 0, completed: 0 }]));
  }

  async loadSEStats() {
    const all = (await this.#read('stats', (s) => s.getAll())) ?? [];
    return Object.fromEntries([1, 2, 3, 4, 5].map((difficulty) => [difficulty, all.find((r) => r.difficulty === difficulty) ?? { difficulty, played: 0, completed: 0 }]));
  }

  // Generated-puzzle buffer
  async bufferList() { return (await this.#read('buffer', (s) => s.getAll())) ?? []; }
  bufferPut(puzzle) { return this.#write(['buffer'], (s) => s.buffer.put(puzzle.id, puzzle)); }
  bufferDelete(id) { return this.#write(['buffer'], (s) => s.buffer.delete(id)); }
}

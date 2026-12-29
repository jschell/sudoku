import { SE_LEVELS, difficultyOf, difficultyLabel, withPackRating } from './difficulty.js';
// Boot, screens and wiring (README "Startup sequence", "Resume", "Shutdown", "Updates",
// "Single-instance behaviour").
import { bus, emit } from './events.js';
import { openStore } from './store.js';
import { Game, createGameState, shapeById } from './game.js';
import { annotationAt, annotationLabel, digitsOf, normaliseNotation } from './notation.js';
import { Board } from './board.js';
import { InputController } from './input.js';
import { EXAMPLES, exerciseLabel } from './practice.js';
import { buildLearningPrint, selectLearningExamples } from './learning-print.js';
import { PracticeUI } from './practice-ui.js';
import { AssistUI } from './assist-ui.js';
import { normaliseAssistance, assistanceLabel } from './assistance.js';
import {SESSION_LIMIT,PlayClock,activeTimeLabel,normaliseActiveTime} from './session-state.js';
import { PuzzleSource, BufferFiller, loadPack, loadDifficultyPack, GEN_LEVELS, SHAPE_ID, solutionOf } from './puzzles.js';
import { openLibrary } from './library.js';
import { selectable } from './library-format.js';
import { WorkerClient } from './worker-client.js';
import { gradeImport } from './gen-protocol.js';
import { checkPuzzleString, invalidMessage, buildLink, linkFromHash, codeFromHash, unwrapLink, gameHash, entriesFromHash } from './link.js';
import { decodeCode, formatCode, looksLikeCode, codeFor } from './code.js';
import { applyTransform, transformId, identityTransform } from './engine/transforms.js';
import { seDailyPuzzle as dailyPuzzle, seDailyKey, localDate } from './daily.js';
import {selectPrintBatch,foldedOrder} from './print-batch.js';
import { buildFoldedSheet, buildPrintSheet, grid as gridTable } from './print.js';
import { sessionIdentity, lastPlayedLabel, sessionPreview } from './session-card.js';
import { Navigation } from './navigation.js';
import { TabLock } from './lock.js';
import { UrlSync } from './url-sync.js';
import { puzzleId } from './engine/generator.js';
import { makeGeometry } from './engine/shapes.js';
import { ENGINE_VERSION } from './engine-v4/version.js';
import { generateVersion, SUPPORTED_ENGINES } from './generate-version.js';

export const APP_VERSION = '0.22.0';
const STAR_NAMES = { 1: 'Easy', 2: 'Medium', 3: 'Hard', 4: 'Expert', 5: 'Master' };
const starText = (n, total = 5) => (n ? '★'.repeat(n) + '☆'.repeat(total - n) : 'Unrated');
const levelText = (p) => difficultyLabel(p);

const $ = (id) => document.getElementById(id);
const screens = ['locked', 'home', 'play', 'stats', 'settings', 'learn'];
const navigation=new Navigation(()=>canWrite()&&!handoffInProgress);
function show(name,token) {
  if(token!==undefined&&!navigation.valid(token))return false;
  if(token===undefined)navigation.begin();
  if(name!=='play'){assist?.cancel({refresh:false});pauseClock();if($('pause-dialog').open)$('pause-dialog').close('navigation');}
  for (const s of screens) $(s).hidden = s !== name;
  document.documentElement.dataset.screen = name;
  syncUrl();
  if(name==='play')resumeClock();
}

/**
 * The address names the game on screen (#p=…&e=…), so "Open in browser", sharing or a reload
 * gives the same puzzle and digits; other screens have no fragment. replaceState: no history entries.
 */
const urlSync = new UrlSync();
function syncUrl() {
  if (!started || $('locked').hidden === false) return;
  // A finished game has no fragment: reopening it would only restart the puzzle.
  const want = $('play').hidden || !game || game.state.status !== 'playing' ? '' : gameHash(game.state);
  urlSync.sync(want);
}

let startingNew = false, lastDifficulty = 1, lockFailure = false, sessionTransition=false, checkpointAt=0, handoffInProgress=false;
let transitionSettled=Promise.resolve(),settleTransition=()=>{};
function setTransition(active){sessionTransition=active;if(active)transitionSettled=new Promise(resolve=>{settleTransition=resolve;});else settleTransition();}
let store, settings, source, filler, client, library, game = null, board = null, input = null, assist = null, clock = null, pack = null, salt = null;
const packs = new Map();
const packForPuzzle = (p) => library?.packForVersion(Number(/^p(\d+)-/.exec(p.id ?? '')?.[1])) ?? packs.get(Number(/^p(\d+)-/.exec(p.id ?? '')?.[1])) ?? pack;
let lock, swReg = null, updateWaiting = false, started = false;
let ownershipReady = false, previewResume = null, storageUnavailable = false;
const canWrite = () => ownershipReady && (!lock?.supported || lock.held);
const canPlayEdit = () => canWrite()&&!sessionTransition&&!handoffInProgress&&!game?.state.paused&&!store?.pendingEnds.size;

function applyTheme() {
  if (settings.theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}

function randomSalt() {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(8, '0')).join('');
}

const versionsText = () => `app ${APP_VERSION} · engine ${ENGINE_VERSION} · pack ${pack ? `v${pack.header.packVersion}` : 'not loaded'}`;
const appBase = () => location.origin + location.pathname;

// ---- Sessions and active play ----
function pauseClock(){if(clock){if(clock.running)clock.state.lastPlayedAt=Date.now();clock.pause();if(canWrite()&&clock.state.status==='playing')store?.scheduleSave(clock.state);}updateTime();}
function resumeClock(){if(clock?.state===game?.state&&canWrite()&&!sessionTransition&&!handoffInProgress&&game?.playing&&!game.state.paused&&document.visibilityState==='visible'&&!$('play').hidden&&!$('session-limit').open){if(!clock.running){checkpointAt=performance.now();clock.state.lastPlayedAt=Date.now();}clock.resume();}updateTime();}
function updateTime(){
  if(!$('play-time'))return;$('play-time').hidden=!settings?.showTimer;
  if(game){const t={...game.state.activeTime,elapsedMs:clock?.state===game.state?clock.elapsed():game.state.activeTime?.elapsedMs??0};$('play-time').textContent=activeTimeLabel(t);}
}
async function pauseAndSave(){
  pauseClock();if(!store)return true;if(!canWrite())return false;
  let result=await store.flush();while(result.reason==='dirty'&&canWrite())result=await store.flush();if(!result.ok&&result.reason==='storage')paintSave('error');return result.ok;
}
function paintSave(status){
  if(!$('save-state'))return;if(started&&!canWrite()){$('save-notice').hidden=true;return;}
  const visitOnly=store?.kind==='memory',unsaved=status==='error';
  $('save-state').textContent=unsaved?'Not saved':visitOnly?'Visit only':status==='saving'?'Saving…':'Saved';
  $('save-notice').hidden=!unsaved;
  $('save-notice-text').textContent=store?.pendingEnds.size?'Completion is not saved yet. Keep this window open and retry.':'Recent progress is not saved yet. Keep this window open and retry.';
  if(game?.state.status==='solved')showDone(false);
}
async function retrySave(){
  if(!canWrite()||sessionTransition||handoffInProgress)return;
  $('save-retry').disabled=true;const result=await store.flush();$('save-retry').disabled=false;
  if(result.ok&&game?.state.completionPending){delete game.state.completionPending;showDone(false);}
  paintSave(result.ok?'saved':'error');render();if(result.ok&&!game)await renderHome();
}
function showSessionLimit(){if(!$('session-limit').open)$('session-limit').showModal();}
async function capacityAvailable(){if((await store.sessionList()).length<SESSION_LIMIT)return true;showSessionLimit();return false;}
async function beginSession(state,isCurrent=canWrite){
  if(!canWrite()||sessionTransition||handoffInProgress)return false;setTransition(true);render();
  try{
    if(!await pauseAndSave())return false;if(!isCurrent())return false;
    const result=await store.createSession(state,{isCurrent:()=>!handoffInProgress&&isCurrent()});
    if(!result.ok){if(result.reason==='capacity')showSessionLimit();else if(result.reason!=='cancelled')toast('This puzzle could not be saved. Your existing games are still available.');return false;}
    if(!canWrite()||handoffInProgress||!isCurrent())return false;openGame(state);return true;
  }finally{setTransition(false);resumeClock();assist?.scheduleImmediate();render();}
}
async function resumeSession(id,token=navigation.begin()){
  if(!canWrite()||sessionTransition||handoffInProgress)return;setTransition(true);render();
  try{const saved=await store.loadSession(id);if(saved)normaliseNotation(saved.annotations,saved.cells);if(!await pauseAndSave()||!navigation.valid(token))return;const state=await store.activateSession(id);if(state&&canWrite()&&!handoffInProgress){game=new Game(state,{bus,settings:()=>settings});openGame(state);}else toast('This saved puzzle could not be opened.');}
  catch(error){toast(error.message,10000);}
  finally{setTransition(false);resumeClock();assist?.scheduleImmediate();render();}
}
async function removeSession(id){
  if(!canWrite()||sessionTransition||handoffInProgress)return;const state=await store.loadSession(id);if(!state||!canWrite())return;
  const d=$('confirm-dialog');if(d.open)return;$('confirm-title').textContent='Remove saved puzzle?';$('confirm-text').textContent=`${levelText(state.puzzle)} progress will be recorded as abandoned. Other saved games stay available.`;$('confirm-ok').textContent='Remove';d.returnValue='';d.showModal();
  const choice=await new Promise(resolve=>d.addEventListener('close',()=>resolve(d.returnValue),{once:true}));if(choice!=='ok'||!canWrite())return;
  setTransition(true);let finished=false;
  try{if(!await pauseAndSave())return;const removed=await store.finishGame(state,'abandoned');if(!removed.ok){paintSave('error');return;}if(game?.state.sessionId===id){game=null;input=null;clock=null;}finished=true;}
  finally{setTransition(false);render();}
  if(finished)await renderHome();
}
function drawSessions(sessions){
  $('sessions-title').textContent=`Saved games (${sessions.length}/${SESSION_LIMIT})`;$('sessions').hidden=!sessions.length;
  $('session-list').replaceChildren(...sessions.map(state=>{
    const row=document.createElement('div');row.className='saved-game';row.dataset.sessionId=state.sessionId;
    const text=document.createElement('div'),name=document.createElement('strong'),details=document.createElement('p');const identity=sessionIdentity(state);name.textContent=levelText(state.puzzle)+(state.puzzle.source==='daily'?' · Daily':'')+' · '+identity;
    const total=state.cells.filter(c=>!c.given).length,filled=state.cells.filter(c=>!c.given&&c.value).length;
    details.className='fine';details.textContent=`${filled}/${total} cells filled · ${assistanceLabel(state)}`+(state.paused?' · Paused':'')+(settings.showTimer?' · '+activeTimeLabel(state.activeTime):'');const played=document.createElement('p');played.className='fine';played.textContent=lastPlayedLabel(state)+(state.puzzle.challenge?' · '+state.puzzle.challenge:'');text.append(name,details,played);
    const resume=document.createElement('button');resume.type='button';resume.className='tool';resume.textContent='Resume';resume.setAttribute('aria-label',`Resume ${levelText(state.puzzle)} saved puzzle ${identity}`);resume.addEventListener('click',()=>resumeSession(state.sessionId));
    const remove=document.createElement('button');remove.type='button';remove.className='tool';remove.textContent='Remove';remove.setAttribute('aria-label',`Remove ${levelText(state.puzzle)} saved puzzle ${identity}`);remove.addEventListener('click',()=>removeSession(state.sessionId));const overview=document.createElement('div');overview.className='session-overview';overview.append(sessionPreview(state),text);row.append(overview,resume,remove);return row;
  }));
}
function showPaused(){if(!$('pause-dialog').open)$('pause-dialog').showModal();}
async function pauseGame(){if(!canWrite()||handoffInProgress||!game?.playing)return;if($('game-menu').open)$('game-menu').close();assist.cancel({refresh:false});pauseClock();game.state.paused=true;store.scheduleSave(game.state);await store.flush();if(canWrite()){render();showPaused();}}
function resumePaused(){if(!canWrite()||handoffInProgress||!game?.playing)return;game.state.paused=false;$('pause-dialog').close('resume');store.scheduleSave(game.state);resumeClock();render(true);}

// ---- Home ----
async function renderHome() {
  if(!canWrite()||handoffInProgress||sessionTransition)return;
  const token=navigation.begin();
  if(!await pauseAndSave()){if(!document.documentElement.dataset.screen&&navigation.valid(token))show('home',token);return;}if(!navigation.valid(token))return;
  if (previewResume) { game = previewResume; previewResume = null; }
  $('challenge').value = settings.challenge;
  const sessions=await store.sessionList();if(!navigation.valid(token))return;drawSessions(sessions);
  $('challenge-status').textContent=sessions.length>=SESSION_LIMIT?'Five saved games. Resume or remove one to make room for another.':`${sessions.length}/${SESSION_LIMIT} saved games. New puzzles keep your other progress.`;
  const last = (await store.getMeta('lastSE5Difficulty')) ?? 1;lastDifficulty=last;
  $('last-choice').textContent=`Last played: ${STAR_NAMES[last]} · ${settings.challenge[0].toUpperCase()+settings.challenge.slice(1)}`;
  const buffered = await store.bufferList();
  const history = await store.historyList();
  const today = localDate();
  const levels = $('levels');
  const rows=[];
  for (const { id: s, name, range } of SE_LEVELS) {
    const row = document.createElement('div');
    row.className = 'level-row';
    const b = document.createElement('button');
    b.type = 'button';
    const ok = source.availableDifficulty(s, buffered, settings.challenge);
    b.innerHTML = `<span>${name}<small class="level-range">SE ${range}</small></span><span class="stars" aria-label="${s} stars">${starText(s)}</span>`;
    if (s === last) b.setAttribute('aria-current', 'true');
    if (!ok && !(navigator.onLine && library)) { b.disabled = true; b.querySelector('span').textContent += ' — not available offline yet'; }
    b.addEventListener('click', () => startNew(s));
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'daily';
    d.textContent = 'Daily';
    d.setAttribute('aria-label', `Daily ${name} puzzle for ${today}`);
    const pinned = await store.getMeta(seDailyKey(today, s));
    if (pinned && history.some((h) => h.puzzleId === pinned.id && h.status === 'solved' && !h.solutionSeen)) d.classList.add('done');
    d.disabled = !pack?.puzzles.some((p) => difficultyOf(p) === s);
    d.addEventListener('click', () => openDaily(s));
    row.append(b, d);
    rows.push(row);
  }
  if(!navigation.valid(token))return;levels.replaceChildren(...rows);
  $('continue').hidden = !(game && game.state.status === 'playing');
  $('update').hidden = !updateWaiting;
  if (navigation.valid(token)) show('home',token);
}


async function startNew(stars) {
  if (!canWrite() || startingNew || handoffInProgress) return;
  startingNew = true;
  const preference = settings.challenge,token=navigation.begin();
  try {
    if(!await capacityAvailable()||!navigation.valid(token))return;
    let puzzle = await source.nextDifficulty(stars, preference);
    if (!puzzle && library && navigator.onLine) {
      $('challenge-status').textContent = 'Downloading puzzles for your preference…';
      library.stop();
      await library.start({force:true,level:stars});
      if (!navigation.valid(token) || settings.challenge !== preference) return;
      puzzle = await source.nextDifficulty(stars, preference);
    }
    if (!puzzle) {
      $('challenge-status').textContent = 'No puzzles available for this preference. Connect and download more, or choose Any.';
      return;
    }
    library?.start();
    if (!navigation.valid(token) || settings.challenge !== preference) return;
    await store.setMeta('lastSE5Difficulty', stars);
    await startPuzzle(puzzle,null,()=>navigation.valid(token));
  } finally { startingNew = false; }
}

/** entries: optional digits from a link's e= part; givens are never overwritten. */
async function startPuzzle(puzzle, entries = null, isCurrent=canWrite) {
  if (!canWrite()) return;
  puzzle = { ...puzzle, difficulty: difficultyOf(puzzle) };
  const state = createGameState(puzzle);
  if (entries && entries.length === state.cells.length) {
    state.cells.forEach((c, i) => { if (!c.given && entries[i] >= '1' && entries[i] <= '9') c.value = Number(entries[i]); });
    if(state.cells.some(c=>!c.given&&c.value)){state.assistance=normaliseAssistance(null);state.activeTime=normaliseActiveTime(null);}
  }
  if(!await beginSession(state,isCurrent))return false;
  if(settings?.generateOffline && canWrite() && document.visibilityState==='visible') filler?.start();
  return true;
}

async function openDaily(stars) {
  if (!canWrite()||handoffInProgress||sessionTransition) return;const token=navigation.begin();
  const puzzle = await dailyPuzzle(localDate(), stars, { pack, store });
  if (!puzzle || !navigation.valid(token)) return;
  if (game && game.state.puzzle.id === puzzle.id && game.state.status === 'playing') { openGame(game.state); return; }
  const saved=(await store.sessionList()).find(s=>s.puzzle.source==='daily'&&s.puzzle.id===puzzle.id);
  if(saved){await resumeSession(saved.sessionId,token);return;}
  const solved = (await store.historyList()).find((h) => h.puzzleId === puzzle.id && h.status === 'solved');
  if (!navigation.valid(token)) return;
  if (solved) {
    // A completed daily is a preview; keep the unfinished game resumable.
    if (game?.playing) { if(!await pauseAndSave()||!navigation.valid(token))return; previewResume = game; }
    const state = createGameState(puzzle, solved.startedAt);
    state.solutionSeen = Boolean(solved.solutionSeen);
    state.assistance=normaliseAssistance(solved.assistance);
    state.activeTime=normaliseActiveTime(solved.activeTime);
    state.cells.forEach((c, i) => { c.value = Number(puzzle.solution[i]); });
    state.status = 'solved';
    game = new Game(state, { bus, settings: () => settings });
    openGame(state);
    return;
  }
  if(!await capacityAvailable()||!navigation.valid(token))return;
  await startPuzzle(puzzle,null,()=>navigation.valid(token));
}

// ---- Puzzle strings: links and Enter a puzzle (README "Puzzle-string validation") ----
/** Returns { error } or { started: boolean } (false when the player cancelled). */
// Runs work on the main thread when there is no worker, after letting a status line paint.
async function onMainThread(label, fn) {
  toast(label, 60000);
  await new Promise((res) => setTimeout(res, 50));
  try { return validation?.cancelled ? { type: 'error' } : fn(); } finally {
    clearStatus(label);
  }
}

/** Typed or linked digits (README "Puzzle-string validation"): { puzzle } or { error }. */
async function puzzleFromDigits(text, sourceKind) {
  const local = checkPuzzleString(text);
  if (!local.ok) return { error: local.message };
  filler?.stop(); // the worker handles one request at a time; grading should not wait
  let r;
  if (client) r = await client.request({ type: 'grade', givens: local.givens });
  if (!r || (r.type === 'error' && !client)) r = await onMainThread('Checking…', () => { try { return { type: 'graded', result: gradeImport(local.givens) }; } catch { return { type: 'error' }; } });
  if(settings?.generateOffline && canWrite() && document.visibilityState==='visible') filler?.start();
  if (r.type !== 'graded') return { error: 'This puzzle could not be checked right now. Try again.' };
  const g = r.result;
  if (g.status === 'invalid') return { error: invalidMessage(g.reason) };
  const solved = g.status === 'solved';
  return {
    puzzle: {
      id: puzzleId(local.givens, sourceKind === 'link' ? 'l-' : 'i-'), shape: SHAPE_ID, givens: local.givens, solution: g.solution,
      stars: solved ? g.stars : null, maxScore: g.maxScore, effort: g.effort, source: sourceKind, seed: null, dailyDate: null,
    },
  };
}

const USE_LINK = 'Use the link or QR code on the sheet instead.';

/** A puzzle code (README "Puzzle codes"): { puzzle } or { error }. */
async function puzzleFromCode(text) {
  const d = decodeCode(text);
  if (!d.ok) return { error: d.message };
  const code = formatCode(text);
  if (d.kind === 'pack') {
    if(library&&!library.catalog.banks[d.packVersion])await library.refreshCatalog();
    if (!library?.catalog.banks[d.packVersion]) return { error: `This code is from a different puzzle pack. ${USE_LINK}` };
    const base = await library.resolve(d.packVersion, d.index);
    if (!base) return { error: 'This puzzle is not downloaded. Connect once to open its pack, then it will be available offline.' };
    const plain = JSON.stringify(d.transform) === JSON.stringify(identityTransform());
    const solution = solutionOf(base.givens);
    return {
      puzzle: {
        id: plain ? base.id : transformId(base.id, d.transform), shape: SHAPE_ID,
        givens: applyTransform(d.transform, base.givens), solution: applyTransform(d.transform, solution),
        stars: base.stars, seScore: base.seScore, maxScore: base.maxScore, effort: base.effort, source: plain ? 'pack' : 'shuffled',
        seed: null, dailyDate: null, code,
      },
    };
  }
  if (!SUPPORTED_ENGINES.includes(d.engine)) return { error: `This code was made by a different version of the app. ${USE_LINK}` };
  // Generated: make the same puzzle again from its seed (deterministic for an engine version).
  const req = { type: 'generate', stars: d.stars, seed: d.seed, engineVersion: d.engine, budgetMs: 60000, symmetry: 'rot180' };
  filler?.stop();
  let r;
  if (client) {
    toast('Making the puzzle…', 60000);
    try { r = await client.request(req); }
    finally { clearStatus('Making the puzzle…'); }
  }
  if (!r || (r.type === 'error' && !client)) {
    r = await onMainThread('Making the puzzle…', () => {
      const puzzle = generateVersion(d.stars, d.seed, { engineVersion: d.engine, budgetMs: req.budgetMs, symmetry: req.symmetry });
      return puzzle ? { type: 'generated', puzzle } : { type: 'generateFailed' };
    });
  }
  if(settings?.generateOffline && canWrite() && document.visibilityState==='visible') filler?.start();
  if (r.type !== 'generated') return { error: `This puzzle couldn’t be made right now. Try again, or ${USE_LINK.charAt(0).toLowerCase()}${USE_LINK.slice(1)}` };
  const g = r.puzzle;
  return {
    puzzle: {
      id: g.id, shape: SHAPE_ID, givens: g.givens, solution: g.solution, stars: g.stars, maxScore: g.maxScore, effort: g.effort,
      source: 'generated', seed: d.seed, dailyDate: null, code,
    },
  };
}

/** Start a puzzle from typed or linked text: digits, a puzzle code, or a whole link. */
let validation = null;
function cancelValidation() {
  if (validation) {
    validation.cancelled = true;
    client?.stop();
    if ($('confirm-dialog').open) $('confirm-dialog').close('cancel');
  }
  clearStatus('Making the puzzle…');
  clearStatus('Checking…');
}

async function validateAndStart(text, sourceKind, prompt, entries = null, token = null) {
  if (validation || !canWrite()||handoffInProgress) return { started: false };
  const navToken=token??navigation.begin();
  const operation = { cancelled: false, fromEnter: sourceKind === 'imported' && $('enter-dialog').open };
  operation.finished = new Promise((resolve) => { operation.finish = resolve; });
  validation = operation;
  $('enter-go').disabled = true;
  const valid = () => navigation.valid(navToken) && !operation.cancelled && !handoffInProgress && canWrite() && (!operation.fromEnter || $('enter-dialog').open);
  try {
    const value = unwrapLink(text);
    const r = looksLikeCode(value) ? await puzzleFromCode(value) : await puzzleFromDigits(value, sourceKind);
    if (!valid()) return { started: false };
    if (r.error) return r;
    if(!await capacityAvailable()||!valid())return {started:false};
    const started=await startPuzzle(r.puzzle,entries,valid);
    return {started:Boolean(started)};
  } catch {
    return valid() ? { error: 'This puzzle could not be opened right now. Try again.' } : { started: false };
  } finally {
    validation = null;
    $('enter-go').disabled = false;
    operation.finish();
  }
}

let linkEpoch = 0;
async function openLinkFromHash(hash) {
  const epoch = ++linkEpoch,navToken=navigation.begin();
  urlSync.cancel();
  if (validation) {
    const previous = validation;
    cancelValidation();
    if ($('enter-dialog').open) $('enter-dialog').close('cancel');
    await previous.finished;
    if (epoch !== linkEpoch || location.hash !== hash||!navigation.valid(navToken)) return;
  }
  const value = linkFromHash(hash) ?? codeFromHash(hash);
  if (value == null) { syncUrl(); return; }
  // The game already on this device (a reload, or the address the game itself wrote): continue it.
  const local = checkPuzzleString(value);
  if (local.ok && game?.state.status === 'playing' && game.state.puzzle.givens.replace(/0/g, '.') === local.givens) {
    openGame(game.state);
    const entries = entriesFromHash(hash);
    if (entries?.length === game.state.cells.length && entries !== game.state.cells.map((c) => c.given || !c.value ? '0' : String(c.value)).join('')) toast('Resumed your saved progress for this puzzle.');
    return;
  }
  const r = await validateAndStart(value, 'link', 'Start the linked puzzle?', entriesFromHash(hash),navToken);
  if (epoch !== linkEpoch) return;
  if (r.error) toast(r.error, 6000);
  syncUrl(); // cancelled or failed: the address shows the game on screen again
}

function openEnterDialog() {
  const d = $('enter-dialog');
  $('enter-error').hidden = true;
  d.returnValue = '';
  d.showModal();
}

// ---- Play ----
function openGame(state) {
  state.puzzle = withPackRating(state.puzzle, packForPuzzle(state.puzzle));
  if (!game || game.state !== state) game = new Game(state, { bus, settings: () => settings });
  if(clock?.state!==state){clock?.pause();clock=new PlayClock(state);}
  const geo = makeGeometry(shapeById(state.puzzle.shape));
  if (!input || input.game !== game) input = new InputController(game, { mode: () => settings.inputMode, canEdit: canPlayEdit, advanced: () => settings.advancedNotation });
  board = new Board($('board'), $('pad'), geo, {
    detail: openCellDetail,
    select: (cell, options = {}) => { input.select(cell, options); render(options.focus); },
    digit: d => { input.digit(d); render(); },
    erase: () => { input.erase(); render(); },
    toggleNotes: () => { input.toggleNotes(); render(); },
    layer: layer => { input.setLayer(layer); render(); },
    undo: () => input.undo(),
    redo: () => input.redo(),
    cancel: () => { input.reset(); render(); },
  });
  const p = state.puzzle;
  $('level-label').textContent = `${p.source === 'daily' ? 'Daily · ' : ''}${levelText(p)}${p.challenge && p.source !== 'daily' ? ' · ' + p.challenge[0].toUpperCase() + p.challenge.slice(1) : ''}`;
  $('done').hidden = true;
  $('toast').hidden = true;
  show('play');
  assist?.opened();
  render(true);
  if (state.status === 'solved') showDone();
  else if(state.paused)showPaused();
}

function openCellDetail(){
  if(!game||!canWrite())return;
  const i=input.selected,c=game.state.cells[i],a=annotationAt(game.state,i);
  $('cell-detail-title').textContent=`Row ${Math.floor(i/game.geo.size)+1}, column ${i%game.geo.size+1}`;
  const lines=[c.value?`Value: ${c.value}${c.given?' (given)':''}`:'Empty cell',`Notes: ${digitsOf(c.notes).split('').join(' ')||'none'}`,`Corner: ${digitsOf(a.corner).split('').join(' ')||'none'}`,`Centre: ${digitsOf(a.centre).split('').join(' ')||'none'}`,annotationLabel({...a,corner:0,centre:0})||'No personal mark'];
  $('cell-detail-content').replaceChildren(...lines.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
  if(!$('cell-detail').open)$('cell-detail').showModal();
}
function render(focus = false) {
  if (!game) return;
  board.selected = input.selected;
  board.render(game, settings, { focus, input, editable: canPlayEdit(), wrong: assist?.wrong, hintCells: assist?.region(), hintTargets: assist?.targets() });
  assist?.sync();updateTime();
  $('pause-game').disabled=!canWrite()||!game.playing||sessionTransition;
  $('input-mode').value = settings.inputMode;
  $('input-mode').disabled = !canPlayEdit();
  $('notation-tools').hidden=!settings.advancedNotation;
  $('notation-control').hidden=!settings.advancedNotation;
  $('notes-toggle').setAttribute('aria-pressed',String(input.layer!=='values'));
  $('notes-toggle').textContent=input.layer==='values'?'Notes off':input.layer==='notes'?'Notes on':`${input.layer==='corner'?'Corner':'Centre'} notes on`;
  $('notes-toggle').disabled=!canPlayEdit()||!game.playing;
  for(const option of $('notation-layer').options)option.hidden=!settings.advancedNotation&&['corner','centre'].includes(option.value);
  $('notation-layer').value=input.layer;
  $('notation-layer').disabled=!canPlayEdit()||!game.playing;
  for(const b of document.querySelectorAll('#notation-tools [data-mark]'))b.disabled=!canPlayEdit()||!game.playing;
  $('notation-view').textContent=`${input.layer==='values'?'Notes':input.layer[0].toUpperCase()+input.layer.slice(1)} view · a dot indicates notes in another layer.`;
  $('multi-select').textContent=input.multi?'Finish selection':settings.advancedNotation?'Select cells':'Select notes';
  $('multi-select').setAttribute('aria-pressed', String(input.multi));
  $('multi-select').disabled = !canPlayEdit() || !game.playing;
  $('selection-tools').hidden = !input.multi;
  document.querySelector('.play-area').classList.toggle('selecting', input.multi);
  document.querySelector('.play-area').classList.toggle('paused',Boolean(game.state.paused));
  $('notes-add').setAttribute('aria-pressed', String(input.noteAction === 'add'));
  $('notes-remove').setAttribute('aria-pressed', String(input.noteAction === 'remove'));
  $('selection-count').textContent = `${input.selection.size} cells selected`;
  $('input-status').textContent = input.multi
    ? `Select ${settings.advancedNotation?'cells':'notes'} · ${input.noteAction === 'add' ? 'Add' : 'Remove'} ${input.layer==='notes'?'candidates':input.layer}`
    : `${settings.inputMode === 'digit' ? `Digit first · ${input.armedDigit || 'Choose a digit'}` : 'Cell first'} · ${input.layer==='values'?'Number entry':input.layer[0].toUpperCase()+input.layer.slice(1)}`;
  const playing = game.state.status === 'playing';
  $('undo').disabled = !canPlayEdit() || !playing || game.state.history.length === 0;
  $('erase').setAttribute('aria-label',`Erase ${['corner','centre'].includes(input.layer)?input.layer+' notes':'value or ordinary notes'} in ${input.multi?'selected cells':'selected cell'}`);
  $('redo').disabled = !canPlayEdit() || !playing || game.state.redo.length === 0;
  for (const id of ['erase', 'fill']) $(id).disabled = !playing || !canPlayEdit() || (id === 'erase' && input.multi && !['corner','centre'].includes(input.layer));
}

let toastTimer;
function clearStatus(label) {
  if ($('toast').textContent === label) $('toast').hidden = true;
  if (!storageUnavailable && $('banner').textContent === label) $('banner').hidden = true;
}
function toast(text, ms = 3000) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  if (!$('home').hidden && !storageUnavailable) { const b = $('banner'); b.textContent = text; b.hidden = false; setTimeout(() => { if (b.textContent === text) b.hidden = true; }, ms); }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

function showDone(focus=true) {
  const pending=Boolean(game.state.completionPending);
  $('done-title').textContent=pending?'Solved — completion not saved':'Solved!';
  $('done-new').disabled=pending;
  $('done-new').textContent=previewResume?'Back to saved game':difficultyOf(game.state.puzzle)?'Next puzzle':'Choose puzzle';
  $('done-level').textContent = levelText(game.state.puzzle) + ' · ' + assistanceLabel(game.state)+(settings.showTimer?' · '+activeTimeLabel(game.state.activeTime):'');
  $('done').hidden = false;
  if(focus)$('done-new').focus();
}

// ---- Solution ----
async function openSolution() {
  if($('game-menu').open)$('game-menu').close();
  const s = game.state;
  if (s.status === 'playing' && !s.solutionSeen) {
    const d = $('confirm-dialog');
    $('confirm-title').textContent = 'Show the solution?';
    $('confirm-text').textContent = 'You can keep playing afterwards, but this game won’t count as completed in Statistics or earn a Daily checkmark.';
    $('confirm-ok').textContent = 'Show';
    d.returnValue = '';
    d.showModal();
    const choice = await new Promise((res) => d.addEventListener('close', () => res(d.returnValue), { once: true }));
    if (choice !== 'ok') return;
    game.markSolutionSeen();
    store.scheduleSave(s);
  }
  const wrong = game.wrongCells();
  const values = [...s.puzzle.solution].map((ch, i) => ({
    text: ch,
    cls: s.cells[i].given ? 'g' : wrong.has(i) ? 'wrong' : s.cells[i].value ? 'e' : '',
  }));
  $('solution-grid').replaceChildren(gridTable(board.geo, values, 'solution'));
  $('solution-note').textContent = wrong.size
    ? `${wrong.size} of your digits ${wrong.size === 1 ? 'differs' : 'differ'} from the solution (marked).`
    : 'Bold digits are the givens; blue ones you have placed correctly.';
  $('solution-dialog').showModal();
}

// ---- Printing ----
let batchJob = null, batchEpoch = 0, printSerial = 0, batchTimer = null;
function invalidateBatch() {
  batchEpoch++;clearTimeout(batchTimer);batchTimer=null;batchJob=null;
  $('batch-go').disabled=true;$('print-sheet').replaceChildren();$('print-sheet').classList.remove('folded-print','learning-print');
}
function openBatchDialog() {
  if($('game-menu').open)$('game-menu').close();
  const saved=settings.printPreferences;
  $('batch-level').value=String(saved?.level??difficultyOf(game?.state.puzzle??{})??lastDifficulty);
  $('batch-challenge').value=saved?.preference??settings.challenge;
  $('batch-count').value=String(saved?.count>=4?4:2);
  $('batch-sheets').value=String(saved?.count>=4?saved.count/4:1);
  $('batch-binding').value=saved?.layout??'booklet';
  $('batch-rotate').checked=saved?.rotateBacks??false;
  $('batch-dialog').returnValue='';$('batch-dialog').showModal();queueBatchPreparation();
}
function batchOptions() {
  const duplex=$('batch-count').value==='4';
  return {level:Number($('batch-level').value),preference:$('batch-challenge').value,
    count:duplex?Number($('batch-sheets').value)*4:2,
    layout:$('batch-binding').value,rotateBacks:$('batch-rotate').checked};
}
function queueBatchPreparation() {
  invalidateBatch();
  const options=batchOptions(),duplex=options.count!==2;
  for(const id of ['batch-sheets','batch-binding','batch-rotate'])$(id).disabled=!duplex;
  const order=foldedOrder(options.count,options.layout);
  const preview=$('batch-preview');preview.replaceChildren();
  for(let face=0;face<order.length;face++){
    const row=document.createElement('span');
    row.textContent=duplex?`Sheet ${Math.floor(face/2)+1} ${face%2?'back':'front'}: ${order[face].map(i=>i+1).join(' | ')}${face%2&&options.rotateBacks?' · rotated 180°':''}`:'1 | 2';
    preview.append(row);
  }
  preview.setAttribute('aria-label',duplex?'Sheet order, front and back':'Two portrait panels on one face');
  $('batch-layout-help').textContent=duplex?
    `${options.count} puzzles · ${options.count/4} ${options.count===4?'sheet':'sheets'} · ${order.length} printed sides. `+
    (options.layout==='booklet'?'Nest sheets in order, then fold together.':'Fold each sheet separately.')+
    (options.rotateBacks?' Back sides rotate 180°.':' Start with short-edge flip.'):'One landscape side · fold in half.';
  $('batch-status').textContent='Preparing puzzles…';
  settings={...settings,printPreferences:options};store.saveSettings(settings);
  const epoch=batchEpoch;batchTimer=setTimeout(()=>prepareBatch(epoch,options),150);
}
async function prepareBatch(epoch,config) {
  batchTimer=null;
  if(!canWrite()||epoch!==batchEpoch||!$('batch-dialog').open)return;
  try {
    const options={...config,seed:`print:${salt}:${++printSerial}`,excludeId:game?.state.puzzle.id};
    let puzzles;
    try {puzzles=selectPrintBatch(pack.puzzles,options);}catch(error){
      if(!library||!navigator.onLine)throw error;
      library.stop();await library.start({force:true,level:config.level,preference:config.preference});
      if(epoch!==batchEpoch||!$('batch-dialog').open||!canWrite())return;
      puzzles=selectPrintBatch(pack.puzzles,options);
    }
    if(epoch!==batchEpoch||!$('batch-dialog').open||!canWrite())return;
    const records=puzzles.map(p=>({...p,shape:'9x9',source:'pack',seed:null}));
    const links=records.map(p=>buildLink(p.givens,appBase())),codes=records.map(p=>codeFor(p,packForPuzzle(p)));
    buildFoldedSheet($('print-sheet'),{puzzles:records,geo:makeGeometry(shapeById('9x9')),links,codes,versions:versionsText(),order:foldedOrder(config.count,config.layout),rotateBacks:config.rotateBacks});
    batchJob={links,config};$('batch-go').disabled=false;
    $('batch-status').textContent=`Ready: ${config.count} distinct puzzles.`;
  }catch(error){if(epoch===batchEpoch)$('batch-status').textContent=error.message;}
}
function printBatch() {
 if(!batchJob||!canWrite())return;
 if(JSON.stringify(batchJob.config)!==JSON.stringify(batchOptions())){queueBatchPreparation();return;}
 const link=batchJob.links[0];$('batch-dialog').close('printed');invokePrint(link,true);
}

function openPrintDialog() {
  if($('game-menu').open)$('game-menu').close();
  $('print-dialog').returnValue = '';
  $('print-dialog').showModal();
}

// Runs inside the Print button's click, so the browser counts print() as the player's action.
function doPrint() {
  const d = $('print-dialog');
  const form = d.querySelector('form');
  const link = buildLink(game.state.puzzle.givens, appBase());
  buildPrintSheet($('print-sheet'), {
    geo: board.geo, state: game.state, content: form.content.value, includeSolution: form.solution.checked,
    link, code: codeFor(game.state.puzzle, packForPuzzle(game.state.puzzle)), versions: versionsText(),
  });
  d.close('print');
  invokePrint(link);
}
function invokePrint(link, folded=false,learning=false) {
  // print() returns at once on some browsers and does nothing at all in some Home Screen apps;
  // beforeprint tells us whether the print window really opened.
  let opened = false;
  const mark = () => { opened = true; };
  window.addEventListener('beforeprint', mark, { once: true });
  try { window.print(); } catch { /* fallback below */ }
  setTimeout(() => {
    window.removeEventListener('beforeprint', mark);
    if (!opened) showPrintFallback(link,folded,learning);
  }, 1500);
}

function showPrintFallback(link,folded=false,learning=false) {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  $('pf-text').textContent = standalone
    ? 'Printing isn’t available in the Home Screen app. Open the puzzle in your browser (Safari on iPhone), then tap Print there.'
    : 'Use your browser’s own Print command (Share › Print on iPhone and iPad, or File › Print), or open the puzzle in a new tab and print from there.';
  if(folded)$('pf-text').textContent='The sheet is prepared here. Use your browser’s Print command (Share › Print on iPhone/iPad), select landscape, for folded booklets enable double-sided printing, and keep the selected flip edge when using back-side rotation. If your Home Screen app cannot print, reopen Sudoku in Safari and prepare the sheet there.';
  if(learning)$('pf-text').textContent='The learning sheet is prepared here. Use your browser’s Print command (Share › Print on iPhone/iPad). '+(folded?'Choose landscape and double-sided printing with short-edge flip. ':'Choose portrait. ')+'If printing is unavailable in the Home Screen app, reopen Sudoku in Safari, open Learn, and prepare the learning examples there.';
  $('pf-note').hidden=learning||folded;
  $('pf-open').hidden=folded||learning;$('pf-copy').hidden=folded||learning;
  $('pf-open').href = link;
  $('pf-copy').textContent = 'Copy link';
  if(!$('print-fallback').open)$('print-fallback').showModal();
}

// ---- Events ----
bus.addEventListener('game:changed', (e) => {
  const { move, kind, first } = e.detail;
  assist?.changed(move);
  if (kind !== 'apply') {
    input.selected = move.changes[0]?.cell ?? input.selected;
    board.flashCells(move.changes.map((c) => c.cell));
  }
  if (first) store.recordPlayed(game.state.puzzle.stars, game.state.puzzle.difficulty);
  store.scheduleSave(game.state);
  render(kind !== 'apply');
  syncUrl();
});
bus.addEventListener('game:fullButWrong', () => toast('Not quite — something doesn’t fit.'));
bus.addEventListener('game:solved', async () => {
  pauseClock();
  const endedGame=game;const result=await store.finishGame(endedGame.state, 'solved');if(game!==endedGame)return;paintSave(result.ok?'saved':'error');
  render();
  syncUrl();
  showDone();
  if (!(await store.getMeta('persistAsked'))) {
    await store.setMeta('persistAsked', true);
    navigator.storage?.persist?.().catch(() => {});
  }
});
bus.addEventListener('store:warning', e => { storageUnavailable = true; const b = $('banner'); b.textContent = ['open-failed','unavailable'].includes(e.detail.reason)?'Games are kept for this visit only — browser storage is unavailable.':'Recent progress could not be saved. Keep this window open and retry the save.'; b.hidden = false; });
bus.addEventListener('store:recovered', () => { storageUnavailable = false; $('banner').hidden = true; });
bus.addEventListener('store:stale', () => location.reload());
bus.addEventListener('app:updateReady', () => { updateWaiting = true; if (!$('home').hidden) $('update').hidden = false; });
bus.addEventListener('lock:lost', () => {
  document.body.inert=false;
  clock?.pause();
  cancelValidation();
  urlSync.cancel();
  ownershipReady = false;
  input?.reset();
  store?.cancelPending();
  for (const d of document.querySelectorAll('dialog[open]')) d.close('cancel');
  filler?.stop();
  library?.stop();
  $('locked-text').textContent = 'Sudoku is open in another window.';
  $('use-here').hidden = false;
  show('locked');
});

document.addEventListener('keydown', (e) => {
  if ($('play').hidden || !board || !$('done').hidden || document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('input, select, textarea')) return;
  if (board.key(e)) e.preventDefault();
});

function renderPackStatus(){
  const element=$('pack-status');if(!element)return;if(!library){element.textContent='Starter puzzles could not load. Connect and reload; saved games remain available.';$('download-packs').disabled=true;return;}const status=library.status();
  element.textContent=`${status.total} puzzles available offline (${[1,2,3,4,5].map(n=>status.counts[n]).join(' / ')} from Easy to Master).`+(status.preference!=='any'?` ${status.preference[0].toUpperCase()+status.preference.slice(1)} available: ${Object.values(status.challengeCounts).join(' / ')}.`:'')+(status.busy?' Downloading more…':'')+(!status.persistent?' Extra downloads last for this visit only.':'')+(status.error?' '+status.error:'');
  $('download-packs').disabled=status.busy||!canWrite();
}

// ---- Stats and settings ----
async function renderStats() {
  if(!canWrite()||sessionTransition||handoffInProgress)return;
  const token=navigation.begin();rememberMenuOrigin();
  const stats = await store.loadSEStats();if(!navigation.valid(token))return;
  $('stats-body').replaceChildren(...SE_LEVELS.map(({ id: s, name }) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${name} ${starText(s)}</td><td>${stats[s].played}</td><td>${stats[s].completed}<span class="assistance-breakdown">Unassisted ${stats[s].unassisted??0} · Guided ${stats[s].guided??0} · Earlier/unknown ${Math.max(0,stats[s].completed-(stats[s].unassisted??0)-(stats[s].guided??0))}</span></td>`;
    return tr;
  }));
  const older = await store.loadStats();if(!navigation.valid(token))return;
  $('legacy-stats-body').replaceChildren(...[1, 2, 3, 4, 5].map((s) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${STAR_NAMES[s]} ${starText(s, 5)}</td><td>${older[s].played}</td><td>${older[s].completed}</td>`;
    return tr;
  }));
  $('legacy-stats').hidden = !Object.values(older).some((s) => s.played || s.completed);
  show('stats',token);
}

let menuReturn='home';
function rememberMenuOrigin(){const screen=document.documentElement.dataset.screen;if(screen==='home'||screen==='play')menuReturn=screen;}
function returnFromMenu(){if(!canWrite()||sessionTransition||handoffInProgress)return;if(menuReturn==='play'&&game)openGame(game.state);else renderHome();}
function renderSettings() {
  if(!canWrite()||sessionTransition||handoffInProgress)return;
  rememberMenuOrigin();
  const f = $('settings-form');
  f.generateOffline.checked = settings.generateOffline;
  f.theme.value = settings.theme;
  f.elements.namedItem('inputMode').value = settings.inputMode;
  f.elements.namedItem('checking').value = settings.checking;
  f.elements.namedItem('showTimer').checked=settings.showTimer;
  f.elements.namedItem('advancedNotation').checked=settings.advancedNotation;
  for (const k of ['autoRemoveNotes', 'highlightSameDigit', 'highlightUnits', 'showClashes']) f[k].checked = settings[k];
  renderPackStatus();
  $('version').textContent = versionsText();
  show('settings');
  checkOffline();
}

// ---- Service worker: updates and offline readiness (startup steps 2 and 9) ----
async function setupServiceWorker() {
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost') return;
  try {
    swReg = await navigator.serviceWorker.register('sw.js');
  } catch { return; }
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (sessionStorage.getItem('sw-apply') && !reloading) { reloading = true; location.reload(); }
  });
  const waiting = () => {
    if (!swReg.waiting || !navigator.serviceWorker.controller) return;
    // At launch, before a game is on screen, apply it now (once per session); otherwise offer it.
    if (!started && !sessionStorage.getItem('sw-applied')) { applyUpdate(); return; }
    emit(bus, 'app:updateReady', { version: 'new' });
  };
  waiting();
  swReg.addEventListener('updatefound', () => {
    const w = swReg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed') waiting(); });
  });
  navigator.serviceWorker.ready.then(() => checkOffline());
}

async function applyUpdate() {
  if (!swReg?.waiting) return;
  if(started&&!await pauseAndSave())return;
  sessionStorage.setItem('sw-apply', '1');
  sessionStorage.setItem('sw-applied', '1');
  swReg.waiting.postMessage({ type: 'skipWaiting' });
}

async function checkOffline() {
  const el = $('offline');
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller || !('caches' in window)) {
    el.textContent = 'Offline: not ready yet (needs one visit online with this app installed).';
    return false;
  }
  try {
    const list = await (await caches.match('precache.json')).json();
    for (const f of list) if (!(await caches.match(f))) throw new Error(f);
    el.textContent = 'Ready offline.';
    return true;
  } catch {
    el.textContent = 'Offline: still downloading…';
    return false;
  }
}

// ---- Wiring ----
function wire() {
  bus.addEventListener('store:save',e=>paintSave(e.detail.status));
  bus.addEventListener('store:finished',e=>{if(game?.state.sessionId!==e.detail.id)return;if(e.detail.status==='abandoned'){clock?.pause();game=null;input=null;clock=null;}else delete game.state.completionPending;});
  $('save-retry').addEventListener('click',retrySave);
  for(const [id,delta] of [['cell-previous',-1],['cell-next',1]])$(id).addEventListener('click',()=>{input?.select((input.selected+delta+game.geo.cellCount)%game.geo.cellCount,{navigate:true});render();openCellDetail();});
  $('checking-settings').addEventListener('click',()=>{$('checking-policy').close();renderSettings();});
  const practice=new PracticeUI({canUse:()=>canWrite()&&!handoffInProgress&&!sessionTransition,onPrint:example=>openLearningPrint(example),onChange:session=>{$('continue-practice').hidden=!session;$('continue-practice').textContent=session?'Continue practice · '+session.example.step.name+' · '+exerciseLabel(session.example):'Continue practice';}});
  const printSelection=()=>Array.from(document.querySelectorAll('#learning-print-examples input:checked'),el=>el.value);
  const updateLearningPrint=()=>{
    const layout=$('learning-print-layout').value;
    $('learning-print-instructions').textContent=layout==='booklet'?'Four portrait examples on one landscape sheet, two per face. Print double-sided with short-edge flip, then fold. Explanations add a separate answer sheet.':'One portrait example. Legal candidate marks are included; explanations are on a separate optional page.';
    try{selectLearningExamples(EXAMPLES,printSelection(),layout);$('learning-print-status').textContent='Ready to print.';$('learning-print-go').disabled=false;}catch(error){$('learning-print-status').textContent=error.message;$('learning-print-go').disabled=true;}
  };
  const openLearningPrint=current=>{
    if(!canWrite())return;
    $('learning-print-layout').value=current?'single':'booklet';$('learning-print-answers').checked=false;
    const defaults=current?[current.id]:['fullHouse','nakedSingle','hiddenSingleBox','pointing'];
    const field=$('learning-print-examples');field.replaceChildren();
    for(const e of EXAMPLES){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=e.id;input.checked=defaults.includes(e.id);input.addEventListener('change',updateLearningPrint);label.append(input,document.createTextNode(e.step.name+' · '+exerciseLabel(e)));field.append(label);}
    updateLearningPrint();$('learning-print-dialog').showModal();
  };
  $('learn-print').addEventListener('click',()=>openLearningPrint());$('practice-print').addEventListener('click',()=>openLearningPrint(practice.session?.example));
  $('learning-print-layout').addEventListener('change',updateLearningPrint);
  $('learning-print-go').addEventListener('click',()=>{
    if(!canWrite())return;const layout=$('learning-print-layout').value;
    try{const examples=selectLearningExamples(EXAMPLES,printSelection(),layout);buildLearningPrint($('print-sheet'),{examples,layout,includeAnswers:$('learning-print-answers').checked});if($('learning-print-answers').checked)practice.markReviewed(examples.map(e=>e.id));$('learning-print-dialog').close('printed');invokePrint(appBase(),layout==='booklet',true);}catch(error){$('learning-print-status').textContent=error.message;}
  });
  const openLearn=async (technique,{resume=false}={})=>{if(!canWrite()||handoffInProgress||sessionTransition)return;const token=navigation.begin();rememberMenuOrigin();if($('game-menu').open)$('game-menu').close('learn');if(!await pauseAndSave()||!navigation.valid(token))return;show('learn',token);$('learn-back').textContent=$('practice-return').textContent=menuReturn==='play'?'Back to puzzle':'Back to Games';if(resume&&practice.resume())return;practice.open(typeof technique==='string'?technique:null);if(!technique)$('learn-title').focus();};
  $('to-learn').addEventListener('click',()=>openLearn());$('game-learn-direct').addEventListener('click',()=>openLearn());$('continue-practice').addEventListener('click',()=>openLearn(null,{resume:true}));$('game-learn').addEventListener('click',()=>openLearn());
  $('practice-return').addEventListener('click',()=>{if(canWrite()&&!handoffInProgress&&!sessionTransition)returnFromMenu();});
  $('learn-back').addEventListener('click',()=>{if(canWrite()&&!handoffInProgress&&!sessionTransition)returnFromMenu();});
  assist=new AssistUI({getGame:()=>game,getSettings:()=>settings,canEdit:canPlayEdit,save:state=>store.scheduleSave(state),render:()=>render(),openSettings:renderSettings,openLesson:openLearn});
  setInterval(()=>{if(!clock?.running)return;if(!canWrite()||document.visibilityState!=='visible'||$('play').hidden||game?.state.paused){pauseClock();return;}updateTime();if(performance.now()-checkpointAt>=15000){clock.checkpoint();checkpointAt=performance.now();store.scheduleSave(clock.state);}},1000);
  $('pause-game').addEventListener('click',pauseGame);
  $('pause-resume').addEventListener('click',resumePaused);
  $('pause-home').addEventListener('click',()=>renderHome());
  $('pause-dialog').addEventListener('cancel',e=>{e.preventDefault();resumePaused();});
  $('manage-sessions').addEventListener('click',()=>{if($('game-menu').open)$('game-menu').close();renderHome();});
  $('session-manage').addEventListener('click',async()=>{for(const id of ['session-limit','enter-dialog','game-menu'])if($(id).open)$(id).close('cancel');await renderHome();$('sessions').scrollIntoView({block:'start'});});
  $('session-limit').addEventListener('close',resumeClock);
  $('to-home').addEventListener('click', () => renderHome());
  $('continue').addEventListener('click', () => {if(canWrite()&&!sessionTransition&&!handoffInProgress)openGame(game.state);});
  $('undo').addEventListener('click', () => input?.undo());
  $('redo').addEventListener('click', () => input?.redo());
  $('erase').addEventListener('click', () => { input?.erase(); render(); });
  $('fill').addEventListener('click', () => { if(canPlayEdit()){$('game-menu').close();$('notes-dialog').showModal();} });
  for (const [id, replace] of [['notes-fill', false], ['notes-replace', true]]) $(id).addEventListener('click', () => {
    input?.fill(replace); $('notes-dialog').close('done'); render();
  });
  $('input-mode').addEventListener('change', async () => {
    if (!canWrite()) return;
    settings = { ...settings, inputMode: $('input-mode').value };
    input?.reset(); render(); await store.saveSettings(settings);
  });
  $('notes-toggle').addEventListener('click',()=>{input?.toggleNotes();render();});
  $('notation-layer').addEventListener('change',()=>{input?.setLayer($('notation-layer').value);render();});
  for(const b of document.querySelectorAll('#notation-tools [data-mark]'))b.addEventListener('click',()=>{input?.mark(Number(b.dataset.mark));render();});
  $('multi-select').addEventListener('click', () => { input?.toggleMulti(); render(); });
  $('selection-clear').addEventListener('click', () => { input?.clearSelection(); render(); });
  for (const action of ['add', 'remove']) $('notes-' + action).addEventListener('click', () => { input?.setNoteAction(action); render(); });
  $('print-batch').addEventListener('click',openBatchDialog);
  $('batch-prepare').addEventListener('click',queueBatchPreparation);
  $('batch-go').addEventListener('click',printBatch);
  for(const id of ['batch-level','batch-challenge','batch-count','batch-sheets','batch-binding','batch-rotate'])$(id).addEventListener('change',queueBatchPreparation);
  $('batch-dialog').addEventListener('close',()=>{if(!$('batch-dialog').open&&$('batch-dialog').returnValue!=='printed')invalidateBatch();});
  $('game-more').addEventListener('click',()=>$('game-menu').showModal());
  $('game-settings').addEventListener('click',renderSettings);
  $('print').addEventListener('click', openPrintDialog);
  $('solution').addEventListener('click', openSolution);
  $('print-go').addEventListener('click', (e) => { e.preventDefault(); doPrint(); });
  $('pf-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('pf-open').href); $('pf-copy').textContent = 'Copied'; } catch { $('pf-copy').textContent = 'Copy failed'; }
  });
  $('enter').addEventListener('click', openEnterDialog);
  $('enter-dialog').addEventListener('close', () => { if (validation?.fromEnter) cancelValidation(); });
  $('enter-go').addEventListener('click', async (e) => {
    e.preventDefault();
    const d = $('enter-dialog');
    const text = d.querySelector('textarea').value;
    const r = await validateAndStart(text, 'imported', 'Start this puzzle?');
    if (r.error) { $('enter-error').textContent = r.error; $('enter-error').hidden = false; return; }
    if (!r.started) return; // cancelled at the prompt: keep the text
    d.querySelector('textarea').value = '';
    d.close('done');
  });
  $('done-new').addEventListener('click', () => {if(previewResume){renderHome();return;}const level=difficultyOf(game?.state.puzzle??{});if(level)startNew(level);else renderHome();});
  $('done-home').addEventListener('click',()=>renderHome());
  $('done-back').addEventListener('click', () => { $('done').hidden = true; });
  $('to-stats').addEventListener('click', renderStats);
  $('to-settings').addEventListener('click', renderSettings);
  $('update-now').addEventListener('click', applyUpdate);
  $('use-here').addEventListener('click', async () => {
    $('locked-text').textContent = 'Waiting for the other window…';
    $('use-here').hidden = true;
    const result = await (lockFailure ? lock.acquire() : lock.takeOver()).catch(()=> 'error');
    if(result==='error'){showLockFailure();return;}lockFailure=false;
    if (result === 'granted' || result === 'unsupported') {
      if (!started) await continueStartup(result === 'unsupported'); else {try{history.replaceState(null,'',location.pathname+location.search);}catch{}location.reload();}
    } else if (result === 'busy' || result === 'cancelled') {
      $('locked-text').textContent = 'Another window is still using Sudoku. Try again or close that window.';
      $('use-here').textContent = 'Try again';
      $('use-here').hidden = false;
    }
  });
  for (const b of document.querySelectorAll('.back')) b.addEventListener('click',returnFromMenu);
  for(const b of document.querySelectorAll('[data-nav]'))b.addEventListener('click',()=>{const target=b.dataset.nav;if(target==='print')openBatchDialog();else if(target==='settings')renderSettings();else if(target==='stats')renderStats();else if(game?.playing)openGame(game.state);else renderHome();});
  $('settings-form').addEventListener('change', async (e) => {
    if (!canWrite()) return;
    const f = e.currentTarget;
    if (f.elements.namedItem('inputMode').value !== settings.inputMode || f.elements.namedItem('advancedNotation').checked !== settings.advancedNotation) input?.reset();
    assist?.cancel({refresh:false});
    settings = { ...settings, advancedNotation:f.elements.namedItem('advancedNotation').checked, showTimer:f.elements.namedItem('showTimer').checked, checking: f.elements.namedItem('checking').value, inputMode: f.elements.namedItem('inputMode').value, theme: f.theme.value, autoRemoveNotes: f.autoRemoveNotes.checked, highlightSameDigit: f.highlightSameDigit.checked, highlightUnits: f.highlightUnits.checked, showClashes: f.showClashes.checked, generateOffline: f.generateOffline.checked };
    applyTheme();
    await store.saveSettings(settings);
    if(filler){filler.bufferSize=settings.generateOffline?settings.bufferSize:0;if(settings.generateOffline)filler.start();else filler.stop();}
  });
  $('challenge').addEventListener('change',async()=>{if(!canWrite())return;library?.stop();settings={...settings,challenge:$('challenge').value};await store.saveSettings(settings);await renderHome();library?.start();});
  $('download-packs').addEventListener('click', () => library?.start({force:true,level:Number($('download-level').value)||null}));
  window.addEventListener('online', () => { if(started&&canWrite()&&document.visibilityState==='visible'&&!navigator.connection?.saveData) library?.start({force:true}); });
  window.addEventListener('hashchange', () => { if (started && $('locked').hidden) openLinkFromHash(location.hash); });
  document.addEventListener('visibilitychange', async () => {
    if (!started || !canWrite()) return;
    if (document.visibilityState === 'hidden') {
      cancelValidation();
      pauseClock();assist?.cancel();                          // shutdown 1–2
      if (game?.state.status === 'playing') store.scheduleSave(game.state);
      store.flush();
      filler?.stop();client?.stop();
      library?.stop();
    } else if ($('locked').hidden) {
      assist?.scheduleImmediate();resumeClock();render();                                      // resume 3–4
      if(settings.generateOffline) filler?.start();
      library?.start();
      swReg?.update().catch(() => {});
    }
  });
  window.addEventListener('pagehide', () => {
    assist?.cancel({refresh:false});pauseClock();
    cancelValidation();
    if (canWrite()) urlSync.flush(); else urlSync.cancel();
    if (!started) { lock?.drop(); return; }
    if (canWrite()) store?.flush({handoff:true});
    ownershipReady = false;
    store?.cancelPending();
    filler?.stop();client?.stop();
    library?.stop();
    lock?.drop();
  });  // shutdown 3
  window.addEventListener('pageshow', async (e) => {                      // resume 1
    if (!e.persisted || !started) return;
    const r = await lock.acquire();
    if (r === 'error') showLockFailure();
    else if (r === 'busy') emit(bus, 'lock:lost', {});
    else {
      // A cached page may predate another window's moves. Load from storage, not its old URL.
      try { history.replaceState(null, '', location.pathname + location.search); } catch { /* Reload must still run. */ }
      location.reload();
    }
  });
}

// ---- Startup ----
function showLockFailure() {
  ownershipReady=false;lockFailure=true;
  $('locked-text').textContent='Window ownership could not be checked. Try again before playing.';
  $('use-here').textContent='Try again';$('use-here').hidden=false;show('locked');
}
async function start() {
  wire();
  setupServiceWorker();                                                   // 2 (never blocks)
  lock = new TabLock({                                                    // 3
    beforeRelease: async () => { handoffInProgress=true;document.body.inert=true;cancelValidation();assist?.cancel({refresh:false});render();try{await transitionSettled;const ok=await pauseAndSave();if(!ok){handoffInProgress=false;render();resumeClock();return false;}return true;}finally{document.body.inert=false;} },
    onLost: () => emit(bus, 'lock:lost', {}),
  });
  const r = await lock.acquire();
  if (r === 'error') { showLockFailure(); return; }
  if (r === 'busy') {
    $('locked-text').textContent = 'Sudoku is open in another window.';
    show('locked');
    return; // continues from step 4 after "Use here instead"
  }
  await continueStartup(r === 'unsupported');
}

async function continueStartup(fallback = false) {
  ownershipReady = true;
  store = await openStore({ bus, guardSavedAt: fallback, canWrite });               // 4
  settings = await store.loadSettings();                                  // 5
  applyTheme();
  try { library = await openLibrary({store,canWrite,preference:()=>settings.challenge,onChange:()=>renderPackStatus()});pack = library.pack; }
  catch { library=null;pack={header:{packVersion:4},puzzles:[],dailyPuzzles:[]}; }
  // Generated buffers are replaceable; saved games and pinned dailies retain their original rating.
  for (const p of await store.bufferList()) if (p.engineVersion !== ENGINE_VERSION || !selectable(p)) await store.bufferDelete(p.id);
  salt = await store.getMeta('deviceSalt');
  if (!salt) { salt = randomSalt(); await store.setMeta('deviceSalt', salt); }
  source = new PuzzleSource({ pack, store, salt, useGenerated:()=>settings.generateOffline });
  try {                                                                   // worker for 7 and 8
    const workerFactory = () => new Worker(new URL('./gen-worker.js', import.meta.url), { type: 'module' });
    const worker = workerFactory();
    client = new WorkerClient(worker, { workerFactory, onFailure: () => {
      filler?.stop();
      filler = null;
      client = null;
    } });
    filler = new BufferFiller({ client, store, bufferSize: settings.generateOffline ? settings.bufferSize : 0, levels: GEN_LEVELS });
  } catch { /* play continues from the pack */ }
  const current = await store.loadCurrent();const recoveringCompletion=Boolean(current?.completionPending);                              // 7
  if (!canWrite()) return;
  if (current && (current.status === 'playing'||current.completionPending?.status==='solved')) {try {openGame(current);if(current.completionPending)await retrySave();}catch(error){await renderHome();toast(error.message,10000);}}
  else await renderHome();
  started = true;
  if(!library)toast('Starter puzzles could not load. Connect and reload.',8000);
  // A reload restores the stored active session even if the browser retained an
  // older fragment. A deliberate navigation to a puzzle link still opens it.
  if((current?.status==='playing'||recoveringCompletion)&&performance.getEntriesByType('navigation')[0]?.type==='reload'){if(game)syncUrl();}
  else openLinkFromHash(location.hash);
  setTimeout(() => { if (canWrite() && document.visibilityState === 'visible') { library?.start();if(settings.generateOffline)filler?.start(); } }, 1000); // 8
}

start();

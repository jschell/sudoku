// Boot, screens and wiring (README "Startup sequence", "Resume", "Shutdown").
// Part 1 of phase 7: no service worker, single-instance lock, daily, links or printing yet.
import { bus } from './events.js';
import { openStore } from './store.js';
import { Game, createGameState, shapeById } from './game.js';
import { Board } from './board.js';
import { PuzzleSource, BufferFiller, loadPack, GEN_LEVELS } from './puzzles.js';
import { makeGeometry } from './engine/shapes.js';
import { ENGINE_VERSION } from './engine/version.js';

export const APP_VERSION = '0.1.0';
const STAR_NAMES = { 1: 'Easy', 2: 'Medium', 3: 'Hard', 4: 'Expert', 5: 'Master' };
const starText = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : 'Unrated');

const $ = (id) => document.getElementById(id);
const screens = ['home', 'play', 'stats', 'settings'];
function show(name) {
  for (const s of screens) $(s).hidden = s !== name;
  document.documentElement.dataset.screen = name;
}

let store, settings, source, filler, game = null, board = null, pack = null;

function applyTheme() {
  if (settings.theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}

function randomSalt() {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return [...a].map((x) => x.toString(16).padStart(8, '0')).join('');
}

// ---- Home ----
async function renderHome() {
  const last = (await store.getMeta('lastDifficulty')) ?? 1;
  const buffered = await store.bufferList();
  const levels = $('levels');
  levels.replaceChildren();
  for (let s = 1; s <= 5; s++) {
    const b = document.createElement('button');
    b.type = 'button';
    const ok = source.available(s, buffered.filter((p) => p.stars === s).length);
    b.innerHTML = `<span>${STAR_NAMES[s]}</span><span class="stars" aria-label="${s} stars">${starText(s)}</span>`;
    if (s === last) b.setAttribute('aria-current', 'true');
    if (!ok) { b.disabled = true; b.querySelector('span').textContent += ' — not available offline yet'; }
    b.addEventListener('click', () => startNew(s));
    levels.append(b);
  }
  $('continue').hidden = !(game && game.state.status === 'playing');
  show('home');
}

async function startNew(stars) {
  if (game && game.state.status === 'playing') await store.finishGame(game.state, 'abandoned');
  const puzzle = await source.next(stars);
  if (!puzzle) return;
  await store.setMeta('lastDifficulty', stars);
  openGame(createGameState(puzzle));
  store.scheduleSave(game.state);
  filler?.start();
}

// ---- Play ----
function openGame(state) {
  game = new Game(state, { bus, settings: () => settings });
  const geo = makeGeometry(shapeById(state.puzzle.shape));
  board = new Board($('board'), $('pad'), geo, {
    select: (cell, focus) => { board.selected = cell; render(focus); },
    digit: (d) => game.input(board.selected, d),
    erase: () => game.erase(board.selected),
    toggleNotes: () => { game.setNotesMode(!game.notesMode); render(); },
    undo: () => game.undo(),
    redo: () => game.redo(),
  });
  board.selected = Math.max(0, state.cells.findIndex((c) => !c.value));
  const p = state.puzzle;
  $('level-label').textContent = `${p.stars ? `${STAR_NAMES[p.stars]} ${starText(p.stars)}` : 'Unrated'}`;
  $('done').hidden = true;
  $('toast').hidden = true;
  show('play');
  render(true);
  if (state.status === 'solved') showDone();
}

function render(focus = false) {
  if (!game) return;
  board.render(game, settings, { focus });
  const playing = game.state.status === 'playing';
  $('undo').disabled = !playing || game.state.history.length === 0;
  $('redo').disabled = !playing || game.state.redo.length === 0;
  for (const id of ['erase', 'fill']) $(id).disabled = !playing;
}

let toastTimer;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3000);
}

function showDone() {
  const p = game.state.puzzle;
  $('done-level').textContent = p.stars ? `${STAR_NAMES[p.stars]} ${starText(p.stars)}` : 'Unrated';
  $('done').hidden = false;
  $('done-new').focus();
}

bus.addEventListener('game:changed', (e) => {
  const { move, kind, first } = e.detail;
  if (kind !== 'apply') {
    board.selected = move.changes[0].cell;
    board.flashCells(move.changes.map((c) => c.cell));
  }
  if (first) store.recordPlayed(game.state.puzzle.stars);
  store.scheduleSave(game.state);
  render(kind !== 'apply');
});
bus.addEventListener('game:fullButWrong', () => toast('Not quite — something doesn’t fit.'));
bus.addEventListener('game:solved', async () => {
  await store.finishGame(game.state, 'solved');
  render();
  showDone();
  if (!(await store.getMeta('persistAsked'))) {
    await store.setMeta('persistAsked', true);
    navigator.storage?.persist?.().catch(() => {});
  }
});
bus.addEventListener('store:warning', () => { const b = $('banner'); b.textContent = 'Progress isn’t being saved — storage is unavailable.'; b.hidden = false; });
bus.addEventListener('store:recovered', () => { $('banner').hidden = true; });

document.addEventListener('keydown', (e) => {
  if ($('play').hidden || !board || !$('done').hidden) return;
  if (e.target.closest?.('input, select, textarea')) return;
  if (board.key(e)) e.preventDefault();
});

// ---- Stats and settings ----
async function renderStats() {
  const stats = await store.loadStats();
  $('stats-body').replaceChildren(...[1, 2, 3, 4, 5].map((s) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${STAR_NAMES[s]} <span aria-label="${s} stars">${starText(s)}</span></td><td>${stats[s].played}</td><td>${stats[s].completed}</td>`;
    return tr;
  }));
  show('stats');
}

function renderSettings() {
  const f = $('settings-form');
  f.theme.value = settings.theme;
  for (const k of ['autoRemoveNotes', 'highlightSameDigit', 'highlightUnits']) f[k].checked = settings[k];
  $('version').textContent = `app ${APP_VERSION} · engine ${ENGINE_VERSION} · pack ${pack ? `v${pack.header.version}` : 'not loaded'}`;
  show('settings');
}

function wire() {
  $('to-home').addEventListener('click', () => renderHome());
  $('continue').addEventListener('click', () => { show('play'); render(true); });
  $('undo').addEventListener('click', () => game?.undo());
  $('redo').addEventListener('click', () => game?.redo());
  $('erase').addEventListener('click', () => game?.erase(board.selected));
  $('fill').addEventListener('click', () => game?.fillCandidates());
  $('done-new').addEventListener('click', () => { game = null; renderHome(); });
  $('done-back').addEventListener('click', () => { $('done').hidden = true; });
  $('to-stats').addEventListener('click', renderStats);
  $('to-settings').addEventListener('click', renderSettings);
  for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => renderHome());
  $('settings-form').addEventListener('change', async (e) => {
    const f = e.currentTarget;
    settings = { ...settings, theme: f.theme.value, autoRemoveNotes: f.autoRemoveNotes.checked, highlightSameDigit: f.highlightSameDigit.checked, highlightUnits: f.highlightUnits.checked };
    applyTheme();
    await store.saveSettings(settings);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (game?.state.status === 'playing') store.scheduleSave(game.state);
      store.flush();
      filler?.stop();
    } else {
      filler?.start();
    }
  });
}

// ---- Startup (steps 2, 3 and 9 arrive with part 2: service worker, lock, offline check) ----
async function start() {
  wire();
  store = await openStore({ bus });                                     // 4
  settings = await store.loadSettings();                                // 5
  applyTheme();
  pack = await loadPack();                                              // 6
  let salt = await store.getMeta('deviceSalt');
  if (!salt) { salt = randomSalt(); await store.setMeta('deviceSalt', salt); }
  source = new PuzzleSource({ pack, store, salt });
  const current = await store.loadCurrent();                            // 7
  if (current && current.status === 'playing') openGame(current);
  else await renderHome();
  setTimeout(() => {                                                    // 8
    try {
      const worker = new Worker(new URL('./gen-worker.js', import.meta.url), { type: 'module' });
      filler = new BufferFiller({ worker, store, salt, bufferSize: settings.bufferSize, levels: GEN_LEVELS });
      worker.addEventListener('error', () => filler.stop());
      if (document.visibilityState === 'visible') filler.start();
    } catch { /* play continues from the pack */ }
  }, 1000);
}

start();

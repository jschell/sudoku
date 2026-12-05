// Techniques 19–21: X-Cycle (continuous single-digit loop), X-Chain (single digit)
// and AIC / XY-Chain (mixed digits). Spec §4.4.
//
// Nodes are candidates (cell, digit), id = cell * N + (digit - 1).
// Strong link: a unit where the digit has exactly two cells, or a bivalue cell.
// Weak link: the same digit in two cells that share a unit, or two digits in one cell.
// Chains alternate strong, weak, strong ... strong, with 4 to MAX_CHAIN_NODES nodes.
// Search: breadth-first from each start node (cell order, then digit), no repeated nodes.
// The shortest chain with an effect wins; ties go to the earlier start.
import { bit, digitsOf, popcount } from '../grid.js';
import { makeStep, peerMatrix } from './common.js';

export const MAX_CHAIN_NODES = 16;

/** Sukaku Explainer's chain length increment, in tenths (spec §4.2). */
export function lengthIncrement(complexity) {
  let added = 0, ceil = 4, length = complexity - 2, odd = false;
  while (length > ceil) {
    added += 1;
    ceil = odd ? Math.floor((ceil * 4) / 3) : Math.floor((ceil * 3) / 2); // engine-rules: allow-number
    odd = !odd;
  }
  return added;
}

function buildStrongLinks(state, singleDigit) {
  const { geo } = state;
  const n = geo.size;
  const strong = Array.from({ length: geo.cellCount * n }, () => []);
  const add = (x, y) => {
    if (!strong[x].includes(y)) strong[x].push(y);
    if (!strong[y].includes(x)) strong[y].push(x);
  };
  for (let u = 0; u < geo.unitCount; u++) {
    for (let d = 1; d <= n; d++) {
      const b = bit(d);
      let a = -1, c = -1, count = 0;
      for (const cell of geo.UNITS[u]) {
        if (state.values[cell] !== 0 || !(state.cands[cell] & b)) continue;
        if (++count === 1) a = cell; else c = cell;
        if (count > 2) break;
      }
      if (count === 2) add(a * n + d - 1, c * n + d - 1);
    }
  }
  if (!singleDigit) {
    for (let cell = 0; cell < geo.cellCount; cell++) {
      if (state.values[cell] !== 0 || popcount(state.cands[cell]) !== 2) continue;
      const [d1, d2] = digitsOf(state.cands[cell]);
      add(cell * n + d1 - 1, cell * n + d2 - 1);
    }
  }
  for (const list of strong) list.sort((x, y) => x - y);
  return strong;
}

function weakNeighbours(state, id, singleDigit) {
  const { geo } = state;
  const n = geo.size;
  const cell = Math.floor(id / n), d = (id % n) + 1, b = bit(d);
  const out = [];
  for (const p of geo.PEERS[cell]) {
    if (state.values[p] === 0 && (state.cands[p] & b)) out.push(p * n + d - 1);
  }
  if (!singleDigit) {
    for (const e of digitsOf(state.cands[cell])) if (e !== d) out.push(cell * n + e - 1);
  }
  return out.sort((x, y) => x - y);
}

/** Eliminations implied by an open chain's two end nodes (spec §4.4). */
function endpointEliminations(state, first, last, n) {
  const N = state.geo.cellCount;
  const peers = peerMatrix(state.geo);
  const c0 = Math.floor(first / n), d0 = (first % n) + 1;
  const ck = Math.floor(last / n), dk = (last % n) + 1;
  const out = [];
  if (d0 === dk) {
    const b = bit(d0);
    for (let c = 0; c < N; c++) {
      if (c === c0 || c === ck || state.values[c] !== 0 || !(state.cands[c] & b)) continue;
      if (peers[c * N + c0] && peers[c * N + ck]) out.push({ cell: c, digit: d0 });
    }
  } else if (c0 === ck) {
    for (const e of digitsOf(state.cands[c0])) if (e !== d0 && e !== dk) out.push({ cell: c0, digit: e });
  } else if (peers[c0 * N + ck]) {
    if (state.cands[ck] & bit(d0)) out.push({ cell: ck, digit: d0 });
    if (state.cands[c0] & bit(dk)) out.push({ cell: c0, digit: dk });
  }
  return out;
}

/** Continuous single-digit loop: every weak link's shared units lose the digit elsewhere. */
function loopEliminations(state, path, n) {
  const { geo } = state;
  const d = (path[0] % n) + 1, b = bit(d);
  const cells = path.map((id) => Math.floor(id / n));
  const inLoop = new Set(cells);
  const out = [];
  const seen = new Set();
  // Weak links are (1,2), (3,4), ... and the closing link (last, 0).
  for (let i = 1; i < cells.length; i += 2) {
    const x = cells[i], y = cells[(i + 1) % cells.length];
    for (const u of geo.CELL_UNITS[x]) {
      if (!geo.CELL_UNITS[y].includes(u)) continue;
      for (const c of geo.UNITS[u]) {
        if (inLoop.has(c) || seen.has(c) || state.values[c] !== 0 || !(state.cands[c] & b)) continue;
        seen.add(c);
        out.push({ cell: c, digit: d });
      }
    }
  }
  return out;
}

/**
 * Breadth-first search from one start node. Returns the first (shortest) chain
 * in BFS order that `accept` turns into eliminations, or null.
 */
function searchFrom(state, start, strong, mode, maxNodes) {
  const n = state.geo.size;
  const N = state.geo.cellCount;
  const singleDigit = mode !== 'aic';
  const total = N * n * 2;
  const parent = new Int32Array(total).fill(-2); // -2 unvisited, -1 root
  const depth = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;
  const root = start * 2; // phase 0: next link is strong
  parent[root] = -1;
  parent[start * 2 + 1] = -1; // never return to the start
  depth[root] = 1;
  queue[tail++] = root;
  const peers = peerMatrix(state.geo);
  while (head < tail) {
    const s = queue[head++];
    const node = s >> 1, phase = s & 1, nodes = depth[s];
    if (phase === 1 && nodes >= 4) {
      const path = [];
      for (let x = s; x !== -1; x = parent[x]) path.push(x >> 1);
      path.reverse();
      if (new Set(path).size === path.length) {
        const result = evaluate(state, path, mode, n, N, peers);
        if (result) return result;
      }
    }
    if (nodes >= maxNodes) continue;
    const next = phase === 0 ? strong[node] : weakNeighbours(state, node, singleDigit);
    const nextPhase = phase ^ 1;
    for (const m of next) {
      if (singleDigit && (m % n) !== (start % n)) continue;
      const t = m * 2 + nextPhase;
      if (parent[t] !== -2) continue;
      parent[t] = s;
      depth[t] = nodes + 1;
      queue[tail++] = t;
    }
  }
  return null;
}

function evaluate(state, path, mode, n, N, peers) {
  const first = path[0], last = path[path.length - 1];
  const c0 = Math.floor(first / n), ck = Math.floor(last / n);
  if (mode === 'xCycle') {
    if (c0 === ck || !peers[c0 * N + ck]) return null;
    const eliminations = loopEliminations(state, path, n);
    return eliminations.length ? { path, eliminations, loop: true } : null;
  }
  if (mode === 'aic' && path.every((id) => id % n === first % n)) return null; // single digit: an X-Chain
  const eliminations = endpointEliminations(state, first, last, n);
  return eliminations.length ? { path, eliminations, loop: false } : null;
}

function findChain(state, mode, technique, base) {
  const n = state.geo.size;
  const singleDigit = mode !== 'aic';
  const strong = buildStrongLinks(state, singleDigit);
  let best = null;
  for (let start = 0; start < strong.length; start++) {
    if (strong[start].length === 0) continue;
    const limit = best ? best.path.length - 2 : MAX_CHAIN_NODES; // later starts must be strictly shorter
    if (limit < 4) break;
    const found = searchFrom(state, start, strong, mode, limit);
    if (found) best = found;
  }
  if (!best) return null;
  const { path, eliminations, loop } = best;
  const chain = path.map((id, i) => {
    const node = { cell: Math.floor(id / n), digit: (id % n) + 1 };
    if (i < path.length - 1) node.link = i % 2 === 0 ? 'strong' : 'weak';
    else if (loop) node.link = 'weak';
    return node;
  });
  // SE scores an open chain as a forcing chain "e on => ... => e off": its complexity counts
  // the eliminated candidate twice on top of the chain nodes. Loops are counted as they are.
  return makeStep(technique, base + lengthIncrement(loop ? path.length : path.length + 2), {
    eliminations,
    pattern: {
      cells: [...new Set(chain.map((x) => x.cell))],
      digits: [...new Set(chain.map((x) => x.digit))].sort((a, b) => a - b),
      units: [],
      chain,
    },
  });
}

export const findXCycle = (s) => findChain(s, 'xCycle', 'xCycle', 65);
export const findXChain = (s) => findChain(s, 'xChain', 'xChain', 66);
export const findAIC = (s) => findChain(s, 'aic', 'aic', 70);

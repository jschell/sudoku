// Experimental diagnostic copy of the engine-4 grader. Finder ordering and
// returned traces are unchanged; production grading does not import this module.
// Grader (engine spec §5): repeatedly apply the easiest available step.
import { SHAPE_9x9, makeGeometry } from '../engine/shapes.js';
import { createState, computeCandidates, fromString, place, eliminate, isContradiction } from '../engine/grid.js';
import { TECHNIQUES as V3_TECHNIQUES } from '../engine/techniques/index.js';
import { findWXYZWing, findVWXYZWing } from '../engine-v4/wings.js';
import { findUniqueRectangle, findBUG, findUniqueLoop1 } from '../engine-v4/unique.js';
import { countSolutions } from '../engine/uniqueness.js';
import { findStrongLinks } from '../engine-v4/strong-links.js';
import { findAlignedPairs } from '../engine-v4/aligned-pairs.js';
import {createGradingProfile,measureMetric,measureFinder} from './profile.js';
const TECHNIQUES = Object.freeze([...V3_TECHNIQUES.filter(t=>t.id!=='directHiddenQuad'),
  ...[3,4,5].map(n=>({id:`strongLinks${n}`,score:({3:54,4:58,5:62})[n],strongLinkCount:n,find:(s,check)=>findStrongLinks(s,n,check)})),
  {id:'alignedPairExclusion',score:62,find:findAlignedPairs}, {id:'wxyzWing',score:55,find:findWXYZWing}, {id:'vwxyzWing',score:62,find:findVWXYZWing}
].sort((a,b)=>a.score-b.score));
const UNIQUE = {id:'uniqueRectangle1',score:45,find:findUniqueRectangle};

/** Tenths; stars = 1 + number of bounds below maxScore (spec §5.4). */
export const STAR_BOUNDS = Object.freeze([14, 24, 49, 64]);

export function starsFor(maxScore) {
  let stars = 1;
  for (const b of STAR_BOUNDS) if (b < maxScore) stars++;
  return stars;
}

/** First step of the cheapest technique that has an effect, or null. */
export function findEasiestStep(state, techniques = TECHNIQUES, check = () => {}, profile = createGradingProfile(), strongLinkContextFactory = null) {
  let best = null;
  let strongLinks;
  // Entries are sorted by their score lower bound. Chain length may raise the
  // returned score, so continue until no later finder can beat the actual best.
  for (const t of techniques) {
    if (best && t.score >= best.score) break;
    check();
    const find=()=>strongLinkContextFactory&&t.strongLinkCount?(strongLinks??=strongLinkContextFactory(state,check)).find(t.strongLinkCount):t.find(state,check);
    const step = profile?measureFinder(profile,t.id,find):find();
    if (step && (!best || step.score < best.score)) best = step;
  }
  return best;
}

/** Apply a step: placements first, then eliminations. */
export function applyStep(step, state) {
  for (const { cell, digit } of step.placements) place(state, cell, digit);
  for (const { cell, digit } of step.eliminations) {
    if (state.values[cell] === 0) eliminate(state, cell, digit);
  }
}

function stateFromGivens(givens, shape) {
  if (typeof givens === 'string') return fromString(givens, shape);
  const geo = makeGeometry(shape);
  if (!(givens instanceof Uint8Array) || givens.length !== geo.cellCount) {
    throw new TypeError(`givens must be a string or Uint8Array(${geo.cellCount})`);
  }
  const state = createState(geo);
  state.values.set(givens);
  for (let i = 0; i < geo.cellCount; i++) state.givens[i] = givens[i] ? 1 : 0;
  computeCandidates(state);
  return state;
}

function summarise(status, steps, is9x9) {
  let maxScore = 0, effort = 0;
  const techniqueCounts = {};
  for (const s of steps) {
    if (s.score > maxScore) maxScore = s.score;
    effort += s.score;
    techniqueCounts[s.technique] = (techniqueCounts[s.technique] ?? 0) + 1;
  }
  const rated = status === 'solved' && is9x9 && steps.length > 0;
  const stars = rated ? starsFor(maxScore) : null;
  const hardSteps = stars === null ? 0 : steps.filter((s) => starsFor(s.score) === stars).length;
  return { status, maxScore, stars, effort, hardSteps, techniqueCounts, steps };
}

/**
 * Grade a puzzle (givens string or Uint8Array) for a shape.
 * Returns GradeResult: { status: 'solved' | 'stuck' | 'invalid', maxScore, stars,
 * effort, hardSteps, techniqueCounts, steps, solution? }.
 * Stars are defined for 9×9 only; other shapes get stars: null (spec §2.0).
 * A puzzle with no empty cells is 'solved' with no steps and stars: null.
 */
export function gradeProfiled(givens, shape = SHAPE_9x9, techniques = TECHNIQUES, { verifyUnique = false, check = () => {}, profile = createGradingProfile(), strongLinkContextFactory = null } = {}) {
  const observe=(metric,fn)=>profile?measureMetric(metric,fn):fn();
  const state = observe(profile?.stateInit,()=>stateFromGivens(givens,shape));
  // Verify inside this API; callers cannot assert uniqueness without the proof.
  if(verifyUnique) {
    check();
    if(observe(profile?.uniqueness,()=>countSolutions(state.values,2,state.geo))!==1) return {status:'invalid',stars:null,maxScore:0,effort:0,hardSteps:0,techniqueCounts:{},steps:[]};
    techniques=[...techniques,UNIQUE,{id:'uniqueLoop1',score:46,find:findUniqueLoop1},{id:'bug',score:56,find:findBUG}].sort((a,b)=>a.score-b.score);
  }
  const is9x9 = state.geo.shape.id === SHAPE_9x9.id;
  const steps = [];
  if (isContradiction(state)) return summarise('invalid', steps, is9x9);
  const maxSteps = state.geo.cellCount * (state.geo.size + 1);
  for (;;) {
    if (!state.values.includes(0)) {
      return { ...summarise('solved', steps, is9x9), solution: state.values.slice() };
    }
    if (steps.length > maxSteps) throw new Error('grade: step limit exceeded (engine bug)');
    const step = findEasiestStep(state,techniques,check,profile,strongLinkContextFactory);
    if (step === null) return summarise('stuck', steps, is9x9);
    observe(profile?.applyStep,()=>applyStep(step,state));
    steps.push(step);
    if (isContradiction(state)) return summarise('invalid', steps, is9x9);
  }
}

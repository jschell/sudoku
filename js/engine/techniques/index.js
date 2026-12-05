// Ordered technique list (engine spec §4.2). The grader tries them in this order;
// the first technique that finds a step with an effect wins.
import { findFullHouse, findHiddenSingleBox, findHiddenSingleLine, findNakedSingle } from './singles.js';
import { findPointing, findClaiming } from './intersections.js';
import { findNakedPair, findHiddenPair, findNakedTriple, findHiddenTriple } from './sets.js';
import { findXWing, findSwordfish } from './fish.js';

export const TECHNIQUES = Object.freeze([
  { id: 'fullHouse', score: 10, stars: 1, find: findFullHouse },
  { id: 'hiddenSingleBox', score: 12, stars: 1, find: findHiddenSingleBox },
  { id: 'hiddenSingleLine', score: 15, stars: 1, find: findHiddenSingleLine },
  { id: 'nakedSingle', score: 23, stars: 1, find: findNakedSingle },
  { id: 'pointing', score: 26, stars: 2, find: findPointing },
  { id: 'claiming', score: 28, stars: 2, find: findClaiming },
  { id: 'nakedPair', score: 30, stars: 2, find: findNakedPair },
  { id: 'xWing', score: 32, stars: 3, find: findXWing },
  { id: 'hiddenPair', score: 34, stars: 3, find: findHiddenPair },
  { id: 'nakedTriple', score: 36, stars: 3, find: findNakedTriple },
  { id: 'swordfish', score: 38, stars: 3, find: findSwordfish },
  { id: 'hiddenTriple', score: 40, stars: 3, find: findHiddenTriple },
].map(Object.freeze));

export const TECHNIQUE_BY_ID = Object.freeze(Object.fromEntries(TECHNIQUES.map((t) => [t.id, t])));

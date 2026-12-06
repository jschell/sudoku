import { findDirectPointing, findDirectClaiming, findDirectHiddenPair, findDirectHiddenTriple, findDirectHiddenQuad } from './direct.js';
import { findGroupedTurbot } from './grouped.js';
// Ordered technique list (engine spec §4.2). The grader tries them in this order;
// the first technique that finds a step with an effect wins.
import { findFullHouse, findHiddenSingleBox, findHiddenSingleLine, findNakedSingle } from './singles.js';
import { findPointing, findClaiming } from './intersections.js';
import {
  findNakedPair, findHiddenPair, findNakedTriple, findHiddenTriple, findNakedQuad, findHiddenQuad,
} from './sets.js';
import { findXWing, findSwordfish, findJellyfish } from './fish.js';
import { findSkyscraper, findTwoStringKite, findTurbotFish } from './turbot.js';
import { findXYWing, findXYZWing } from './wings.js';
import { findXCycle, findXChain, findAIC } from './chains.js';

export const TECHNIQUES = Object.freeze([
  { id: 'fullHouse', score: 10, stars: 1, find: findFullHouse },
  { id: 'hiddenSingleBox', score: 12, stars: 1, find: findHiddenSingleBox },
  { id: 'hiddenSingleLine', score: 15, stars: 1, find: findHiddenSingleLine },
  { id: 'directPointing', score: 17, stars: 1, find: findDirectPointing },
  { id: 'directClaiming', score: 19, stars: 1, find: findDirectClaiming },
  { id: 'directHiddenPair', score: 20, stars: 1, find: findDirectHiddenPair },
  { id: 'nakedSingle', score: 23, stars: 1, find: findNakedSingle },
  { id: 'directHiddenTriple', score: 25, stars: 2, find: findDirectHiddenTriple },
  { id: 'pointing', score: 26, stars: 2, find: findPointing },
  { id: 'claiming', score: 28, stars: 2, find: findClaiming },
  { id: 'nakedPair', score: 30, stars: 2, find: findNakedPair },
  { id: 'xWing', score: 32, stars: 3, find: findXWing },
  { id: 'hiddenPair', score: 34, stars: 3, find: findHiddenPair },
  { id: 'nakedTriple', score: 36, stars: 3, find: findNakedTriple },
  { id: 'swordfish', score: 38, stars: 3, find: findSwordfish },
  { id: 'hiddenTriple', score: 40, stars: 3, find: findHiddenTriple },
  // Skyscraper scores 4.0 in Sukaku Explainer, which is 3★ under STAR_BOUNDS.
  { id: 'skyscraper', score: 40, stars: 3, find: findSkyscraper },
  { id: 'twoStringKite', score: 41, stars: 4, find: findTwoStringKite },
  { id: 'turbotFish', score: 42, stars: 4, find: findTurbotFish },
  { id: 'xyWing', score: 42, stars: 4, find: findXYWing },
  { id: 'directHiddenQuad', score: 43, stars: 4, find: findDirectHiddenQuad },
  { id: 'groupedTurbot', score: 43, stars: 4, find: findGroupedTurbot },
  { id: 'xyzWing', score: 44, stars: 4, find: findXYZWing },
  { id: 'nakedQuad', score: 50, stars: 4, find: findNakedQuad },
  { id: 'jellyfish', score: 52, stars: 4, find: findJellyfish },
  { id: 'hiddenQuad', score: 54, stars: 4, find: findHiddenQuad },
  // Chains: base score plus lengthIncrement(nodes); the step carries the full score.
  { id: 'xCycle', score: 65, stars: 5, find: findXCycle },
  { id: 'xChain', score: 66, stars: 5, find: findXChain },
  { id: 'aic', score: 70, stars: 5, find: findAIC },
].map(Object.freeze));

export const TECHNIQUE_BY_ID = Object.freeze(Object.fromEntries(TECHNIQUES.map((t) => [t.id, t])));

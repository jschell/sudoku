// Random full grid (engine spec §7.2): randomized backtracking, MRV order, shuffled digits.
import { GEO_9x9 } from './shapes.js';
import { searchSolutions } from './uniqueness.js';

export function fillGrid(rng, geo = GEO_9x9) {
  const grid = searchSolutions(new Uint8Array(geo.cellCount), 1, geo, rng).first;
  if (grid === null) throw new Error('fillGrid: no grid found (engine bug)');
  return grid;
}

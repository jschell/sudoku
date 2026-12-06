// Frozen engine 2 is retained solely to reproduce already-issued generated codes.
import { generate, generateAsync } from './engine/generator.js';
import { generate as legacyGenerate, generateAsync as legacyAsync } from './legacy/engine-v2/generator.js';
import { generate as alignedGenerate, generateAsync as alignedAsync } from './engine-v4/generator.js';
import { ENGINE_VERSION } from './engine-v4/version.js';
export const SUPPORTED_ENGINES = Object.freeze([2, 3, ENGINE_VERSION]);
function select(seed, version) {
  if (!SUPPORTED_ENGINES.includes(version)) throw new RangeError(`unsupported engine ${version}`);
  const coded = /^g(\d+)-/.exec(seed);
  if (coded && Number(coded[1]) !== version) throw new RangeError('seed and engine version disagree');
  return version;
}
export function generateVersion(stars, seed, { engineVersion = ENGINE_VERSION, ...options } = {}) {
  return ({2:legacyGenerate,3:generate,4:alignedGenerate}[select(seed, engineVersion)])(stars, seed, options);
}
export function generateVersionAsync(stars, seed, { engineVersion = ENGINE_VERSION, ...options } = {}) {
  return ({2:legacyAsync,3:generateAsync,4:alignedAsync}[select(seed, engineVersion)])(stars, seed, options);
}

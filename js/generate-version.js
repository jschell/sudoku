// Frozen engine 2 is retained solely to reproduce already-issued generated codes.
import { generate, generateAsync } from './engine/generator.js';
import { generate as legacyGenerate, generateAsync as legacyAsync } from './legacy/engine-v2/generator.js';
import { ENGINE_VERSION } from './engine/version.js';
export const SUPPORTED_ENGINES = Object.freeze([2, ENGINE_VERSION]);
function select(seed, version) {
  if (!SUPPORTED_ENGINES.includes(version)) throw new RangeError(`unsupported engine ${version}`);
  const coded = /^g(\d+)-/.exec(seed);
  if (coded && Number(coded[1]) !== version) throw new RangeError('seed and engine version disagree');
  return version === 2;
}
export function generateVersion(stars, seed, { engineVersion = ENGINE_VERSION, ...options } = {}) {
  return (select(seed, engineVersion) ? legacyGenerate : generate)(stars, seed, options);
}
export function generateVersionAsync(stars, seed, { engineVersion = ENGINE_VERSION, ...options } = {}) {
  return (select(seed, engineVersion) ? legacyAsync : generateAsync)(stars, seed, options);
}

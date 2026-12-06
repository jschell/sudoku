// Parse independent SE solving traces. Names identify observed steps, not a puzzle's only path.
export const SE_RELEASE = 'v1.18.1';
// SE's Turbot option also permits grouped variants; those are screened from recorded traces.
export const SE_PROFILE_MASK = Array.from({ length: 46 }, (_, i) =>
  [1, 4, 10, 12, 14, 15, 16, 18, 19, 20, 21, 22, 25, 27, 28, 39].includes(i + 1) ? '1' : '0').join('');
export const SE_JAR_SHA256 = '37831647bf1727be02c159f25aefd8602918185d79d4aee73472eff40cd6736c';
const supported = new Set(['Hidden Single', 'Naked Single', 'Pointing', 'Claiming',
  'Naked Pair', 'Hidden Pair', 'Naked Triplet', 'Hidden Triplet', 'Naked Quad', 'Hidden Quad',
  'X-Wing', 'Swordfish', 'Jellyfish', 'Skyscraper', '2-String Kite', 'Turbot Fish', 'XY-Wing', 'XYZ-Wing',
  'Forcing Chain', 'Forcing X-Chain', 'Bidirectional X-Cycle', 'Bidirectional Cycle', 'Bidirectional Y-Cycle']);
export function supportedSEFamily(score, name) {
  return score <= 74 && (supported.has(name) || /^(?:2 Strong links|Skyscraper|2-String Kite|Turbot Fish) \d+$/.test(name));
}
export function parseSETraces(text) {
  const records = {}; let steps = [], count = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const parts = line.split('|');
    if (parts[0] === 'STEP') {
      const score = Math.round(Number(parts[1]) * 10), name = parts.slice(2).join('|').split(':')[0];
      if (!Number.isFinite(score) || !name) throw new Error('invalid SE step');
      count++;
      if (!supportedSEFamily(score, name)) steps.push([score, name]);
    } else if (parts[0] === 'FINAL') {
      const [, givens, rating] = parts;
      if (!/^[0-9.]{81}$/.test(givens)) throw new Error('invalid SE final');
      const se = Math.round(Number(rating) * 10);
      if (!(se > 0 && se < 200)) throw new Error(`SE failed to rate ${givens}`);
      records[givens.replace(/0/g, '.')] = { se, steps: count, outsideProfile: [...new Map(steps.map((x) => [JSON.stringify(x), x])).values()] };
      steps = []; count = 0;
    } else throw new Error(`unexpected SE output: ${line.slice(0, 100)}`);
  }
  if (count || steps.length) throw new Error('unfinished SE trace');
  return records;
}

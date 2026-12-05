// Seeded pseudo-random numbers (engine spec §3).
// Changing anything here changes every daily puzzle and generated seed.

const encoder = new TextEncoder();

/** Hash a string (as UTF-8 bytes) to four 32-bit words. */
export function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (const k of encoder.encode(str)) {
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export function seedFromString(str) {
  return cyrb128(String(str));
}

const TWO_32 = 0x100000000;

/** sfc32 generator with helpers. `next()` returns an unsigned 32-bit integer. */
export function sfc32([a, b, c, d]) {
  a |= 0; b |= 0; c |= 0; d |= 0;
  function next() {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  }
  /** Integer in 0..n-1 without modulo bias (rejection sampling). */
  function int(n) {
    if (!Number.isInteger(n) || n < 1 || n > TWO_32) throw new RangeError(`int(n): n must be 1..2^32, got ${n}`);
    const limit = TWO_32 - (TWO_32 % n);
    let x;
    do x = next(); while (x >= limit);
    return x % n;
  }
  /** Fisher–Yates shuffle in place; returns the array. */
  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = int(i + 1);
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }
  return { next, int, shuffle };
}

/** Convenience: generator from a seed string. */
export function rngFromString(str) {
  return sfc32(seedFromString(str));
}

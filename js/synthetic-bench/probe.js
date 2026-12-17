// Fixed-work calibration only: this is not a Wasm Sudoku backend.
// mix(n, seed): repeat n times: seed = ((seed ^ (seed >>> 13)) * 1664525 + 1013904223) mod 2^32.
export const PROBE_VERSION = 'mix32-v1';
export const PROBE_ITERATIONS = 8000000;
export function mixJS(n, seed) {
  for (let i = 0; i < n; i++) seed = (Math.imul(seed ^ (seed >>> 13), 1664525) + 1013904223) | 0;
  return seed;
}
const uleb = n => { const out = []; do { const b = n & 127; n >>>= 7; out.push(b | (n ? 128 : 0)); } while (n); return out; };
const sleb = n => { const out = []; for (;;) { const b = n & 127; n >>= 7; const done = (n === 0 && !(b & 64)) || (n === -1 && (b & 64)); out.push(b | (done ? 0 : 128)); if (done) return out; } };
const section = (id, bytes) => [id, ...uleb(bytes.length), ...bytes];
// Auditable encoding of the loop below, requiring no compiler or runtime dependency.
// (block (loop (br_if 1 (i32.eqz (local.get 0)))
//   (local.set 1 (i32.add (i32.mul (i32.xor (local.get 1)
//     (i32.shr_u (local.get 1) (i32.const 13))) (i32.const 1664525)) (i32.const 1013904223)))
//   (local.set 0 (i32.sub (local.get 0) (i32.const 1))) (br 0))) (local.get 1)
const code = [0, 2, 64, 3, 64, 32, 0, 69, 13, 1,
  32, 1, 32, 1, 65, 13, 118, 115, 65, ...sleb(1664525), 108, 65, ...sleb(1013904223), 106, 33, 1,
  32, 0, 65, 1, 107, 33, 0, 12, 0, 11, 11, 32, 1, 11];
export const PROBE_WASM = new Uint8Array([0,97,115,109,1,0,0,0,
  ...section(1, [1,96,2,127,127,1,127]), ...section(3, [1,0]),
  ...section(7, [1,3,109,105,120,0,0]), ...section(10, [1,...uleb(code.length),...code])]);
export async function probe({ repeats = 5, iterations = PROBE_ITERATIONS } = {}) {
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 30 || !Number.isInteger(iterations) || iterations < 1 || iterations > 100000000) throw RangeError('invalid probe work');
  const start = performance.now();
  const { instance } = await WebAssembly.instantiate(PROBE_WASM);
  const compileMs = performance.now() - start;
  const run = (fn) => {
    const samples = []; let checksum;
    for (let i = -2; i < repeats; i++) {
      const t = performance.now(); checksum = fn(iterations, 123456789); const ms = performance.now() - t;
      if (i >= 0) samples.push(ms);
    }
    return { samplesMs: samples, medianMs: [...samples].sort((a,b)=>a-b)[Math.floor(samples.length/2)], checksum };
  };
  const js = run(mixJS), wasm = run(instance.exports.mix);
  if (js.checksum !== wasm.checksum) throw Error('calibration JS/Wasm checksum mismatch');
  const wasmSha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',PROBE_WASM))].map(x=>x.toString(16).padStart(2,'0')).join('');
  return { wasmSha256, version: PROBE_VERSION, iterations, repeats, compileMs, js, wasm };
}

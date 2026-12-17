# Experimental Wasm generation prototype

This implements the first bounded kernel from the [Wasm plan](wasm-implementation-plan.md). It is an opt-in diagnostic, not an adopted production engine. Normal games, generated codes, difficulty grading, saves and library selection keep their existing JavaScript paths.

## What runs in Wasm

`wasm/sudoku-core` is a dependency-free Rust port of the standard 9×9 capped uniqueness solver and first-solution search. It exposes a small ABI without WASI or host imports. `js/wasm/solver.js` validates inputs, geometry, binary digest and ABI before use. The experimental adapter rejects other shapes; existing general-purpose JS APIs retain their coverage.

`js/experimental/generator.js` preserves engine-4 PRNG, traversal and output semantics under a fixed attempt budget. Its `wasm-uniqueness` backend replaces only the uniqueness calls made while removing clues. Grid filling and human difficulty grading, including the grader's own uniqueness proof, remain JavaScript. Diagnostic exports identify this as a hybrid. It is not a complete Rust generator or Wasm grader.

The asset is 6,022 bytes, ABI 1, with fixed 256 KiB linear memory. Fixed memory describes this kernel's linear memory, not the total browser/worker peak. Build identity is in `js/wasm/sudoku-core-v1.json`.

## Build and verify

End users open the deployed GitHub Pages benchmark; compilation is a maintainer task only.

```sh
# Install Rust using rustup, then the exact compiler and target:
rustup toolchain install 1.85.1 --profile minimal --target wasm32-unknown-unknown
npm run build:wasm
npm run check:wasm
node tools/build-wasm.mjs --verify-build
```

The toolchain, Cargo lockfile, source and build recipe are hashed in the manifest. `--check` verifies committed assets with Node alone. `--verify-build` rebuilds and fails if it differs from the committed bytes. CI runs both verification and a pinned-toolchain rebuild. No runtime CDN or compilation service is used.

The static-site builder copies the binary, manifest and glue into the same content-versioned offline release. The service worker update flow still applies: existing tabs can retain an older installed release until updated.

## Paired measurement

The synthetic benchmark offers an optional paired generation comparison. Existing quick/full JS-only runs remain available. Counting, grading and baseline worker-start checks remain JS; the paired option adds the matching hybrid generation trial for each existing generation seed.

Paired quick schedules 162 recorded checks; paired full schedules 1,926, including 400 generation trials and 400 separately recorded backend initializations. JS-only totals stay 150 and 1,326.

Each pair runs sequentially with balanced JS-first/Wasm-first ordering. Separate workers preserve hard parent-side termination. The report keeps backend, pair/order, binary identity, initialization time, worker compute time, full request elapsed time, timeouts and errors. Missing/corrupt Wasm is an explicit unsuccessful measurement, never JS relabeled as Wasm. Stop or hiding the page cancels the current worker and leaves partial results downloadable.

Initialization includes local asset fetch/validation/compile; source hashing primes the assets first, so it is not a cold-network download measurement. Inspect asset bytes separately. Generation still uses the frozen eight-second wall budget. A faster backend may complete more search work before the deadline, so compare fixed-attempt results for exact deterministic equivalence and wall-budget trials for performance and success rate.

```sh
npm run bench:wasm
npm run profile:generation
```

The Node paired command defaults to two maximum attempts per seed plus an eight-second time limit; an `attempts` outcome means the fixed work budget was exhausted, not a timeout. Use its exported policy when comparing results. It runs synchronously without browser worker timing, so it is developer evidence only.

Phase profiling is separate from the uninstrumented paired benchmark. Its fill/uniqueness/grade buckets include profiling overhead, and the grade bucket includes JS grading's internal uniqueness checks. It attributes work; it is not physical-device adoption evidence.

## Evidence and remaining work

- Differential capped count/first-solution tests compare against JS and an independent reference counter.
- Fixed-attempt generation tests compare the original engine-4, experimental JS and hybrid paths, including Unicode seeds, asynchronous checkpoints and both symmetries.
- Existing pack/reproduction tests remain required. No published engine source or pack is changed.
- Initial four-cell profiling shows grading dominates most sampled workloads. Wasm uniqueness alone has mixed timing; there is no established end-to-end speedup.
- The uploaded full phone run provides a JS baseline (195/200 generation successes under its eight-second budget), not a Wasm comparison or exact-model attestation.

Next: run paired measurements on physical iPhone, iPad and desktop, review all four level/symmetry cells and initialization/failure costs, then choose grading kernels using profile evidence. Full grading/generation ports, production routing and adoption gates remain pending. The thresholds in the implementation plan have not been met or relaxed.

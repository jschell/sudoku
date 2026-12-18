# Experimental Wasm generation prototype

This implements the first bounded kernel from the [Wasm plan](wasm-implementation-plan.md). It is an opt-in diagnostic, not an adopted production engine. Normal games, generated codes, difficulty grading, saves and library selection keep their existing JavaScript paths.

## What runs in Wasm

`wasm/sudoku-core` is a dependency-free Rust port of the standard 9×9 capped uniqueness solver and first-solution search. It exposes a small ABI without WASI or host imports. `js/wasm/solver.js` validates inputs, geometry, binary digest and ABI before use. The experimental adapter rejects other shapes; existing general-purpose JS APIs retain their coverage.

`js/experimental/generator.js` preserves engine-4 PRNG, traversal and output semantics under a fixed attempt budget. Its `wasm-uniqueness` backend replaces only the uniqueness calls made while removing clues. Grid filling and human difficulty grading, including the grader's own uniqueness proof, remain JavaScript. Diagnostic exports identify this as a hybrid. It is not a complete Rust generator or Wasm grader.

The optimized asset is 6,949 bytes, ABI 1, with fixed 256 KiB linear memory. Fixed memory describes this kernel's linear memory, not the total browser/worker peak. Build identity is in `js/wasm/sudoku-core-v1.json`.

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

The synthetic benchmark Backend selector supports JavaScript only, Wasm uniqueness hybrid only, and Compare both. Test scope selects generation-only or the complete suite. Existing quick/full JS-only runs remain available. Counting, grading and baseline worker-start checks remain JS; the paired option adds the matching hybrid generation trial for each existing generation seed.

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
- The initial paired phone run measured about a 10% median reduction among common-success pairs with the previous 6,022-byte kernel. A subsequent optimized, uninstrumented Full phone run measured a 12.12% median reduction across 194 common-success pairs and 198/200 hybrid successes. These are separate sessions, not an isolated causal estimate of the kernel change. See [the next-revision evidence and plan](benchmark-next-revision-plan.md#4-evidence-that-determines-priority) and [the earlier investigation](../calibration/wasm-performance-investigation.md).
- The original uploaded JS-only phone baseline had 195/200 generation successes under its eight-second budget. Later paired/profiling reports provide additional evidence; none attest the exact hardware model.

Backend/scope controls and scheduler comparisons are implemented. [Full phone evidence](scheduler-full-phone-results-2026-12-17.md) supports retaining message tasks; [the next implementation plan](scheduler-adoption-grading-plan.md) records JS worker integration, user-reported phone lifecycle passes (2026-12-18) and a mixed-results grading study. Wasm gameplay routing and a production grading port remain deferred; original adoption thresholds have not been relaxed.


## Optional phone diagnostics

Open the benchmark's **Advanced diagnostics** controls and enable diagnostic profiling for a separate attribution run. Select Backend → Compare both to profile both backends. Profiling is independent of backend, scope and worker lifecycle. Normal uninstrumented runs remain the performance comparator; diagnostics include observer overhead and are labeled accordingly in the report.

The generator exports phase calls/time, grading finder calls/time/hits/null returns/thrown calls, and yield count/awaited wait time. Wait time is wall time spent awaiting a scheduling task, not CPU execution. The existing `computeMs` worker field also measures wall time and includes awaited scheduling. Phase and grading-detail timings overlap: finder time is inside grade time, so do not add them together. Unattributed time includes surrounding orchestration, bookkeeping and observer overhead; it is not a separate CPU measurement. A thrown finder can reflect a budget abort rather than an incorrect deduction.

Diagnostic initialization separates worker readiness, module import/factory work and, for Wasm, manifest/binary loading, hashing, compilation and instantiation. Cached assets are primed by source hashing, so these are not cold-network measurements. Failed initialization retains its error and available outer timing rather than inventing missing subphase measurements.

The optional reused-worker setting works with or without profiling and keeps one worker per backend and runs requests sequentially. Initialization rows explicitly distinguish first initialization from reuse; the original factory profile is not charged repeatedly to reused requests. A reused worker is not proof the browser reached its top optimization tier. Default runs continue to create fresh generation workers.

Diagnostic JS-only schedules 154 checks in Quick or 1,526 in Full. Diagnostic paired totals stay 162 and 1,926, respectively. Missing device identity still never blocks a supported run. No scheduler policy, frozen engine, grading technique or default gameplay backend changes in this update.


## Visible diagnostic identity

The version panel at the top of diagnostics shows the diagnostic UI release (initially 1.0.0), the content build ID, bundled kernel ABI/bytes/full SHA-256, the kernel actually initialized by a successful Wasm request, and the controlling service worker's cache build. An unused Wasm backend says **Not loaded**. These observations are exported together under `diagnosticRelease`; legacy reports without that field are unversioned diagnostics.

Build IDs are deterministic hashes of the source release payload, the build recipe and the service-worker template, computed before stamping their generated identifiers. The HTML, executed release module, generated `release.json` and offline cache share this ID. They are content identities, not Git commit SHAs or hardware attestations. Raw unbuilt source says **development** rather than inventing a production build ID.

The automatic update check reads the deployed `release.json` with `cache: no-store`, which the existing service worker passes through to the network. It compares the reported build; a different hash means a different deployment, not a numeric ordering of hashes. Offline, unavailable, unchecked and mismatched states are explicit and never block measurements. Update checks are aborted during measurements; the manual check button becomes available afterwards. No update is activated and no saved data is cleared by this page. Open Sudoku and use its normal update flow, then reopen diagnostics.

Settings has a visible **Performance diagnostics** link outside the Advanced controls. Page/script/cache mismatches and loaded-kernel mismatches are shown so cached releases can be distinguished without inspecting JSON. The loaded-kernel hash is observed from the actual backend initialization; bundled metadata alone is not labeled as an executed kernel.


## Backend/scope revision (diagnostics 1.1.0)

Defaults remain JavaScript, complete suite, Quick, profiling off and fresh workers. Generation-only runs execute the requested four or 200 generation trials per backend with preparation checks; they omit standalone count/grade/start checks and calibration probes. JS-only generation can run without WebAssembly. The Wasm hybrid still uses JS for filling and grading; complete-suite count/grade checks remain JS regardless of generation backend. Wasm failures never silently run JS.

Quick/Full generation-only totals are 8/400 for a single backend or 16/800 for paired runs, including preparation. Existing JS complete-suite default totals remain 150/1,326. Single-backend reports intentionally omit generationPairs. New exports add configurationVersion 2, immutable configuration, and explicit generation policy while retaining legacy fields. Missing/omitted calibration is labeled unavailable/not-requested, never measured.

Downloads identify the recorded backend/workload and UTC run start, for example `sudoku-device-benchmark-wasm-full-20261217T225500Z.json`. A legacy missing/invalid run timestamp uses an explicitly recorded download-time fallback. Changing controls after a run does not change its filename identity.

`npm run bench:wasm -- --backend=wasm-uniqueness --scope=generation` runs developer generation measurements; `npm run bench:synthetic -- --backend=paired --scope=generation` applies browser slowdown scenarios. The latter retains mandatory slowdown-verification probes outside generation timing; its scope describes measured tasks. Node generation benchmarks have no browser worker lifecycle or parent hard watchdog.


## Scheduler experiments (diagnostics 1.2.0)

Advanced diagnostics includes an experimental scheduler selector independent of profiling and backend. **Current timer checkpoints** remains the default and yields every four generator steps. **Message tasks** yields after approximately 8 ms of observed work using MessageChannel; an individual finder can exceed that soft interval. **Bounded synchronous worker** omits cooperative task yields, relying on the existing parent termination/watchdog and internal monotonic checks. The eight-second generation budget is unchanged.

Unsupported message scheduling records unavailable work; no timer fallback is mislabeled as a message-policy result. Ports close on completion/error; terminating a worker destroys its task resources. Requested and effective scheduler descriptors are exported per generation, and the canonical configuration records policy and chunk target. No frozen production engine is edited. Current JS gameplay workers now use the shared message scheduler through the existing every-four-checkpoints hook; compatibility fallback is explicit in worker replies. This is separate from diagnostic selection, whose default remains the timer baseline.

Use an uninstrumented paired generation-only run with identical policy on both backends for timing; use a separate diagnostic run for actual yielded wait and finder attribution. Compare baseline and candidate scheduling with the same seeds, worker lifecycle and recorded phone conditions. Changed scheduling may change search completed before a wall deadline, so deterministic equivalence is checked separately with fixed work budgets. The [Full comparison](scheduler-full-phone-results-2026-12-17.md) established a large message-task improvement in that session; it does not independently measure the slightly coarser production adapter or itself establish physical Stop/UI responsiveness; the separate requested phone functional checks were reported passed on 2026-12-18. The original adoption gate is unchanged.

CLI examples: `npm run bench:wasm -- --scheduler=message-chunks --backend=paired` and `npm run bench:synthetic -- --scope=generation --backend=paired --scheduler=sync`. Node generation defaults to synchronous execution as before; it remains developer evidence without browser parent hard termination.


## Production JS scheduling and isolated grading follow-up

[PR #55](https://github.com/jschell/sudoku/pull/55) integrates MessageChannel scheduling in current JS generation workers, with an 8 ms soft work target and recorded timer fallback if channels cannot initialize. Legacy engine replay and direct generation APIs retain their paths; all pinned engine-4 source hashes remain intact. Foreground code generation and optional filling stop on hide/page exit, with parent hard termination/recreation still authoritative. Wasm remains diagnostic-only.

[PR #56](https://github.com/jschell/sudoku/pull/56) adds an isolated grader that shares digit graphs across strong-link searches within an unchanged step. Full trace/proof parity passes, but three developer processes showed mixed overall grading changes (+7.59%, +6.18%, −1.42%). The [retained study](grading-graph-study.md) supports keeping production grading unchanged. Run `node tools/bench-grading.mjs --sample=development --repeats=3 --out=new-study.json` for balanced developer evaluation; this is not phone generation evidence. The [implementation ledger](scheduler-adoption-grading-plan.md) gives the next allocation/traversal target and verification requirements.


## Ordered scratch traversal and phone grading comparison (diagnostics 1.3.0)

The [scratch study](scratch-grading-study.md) follows the mixed-results graph-cache control. Three developer processes measured 22.60–29.66% lower total grading time versus reference and 17.52–25.18% versus Set, with exact complete-result parity. These are standalone developer grading results; all timing rows and limitations are retained. Production grading and Wasm routing remain unchanged.

Open [Grading comparison](https://jschell.github.io/sudoku/grading-bench.html), or its link in Advanced diagnostics. Run Quick then Full using the [phone runbook](phone-grading-runbook.md); all three JavaScript paths run automatically in balanced order, with progress/Stop/hide behavior and partial ISO-timestamped downloads. Quick has 72 checks; Full has 1,092. Warmups are exported separately, result hashes are checked outside the grading clock, and source/corpus/release identities are recorded. Phone results and a subsequent end-to-end/adoption review remain necessary before any production grading change.

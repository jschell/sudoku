# Benchmark controls and scheduling: implementation handoff

Status: ready for implementation; no stages below have been implemented by this planning change.
Updated: 2026-12-17 (America/Los_Angeles).
Baseline main: `f4d4835dd592c51adf6712ab8fc07edfcf2cbcab` (PR #49).
Progress and next action: [benchmark-progress.md](benchmark-progress.md).

## 1. Goal and boundaries

Let a phone user run JavaScript generation only, Wasm-hybrid generation only, or a paired comparison; select generation-only versus the complete suite; independently select Quick/Full, profiling, and fresh/reused workers. Then compare scheduler implementations against the measured timer-wait bottleneck.

The Wasm option is **Wasm uniqueness hybrid**, not an all-Wasm generator: only clue-removal uniqueness runs in Rust/Wasm. Filling, human difficulty grading and its own uniqueness proof stay JavaScript. Standalone counting/grading checks in the complete suite also remain JS. Never label these as Wasm grading or silently substitute JS after Wasm failure.

This work changes the experimental benchmark first. Preserve vanilla JS, GitHub Pages, offline operation, optional metadata, prebuilt gameplay defaults, saves, packs, published engine/code reproduction and the eight-second generation budget. Do not edit frozen production engine implementations to optimize experiments. GPU/model detection, a complete Wasm grader/generator, production activation, extra difficulty techniques and changed puzzle acceptance policy are outside this plan.

## 2. Start here in a fresh session

1. Read this file, the progress ledger, [prototype guide](wasm-prototype.md), [benchmark guide](synthetic-benchmark.md), [investigation](../calibration/wasm-performance-investigation.md) and [original Wasm plan](wasm-implementation-plan.md). The original plan retains correctness/adoption gates.
2. Fetch current `main`, inspect status and any `AGENTS.md`, compare with the baseline above, and check open PRs before creating a feature branch. Preserve other contributors' work.
3. Read the files mapped below. Confirm the current binary identity, corpus identity and release badge. A previously installed PWA can still serve older files.
4. Start B1 in the ledger. This handoff authorizes planning only; a later instruction to implement should advance the stages. Earlier session preference was to merge completed implementation PRs by default after required checks pass; respect any newer instruction.
5. After each stage, update the ledger with commit/PR, exact tests, remaining limitations and a concrete next action. A new session must not need the previous chat.

| File | Responsibility / intended change |
| --- | --- |
| `synthetic-bench.html` | Replace comparison checkbox with Backend; add Test scope; retain workload and diagnostic controls |
| `js/synthetic-bench/core.js` | Canonical configuration, task matrix, planned totals, summaries and pair grouping |
| `js/synthetic-bench/client.js` | Sequential execution, worker lifecycle, initialization accounting, Stop/deadline cleanup |
| `js/synthetic-bench/worker.js` | Requested backend initialization and actual backend/policy reporting |
| `js/synthetic-bench/page.js` | UI state, immutable run configuration, progress, exports and download naming |
| `js/experimental/generator.js` | Isolated generation implementation; scheduler injection/checkpoints; normal and profiled execution |
| `js/experimental/grader.js`, `profile.js` | Diagnostic full-trace-preserving grader and nested attribution |
| `js/wasm/solver.js`, `js/wasm/sudoku-core-v1.{wasm,json}` | Validated backend and initialization metadata; no kernel rewrite required initially |
| `wasm/sudoku-core/`, `tools/build-wasm.mjs` | Pinned Rust source/build, artifact/source verification |
| `js/synthetic-bench/release*.js`, `tools/build-site.mjs` | Visible UI/build/kernel/cache identity and coherent offline packaging |
| `tools/bench-wasm.mjs`, `tools/profile-generation.mjs` | Developer CLI and diagnostic experiments; keep selection semantics aligned where applicable |
| `tools/bench-synthetic.mjs`, `.github/workflows/synthetic-bench.yml` | Existing slowdown tooling; preserve legacy defaults/API callers |
| `test/{synthetic-bench,wasm-paired,wasm-generation,experimental-grading-profile,wasm-release}.test.mjs` | Planning/accounting, parity, diagnostic and release tests |
| `browser-tests/synthetic-bench.spec.mjs` | Browser UI, backend failures, Stop/watchdog, reuse, offline and version coverage |
| `index.html` | Existing Settings → Performance diagnostics link; retain discoverability |

## 3. What exists now

Merged foundations: [PR #45](https://github.com/jschell/sudoku/pull/45) synthetic harness; [#46](https://github.com/jschell/sudoku/pull/46) detection/progress; [#47](https://github.com/jschell/sudoku/pull/47) initial Rust kernel and paired generation; [#48](https://github.com/jschell/sudoku/pull/48) optimized peer/unit tables and profiling; [#49](https://github.com/jschell/sudoku/pull/49) version display and Settings link.

Current UI has a paired-comparison checkbox, Quick/Full, optional diagnostic profiling, and worker reuse restricted to diagnostics. There is no Wasm-only selection or generation-only scope yet. All manual identity fields remain optional. Stop, hiding/leaving, worker deadlines, partial download, backend initialization failures and source/binary identities already exist.

Current default JS complete-suite totals are Quick 150 and Full 1,326. Paired totals are 162 and 1,926. Diagnostic JS-only has 154 and 1,526 because backend preparation is separately recorded. Profile aggregation accounts for observed/unobserved trials, null finder results and thrown calls. Do not lose these behaviors.

The optimized kernel is ABI 1, 6,949 bytes, fixed 256 KiB linear memory, SHA-256 `e1d033938153adfa2b242b66202033f6327a3530a4c3d1d7a5e36187f2feb6ce`. Its earlier 6,022-byte predecessor starts `c3d2ff`. Rust is pinned to 1.85.1 with no WASI/host imports. Kernel memory is not total browser peak memory.

Diagnostics release 1.0.0 shows page/script build IDs, bundled and actual loaded kernel, controlling cache, and server-reported build. Build IDs are deterministic content hashes, not commit SHAs. Preserve these markers in UI/exports and bump the diagnostic UI version for the new control/schema revision.

## 4. Evidence that determines priority

These are uploaded phone observations, not exact-model attestation. The browser reported iPhone/Safari 27.2, standard SE-compatible display, and hid the actual OS version. Both reports below used build `f0748eb412f1`, optimized kernel above, corpus `d4c4703bbb933c1dafc0a7c86aea00c102370a61ed6277df222997ad9f4816fb`, and source digest `154a56c92efc41a61ceeb3802b92d8448d23a6c7bc56ef660d0d368a5187b76e`.

| Artifact | Configuration | Verified result |
| --- | --- | --- |
| `sudoku-device-benchmark 7.json` | Quick, paired, profiling on, fresh workers | 162/162 OK; all four pairs identical; complete phase/finder/yield observations |
| `sudoku-device-benchmark 8.json` | Full, paired, profiling off, fresh workers | 1,926 checks completed; JS 194/200 and hybrid 198/200 generation successes; remaining eight rows were timeouts; all 194 common-success pairs identical |

Raw file SHA-256:

- Report 7: `a581b692b4c0d77e5c873e13298bfc484984bb42c14d224c03b8c95f31dfc58d`.
- Report 8: `3d9aa0ef6a1da03268492465a89c392ac30be0ede35b2b147aa5d3c6f557f4c0`.

Raw user exports were supplied in chat and are **not committed**. Session scratch paths may disappear. If originals are unavailable, treat this section as historical summarized evidence and collect new exports; do not fabricate raw observations or claim a fresh reanalysis. Do not commit crash contents or private hardware identifiers.

Report 7 aggregates four generation trials per backend:

| Wall-time component | JS | Wasm hybrid |
| --- | ---: | ---: |
| Fill | 55 ms | 79 ms |
| Clue-removal uniqueness | 1,197 ms | 150 ms |
| Grading | 1,881 ms | 2,187 ms |
| Awaited yields | 3,025 ms | 3,030 ms |
| Other/instrumentation | 21 ms | 24 ms |
| Generation result elapsed | 6,179 ms | 5,470 ms |

Both made 645 yields, averaging about 4.7 ms. Awaited scheduling occupied 49% of JS and 55% of hybrid time. Finder details are nested inside grade time: strongLinks3/4/5 totaled 572 ms JS and 601 ms hybrid. Do not add nested finder time to grade time again. `computeMs` also measures worker wall time, including awaited yields; it is not CPU time.

Report 8's 194 common-success pairs had median elapsed reduction 12.12% (187 favored hybrid). JS-first median was 11.86%, hybrid-first 12.75%. All 392 successful generated outputs were independently checked for valid solutions and uniqueness.

| Full cell, 50 trials/backend | JS/hybrid successes | Median JS/hybrid | All-attempt p95 JS/hybrid |
| --- | --- | --- | --- |
| Expert rotational | 50/50, 50/50 | 1,462 / 1,390 ms | 7,468 / 6,281 ms |
| Expert no symmetry | 47/50, 48/50 | 2,255 / 1,992 ms | 8,003 / 7,836 ms |
| Master rotational | 48/50, 50/50 | 1,428 / 1,295 ms | 7,896 / 6,599 ms |
| Master no symmetry | 49/50, 50/50 | 1,590 / 1,325 ms | 6,518 / 5,285 ms |

Eight-second timeouts censor tails. Common-success ratios must accompany all-attempt distributions and failure counts. Four instrumented fixtures cannot forecast Full p95 or certify adoption. The current 99% hybrid success leaves only one percentage point of possible success improvement on this corpus; emphasize latency.

**Next optimization target: scheduling.** Removing 50% or 75% of the measured 3.03 s wait would conditionally save about 28% or 42% of this diagnostic sample's generation time if everything else stayed constant. These are opportunity calculations, not promised phone gains. A working scheduler target is at least 20% lower generation latency, but this does not replace the original production adoption gate (at least 30% and 250 ms p95 improvement on the designated workload, or its prespecified non-ceiling success criterion).

## 5. Agreed controls and report contract

### Backend and scope

Replace the checkbox with one Backend selector; never retain contradictory selectors.

| UI label | Canonical value | Generation |
| --- | --- | --- |
| JavaScript only | `js` | JS baseline |
| Wasm uniqueness hybrid only | `wasm-uniqueness` | Wasm clue-removal uniqueness, JS fill/grade |
| Compare both | `paired` | Same seeds, sequential, balanced alternating backend order |

Test scope: `generation` (only generation and its backend preparation) or `suite` (existing standalone JS count/grade/start checks plus selected generation). Explain the JS baseline checks when suite + Wasm is selected. Generation-only avoids those standalone checks; its hybrid still uses JS internally.

Quick/Full retain the frozen four level/symmetry cells and seed prefix: Quick one seed/cell (four trials per backend), Full 50/cell (200 per backend). Keep corpus, PRNG, expertHardSteps=1, mutations=3, symmetry rules and eight-second budget unchanged.

Profiling and worker policy (`fresh` / `reuse-per-backend`) are independent. Permit reused workers with profiling off so warm performance can be measured without instrumentation. Label cold/fresh versus reused trials; keep one instance per actual backend and never run CPU trials concurrently. Clear per-run diagnostic counters; preserve scratch-state correctness.

Default UI retains current behavior: JS, complete suite, Quick, profiling off, fresh workers. Generation-only is the recommended investigation scope, not a silent default change. Missing model/OS/artifact answers never block supported measurements.

### Planning, totals and compatibility

Use one normalized immutable run configuration and task builder shared by UI counts, execution and tests. Keep existing absent-options callers and the `pairedGeneration` compatibility adapter working. Reject conflicting legacy/new options explicitly rather than choosing silently. New generation rows always state the actual backend.

Generation-only records one preparation check and one generation row per requested trial, even if the preparation is a reused-instance check. Do not schedule standalone cold-count, count/grade or their warmups. It does not run unrelated calibration probes by default; source/kernel identity still applies. If optional probes are retained, make them explicit outside timed generation and record them in policy. Mark omitted calibration as not requested; never claim a measured probe or feed such a report into an SE calibration importer that requires compatible worker probes. Derive required APIs from the requested operations: JS generation-only must not require Wasm merely for an omitted probe. Unsupported selected Wasm work must be reported explicitly without silently substituting JS or preventing supported JS trials.

| Configuration | Quick recorded checks | Full recorded checks |
| --- | ---: | ---: |
| Existing JS suite, fresh, unprofiled | 150 | 1,326 |
| JS suite needing explicit backend preparation (profiling, reuse or candidate scheduler) | 154 | 1,526 |
| Wasm-only suite | 154 | 1,526 |
| Paired suite | 162 | 1,926 |
| Generation-only, single backend | 8 | 400 |
| Generation-only, paired | 16 | 800 |

These totals include initialization rows, not just generation trials. Derive totals from tasks; do not scatter constants. Show Generation 0/200 separately from preparation and overall checks. A high check percentage is not a time estimate. Warm reuse does not duplicate original initialization cost; distinguish original factory metadata from each current request's timing.

Keep export `format:1` for additive compatibility and introduce a canonical configuration version (proposed `configurationVersion:2`). Store immutable backend selection, scope, workload, profiling, worker policy, requested/effective scheduler and all search/deadline parameters. Retain legacy fields for existing readers and document their limited meaning; canonical configuration governs new runs. Preserve source/corpus/binary/release identities, observed versus declared device metadata, partial results, Stop reason and unavailable values.

Record requested and actual backends and policies. Wasm failure is `unavailable`/error, never JS fallback labeled Wasm. Single-backend mode intentionally has no paired comparison; do not report the unrequested peer as a failed or incomplete trial. Failed/watchdog profiles remain explicitly unobserved, not zero-cost. Successful-only metrics never hide failures or all-attempt distributions.

### Download filenames: issue #50

Implement [#50](https://github.com/jschell/sudoku/issues/50) in this next revision. Use the **report's** backend and Quick/Full setting, not mutable current controls, plus its UTC run-start time in ISO 8601 basic format:

- `sudoku-device-benchmark-js-quick-20261217T225500Z.json`
- `sudoku-device-benchmark-wasm-full-20261217T225500Z.json`
- `sudoku-device-benchmark-paired-full-20261217T225500Z.json`

Map `wasm` filename token to canonical `wasm-uniqueness`; retain `.json`, avoid colons, and support partial runs. Record whether a timestamp is the run start or an explicit download-time fallback when processing a legacy report. Include scope/profiling/worker policy inside JSON; additional filename tokens are optional, not required here. Do not clear stored games or change the document payload solely to rename a download. Close #50 only after its acceptance tests and implementation merge.

## 6. Implementation stages and acceptance

### B1 — Canonical configuration, backend/scope controls

Implement selectors and normalized configuration; generalize task planning, worker dispatch and summaries; align CLI options where applicable (`--backend=js|wasm-uniqueness|paired`, `--scope=generation|suite`). Preserve legacy callers and all default totals. Add generation-only source/probe policy, correct labels and dynamic progress. Enable fresh/reused selection independently of profiling.

Acceptance: unit-plan all 48 combinations of 3 backends × 2 scopes × 2 workloads × 2 profile settings × 2 worker policies without running every Full matrix in CI. Verify exact seeds/order, counts, independent controls, no unintended backend work and legacy totals. Browser-test primary Quick backend/scope combinations, profile separation, reused-state correctness and initialization failures. Keep source identity capable of hashing optional binary failures without preventing a JS run.

### B2 — Exports, filenames, discoverability and release coherence

Implement canonical/legacy report fields and filename helper; preserve actual loaded kernel and page/script/cache identities. Keep Settings link, no-store version checking and stale-HTML fallback. Explain hybrid/scope semantics beside controls. Add any new JS assets to coherent offline packaging via existing builder.

Acceptance: filename tests cover JS/Wasm/paired, Quick/Full, partial reports, changed UI after a run, UTC conversion and missing/invalid legacy timestamps. Export explicitly identifies intentionally omitted peers, diagnostic overhead and unavailable metrics. Confirm offline generation and downloads after restart for both selected backends and both scopes. Verify old cached UI cannot claim a newer build; never force updates during active tests.

### B3 — Isolated scheduler experiment

Add an experimental scheduling strategy boundary without changing frozen engine files. Retain the current `setTimeout(0)` every-four-checkpoints policy as named baseline. Candidates:

1. Time-budgeted chunks with explicitly recorded parameters (initial experiments around 8–16 ms of observed work), yielding through worker message tasks rather than repeated nested timers.
2. A MessageChannel-based task yield; optionally `scheduler.yield()` only when feature-detected and separately identified. Do not assume Safari support or a guaranteed zero-delay message schedule.
3. Bounded synchronous worker execution as an experimental reference for removable waiting, with parent termination. It cannot process cooperative Stop messages while running.

Do not replace yields with Promise.resolve() and claim cooperative cancellation: microtask continuation is not a macrotask message-processing guarantee. An individual grader call can exceed a chosen chunk interval; never describe the interval as a hard CPU-slice bound. Preserve monotonic deadline checks and parent watchdogs. Close message ports, timers and worker maps on completion, error, hide or cancellation. Unsupported strategies must be disabled or explicitly unavailable; any intentional fallback must record actual policy and remain outside the requested candidate's performance group.

Apply the same effective scheduler to JS and hybrid within each comparison. Keep scheduler parameters separate from backend selection. Record yield count/wait, preparation, execution and total request time; instrumented attribution stays separate from performance acceptance. Do not combine scheduler, worker-lifecycle and algorithm changes into one causal claim.

Acceptance: fixed-work outputs, attempts and grades match the baseline, including Unicode seeds, both symmetries, all levels and repeated instance reuse. Test Stop while computation is busy, hide/page exit, hard deadline, stale replies, dead-worker recreation, unsupported API, port cleanup, errors and partial export. Browser-check UI input/progress responsiveness. CI timing is informational, not a millisecond performance gate. Published codes/packs/saves must remain unchanged.

### B4 — Phone comparison and decision

First use Quick generation-only diagnostics to confirm effective scheduler, real waited time and no errors. Compare fresh and reused workers as separate experiments. Then collect uninstrumented Full paired baseline/candidate runs on the same phone under recorded comparable conditions; balance scheduling-run order or repeat when practical. Freeze the chosen candidate and comparison protocol before final measurement, not after seeing favorable seeds. Keep all 50 seeds per cell; do not drop hard cases.

Report each cell's median/p95/max, initialization versus execution/end-to-end timing, all-attempt and successful-only distributions, every failure and paired correctness. Record browser/release/kernel/source identities, cache state, worker policy, ordering and declared conditions such as charging/Low Power Mode; unknown thermal or battery state stays unknown. Do not infer hardware model or CPU throttling solely from timing.

Decide retain/revise/defer based on measured latency, actual waiting removed and correctness/responsiveness. Preserve negative results. A ≥20% generation improvement is a useful experimental target, not a guarantee or permission to lower the original adoption gate. The current ceiling corpus cannot demonstrate a ten-percentage-point success improvement. Keep production activation a separate reviewed decision.

### B5 — Next grading target, only after B4 attribution

If grading becomes dominant, profile complete strong-link searches (3/4/5) and shared graph construction on the phone. Consider compact representations, safe scratch reuse and caches bound to the exact values/candidates/geometry state. Compare equivalent optimized JS with Wasm so algorithm/data-layout benefits are not mislabeled as language gains.

A port should cross the host boundary for a complete search, return ordered validated deductions, preserve exact technique selection/ties, score, placements/eliminations, pattern metadata, uniqueness proof and full grade trace. Unsuccessful searches matter; do not skip finders because the current sample had zero hits. A broader grading/generation rewrite needs a separate estimate and the original rating/versioning gates.

## 7. Required verification and delivery

```sh
npm run check
npm run check:wasm
npm test
npm run calibrate
npm run verify-pack
npm ci
npx playwright install --with-deps chromium webkit
npm run test:browser
node tools/build-site.mjs _site
```

`npm run ci` combines engine guardrails, Wasm identity, unit tests, calibration and pack verification. Run relevant targeted tests during development, then required checks before merge. Node 22/24/26 and Chromium/WebKit CI supplement physical testing; shared-runner timing does not certify phone speed. If local browser installation is unavailable, use CI and record that limitation. Do not claim local browser testing ran.

Only kernel changes require rebuilding with Rust 1.85.1 and `node tools/build-wasm.mjs --verify-build`; UI/scheduler-only changes must retain the existing binary digest. The site build must stamp a coherent release/cache ID and include new assets offline.

Deliver in reviewable stages with PR descriptions stating behavior, validation and limitations. After checks, merge under the user's default-merge preference, inspect deployment status and distinguish queued deployment from a verified live release. Update the progress ledger, prototype/benchmark guides and README entry. Do not start another optimization stage without recording the preceding result and next concrete action.

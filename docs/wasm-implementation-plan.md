# WebAssembly implementation plan

Date: 2026-12-16 (America/Los_Angeles).
Status: initial synthetic harness and experimental Wasm uniqueness-backed generation prototype implemented. See [prototype scope and usage](wasm-prototype.md). Production remains JavaScript; no adoption claim.
Reviewed main: `9c21c7acd832d5565403b854b51d98d6ea67b1d4`.
Baseline: app 0.20.0; current generated/import grading engine 4; frozen older engines and all published puzzle identities retained.

## Objective and expected benefit

Evaluate a small Wasm engine for faster optional on-device generation, advanced grading and repeated uniqueness checks. Keep the installable, offline, account-free, static application and the prebuilt-library default.

This is a performance plan, not a claim that Wasm improves ordinary board input, menus, printing, save recovery, lesson quality or difficulty accuracy. Existing workers already isolate expensive operations. Normal games use prebuilt content and must never wait for generation. Do not displace outstanding [human acceptance](gameplay-human-acceptance.md) or gameplay work with an unmeasured rewrite.

Adopt only after equivalence, complete-workload timing, offline/cancellation and physical-device gates pass. PWA support already exists here; this work integrates an optional engine into its existing asset lifecycle.

## Repository-grounded opportunities

| Component | Current behavior | Proposed treatment |
| --- | --- | --- |
| [engine-v4/generator.js](../js/engine-v4/generator.js) | Fresh solution, clue removal, repeated uniqueness checks, grading and neighboring masks | Main end-to-end performance target |
| [engine/uniqueness.js](../js/engine/uniqueness.js) | Typed-array bitmask solver, singles propagation, MRV and preallocated frames | First bounded prototype, not assumed dominant |
| [engine-v4/grader.js](../js/engine-v4/grader.js) | Easiest applicable technique, ordered deductions and uniqueness-gated rules | Profile before broader port |
| [strong-links.js](../js/engine-v4/strong-links.js), [wings.js](../js/engine-v4/wings.js), [aligned-pairs.js](../js/engine-v4/aligned-pairs.js) | Graph/combination search with intermediate collections | Candidate expensive kernels after profiling |
| [puzzles.js](../js/puzzles.js) | Prebuilt selection, opt-in generation buffer, bounded background attempts | Keep policy and persistent state in JS |
| [gen-protocol.js](../js/gen-protocol.js) | Generation/import worker protocol | Add a backend boundary without changing published engine semantics |
| [bench-core.js](../js/bench-core.js) | General benchmark importing the older engine | Retain as historical coverage; add current-engine comparisons |
| [tools/build-site.mjs](../tools/build-site.mjs), [sw.js](../sw.js) | Static site packaging and offline release assets | Include only accepted, versioned Wasm artifacts |

The [engine-4 release report](../calibration/engine-v4-release.md) records desktop Expert p95 2,337 ms and Master p95 788 ms, based on its stated samples/environment. Those are historical desktop observations, not current physical-iPhone results or a Wasm comparison. Use [generation-study.html](../generation-study.html) and current engine-specific tooling to establish a new baseline.

The uniqueness solver is already designed for efficient JS. A small port can be easy to verify yet produce little end-to-end gain if grading dominates. Advanced search allocation and algorithm changes must be compared separately so their gains are not incorrectly attributed to Wasm.

## Compatibility and product contracts

- Prebuilt library remains default; generation stays opt-in with immediate audited-library fallback.
- Preserve published G2/G3/G4 codes, P codes, pack contents/ordering/IDs, daily pins, seeds, saved games, session IDs, history, assistance and challenge preferences.
- Never edit shared engine modules to accelerate a new backend if those files also define frozen reproduction. Inventory the transitive imports, not just directories named legacy.
- Keep seeded PRNG golden sequences, UTF-8 seed handling, digit/branch order and transform semantics. No Math.random.
- Keep exact technique selection/ties, placements, eliminations, score, effort and hard-step rules when claiming equivalence.
- Uniqueness-dependent deductions require an actual exactly-one-solution proof; a host assertion is insufficient.
- Preserve current application difficulty and selection policy, including Easy clue minima and the separately permitted Challenging exception. Existing G4 generator clue ranges are not permission to bypass runtime selection.
- Invalid, multiple-solution, stuck and unrated cases retain their distinctions. Never turn solver completion into a human-technique rating.
- No runtime CDN, account, server, telemetry, GPU requirement or shared-memory threading in the initial prototype.
- UI, printing, persistence, learning presentation and content distribution stay JavaScript. Maintain existing shape/geometry rules; do not silently make general solver APIs 9x9-only.

## S0 — Freeze current-engine benchmark and profile

The [synthetic benchmark guide](synthetic-benchmark.md) defines the implemented corpus, generation seeds, worker-throttling verification, calibration evidence, identity statuses and report accounting. The harness supports S0 development; physical-device calibration, phase profiling and adoption evidence remain pending. Its small Wasm loop is calibration infrastructure only.


Commit workload definitions, fixtures, seed sets and metrics before new comparative results. Proposed additions: tools/bench-wasm.mjs, a browser benchmark adapter, versioned synthetic/public puzzle fixtures and calibration/wasm-performance-results.md. Reuse existing runner conventions; names are tentative until implementation.

Benchmark:

1. Uniqueness counting for zero, one and multiple solutions, with caps one/two; include pathological sparse and invalid inputs.
2. Current-engine import grading across all five levels, stuck cases and advanced-technique families.
3. Fresh Expert/Master generation, rotational and no symmetry, fixed seeds and attempt/search policy.
4. The full production path: worker startup, module initialization, generation/grade, reply validation and buffering.
5. Ordinary prebuilt game startup and hint/check flows as regression controls.
6. Pack building/verification as a separate developer benchmark, never a proxy for phone performance.

Use identical puzzle/seed corpora for JS and Wasm. Report cold download/startup separately from warm execution, p50/p95/max, every timeout/failure, successful-only and all-attempt results, candidates graded and attempts per second. Include total bytes, peak memory where measurable, cancellation latency and workload/environment/source/binary identities. Report unavailable metrics honestly.

Freeze at least 50 generation seeds per Expert/Master × symmetry cell and a separate correctness corpus before optimization. Use at least 30 repeated warm grade/count operations per benchmark class and 10 cold starts per device/backend. Record trial ordering, browser version, cache state and thermal conditions.

Collect physical iPhone SE, iPad and desktop evidence; automated Chromium/mobile WebKit supplements it. Do not use the generic old-engine bench report as engine-4 acceptance or gate CI on shared-runner milliseconds.

Exit: reproducible baseline, profiler attribution and an explicit decision about which kernel merits a prototype. A negative finding is a valid outcome.

## S1 — Optimize JS where measurements justify it

Investigate repeated Set/array/object creation in advanced searches, repeated geometry/peer construction and safe reusable search buffers. Profile first; do not assume all allocations are avoidable or that caching across mutable states is safe.

Retain the old implementation as a reference. If a change would affect a frozen engine's reproduction, implement it only under a new experimental engine path. Separate representation changes from technique additions and generation-policy changes.

Exit: exact solver/grader comparison and updated timing against the original baseline. Optimized JS is the Wasm comparator. Freeze the final comparative acceptance protocol before testing the Wasm candidate.

## S2 — Experimental uniqueness-count kernel

Create a small source directory, e.g. wasm/sudoku-core/, an isolated JS adapter and versioned assets under js/wasm/. Add an experimental worker/engine path; leave all existing code-reproduction paths intact.

Prefer Rust targeting wasm32-unknown-unknown with minimal bindings and no WASI. Pin compiler/target/dependencies, retain lockfiles and licenses, document reproducible build commands and verify checked-in binary/source digests. Users still open static files with no app compilation step; maintainers build the engine asset. Benchmark binding overhead before choosing a larger framework.

Initial API:

- countSolutions(values, limit, geometry): capped count with strict input validation.
- solve(values, geometry): first solution or explicit no-solution result.
- Optional batchCount(puzzles, limit, geometry) for build tools and a future generation loop.

Support the geometry sizes already accepted by the JS solver or explicitly restrict the experimental adapter and retain JS routing for other sizes. Validate array lengths, digit ranges and all geometry indices at the host boundary. Bound memory; avoid unsafe exposure of JS-managed buffers.

Use integer bitmask arithmetic with a deterministic traversal. A single count call returns a scalar and should avoid per-node JS callbacks. Keep scratch allocations reusable within an instance, with no state leakage between requests.

Do not rewrite grid filling or PRNG in this phase. Benchmark a new experimental JS generator calling this kernel during clue removal, including all crossings/copies and warm/cold initialization.

Exit: bounded experimental kernel and full differential results; no production switch merely because an isolated microbenchmark is faster.

## S3 — Profile-driven advanced grading/generation port

Proceed only if S2 or profiling establishes useful benefit. If grading dominates, evaluate compact representations for strong-link traversal, ALS wings and aligned-pair exclusion. A faster algorithm implemented in both languages must be measured separately from the language/backend effect.

Prefer whole technique-search calls over fine-grained Wasm callbacks. Input consists of values/candidate masks and immutable geometry; output is a structured deduction with technique ID, score, placements, eliminations and pattern metadata. Validate all returned indices/digits and replay the deduction against the current state.

If per-call crossings materially limit generation speed, move the complete candidate-generation/grading loop into Wasm under a new versioned engine. That expansion must include deterministic PRNG and tie-breaking tests, bounded work and a fresh scope estimate. Do not undertake a full engine rewrite solely to avoid one measured small overhead.

Advanced hints are separate product work. A deduction result is not automatically an understandable explanation; use the existing [hint adapter inventory](hint-adapter-inventory.md) before extending hint coverage. Current practice content remains precomputed and audited.

## S4 — Equivalence, rating evidence and versioning

Require these checks before production consideration:

- Exact capped solution counts, invalid-input behavior and first-solution order wherever that order is part of the API/code contract.
- Geometry coverage and independent reference-solver comparisons.
- Exact PRNG words/shuffle output if ported, including Unicode seed cases.
- Exact grading status, selected technique sequence, placements/eliminations, numeric score, effort and category on the frozen parity corpus.
- Proof validation for deductions and exactly-one-solution prerequisites.
- Deterministic transforms, fixed-seed generation and byte-identical existing code reproduction.
- Independent generated-sample ratings and unchanged selection filters if any generation/grade behavior differs.
- All existing pack, daily, save, printing, hint, practice and compatibility tests.

Timed search success can differ because one backend completes more work. Compare deterministic generated outputs using fixed attempts/work budgets and identical traversal; measure wall-clock success separately. A timeout remains a failure, not a substitute seed or an omitted timing.

If search/grades change, introduce a new ENGINE_VERSION/code route and fresh validation protocol/untouched holdout as required by existing rules. Do not relabel changed output as G4 or alter published pack ratings. Do not tune repeatedly against the old released holdouts. Faster execution alone does not improve SE agreement.

Prefer parity before experimentation with new algorithms. Existing failure cases and the disclosed engine-4 SE mismatch remain recorded.

## S5 — Workers, offline assets and failure handling

Run Wasm in a dedicated worker, not the UI thread or service worker. Preserve parent-side hard termination, request IDs, stale-message rejection, cancellation and worker recreation. A synchronous Wasm call cannot service JS stop messages until it returns; retain parent termination and use explicit bounded batches/checkpoints where needed.

Preserve production generation's eight-second target, parent watchdog allowance, one-puzzle high-level buffers and per-session timeout disabling unless separately measured and approved as a product change. Stop work when hidden/leaving. Retain bounded hint/check policies and no main-thread heavy-solver fallback.

Handle unsupported Wasm, missing asset, failed fetch/compile, trap and memory exhaustion. Route safely to bounded JS or immediate pack fallback according to the operation. Prevent retry loops and never store partial/unverified output. An imported puzzle must retain an honest error or Unrated result when analysis cannot complete.

Update build-site, precache inventory, relative URLs, MIME checks and release identity together. Cache the binary and exact JS glue version for airplane-mode cold launch. Preserve existing old-code engine availability offline.

Test old tabs during new deployment, worker recreation after an update, missing/corrupt Wasm, offline first assessment, rollback to JS, and a fully offline generation/import after the installed release has restarted. No shared-memory headers or multithreaded build required initially.

## S6 — Adoption gate and controlled rollout

Proposed engineering gate, to be frozen before the final comparison:

1. All correctness, identity, offline, failure and cancellation checks pass.
2. Against optimized JS on the designated physical iPhone, full Expert/Master generation p95 improves by at least 30% and 250 ms on the primary workload, or the same frozen eight-second budget improves successful on-target generation by at least 10 percentage points on a prespecified non-ceiling workload.
3. Where JS already succeeds on every trial, judge latency rather than inventing a harder post-hoc workload. Report every level/symmetry cell, including regressions.
4. Prebuilt new-game startup p95 regresses by no more than 100 ms; defer engine loading until needed if necessary.
5. No reproducible memory-pressure crash, interface-blocking work, cancellation regression or save/compatibility failure.
6. Set numerical download/memory budgets from S0 supported-device evidence before comparison, publish them, and require both to pass. No unsupported battery-saving claim.

These are proposed targets, not achieved measurements. Report paired distributions and uncertainty, not just headline percentages. Retain a negative result and keep JS when benefit is insufficient; do not lower criteria after seeing results.

Initial rollout keeps prebuilt play unchanged, Wasm opt-in/experimental during evaluation and bounded JS/pack fallback available. Record execution backend/ABI/binary identity in diagnostic exports without changing puzzle identity. Default activation follows accepted measurements and reviewed versioning.

Rollback selects the existing JS engine and coherent cached release; it must not migrate or delete saves, pack reserves, printed codes or daily pins.

## Delivery checklist and next action

| PR | Scope | Required evidence |
| --- | --- | --- |
| S0 | Frozen current-engine baseline and profiling | Full seed/failure accounting and device protocol |
| S1 | JS optimization if warranted | Exact parity, updated measurements |
| S2 | Experimental count/solve backend | Independent/differential tests and complete-path timing |
| S3–S5 | Justified expansion and app integration | Rating/version gates, offline and worker failure tests |
| S6 | Adopt or defer | Physical-device gate report and tested rollback |

Run npm run ci, npm run verify-pack and affected browser regressions for implementation changes. Reproduce engine-4 validation where impacted; introduce fresh scientific evidence only under its frozen protocol. Check physical iPhone offline launch, generation/watchdog, UI responsiveness and memory behavior.

The initial prototype adds an isolated count/solve kernel, hybrid generation adapter and diagnostic comparison; it changes no published engine or pack. Current implementation status and remaining steps are in [the prototype guide](wasm-prototype.md). Continue S0 phase attribution and paired physical-device measurements before expanding the port. Record exact source/toolchain/binary SHA, results, failed gates, unresolved steps and next action in the results document/PR. Do not claim Wasm is faster before those measurements.

## References

- [Wasm reassessment article](https://sarah.dev/blog/recalculating-how-we-use-webassembly/)
- [Emscripten performance and worker guidance](https://emscripten.org/docs/compiling/best_practices.html)
- [Existing engine-4 release and independent audit](../calibration/engine-v4-release.md)
- [Existing generation investigation](../calibration/generation-investigation.md)

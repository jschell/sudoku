# Benchmark implementation progress

Plan: [benchmark-next-revision-plan.md](benchmark-next-revision-plan.md).
Phone procedure: [scheduler-phone-runbook.md](scheduler-phone-runbook.md).
Next implementation: [scheduler-adoption-grading-plan.md](scheduler-adoption-grading-plan.md).
Updated: 2026-12-18 (America/Los_Angeles).

## Current handoff

- **State:** B1/B2 complete and merged in PR #52; B3 complete and merged in PR #53. B4 is complete: Full exports are analyzed, JS worker scheduling is integrated (PR #55), and the user reported the requested phone checks passed on 2026-12-18. B5 initial graph study/decision is complete (PR #56). D0–D4 scratch implementation/study/phone utility are merged (#57–#59); phone grading measurements are pending and production grading remains unchanged.
- **Current blocker:** none for scheduler adoption. Full evidence, automated lifecycle checks and user-reported phone passes are recorded; exact model/power/thermal conditions remain unspecified. Grading study gains are mixed and insufficient for adoption.
- **Next concrete action:** after Pages deployment/update, run the [phone grading comparison](phone-grading-runbook.md): Quick then Full. Each file contains all three graders automatically. Keep production grading unchanged until phone/end-to-end evidence and adoption review support it.
- **Do not confuse with completed work:** optimized kernel, profiling, build badge and Settings link already exist. B1/B2 selectors and filenames are merged; confirm Pages deployment/update before comparing a phone export.
- **Export naming:** [issue #50](https://github.com/jschell/sudoku/issues/50) implemented in PR #52: backend, Quick/Full and ISO 8601 UTC run timestamp.

## Stage ledger

Use `not started`, `in progress`, `blocked`, `in review` or `complete`. A completion requires a linked commit/PR, validation and any remaining acceptance limits. Keep planned behavior separate from implemented behavior.

| Stage | Status | Implementation / PR | Verification evidence | Next action / limits |
| --- | --- | --- | --- | --- |
| B1 Backend/scope/configuration | complete | PR #52 (three implementation commits) | 48-combination planning; all Node 22/24/26 checks; 206 Chromium/WebKit tests | Defaults and frozen engines preserved |
| B2 Exports/filenames/release/offline | complete | PR #52; closes #50 | Filename provenance tests, browser downloads, release/offline regression suite | Additional selected-scope offline cases are included with B3 |
| B3 Scheduler experiments | complete | [PR #53](https://github.com/jschell/sudoku/pull/53), merge `8b3e90d` | All six CI jobs and pinned rebuild pass; 225 browser passes, one WebKit learning-navigation retry passed | Experimental policies only; Full phone evidence now recorded in B4 |
| B4 Physical comparison/decision | complete | [Full results](scheduler-full-phone-results-2026-12-17.md); helper PR #54 | Both runs 800/800 checks; 395 common-success outputs match; 795 outputs revalidated | JS integration #55; user-reported phone checks passed 2026-12-18; conditions unspecified |
| B5 Grading optimization decision | complete | [Study](grading-graph-study.md), PR #56 | Full trace/proof parity; three Node processes include a regression | Set cache remains a control; ordered scratch successor is delivered below, with phone evaluation pending |
| D1–D2 Ordered scratch traversal | complete | PR #57 | Full grade/finder/proof/checkpoint/reentrancy parity | Explicit experimental path; Set control remains default |
| D3 Three-way developer study | complete | PR #58; [results](scratch-grading-study.md) | 2,808 timing rows; 22.60–29.66% total grading reduction vs reference | Developer evidence only; hard/cohort and individual regressions retained |
| D4 Phone grading utility | complete | PR #59; [runbook](phone-grading-runbook.md) | 454 Node tests per matrix job; 248 browser tests, no retries | New phone Quick/Full results pending; gameplay grader unchanged |

## Acceptance checklist

### B1

- [x] Backend selector: JS / Wasm uniqueness hybrid / Compare both.
- [x] Generation-only / complete-suite scope; accurate JS-grading caveat.
- [x] Quick/Full, profiling and worker lifecycle independent; defaults preserved.
- [x] One immutable config/task planner; legacy API adapter and explicit conflicts.
- [x] Correct counts, seeds/order, summaries and actual backend labels.
- [x] Selected-backend failures, reuse isolation and partial runs verified.

### B2

- [x] Canonical run configuration exported with actual backend/policy and identities.
- [x] Single-backend runs do not manufacture failed or incomplete peers.
- [x] Filenames use recorded backend/workload and ISO 8601 UTC run time; #50 closed after merge.
- [x] Observed/unobserved diagnostics and all failures retained.
- [x] Settings navigation, version/cache mismatch handling and offline restart pass.
- [x] User guides updated to implemented controls, not just this plan.

### B3

- [x] Named current timer baseline retained.
- [x] Candidate scheduler capability/parameters/effective policy recorded.
- [x] No frozen engine, puzzle-policy, deadline or adoption-gate changes.
- [x] Fixed-work output and full grade-trace parity.
- [x] Busy-worker Stop, hide/exit, hard watchdog, stale replies and recreation pass.
- [x] Port/timer/worker cleanup and UI responsiveness pass in Chromium/WebKit.

### B4 / B5

- [x] Comparison protocol frozen before final runs; exact artifact identities recorded.
- [x] Baseline/candidate physical results and declared conditions linked.
- [x] All four cells, paired outcomes, failures and initialization costs reported.
- [x] Diagnostic timing kept separate from uninstrumented performance claims.
- [x] Retain/revise/defer decision and next bottleneck recorded.
- [x] Initial JS grading scope and parity/proof requirements recorded; broader port deferred after mixed results.

## Already completed baseline

- [x] Synthetic harness and worker slowdown verification: PR #45.
- [x] Optional device metadata and live progress: PR #46.
- [x] Isolated Rust/Wasm uniqueness backend and paired generation: PR #47.
- [x] Peer/unit table optimization, optional phase/finder/yield profiling and diagnostic reuse: PR #48.
- [x] Diagnostic release/build/kernel/cache badges, export identity and Settings link: PR #49.
- [x] Initial optimized phone diagnostic and Full paired observations: plan §4. This is not scheduler-candidate or adoption evidence.

## Session update template

Append one entry after meaningful work; newest first. Do not replace measured results with expectations.

```text
Date/session:
Stage and status:
Base/head commit, branch and PR:
Files/behavior changed:
Tests actually run and results (including CI links):
Artifact paths/URLs + source/corpus/kernel/release hashes:
Physical checks completed / still pending:
Known failures, decisions or blockers:
Next concrete action (file/function/test):
```

## Session log

### 2026-12-17 — handoff created

Planning-only change: recorded backend/scope controls, independent profiling/lifecycle, export naming, scheduler experiments, physical acceptance and conditional grading follow-up. Historical phone evidence and its raw-file digests are preserved in the plan. B1 is the next implementation task. No new benchmark measurements or runtime changes are claimed by this entry.

### 2026-12-17 — B1 configuration milestone

Merged planning PR #51. Added immutable configuration with legacy adapters/conflict validation, selected-backend/scope task generation, independent worker reuse and runtime dispatch. Default totals remain 150/1,326. Pure matrix tests cover 48 configurations; targeted compatibility tests pass. Next: wire controls and CLI, then browser selection/failure/cancellation coverage. No scheduler changes or phone-performance claims.

### 2026-12-17 — B1/B2 controls and export milestone

Added JS/Wasm-hybrid/paired selector, generation-only/complete-suite scope, independent reuse, immutable exported configuration, generation-only probe omission and capability handling. Filenames contain the recorded backend, Quick/Full and ISO 8601 UTC timestamp with explicit fallback provenance. Node CLI accepts backend selection; synthetic CLI accepts backend/scope. Targeted configuration, filename and release tests passed; Wasm-only CLI executed. Browser matrix, default compatibility and full CI pending. Next: publish validation PR, then B3 scheduler work after merge.

### 2026-12-17 — B3 scheduler boundary milestone

While B1/B2 PR #52 validates, a separate local feature branch adds the unchanged timer-checkpoint baseline, time-budgeted MessageChannel chunks and a bounded synchronous worker reference. Requested/effective policies are explicit; unsupported MessageChannel is not silently replaced. Channel ports close on completion/error, synchronous work retains parent hard termination and all policies retain eight-second search bounds. Targeted mechanism and fixed-work tests passed for JS and hybrid. Next: browser tests and CI, then publish B3 separately after B1/B2 merges. No phone speed claim; B4 awaits fresh physical exports.

### 2026-12-17 — B1/B2 merged; B3 validation handoff

PR #52 merged after all six CI jobs and pinned rebuild passed, including 206 Chromium/WebKit browser tests. Issue #50 closes with the timestamp/backend/workload filename change. B1/B2 source history contains three implementation commits; B3 source history currently contains separate scheduler and browser-contract commits. B3 is ready for its validation PR. B4 remains blocked on new phone measurements, not missing metadata or a permission request; B5 waits for post-scheduling attribution.

### 2026-12-17 — B3 merged; physical comparison handoff

[PR #53](https://github.com/jschell/sudoku/pull/53) merged as `8b3e90d3b0c42a0d4b93b9d328638998932f08c8`, with three implementation/progress commits. Diagnostics 1.2.0 exposes timer checkpoints, MessageChannel chunks (8 ms initial work target), and a bounded synchronous worker reference. Both backends record requested/effective policy; missing MessageChannel stays unavailable. Frozen engines, search bounds and the 6,949-byte Wasm binary remain unchanged (`e1d033938153adfa2b242b66202033f6327a3530a4c3d1d7a5e36187f2feb6ce`).

[CI run](https://github.com/jschell/sudoku/actions/runs/50197115676) passed all six jobs: Node 22/24/26 tests, calibration and pack verification, benchmark smoke, and browser regressions. Browser outcome: 225 passed, one existing WebKit learning-navigation test passed on retry after its initial home-screen visibility timeout; this is recorded rather than presented as 226 first-attempt passes. Scheduler/unsupported-policy/busy-worker/offline cases passed. [Pinned rebuild](https://github.com/jschell/sudoku/actions/runs/50197115522) passed. Targeted local benchmark/generation tests passed (9 tests); grader regression coverage preserves complete default traces. Browser lifecycle assertions are automated evidence, not physical-phone responsiveness evidence.

Added [scheduler-phone-runbook.md](scheduler-phone-runbook.md) with separate uninstrumented baseline/candidate runs, diagnostic attribution, fixed corpus/configuration, failure retention and acceptance criteria. No fresh phone checks have been performed. B4 remains blocked on those exports; B5 is deferred until post-scheduling attribution identifies the next bottleneck. Next concrete action: update the installed app, verify diagnostics identity, then run Quick paired generation-only with fresh workers under the baseline and 8 ms candidate before Full comparisons.

### 2026-12-17 — B4 analysis tooling milestone

Deployment of diagnostics 1.2.0 and main CI succeeded ([Pages run](https://github.com/jschell/sudoku/actions/runs/50198315862), [CI](https://github.com/jschell/sudoku/actions/runs/50198315821)). Added `tools/compare-benchmark-reports.mjs` and its reusable analysis module on `feat/benchmark-report-comparison`. This prepares B4; it does not complete physical validation. The helper checks canonical configuration, identities, expected fixed seeds/order, actual scheduler/kernel, failures and successful puzzle equality; reports per-cell timing scopes and paired outcomes; and hashes raw input files without overwriting them. Legacy reports are rejected instead of guessing their configuration. Seventeen targeted tests, engine rules and Wasm identity pass locally; full CI pending. B4 remains blocked on fresh phone exports and a recorded retain/revise/defer decision, B5 stays deferred.

### 2026-12-17 — B4 analysis helper merged

[PR #54](https://github.com/jschell/sudoku/pull/54) merged as `4e1f767a3a25befd3595e0f5440394afa8ef3254` with two implementation/documentation commits. All 430 local tests passed. [CI](https://github.com/jschell/sudoku/actions/runs/50204657473) passed all six jobs, including Node 22/24/26 calibration/packs and 226 Chromium/WebKit browser tests with no retries reported; [pinned rebuild](https://github.com/jschell/sudoku/actions/runs/50204657459) passed. Historical reports 7/8 were checked against the new CLI and correctly rejected for missing canonical configuration; their original evidence remains unchanged.

The comparison helper and documented command are ready. B4 is still blocked on fresh physical measurements, independent puzzle validation and a retain/revise/defer decision. No scheduler speedup or adoption is claimed. Next action remains the runbook's uninstrumented Quick baseline/candidate smoke, followed by separate diagnostics and frozen Full comparison if correctness/Stop/UI checks pass. Keep all raw exports; use the CLI to produce the per-cell analysis. B5 stays deferred.

### 2026-12-17 — Full phone evidence received and analyzed

Both uninstrumented paired generation-only Full exports completed 800 checks under the same build/source/corpus/kernel and fresh-worker policy. The timer baseline had JS 196/200 and hybrid 199/200 successes; the 8 ms message-task candidate had 200/200 for both. Whole-run time fell 865.044 → 298.150 seconds. Every cell improved; all 395 common-success outputs match exactly. Independently rechecked solutions and uniqueness for all 795 successful outputs. Full per-cell values, raw artifact digests, separate Quick attribution and limitations are in [scheduler-full-phone-results-2026-12-17.md](scheduler-full-phone-results-2026-12-17.md).

Decision: retain the candidate for reviewed integration; do not activate production scheduling from this documentation change. B4 remains in progress for physical Stop/UI observations, available device/power conditions and adoption review; one ordered pair does not establish counterbalanced repeatability. B5 now has fresh grading attribution to scope optimized JS graph/strong-link work before choosing a port. No new runtime changes or phone performance promises.

### 2026-12-17 — next implementation started

Created the scheduler-adoption/grading plan with a C0–C5 ledger. It separates production JS scheduling from experimental grading work and retains the physical validation limits. C0 is committed before runtime edits; C1 begins with a shared scheduling boundary.

### 2026-12-17 — production scheduling implementation

C1 shared scheduling and C2 worker integration are implemented on `feat/production-message-scheduling`, with separate commits and 17 focused Node tests passing. Browser lifecycle/offline contracts are added; full CI pending. Wasm gameplay remains disabled and grading behavior is unchanged. See the next implementation plan for status and physical validation limits.

### 2026-12-17 — scheduler integration and grading study merged

C0–C5 software implementation/evaluation is complete in the [next implementation plan](scheduler-adoption-grading-plan.md), with remaining physical observations and a concrete future grading target. PR #55 integrates message chunks for current JS workers using the frozen generator's existing hook and explicit fallback; hide/exit cancel foreground work and cannot restart optional filling. PR #56 retains the isolated graph candidate and all mixed study outcomes; production grading stays unchanged. All 444 local tests and both final CI runs passed, including 238 Chromium/WebKit tests each with no retries reported, all Node 22/24/26 checks, and pinned rebuilds. Main merge trees retain pinned engine/rating/pack/kernel identities. This documentation update does not assert manual phone lifecycle completion or a new measured gain for the slightly coarser production adapter.

### 2026-12-18 — phone lifecycle checks passed (user report)

The user replied “Passed” to the requested phone checklist: generated-code completion/status cleanup, cancellation, hide/resume without stale puzzle opening, offline generation from cached app files, and cancellation/hide with optional extra generation enabled (alongside the default disabled case). Record these as user-reported manual passes, not automated telemetry or independent hardware attestation. No exact model, charging, Low Power Mode, thermal condition, per-case recording or new timing artifact was supplied; those remain unspecified. B4's remaining manual functional checks are complete. Existing Full timing evidence and limits are unchanged; this does not add a performance measurement for the production adapter. Next planned optimization remains ordered strong-link DFS allocation reduction, with production grading and Wasm routing unchanged.

### 2026-12-18 — ordered scratch candidate implementation

The D0 extension was committed before implementation. D1 replaces per-branch path/Set allocation with bounded ordered scratch state in an explicit experimental traversal; the Set control remains default. D2 has 13 focused parity/proof/isolation/cancellation tests passing, including grouped endpoints and positive long chains. D3 three-way developer measurement is in progress. Production grader, published evidence and Wasm routing are unchanged. See the next implementation plan for the milestone ledger.

### 2026-12-18 — scratch candidate, study and phone experiment merged

Merged major points #57, #58 and #59, with committed D0 scope, implementation/parity, measurement/tooling and phone-delivery milestones. Developer reductions repeat across three processes: 22.60–29.66% total grading vs reference and 17.52–25.18% vs Set, without changing production grading. All 2,808 timing rows and hashes remain in the compact evidence; results are not phone generation gains. The diagnostics 1.3.0 grading utility provides balanced three-way runs, warmups, progress/Stop, offline/version/source identity and partial downloads. Final CI passed 454 tests per Node version and 248 browser tests with no retries; pinned rebuild passed. The plan records the earlier #57 release-status retry and all limitations. Next: deploy/update, then the new phone Quick/Full runbook; no manual scheduler/backend settings or exact device answers are required.

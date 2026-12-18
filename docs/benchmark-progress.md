# Benchmark implementation progress

Plan: [benchmark-next-revision-plan.md](benchmark-next-revision-plan.md).
Updated: 2026-12-17 (America/Los_Angeles).

## Current handoff

- **State:** B1/B2 complete and merged in PR #52. B3 implementation is in review; B4 needs fresh physical-device data and B5 is deferred.
- **Current blocker:** none for B1/B2. Physical-device evidence is required for B4 and decisions about production adoption.
- **Next concrete action:** validate and merge B3 scheduler PR; then collect separate baseline/candidate phone runs following B4. Do not mark B4 complete from CI timing.
- **Do not confuse with completed work:** optimized kernel, profiling, build badge and Settings link already exist. B1/B2 selectors and filenames are merged; confirm Pages deployment/update before comparing a phone export.
- **Queued naming request:** [issue #50](https://github.com/jschell/sudoku/issues/50); include backend, Quick/Full and ISO 8601 UTC run timestamp in the next export revision.

## Stage ledger

Use `not started`, `in progress`, `blocked`, `in review` or `complete`. A completion requires a linked commit/PR, validation and any remaining acceptance limits. Keep planned behavior separate from implemented behavior.

| Stage | Status | Implementation / PR | Verification evidence | Next action / limits |
| --- | --- | --- | --- | --- |
| B1 Backend/scope/configuration | complete | PR #52 (three implementation commits) | 48-combination planning; all Node 22/24/26 checks; 206 Chromium/WebKit tests | Defaults and frozen engines preserved |
| B2 Exports/filenames/release/offline | complete | PR #52; closes #50 | Filename provenance tests, browser downloads, release/offline regression suite | Additional selected-scope offline cases are included with B3 |
| B3 Scheduler experiments | in review | feature branch `feat/benchmark-schedulers` | Scheduler mechanics and fixed-work parity tests pass | Browser busy-worker, unsupported-policy and lifecycle validation next |
| B4 Physical comparison/decision | blocked | — | Historical artifacts summarized in plan §4 | Fresh uninstrumented Full comparison plus separate diagnostics |
| B5 Grading optimization decision | not started | — | Historical strong-link attribution only | Proceed only if phone attribution after scheduling justifies it |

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

- [ ] Named current timer baseline retained.
- [ ] Candidate scheduler capability/parameters/effective policy recorded.
- [ ] No frozen engine, puzzle-policy, deadline or adoption-gate changes.
- [ ] Fixed-work output and full grade-trace parity.
- [ ] Busy-worker Stop, hide/exit, hard watchdog, stale replies and recreation pass.
- [ ] Port/timer/worker cleanup and UI responsiveness pass in Chromium/WebKit.

### B4 / B5

- [ ] Comparison protocol frozen before final runs; exact artifact identities recorded.
- [ ] Baseline/candidate physical results and declared conditions linked.
- [ ] All four cells, paired outcomes, failures and initialization costs reported.
- [ ] Diagnostic timing kept separate from uninstrumented performance claims.
- [ ] Retain/revise/defer decision and next bottleneck recorded.
- [ ] Grading scope estimated and parity/proof requirements retained before a port.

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

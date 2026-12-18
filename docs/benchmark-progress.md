# Benchmark implementation progress

Plan: [benchmark-next-revision-plan.md](benchmark-next-revision-plan.md).
Updated: 2026-12-17 (America/Los_Angeles).

## Current handoff

- **State:** B1/B2 implementation in progress; targeted tests pass, browser/full validation pending. B3 implemented on a separate feature branch with targeted tests; B4/B5 not started.
- **Current blocker:** none for B1/B2. Physical-device evidence is required for B4 and decisions about production adoption.
- **Next concrete action:** run browser/full CI for the backend/scope and export revision, fix any failures, then merge B1/B2. Afterwards begin B3 in a separate commit/PR.
- **Do not confuse with completed work:** optimized kernel, profiling, build badge and Settings link already exist. B1 now adds Wasm-only and generation-only controls on the feature branch; they are not released until its implementation PR merges.
- **Queued naming request:** [issue #50](https://github.com/jschell/sudoku/issues/50); include backend, Quick/Full and ISO 8601 UTC run timestamp in the next export revision.

## Stage ledger

Use `not started`, `in progress`, `blocked`, `in review` or `complete`. A completion requires a linked commit/PR, validation and any remaining acceptance limits. Keep planned behavior separate from implemented behavior.

| Stage | Status | Implementation / PR | Verification evidence | Next action / limits |
| --- | --- | --- | --- | --- |
| B1 Backend/scope/configuration | in progress | feature branch `feat/benchmark-selection` | 48-combination planner tests; existing targeted Node suite | UI/CLI wiring and browser validation next |
| B2 Exports/filenames/release/offline | in progress | feature branch `feat/benchmark-selection` | Filename unit tests and Wasm-only Node CLI run passed | Full browser, offline and UI selection validation pending |
| B3 Scheduler experiments | in progress | feature branch `feat/benchmark-schedulers` | Scheduler mechanics and fixed-work parity tests pass | Browser busy-worker, unsupported-policy and lifecycle validation next |
| B4 Physical comparison/decision | not started | — | Historical artifacts summarized in plan §4 | Fresh uninstrumented Full comparison plus separate diagnostics |
| B5 Grading optimization decision | not started | — | Historical strong-link attribution only | Proceed only if phone attribution after scheduling justifies it |

## Acceptance checklist

### B1

- [ ] Backend selector: JS / Wasm uniqueness hybrid / Compare both.
- [ ] Generation-only / complete-suite scope; accurate JS-grading caveat.
- [ ] Quick/Full, profiling and worker lifecycle independent; defaults preserved.
- [ ] One immutable config/task planner; legacy API adapter and explicit conflicts.
- [ ] Correct counts, seeds/order, summaries and actual backend labels.
- [ ] Selected-backend failures, reuse isolation and partial runs verified.

### B2

- [ ] Canonical run configuration exported with actual backend/policy and identities.
- [ ] Single-backend runs do not manufacture failed or incomplete peers.
- [ ] Filenames use recorded backend/workload and ISO 8601 UTC run time; #50 closed after merge.
- [ ] Observed/unobserved diagnostics and all failures retained.
- [ ] Settings navigation, version/cache mismatch handling and offline restart pass.
- [ ] User guides updated to implemented controls, not just this plan.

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

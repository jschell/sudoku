# Scheduler adoption and grading optimization plan

Updated: 2026-12-17 (America/Los_Angeles).

## Evidence and goal

[Full phone results](scheduler-full-phone-results-2026-12-17.md) show timer → MessageChannel (8 ms soft work target) reduced whole-run time 865.044 → 298.150 s. JS successes improved 196/200 → 200/200, hybrid 199/200 → 200/200; 395 common-success outputs match and all 795 successful outputs were independently validated. The same build/source/corpus/kernel were used; physical model/power/thermal conditions and manual Stop/UI behavior are unverified. This is one ordered comparison, not counterbalanced repeatability evidence.

Adopt the proven scheduling mechanism in the current JS generation worker without activating Wasm in gameplay or changing puzzle acceptance, seeds, ratings, saves, published packs, deadlines or frozen engines 2/3. Then measure an equivalent optimized JS grading candidate, starting with repeated strong-link graph construction. The separate profiled Quick showed hybrid grading at ~92% of generation wall time, with strong-link searches 3/4/5 consuming 322 ms nested within grading. That bounds this target to roughly 29% of that sample before overhead; eliminating graph construction alone saves only part. No further speedup is promised.

## Progress ledger

Use pending / active / in review / complete / blocked; record commits, exact tests and limitations below after each milestone.

| Stage | Status | Deliverable | Acceptance / next action |
| --- | --- | --- | --- |
| C0 Plan | complete | This document; link from benchmark ledger | Commit before runtime changes |
| C1 Shared scheduling | complete | Move neutral scheduler implementation outside experimental tree; keep old import path compatible; use existing frozen engine-4 yield hook through a worker adapter | Existing default generator APIs and frozen files unchanged; channels close on success/error/Stop; explicit requested/actual/fallback metadata |
| C2 Worker integration | in review | Current production JS worker uses message chunks; timers remain an explicit compatibility fallback when MessageChannel cannot initialize | Automated busy Stop, hard watchdog, hide, stale replies/recreation, completion/error cleanup and offline/browser responsiveness; same fixed-work outputs/grades across all levels/symmetries/Unicode seeds. Confirm manual phone Stop/UI before declaring physical adoption complete |
| C3 Grading candidate | complete | Isolated JS strong-link search reuses digit graphs across counts within one easiest-step search; ordered traversal/proof metadata preserved | Cache scoped to one exact unchanged state, never reused after placements/eliminations; null searches, errors and deadline checks retained; baseline remains selectable in developer evaluation |
| C4 Parity and measurement | in review | Full trace/finder parity, mutation/isolation tests, repeatable developer grading benchmark with construction/search attribution | Node timing informational; report observed changes, including regressions; phone validation needed before grading adoption |
| C5 Decision/handoff | pending | Update benchmark ledger and guides with integrated scheduling status, grading evidence, remaining work | Merge reviewable stages after CI; leave Wasm gameplay and broader grader port deferred unless new evidence justifies them |

## Implementation boundaries

- `js/task-scheduler.js` becomes the shared browser/worker mechanism. `js/experimental/scheduler.js` re-exports it to preserve imports and diagnostic policy names. Diagnostic default stays the timer baseline for reproducible comparisons.
- `js/engine-v4/generator.js` stays byte-identical and retains timer behavior for ordinary callers. The existing yield hook permits a worker-owned 8 ms scheduler checked every four existing traversal checkpoints, without changing the pinned engine file. Sync generator/replay and engines 2/3 remain unchanged.
- `js/gen-protocol.js` owns scheduler lifetime for current engine requests. Unsupported/failed channel initialization selects a recorded timer fallback; it never changes backend. Parent hard termination remains authoritative. Existing worker replies gain additive scheduling metadata.
- Grading optimization stays outside frozen production grader paths until full trace parity and measurement support adoption. Per-step graph reuse must preserve digit/link/adjacency iteration order, score/tie rules, ordered cells/units/groups and all deductions. State-object identity is insufficient for a long-lived cache because candidate arrays mutate in place.
- Never pool timer fallback with message-task performance. No microtask-only yield is claimed to service Stop messages. The chunk target remains soft: a single grading search can exceed it.

## Verification and commits

Commit C0, shared scheduler/C1, production worker/C2, graph candidate/C3, evaluation/C4 and final ledger updates as separate reviewable milestones where practical. Update this ledger in the same commits. Keep planning claims separate from measured results.

Run focused Node tests during each stage, then engine guardrails, Wasm identity, full tests, calibration/packs and Chromium/WebKit CI before runtime merge. Verify offline packaging includes the shared module. Preserve the existing binary SHA `e1d033938153adfa2b242b66202033f6327a3530a4c3d1d7a5e36187f2feb6ce`. Physical-only observations stay pending rather than inferred from CI.

## Session notes

### 2026-12-17 — plan created

Reviewed current generator, worker protocol/client, diagnostic grader and strong-link finder. The current engine exposes a custom yield function. Its release hash is pinned, so the worker checks its time target through that existing every-four-checkpoints hook; this differs slightly from the diagnostic candidate’s every-checkpoint predicate. Strong-link counts currently rebuild the same digit links/adjacency on each invocation, making per-step sharing a concrete candidate. Next: C1 shared mechanism, then worker lifecycle integration.

### C1 — shared boundary implemented

Moved the unchanged mechanism to `js/task-scheduler.js`, retained the diagnostic re-export, and preserved the existing generator yield hook. An initial checkpoint-predicate edit was reverted when the independent release hash constraint was identified; the final generator remains byte-identical. Worker-owned ports close on completion/errors. Focused parity/scheduler tests cover deterministic output and both backends; frozen engines 2/3 are untouched. Next: worker-owned lifetime, explicit fallback and browser lifecycle contracts.

### C2 — production worker integration implemented

Current engine-4 worker requests now own a message scheduler (8 ms target) and release it on completion/error/Stop. Channel initialization failure records requested message policy, actual timer policy and fallback reason. Custom test yields and legacy engine requests retain their paths. Foreground generated-code work now stops on visibility loss/page exit even when no background filler is running; stale replies remain ignored by the existing client. Seventeen focused Node tests pass, including all levels/both symmetries/Unicode parity, cleanup, cancellation and fallback. Site build/engine rules pass. Added Chromium/WebKit cases for actual-worker offline completion/Stop/deadline/recreation, fallback, hide/page exit and stale UI replies; browser CI pending. Manual phone Stop/UI remains unverified. Next: publish C1/C2 runtime PR, then isolated graph reuse candidate.

### C1/C2 — release constraint correction

The engine-4 generator hash is pinned in the independent SE release plan. Preserved that file byte-for-byte and removed the proposed new predicate. Worker message scheduling uses the existing yield hook, checking the 8 ms target every four traversal checkpoints; timer fallback still yields at every original hook. This is a soft target, with slightly coarser checkpoints than diagnostics. No release gate, frozen hash or rating evidence was updated. Focused parity and release-hash checks must pass before merge.

### C3 — per-step graph candidate implemented

Added an isolated JS strong-link context with ordered lazy graphs shared across counts 3/4/5 within one easiest-step search. Snapshot guards reject candidate/value/geometry changes; each new step gets a new context. The diagnostic grader accepts this explicit context factory and can disable profiling, while its existing default and the pinned production grader stay unchanged. Complete trace parity, all technique fixtures (including null searches), per-state isolation/mutation, cancellation checkpoints and representative development score bands are covered; holdout data is not used for tuning. Next: finish the targeted run and add balanced developer timing with separate graph/search attribution.

### C4 — measurement completed; candidate retained experimentally

Added `tools/bench-grading.mjs` with balanced order, complete trace checks, source/input/host provenance and separate graph/search attribution. Twelve targeted tests pass, including positive four/five-link non-vacuous local proofs. Three sequential processes show total changes +7.59%, +6.18%, and −1.42%; median paired reductions are only 1.16–1.90%. Graph builds fall 1,314 → 558, but the whole-grader benefit is not robust enough for adoption. Retained compact per-trial evidence and all three outcomes in `calibration/grading-graph-study-node.json` and `docs/grading-graph-study.md`. Next: CI and merge isolated evaluation; leave production grading unchanged.

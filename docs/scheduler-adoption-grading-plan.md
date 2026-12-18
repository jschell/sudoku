# Scheduler adoption and grading optimization plan

Updated: 2026-12-18 (America/Los_Angeles).

## Evidence and goal

[Full phone results](scheduler-full-phone-results-2026-12-17.md) show timer → MessageChannel (8 ms soft work target) reduced whole-run time 865.044 → 298.150 s. JS successes improved 196/200 → 200/200, hybrid 199/200 → 200/200; 395 common-success outputs match and all 795 successful outputs were independently validated. The same build/source/corpus/kernel were used; physical model/power/thermal conditions remain unspecified; manual phone functional checks were subsequently reported passed on 2026-12-18. This is one ordered comparison, not counterbalanced repeatability evidence.

Adopt the proven scheduling mechanism in the current JS generation worker without activating Wasm in gameplay or changing puzzle acceptance, seeds, ratings, saves, published packs, deadlines or frozen engines 2/3. Then measure an equivalent optimized JS grading candidate, starting with repeated strong-link graph construction. The separate profiled Quick showed hybrid grading at ~92% of generation wall time, with strong-link searches 3/4/5 consuming 322 ms nested within grading. That bounds this target to roughly 29% of that sample before overhead; eliminating graph construction alone saves only part. No further speedup is promised.

## Progress ledger

Use pending / active / in review / complete / blocked; record commits, exact tests and limitations below after each milestone.

| Stage | Status | Deliverable | Acceptance / next action |
| --- | --- | --- | --- |
| C0 Plan | complete | This document; link from benchmark ledger | Commit before runtime changes |
| C1 Shared scheduling | complete | Move neutral scheduler implementation outside experimental tree; keep old import path compatible; use existing frozen engine-4 yield hook through a worker adapter | Existing default generator APIs and frozen files unchanged; channels close on success/error/Stop; explicit requested/actual/fallback metadata |
| C2 Worker integration | complete | Current production JS worker uses message chunks; timers remain an explicit compatibility fallback when MessageChannel cannot initialize | Automated busy Stop, hard watchdog, hide, stale replies/recreation, completion/error cleanup and offline/browser responsiveness; same fixed-work outputs/grades across all levels/symmetries/Unicode seeds. User reported requested manual phone checks passed 2026-12-18; retain timing/identity limitations |
| C3 Grading candidate | complete | Isolated JS strong-link search reuses digit graphs across counts within one easiest-step search; ordered traversal/proof metadata preserved | Cache scoped to one exact unchanged state, never reused after placements/eliminations; null searches, errors and deadline checks retained; baseline remains selectable in developer evaluation |
| C4 Parity and measurement | complete | Full trace/finder parity, mutation/isolation tests, repeatable developer grading benchmark with construction/search attribution | Node timing informational; report observed changes, including regressions; phone validation needed before grading adoption |
| C5 Decision/handoff | complete | Update benchmark ledger and guides with integrated scheduling status, grading evidence, remaining work | Merge reviewable stages after CI; leave Wasm gameplay and broader grader port deferred unless new evidence justifies them |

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

### C5 — merged implementation and decision

Plan commit `91e7634` preceded runtime work. [PR #55](https://github.com/jschell/sudoku/pull/55) merged as `cf3cbe6`: shared message scheduling for current JS workers, explicit timer fallback, resource ownership, and foreground/background hide/exit cancellation. [PR #56](https://github.com/jschell/sudoku/pull/56) merged as `4c03f50`: isolated graph candidate, parity/proof coverage and developer study. Implementation and corrections were committed separately. All pinned engine-4/frozen engine bytes, rating evidence, packs and the Wasm binary remain unchanged.

All 444 local tests passed. Final [scheduler CI](https://github.com/jschell/sudoku/actions/runs/50234126614) and [grading CI](https://github.com/jschell/sudoku/actions/runs/50234133764) passed all six jobs each, including Node 22/24/26 rules/tests/calibration/packs and **238 Chromium/WebKit tests each with no retries reported**. Both [scheduler](https://github.com/jschell/sudoku/actions/runs/50234126690) and [grading](https://github.com/jschell/sudoku/actions/runs/50234133696) pinned rebuilds passed. Local browser binaries were unavailable; browser evidence is CI evidence. The graded PR's post-retarget merge tree exactly matched its tested head tree.

Decision: use message chunks for current JS generation workers; retain explicit compatibility fallback. Keep production grading unchanged and Wasm gameplay experimental. The graph cache reduces construction work but three-process timing is mixed, including a regression; no grading port or phone speedup is approved from that evidence. The final CI includes optional buffering enabled/disabled during hide/page exit; async validation cannot restart filling while hidden. The fallback-only browser test blocks service workers to avoid first-install navigation interfering with its capability assertion; separate offline tests retain real service workers.

## Remaining work and next concrete target

- Physical functional checks passed by user report on 2026-12-18: completion/status cleanup, cancellation, hide/resume, offline generation and optional extra generation enabled/disabled. Exact model/power/Low Power Mode/thermal conditions were not supplied. This is a manual report rather than automated telemetry or independently attested hardware. The production adapter checks the 8 ms target every four existing engine checkpoints, so its exact phone gain has not been separately measured.
- The ordered scratch candidate is implemented and measured in D0–D4 below. The Set control remains available; production grading is pinned. Next action is the [phone grading runbook](phone-grading-runbook.md): Quick then Full on diagnostics 1.3.0+, each automatically comparing all three implementations. Phone measurements precede any end-to-end generation or grading adoption proposal.
- Only expose a new phone grading experiment after repeatable developer benefit and full parity. A full-search Wasm proposal still requires boundary/trace/proof design, equivalent optimized JS baseline and the original production acceptance gates. C0–C5 implementation/evaluation is complete; the requested phone functional checks are now reported passed, while future grading optimization remains open.

### 2026-12-18 — manual validation handoff closed

User response: “Passed” after the phone checklist. Treat the requested functional cases as manual passes; no new timing measurements or device/power conditions were provided. Scheduler adoption's functional handoff is complete. Continue from the ordered DFS allocation target above only when resuming optimization; retain current production grading and all trace/proof/adoption gates.

## D — ordered traversal allocation follow-up (started 2026-12-18)

This phase implements the next target after C0–C5. Production grading stays pinned; reference and shared-graph/Set traversal remain controls. The opportunity calculation is unchanged: strong-link searches were ~29% of one profiled hybrid sample, so a 25–50% reduction in that component would conditionally reduce total generation by ~7–14%. These are scenarios, not forecasts.

| Stage | Status | Deliverable and acceptance |
| --- | --- | --- |
| D0 Scope | complete | Commit this extension before implementation; preserve every pinned engine/rating/pack/kernel identity |
| D1 Scratch traversal | complete | Explicit experimental variant; bounded path/cell/unit flags and ordered stacks; same digit/link/adjacency order, scoring, tie breaks, proof metadata and check calls; Set variant remains default/control |
| D2 Parity | complete | Exact finder and complete-grade parity, positive 3/4/5-link cases, grouped endpoints, nulls, mutation guards, cancellation and repeated/reentrant context isolation |
| D3 Measurement | complete | Three-way balanced reference/Set/scratch developer study with all outcomes, per-fixture/hard-case results and separate attribution; retain raw trial provenance |
| D4 Decision and delivery | complete | Merge isolated candidate after CI; expose a phone experiment only if benefit is repeatable. Keep production grader unchanged pending phone evidence and original gates; record continuation/defer decision |

Commit milestones separately and update this table with actual results. If measurements are weak or regress, retain that evidence rather than expanding optimization scope or choosing favorable trials. No automatic production or Wasm grading activation.

### D1 — scratch candidate implemented

Added explicit `scratch` traversal alongside the unchanged default Set traversal. Path/cell/unit membership uses bounded flags and ordered stacks local to each digit search; result metadata is copied only for a winning deduction. Branch state unwinds in `finally` on cancellation/errors. The candidate keeps digit/link/adjacency order, scoring, tie breaks and checks. Initial 24 complete grade results match production on the diagnostic corpus with uniqueness proof enabled/disabled; existing graph-control tests pass. Next: broad direct-finder/grade parity, positive/grouped cases, cancellation/reentrancy, then three-way timing. Production grader remains untouched.

### D2 — parity milestone

Thirteen focused finder/grade tests pass across scratch and graph controls. Coverage includes complete grading traces on corpus/development/generated samples, all technique fixtures, deterministic pencilmark states with positive grouped and 3/4/5-link deductions, exhaustive non-vacuous long-link proofs, exact cancellation-check counts, thrown checks/recovery, same-context reentrant calls and stale-state rejection. Scratch state remains read-only and local to each search. D1/D2 are ready for an isolated-candidate PR; D3 now adds balanced reference/Set/scratch timing and per-cohort reporting. No production grading changes or measured speedup are claimed yet.

### D3 — three-way measurement tooling

Developer CLI now accepts `--candidate=sets|scratch|all` (Set default preserved), uses a six-permutation cycle for three implementations, retains reference and direct Set→scratch pairs, and reports per-fixture/cohort data. New CLI cases validate scratch-only/all selection, trace agreement, positions and provenance. The official series uses three separate sequential processes, six repeats each on the same 52 development/corpus fixtures, with no deliberate concurrent local tests during measurement. Six repeats balance implementation positions within each fixture as well as globally; no hard-case corpus or candidate is retuned between processes. First process is promising; final decision waits for all three and CI.

### D3 — repeatable developer result recorded

Three six-repeat processes retained 2,808 timing rows with exact complete-result parity. Scratch total grading time is 29.66%, 27.36%, 22.60% below reference and 25.18%, 21.68%, 17.52% below the Set control. Hard-cohort reductions vs reference are 32.26%, 28.98%, 24.59%; median paired overall reductions are ~9.77–10.84%. All rows/statuses/trace hashes and source/input/host provenance are retained in `calibration/scratch-grading-study-node.json`; interpretation/reproduction is in `docs/scratch-grading-study.md`. Advance to a focused phone grading experiment; no end-to-end or production grading speedup is claimed. D4 builds a short standalone comparison with three paths, balanced order, warmups, progress/Stop, version/identity and partial downloads.

### D4 — phone comparison implemented; first major merge

PR #57 merged after all six CI jobs and pinned rebuild passed. The phone comparison is implemented separately at `grading-bench.html` (diagnostics 1.3.0), linked from Advanced diagnostics. It automatically compares reference/Set/scratch in balanced order with one reused worker, separate warmup rows, complete-result hash checks, grading-only compute timing, progress/Stop/hide handling, source/corpus/release identities and ISO run-start download names. Quick plans 72 checks; Full 1,092. Any mismatch/error stops the comparison and retains partial rows rather than silently recreating an unbalanced worker. New deterministic corpus/plan/summary and release tests pass locally; browser/offline/failure/download CI follows. Production grading remains unchanged.

### D4 — major merges and delivery complete

D0 plan commit `0ef1d09` preceded implementation. [PR #57](https://github.com/jschell/sudoku/pull/57) merged as `c7a0696` (scratch candidate and parity); [PR #58](https://github.com/jschell/sudoku/pull/58) as `96a9eb3` (three-way study/tooling/evidence); [PR #59](https://github.com/jschell/sudoku/pull/59) as `61e9eb6` (phone experiment, release 1.3.0 and malformed-result guards). Each milestone and corrections were committed separately. The retargeted study/phone merge trees matched their tested heads.

Validation: final phone CI passed **454 tests on each Node 22/24/26 job**, calibration/packs, both smoke jobs and **248 Chromium/WebKit tests with no retries reported** ([CI](https://github.com/jschell/sudoku/actions/runs/50345148305), [pinned rebuild](https://github.com/jschell/sudoku/actions/runs/50345148309)). Locally, the full suite passed 453 tests before the additional malformed-reply test was added; its targeted suite then passed, and final CI covers all 454. Candidate CI #57 passed 237 browser tests first attempt plus one existing release-status test on retry ([run](https://github.com/jschell/sudoku/actions/runs/50343023595)); study CI #58 passed 238 with no retries reported ([run](https://github.com/jschell/sudoku/actions/runs/50343980067)). Record retry evidence rather than implying every intermediate run was clean. Local browser binaries were unavailable; browser evidence is CI. All pinned production engine/rating/pack/kernel identities remain intact.

D0–D4 implementation/delivery is complete. The [phone runbook](phone-grading-runbook.md) specifies Quick (72 checks) then Full (1,092), one select and one file per run containing all three graders. No manual backend/scheduler/profile/worker settings or device answers are needed. Worker hashing happens outside the grading clock, errors stop an unbalanced run with partial rows, and any Stop/hide/build change aborts measurement. Page deployment is handled by the normal Pages workflow; confirm deployment/update before running.

## Next evidence gate

Phone grading results are pending. Keep production grading unchanged until the phone comparison is analyzed per fixture/cohort with failures and identities retained. A repeatable phone gain would justify a separate end-to-end generation candidate and source-version/independent-rating adoption review; it would not automatically authorize editing pinned engine sources or enabling a Wasm grader. If phone gains are weak, retain the negative evidence and defer. No additional optimization is selected from favorable developer cases alone.

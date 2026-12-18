# Scheduler phone comparison runbook (B4)

Implementation/progress: [benchmark-progress.md](benchmark-progress.md). This is a protocol, not a record of completed phone validation.

## Before running

1. Apply the Sudoku app update and open Settings → Performance diagnostics. Confirm diagnostics **1.2.0 or later** with matching page/script/cache/build identity and the 6,949-byte optimized kernel (`e1d033…`). If a newer code revision exists, record its actual identity rather than assuming it is comparable.
2. Keep the page foregrounded. Switching apps or locking stops the run; partial exports remain useful and must not be relabeled complete.
3. Record comparable conditions: device if known, browser version, charging and Low Power Mode if known, and run order. Missing metadata is allowed; do not invent temperature, exact model or battery measurements.
4. Use the same phone, scope, worker lifecycle and frozen seed set for baseline/candidate comparisons. Preserve every failure and export. Filenames include backend, Quick/Full and UTC run start; JSON records the scheduler.

## Quick smoke and attribution

Run with Backend **Compare both**, Test scope **Generation only**, Workload **Quick**, fresh workers and profiling off:

- **Current timer checkpoints**: baseline.
- **Message tasks, 8 ms work target**: first candidate, fixed at 8 ms for the initial comparison.
- Optionally **Bounded synchronous worker**: a reference for removable waiting, with hard parent termination; not a production choice merely because it is fast.

Each paired Quick generation-only run schedules eight generation trials plus eight preparation checks (16 recorded checks). Confirm selected/effective policy, actual kernel and paired puzzle equality. A failed trial stays failed; do not replace its seed. Test Stop and ordinary page responsiveness. Any reproducible correctness or responsiveness failure stops consideration of that candidate.

Run one **separate profiled Quick** candidate after the uninstrumented smoke to inspect awaited yield time, phase/finder attribution and startup stages. Do not substitute its instrumented timings for performance evidence. Fresh versus reused workers is a separate experiment; change only that control when investigating lifecycle effects.

## Full comparison

After selecting/fixing the candidate and protocol, run uninstrumented paired generation-only **Full** with fresh workers:

1. Baseline timer policy.
2. Message-task candidate, same 8 ms target and all other choices unchanged.

Each run schedules 400 generation trials plus 400 preparation checks (800 recorded checks). Keep all 50 seeds in each level/symmetry cell. On repeats, alternate baseline/candidate run order or otherwise document why conditions are comparable. Do not select a winner from one favorable seed or retune the candidate after seeing the final Full result without declaring a new experiment.

Export every run, including partial/failed ones. Compare each cell's p50/p95/max, all-attempt and successful-only distributions, failures, common-success pairs and exact puzzle outputs. Separate initialization, execution and total request time. Report the actual waiting removed using the diagnostic run, not a presumed timer clamp. Check release/corpus/kernel/source identities; different binaries or configurations must not be pooled silently.

## Completion decision

Update B4 in the progress ledger with raw artifact names/locations and digests, controls/conditions, results, negative findings, Stop/UI observations and a retain/revise/defer decision. Existing historical reports 7/8 are not fresh scheduler-candidate evidence. Unknown conditions stay unknown.

A 20% latency reduction is an experimental working target, not a guaranteed result or a replacement for the original production gate. The baseline hybrid already achieved 198/200 successes, leaving only one percentage point of success headroom on that corpus. Do not invent a harder post-hoc corpus to claim the separate ten-percentage-point success criterion.

B5 remains deferred until this evidence identifies the next bottleneck. Production activation, frozen engine changes and scheduler adoption remain separate decisions.

## Analyze the saved exports

Use the offline comparison tool from the repository root (Node 22 or newer):

```sh
node tools/compare-benchmark-reports.mjs baseline.json candidate.json --out=scheduler-comparison.json
```

The output file must not already exist. The tool hashes both exact input files, keeps per-seed outcomes and failures, and reports each backend/level/symmetry cell separately. It provides all-attempt and successful-only execution, worker-compute, initialization and total-request distributions, plus common-success paired savings. Positive savings favor the candidate. Input JSON files remain the authoritative raw evidence.

Exit 0 means the automated consistency checks passed; exit 2 writes the analysis with explicit blockers, including partial runs, missing/duplicate trials, profiling, mismatched policies/source/kernel/build, effective fallback, ordering or changed successful puzzles. Other errors (including legacy exports without canonical configuration) fail rather than infer missing choices. Do not remove blockers merely to obtain a passing comparison. Quick reports can pass consistency checks but remain smoke evidence. Puzzle equality is observational; independently validate generated solutions and uniqueness before an adoption decision.

The tool cannot verify that the same physical phone was used, or measure its thermal/power state. Review recorded conditions and retain Stop/UI observations separately. Keep baseline/candidate run order and repeats alongside the comparison; it does not automatically pool runs or declare production adoption.

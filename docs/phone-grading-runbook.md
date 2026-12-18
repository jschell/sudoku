# Phone grading comparison runbook

Open [Grading comparison](https://jschell.github.io/sudoku/grading-bench.html), or Sudoku Settings → Performance diagnostics → Advanced diagnostics → Open the three-way grading comparison.

Apply the app update first. Confirm diagnostics **1.3.0 or later** and no page/script/cache mismatch. Exact device answers are not required. Keep the phone foregrounded and unlocked; keep charging and Low Power Mode conditions unchanged if possible. Report conditions if known, without inventing unavailable thermal or battery data.

## Required runs

| Run | Workload setting | Action | Expected recorded checks |
| --- | --- | --- | ---: |
| 1 | Quick | Run comparison, then Download results | 72 |
| 2, after Quick succeeds | Full | Run comparison, then Download results | 1,092 |

All three graders run automatically: the current reference, shared graphs with Set traversal, and shared graphs with scratch traversal. There is no backend, scheduler, worker reuse or profiling setting to adjust. One reused worker and balanced ordering are fixed by the protocol. This measures JavaScript grading, not end-to-end generation or Wasm.

Quick records 36 warmups and 36 measured trials (12 per grader). Full records 156 warmups and 936 measured trials (312 per grader), using the same 52 development fixtures and six repeats as the Node study. Warmups are exported but omitted from performance summaries. Fixture inputs include intentional invalid/stuck cases; matching those grade outcomes is expected. The corpus is reused development data, not a fresh holdout.

Completion must say **Completed — all grading results matched**. Downloads begin `sudoku-grading-benchmark-quick-` or `sudoku-grading-benchmark-full-`, followed by the ISO 8601 UTC run-start timestamp. Each file contains all three implementations; separate baseline/candidate runs are unnecessary.

Keep and share partial/error exports too. Stop, app switching or screen locking cancels the worker and enables a partial download. A mismatch or worker failure stops the comparison; remaining peers are not silently replaced. If checking Stop manually, start Quick, press Stop while active, download the partial result, then rerun Quick normally.

## Interpretation and follow-up

`computeMs` measures grading wall time before result serialization/SHA-256; `elapsedMs` covers the worker request including replies and hashing. Startup is recorded separately. Every complete grading result, including ordered deductions/proof metadata, is hashed and compared across implementations/repeats outside the grading clock. Browser signals and hashes are not physical hardware attestation.

Review per-fixture/reference-cohort outcomes, warmup/failed/missing trials and source/corpus/release identity before interpreting an aggregate improvement. Preserve all trials; do not choose favorable cases or combine these grading times with previous generation times. Near-zero timer observations remain limited by browser timing precision.

The [developer study](scratch-grading-study.md) justifies this experiment but does not predict phone gains. Production grading remains pinned. A successful phone grading comparison precedes an end-to-end generation experiment and a separate source-version/rating/adoption review; it does not automatically enable the candidate in gameplay.

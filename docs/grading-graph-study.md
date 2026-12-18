# Shared strong-link graph study — 2026-12-17

## Decision

Keep the shared-graph grader experimental. Exact parity and reduced graph construction are demonstrated, but measured whole-grader benefits are small and inconsistent. Do not change the pinned production grader or begin a Wasm grading port on this evidence.

## Method

Three separate sequential Node processes on the same executor; 52 fixtures (12 diagnostic cases plus the first example in each of 40 development score bands), three measured repeats each, 156 matched pairs/process. Both implementations warm up on every fixture; order alternates by fixture/repeat. Verification is enabled. Full trace equality and hashes are checked outside timed sections. These data reuse development examples and are not an untouched holdout or phone evidence. No processes were deliberately run concurrently with each other, but shared executor contention/power/JIT state is not controlled.

[Retained compact evidence](../calibration/grading-graph-study-node.json) contains source/input hashes, host metadata, all trial timings/pairs, full-result trace hashes and per-fixture graph/search attribution. Detailed instrumented finder metrics are omitted; original local report digests are retained.

| Process | Reference total ms | Candidate total ms | Total reduction | Median paired reduction | Faster pairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 2345.5 | 2167.4 | 7.59% | 1.45% | 87/156 |
| 2 | 2138.9 | 2006.8 | 6.18% | 1.90% | 89/156 |
| 3 | 2268.9 | 2301.1 | -1.42% | 1.16% | 83/156 |

Total time includes all fixture statuses, not only solved cases. The third process regressed overall; median paired improvement does not erase that regression. Tail quantiles across this mixed set of puzzle difficulties are descriptive and are not a substitute for a per-cell phone generation p95.

## Mechanism and correctness

On the separate profiled fixture pass, graph construction falls from 1,314 builds to 558, a 57.5% reduction, with the same ordered deductions. This addresses repeated digit graph building, not all strong-link search or all grading cost. Construction timing is nested within search/finder timing and cannot be added to it. Profiling is separate from the performance rows.

Parity tests compare complete grade results (including ordered proof patterns, steps, scores, solution and uniqueness behavior) on the diagnostic corpus and representative development bands. Every technique fixture is checked against the reference finder for counts 3/4/5 and repeated calls; candidate/value/geometry mutation invalidates its context. Tests retain cancellation checkpoint counts and add positive four/five-link examples with exhaustive non-vacuous local elimination proofs. Full grading trace equality holds across every measured/warmup/diagnostic invocation in the study.

The context is allocated lazily only if a strong-link finder is attempted, scoped to one easiest-step search, and guarded by exact values/candidates plus geometry identity. No state-global cache is used. Production grader, frozen engines, packs, rating evidence and gameplay Wasm policy are unchanged.

## Reproduction and follow-up

```sh
node tools/bench-grading.mjs --sample=development --repeats=3 --out=new-study.json
node --test test/shared-graph-grader.test.mjs test/grading-benchmark-cli.test.mjs
```

Use a new output filename; existing files are not overwritten. The script includes a separate instrumented graph-rebuild control to attribute construction work. That control is not the production reference timing path.

Next candidate: reduce allocations during ordered DFS/grouped-link construction while preserving tie/ordering semantics and complete metadata, and evaluate hard cases separately. Keep optimized JS as the fair baseline before any whole-search Wasm proposal. New phone measurement and parity evidence would be required before adopting any grader change. The original Quick attribution (~92% hybrid grading time, strong-link searches only part of it) is a bottleneck observation, not a promise that this graph cache saves 92% or 29% of total generation time.

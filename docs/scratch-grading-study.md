# Ordered scratch traversal study — 2026-12-18

## Decision

Advance the isolated scratch candidate to a focused phone grading experiment. Keep production grading unchanged. Three developer processes show consistent total and hard-case gains over both production reference and the shared-graph/Set control, with exact complete-result parity. This establishes developer evidence, not phone generation performance or production acceptance.

## Method and provenance

The code/input hashes were frozen across three separate sequential Node processes. Each process uses 52 fixtures (12 diagnostic cases plus one example per development score band), six measured repeats and three implementations: reference, shared graphs with Set traversal, shared graphs with scratch traversal. A six-permutation cycle balances measured positions globally and within each fixture over six repeats. All paths warm up on each fixture; full-result checks/hashes run outside timed grading. Diagnostic construction/search attribution is a separate pass. No deliberate local test or benchmark process ran concurrently with these official measurements; executor contention/power/JIT are not controlled. No holdout examples are used for tuning.

[Compact retained evidence](../calibration/scratch-grading-study-node.json) stores all 2,808 uninstrumented trial rows using documented dictionary-indexed columns, including status/cohort/trace hashes, source/input/host identity and nested graph/search attribution. No failed or slow timing row is removed. Derived pairs are reconstructible from fixture/repeat/implementation indices. Original complete report digests are retained.

## Whole-grader outcomes

Totals sum all fixture statuses and repeats. “Hard” means the reference grader solved the fixture at 4 or 5 stars, not an independent new SE label.

| Process | Scratch vs reference, total reduction | Scratch vs Set, total reduction | Scratch vs reference, hard total reduction | Median reference→scratch paired reduction |
| --- | ---: | ---: | ---: | ---: |
| 1 | 29.66% | 25.18% | 32.26% | 9.83% |
| 2 | 27.36% | 21.68% | 28.98% | 10.84% |
| 3 | 22.60% | 17.52% | 24.59% | 9.77% |

Total savings concentrate in harder fixtures; mixed-set medians and quantiles are not a phone generation p95. Individual regressions and startup/GC variability remain in the artifact. The earlier Set-only candidate and its mixed results remain valid controls; these are new measurements under a new source identity, not pooled with the previous study.

## Correctness and mechanism

The candidate replaces per-branch path/Set copies with bounded local membership flags and ordered stacks. Result metadata is copied only for a winning deduction. Digit/link/adjacency iteration order, score offsets, tie breaks, ordered cells/units/groups and cancellation checkpoints match the reference. Each digit search owns its scratch arrays, including reentrant calls; cancellation unwinds branch state in `finally`. The Set path remains the experimental default/control.

Thirteen focused tests compare full grade results over corpus/development/generated samples and direct finders over all technique fixtures plus deterministic pencilmark states. Positive 3/4/5-link and grouped cases are covered, with non-vacuous exhaustive local proofs for long chains. Exact check counts, thrown-check recovery, repeated/reentrant contexts, read-only state and mutation guards pass. All warmup, measured and profiled complete grade results match in every study process.

## Reproduction and next stage

```sh
node --test test/scratch-strong-links.test.mjs test/shared-graph-grader.test.mjs test/grading-benchmark-cli.test.mjs
node tools/bench-grading.mjs --candidate=all --sample=development --repeats=6 --out=new-study.json
```

Use a new output file for each separate process. `--candidate=sets` preserves the older two-way control; `--candidate=scratch` compares reference and scratch only. `--candidate=all` retains direct Set→scratch contrasts. Graph construction is nested in search timing and must not be added to it.

Next: a separate phone grading comparison with all three implementations, balanced ordering, warmups outside measured summaries, complete-result hash checks, source/corpus/release identities, visible progress, hard Stop/hide handling and partial exports. Keep per-fixture/cohort outcomes and all failures. Only then evaluate end-to-end generation and any source-version/rating adoption implications. No full-search Wasm port or production grader change is approved by this developer result.

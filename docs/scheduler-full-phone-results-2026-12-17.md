# Full phone scheduler comparison — 2026-12-17

## Finding and decision

Retain the MessageChannel 8 ms candidate for the next reviewed adoption step. The uninstrumented Full run improved both backends, all eight backend/level/symmetry cells, and all cell p95 timings; it completed 400/400 generation trials without timeouts. This is one baseline-then-candidate comparison, not a repeated or counterbalanced experiment. Production scheduling has not been changed by this evidence update.

## Inputs and provenance

Raw exports remain in the conversation/Library attachments; they are not copied into the repository. Filename timestamps are UTC, while this document uses the session date in America/Los_Angeles.

| Role | Raw export | SHA-256 |
| --- | --- | --- |
| Timer baseline | `sudoku-device-benchmark-paired-full-20261218T045058Z.json` | `7ec9c1ded7c6bc380633623a4abc2418bde816adbbe2d2f353ee940c1c267e6f` |
| Message candidate | `sudoku-device-benchmark-paired-full-20261218T050557Z.json` | `6bc428f8a12b2c239ca207b0c08ad61b840ad8d63cb8670eccc43bb566965f2c` |

Both exports report diagnostics 1.2.0, coherent build `c6fe46f835af`, source `ad3838acd69dd345e64275f31df9aa309164fd5e0763bb2931fba66bf20debe2`, and corpus `d4c4703bbb933c1dafc0a7c86aea00c102370a61ed6277df222997ad9f4816fb`. The loaded 6,949-byte ABI 1 kernel is `e1d033938153adfa2b242b66202033f6327a3530a4c3d1d7a5e36187f2feb6ce`. Canonical configuration is paired / generation-only / Full / fresh workers / profiling off. Only the requested scheduler changes. All 400 preparation checks in each run succeeded. The comparison helper found no compatibility blockers; recorded environment/declared metadata matched.

Exact phone model, charging, Low Power Mode and thermal state are not independently attested by the browser data. Foreground completion does not prove Stop/UI responsiveness. No matched profiled timer baseline was collected in this new sequence, so prior timer-wait attribution is supportive historical evidence rather than a controlled attribution pair.

## Outcomes

| Measure | Timer | Message tasks, 8 ms |
| --- | ---: | ---: |
| Whole run, including preparation | 865.044 s | 298.150 s |
| JS generation successes | 196/200 | 200/200 |
| Hybrid generation successes | 199/200 | 200/200 |
| JS execution, summed all attempts | 440.404 s | 155.052 s |
| Hybrid execution, summed all attempts | 377.530 s | 112.921 s |

Whole-run wall time fell 65.5%; summed generation request time fell 64.8% for JS and 70.1% for the hybrid. These totals are descriptive, not a pooled p95 or a CPU measurement. Preparation totals also changed (JS 21.614 → 15.137 s; hybrid 24.563 → 13.099 s), so whole-run improvement is not attributed solely to generator scheduling.

Each cell has 50 attempts. Values below are all-attempt request wall time in milliseconds, nearest-rank median/p95; timeout observations are retained.

| Backend | Level | Symmetry | Successes timer → message | Median timer → message | p95 timer → message |
| --- | --- | --- | --- | ---: | ---: |
| js | 4 | rot180 | 50 → 50 | 1302 → 392 | 6244 → 1809 |
| wasm-uniqueness | 4 | rot180 | 50 → 50 | 1196 → 282 | 5284 → 1369 |
| js | 4 | none | 49 → 50 | 1904 → 631 | 6063 → 3568 |
| wasm-uniqueness | 4 | none | 49 → 50 | 1586 → 497 | 5226 → 3130 |
| js | 5 | rot180 | 48 → 50 | 1414 → 574 | 7670 → 2096 |
| wasm-uniqueness | 5 | rot180 | 50 → 50 | 1195 → 359 | 6305 → 1383 |
| js | 5 | none | 49 → 50 | 1451 → 467 | 6298 → 1735 |
| wasm-uniqueness | 5 | none | 50 → 50 | 1254 → 344 | 4882 → 1232 |

All 395 common-success baseline/candidate outputs match exactly. Within-run JS/hybrid puzzles match for all 196 common successes in the baseline and all 200 candidate pairs. All 795 successful outputs across the two runs were independently rechecked locally: supplied solutions satisfy every row/column/box and every given, and a separate capped JS solution count equals one. This validates solutions/uniqueness, not independent rating or complete grade-trace certification.

The hybrid is faster than JS in 197/200 candidate pairs; its median per-pair execution reduction is 28.38%, compared with 12.17% over the baseline’s 196 common-success pairs. The scheduling benefit therefore reveals more of the uniqueness-kernel gain; filling and grading still use JS.

## Diagnostic attribution and next step

The separate profiled Quick message-task export `sudoku-device-benchmark-paired-quick-20261218T044802Z.json` recorded four generation trials per backend. Its summed JS phase times were fill 26 ms, clue-removal uniqueness 441 ms, grading 951 ms, and awaited yield time about 1 ms. Hybrid totals were fill 28 ms, uniqueness 52 ms, grading 1,037 ms, and awaited yield time about 1 ms. Timing precision limits interpretation of near-zero waits. Grading accounts for about 92% of that hybrid sample’s generation wall time; strong-link searches 3/4/5 together used 322 ms, nested within grading. Instrumented Quick is attribution evidence, not Full timing evidence.

The scheduler comparison exceeds the 20% experimental target and every cell clears the numerical 30% plus 250 ms p95 latency condition. This does not replace the prespecified production workload, correctness, compatibility, lifecycle and responsiveness gates or approve automatic production activation. Success improves only 2 percentage points for JS and 0.5 for hybrid on this ceiling corpus, not the alternate ten-percentage-point criterion.

Remaining work: record physical Stop/UI observations and available power/device conditions; repeat in reversed scheduler order if confirming stability; review production integration as a separate change. B5 can now scope equivalent JS strong-link/graph-construction optimization from fresh grading attribution, preserving complete grade traces and proof metadata, before deciding whether any Wasm port is justified. No grading rewrite is authorized solely by these timings.

Reproduce with the raw exports and `node tools/compare-benchmark-reports.mjs baseline.json candidate.json --out=comparison.json`. Retain all failed/missing trials and raw artifacts; do not pool instrumented Quick and uninstrumented Full timings.

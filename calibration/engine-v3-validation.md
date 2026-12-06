# Engine 3 difficulty release

Engine 3 adds immediate hidden-single deductions, grouped two-strong-link patterns (including empty rectangles), and selection by actual chain score. Star boundaries, clue ranges and hard-step minimums are unchanged. Engine 2 and pack 1 remain frozen for compatibility. The new pack is a curated public-domain selection; its agreement is not an estimate of agreement on arbitrary puzzles. No human solving-time validation has been performed.

## Fresh development sample

Unfiltered same-star agreement: engine 2 **60.1%**, engine 3 **65.1%**.

## Engine 3 vs published SE

Rows: our grade. Columns: published SE rating mapped through our app boundaries, not external difficulty labels.

Unfiltered agreement is the external-alignment result. Screening only describes the observed SE path; it does not prove an excluded technique is necessary. Chain-family search limits may differ.

| ours \ SE | 1★ | 2★ | 3★ | 4★ | 5★ |
|---|---:|---:|---:|---:|---:|
| 1★ | 60 | 0 | 0 | 0 | 0 |
| 2★ | 0 | 48 | 0 | 0 | 0 |
| 3★ | 0 | 0 | 60 | 0 | 0 |
| 4★ | 0 | 0 | 0 | 68 | 0 |
| 5★ | 0 | 0 | 0 | 139 | 103 |
| stuck | 0 | 0 | 0 | 4 | 39 |

| SE level | puzzles | exact | rating-screened | exact (screened) |
|---|---:|---:|---:|---:|
| 1★ | 60 | 100% | 60 | 100% |
| 2★ | 48 | 100% | 48 | 100% |
| 3★ | 60 | 100% | 60 | 100% |
| 4★ | 211 | 32.2% | 72 | 77.8% |
| 5★ | 142 | 72.5% | 108 | 95.4% |

| SE level | trace-screened puzzles | same stars |
|---|---:|---:|
| 1★ | 60 | 100% |
| 2★ | 48 | 100% |
| 3★ | 60 | 100% |
| 4★ | 65 | 100% |
| 5★ | 6 | 100% |

Exact numeric score agreement among puzzles our grader solves: 55.4%.

| Check | Result |
|---|---|
| legacy regression: no lower stars than published SE in this sample | pass (0) |
| numeric score-floor deviations have recorded direct-quad proofs; no unreviewed cases | pass (2) |
| ≥ 99% within one star where both solve | pass (100%) |
| ≥ 90% star agreement per level on SE traces using supported named technique families | pass |
| every reference has independent SE trace evidence | pass (0) |

| Published SE score | puzzles | same stars | same score | stuck |
|---|---:|---:|---:|---:|
| 1.2 | 12 | 100% | 100% | 0 |
| 1.5 | 12 | 100% | 100% | 0 |
| 1.7 | 12 | 100% | 100% | 0 |
| 2.0 | 12 | 100% | 100% | 0 |
| 2.3 | 12 | 100% | 100% | 0 |
| 2.5 | 12 | 100% | 100% | 0 |
| 2.6 | 12 | 100% | 100% | 0 |
| 2.8 | 12 | 100% | 100% | 0 |
| 3.0 | 12 | 100% | 100% | 0 |
| 3.2 | 12 | 100% | 100% | 0 |
| 3.4 | 12 | 100% | 100% | 0 |
| 3.6 | 12 | 100% | 100% | 0 |
| 3.8 | 12 | 100% | 100% | 0 |
| 4.0 | 12 | 100% | 100% | 0 |
| 4.1 | 12 | 100% | 100% | 0 |
| 4.2 | 12 | 100% | 100% | 0 |
| 4.3 | 12 | 100% | 50% | 0 |
| 4.4 | 12 | 100% | 100% | 0 |
| 4.5 | 12 | 0% | 0% | 0 |
| 4.6 | 12 | 0% | 0% | 0 |
| 4.7 | 12 | 0% | 0% | 0 |
| 5.0 | 12 | 75% | 58.3% | 0 |
| 5.2 | 12 | 91.7% | 91.7% | 0 |
| 5.4 | 12 | 0% | 0% | 0 |
| 5.5 | 12 | 0% | 0% | 0 |
| 5.6 | 12 | 0% | 0% | 1 |
| 5.7 | 12 | 0% | 0% | 0 |
| 5.8 | 12 | 0% | 0% | 0 |
| 5.9 | 7 | 0% | 0% | 0 |
| 6.2 | 12 | 0% | 0% | 2 |
| 6.3 | 12 | 0% | 0% | 0 |
| 6.4 | 12 | 0% | 0% | 1 |
| 6.6 | 12 | 91.7% | 0% | 1 |
| 6.7 | 12 | 100% | 0% | 0 |
| 6.8 | 12 | 100% | 0% | 0 |
| 6.9 | 12 | 100% | 0% | 0 |
| 7.0 | 12 | 100% | 0% | 0 |
| 7.1 | 12 | 100% | 83.3% | 0 |
| 7.2 | 12 | 91.7% | 58.3% | 1 |
| 7.3 | 12 | 83.3% | 75% | 2 |
| 7.4 | 12 | 91.7% | 91.7% | 1 |
| 7.5 | 2 | 0% | 0% | 2 |
| 7.7 | 2 | 0% | 0% | 2 |
| 7.8 | 2 | 0% | 0% | 2 |
| 7.9 | 2 | 0% | 0% | 2 |
| 8.0 | 2 | 0% | 0% | 2 |
| 8.1 | 2 | 0% | 0% | 2 |
| 8.2 | 2 | 0% | 0% | 2 |
| 8.3 | 2 | 0% | 0% | 2 |
| 8.4 | 2 | 0% | 0% | 2 |
| 8.5 | 2 | 0% | 0% | 2 |
| 8.6 | 2 | 0% | 0% | 2 |
| 8.7 | 2 | 0% | 0% | 2 |
| 8.8 | 2 | 0% | 0% | 2 |
| 8.9 | 2 | 0% | 0% | 2 |
| 9.0 | 2 | 0% | 0% | 2 |
| 9.1 | 2 | 0% | 0% | 2 |
| 9.2 | 2 | 0% | 0% | 2 |

Possible differences inferred from scores (not verified causes):

| Cause | Puzzles |
|---|---:|
| possible WXYZ-Wing or BUG | 55 |
| possible unique rectangle or loop | 36 |
| aligned pair exclusion, VWXYZ-Wing (not implemented) | 36 |
| forcing chains, nets, aligned triple exclusion (excluded, 4.3) | 34 |
| no score-only hypothesis; see recorded trace evidence | 21 |

Unsolved by our grader: 8.3%. **PASS**

## Fresh holdout

Unfiltered same-star agreement: engine 2 **61.2%**, engine 3 **65.8%**.

## Engine 3 vs published SE

Rows: our grade. Columns: published SE rating mapped through our app boundaries, not external difficulty labels.

Unfiltered agreement is the external-alignment result. Screening only describes the observed SE path; it does not prove an excluded technique is necessary. Chain-family search limits may differ.

| ours \ SE | 1★ | 2★ | 3★ | 4★ | 5★ |
|---|---:|---:|---:|---:|---:|
| 1★ | 60 | 0 | 0 | 0 | 0 |
| 2★ | 0 | 48 | 0 | 0 | 0 |
| 3★ | 0 | 0 | 60 | 0 | 0 |
| 4★ | 0 | 0 | 0 | 70 | 0 |
| 5★ | 0 | 0 | 0 | 139 | 104 |
| stuck | 0 | 0 | 0 | 1 | 38 |

| SE level | puzzles | exact | rating-screened | exact (screened) |
|---|---:|---:|---:|---:|
| 1★ | 60 | 100% | 60 | 100% |
| 2★ | 48 | 100% | 48 | 100% |
| 3★ | 60 | 100% | 60 | 100% |
| 4★ | 210 | 33.3% | 72 | 80.6% |
| 5★ | 142 | 73.2% | 108 | 96.3% |

| SE level | trace-screened puzzles | same stars |
|---|---:|---:|
| 1★ | 60 | 100% |
| 2★ | 48 | 100% |
| 3★ | 60 | 100% |
| 4★ | 64 | 100% |
| 5★ | 16 | 100% |

Exact numeric score agreement among puzzles our grader solves: 56.3%.

| Check | Result |
|---|---|
| legacy regression: no lower stars than published SE in this sample | pass (0) |
| numeric score-floor deviations have recorded direct-quad proofs; no unreviewed cases | pass (0) |
| ≥ 99% within one star where both solve | pass (100%) |
| ≥ 90% star agreement per level on SE traces using supported named technique families | pass |
| every reference has independent SE trace evidence | pass (0) |

| Published SE score | puzzles | same stars | same score | stuck |
|---|---:|---:|---:|---:|
| 1.2 | 12 | 100% | 100% | 0 |
| 1.5 | 12 | 100% | 100% | 0 |
| 1.7 | 12 | 100% | 100% | 0 |
| 2.0 | 12 | 100% | 100% | 0 |
| 2.3 | 12 | 100% | 100% | 0 |
| 2.5 | 12 | 100% | 100% | 0 |
| 2.6 | 12 | 100% | 100% | 0 |
| 2.8 | 12 | 100% | 100% | 0 |
| 3.0 | 12 | 100% | 100% | 0 |
| 3.2 | 12 | 100% | 100% | 0 |
| 3.4 | 12 | 100% | 100% | 0 |
| 3.6 | 12 | 100% | 100% | 0 |
| 3.8 | 12 | 100% | 100% | 0 |
| 4.0 | 12 | 100% | 100% | 0 |
| 4.1 | 12 | 100% | 100% | 0 |
| 4.2 | 12 | 100% | 100% | 0 |
| 4.3 | 12 | 100% | 41.7% | 0 |
| 4.4 | 12 | 100% | 100% | 0 |
| 4.5 | 12 | 0% | 0% | 1 |
| 4.6 | 12 | 0% | 0% | 0 |
| 4.7 | 12 | 0% | 0% | 0 |
| 5.0 | 12 | 91.7% | 91.7% | 0 |
| 5.2 | 12 | 91.7% | 91.7% | 0 |
| 5.4 | 12 | 0% | 0% | 0 |
| 5.5 | 12 | 0% | 0% | 0 |
| 5.6 | 12 | 0% | 0% | 0 |
| 5.7 | 12 | 0% | 0% | 0 |
| 5.8 | 12 | 0% | 0% | 0 |
| 5.9 | 6 | 0% | 0% | 0 |
| 6.2 | 12 | 0% | 0% | 0 |
| 6.3 | 12 | 0% | 0% | 0 |
| 6.4 | 12 | 0% | 0% | 0 |
| 6.6 | 12 | 100% | 0% | 0 |
| 6.7 | 12 | 100% | 0% | 0 |
| 6.8 | 12 | 100% | 0% | 0 |
| 6.9 | 12 | 100% | 0% | 0 |
| 7.0 | 12 | 100% | 0% | 0 |
| 7.1 | 12 | 100% | 75% | 0 |
| 7.2 | 12 | 100% | 91.7% | 0 |
| 7.3 | 12 | 91.7% | 91.7% | 1 |
| 7.4 | 12 | 75% | 75% | 3 |
| 7.5 | 2 | 0% | 0% | 2 |
| 7.7 | 2 | 0% | 0% | 2 |
| 7.8 | 2 | 0% | 0% | 2 |
| 7.9 | 2 | 0% | 0% | 2 |
| 8.0 | 2 | 0% | 0% | 2 |
| 8.1 | 2 | 0% | 0% | 2 |
| 8.2 | 2 | 0% | 0% | 2 |
| 8.3 | 2 | 0% | 0% | 2 |
| 8.4 | 2 | 0% | 0% | 2 |
| 8.5 | 2 | 0% | 0% | 2 |
| 8.6 | 2 | 0% | 0% | 2 |
| 8.7 | 2 | 0% | 0% | 2 |
| 8.8 | 2 | 0% | 0% | 2 |
| 8.9 | 2 | 0% | 0% | 2 |
| 9.0 | 2 | 0% | 0% | 2 |
| 9.1 | 2 | 0% | 0% | 2 |
| 9.2 | 2 | 0% | 0% | 2 |

Possible differences inferred from scores (not verified causes):

| Cause | Puzzles |
|---|---:|
| possible WXYZ-Wing or BUG | 54 |
| possible unique rectangle or loop | 36 |
| aligned pair exclusion, VWXYZ-Wing (not implemented) | 36 |
| forcing chains, nets, aligned triple exclusion (excluded, 4.3) | 34 |
| no score-only hypothesis; see recorded trace evidence | 18 |

Unsolved by our grader: 7.5%. **PASS**

## Independent pack audit

| Stars | Puzzles | Default SE same stars | Same score | Profile-screened | Profile same stars |
|---|---:|---:|---:|---:|---:|
| 1 | 750 | 100.0% | 100.0% | 750 | 100.0% |
| 2 | 750 | 100.0% | 100.0% | 750 | 100.0% |
| 3 | 700 | 100.0% | 100.0% | 700 | 100.0% |
| 4 | 550 | 100.0% | 83.6% | 550 | 100.0% |
| 5 | 750 | 99.9% | 78.9% | 750 | 100.0% |

## Pack variety

| Stars | Maximum-score counts | Hardest-technique counts |
|---|---|---|
| 1 | 1.2: 159, 1.5: 159, 1.7: 159, 2: 158, 2.3: 115 | hiddenSingleBox: 159, hiddenSingleLine: 159, directPointing: 159, directHiddenPair: 158, nakedSingle: 115 |
| 2 | 2.5: 187, 2.6: 188, 2.8: 188, 3: 187 | directHiddenTriple: 187, nakedPair: 187, pointing: 188, claiming: 188 |
| 3 | 3.2: 137, 3.4: 136, 3.6: 136, 3.8: 136, 4: 155 | skyscraper: 137, nakedTriple: 136, xWing: 137, swordfish: 136, hiddenPair: 136, hiddenTriple: 18 |
| 4 | 4.1: 77, 4.2: 153, 4.3: 77, 4.4: 77, 5: 76, 5.2: 76, 5.4: 14 | groupedTurbot: 77, turbotFish: 76, jellyfish: 76, xyWing: 77, twoStringKite: 77, nakedQuad: 76, xyzWing: 77, hiddenQuad: 14 |
| 5 | 6.9: 1, 7.1: 187, 7.2: 188, 7.3: 187, 7.4: 187 | aic: 749, xChain: 1 |

Only 14 eligible hidden-quad puzzles were found after searching the complete published-5.4 stratum under unchanged clue and hard-step limits; all 14 are included (rare-family minimum 10). Other targeted score bands require at least 20 puzzles. Master includes available pure X-Chains and spreads AICs across 7.1–7.4; pure X-Cycles did not survive the retained acceptance and external-agreement filters. No score may exceed half a level.

## Reviewed numeric-score differences

Two development puzzles are rated 5.0 by the pinned default SE run and 4.3 by this engine. Each has a checked direct hidden-quad single; both scales assign Expert. SE defines a 4.3 direct-quad score but its default configuration does not enable that finder. The complete placement proofs are recorded in reviewed-v3-score-differences.json. These are explicit reviewed differences; any additional numeric understatement fails the release gate.

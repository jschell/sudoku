# Difficulty validation

Raw external agreement and technique-profile checks are distinct. No star boundaries or engine scores were tuned to these new samples. Holdout here means disjoint from the original calibration and the stratified development sample; it becomes a regression set after this release. No human solving-time validation has been performed.

## reference-se-v1

Rows: our grade. Columns: published SE rating mapped through our app boundaries, not external difficulty labels.

Unfiltered agreement is the external-alignment result. Screening only describes the observed SE path; it does not prove an excluded technique is necessary. Chain-family search limits may differ.

| ours \ SE | 1★ | 2★ | 3★ | 4★ | 5★ |
|---|---:|---:|---:|---:|---:|
| 1★ | 1000 | 0 | 0 | 0 | 0 |
| 2★ | 0 | 952 | 0 | 0 | 0 |
| 3★ | 0 | 48 | 1000 | 0 | 0 |
| 4★ | 0 | 0 | 0 | 638 | 0 |
| 5★ | 0 | 0 | 0 | 357 | 648 |
| stuck | 0 | 0 | 0 | 5 | 352 |

| SE level | puzzles | exact | rating-screened | exact (screened) |
|---|---:|---:|---:|---:|
| 1★ | 1000 | 100% | 1000 | 100% |
| 2★ | 1000 | 95.2% | 1000 | 95.2% |
| 3★ | 1000 | 100% | 1000 | 100% |
| 4★ | 1000 | 63.8% | 568 | 98.1% |
| 5★ | 1000 | 64.8% | 665 | 97.4% |

| SE level | trace-screened puzzles | same stars |
|---|---:|---:|
| 1★ | 1000 | 100% |
| 2★ | 200 | 100% |
| 3★ | 319 | 100% |
| 4★ | 133 | 100% |
| 5★ | 24 | 100% |

Exact numeric score agreement among puzzles our grader solves: 75%.

| Check | Result |
|---|---|
| legacy regression: no lower stars than published SE in this sample | pass (0) |
| regression: no maxScore more than 0.1 below published SE in this sample | pass (0) |
| ≥ 99% within one star where both solve | pass (100%) |
| ≥ 90% star agreement per level on SE traces using supported named technique families | pass |
| every reference has independent SE trace evidence | pass (0) |

| Published SE score | puzzles | same stars | same score | stuck |
|---|---:|---:|---:|---:|
| 1.2 | 1000 | 100% | 100% | 0 |
| 2.5 | 238 | 94.5% | 0% | 0 |
| 2.6 | 269 | 97.8% | 88.5% | 0 |
| 2.8 | 259 | 96.5% | 87.3% | 0 |
| 3.0 | 234 | 91.5% | 91.5% | 0 |
| 3.2 | 277 | 100% | 93.9% | 0 |
| 3.4 | 300 | 100% | 99.3% | 0 |
| 3.6 | 84 | 100% | 100% | 0 |
| 3.8 | 34 | 100% | 100% | 0 |
| 4.0 | 305 | 100% | 100% | 0 |
| 4.1 | 203 | 100% | 100% | 0 |
| 4.2 | 188 | 100% | 100% | 0 |
| 4.3 | 177 | 45.8% | 0% | 3 |
| 4.4 | 177 | 93.8% | 93.8% | 0 |
| 4.5 | 200 | 0% | 0% | 2 |
| 4.6 | 53 | 0% | 0% | 0 |
| 4.7 | 2 | 0% | 0% | 0 |
| 6.6 | 60 | 100% | 3.3% | 0 |
| 6.7 | 92 | 100% | 0% | 0 |
| 6.8 | 63 | 100% | 0% | 0 |
| 6.9 | 80 | 100% | 0% | 0 |
| 7.0 | 50 | 100% | 0% | 0 |
| 7.1 | 102 | 96.1% | 65.7% | 4 |
| 7.2 | 126 | 97.6% | 89.7% | 3 |
| 7.3 | 65 | 90.8% | 90.8% | 6 |
| 7.4 | 27 | 85.2% | 85.2% | 4 |
| 7.5 | 3 | 0% | 0% | 3 |
| 7.7 | 13 | 0% | 0% | 13 |
| 7.8 | 26 | 0% | 0% | 26 |
| 7.9 | 11 | 0% | 0% | 11 |
| 8.0 | 6 | 0% | 0% | 6 |
| 8.2 | 31 | 0% | 0% | 31 |
| 8.3 | 83 | 0% | 0% | 83 |
| 8.4 | 71 | 0% | 0% | 71 |
| 8.5 | 42 | 0% | 0% | 42 |
| 8.6 | 1 | 0% | 0% | 1 |
| 8.8 | 10 | 0% | 0% | 10 |
| 8.9 | 18 | 0% | 0% | 18 |
| 9.0 | 18 | 0% | 0% | 18 |
| 9.1 | 2 | 0% | 0% | 2 |

Possible differences inferred from scores (not verified causes):

| Cause | Puzzles |
|---|---:|
| forcing chains, nets, aligned triple exclusion (excluded, 4.3) | 335 |
| possible unique rectangle or loop | 255 |
| possible grouped turbot / empty rectangle / direct hidden quad | 96 |
| no score-only hypothesis; see recorded trace evidence | 76 |

Unsolved by our grader: 7.1%. **PASS**

## stratified-v2

Rows: our grade. Columns: published SE rating mapped through our app boundaries, not external difficulty labels.

Unfiltered agreement is the external-alignment result. Screening only describes the observed SE path; it does not prove an excluded technique is necessary. Chain-family search limits may differ.

| ours \ SE | 1★ | 2★ | 3★ | 4★ | 5★ |
|---|---:|---:|---:|---:|---:|
| 1★ | 50 | 0 | 0 | 0 | 0 |
| 2★ | 10 | 45 | 0 | 0 | 0 |
| 3★ | 0 | 3 | 60 | 0 | 0 |
| 4★ | 0 | 0 | 0 | 61 | 0 |
| 5★ | 0 | 0 | 0 | 168 | 106 |
| stuck | 0 | 0 | 0 | 1 | 37 |

| SE level | puzzles | exact | rating-screened | exact (screened) |
|---|---:|---:|---:|---:|
| 1★ | 60 | 83.3% | 60 | 83.3% |
| 2★ | 48 | 93.8% | 48 | 93.8% |
| 3★ | 60 | 100% | 60 | 100% |
| 4★ | 230 | 26.5% | 79 | 69.6% |
| 5★ | 143 | 74.1% | 108 | 98.1% |

| SE level | trace-screened puzzles | same stars |
|---|---:|---:|
| 1★ | 31 | 100% |
| 2★ | 14 | 100% |
| 3★ | 16 | 100% |
| 4★ | 13 | 100% |
| 5★ | 1 | 100% |

Exact numeric score agreement among puzzles our grader solves: 43.9%.

| Check | Result |
|---|---|
| legacy regression: no lower stars than published SE in this sample | pass (0) |
| regression: no maxScore more than 0.1 below published SE in this sample | pass (0) |
| ≥ 99% within one star where both solve | pass (100%) |
| ≥ 90% star agreement per level on SE traces using supported named technique families | pass |
| every reference has independent SE trace evidence | pass (0) |

| Published SE score | puzzles | same stars | same score | stuck |
|---|---:|---:|---:|---:|
| 1.2 | 12 | 100% | 100% | 0 |
| 1.5 | 12 | 100% | 100% | 0 |
| 1.7 | 12 | 41.7% | 0% | 0 |
| 2.0 | 12 | 75% | 0% | 0 |
| 2.3 | 12 | 100% | 100% | 0 |
| 2.5 | 12 | 91.7% | 0% | 0 |
| 2.6 | 12 | 91.7% | 75% | 0 |
| 2.8 | 12 | 100% | 91.7% | 0 |
| 3.0 | 12 | 91.7% | 91.7% | 0 |
| 3.2 | 12 | 100% | 91.7% | 0 |
| 3.4 | 12 | 100% | 100% | 0 |
| 3.6 | 12 | 100% | 100% | 0 |
| 3.8 | 12 | 100% | 100% | 0 |
| 4.0 | 12 | 100% | 100% | 0 |
| 4.1 | 12 | 100% | 100% | 0 |
| 4.2 | 12 | 100% | 100% | 0 |
| 4.3 | 12 | 50% | 0% | 1 |
| 4.4 | 12 | 83.3% | 83.3% | 0 |
| 4.5 | 12 | 0% | 0% | 0 |
| 4.6 | 12 | 0% | 0% | 0 |
| 4.7 | 12 | 0% | 0% | 0 |
| 4.8 | 7 | 0% | 0% | 0 |
| 5.0 | 12 | 83.3% | 83.3% | 0 |
| 5.2 | 12 | 91.7% | 91.7% | 0 |
| 5.4 | 12 | 0% | 0% | 0 |
| 5.5 | 12 | 0% | 0% | 0 |
| 5.6 | 12 | 0% | 0% | 0 |
| 5.7 | 12 | 0% | 0% | 0 |
| 5.8 | 12 | 0% | 0% | 0 |
| 5.9 | 12 | 0% | 0% | 0 |
| 6.0 | 6 | 0% | 0% | 0 |
| 6.1 | 1 | 0% | 0% | 0 |
| 6.2 | 12 | 0% | 0% | 0 |
| 6.3 | 12 | 0% | 0% | 0 |
| 6.4 | 12 | 0% | 0% | 0 |
| 6.6 | 12 | 100% | 0% | 0 |
| 6.7 | 12 | 100% | 0% | 0 |
| 6.8 | 12 | 100% | 0% | 0 |
| 6.9 | 12 | 100% | 0% | 0 |
| 7.0 | 12 | 100% | 0% | 0 |
| 7.1 | 12 | 100% | 50% | 0 |
| 7.2 | 12 | 83.3% | 83.3% | 2 |
| 7.3 | 12 | 100% | 100% | 0 |
| 7.4 | 12 | 100% | 100% | 0 |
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
| 9.3 | 1 | 0% | 0% | 1 |

Possible differences inferred from scores (not verified causes):

| Cause | Puzzles |
|---|---:|
| possible WXYZ-Wing or BUG | 60 |
| possible unique rectangle or loop | 43 |
| no score-only hypothesis; see recorded trace evidence | 39 |
| aligned pair exclusion, VWXYZ-Wing (not implemented) | 36 |
| forcing chains, nets, aligned triple exclusion (excluded, 4.3) | 35 |
| possible grouped turbot / empty rectangle / direct hidden quad | 6 |

Unsolved by our grader: 7%. **PASS**

## holdout-v2

Rows: our grade. Columns: published SE rating mapped through our app boundaries, not external difficulty labels.

Unfiltered agreement is the external-alignment result. Screening only describes the observed SE path; it does not prove an excluded technique is necessary. Chain-family search limits may differ.

| ours \ SE | 1★ | 2★ | 3★ | 4★ | 5★ |
|---|---:|---:|---:|---:|---:|
| 1★ | 47 | 0 | 0 | 0 | 0 |
| 2★ | 12 | 44 | 0 | 0 | 0 |
| 3★ | 1 | 4 | 60 | 0 | 0 |
| 4★ | 0 | 0 | 0 | 65 | 0 |
| 5★ | 0 | 0 | 0 | 161 | 104 |
| stuck | 0 | 0 | 0 | 2 | 38 |

| SE level | puzzles | exact | rating-screened | exact (screened) |
|---|---:|---:|---:|---:|
| 1★ | 60 | 78.3% | 60 | 78.3% |
| 2★ | 48 | 91.7% | 48 | 91.7% |
| 3★ | 60 | 100% | 60 | 100% |
| 4★ | 228 | 28.5% | 78 | 73.1% |
| 5★ | 142 | 73.2% | 108 | 96.3% |

| SE level | trace-screened puzzles | same stars |
|---|---:|---:|
| 1★ | 28 | 100% |
| 2★ | 7 | 100% |
| 3★ | 16 | 100% |
| 4★ | 10 | 100% |
| 5★ | 2 | 100% |

Exact numeric score agreement among puzzles our grader solves: 44.2%.

| Check | Result |
|---|---|
| legacy regression: no lower stars than published SE in this sample | pass (0) |
| regression: no maxScore more than 0.1 below published SE in this sample | pass (0) |
| ≥ 99% within one star where both solve | pass (99.8%) |
| ≥ 90% star agreement per level on SE traces using supported named technique families | pass |
| every reference has independent SE trace evidence | pass (0) |

| Published SE score | puzzles | same stars | same score | stuck |
|---|---:|---:|---:|---:|
| 1.2 | 12 | 100% | 100% | 0 |
| 1.5 | 12 | 100% | 100% | 0 |
| 1.7 | 12 | 41.7% | 0% | 0 |
| 2.0 | 12 | 83.3% | 0% | 0 |
| 2.3 | 12 | 66.7% | 66.7% | 0 |
| 2.5 | 12 | 100% | 0% | 0 |
| 2.6 | 12 | 91.7% | 83.3% | 0 |
| 2.8 | 12 | 91.7% | 91.7% | 0 |
| 3.0 | 12 | 83.3% | 83.3% | 0 |
| 3.2 | 12 | 100% | 83.3% | 0 |
| 3.4 | 12 | 100% | 100% | 0 |
| 3.6 | 12 | 100% | 100% | 0 |
| 3.8 | 12 | 100% | 100% | 0 |
| 4.0 | 12 | 100% | 100% | 0 |
| 4.1 | 12 | 100% | 100% | 0 |
| 4.2 | 12 | 100% | 100% | 0 |
| 4.3 | 12 | 66.7% | 0% | 0 |
| 4.4 | 12 | 100% | 100% | 0 |
| 4.5 | 12 | 0% | 0% | 0 |
| 4.6 | 12 | 0% | 0% | 1 |
| 4.7 | 12 | 0% | 0% | 0 |
| 4.8 | 6 | 0% | 0% | 0 |
| 5.0 | 12 | 91.7% | 91.7% | 0 |
| 5.2 | 12 | 83.3% | 83.3% | 0 |
| 5.4 | 12 | 0% | 0% | 0 |
| 5.5 | 12 | 0% | 0% | 0 |
| 5.6 | 12 | 0% | 0% | 0 |
| 5.7 | 12 | 0% | 0% | 1 |
| 5.8 | 12 | 0% | 0% | 0 |
| 5.9 | 12 | 0% | 0% | 0 |
| 6.0 | 5 | 0% | 0% | 0 |
| 6.1 | 1 | 0% | 0% | 0 |
| 6.2 | 12 | 0% | 0% | 0 |
| 6.3 | 12 | 0% | 0% | 0 |
| 6.4 | 12 | 0% | 0% | 0 |
| 6.6 | 12 | 100% | 0% | 0 |
| 6.7 | 12 | 100% | 0% | 0 |
| 6.8 | 12 | 100% | 0% | 0 |
| 6.9 | 12 | 100% | 0% | 0 |
| 7.0 | 12 | 91.7% | 0% | 1 |
| 7.1 | 12 | 91.7% | 75% | 1 |
| 7.2 | 12 | 100% | 91.7% | 0 |
| 7.3 | 12 | 100% | 100% | 0 |
| 7.4 | 12 | 83.3% | 83.3% | 2 |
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
| possible WXYZ-Wing or BUG | 60 |
| no score-only hypothesis; see recorded trace evidence | 42 |
| possible unique rectangle or loop | 42 |
| aligned pair exclusion, VWXYZ-Wing (not implemented) | 36 |
| forcing chains, nets, aligned triple exclusion (excluded, 4.3) | 34 |
| possible grouped turbot / empty rectangle / direct hidden quad | 4 |

Unsolved by our grader: 7.4%. **PASS**

## Independent audit of the shipped pack

SE v1.18.1, default techniques. These are unfiltered results, not same-profile grades. The app deliberately omits direct variants and some advanced techniques.

| App stars | Puzzles | Same stars as SE | Same numeric score |
|---|---:|---:|---:|
| 1 | 750 | 100.0% | 91.7% |
| 2 | 750 | 54.4% | 44.3% |
| 3 | 700 | 92.3% | 91.9% |
| 4 | 550 | 100.0% | 78.4% |
| 5 | 750 | 62.4% | 42.4% |

29 puzzles have app ratings more than one star above default SE. None are below SE. These gaps remain visible; they are not evidence of a proven scoring defect without comparing paths.

| App stars | Maximum-score distribution |
|---|---|
| 1 | 1.2: 363, 1.5: 322, 2.3: 65 |
| 2 | 2.6: 460, 2.8: 110, 3: 180 |
| 3 | 3.2: 29, 3.4: 79, 3.6: 14, 3.8: 3, 4: 575 |
| 4 | 4.1: 34, 4.2: 454, 4.4: 62 |
| 5 | 6.7: 4, 7.1: 303, 7.2: 372, 7.3: 70, 7.4: 1 |

## Independent restricted-profile pack check

SE direct variants, uniqueness, advanced wings and forcing nets are disabled using the pinned 46-switch mask. SE still permits grouped turbot variants under a shared switch; traces using them are explicitly screened. Chain search implementations can differ. Each level must have at least 50 screened puzzles, cover at least half its pack, and achieve at least 90% star agreement.

| App stars | Pack puzzles | Trace-screened | Same stars | Same score |
|---|---:|---:|---:|---:|
| 1 | 750 | 750 | 100.0% | 100.0% |
| 2 | 750 | 750 | 100.0% | 100.0% |
| 3 | 700 | 700 | 100.0% | 100.0% |
| 4 | 550 | 446 | 100.0% | 95.1% |
| 5 | 750 | 468 | 100.0% | 91.9% |

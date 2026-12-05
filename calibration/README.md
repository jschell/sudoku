# Calibration (engine spec §9.3, measurement M6)

Our grader is checked against published Sudoku Explainer (SE) ratings, in JavaScript, with no Java.

`reference-se-v1.txt` holds 5,000 puzzles from the [Sudoku Exchange Puzzle Bank](https://github.com/grantm/sudoku-exchange-puzzle-bank)
(public domain), which its author rated with Sukaku Explainer's default technique set: the first
1,000 at each SE star level under our `STAR_BOUNDS`. The file header gives the source and sampling.

```
npm run calibrate                       # prints the report; exits 1 if a check fails
node tools/calibrate.mjs --md=report.md # also writes it to a file
```

CI runs it on every pull request.

## Checks

SE's default set includes every technique we use plus ones we exclude, so SE can only rate a
puzzle the same as us or lower. The checks follow from that:

| Check | Why |
|---|---|
| Our stars are never below SE's | A lower grade from us means a step scored too low or an invalid shortcut |
| Our maxScore is never more than 0.1 below SE's | Same, at score level; 0.1 allows for SE's direct variants changing the path |
| ≥ 99% within one star where both solve | Spec §9.3 |
| ≥ 90% exact star agreement per SE level, on comparable puzzles | Comparable: SE's rating is not one that only a technique we lack can produce (`SE_NOT_OURS` in `tools/calibrate-lib.mjs`) |

Disagreements are grouped by cause in the report: forcing chains and nets, unique rectangles and
loops (excluded by design), and grouped turbot fish / empty rectangles (not implemented). SE's
direct variants (spec §4.3) explain most of the rest, for example SE-2★ puzzles we rate 3★.

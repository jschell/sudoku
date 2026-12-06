# Difficulty validation

Stars describe the hardest technique used by this app's restricted logical solver. They are not universal difficulty labels or predictions of human solving time. The star boundaries, engine version 2, generated-puzzle seeds and bundled pack are unchanged by this calibration update.

Run `npm run calibrate` for the legacy, expanded and holdout checks plus independent pack audit validation. CI uses checked-in evidence; Java is not a runtime or CI dependency. The full results are in [difficulty-validation.md](difficulty-validation.md).

## Evidence and limits

| Evidence | Purpose |
|---|---|
| `reference-se-v1.txt`: 5,000 published ratings | Preserve the original regression set; its Easy sample contains only SE 1.2 |
| `stratified-v2.txt`: 541 published ratings | Cover individual scores, including 1.5/2.3, naked quads 5.0, Jellyfish 5.2 and hidden quads 5.4 |
| `holdout-v2.txt`: 538 published ratings | Disjoint evaluation; after this release it becomes a regression set, so future tuning needs another untouched split |
| `reference-traces-v2.json`: 6,079 independently executed SE paths | Identify techniques actually observed, rather than infer a technique from a score |
| `disagreement-audit-v1.json`: 76 legacy disagreements | All 76 reference paths include out-of-profile steps, including the 11 Expert promotions and 17 unfinished Master puzzles. This does not prove those steps are necessary or that our search has no omissions |
| `pack-se-v1.json`: 3,500 independent default-SE ratings | Audit the actual shipped puzzles, bound to the pack's SHA-256 |
| `pack-profile-se-v1.json`: 3,500 independent restricted-SE paths | Approximate our technique set with explicit switches, then screen steps outside our supported named families |

Published data comes from the public-domain [Sudoku Exchange Puzzle Bank](https://github.com/grantm/sudoku-exchange-puzzle-bank). V2 sampling pins bank commit `d8c8ebaee0c08c412cfba96af1923dfa61c83317`. Per score, puzzles are sorted by SHA-256 of `sudoku-calibration-v2:<givens>` and alternate into disjoint development/holdout splits, excluding the old sample. Each split has up to 12 puzzles per score through 7.4 and up to 2 above it; rare scores have fewer. This is score-balanced coverage, not a population estimate of player experience. No engine scores or boundaries were tuned to these splits.

The independent rater is [Sukaku Explainer v1.18.1](https://github.com/SudokuMonster/SukakuExplainer/releases/tag/v1.18.1), original rating scale (`revisedRating=0`), batch mode off, one thread, default techniques unless the restricted mask is recorded. The artifact SHA-256 is `37831647bf1727be02c159f25aefd8602918185d79d4aee73472eff40cd6736c`. The tool runs separately; none of its code or jar is shipped with the app.

SE's default techniques include direct variants, grouped links, uniqueness rules, and other techniques this app omits. The highest score alone cannot establish which techniques occurred earlier in its path. For example, naked quads are supported at 5.0, so excluding every SE-5.0 puzzle as uniqueness-based was incorrect. Score-based screening remains labeled as a heuristic in the report and is no longer the acceptance filter when trace evidence is available.

The restricted run disables direct variants, uniqueness techniques, advanced wings and forcing nets using a pinned 46-switch mask. SE's Turbot switch also enables grouped variants that cannot be disabled individually. We screen paths containing them; chain-search scope can still differ. In the current pack, screened star agreement is 100% at every level (750/750/700/446/468 puzzles); exact numeric agreement is 100%/100%/100%/95.1%/91.9%. These figures apply to the screened paths, not all possible human solutions.

Unfiltered default-SE pack star agreement is 100%/54.4%/92.3%/100%/62.4%. There are 29 puzzles rated more than one app star above default SE. These differences remain reported; the app's UI and printed sheets describe its own technique score. Recalibrating numeric grades or adding techniques requires an engine-version change and a compatibility plan for generated codes, rather than silently rewriting pack v1.

## Gates

- Keep every unfiltered confusion matrix, numeric-score agreement, stuck count, per-score coverage and pack score distribution visible.
- Require trace evidence for every reference puzzle and disjoint v2 splits, including the previously missing scores.
- Preserve the no-understatement and within-one-star regression checks. They are empirical checks, not a theorem about two different greedy solvers.
- Require at least 90% star agreement on reference paths containing only supported named technique families. Print denominators; a small subgroup is not strong validation by itself.
- On the separate restricted-profile pack run, require at least 50 screened puzzles and at least half of each level's pack, with at least 90% star agreement.
- Validate the complete independent pack audit, pinned rater settings and pack digest on every CI run.

The clue ranges, summed effort and minimum hard-step counts remain heuristics. No player study validates them as measures of time or perceived difficulty. Pack selection now interleaves available maximum-score buckets to avoid exhausting one bucket first; puzzle contents, IDs and printed codes stay stable. This improves sequencing, not the underlying pack's technique coverage. The current Expert pack has no maximum-score-5.0/5.2/5.4 puzzles; a future diversified pack needs its own identity/compatibility design.

## Reproduce

```sh
# Public-domain source data, already checked out at the pinned commit:
node tools/sample-calibration.mjs /path/to/sudoku-exchange-puzzle-bank

# Independently execute the pinned SE jar; verifies its SHA-256 before running:
node tools/audit-se.mjs --jar=/path/to/SukakuExplainer.jar

# Rebuild the human-readable report and run every calibration gate:
node tools/validate-calibration.mjs --write-report
npm run calibrate
```

`audit-se.mjs` also accepts completed raw `--from-trace`, `--from-pack-trace`, and `--from-profile-trace` outputs from the same pinned jar/settings when refreshing metadata without rerunning Java. Raw outputs use the `STEP|%r|%s` and `FINAL|%g|%r|%R` formats from that script. Completeness is checked against each input set.

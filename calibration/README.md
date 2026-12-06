# Current engine 4

See [engine-v4-release.md](engine-v4-release.md) for current generation/grading behavior, fresh independent evidence and remaining limits. The following engine-3 evidence is historical and remains a compatibility/regression gate; `npm run calibrate` checks both versions.

# Difficulty validation — engine 3 / pack 2

The current results are in [engine-v3-validation.md](engine-v3-validation.md). Run `npm run calibrate` to check them. Engine 3 implements direct pointing/claiming, direct hidden pairs/triples/quads, grouped two-strong-link patterns (including empty rectangles), and actual-score selection across chain finders. The star boundaries, clue ranges and minimum hard-step counts are unchanged.

## What changed

The fresh development and holdout samples were frozen separately from all previous evaluation sets and excluded from pack selection. Neither engine scores nor star boundaries were tuned to those results. On the 520-puzzle fresh holdout, unfiltered same-star agreement with published SE rose from 61.2% with engine 2 to 65.8% with engine 3. This score-balanced sample intentionally includes techniques we still omit, so it is not a population estimate. All prior reports and evidence are retained; [engine-v2-README.md](engine-v2-README.md) describes the previous release.

The new 3,500-puzzle pack is a curated selection from the public-domain [Sudoku Exchange Puzzle Bank](https://github.com/grantm/sudoku-exchange-puzzle-bank), pinned at commit `d8c8ebaee0c08c412cfba96af1923dfa61c83317`. Its construction excludes every calibration/evaluation puzzle, retains the existing clue/hard-step acceptance rules, and filters for published-SE same-star agreement and numeric score within 0.1. This selection filter does not alter the grader or its evaluation samples. `pack-v2-selection.json` records the candidate counts, source scores, selection policy and pack digest.

Default-SE star agreement on the independently re-rated new pack is 100% for Easy through Expert and 749/750 for Master. This curated-pack result must not be generalized to arbitrary imported puzzles. Numeric agreement is lower (83.6% Expert, 78.9% Master); different solving paths still matter. The separately restricted-profile run achieves 100% star agreement at every level. Full unfiltered results and denominators remain visible in the report.

## Coverage and remaining limits

- Easy covers SE-style scores 1.2, 1.5, 1.7, 2.0 and 2.3; Medium covers 2.5–3.0.
- Hard now includes substantial X-Wing, hidden-pair, naked-triple and Swordfish representation alongside the 4.0 techniques.
- Expert includes grouped links, naked quads, Jellyfish and hidden quads, rather than concentrating almost entirely at 4.2.
- Master is spread over 7.1, 7.2, 7.3 and 7.4, plus the available pure X-Chain example. Under the unchanged two-hard-step rule and external-agreement filters, no pure X-Cycle hardest-technique example survived. Other puzzles can use these techniques earlier in a path.
- Hidden quads are rare: searching the entire published-5.4 stratum produced only 14 eligible examples under the retained limits. All 14 are included, with a disclosed minimum of 10 for that band; other targeted bands require at least 20. No maximum-score bucket can exceed half its level.
- Two development puzzles have valid direct hidden-quad singles at 4.3 where default SE uses naked quads at 5.0. SE defines the direct-quad score but does not enable that finder by default. Both ratings are Expert. The placement proofs and independent results are preserved in `reviewed-v3-score-differences.json`; additional unreviewed score-floor deviations fail validation.
- No uniqueness-dependent rules, guessing, forcing nets or nested chains were added. The chain search still has its existing length limit. No human study validates clue counts, summed effort, hard-step counts, solving time or perceived difficulty.

## Release gates and evidence

`frozen-v3.json` pins both fresh sample hashes and the engine source used for evaluation. It records the release criteria before the holdout was evaluated. `reference-traces-v3.json` contains 1,041 new independent SE paths (521 development, 520 holdout). `pack-se-v2.json` and `pack-profile-se-v2.json` bind independent ratings to the exact pack digest.

The independent executable is [Sukaku Explainer v1.18.1](https://github.com/SudokuMonster/SukakuExplainer/releases/tag/v1.18.1), original scale, batch mode off, one thread. Jar SHA-256: `37831647bf1727be02c159f25aefd8602918185d79d4aee73472eff40cd6736c`. The restricted run enables the new direct variants and Turbot families while disabling uniqueness, advanced wings and forcing nets; its explicit 46-switch mask is recorded. Observed technique names screen remaining unsupported families. Names alone do not prove that a step is necessary, and chain-search implementations can differ.

CI checks:

- No overlap between old references, new splits, or the new pack; required individual scores remain represented.
- Fresh unfiltered same-star agreement does not regress against frozen engine 2 overall or at any level; at least 99% of solved references are within one star.
- At least 90% star agreement on reference traces containing supported named technique families, with denominators reported.
- At least 99% unfiltered independent pack star agreement at every level. Restricted-profile coverage must include at least 50 puzzles and half the level, with at least 90% star agreement.
- Complete pack uniqueness, every deduction against its solution, clue/hard-step limits, score-variety quotas, ordering, content identity and digest checks.
- Two deterministic transforms of every new pack puzzle retain stars and maximum score: 7,000 checks.
- Frozen engine 2 and pack 1 byte hashes, old generated-code reproduction, old pack-code identity, saved-game undo, and pinned-daily compatibility.

Java and the SE jar are development-only. CI reads the checked-in evidence; neither is shipped in the app. The current fresh holdout becomes a regression set after release; future grading changes need another untouched sample.

## Reproduce

```sh
# Source checkout must be at the pinned bank commit.
node tools/sample-calibration.mjs /path/to/bank --v3
node tools/build-diverse-pack.mjs /path/to/bank --limit=1500 --workers=4
node tools/audit-se-v3.mjs --jar=/path/to/SukakuExplainer.jar
node tools/validate-v3.mjs --write-report
npm run ci
npm ci && npx playwright install --with-deps chromium webkit
npm run test:browser
```

The pack builder can resume from its explicitly supplied `--accepted=/path/to/candidate-checkpoint.json`; normal builds re-grade source candidates. All resulting puzzles are checked again in CI. The independent audit can reuse completed raw `--reference`, `--default`, and `--profile` output files from the same pinned jar/settings. Completeness and input digests are verified.

Historical engine 2 validation remains available through `node tools/validate-calibration.mjs`, which explicitly uses the frozen engine and old SE profile.

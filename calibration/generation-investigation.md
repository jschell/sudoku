# Expert / Master generation investigation — 2026-12-06

## Bank prerequisite completed

Pack 3 supplies 750 Easy, 750 Medium, 1,834 Hard, 750 Expert and 750 Master base puzzles, using independent default-SE ratings. All 3,500 pack-2 bases are retained; 1,334 distinct bank bases were added. Packs 1 and 2 remain immutable for old printed codes, saved games and pinned dailies. No transformations were manufactured to meet these counts.

The Expert mix is SE 5.0: 252, 5.2: 245, 5.4: 252, 6.1: 1. No individual score occupies more than half of levels 2–5; Easy necessarily uses the available 1.2 singles-only band. Additions exclude all existing calibration/evaluation sets. Expert selection allows one hardest-level deduction rather than the old two-step heuristic and retains clue ranges. Independent SE determines their app level even when the local solver uses a different path. This is a bank selection adjustment, not an improvement to the grader or a claim of numerical agreement.

## Measured desktop pilot

Environment: Node v24.22.3, Linux x64, Intel Xeon Platinum 8573C. Five seeded trials per level/symmetry, sequential fresh workers, eight-second target, parent watchdog at target + 2.5 seconds. These 20 trials are a small development pilot, not a reliable population estimate or iPhone timing evidence. Raw results: `generation-study-node.json`. Independent audit of every successful output: `generation-study-se.json` (pinned Sukaku Explainer v1.18.1, default techniques, original scale).

| Requested level | Symmetry | Locally accepted within 8s | Successful median | Successful p95 | All-run p95 |
|---|---|---:|---:|---:|---:|
| Expert | 180° rotational | 0/5 | — | — | 8,099.52 ms |
| Expert | None | 1/5 | 5,083.07 ms | 5,083.07 ms | 8,067.96 ms |
| Master | 180° rotational | 5/5 | 105.72 ms | 150.88 ms | 150.88 ms |
| Master | None | 5/5 | 158.15 ms | 320.01 ms | 320.01 ms |

The Expert successful p95 is just its one observation. Successful-only timing must not hide the other nine misses. No watchdog termination occurred. The eight-second budget is soft inside the old generator: a whole grade can finish after the next deadline. Observed overrun reached about 100 ms; this pilot does not bound worst-case latency.

### Difficulty alignment is a separate blocker

The one locally accepted Expert was independently SE 5.0. Of ten locally accepted Masters, **only five** were independently Master (SE ≥6.5). Four were Expert (5.6 or 6.4); one was Hard (4.5). Independent hardest techniques included wings missing from our engine (WXYZ/VWXYZ) and a uniqueness-dependent rectangle. A solver with fewer available deductions can assign an unnecessarily expensive chain even when SE finds a cheaper route. These are genuine local/default-SE disagreements, not evidence of invalid puzzles.

Expert trials rejected 184 locally generated old-class-4 puzzles because their local maximum score was below the new Expert range. The old generator's internal class 4 begins at 4.1; the application now begins Expert at 5.0. The generator also requires two hardest-old-class steps, while the expanded independently rated bank permits one. Thus simply adding 4 and 5 to `GEN_LEVELS` would expose both poor Expert yield and incorrectly aligned Master labels. Existing M4 benchmarks target the old internal class and cannot certify the new Expert category.

## Next engineering steps

1. **Target application score bands directly.** Search for 5.0–6.4 and ≥6.5 explicitly; evaluate hardest-step count in that band. Compare a one-hard-step Expert policy with the existing two-step policy before adopting it. Preserve old deterministic generators/code versions.
2. **Improve rating agreement before enabling Master generation.** Investigate missing supported wing families and the explicit uniqueness-technique policy. Any production grader changes need deduction proofs, independent audits and a fresh untouched holdout; these eleven development examples must not become the evaluation set.
3. **Improve Expert search yield.** The no-symmetry arm found the only Expert here, but 1/5 versus 0/5 is too little evidence to conclude it is better. Compare larger seeded samples, directed clue restoration and local clue mutations, reporting misses and diversity. Do not assume a faster runtime alone fixes the rare-target problem.
4. **Enforce lifecycle bounds from the parent.** Retain serial worker generation, a small buffer and immediate pack fallback. Add fine-grained grading/search cancellation or terminate-and-recreate on deadline; stop on hidden/pagehide. The study page already demonstrates parent termination without altering saved games.
5. **Measure actual minimum-supported iPhone hardware.** Open `generation-study.html`, download its JSON and compare success/timeout rates and actual wall time with foreground responsiveness, thermal behavior and battery cost. WebKit CI is functional coverage, not a physical-phone performance measurement.

Do not enable production Expert/Master generation yet. The existing worker and uniqueness machinery are reusable; a WASM rewrite is not the first demonstrated need. The measured obstacles are Expert target yield and default-SE agreement. Hardware profiling can determine whether search/grading optimization or WASM would help after those are addressed.

## Reproduce

- `node tools/study-generation.mjs --runs=5 --budget=8000 --out=/tmp/generation-study.json`
- Re-rate the successful givens using the pinned SE jar and `--format=FINAL|%g|%r|%R`, default techniques, one thread. The checked-in audit contains the exact executable hash and observed records.
- Run `npm run verify-pack` for uniqueness/regrading of all packs and the additional SE-level, provenance, exclusion, score-variety and transform checks for pack 3.

# Sudoku PWA

An installable, fully offline Sudoku game for phone, tablet and desktop: vanilla JavaScript, no account, no server, no ads.

The specification lives in [jschell/Ideas-for-projects](https://github.com/jschell/Ideas-for-projects/tree/main/sudoku-pwa):

- `sudoku-pwa/README.md`: the game and app.
- `sudoku-pwa/generation-and-grading.md`: the puzzle engine. Its §11 sets the build phases.

## Status

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Grid shapes, grid, PRNG, uniqueness solver, grid fill | Done |
| 2 | Techniques 1–12, grader, star mapping | Done |
| 3 | Techniques 13–21, chain search | Done |
| 4 | Generator, transforms, worker, benchmarks | Not started |
| 5 | Calibration against serate | Not started |
| 6 | Pack builder, `pack-v1.txt` | Not started |
| 7 | UI | Not started |
| 8 | Hints (later stage) | Not started |

## Development

Requires Node 22 or later. There are no dependencies and no build step.

```
npm test        # runs node --test over test/*.test.mjs
npm run check   # engine guardrails: no Math.random, no hard-coded 9×9 geometry, no outside imports
npm run ci      # both, as CI runs them
```

## CI

`.github/workflows/ci.yml` runs `npm run check` and `npm test` on Node 22, 24 and 26 for every pull request and every push to `main`.

Planned additions, by phase:

| Phase | Addition |
|---|---|
| 4 | Benchmark job (`tools/bench.mjs`) that uploads timings as an artifact; it never fails the build, because CI timing is not the phone measurement |
| 6 | Pack verification: header, counts, each puzzle unique and re-grading to its recorded stars, no duplicates |
| 7 | Playwright end-to-end tests in Chromium and WebKit: play, undo, offline reload, `@media print`; GitHub Pages deployment from `main` |

The iPhone checks (airplane-mode cold launch, printing from the Home Screen app, M1–M4 timings) stay manual. Desktop and CI checks supplement them; they don't replace them.

## Engine layout (so far)

```
js/engine/
  shapes.js       # GridShape constants (9x9, 6x6, 4x4), makeGeometry, shapeForLength
  grid.js         # masks, GridState, fromString/toString, place, eliminate, candidates, checks
  prng.js         # cyrb128 (UTF-8), sfc32 with int() and shuffle()
  uniqueness.js   # countSolutions, solve (singles propagation + MRV search)
  fill.js         # fillGrid: random full grid from a seeded rng
  grader.js       # grade, findEasiestStep, applyStep, starsFor, STAR_BOUNDS
  techniques/
    index.js        # ordered TECHNIQUES list {id, score, stars, find}
    common.js       # makeStep, combinations, shared helpers
    singles.js      # 1–4: full house, hidden single (box, line), naked single
    intersections.js# 5–6: pointing, claiming
    sets.js         # naked/hidden pairs, triples and quads
    fish.js         # X-Wing, Swordfish, Jellyfish
    turbot.js       # Skyscraper (4.0), Two-string Kite (4.1), Turbot Fish (4.2)
    wings.js        # XY-Wing, XYZ-Wing
    chains.js       # X-Cycle, X-Chain, AIC/XY-Chain; BFS up to 16 nodes
test/
  helpers.mjs     # independent reference solver; random unique puzzle maker (tests only)
  fixture-dsl.mjs # builds candidate states from fixture JSON
  fixtures/       # hand-built technique fixtures, one file per technique
  *.test.mjs
tools/
  check-engine-rules.mjs  # CI guardrails for the engine
```

## Technique fixtures

Each file in `test/fixtures/` holds 2–3 positive cases and one not-applicable case for one technique. A fixture starts from `givens` (optional), then removes candidates (`"5:b1!r2c1-3"` removes 5 from box 1 except r2c1–r2c3) or sets them exactly (`"only": {"r1c1": "12"}`). It lists the exact expected placements and eliminations. See `test/fixture-dsl.mjs`.

## Rules for contributors

- Grid geometry always comes from a `Geometry` (`makeGeometry(shape)`). Outside `shapes.js`, don't write literal `9`, `81`, `3` or `27` for grid sizes.
- If a number in the engine is a formula constant rather than grid geometry, end its line with `// engine-rules: allow-number`.
- Never use `Math.random` in the engine. Use `prng.js` with a seed string.
- The golden PRNG test pins the random sequence. Changing it changes every daily puzzle.

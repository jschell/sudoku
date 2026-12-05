# Sudoku PWA

An installable, fully offline Sudoku game for phone, tablet and desktop: vanilla JavaScript, no account, no server, no ads.

The specification lives in [jschell/Ideas-for-projects](https://github.com/jschell/Ideas-for-projects/tree/main/sudoku-pwa):

- `sudoku-pwa/README.md`: the game and app.
- `sudoku-pwa/generation-and-grading.md`: the puzzle engine. Its §11 sets the build phases.

## Status

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Grid shapes, grid, PRNG, uniqueness solver, grid fill | Done |
| 2 | Techniques 1–12, grader, star mapping | Not started |
| 3 | Techniques 13–21, chain search | Not started |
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
test/
  helpers.mjs     # independent reference solver; random unique puzzle maker (tests only)
  *.test.mjs
tools/
  check-engine-rules.mjs  # CI guardrails for the engine
```

## Rules for contributors

- Grid geometry always comes from a `Geometry` (`makeGeometry(shape)`). Outside `shapes.js`, don't write literal `9`, `81`, `3` or `27` for grid sizes.
- Never use `Math.random` in the engine. Use `prng.js` with a seed string.
- The golden PRNG test pins the random sequence. Changing it changes every daily puzzle.

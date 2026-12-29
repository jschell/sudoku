# Sudoku PWA

An installable, fully offline Sudoku game for phone, tablet and desktop: vanilla JavaScript, no account, no server, no ads.

The specification lives in [jschell/Ideas-for-projects](https://github.com/jschell/Ideas-for-projects/tree/main/sudoku-pwa):

- `sudoku-pwa/README.md`: the game and app.
- `sudoku-pwa/generation-and-grading.md`: the puzzle engine. Its §11 sets the build phases.

## WebAssembly implementation plan

See the [Wasm implementation plan](docs/wasm-implementation-plan.md) for current-engine benchmarks, a staged uniqueness/grading prototype, frozen-code compatibility, offline worker integration and physical-device adoption gates. An [experimental Wasm uniqueness-backed generation prototype](docs/wasm-prototype.md) and paired benchmark are available. Prebuilt puzzles remain the default; production generation and grading stay JavaScript.

## Synthetic device benchmark

Run `npm run bench:synthetic` for verified worker slowdown scenarios, or open the [device benchmark on GitHub Pages](https://jschell.github.io/sudoku/synthetic-bench.html) to export observations on a phone. It detects browser/device information automatically, requires no manual answers, and shows live test progress. See the [benchmark guide](docs/synthetic-benchmark.md) for calibration, device identity evidence, full workloads and limitations. Default stress profiles are uncalibrated; physical iPhone SE acceptance remains pending.

The next revision is specified in the [benchmark handoff plan](docs/benchmark-next-revision-plan.md), with an editable [progress ledger and next action](docs/benchmark-progress.md). It covers JS/Wasm-only selection, generation-only testing, export filenames and the measured scheduling bottleneck. Backend/scope selection, timestamped exports and Full scheduler comparisons are implemented. The [scheduler adoption/grading plan](docs/scheduler-adoption-grading-plan.md) records current JS worker integration and an isolated grading study with mixed results; the requested phone lifecycle checks were reported passed on 2026-12-18. Production grading is unchanged.

The [ordered scratch grading study](docs/scratch-grading-study.md) showed repeatable developer gains and now has a [focused phone comparison](https://jschell.github.io/sudoku/grading-bench.html), also linked from Advanced diagnostics (diagnostics 1.3.0+). Follow the [Quick/Full runbook](docs/phone-grading-runbook.md); all three JavaScript graders run automatically. Production grading remains unchanged pending phone and adoption evidence.

## Gameplay roadmap

See the [gameplay and mobile UX implementation plan](docs/gameplay-implementation-plan.md) for staged layout/navigation, printing, input, hints and session work, including acceptance criteria and migration gates. M1 is implemented in 0.9.0: reliability, compact mobile navigation and automatic print preparation with remembered choices. M2 adds digit-first input and multi-cell notes in 0.10.0. M3 adds progressive logical hints and checking choices in 0.11.0. M4 adds five saved-game slots and optional active time in 0.12.0. Physical iPhone/player and teaching acceptance remains pending; M5a adds optional notation in 0.13.0; M5b adds an offline glossary and six verified worked positions in 0.14.0.

The post-implementation [UX polish and reliability plan](docs/gameplay-ux-polish-plan.md) prioritizes save/completion recovery, navigation races, board readability, tool clarity and accessible interaction. The [gameplay comparison](docs/gameplay-comparative-review.md) reviews seven apps/projects and records which patterns fit this offline app. The [gameplay design implementation plan](docs/gameplay-design-plan.md) converts those findings into G0–G7 player-visible behaviors, dependencies and acceptance tests. Q0–Q4 are implemented through 0.19.0; automated CI is tracked per release PR. Physical-device and human acceptance remain [explicitly pending](docs/gameplay-human-acceptance.md).

## Status

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Grid shapes, grid, PRNG, uniqueness solver, grid fill | Done |
| 2 | Techniques 1–12, grader, star mapping | Done |
| 3 | Techniques 13–21, chain search | Done |
| 4 | Generator, transforms, worker, benchmarks | Done: engine 4 aligned generation and bounded workers; physical iPhone measurements pending (`generation-study.html`) |
| 5 | Calibration against published SE ratings | Done: JS check in CI (`calibration/README.md`) |
| 6 | Pack builder, `pack-v1.txt` | Done: pack 3 has 4,834 bases (750/750/1834/750/750 aligned levels); packs 1/2 retained for old codes |
| 7 | UI | Parts 1–3 done: playable game, offline/install, daily puzzles, links, Enter a puzzle, print, single window, Chromium/WebKit regression tests in CI |
| 8 | Hints and checking | Implemented: progressive basic logical hints, bounded verification worker, checking modes and assistance tracking (0.11.0); beginner teaching review pending |

## Development

Requires Node 22 or later. There are no runtime dependencies and no app build step. Browser regression tests use a pinned Playwright development dependency (`npm ci`).

```
npm test        # runs node --test over test/*.test.mjs
npm run check   # engine guardrails: no Math.random, no hard-coded 9×9 geometry, no outside imports
npm run ci      # check, tests and the SE reference check, as CI runs them
npm run bench   # M1–M4, M7 timings (quick); add -- --full for the full run
npm run calibrate   # M6: grades vs published SE ratings (calibration/README.md)
npm run build-pack -- /path/to/pinned-bank --limit=1500 --workers=4 # rebuild the diverse pack v2
npm run verify-pack # current pack plus frozen legacy pack: uniqueness and grades
npm ci && npx playwright install --with-deps chromium webkit
npm run test:browser # browser regressions, including mobile WebKit
node tools/build-site.mjs <dir>  # assemble the Pages site (precache.json, stamped sw.js)
```

Serving the repo folder as-is (for example `python3 -m http.server`) runs the game without the service worker: `sw.js` registers only on a built site and never on `localhost`. To try offline and updates locally, build the site and serve it from `127.0.0.1`.

Play at <https://jschell.github.io/sudoku/>. The engine check page is at [`check.html`](https://jschell.github.io/sudoku/check.html).

On a phone, open [`bench.html`](https://jschell.github.io/sudoku/bench.html) on the Pages site, tap **Run full**, and copy the JSON report into the spec's Measured results.

## CI

`.github/workflows/ci.yml` runs `npm run check`, `npm test`, the SE reference check (`npm run calibrate`) and pack verification (`npm run verify-pack`) on Node 22, 24 and 26 for every pull request and every push to `main`. A browser job installs the pinned test dependencies and runs Chromium and mobile WebKit regressions. A separate benchmark job runs `tools/bench.mjs` (quick) and uploads `bench-node.json` as an artifact; it never fails the build, because CI timing is not the phone measurement.

`.github/workflows/pages.yml` runs `npm run ci`, then `node tools/build-site.mjs _site`, and deploys the game (`index.html`, `app.css`, `manifest.webmanifest`, `icons/`, `sw.js`, `precache.json`), `check.html`, `bench.html`, `js/` and `puzzles/` to GitHub Pages on every push to `main`. The service worker's version is a hash of the site's files, so any change is a new version.

Browser validation:

| Phase | Addition |
|---|---|
| 7 | Playwright tests in Chromium and mobile WebKit: play, notes, undo/redo, reload, takeover, completed daily previews, storage/worker failures, restored-page handlers, offline reload and print-sheet preparation. Chromium also checks `@media print`. Runs in CI |

The iPhone checks (airplane-mode cold launch, printing from the Home Screen app, M1–M4 timings) stay manual. Desktop and CI checks supplement them; they don't replace them.

## Layout (so far)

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
    direct.js       # direct pointing/claiming and hidden sets that immediately prove a single
    grouped.js      # grouped two-strong-link patterns, including empty rectangles
    intersections.js# 5–6: pointing, claiming
    sets.js         # naked/hidden pairs, triples and quads
    fish.js         # X-Wing, Swordfish, Jellyfish
    turbot.js       # Skyscraper (4.0), Two-string Kite (4.1), Turbot Fish (4.2)
    wings.js        # XY-Wing, XYZ-Wing
    chains.js       # X-Cycle, X-Chain, AIC/XY-Chain; BFS up to 16 nodes
  generator.js    # generate, generateWithStats, generateAsync, acceptable, puzzleId
  transforms.js   # randomTransform, applyTransform, transformHash/transformId, dailyChoice
  version.js      # ENGINE_VERSION (3)
  packfile.js     # pack format: parsePack, parseHeader, serializePack, packId
js/
  main.js         # boot, screens, wiring (startup steps 4–8)
  events.js       # app-wide event bus
  game.js         # game state, moves, undo/redo, completion
  board.js        # board and number pad rendering, keyboard input
  store.js        # IndexedDB persistence with memory fallback
  puzzles.js      # puzzle choice (buffer, pack, shuffled) and buffer refill
  daily.js        # daily puzzle: dailyChoice from the pack, pinned per date and level
  link.js         # puzzle strings: checks and messages, #p= and #c= links
  code.js         # puzzle codes: encode/decode (Crockford base 32 + check symbol), codeFor
  qr.js           # QR code encoder (byte mode, level M, versions 1–10) for the print sheet
  print.js        # print sheet (blank or progress, code, QR code, optional solution page)
  lock.js         # single window: Web Locks + BroadcastChannel takeover
  worker-client.js# request/reply over the generator worker (requestId)
  gen-protocol.js # worker message handler (spec §7.6), testable in Node
  generate-version.js # current and frozen-engine code reproduction
  gen-worker.js   # module worker wrapper
  bench-core.js   # M1–M4, M7 benchmark shared by Node and the browser
  bench-worker.js # runs bench-core off the main thread for bench.html
index.html        # the game
sw.js             # service worker: precache, cache-first, versioned by build-site
manifest.webmanifest
icons/            # app icons (PNG; icon.svg is the source)
app.css           # styles and colour tokens
check.html        # engine check page
bench.html        # on-device benchmark page
test/
  helpers.mjs     # independent reference solver; random unique puzzle maker (tests only)
  fixture-dsl.mjs # builds candidate states from fixture JSON
  fixtures/       # hand-built technique fixtures, one file per technique
  *.test.mjs
tools/
  check-engine-rules.mjs  # CI guardrails for the engine
  bench.mjs               # Node benchmark; --full, --seed=, --out=
  calibrate.mjs           # SE reference check (M6)
  calibrate-lib.mjs       # reference parsing, confusion matrix, checks, report
  build-pack.mjs          # pack builder, worker_threads pool
  verify-pack.mjs         # pack verification (CI)
  build-site.mjs          # Pages site: copy files, precache.json, stamp sw.js
puzzles/
  pack-v2.txt             # current, diverse, independently audited 3,500-puzzle pack
  pack-v1.txt             # unchanged legacy content for printed codes and pinned dailies
calibration/
  reference-se-v1.txt     # 5,000 public-domain puzzles with published SE ratings
```

## Technique fixtures

Each file in `test/fixtures/` holds 2–3 positive cases and one not-applicable case for one technique. A fixture starts from `givens` (optional), then removes candidates (`"5:b1!r2c1-3"` removes 5 from box 1 except r2c1–r2c3) or sets them exactly (`"only": {"r1c1": "12"}`). It lists the exact expected placements and eliminations. See `test/fixture-dsl.mjs`.

## Rules for contributors

- Grid geometry always comes from a `Geometry` (`makeGeometry(shape)`). Outside `shapes.js`, don't write literal `9`, `81`, `3` or `27` for grid sizes. The rule check covers the engine and the board-touching UI modules.
- If a number in the engine is a formula constant rather than grid geometry, end its line with `// engine-rules: allow-number`.
- Never use `Math.random` in the engine. Use `prng.js` with a seed string.
- The golden PRNG test pins the random sequence. Changing it changes every daily puzzle.
- A change that alters grades needs an `ENGINE_VERSION` bump and a pack rebuild (`npm run build-pack`); CI fails until the pack matches.

## Difficulty validation and progress safety

Stars represent this app's hardest required technique on its chosen solving path; different apps can rate the same puzzle differently. Printing calls the numeric value a technique score. See [calibration/README.md](calibration/README.md) for the independent default-SE audit, the restricted-profile comparison, score-stratified/holdout samples and remaining limits.

Saved-game writes require active window ownership. Window takeover revokes all writes from the old window, including lifecycle saves; a restored page reloads persisted state before play. A completed daily is a preview that retains the unfinished game for Continue. Memory-only storage keeps its warning visible, and failed workers settle outstanding requests and enable the existing main-thread fallback.

The browser restoration test dispatches lifecycle events to exercise the application handlers deterministically. Actual iOS back/forward-cache eligibility, process eviction, Home Screen behavior and physical AirPrint still require device checks.

### Review follow-ups (0.8.2)

Generated-code status clears on success and failure without clearing storage warnings. Puzzle validation accepts one request at a time; closing Enter, leaving the page or losing window ownership prevents a pending result from opening a game. Address updates are coalesced to at most one per second and retry history failures without interrupting rendering. A competing window takeover waits at most five seconds before offering **Try again**; leaving the page cancels a queued takeover.

The Daily checkmark follows Statistics: a solved game earns completion credit only if its solution was not viewed. Previously finished dailies remain available as previews. A link to the same puzzle resumes local saved progress; when its digits differ, a message explains that choice.

Puzzle codes retain their existing Crockford base-32/Luhn format. After case/spacing and O/I/L normalization, the checksum detects single-symbol substitutions and many adjacent swaps, but an adjacent **0/Z** swap can go undetected (for example, `G0S0-0000-00ZD` and `G0S0-0000-0Z0D` both pass). Use the sheet's QR link when uncertain. Changing the checksum would require a new versioned format; existing printed codes remain valid.

Chromium and mobile WebKit regressions already run in CI. The review follow-ups add coverage for status cleanup, cancelled/repeated validation, history failures, Daily completion credit and competing takeovers. Physical iPhone printing, offline cold launches and generation measurements remain manual checks.

## Engine 3 and compatibility

Version 0.3.0 uses engine 3 and the more varied pack 2. The [release report](calibration/engine-v3-validation.md) compares the new grader with engine 2 on fresh evaluation sets and records independent SE ratings for every new puzzle. The older engine design in Ideas-for-projects describes engine 2; this release adds direct deductions and grouped links as documented here.

Pack format and content identity are separate: `#sudoku-pack v1 ... pack=2 ...` still uses format 1, but its IDs and codes begin with pack identity 2. The original pack file, IDs and codes are unchanged. Old generated codes explicitly run the frozen engine under `js/legacy/engine-v2/`; new codes use engine 3. Both paths work offline. Existing saved games and pinned daily puzzles keep their original board, rating and history; only replaceable generated buffers from the old engine are discarded. Printing an old pinned daily selects its original pack when rebuilding its code.

Star thresholds, clue limits, effort weights and hard-step minimums are unchanged. The new pack's agreement with independent SE is 100% by stars through Expert and 749/750 for Master; its source was deliberately curated, so this is not a claim of universal agreement or human difficulty validation. See the release report for the fresh holdout results, numeric-score differences, rare hidden-quad quota and remaining chain-family coverage limits.


## SE-aligned application levels (0.4.0)

| Application level | Sudoku Exchange category | SE rating |
|---|---|---|
| 1★ Easy | Easy | <1.5 |
| 2★ Medium | Medium | 1.5–2.4 |
| 3★ Hard | Hard | 2.5–4.9 |
| 4★ Expert | Diabolical (lower portion) | 5.0–6.4 |
| 5★ Master | Diabolical (upper portion) | ≥6.5 |

The first three levels follow the [Sudoku Exchange puzzle bank categories](https://github.com/grantm/sudoku-exchange-puzzle-bank#puzzle-difficulty). Expert and Master subdivide its Diabolical category at the existing 6.4/6.5 boundary. All five previous names are retained. New games, daily puzzles, grading labels, print sheets and new statistics share these boundaries. Easy is now the narrower SE category, rather than everything below the former 2.3 threshold.

Bundled pack-v2 puzzles use the independent default-SE ratings from `calibration/pack-se-v2.json`, published as the compact runtime sidecar `puzzles/se-ratings-v2.json`. Tests verify every rating against the audit and its exact pack SHA-256; if evidence is missing or incomplete, the app does not offer unverified pack categories. Generated, entered and legacy-pack puzzles use the local grader's **SE-style estimate**, which can differ from default SE. Stuck or ungraded puzzles remain Unrated.

The engine's original `stars` buckets remain internal generation and code-format fields; `difficulty` is the aligned application level. Frozen engine files, pack order and IDs, and old P/G codes are unchanged. Generation still fills its original buckets but selection filters by actual estimated score. New daily pins use `daily-se5:` keys and retain their precise transform for printed-code reproduction. Existing pins and in-progress games remain intact. New statistics use `se5:` keys; earlier aggregates remain visible separately because they cannot be reliably redistributed without per-game ratings.

## Expanded SE bank and generation study (0.4.1)

The default pack is now **pack 3**, with **4,834 distinct base puzzles**: 750 Easy, 750 Medium, 1,834 Hard, 750 Expert and 750 Master. It retains every pack-2 base and adds 1,334 public-domain puzzles from the same pinned Sudoku Exchange bank, excluding all calibration and holdout sets. Pack 1, pack 2, their independent evidence and all published code identities remain unchanged and available offline. Previously pinned dailies and saved games continue using their original pack.

`calibration/pack-se-v3.json` combines the existing independent pack-2 ratings with a fresh pinned default-SE run for additions. `puzzles/se-ratings-v3.json` provides the complete runtime scores. `tools/expand-se-pack.mjs` records selection provenance; `tools/verify-expanded-pack.mjs` gates the minimum per application level, full evidence/digest coverage, no lost prior bases, reference exclusion, clue limits, and two deterministic transformations of every addition. The general pack verifier checks every puzzle's uniqueness and exact local regrade.

The Expert additions permit one hardest-level deduction rather than the previous two-step selection heuristic. They retain the original clue ranges. Their application level comes from independent SE, even when the local solver takes a different path and reports a different category. This expands the SE-rated bank without changing or claiming to improve the local grader. See `calibration/pack-v3-selection.json` for the exact policy and score mix.

For on-device generation investigation, open [generation-study.html](https://jschell.github.io/sudoku/generation-study.html). It runs five seeded trials for each combination of Expert/Master and rotational/no symmetry, sequentially in workers. Each trial has an eight-second target and a parent-enforced watchdog. Stop, hiding the page, or leaving it terminates the current worker. Download the results for comparison. This diagnostic page does not change the saved game or enable hard-level background generation.

The same trials run on Node with `node tools/study-generation.mjs --runs=5 --budget=8000 --out=calibration/generation-study-node.json`. Reports include failures, off-target local scores, deadline overruns and watchdog terminations. Successful-only p95 values are explicitly separate from the all-run values. Desktop results do not validate iPhone speed, battery cost or thermal behavior. Local scores remain SE-style estimates until generated samples receive an independent SE audit.

The first measured investigation and independent audit are documented in [generation-investigation.md](calibration/generation-investigation.md). Expert succeeded in 1/10 desktop trials under eight seconds; Master generated quickly but only 5/10 outputs independently matched the Master category. Hard-level background generation remains disabled pending rating/search improvements and physical iPhone measurements.


## Engine 4 / app 0.5.0

Current generation and import grading use the SE-aligned engine 4 under `js/engine-v4/`. The original `js/engine/` directory remains engine 3 for G3 reproduction and frozen calibration; engine 2 remains under `js/legacy/engine-v2/`. Pack 3 and all previous packs are unchanged. New G4 codes reproduce aligned generation.

Expert and Master now make bounded background generation attempts, one buffered puzzle per level, with an eight-second target, parent-side worker termination/restart, per-session timeout disabling and immediate pack fallback. The grader adds ALS wings, longer strong links, aligned pair exclusion, and uniqueness deductions gated by an actual uniqueness proof. Physical iPhone p95 and battery/thermal validation remain pending; no device-speed guarantee is implied. Generated/imported difficulty remains an SE-style estimate.

The [engine-4 release report](calibration/engine-v4-release.md) records the proofs, preserved-code compatibility, fresh development/holdout results and independent audit of 200 new generated puzzles. Expert generation reached 100/100 requested SE categories; Master reached 99/100. Both met the frozen sample gate. The remaining mismatch is disclosed. Run [the device study](https://jschell.github.io/sudoku/generation-study.html) to compare old/new engines and search policies on real hardware.

## Prebuilt library / app 0.6.0

Prebuilt packs are now the default. Installation includes 250 starter puzzles (50 per level); 20 optional chunks containing another 4,584 distinct bases download as needed. Automatic refills run while connected and visible when reserves are low; Settings also provides **Download more puzzles** for one level or all levels. Offline reserves are bounded to two optional chunks per level and a 2 MiB optional-content budget. The core starter and saved games are separate from this cache.

New Easy games require **SE <1.5 and at least 36 givens**. Adding 525 independently rated, denser bases preserves at least 750 selectable bases per level: 750/750/1834/750/750. Old sparse boards and all P/G codes remain reproducible. The starter's Easy boards favor 41–44 givens. On-device generation is now opt-in; even when enabled, sparse generated candidates are filtered out of new Easy selection without changing frozen G4 reproduction.

See [library-release.md](calibration/library-release.md) for the catalog, immutable identities, cache migration, daily/offline policy, audit evidence and publication process. `npm run verify-pack` validates the library plus all retained packs. Optional content is served as GitHub Pages files, excluded from installation precaching; GitHub Actions artifacts are not used for app downloads.

### Challenge within a level (0.7.0)

On the home screen choose **Any**, **Gentle**, **Standard**, or **Challenging**, then select a star level. The choice is saved and applies to new games; Daily stays shared. Specific choices use profiled prebuilt puzzles, while Any can also use opt-in generated puzzles. Downloads refill the selected group. Settings shows matching offline counts; if a matching game is missing, an online click can download it, or the app explains the offline limitation without replacing your current game.

These are relative estimates from solving traces, not player-validated difficulty scores. Easy now has 1,065 SE 1.2 bases: 250 Gentle, 250 Standard and 565 Challenging. The 315 additions have 32–35 givens and are exclusive to Challenging; Any, Gentle and Standard retain the 36-given minimum. The [challenge release notes](calibration/challenge-release.md) describe the metrics, frozen boundaries, validation limits and play-test work needed. Build profiles with `node tools/build-challenge-profiles.mjs`, then publish metadata with `node tools/publish-library.mjs`.

### Folded puzzle sheets (0.8.0)

Home → **Print puzzle sheet** prepares distinct prebuilt puzzles from one level and challenge without replacing the current game or consuming play history. Choose two puzzles for one landscape face, or four for a one-sheet duplex booklet. The four-page order is front **4 | 1**, back **2 | 3**. Fold vertically along the centre guide to get portrait pages. Each panel has its own reopen code and QR link.

Use A4 or Letter landscape, actual size/100%, and disable browser headers/footers. For four puzzles, enable double-sided printing and **flip on the short edge** in the printer dialog. The app requests landscape but cannot set printer duplex options. Prepare completes downloads before the separate Print click, so browser print permissions still apply. If a Home Screen app cannot print, open Sudoku in Safari and prepare the sheet there. Offline batches use cached puzzles; insufficient matching reserves show an explanation. Individual game printing and optional solutions remain available through the game's Print button.

Version 0.8.1 compacts folded sheets for iOS print enlargement: 88 mm grids, a side-by-side QR/identifier footer, indivisible panels and explicit print-height resets. Automated checks cover enlarged WebKit print-layout bounds and Chromium PDFs at 120% with footer space, for both two- and four-puzzle sheets. Actual iOS PDF output still requires a device check; desktop WebKit is not the iOS print pipeline.

### Input and notes (0.10.0)

**Cell first** is the existing default: select a cell, then a digit. **Digit first** keeps the chosen keypad digit active so you can tap several cells. Repeating a placed digit leaves it in place; use Erase to clear it. The input-order preference is remembered; armed digits and selections reset on reload.

**Select notes** selects empty cells without placing final digits. Choose **Add** or **Remove**, then a keypad digit to edit all selected notes in one undoable action. Tap cells to toggle selection, use **Clear selection**, or press Escape to reset the tools. Desktop shortcuts: Ctrl/⌘ click, Shift+arrow to extend a selection, and Space to toggle the focused cell. Matching placed digits and pencil marks receive emphasis when Highlight the same digit is enabled.

**Auto notes** offers **Add missing notes** (fill only unnoted empty cells, preserving existing eliminations) and **Replace all notes** (recalculate all empty cells from placed digits, restoring removed candidates). Undo reverses the entire operation. Notes remain player annotations, not proof that a candidate is logically possible after advanced eliminations.

### Hints and checking (0.11.0)

**Hint** reveals the technique first, then **Show area**, **Explain**, and optional **Apply**. Full houses, singles and locked candidates are supported. Apply is one undoable move. Pencil marks are annotations; hints reconstruct candidates and verify puzzle uniqueness independently. Locked-candidate progress is independently replayed, survives reload, and participates in undo/redo. Hints stop with an honest message when a harder technique is needed or placed entries need correction.

Settings offers **Conflicts only** (default), **Check on request**, or **Immediate checking**. Clash triangles identify repeated digits in a unit. A correctness check uses × to mark entries that disagree with the verified unique solution; it does not reveal solution digits. Checks/hints run in a separate cancellable worker, with a two-second deadline and no main-thread solver fallback.

New completions distinguish **Unassisted**, **Guided** and **Earlier assistance unknown**. Hint/check requests mark a finish Guided, even if no supported hint is found. Applied hints, requests, checks and full-solution reveals are recorded separately; undo does not erase assistance usage. Earlier totals stay intact and are not retroactively labelled unassisted. Full-solution reveals retain their prior exclusion from Completed. Beginner teaching review and physical-device acceptance remain pending.

### Saved games and active time (0.12.0)

Keep up to **five saved games**. Home lists each puzzle's progress with **Resume** and **Remove**. New games, Daily and imports keep the other sessions. When all slots are full, choose a saved game to remove before starting another; removal records abandonment. Session identity is independent of puzzle identity, so two copies can keep different progress.

Settings → **Show active play time** enables the optional display. Time counts only while a visible game is active and owned. **More → Pause game** pauses time and hides the board; Resume or Escape returns to play. Home/Settings, switching games, backgrounding and window takeover also stop the clock. Checkpoints persist every 15 seconds and on normal shutdown; a crash can lose the last uncheckpointed interval. Reload never adds wall-clock time spent away. Earlier games/history retain unknown prior time.

Migration keeps an exact legacy current-game recovery copy and atomically creates the session collection and active pointer without changing IndexedDB's database version. Existing cells, notes, undo/redo, assistance and logical hint progress remain intact. Daily pins, statistics, puzzle codes and immutable engine banks are preserved.

### Optional advanced notation (0.13.0)

Enable **Advanced notation and personal marks** in Settings, then choose Values, Notes, Corner or Centre from the **Layer** picker beside the input controls. **Personal marks and help**, below the keypad, contains the mark palette and optional help. Each note layer has its own view to keep a small board readable; a dot means notes in another layer. Accessible cell names describe all layers. The default stays ordinary notes; turning advanced tools off preserves annotations.

C selects Corner, M selects Centre, N toggles ordinary notes, and Escape resets tools. In Select cells mode, Add/Remove edits the chosen numeric layer in one undo transaction. Erase clears only the selected Corner/Centre layer, including a multi-cell selection. Choose Circle, Triangle or Diamond to set a personal mark, or Clear marks to remove one; each mark combines shape, label and tint. Givens cannot be annotated. Marks are personal labels, never correctness feedback.

Placing a final value clears that cell's corner/centre digits and ordinary notes, retaining its personal mark. Undo restores all affected layers together. Peer cleanup, automatic notes and hint eliminations affect only ordinary notes. New annotations use an independent versioned object; legacy cells/history/redo retain their original meaning. Unsupported future annotation formats stay saved and show an update message.

Annotations stay in saved games on this device. Existing progress URLs and printouts carry entered digits only, with explicit text in the print dialog and progress sheet. There is no full-state sharing format in this release. Physical phone/player acceptance remains pending.

### Learn & practice (0.14.0)

Open **Learn & practice** from Home or **More** in a game. The offline glossary covers full houses, naked/hidden singles and pointing/claiming locked candidates. Six fixed worked positions include separate box/line hidden-single examples. These are introductory worked examples, not an unlimited exercise bank or a validated curriculum. Before you try explains prerequisites and common pitfalls.

Choose a technique example, select an empty cell and digit, then Check the placement/removal. Candidate display is optional and lists every digit legal from the shown entries. **Show area**, then **Show explanation**, progressively reveals help; an answer after the explanation is labelled Reviewed. Other answers are described as outside this exercise's target step, since other valid deductions may exist. Restart resets only the example. Arrow/digit keys and Space work on the practice board.

Practice never mutates a Game, uses a saved-game slot, changes assistance/history/statistics, or adds exercise state to URLs. Active game time pauses while learning; Back restores the originating game or Home. Practice state is transient and is discarded on reload. No network, analytics, account or runtime solver is needed.

`tools/build-practice-data.mjs` deterministically regenerates the versioned `js/practice-data.js` artifact from six audited hint fixtures. Tests independently check each named technique's premises, complete legal candidates, unique solution and forced-value contradictions for every offered effect. The examples have no star/challenge assignments; historical banks, engines and ratings remain unchanged. Beginner teaching review, physical-phone checks and consented difficulty/keypad play tests remain outstanding.

### Save recovery and navigation (0.15.0 / Q0)

Failed move saves retain their dirty game and block replacement until retry. A solved game first writes its complete state to a session journal, then commits history/statistics atomically. A failed completion remains labelled unsaved and can be retried or recovered from its journal on reload, without duplicate credit. The active window refuses a requested handoff if its save fails. Visit-only memory operation is labelled separately. Browser/OS termination can still lose changes that no backend successfully wrote. Navigation tokens prevent earlier asynchronous requests from overriding a later destination. Q1–Q4 interface/learning work and physical-device acceptance remain open.

### Board and tools (0.16.0 / Q1)

Games returns to saved games and level selection; the gear opens Settings directly. Choose Value/Notes (plus Corner/Centre when enabled) with the single Tool control. Input order remains independent. N toggles notes; C/M select advanced layers. Auto notes and checking are in More. In conflict-only mode, checking explains the policy without recording a check. Cell detail shows all stored annotations at a larger text size, with previous/next navigation. Portrait grids use the available width; larger text can scroll to controls. Both boards have semantic rows and roving focus. The existing two-row keypad remains pending physical comparison with 3×3; VoiceOver and physical-phone acceptance remain pending.

### Saved-game recognition and explicit notes (0.17.0 / Q2)

Saved games include a board preview, short session identity and last-played information. Older saves show an unknown last-played time until actually resumed; revision/save timestamps are not substituted. Auto notes explicitly changes ordinary Notes, then switches to that view. Cell detail provides a larger all-layer inspection view; advanced layers and marks remain independent.

### Learning flow and paper exercises (0.18.0 / Q3)

A logical hint links directly to its lesson, with the game saved and active time paused. Practice offers Next example, Show board and Back to puzzle. Learn → Print learning examples selects four audited positions for a folded booklet (one landscape sheet, double-sided, short-edge flip); each example also offers an individual portrait print. Legal candidate marks and task prompts are included. Optional explanations print separately and are off by default. Exercises do not change game saves or statistics. Native iPhone printing and beginner explanations remain pending human acceptance.

### Learning progression (0.19.0 / Q4)

Learn now offers 24 audited positions: the original six demonstrations plus eighteen additional, independently selected puzzle bases. Each family has a small demonstration → guided → fresh-attempt sequence. Fresh only means not opened/explained during the current visit; earlier exposure is unknown. Restarted, reopened or printed-answer work is review. No mastery score or persistent learning record is introduced. The paper-print picker includes all 24 positions.

Regenerate with `node tools/sample-practice.mjs && node tools/build-practice-data.mjs`. Tests cover deterministic selection, distinct bases/orientations, full candidate enumeration, technique premises and contradiction proofs for every accepted effect. [Human acceptance tasks](docs/gameplay-human-acceptance.md) and [advanced hint inventory](docs/hint-adapter-inventory.md) identify the remaining evaluations and separately scoped adapters.

0.19.1 release polish: paper tasks use writing/cross-out instructions; unavailable native learning printing explains how to reprepare lessons in Safari without offering an unrelated puzzle link. Saved-game short identities derive from the full session key, including legacy sessions of the same puzzle. Invalid legacy timestamps remain unknown.

### Faster learning access (0.20.0)

From play, **Learn → Start practice** opens an exercise in two taps. Each technique has one primary action: continue its unfinished attempt, or start the first example not yet opened/explained in this visit. Explicit example choices remain available with readable labels such as **Practice 1 · Box**, alongside direct **Print** buttons. The print picker uses the same labels. Printing from the list does not open or reset an exercise.

After an exercise has been opened, Home offers **Continue practice** to restore the exact current exercise, cursor, answer, help stage and feedback in one tap. This is the current visit’s transient state; reload still discards practice state and never changes game saves or statistics. Next example, Print example and Back to puzzle/Games share one action group beside practice controls. Advanced marks, puzzle history, assistance and active-time behavior remain unchanged.

### Multi-sheet puzzle printing (0.21.0)

Home → **Print puzzle sheet** → **Double-sided folded sheets** now offers 1–5 sheets (4–20 distinct puzzles). Choose **One combined booklet** to nest the sheets in the preview's order and fold them together, or **Separate folded sheets** to fold each sheet independently. Each printed face contains two portrait puzzles with their existing codes and QR links. Level, challenge, sheet count, assembly and rotation choices are remembered. Preparing or printing never consumes play history or replaces a saved game.

Enable **Rotate back sides 180°** if puzzles on the back print upside down and the printer cannot change its flip edge. It rotates the entire back face, including both puzzles and their identifying information. Test one sheet first. Use A4 or Letter landscape, actual size/100%, one printer page per sheet, and double-sided printing. Start with short-edge flip; printer/browser rotation may require the other edge or the app's rotation option. The app cannot set the printer's duplex controls. Physical AirPrint and fold alignment still need a device/printer check.

### One-tap Notes toggle (0.22.0)

The visible **Notes off / Notes on** button switches between final numbers and ordinary pencil notes in one tap. The active state uses both text and highlighting; the **N** shortcut stays synchronized. Switching preserves the selected cell and any armed digit in digit-first mode. Toggling off while selecting several note cells ends selection without changing their contents. Advanced notation retains its separate **Advanced tool** selector; when Corner or Centre is active, the Notes button names that layer and switches directly back to final number entry. Input tools still reset on reload and obey the existing ownership/completion guards.

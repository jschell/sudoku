# Prebuilt puzzle library — app 0.6.0

Prebuilt, independently SE-rated puzzles are the default. On-device generation remains available through an opt-in Settings checkbox and is off by default, including for existing users who have not chosen it. Old generated codes still reproduce their boards offline.

## Selection and counts

New 1★ games require **at least 36 givens and SE <1.5**. The clue floor is a selection policy, separate from SE's hardest-technique score. It is not a validated predictor of human difficulty. Existing saved boards, imported puzzles and explicit old codes retain their original content and grading. The original 750 Easy bases included only 225 at 36+ givens, so 525 distinct, denser bases were added from the same pinned public-domain SE bank, excluding published packs and all prior development/holdout samples. The pinned default SE executable independently rated all additions. Their raw audit and executable/input/output hashes are retained in `pack-se-v4.json` and `pack-se-v4-output.txt`.

Bank identity 4 contains the additions. Banks 1, 2 and 3 are unchanged, including the sparse Easy puzzles needed to reproduce earlier codes. Bank identity is distinct from engine version: bank 4 was serialized with frozen engine 3; current generated G4 codes still use engine 4.

The selectable library has 4,834 distinct bases: **750 Easy, 750 Medium, 1,834 Hard, 750 Expert, 750 Master**. The 525 sparse original Easy bases remain available through their old codes but are not offered as new 1★ games. Shuffled equivalents were not used to pad the count.

The immutable starter contains **250 puzzles, 50 per level**. Its Easy puzzles favor denser boards: eight have 44 givens and 42 have 41. The other levels sample their available SE score bands. The remaining 4,584 bases are partitioned into **20 immutable optional chunks**, each up to 250 puzzles. Chunks preserve original global puzzle IDs and index positions; a chunk is a transport unit, not a new puzzle-code namespace.

## Requests and storage

- Startup fetches only the bootstrap catalog and 26,126-byte starter. Optional content is excluded from service-worker installation precaching. Previously cached optional chunks are restored without a network dependency.
- While the app is visible and connected, automatic downloads obtain an initial reserve per level, then refill when fewer than 25 unplayed resident puzzles remain. Catalog freshness checks are throttled to 15 minutes. Automatic fetching respects the browser's Save-Data preference when available.
- Settings provides a **Download more puzzles** action targeting one level or all levels, per-level offline counts and download/retry status. Explicit requests can retry after a failure. A failed/offline download never blocks a new game from the starter or existing reserve.
- The optional content cache keeps at most two chunks per level, under a 2 MiB raw-content budget including cached catalogs and legacy archive data. Only downloaded content is evicted. Saved/current games and pinned dailies store their complete puzzle independently; eviction does not delete progress. If storage writes fail, a bounded temporary reserve remains usable for that visit and the UI reports that limitation.
- New daily choices use the immutable starter pool so all installs choose the same daily offline, regardless of downloaded chunks. Previously pinned dailies remain pinned. Their old printed codes can be reproduced using immutable bank metadata without fetching an entire bank.
- Explicit P1/P2/P3 codes load their immutable archive only when needed. Current P3/P4 codes resolve from starter/chunks where possible. Previously installed archive files are migrated out of old application caches on service-worker activation before those caches are retired. Missing, uncached old content requires one online fetch, after which it can be reopened offline while retained. G2/G3/G4 engine modules remain in the core offline installation.
- Downloads are aborted on hiding/leaving the page or losing the application lock. Stopped requests cannot replace a newer run or admit stale content. Checksums, row identities, score bands and clue floors are verified before downloaded rows are admitted.

Browser storage can still be cleared or evicted by the browser/user; app-level cache eviction is separate from that browser behavior. No claim of unlimited or irrevocable local storage is made.

## Publication

`tools/publish-library.mjs` deterministically partitions audited banks, writes content-addressed optional filenames, and binds every descriptor to its byte count and SHA-256. The mutable `packs/catalog.json` is fetched separately; `puzzles/library-bootstrap-v1.json` and `puzzles/starter-v1.json` are immutable core fallbacks. Published banks, starter identities and existing chunk descriptors cannot be silently rewritten. Catalog entries can be extended without changing the app cache version; `tools/build-site.mjs` hashes and precaches core files only. The archives/chunks are still copied to the GitHub Pages site for on-demand HTTP delivery.

The current publisher covers banks 3/4; further distinct audited banks can extend the catalog while retaining existing descriptors. Existing P codes support bank identities 1–8 and up to 8,192 indices per bank; a future extension beyond that address space must introduce a new code format rather than reuse old IDs. Workflow artifacts are development outputs, not the runtime distribution channel.

Run `node tools/build-beginner-bank.mjs BANK candidates.json`, independently rate those givens with the pinned SE jar, and pass its output for final selection. The builder refuses to change an already published bank 4. Run `node tools/publish-library.mjs` for deterministic distribution files. `tools/verify-library.mjs` checks complete original-identity/independent-rating coverage, clue floor, minimum per-level counts, distinct bases, reference exclusions and the fresh beginner audit. General pack verification checks all 525 additions for uniqueness and exact local regrading. Tests cover download policy, cache corruption, byte/count limits, offline codes, daily-code metadata, cancellation races, unavailable storage and migration from old caches.

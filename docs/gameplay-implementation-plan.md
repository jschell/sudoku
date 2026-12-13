# Gameplay and mobile UX implementation plan

Status: M1 shipped in 0.9.0. M2 input and notes is implemented for 0.10.0; automated acceptance is tracked in [PR #30](https://github.com/jschell/sudoku/pull/30). M3 checking and progressive logical hints is implemented for 0.11.0; automated acceptance is tracked in [PR #31](https://github.com/jschell/sudoku/pull/31). M4 concurrent sessions and active time is implemented for 0.12.0; acceptance is tracked in [PR #32](https://github.com/jschell/sudoku/pull/32). Physical iPhone, player and teaching acceptance remain pending. M5a notation is implemented for 0.13.0; M5b practice is implemented for 0.14.0; acceptance evidence is recorded in its implementation PR.

Post-implementation follow-up: the [UX polish and reliability plan](gameplay-ux-polish-plan.md) records save-failure, navigation, accessibility and interface issues found after M1–M5. The [comparative review](gameplay-comparative-review.md) evaluates patterns from seven other apps/projects. Feature implementation is complete; those quality issues and human acceptance remain open.

Baseline: app 0.8.2, main `106d8771546a41c3cf9521a3e219f30f1741e5c9`.
Last reviewed: 2026-12-12 (America/Los_Angeles).

## Objective and scope

Make frequent play and print actions quick, clear and comfortable on small phones. Retain the offline, account-free vanilla-JavaScript architecture. Deliver layout/navigation first, input efficiency second, and teaching assistance through separately validated work. This plan is an implementation handoff: unchecked items are future work, not existing capabilities.

The screenshot review exposed a Settings explanation in the title's horizontal flex row, long native selects expanding the print form beyond the viewport, and repeated configuration/preparation steps. At the 0.8.2 baseline, gameplay included cell-first entry, manual notes, peer-note removal, candidate fill, undo/redo, conflict highlighting and remaining-digit counts. Sticky digits, multi-cell editing, candidate-digit highlighting, next-step hints and multiple unfinished games were missing then; M2–M4 subsequently implemented them. The follow-on plan addresses the remaining interaction and reliability gaps.

Reference patterns: [Logic Wiz](https://apps.apple.com/us/app/sudoku-classic-number-puzzles/id6443815428) for sticky digits, multiple selection, error modes and concurrent games; [SudokuPad](https://beta.sudokupad.app/) for advanced notation and keyboard tools; [Good Sudoku](https://www.playgoodsudoku.com/) for staged help and technique practice; [Sudoku.com](https://easybrain.com/sudoku) for accessible notes/checking controls. These references establish feature patterns, not benchmarked usability or permission to copy their assets.

## Constraints

- Preserve P/G code reproduction, old banks/chunks, original SE evidence and frozen engines. Add runtime adapters outside frozen engine directories; do not edit historical generator/grader bytes.
- Keep Easy's existing selection policy: Any/Gentle/Standard at least 36 givens; Challenging at least 32. Keep all five SE boundaries and shared Daily identities.
- Preserve current saves, pending writes, history, statistics, imports and offline startup. Preference changes and print preparation must not abandon a game.
- Keep download integrity, optional-cache limits, cancellation and single-window ownership guards. A failed async action must not replace the displayed game.
- Retain an explicit user Print click after async preparation for Safari browser activation. CSS cannot configure physical printer duplex options.
- Treat relative challenge ranks as estimates. Human difficulty validation and actual iPhone PDF confirmation remain outstanding.
- Avoid adding permanent controls that shrink the small-phone board unnecessarily. Keep advanced tools optional and discoverable.

## Delivery sequence and ledger

| Release | Work | Depends on | Size | Status |
|---|---|---|---|---|
| M1 | P0 reliability, P1 mobile layout/navigation, P2 print workflow | Existing baseline | Medium | Implemented; device acceptance pending |
| M2 | P3 sticky input, note highlighting, multi-cell notes | M1 | Medium/large | Implemented; device/player acceptance pending |
| M3 | P4 checking modes and first logical hints | M2 input/state contract | Large | Implemented; teaching/device acceptance pending |
| M4 | P5 concurrent sessions, active time and progress | M1; assistance fields from M3 | Large | Implemented; device acceptance pending |
| M5a | P6 optional notation and personal marks | M2–M4 | Medium/large | Implemented; device/player acceptance pending |
| M5b | P6 offline glossary and verified exercises | M5a | Medium/large | Implemented; human evaluation pending |

Sizes are relative scope estimates, not elapsed-time commitments. Ship and evaluate each release before broadening it. Split releases into independently reviewable PRs when a coherent change becomes too large. Each implementation PR must update this ledger and its acceptance evidence.

## P0 — Reliability prerequisites

Files: `js/lock.js`, `js/library.js`, focused tests.

- [x] Handle rejection of the initial Web Locks request. The outer `acquire()` must always settle. Show a controlled retry/error state or use an explicitly guarded fallback; do not silently permit two writers because acquisition errored.
- [x] After legacy-archive resolution prunes optional content, rebuild the exposed puzzle list and offline status.
- [x] Add fault-injection tests: rejected lock request produces no unhandled rejection or indefinitely pending startup; reduced cache budget evicts a chunk and immediately removes it from the selectable view/count.

Evidence: both cases were reproduced in the read-only review. Lock rejection was injected, not observed in normal browsing. Stale-cache behavior was reproduced with a 500,000-byte budget; the current 2 MiB default-budget scenario did not trigger it. Preserve the existing competing-takeover and saved-progress tests.

## P1 — Mobile layout and navigation

Files: `index.html`, `app.css`, `js/main.js`; extract a small navigation/UI helper if useful rather than introducing a framework.

- [x] Restrict Settings header to Back and title. Move rating ranges, grading provenance and clue policies into a collapsed About difficulty section.
- [x] Group settings with short labels and optional helper text. Move generation and versions into an Advanced/About disclosure. Keep offline availability and manual downloads visible for recovery.
- [x] Make dialogs fit the viewport: bounded height, vertical scrolling, single-column labels on narrow screens, `min-width: 0` controls, `minmax(0, 1fr)` grid tracks, and wrapping action rows. Keep primary actions reachable above browser chrome/safe areas.
- [x] Give Play, Print, Statistics and Settings direct access on menu screens. Provide direct Settings access while playing without the Home detour. Keep the play header compact.
- [x] Show a concise remembered level/challenge summary. Put technical explanations behind help. Keep existing one-tap level selection until a replacement has equal or better measured interaction cost; do not replace it with a mandatory picker-plus-Start flow.
- [x] Add Next puzzle after completion using the solved puzzle's level and remembered challenge. Mid-game replacement still clearly communicates what happens to unfinished progress.
- [x] Move full-solution reveal into a secondary game-actions surface. Preserve the explicit confirmation and existing solution-seen/statistics semantics.
- [x] Rename Fill to Auto notes/Add missing notes, matching current behavior. Keep undo/redo and keyboard access.

Acceptance: no horizontal overflow or clipped selects/actions at 320×568, 375×667 and 390×844 CSS pixels, in portrait/landscape, light/dark, with larger text. Scrolling vertically is allowed. Maintain at least 44 CSS-pixel action targets where feasible; do not force a nine-key row into an undersized phone width. Preserve visible focus, accessible names, Escape/back behavior and return focus after dialogs.

Navigation acceptance (app actions, excluding browser/printer UI): Settings from play is one tap; Next puzzle from completion is one tap; returning to an unfinished game requires at most one tap; normal Home level selection remains one tap. Confirmations apply to meaningful state replacement, not routine preference changes.

## P2 — Streamlined folded printing

Files: print dialog in `index.html`, `js/main.js` or a new print-controller module, `js/store.js` settings normalization, existing print modules/tests.

- [x] Persist print level, challenge and 2/4-puzzle layout separately from game preferences. First use inherits a sensible current/last-played level and challenge. Reopening restores print choices instead of resetting Easy.
- [x] Automatically prepare on opening and after option changes. Debounce repeated changes and cancel/ignore stale work using an operation epoch. Invalidate the prepared sheet immediately when options change; never print a stale configuration.
- [x] Show Preparing, Ready or an actionable offline/error message. Disable Print until a matching complete sheet exists. Remove mandatory Prepare from the normal flow; offer Refresh puzzles as a secondary action.
- [x] Keep final Print synchronous with the user's click. Do not call it automatically after a network response.
- [x] Replace long select labels with concise choices and a small two-panel/four-page preview. Show selected-layout essentials; collapse detailed A4/Letter, scaling, headers and 4|1/2|3 instructions into Print help.
- [x] Retain distinct IDs/givens, current-base exclusion, independent QR/codes and unchanged play history/current cells. Preparation may fetch matching packs without changing the game challenge setting.
- [x] Preserve the 0.8.1 Safari compact print geometry and one-/two-page output. Separate screen UI styles from print styles.

Acceptance: repeat printing uses Open sheet → Print, with remembered options and no separate preparation tap. Offline ready batches work; insufficient cached matches show a clear recovery path. Changing/closing the dialog during downloads cannot render or print a stale batch. Test both layouts and short-edge duplex guidance. Actual iOS Safari/Home Screen print activation and PDF pagination require device confirmation; desktop WebKit layout checks are supplemental.

## P3 — Efficient input and notes

Files: `js/board.js`, `js/game.js`, settings, input/controller helper and tests. Avoid saved-game schema changes until additional persisted data is actually needed.

- [x] Add explicit Cell first and Digit first input modes, with current behavior as the migration default. In Digit first mode, select a keypad digit once and tap several cells; make the armed digit and Notes state obvious. A repeated tap on an identical placed digit is a no-op in sticky mode; erasing stays explicit.
- [x] Highlight matching pencil marks as well as placed digits when a digit is selected. Preserve highlighting when switching tools. Use more than color alone.
- [x] Add an explicit accessible multi-select mode, plus desktop modifier shortcuts. Touch selection must not depend solely on undiscoverable long presses. Provide Clear selection and a selection count.
- [x] Apply note edits to a selection as one atomic undo transaction. Provide explicit add/remove behavior so mixed selections are deterministic. Initially restrict multi-cell editing to notes/annotations, avoiding accidental bulk placement of final digits.
- [x] Separate Add missing notes from Replace all notes. Preserve deliberate eliminations in the former; make the latter's destructive effect clear and undoable.
- [x] Keep tools in stable positions and preserve focus/keyboard controls.
- [ ] Compare two-row and 3×3 keypads on actual small phones before changing the default. The current arrangement is retained.

Acceptance: placement in five different cells with one repeated digit needs one digit selection plus five taps; candidate entry across a selection needs one bulk action and one undo. Given cells remain immutable. Notes entry never silently changes placed values. Test note cleanup, replacement, erase, undo/redo, mode switches, reloads, keyboard selection and loss of window ownership. Compare error rates as well as tap counts in a short play test.

## P4 — Checking and logical hints

Proposed new modules: `js/hints.js` (state normalization/request contract), a bounded worker handler, and hint rendering/templates. Reuse frozen exported deductions through adapters; do not modify the historical engines.

- [x] Persist explicit checking preferences: Conflicts only (existing default), Check on request and optional Immediate correctness checking. Clearly distinguish rule conflicts from disagreement with a unique solution. Keep checking separate from full-solution reveal.
- [x] Define a versioned hint result with puzzle/state revision, technique ID, supporting cells/units/digits, placements/eliminations and explanation parameters. Discard results for stale revisions.
- [x] Rebuild legal candidates from current entries. Treat user pencil marks as annotations, not proven eliminations. Detect contradictions or wrong entries and offer a correction path before giving a misleading deduction. Handle unverified/non-unique imports conservatively.
- [x] First release only full houses, naked/hidden singles and locked candidates, with proof-checked fixtures and explanatory text. Unsupported/stuck positions get an honest message; never silently substitute a random solution digit.
- [x] Reveal help progressively: technique name → area → explanation → optional Apply. Applying a hint is one undoable transaction; describing one does not mutate the board.
- [x] Bound worker time, cancel on state change/hidden page/ownership loss, and retain responsive input. No network/LLM dependency is required for the deterministic hint path.
- [x] Add assistance metadata, distinguishing hint requests, applied hints, correctness checks and full-solution reveal. Present guided completions separately from unassisted completions. Preserve old aggregate statistics and the existing full-solution behavior; never relabel old records as proven unassisted where metadata is unknown.

Acceptance: every offered placement/elimination is valid for all solutions consistent with the verified puzzle assumptions; tests cover wrong entries, incomplete/incorrect notes, unsupported positions and stale replies. Explanation text must match the actual proof. Manually review examples with a beginner before broadening supported techniques. Never claim a teaching feature is validated from solver correctness alone.

## P5 — Sessions, timing and completion

Files: `js/store.js`, `js/game.js`, navigation, Daily integration and history views.

- [x] Replace single-current-game storage with a small in-progress collection, stable session IDs and an active-session pointer. Define explicit capacity (initial proposal: five), with user-controlled removal when full.
- [x] Write an idempotent IndexedDB migration that retains the old current game, undo/redo, cells, puzzle provenance, Daily pins and statistics. Preserve a recoverable legacy copy until migration commits. Test rollback/failed transactions, memory fallback, ownership loss and upgrade/reload.
- [x] Starting Daily or another level can retain the current game. Switching sessions flushes first and respects the same one-writer lock. Identical puzzle identity does not imply identical session state.
- [x] Add optional active-play time, paused on hidden/locked/inactive sessions. Persist accumulated time and a running interval; do not derive active time from `endedAt - startedAt` alone.
- [x] Completion offers Next puzzle, Review board and Home. Report assistance status and optional time without requiring celebration dismissal. Respect reduced motion and allow silent play.

Acceptance: regular game → Daily → regular game restores exact cells/notes/history; repeated migration does not duplicate sessions or count statistics twice; refresh/takeover/pause does not inflate active time. Historical records lacking active time remain marked unknown rather than receiving invented values.

## P6 — Advanced solving workspace and practice

- [x] Design corner/centre notation and personal colors/symbols before changing the schema. Define independent meanings, toggles, clearing, bulk editing, undo and rendering. Keep the current simple notes mode as the default.
- [x] Version game state when needed. Migrate legacy `notes` into the existing-note representation without inventing corner/centre semantics. Keep givens, codes and immutable banks unchanged.
- [x] Define progress sharing and printing behavior for new annotations. Old `e=` URLs only carry existing digit entries; do not silently claim they share notes/colors. Add a separately versioned format only if full-state sharing is required.
- [x] Build an offline technique glossary and targeted exercises from audited examples or separately held practice data. Explain technique prerequisites in approachable language, with SE details behind help.
- [ ] Use consented play tests to evaluate relative challenge ranks; record perceived effort, completion time and hint use with balanced puzzle order. Any revised ranking model must be versioned and preserve historical assignments.

Acceptance: notation types cannot overwrite one another accidentally; screenshots/print/keyboard/undo and migration tests cover combinations. Color has a redundant symbol/label. Practice examples have independently checked deductions and reviewed explanations.

## Validation and release gates

For each PR: run focused meaningful tests, `npm run check`, relevant production-build/browser checks and `git diff --check`. Existing required CI must pass before merge; do not rerun unchanged expensive suites locally merely to duplicate green CI. Migrations/solver changes require broader tests appropriate to their risk.

Browser matrix: Chromium and WebKit automated runs; narrow phones, tablet/desktop, keyboard-only, light/dark, larger text and reduced motion. Add assertions for scroll width, control bounds, visible/reachable actions and flow state, not only DOM existence. Add representative screenshots and visually inspect them. Screenshots alone do not prove focus or state correctness.

Printing: one landscape face for two puzzles, two for four; correct 4|1/2|3 imposition, distinct bases, complete codes/QR/footer bounds, A4/Letter, enlarged 120% output with footer space. Recheck actual iOS Safari after print changes; document device-only results as pending until observed.

For asynchronous flows, test close/reopen, rapid option changes, network failure, offline recovery, lock loss, worker failure and stale replies. For every data change test old-save fixtures and historical code reproduction. Merge with expected-head checks, validate Pages deployment and compare hosted files/version with the tested commit. Record remaining device/play-test limitations honestly.

## Starting the implementation

1. Confirm current main and any repository instructions; rebase this plan if the baseline has moved.
2. Implement P0 with the two fault-injection reproductions and focused tests.
3. Implement P1 layout fixes and direct navigation, then P2 automatic preparation and print preferences. Keep this release free of notation schemas and hint algorithms.
4. Update the ledger with tests/screenshots, open reviewable PR(s), pass CI, merge and validate deployment.
5. Begin M2 only after M1's controls and navigation are stable. Keep M3–M5 explicitly outstanding until their own acceptance gates pass.

Cloud sync/accounts, additional Sudoku variants, leaderboards and monetization are outside this implementation sequence. They need separate product and data decisions; they are not prerequisites for a polished offline classic Sudoku game.

## M1 implementation evidence

The plan-only commit preceded implementation. [PR #29](https://github.com/jschell/sudoku/pull/29) contains the 0.9.0 changes and required CI results. Local checks passed: 282 unit tests, engine rules, production build and whitespace checks. Added tests cover lock rejection/throw, cache eviction view refresh, independent print preferences, narrow/enlarged layouts, automatic preparation and cancellation, preserving saved progress through Settings, and same-level Next puzzle. Existing Chromium/WebKit regressions cover offline startup, historical codes, printing and competing windows.

Physical iPhone Safari and Home Screen checks remain pending: native print activation/pagination, browser chrome and safe-area reachability, and device text scaling. Automated viewport and WebKit tests supplement those checks. M5 has not been implemented.

## M2 implementation evidence

Version 0.10.0 adds a DOM-independent guarded input controller, saved Cell first/Digit first preference, an explicit Select notes mode with Add/Remove and Clear selection, Ctrl/⌘ click and Shift+arrow selection, matching pencil-mark emphasis, and separate Add missing notes/Replace all notes actions. Replacement and multi-cell note edits each use one existing undo transaction. The saved-game schema and frozen engines are unchanged; armed digits and selections are transient and reset on reload or ownership loss. Given and filled cells are excluded from bulk note editing.

Focused unit fixtures cover sticky placement, safe repeats, mode changes, atomic note editing, candidate replacement, ownership loss and restored history. Browser fixtures exercise the same actions through touch/click/keyboard controls, Settings, reload, window takeover and narrow/enlarged layouts. CI results are recorded in the implementation PR. Physical small-phone keypad comparisons and player error-rate/tap-count observations remain pending; the existing keypad arrangement remains the default.

M2 validation: 291 local unit tests, production build, engine rules and whitespace checks passed. The implementation CI passed all 66 Chromium/WebKit browser tests plus Node 22/24/26 calibration and library checks. Normal and enlarged mobile screenshots were visually reviewed; final PR checks cover the subsequent Notes label refinement. Physical phone/player checks remain pending.

## M3 implementation evidence

Version 0.11.0 adds Conflicts only (default), Check on request and Immediate checking, alongside staged logical hints: technique → area → explanation → optional Apply. The supported techniques are full houses, naked/hidden singles and pointing/claiming locked candidates. Frozen deduction exports are called through a new teaching adapter; historical engine modules are unchanged. Unsupported positions return an explicit limitation. Player notes are never solver premises.

Each check/hint runs in its own disposable worker with a two-second parent deadline. It verifies uniqueness and the saved solution before feedback. Closing, edits, screen changes, hiding, and ownership loss cancel outstanding work; versioned replies carry an exact state fingerprint and stale Apply is rejected. Locked-candidate progress stores only a versioned counter scoped to placed values. The worker independently replays each earlier deduction from legal candidates rather than trusting stored masks. Progress and affected notes form one reversible transaction, including the case where notes already reflect an elimination. Value changes invalidate the progress context, with undo/redo restoring it.

Fresh games carry assistance metadata. Hint requests, applied hints, requested checks, immediate checks and full-solution reveals are counted separately; usage is not undone with a move. Classification is deliberately request-based: any hint/check request marks the finish Guided, including requests that return no supported hint. Older saves/history and transferred progress links retain unknown prior assistance. Existing Completed totals remain intact, with separate tracked Unassisted/Guided counts and an Earlier/unknown remainder; full-solution reveals remain excluded.

Validation includes verified puzzle fixtures for each supported technique and independent forced-candidate contradiction checks; incorrect notes/entries, malformed/non-unique puzzles, unsupported positions, stale replies, worker failures/timeouts, proof replay, atomic undo/redo, saved progress and historical statistics. Browser tests cover offline hints, staged reveal, Apply, checking modes, cancellation, ownership loss, completion classification and narrow/enlarged layouts. CI results are recorded in the implementation PR. Beginner review of explanations, physical iPhone checks and player error-rate/tap-count observations remain pending. Advanced hint techniques stay outside this release.

M3 local validation: 316 unit tests passed after separating hint-position fixtures from the pre-existing technique fixture loader. Engine rules, production build and whitespace checks passed. The first browser run passed 77/80 tests; the completion fixture and existing solution-seen label were corrected, with final CI recorded in PR #31. The enlarged hint screenshot was visually reviewed. Teaching/device acceptance remains pending.

## M4 implementation evidence

Version 0.12.0 adds up to five in-progress games with stable session IDs, per-game Resume/Remove controls, and independent state even when two sessions use identical puzzles. Starting another level, Daily, or a linked/entered puzzle preserves prior progress. At capacity, creation stops and the player chooses which saved game to remove; explicit removal records abandonment. Completed Daily previews still preserve the unfinished active session. Completion offers Next puzzle, Review board and Home.

The session collection, active pointer and compatibility current-game mirror share atomic IndexedDB transactions in the existing stores. A versioned data migration is used instead of increasing the database version, avoiding an upgrade blocked by an older open app tab. Migration retains an exact legacy recovery copy, puzzle provenance, cells/notes/history/redo, assistance/hint progress, Daily pins and statistics; repeated migration is idempotent. Failed transactions leave the old current game intact. Memory fallback uses serialized, rollback-capable transactions. A shared writer revision supplements the Web Lock fallback guard. An already-owned pagehide snapshot starts its transaction before releasing ownership, and IndexedDB serializes it ahead of the next owner's writes; later inactive-window writes are rejected.

The optional active-time display is off by default. Time accumulates from a monotonic clock only while the game view is active, visible, owned and unpaused. Settings/Home, session switches, hiding, manual Pause and ownership loss checkpoint and stop it. Paused games hide the board. Active checkpoints persist every 15 seconds; shutdown checkpoints capture the remaining interval when possible. Restoring a previously running interval never adds elapsed wall-clock time, so an abrupt termination may lose the last uncheckpointed seconds rather than invent background time. Earlier games/history and shared links carrying entered digits retain unknown prior time; later tracked time is labelled separately.

Focused tests cover atomic migration rollback/retry, exact recovery copy, capacity/concurrency, independent session IDs, inactive saves, idempotent finish history, ownership/fallback guards and deterministic clock behavior. Browser acceptance covers regular → Daily → regular restoration, explicit capacity removal, identical linked puzzles, pause/reload/visibility/takeover, native IndexedDB migration failure/recovery and narrow/enlarged controls. Required CI, screenshot review and deployment validation are recorded in the implementation PR. Physical iPhone and player acceptance remain pending.

M4 validation: the first full local suite passed 326 tests. An additional backward-clock/legacy-writer reconciliation fixture passes in the focused session suite. The first browser run passed 93/96 tests; Home enlarged-text overflow and a row-count timing assumption were corrected. Final CI, screenshots and deployment evidence are tracked in the implementation PR.

M4 takeover validation additionally freezes interaction while waiting for session transitions and the final owned save, rejects delayed snapshots of ended sessions, and clears an old tab’s puzzle URL before restoring the current active session. Browser coverage exercises a delayed handoff and a second takeover after changing the active puzzle.

Reload restores the stored active-session pointer even if the browser retains an older puzzle fragment. Deliberately navigating to a puzzle link still opens that link. The bidirectional takeover browser fixture also injects an old fragment before reload and verifies the active session and slot count stay unchanged.

## M5a notation contract (before implementation)

Simple notes remain the default. An optional Advanced notation setting exposes a layer chooser (Values, Notes, Corner, Centre) and three personal marks: circle, triangle and diamond. Marks pair a shape and accessible name with a tint, so color is never the only meaning. They are personal annotations, not solver premises or correctness feedback. Givens cannot be annotated. Selection continues to include only empty cells.

Legacy `notes` and their undo/redo snapshots keep their existing meaning and bytes. New annotations use a separate versioned sparse object, independent of the base game schema and IndexedDB version. Missing annotations mean empty; malformed masks/marks are discarded. Unknown annotation versions must fail closed rather than be silently reinterpreted. No puzzle identity, generator, grading or historical code changes are needed.

Corner/centre entry toggles digits; selection Add/Remove applies to the chosen layer atomically. Erase clears only that layer, including a selection in advanced layers. Value placement clears corner/centre digits on that cell, preserves its personal mark and leaves peers' advanced annotations alone. Automatic notes, hint eliminations and peer cleanup continue to affect only legacy notes. Each action, including placement that clears annotations, has one undo transaction restoring every affected layer. Escape, reload and ownership loss reset transient tools, never saved annotations.

To retain readable digits on small boards, each note layer has a separate view: ordinary 3×3 notes, corner digits at the edges, or compact centred digits. Selecting a layer changes its view without altering any annotations. A small dot indicates annotations in another view; accessible cell names always describe all layers. Values uses Notes view. Disabling advanced tools preserves saved advanced annotations and the other-view indicator.

Progress URLs still share entered digits only. Both existing print modes continue to print puzzle digits, not pencil marks or personal annotations; the print dialog and sheet must state that limitation. Full-state sharing and annotation printing are outside M5a.

M5a acceptance covers legacy history/redo migration, independent layers, combined placement undo, bulk edits, automatic/hint isolation, reload/session switching, ownership guards, keyboard shortcuts, hidden-layer indicators, accessible labels, narrow/enlarged light/dark screenshots, and the explicit print/share boundary. Physical phone and player acceptance remains pending. M5b will use audited examples; no new technique/ranking claims ship with notation.

M5a implementation evidence: app 0.13.0 implements the independent annotation contract through `js/notation.js`, additive versioned saved data, atomic history snapshots and guarded input tools. The notation setting is off by default; tools, selection and armed digits remain transient. Corner and centre each use a separate visible layer to avoid crowded overlapping digits; a hidden-layer dot and full accessible labels retain discoverability. Printout/progress URL limitations are explicit. Unit coverage includes legacy history/redo, layer isolation, value-placement undo, bounded malformed data, future-version rejection and ownership guards. Browser tests cover keyboard/bulk editing, reload, settings, session switching, takeover, printing and narrow/enlarged light/dark layouts. Required CI and screenshot/deployment verification are recorded in the implementation PR. M5b glossary/exercises and human validation remain outstanding.

M5a initial validation: 335 local unit tests passed, followed by an additional hint-isolation fixture. Initial CI passed 104/108 browser tests; keyboard fixture selection, live-save interference in fixture setup and corner-note clipping were corrected. Final CI and screenshot evidence are recorded in PR #33.

M5a screenshot refinement: the first corrected run passed all 108 browser tests. Visual review then moved the always-available layer picker alongside Input and relocated personal marks/help below the keypad, with long help collapsed separately. Short centre-note lists use larger text while full nine-digit lists stay bounded. Final checks cover this refinement.

## M5b practice contract (before implementation)

Add Learn & practice directly on Home and in the secondary game-actions menu. Entering it pauses active game time and retains the current session, moves, notes, undo/redo, assistance and statistics. Back returns to the originating screen; practice never consumes a saved-game slot or updates play statistics. Practice is transient, with no accounts, analytics or exercise-history migration. Reload returns through normal game startup.

Ship a small offline glossary for full houses, naked singles, hidden singles, pointing and claiming, with prerequisites, pitfalls and six explicitly labelled worked positions (hidden singles include box and line examples). These are fixed examples, not an unlimited exercise bank or player-validated curriculum. No new difficulty ranking model or star assignments ship.

Generate a separate versioned practice-data artifact from the six existing audited hint fixtures. Freeze the position, original givens, solution, legal candidates and named step; runtime practice does not invoke a solver, mutate a Game or accept unverified downloaded exercises. Tests must verify unique solutions, consistency with original givens, exact deterministic artifact regeneration, independently checked candidate legality and forced-candidate contradiction proofs for every placement/elimination. Historical engines and puzzle banks remain unchanged.

Practice asks for one placement or removal for a specific technique/area. Select an empty cell and digit, then Check. Accept every effect in the audited step. Other answers receive a scope reminder, not an unsupported claim that the move is mathematically wrong. Show area then Show explanation offers progressive help; answers after an explanation are labelled Reviewed rather than unaided success. Candidate display is optional and complete for the shown entries; it is distinct from player notes in ordinary games. Restart resets only the worked example.

Use a readable full-width phone practice board, roving keyboard focus, arrow/digit shortcuts, accessible cell/candidate labels, visible selections and explanations, and viewport-bounded controls. Help and glossary details stay collapsible. All practice resources are precached for offline use. Verify game/time/statistics/session preservation, reload, offline use, ownership loss, focused keyboard operation, mobile/light/dark/enlarged layouts and screenshots. Beginner teaching review and physical-device/consented player testing remain explicitly pending.

M5b implementation evidence: app 0.14.0 adds Learn & practice on Home and under More. Five glossary topics and six fixed worked positions are precached offline. Generated practice data carries version 1 and is verified against the audited fixtures. Runtime exercise state is separate from Game/storage; it cannot mutate session data or statistics. Candidate display, staged help, scope-aware answer feedback and keyboard controls stay local to practice. The existing navigation pauses active game time and Back restores the originating screen. Unit tests independently audit candidate legality, named-technique premises, uniqueness and every effect via forced-value contradiction, alongside reproducible artifact and model tests. Browser acceptance covers all six examples, progressive help, game/time/statistics preservation, offline/reload, keyboard/takeover and narrow/enlarged light/dark layouts. Required CI, screenshot review and live deployment checks are recorded in the implementation PR.

The implementation sequence M1–M5 is complete when this PR is merged. Remaining acceptance is human work: physical iPhone/PWA printing and offline launch, beginner review of hints/exercises, keypad comparison, and balanced consented play tests of relative challenge. No player-validated ranking or teaching-effectiveness claim is made.

M5b initial validation: 346 local unit tests passed. Initial browser CI passed 118/120 cases; the takeover fixture was updated to seed real annotation data rather than compare an absent legacy field against normal startup normalization. Initial enlarged/dark screenshots were reviewed. Final CI, screenshots and deployment evidence are tracked in [PR #34](https://github.com/jschell/sudoku/pull/34).

## Follow-on delivery through 0.19.0

Q0 saving/navigation and Q1 board/tool/accessibility code passed CI and merged in PRs #37–38. Q2 saved-game recognition/explicit Auto notes (#39) and Q3 linked lessons/paper learning booklets (#40) also passed CI and merged. Q4 independent content/progression is tracked in #41; release polish is tracked in #42. Follow the exact-head PR checks and Pages deployment for final release evidence. The UX/design plans contain implementation evidence; [human acceptance](gameplay-human-acceptance.md) remains pending. No code completion is a claim of physical-device or teaching effectiveness.

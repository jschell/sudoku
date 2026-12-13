# Gameplay UX polish and reliability plan

Reviewed: 2026-12-12 (America/Los_Angeles). Baseline: app 0.14.0, commit `4285c10774afcb32cde9f807e4455cc8e961793a`.

Status: **Q0–Q4 code implemented through 0.19.1; human acceptance pending**. The original M1–M5 ledger remains historical. See the evidence sections below, [human acceptance tasks](gameplay-human-acceptance.md), and [advanced hint inventory](hint-adapter-inventory.md).

## Goal and constraints

Make ordinary play understandable and efficient on a small phone, while preserving reliable offline progress, optional advanced solving and folded printing. A successful release improves readability, task cost and recovery; increasing feature count is not an acceptance criterion.

- Keep vanilla JavaScript, offline/account-free operation, the existing save collection and single-writer ownership model.
- Preserve immutable engines, puzzle banks, codes, Daily identities, historical statistics and current SE boundaries/names.
- Preserve Easy minimums: Any/Gentle/Standard at least 36 givens; Challenging at least 32. No difficulty recalibration is authorized by this plan.
- Preserve simple notes as the default, all stored annotation layers and atomic undo/redo. Do not discard hidden notes to simplify rendering.
- Keep print preparation separate from the final user Print gesture. Retain one-/two-face folded layouts and existing Safari safeguards.
- Keep advanced controls optional. Do not add accounts, ads, leaderboards, forced mistake limits or background player telemetry as part of UX polish.
- Treat competitor patterns as design references. Independently implement changes and review licenses before considering external code or assets.

## Findings register

| ID | Priority | Finding and evidence | Required result |
|---|---|---|---|
| R1 | P1 | A controlled failed `flush()` dropped pending state; a subsequent new session succeeded while the previous stored value remained 0 instead of the entered 4 | Failed writes retain recoverable dirty state and cannot be mistaken for a successful save before replacing the game |
| R2 | P1 | A controlled failed completion write left no history row and a stored playing session; the solved handler nevertheless proceeds to completion UI | Retryable completion persistence, truthful status and idempotent history/statistics |
| R3 | P2 | A delayed actual `renderHome()` function replaced a newer Settings navigation in a controlled harness | Latest navigation wins; stale asynchronous work cannot replace the visible screen or active session |
| U1 | P2 | Phone CSS permits a 220px game board, roughly 6.8px corner digits and 6.5px nine-digit centre notes | Readable notes and a board-first layout, including an effective enlargement path |
| U2 | P2 | Input order, Layer, Notes on/off, Select cells and Add/Remove interact as separate visible controls | One obvious editing tool state; input-order preference is distinct and secondary |
| U3 | P2 | Check entries is disabled in the default mode, with explanation primarily in a hover tooltip | A touch-accessible explanation and direct route to an appropriate checking policy |
| U4 | P2 | “☰ New” opens Home/saved games rather than immediately creating a puzzle | Accurate navigation labels and short, predictable repeat paths |
| U5 | P2 | Several same-level saved games can have indistinguishable names/progress counts | Recognizable saves with previews, last-played information and a short identity |
| U6 | P2 | Notation layers hide each other; a controlled Centre-mode Auto notes action changed ordinary Notes and left Centre empty | Explicit action target, no invisible mode surprises, and a tested approach to multi-layer visibility |
| A1 | P2 | Game and practice grid cells are direct children of grids, without required semantic row ownership | Valid grid/row/cell structure and usable keyboard/VoiceOver interaction |
| L1 | P2 | Practice instructions, board and keypad may be separated by substantial vertical scrolling with enlarged text | Short task context close to the answer controls and an easy return to the board |
| L2 | P3 | Six fixed worked positions have no unseen progression or next-example path | A modest, evidence-checked learning sequence and clear distinction between review and independent practice |
| E1 | Evaluation | The current two-row keypad was retained without physical-phone comparison against a 3×3 arrangement | A balanced comparison of speed, errors, reachability and board visibility before changing the default |

P1 means release-critical progress integrity. P2 means a concrete behavior, accessibility or usability issue. P3 is a planned product improvement. E1 is a decision requiring evidence, not a predetermined redesign.

## Delivery sequence

| Release | Scope | Depends on | Completion evidence |
|---|---|---|---|
| Q0 | R1–R3: persistence and navigation contracts | Existing 0.14.0 | Merged 0.15.0; CI passed |
| Q1 | U1–U4, A1, E1: board, essential tools, truthful labels and accessible structure | Q0 | Implemented 0.16.0; automated checks in PR; physical VoiceOver/keypad comparison pending |
| Q2 | U5–U6: recognizable saved games and explicit annotation actions | Q1 | Implemented 0.17.0; automated recognition/layer tests; player recognition evaluation pending |
| Q3 | L1: hint/learning integration and practice ergonomics | Q1 | Implemented 0.18.0; integration/print tests; human teaching and phone acceptance pending |
| Q4 | L2: independent examples and a small learning sequence | Q3 plus beginner review | Implemented 0.19.0; proof/content tests; beginner and transfer evaluations pending |

Physical-device and human checks belong to each relevant release; they are not deferred until every release ships. Split releases into smaller PRs where needed. Each PR must update this register with implemented behavior, test evidence and pending acceptance. No release size implies a calendar promise.

## Q0 — Preserve progress through failure and navigation

Files: `js/store.js`, `js/main.js`, `js/session-state.js`, relevant session/navigation tests. Consider extracting a small navigation coordinator from `main.js`.

- [x] Make save and completion outcomes explicit. Distinguish success, unchanged/already persisted, cancellation, stale ownership and storage failure.
- [x] Retain failed dirty snapshots by session until a newer version is durably saved or the player explicitly removes that session. A retry must never overwrite a newer owned save.
- [x] Require `pauseAndSave`, creation, switching, removal, updates and handoff paths to handle the result rather than blindly continuing. Either retain safe per-session dirty state through switching or keep the current game open with a clear recovery action.
- [x] Preserve a pending completion record across transient failure. Show a local solve immediately if appropriate, but identify “Solved — saving…”/“Completion not saved” until history and statistics commit.
- [x] Keep retries idempotent. Repeated completion attempts must not increment completed totals twice or resurrect ended sessions.
- [x] Provide concise save/recovery feedback without a modal on every move. Retry and a future local backup/export route should be discoverable when recovery is needed.
- [x] Treat intentional memory-only operation separately from an unexpectedly failed IndexedDB write. Keep in-memory session switching functional, clearly indicate visit-only persistence and do not promise durable storage.
- [x] Introduce a navigation generation/token for asynchronous Home, Statistics, Daily, puzzle fetch/import and resume flows. Capture the intended destination and reject stale work after a later navigation, cancellation or ownership change.

Acceptance scenarios:

1. Persist A, make a new move, inject one failed flush, then request B. A's move remains recoverable; B cannot silently replace the only copy. Retry restores the exact cells, annotations, undo/redo, assistance and time.
2. Fail the final completion transaction, retry twice, reload and start another game. Exactly one completion/history record exists; the final move and time remain recoverable.
3. Repeat in native IndexedDB and the memory backend, including quota/abort injection, pagehide and a takeover during a delayed transaction.
4. Delay an actual Home/Stats/Daily/puzzle operation, navigate elsewhere, then release it. The latest screen and active-session identity remain unchanged.
5. Check accessibility and visual presentation of Saving, Saved and Unsaved/retry states. Do not cover the board with a persistent oversized banner.

## Q1 — Board-first play and one tool model

Files: `index.html`, `app.css`, `js/main.js`, `js/input.js`, `js/board.js`; practice board structure in `js/practice-ui.js`.

### Layout and visual hierarchy

- [x] Prefer a readable near-full-width board on portrait phones over shrinking it to fit every secondary control.
- [x] Keep essential entry controls stable: digit keypad, active Value/Notes tool, Undo/Redo, Erase and Hint. Move Auto notes, checking-policy configuration, personal marks and infrequent actions into contextual surfaces.
- [x] Keep Settings reachable in one app action from play. A compact, labelled gear control can preserve this without a wide text button. Do not trade the previous acceptance criterion for a hidden two-step route accidentally.
- [x] Rename the Home navigation action to Games or Home. Keep New puzzle explicit within that destination and retain one-tap normal level selection.
- [x] Keep SE provenance and full challenge explanations outside the permanent play header. A short level/challenge label is enough during ordinary solving.
- [x] Keep save status, selected digit and active tool understandable without adding several permanent status paragraphs.

### Input and checking

- [x] Use a single active-tool presentation: Value/Notes by default; Corner/Centre exposed when advanced tools are enabled. Eliminate the duplicate Layer-versus-Notes-toggle state presentation.
- [x] Keep Cell first/Digit first as an input-order preference, rather than a competing edit tool. Make an armed digit conspicuous and preserve keyboard shortcuts or provide a documented migration.
- [x] Show Add/Remove and selection count only during multi-selection. Leaving selection mode must be explicit and must not place bulk final values accidentally.
- [x] Replace a dead disabled Check control with an explanatory touch action, or omit it from the permanent toolbar and expose the policy contextually. Keep conflicts, wrong entries and unsupported solution verification distinct.

### Readability and accessibility

- [ ] Start with a proposed default floor of 10 CSS pixels for displayed candidate/annotation digits. Validate this with users rather than treating it as a universal readability standard.
- [x] At larger text sizes, provide a genuinely larger-note/board-detail mode or zoom/pan behavior when a full grid cannot fit. Do not simply scale surrounding controls while leaving annotations at 6–7px.
- [x] Never conceal stored layers just to pass size assertions. If a layer is hidden, provide an understandable indicator and a direct way to inspect it.
- [x] Give both boards semantic rows owning their cells, with appropriate row/column information and roving focus. Verify the accessibility tree; visually correct CSS is insufficient. See [WAI-ARIA grid cells](https://www.w3.org/TR/wai-aria-1.2/#gridcell).
- [x] Preserve visible selected/focused states in light/dark themes and distinguish rule conflicts, correctness errors and hint targets using shape/text as well as color.

### Keypad decision experiment

- [ ] Compare the current two-row arrangement with a 3×3 keypad using the same participants and balanced order on real small phones. Treat both layouts as candidates.
- [ ] Measure repeated-digit entry, ordinary notes, erase/undo, multi-cell note edits, one-handed reach and accidental mode changes. Record board visibility and scrolling as well as speed.
- [x] Do not adopt a nine-digit single strip from a promotional image if it creates undersized targets. The reference image establishes a visual hierarchy, not suitability for our viewport.

Acceptance: test 320×568, 375×667 and 390×844, portrait/landscape, light/dark, 100%/150%/200% text and reduced motion. Inspect real glyph sizes, overlap and focus, not only control rectangles. Primary non-grid controls should have at least 44×44 CSS-pixel targets. A repeated digit across five cells still takes one digit choice plus five cell taps. Common placement should not repeatedly require scrolling between the same cell and keypad. If a viewport cannot satisfy both readability and no-scrolling, document and test the focus/enlargement interaction rather than silently shrinking the board.

## Q2 — Recognizable games and explicit annotations

Files: session-card rendering in `js/main.js`, session metadata normalization as needed, `js/input.js`, `js/game.js`, `js/board.js`, `js/notation.js`, dialogs/styles.

- [x] Add a noninteractive board thumbnail, short identity and last-played cue to saved games. Distinguish source/challenge where useful without returning to a long technical card.
- [x] Make the primary card action Resume. Place removal clearly apart from it and preserve explicit confirmation. Different sessions using the same puzzle remain independent.
- [x] Define timestamp semantics and migration for old saves. Do not invent a last-played time or conflate elapsed active time with wall-clock age.
- [x] Give thumbnails appropriate accessible treatment and provide the same identifying information in text; a tiny visual board cannot be the only identifier.
- [x] Make Auto notes explicitly target ordinary Notes, or present a deliberate layer choice. Clarify Add missing versus Replace and make the resulting changes visible and reversible.
- [ ] Evaluate a combined Corner/Centre presentation and a selected-cell detail alternative. Keep existing separate-view behavior available until readability and player evidence support a replacement.
- [x] Preserve independent note layers, mark shapes/labels, target-only clearing and atomic undo. Clarify which layer Erase and automatic peer cleanup affect.

Acceptance: identify the intended save among five same-level games, including two sessions of the same puzzle. Confirm one-action Resume, safe removal, stable identity after reorder/reload and legible cards with enlarged text. Auto notes while Centre is selected must explain its target and make the result discoverable. All notation combinations survive switching, reload, erase, hint application and undo/redo. Progress URLs/printing continue to state their annotation limitations unless a separately versioned sharing/print design is implemented.

## Q3 — A continuous help and learning flow

Files: `js/assist-ui.js`, `js/practice-ui.js`, `js/practice.js`, `index.html`, styles and teaching content.

- [x] Connect a supported hint's technique name to the corresponding glossary/example and provide an explicit return to the paused puzzle. Do not replace the game or spend another save slot.
- [x] Keep the practice task concise and close to the answer controls. Consider a compact task summary with a direct Show board action or a board/keypad split view where it fits.
- [x] Keep explanations visually tied to source cells, affected units and targets. Use area then explanation then optional Apply for game hints; show what a correct practice answer changes conceptually.
- [x] Offer a clear Next example or Back to puzzle action after practice success/review, instead of leaving Restart as the only obvious continuation.
- [x] Keep Reviewed, area-assisted and independently answered examples distinct. Avoid implying that copying an exposed answer demonstrates mastery.
- [x] Explain hint coverage for harder games. Current hints stop at full houses, singles and locked candidates even though higher-level puzzles can require more. Return an honest unsupported-step state and a useful route to learning rather than a solution digit disguised as a hint.
- [x] Plan further named techniques only after independent deduction tests and explanation review. Reuse adapters around frozen engines; do not alter historical grader/generator bytes.

Acceptance: from a game, open help, visit a related lesson, return to exactly the same board/selection context, and resume time without counting the learning interval as active play. Game assistance semantics remain explicit; unrelated practice must not silently mark a puzzle Guided. On a short phone, selecting a cell, reading the task, choosing a digit and viewing feedback must have a predictable route without losing context.

## Q4 — Small learning progression with independent examples

- [x] Retain the six current positions as labelled demonstrations/review material.
- [ ] As an initial content target, audit at least three additional independently chosen positions per current technique family, balanced across row/column/box orientations where relevant. Confirm that the number is adequate through teaching review; it is not a mastery threshold.
- [x] Use Demonstration → Guided attempt → Unseen attempt as a small ordered list. Avoid building a large campaign map before the content and navigation are validated.
- [x] Make prerequisites and common mistakes concrete. For candidate removals, explain why the overlap retains the candidate and why the outside target loses it.
- [x] State the exercise's answer scope accurately; accept all effects matching that scope or explain the narrower target before checking. Other valid deductions must not be labelled mathematically wrong.
- [ ] Keep proof audits and explanation review separate. A unique solution and forced-candidate contradiction prove a move's soundness under the assumptions, not that a beginner understands the wording.
- [x] If adding local learning records, define a separately versioned format, reset/export behavior and unknown legacy state. Track reviewed versus unseen attempts separately; leave ordinary game statistics unchanged.
- [ ] Use consented play sessions to assess transfer to unseen puzzles. Do not infer improvement solely from repeated success on fixed examples, time spent or observational competitor reports.

Acceptance: deterministic artifact generation, complete-candidate checks, independent technique-premise checks, solution consistency and contradiction proofs for every offered effect; beginner explanation review; balanced unseen-example evaluation. No unconsented analytics or new difficulty-ranking model is part of this release.

## Validation, measurement and release gates

For each implementation PR, run checks appropriate to the change and existing required CI. Migrations, persistence and solver changes need meaningful fault-injection and broader regression coverage; simple copy changes do not need tests that merely repeat the text. Preserve historical puzzle reproduction and folded-print tests.

Use a task sheet with baseline and candidate observations, rather than subjective “looks polished” scores:

| Task | Proposed target / evidence |
|---|---|
| Resume the intended game | One action from Games; recognize the correct item among five similar saves without trial-opening them |
| Start normal level | Preserve one action from the existing level list; no mandatory configure-then-Start wizard |
| Repeat Daily or print | Preserve remembered selections and existing direct/explicit-print behavior; measure changes before replacing per-level Daily controls |
| Enter repeated digit | One digit selection plus five taps; count corrections and unintended entries |
| Change note tool | One obvious direct choice with one active-state indicator; no contradictory controls |
| Recover a failed save/finish | Exact progress recovered; one completion only; visible retry state; no silent discard |
| Leave a slow operation | Latest destination remains visible; no stale screen/session replacement |
| Read dense notes | Measure computed font size, inspect glyph overlap and observe real-user reading, including enlargement |
| Use a screen reader | Valid semantic hierarchy plus physical VoiceOver task completion; labels alone do not satisfy this |
| Learn and return | Preserve puzzle/history/annotations/time; distinguish review from unseen success |

Record device, browser/PWA mode, viewport, text size, handedness where volunteered, experience, task order and whether help was shown. Use a small consented formative group including beginners and regular solvers; a handful of participants can reveal issues but does not establish population-level speed or learning effects. Change defaults only when the evidence and tradeoffs are recorded.

Required human gates remain: physical iPhone Safari/Home Screen reachability, dynamic browser chrome and safe areas, offline cold launch, native print activation/pagination, VoiceOver, beginner explanations and balanced keypad/difficulty play tests. Until observed, mark them pending.

## Implementation handoff

1. Reconfirm current main, repository instructions and any open implementation PRs; this plan starts from 0.14.0 and must be reconciled if that baseline moves.
2. Reproduce R1/R2/R3 before changing behavior, and commit meaningful regression tests with the fix. Keep Q0 isolated from layout redesign.
3. Implement Q1 with alternative screenshots/task flows. Resolve the keypad decision through observation; do not choose its winner in advance.
4. Proceed through Q2–Q4 only after each prior release's behavior and remaining limitations are recorded. Carry human acceptance forward explicitly.
5. Merge using an expected-head check after required CI passes; verify deployed app assets for application changes. Update this register rather than treating a feature checkbox as proof of usability.

Q0–Q4 code delivery is implemented through 0.19.0; physical-device and player acceptance remain pending.

## Q0 implementation evidence

Version 0.15.0 retains dirty states until their exact snapshots commit, returns explicit flush/finish outcomes and blocks replacement on storage failure. Completions use a write-ahead session journal before the atomic history/statistics transaction; retries and reopened journals remain idempotent. Retry UI distinguishes unsaved progress/completion and visit-only memory storage. A failed owned save refuses a requested takeover rather than dropping the lock. Navigation generations reject stale Home/Statistics/Daily/puzzle/import results.

Focused tests cover dirty retention, concurrent newer moves, failed journal/final writes, reopened completion retry, legacy finish identity and navigation ownership. Native browser cases abort IndexedDB writes and exercise replacement, completion reload, takeover refusal and delayed navigation. Final CI and deployment evidence are recorded in the implementation PR. A browser/OS termination cannot preserve a move that no storage backend successfully wrote; failure UI explicitly keeps the player in the recoverable window for retry. No physical-device acceptance is claimed.

Q0 CI follow-up: legacy memory-warning assertions now match visit-only storage feedback. Completion-reload tests first require the visible completion panel, preventing the hidden initial HTML title/button from passing before startup recovers the journal.

## Q1 implementation evidence (0.16.0)

Portrait play uses the available width; candidate and advanced annotation glyphs have 10px/11px floors. Cell detail shows all stored layers at 1.25rem and permits previous/next inspection, including at enlarged text sizes. Both boards contain nine semantic rows with column indices and preserve roving focus. One Tool selector replaces the duplicate notes toggle. The two-row keypad remains the default; its tenth key opens Cell detail. Games accurately names navigation, Settings remains one tap, and Auto notes/checking move into More. Default Check entries opens a touch-accessible policy explanation without recording assistance. Input order stays a separate preference; keyboard shortcuts remain unchanged.

Automated regressions cover semantic ownership, width, annotation detail, enlarged text, checking semantics and the existing input/notation/printing paths. Large text deliberately permits vertical scrolling; inspection is available rather than further grid shrinking. Physical-phone reachability, VoiceOver, text readability and the balanced keypad study remain pending. No preference winner or human acceptance is claimed.

## Q2 implementation evidence (0.17.0)

Saved games show decorative board previews, stable eight-character session identities, textual progress, challenge and last-played cues. Resume remains primary; Remove is separate and confirmed. `lastPlayedAt` records actual visible play/resume, distinct from persistence revision `savedAt`; old saves without it explicitly say unknown. Same-puzzle sessions retain separate identities.

Auto notes names ordinary Notes as its target before acting and switches to that view. Corner/Centre/marks remain independent and undoable. Erase labels name the active layer. Cell detail is the chosen inspection alternative for all layers; no combined-grid default is introduced without a phone readability study. Preview and inspection tests supplement existing layer/reload/undo/hint coverage. Human same-level recognition and combined-versus-detail evaluation remain pending.

## Q3 implementation evidence (0.18.0)

Supported hints open the corresponding lesson and preserve the game/input context. Active play pauses and saves before the learning visit. Practice repeats the concise task beside its controls, offers Show board, Next example and Back to puzzle/Games, and explicitly limits current hint coverage.

Paper learning is available from Learn and each example. One example prints in portrait; four selected examples use existing 4|1, 2|3 folded imposition: two portrait panels per landscape face, four exercises on one double-sided sheet, short-edge flip. Legal candidates and task context are printed. Optional explanations appear separately and are excluded by default. The final Print action stays synchronous for Safari activation. Print selection never changes game sessions/history/statistics. Browser tests verify imposed order, candidate inclusion, answer separation, single-example printing and two-page PDF pagination; physical Safari/printer acceptance remains pending.

## Q4 implementation evidence (0.19.0)

The 24-position collection retains six demonstrations and adds eighteen distinct-base positions (three per adapter), including balanced row/column and row/column/box orientations where applicable. Regeneration is deterministic. Independent tests enumerate legal candidates, validate each named premise, and prove every offered placement/removal by contradiction. Original demonstration records remain compatible. Small ordered sequences provide guided and fresh attempts; reopened/restarted/printed-answer work is labelled review, with prior exposure explicitly unknown. Learning state is transient and ordinary game statistics are unchanged.

All autonomous implementation items in Q0–Q4 are covered; unchecked combined study, device, teaching and consented evaluation tasks require human observations. The current code uses Cell detail as the multi-layer inspection alternative and retains the original keypad default. Advanced teaching adapters are inventoried for separate proof/explanation work.

## Release evidence links

Implementation and exact-head CI are tracked in [Q0 #37](https://github.com/jschell/sudoku/pull/37), [Q1 #38](https://github.com/jschell/sudoku/pull/38), [Q2 #39](https://github.com/jschell/sudoku/pull/39), [Q3 #40](https://github.com/jschell/sudoku/pull/40), [Q4 #41](https://github.com/jschell/sudoku/pull/41), and [release polish #42](https://github.com/jschell/sudoku/pull/42). Follow those checks for final merge/deployment evidence; the human acceptance register remains independent of code delivery. The full local Q4 unit suite passed 376 tests; release-polish metadata/paper-instruction checks also pass.

## Learning access follow-up (0.20.0)

Implemented the navigation optimization follow-up: direct Learn in the play header; two-tap Learn → Start practice; a one-tap Continue practice action on Home preserving the current visit’s exact exercise/answer/help/cursor/feedback; a primary Start/Continue action per technique; readable exercise names shared with printing; direct per-example Print actions in the list; and grouped Next/Print/Return actions in the workspace. Topic selection follows the existing sequence and does not infer mastery from exposure. Explicitly reopening/restarting an example retains review semantics; continuing an in-progress attempt does not reclassify it.

Automated coverage checks navigation counts, state/game preservation, topic sequencing, fresh-versus-reviewed continuation, direct print isolation, label uniqueness and 320px/200%-text layouts. The header may wrap to preserve touch targets and board width. Practice remains transient; physical-phone reachability and beginner review remain pending in the human acceptance register.

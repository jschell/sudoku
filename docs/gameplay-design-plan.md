# Gameplay design implementation plan

Status: **Q0–Q4 code implemented through 0.19.1; human acceptance pending**. Baseline: app 0.14.0. Updated 2026-12-13 (America/Los_Angeles).

This document converts the [comparative review](gameplay-comparative-review.md) into concrete gameplay changes. It specifies player-visible behavior. The [UX polish and reliability plan](gameplay-ux-polish-plan.md) owns release sequencing, persistence fixes, layouts and accessibility gates; the [original implementation ledger](gameplay-implementation-plan.md) records shipped M1–M5 features.

## Product direction

Deliver a calm classic Sudoku game with efficient input, understandable assistance and a useful learning path. Keep offline/account-free play, reproducible puzzle codes, independent SE provenance and folded printing. The comparison supplies patterns to evaluate, not instructions to reproduce another app or its business model.

Retain these decisions:

- Simple notes and cell-first entry remain the migration defaults. Advanced tools stay optional.
- Existing Easy/Medium/Hard/Expert/Master names and SE boundaries stay unchanged. Easy Any/Gentle/Standard retain at least 36 givens; Challenging retains at least 32.
- Time remains optional. No forced mistake limit, lives, streak pressure, mandatory scores, leaderboard or account is introduced.
- Frozen engines, historical codes, banks, Daily identity, session identity and old statistics remain compatible.
- Learning effectiveness, keypad preference and personal difficulty require human evidence. Feature presence and repeated success on a fixed example do not establish them.

## Work packages and delivery mapping

| ID | Gameplay change | Delivery phase | Dependency / gate | Status |
|---|---|---|---|---|
| G0 | Trustworthy saving and completion feedback | Q0 | Failure/retry and stale-navigation tests | Merged 0.15.0; CI passed |
| G1 | One active tool and efficient placement loop | Q1 | Readable board, semantic accessibility and keypad evaluation | Implemented 0.16.0; human gates pending |
| G2 | Predictable manual and automatic notes | Q2 | Independent-layer migration and undo tests | Implemented; see Q0–Q4 evidence and remaining human gates |
| G3 | Clear checking and explanatory assistance | Q1/Q3 | Verified state, assistance semantics and cancellation | Implemented; see Q0–Q4 evidence and remaining human gates |
| G4 | Hint → lesson → practice → return flow | Q3 | Exact preservation of the current game and time | Implemented; see Q0–Q4 evidence and remaining human gates |
| G5 | Demonstration, guided and unseen exercise sequence | Q4 | Audited examples and beginner explanation review | Implemented; see Q0–Q4 evidence and remaining human gates |
| G6 | Recognizable games and a calm continuation loop | Q0/Q2 | Durable finish, clear session identity and direct navigation | Implemented; see Q0–Q4 evidence and remaining human gates |
| G7 | Difficulty expectations and targeted hint expansion | Q3/Q4, then separately scoped adapters | Proof coverage and teaching review; no ranking change | Implemented; see Q0–Q4 evidence and remaining human gates |

Start with G0/Q0. Implement other packages within the Q0–Q4 release sequence rather than creating a second competing release order. A completed item needs implementation and acceptance evidence; checked items record implementation, not human acceptance. Remaining human tasks are tracked separately.

## G0 — Saving is part of the gameplay contract

- [x] Keep the current game recoverable when saving fails. Starting/switching puzzles must not discard the only copy of a move, note, annotation or undo history.
- [x] Distinguish an in-memory solve from a successfully persisted completion. Retry must produce exactly one history/statistics entry.
- [x] Provide concise Saving, Saved and Unsaved/retry feedback. Explain intentional visit-only memory operation separately from an unexpected storage failure.
- [x] Keep the latest requested destination visible when earlier Home, Statistics, Daily or puzzle-loading work finishes late.

**Acceptance:** inject a failed move save and a failed final completion write, retry, switch games, reload and take over in another tab. Recover exact progress with no duplicate completion. The Q0 plan specifies storage contracts and native IndexedDB fault cases.

## G1 — A coherent solving loop

The repeat loop is: select a cell/digit → confirm the active tool → place or annotate → inspect the result → undo if needed. Routine play should not require reopening menus.

- [x] Present one active editing tool: **Value / Notes**, with **Corner / Centre** added when advanced tools are enabled. Remove contradictory Layer-versus-Notes-toggle indicators.
- [x] Treat **Cell first / Digit first** as an input-order preference, separate from the editing tool. An armed digit must remain unmistakable in digit-first mode.
- [x] Keep Undo/Redo, Erase and Hint predictable. Show multi-selection Add/Remove actions and a selection count only when relevant.
- [x] Preserve one-digit-plus-five-cell repeated entry, safe repeats on placed values and one-transaction bulk note edits.
- [ ] Compare two-row and 3×3 keypads on actual phones before changing the default. Optimize board visibility, errors and reachability as well as tap counts.
- [x] Preserve documented keyboard behavior or provide an explicit compatibility/migration decision. Touch controls must expose the same core operations.

**Acceptance:** novice and regular-solver tasks cover placement, sticky entry, mode changes, notes, erase, undo/redo and selection. A user should be able to identify the current tool without consulting Settings. Layout/readability targets and VoiceOver checks belong to Q1.

## G2 — Notes support reasoning without hidden side effects

| Action | Required behavior |
|---|---|
| Manual Notes/Corner/Centre entry | Changes only the selected annotation layer; given and placed-value protections remain explicit |
| Multi-cell Add/Remove | Deterministic edits to the chosen layer, one undo transaction |
| Auto notes | Names its target layer before acting; the result must be visible or directly inspectable |
| Add missing notes | Preserves existing manual eliminations according to the current Notes-layer contract |
| Replace notes | Explains candidate restoration and remains fully undoable |
| Erase | Identifies which value/layer will be cleared; personal marks retain their explicit clearing action |
| Final value placement | Preserves the documented target/peer cleanup behavior and restores every affected layer on undo |

- [ ] Test combined Corner/Centre display and a selected-cell enlargement/detail alternative. Retain existing saved layers regardless of which view is chosen.
- [x] Explain that personal marks and player pencil marks are annotations, not proof premises or automatic correctness feedback.
- [x] Keep automated final-value placement out of this release. Any future auto-single feature needs an explicit product decision, undo behavior and assistance classification.

**Acceptance:** no invisible Centre-mode Auto notes surprise; all layers and marks survive reload, switching, hint application and undo/redo. Dense notes remain readable, and hidden-layer cues are understandable. Full-state sharing/annotation printing requires a separate versioned design; current digit-only limitations remain explicit.

## G3 — Checking and hints preserve player agency

| Player need | Response |
|---|---|
| Repeated digit in a unit | A rule-conflict indication, distinct from verified-solution disagreement |
| Check correctness | A touch-accessible checking-policy action; no unexplained disabled control |
| Request help | Technique → area → explanation → optional Apply |
| Understand a technique | Direct access to the matching lesson when available |
| Unsupported or unverified position | An honest capability message, not a guessed solution digit |

- [x] Keep conflict-only checking as the default and make request/immediate policies understandable before use.
- [x] Tie explanations to supporting cells, units and targets with text/shape as well as color.
- [x] Preserve optional Apply and atomic undo. Reading help does not place a value automatically.
- [x] Cancel stale work after edits, navigation, hidden pages or ownership loss. Never apply a deduction to a different session/revision.
- [x] Retain neutral assistance reporting. Preserve existing request-based Guided semantics and historical unknowns; do not silently reclassify old completions.

**Acceptance:** wrong entries, incomplete player notes, unverified imports, unsupported steps and stale replies produce truthful feedback. Merely opening a checking-policy explanation must not be misrecorded as a correctness check.

## G4 — Connect assistance to learning

- [x] A supported technique can open its glossary/lesson from a game hint without replacing the current puzzle or consuming another save slot.
- [x] Preserve exact cells, annotations, undo/redo, game assistance and active-session identity across the learning visit. Active play time stays paused during learning.
- [x] Keep a short exercise task near its answer controls and provide a clear way to inspect the board when scrolling is necessary.
- [x] After success or review, offer **Next example** and **Back to puzzle** where applicable, rather than making Restart the only obvious continuation.
- [x] Returning to unrelated practice alone does not mark a game Guided; requesting a game hint retains its existing assistance meaning.

**Acceptance:** game → hint → related lesson → example → game returns to the same solving context. Reload, close, offline use and window takeover retain the game even when transient practice state is discarded.

## G5 — Build a modest learning sequence

| Stage | Purpose | Success label / interpretation |
|---|---|---|
| Demonstration | Show the pattern and explain its proof | Reviewed; not evidence of independent application |
| Guided attempt | Find a step with optional area/explanation help | Record the assistance shown if local learning records are later added |
| Unseen attempt | Apply the technique to a different audited position | Independent attempt only if its answer/explanation was not exposed |
| Return to play | Transfer the reasoning to a full puzzle | Evaluate separately from success on a repeated example |

- [x] Keep the six existing worked positions as labelled demonstration/review material.
- [x] Initially audit at least three additional independently chosen positions per current technique family. Balance orientations where relevant. Digit permutations/rotations of the same position do not count as independent unseen examples.
- [x] Add clear prerequisites, likely misconceptions and a direct next activity. Prefer a short learning list over a large campaign map at this stage.
- [x] Define the answer scope before checking. Accept all moves within that scope, or explain the narrower target; do not call other valid deductions invalid Sudoku moves.
- [ ] Review explanations with beginners independently of solver-proof tests.
- [x] If persisting learning progress, use a separate versioned local record with reset/export semantics. Keep reviewed and unseen work separate and preserve ordinary game statistics.

**Acceptance:** reproducible content generation, complete-candidate checks, named-technique premises and forced-value proofs for every offered effect. Consented unseen-example evaluation informs curriculum changes; repeated fixed-example success is not called mastery.

## G6 — Games and completion are easy to recognize

- [x] Rename the misleading **☰ New** navigation action to **Games** or **Home**, with an explicit New puzzle action at its destination.
- [x] Preserve one-tap normal level selection and remembered repeat actions. Do not introduce a compulsory configure-then-Start wizard.
- [x] Identify saved games using a small board preview, last-played cue and short identity, with equivalent accessible text. Same puzzle ID does not merge distinct sessions.
- [x] Keep Resume primary and removal separate with explicit confirmation. Do not manufacture last-played timestamps for old saves.
- [x] Preserve **Next puzzle / Review / Home** after completion, while clearly indicating any pending completion save.
- [x] Keep optional active time and neutral assistance information. Do not introduce penalties or compulsory celebrations for using help.

**Acceptance:** choose the intended save among five similar same-level sessions without trial-opening each one; resume in one action; complete and start the next puzzle without losing progress or duplicating statistics. Print preparation and the final Print gesture retain their current behavior.

## G7 — Explain difficulty and expand help carefully

- [x] Keep the current SE alignment and clue-count policies. Competitor level names are not a conversion table for our levels.
- [x] Explain expected reasoning only where supported by actual puzzle/trace evidence. Do not guarantee an individual's effort, completion time or technique set from a star label alone.
- [x] Make current hint coverage explicit: full houses, singles and locked candidates. Harder puzzles may need techniques this teaching adapter does not yet explain.
- [x] Inventory existing exported deductions and proof data before selecting additional hint families. Candidate follow-up batches are sets/pairs/triples, then basic fish; each batch needs a separate proof/explanation review and versioned replay contract as appropriate.
- [x] Extend runtime teaching adapters around immutable engines. Do not change historical generator/grader bytes or claim complete Expert/Master hint coverage merely because a few techniques are added.
- [ ] Assess relative challenge with balanced, consented player tasks. Any later ranking change requires a separate versioned proposal and preservation of historical assignments.

**Acceptance:** coverage messages agree with the shipped adapter; added techniques have independently checked deductions and reviewed explanations; unsupported cases remain honest; old codes, ratings and Daily puzzles reproduce unchanged.

## Implementation and evidence checklist

1. Reconcile current main with this 0.14.0 baseline and the Q0–Q4 ledger before starting implementation.
2. Deliver G0/Q0 first with meaningful regression tests for the reproduced storage and navigation failures.
3. Keep gameplay/state changes reviewable separately from layout alternatives. Do not choose a keypad or combined-notation winner solely from screenshots.
4. Use the UX plan's viewport, target-size, glyph-readability, accessibility, print and physical-device gates. Keyboard and touch behavior must agree.
5. Run existing required CI, merge with expected-head checks, and verify deployed app assets for runtime changes. Record which gameplay packages actually shipped and which human checks remain pending.

Q0–Q4 code delivery is implemented. Automated acceptance is recorded per PR. [Human acceptance](gameplay-human-acceptance.md) remains pending. [Advanced hint inventory](hint-adapter-inventory.md) defines separately scoped future adapters; this release does not claim advanced hint coverage. Learning state remains transient, so a new persistent learning-record format is not introduced.

## Q4 evidence (0.19.0)

Six original positions remain demonstration/review material. Eighteen independently selected additional base positions provide three per teaching adapter, exceeding three per family; unit orientations are balanced for full houses, hidden line singles and locked candidates. Deterministic sampling and artifact generation are tested. Every position receives independent uniqueness, complete-candidate, named-premise and forced-value audits. The sequence groups Demonstration → Guided → Fresh attempt this visit. Reopening, restarting or printing an explanation marks review for this visit. Earlier exposure remains unknown; no mastery or durable learning score is claimed. Beginner explanation and transfer evaluations remain open.

## Release evidence links

Implementation and exact-head CI are tracked in [Q0 #37](https://github.com/jschell/sudoku/pull/37), [Q1 #38](https://github.com/jschell/sudoku/pull/38), [Q2 #39](https://github.com/jschell/sudoku/pull/39), [Q3 #40](https://github.com/jschell/sudoku/pull/40), [Q4 #41](https://github.com/jschell/sudoku/pull/41), and [release polish #42](https://github.com/jschell/sudoku/pull/42). Follow those checks for final merge/deployment evidence; the human acceptance register remains independent of code delivery. The full local Q4 unit suite passed 376 tests; release-polish metadata/paper-instruction checks also pass.

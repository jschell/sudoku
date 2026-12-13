# Gameplay and interface comparison

Reviewed: 2026-12-12 (America/Los_Angeles). Baseline: Sudoku PWA 0.14.0, commit `4285c10774afcb32cde9f807e4455cc8e961793a`.

Status: research and design recommendations. This document changes no application behavior. Implementation work is specified in the [UX polish plan](gameplay-ux-polish-plan.md) and the [gameplay design plan](gameplay-design-plan.md); the [original implementation ledger](gameplay-implementation-plan.md) records M1–M5.

## Assessment

The app now has a substantial solving toolkit. The largest gap is the way those capabilities fit together on a phone: a small board competes with multiple mode controls, secondary actions remain prominent, and recovery from failed writes is incomplete. Adding more features before resolving those issues would increase complexity.

The strongest direction is a calm, board-first classic Sudoku app with trustworthy saves, an efficient optional advanced workspace, explanatory assistance and useful folded printing. Preserve offline play, account-free operation, reproducible puzzle identity and the existing SE alignment. These are product strengths to retain while improving the interaction design.

Here, “polish” means readable content, predictable tool state, short repeat-action paths, recoverable failures and consistent navigation. It is not inferred from store ratings, download counts, screenshots alone or feature count.

## Evidence and limits

| Evidence | What was actually reviewed | Limits |
|---|---|---|
| Our implementation | Source, release screenshots, existing test evidence, 36 focused tests and controlled failure probes | No new physical iPhone or VoiceOver session; probes establish failure paths, not their real-world frequency |
| SudokuPad | Live desktop classic-puzzle screen, entry screen and public shortcut documentation; observed v0.616.0 | No mobile timing comparison, full solve or accessibility certification |
| Sudoku Exchange | Live desktop blank-grid entry workspace, official feature description and project README | Entry mode is not a completed normal-play comparison; no measured mobile performance |
| Sudoku Coach | Live desktop campaign map and public campaign/practice descriptions | No campaign completion or measured learning outcomes; some public text extraction returned only the JavaScript loading shell |
| Sudoku.com | Official feature page and one publisher-supplied mobile promotional screenshot | Promotional screen can differ from the currently installed app; no native-app hands-on test |
| Good Sudoku and Logic Wiz | Developer descriptions, press material and developer-published feature listings | Claims describe intended functionality, not independently measured effectiveness; native applications were not installed |
| Open Sudoku | Project website and developer-attributed distribution listing | No native hands-on test; Android/iOS experiences must not be assumed identical |

Public sources were retrieved on 2026-12-13 UTC. The live browser review used a desktop viewport, not a physical phone. A failed text fetch of the Logic Wiz App Store page was supplemented with its developer-published Google Play listing. No comparative completion-time, tap-count or learning-effectiveness scores are claimed.

## Reference products and transferable patterns

### SudokuPad — efficient advanced workspace

The observed desktop board occupied the main visual area, with a stable adjacent keypad and Digit/Corner/Centre/Color tools. Public documentation provides selection, tool and undo/redo shortcuts [S1]. This makes tool choice a coherent part of solving rather than a collection of unrelated settings.

**Adapt:** one active-tool model, strong selected-tool feedback, predictable shortcuts and a board-focus view. Test simultaneous corner/centre display instead of assuming separate views are best.

**Tradeoff:** dense expert controls and icon-heavy surfaces can impose a learning cost. Its observed sample also explicitly distinguished unavailable solution checking from rule checking. Preserve that kind of honest capability boundary; its interface is not evidence that every imported puzzle supports correctness checking.

### Sudoku Exchange — closest browser-workspace reference

The live entry workspace grouped its input tools together and kept a large grid beside them. Its project documents dual pencil marks, multi-cell selection, portrait/landscape adaptation and full-screen display [S2, S3].

**Adapt:** a stable tool area, optional focus mode, configurable notation and clear desktop/mobile layout rules. This is a particularly relevant comparison because it is also a browser Sudoku player.

**Tradeoff:** the observed controls rely heavily on symbols. Our novice-facing controls still need understandable labels and accessible names. Treat its source as a design reference, not code to copy into our repository without a separate license review.

### Sudoku.com — approachable primary-action hierarchy

The publisher's mobile image shows a compact header, a dominant grid, a short Undo/Erase/Notes/Hint row and a digit strip. The official feature page documents notes, hints, duplicate highlighting and optional automatic checking [S4, S5].

**Adapt:** reduce the permanent action vocabulary and make the next action visually obvious.

**Tradeoff:** a narrow nine-digit strip may provide inadequate targets on our smallest supported phones. Do not copy it without measurement. The image's mistake limit, score and timer are not requirements for our calmer default. Events and tournament features are also outside the current product goal.

### Good Sudoku — connect assistance to learning

The developer describes optional busywork reduction, logical next-step help, technique expectations for difficulty levels and practice outside full puzzles [S6, S7].

**Adapt:** connect a hint to a short explanation, a related exercise and a clear return to the current puzzle. Explain the kinds of reasoning a level may need without presenting SE as a guarantee of personal effort.

**Tradeoff:** automation should remain opt-in and understandable. Do not silently solve singles for the player. Publisher descriptions do not establish that its learning outcomes will transfer to our six-position practice set.

### Sudoku Coach — progression beyond a glossary

The observed campaign presents connected chapters with visible completion counts. Public practice descriptions organize positions by technique, while the home page separates learning, solving and practising [S8, S9, S10].

**Adapt:** a small progression from demonstration to guided exercise to an unseen example, with a clear next activity. Keep lessons reachable from a relevant hint.

**Tradeoff:** reproducing the full campaign map would introduce substantial navigation and content work. A short ordered learning list is a better initial hypothesis for this app. Visible progress is not proof of mastery; an answered example and an independently solved unseen example must remain distinct.

### Logic Wiz — explanations and optional solving support

Its developer listing describes explanatory hints, multiple pencil-mark styles and automatic note removal. Its hint article distinguishes reading an explanation from explicitly asking the app to apply a move [S11, S12].

**Adapt:** retain progressive disclosure and optional Apply, but make explanations visually connected to the relevant cells. Provide a direct route from an unfamiliar technique to our glossary.

**Tradeoff:** extensive variants and specialist panels would expand our scope and control surface. The publisher's observational hint-use analysis is not causal evidence that hints improve learning; do not use it to validate our curriculum or justify collecting telemetry.

### Open Sudoku — configuration and portability

The project documents puzzle import, and its distribution listing describes export, several input approaches, themes and secondary pencil marks [S13, S14].

**Adapt:** preserve a simple default while making input preferences understandable. A versioned local backup/export path is worth investigating alongside save recovery.

**Tradeoff:** exposing every input preference during play would recreate our current control-density problem. Native implementation details and platform behavior are not automatically applicable to an offline PWA. Data portability is a candidate improvement, not an already implemented feature.

## Comparison with our current design

| Gameplay area | Current state in 0.14.0 | Assessment and proposed direction |
|---|---|---|
| Visual hierarchy | Header, input order, Layer, selection, toolbar, assistance controls, keypad and optional panels compete vertically | Prefer a full-width readable board, a stable essential toolbar and contextual advanced controls; assess the complete task flow rather than fitting every control at once |
| Input model | Cell-first/digit-first preference interacts with a layer picker, Notes toggle and multi-selection Add/Remove state | Separate input order from the active editing tool. Expose one obvious tool state and remove duplicated mode controls |
| Notation | Ordinary Notes, Corner and Centre have separate views; a dot signals hidden data | Preserve the data model, but test a combined corner/centre view or selected-cell detail view. Auto notes must identify which layer it changes |
| Assistance | Staged hints and optional Apply are present; hint coverage stops at full houses, singles and locked candidates | Good foundation. Explain the coverage limit on harder puzzles, connect supported techniques to practice and expand only with proof and explanation review |
| Checking | Conflicts, on-request and immediate checking exist; default-disabled Check occupies space | Make the checking policy discoverable and distinguish repeated digits, wrong entries and unsupported verification in the immediate context |
| Game continuity | Five sessions and optional active time exist; failed save/completion results are not handled safely by navigation/UI | Recovery and truthful save feedback are prerequisites for a polished experience. Competitor feature presence is not evidence that their save implementations are safer |
| Saved-game choice | Level, filled count and assistance can look identical across several sessions | Add a board preview, last-played cue and short identity; preserve distinct session IDs even when puzzle identity matches |
| Completion | Next puzzle, Review and Home exist | Keep the short continuation path. Clearly indicate a pending completion write; report assistance neutrally rather than treating help as failure |
| Learning | Five glossary topics and six fixed positions, with staged help and no learning record | Useful demonstrations. Add independently sourced examples and a modest sequence before describing the feature as repeatable technique practice or mastery tracking |
| Difficulty | Five SE-aligned levels plus relative challenge choices and clue-count policies | Retain these policies. Competitor level names are not an interchangeable scale; address perceived difficulty through player evidence |
| Offline and printing | Offline app shell, optional puzzle reserves, puzzle codes and folded sheets | Retain and explain availability and print preparation clearly. Do not let a generic redesign add accounts, mandatory online checks or extra routine print steps |

## Gameplay-design decisions

1. **Player agency:** provide tools that reduce clerical work while keeping the reasoning with the player. Automatic placements require an explicit future product decision and assistance classification, not a cosmetic toggle.
2. **Calm defaults:** retain optional time and explicit checking preferences. Do not add forced mistake limits, streak pressure, scores or leaderboards merely because reference products show them.
3. **Difficulty transparency:** retain Easy/Medium/Hard/Expert/Master and current SE boundaries. Technique explanations supplement the labels; competitor labels and puzzle counts do not recalibrate our system.
4. **Learning loop:** make Demonstration → Guided attempt → Unseen attempt → Return to puzzle a coherent path. No duplicate exercise disguised by a digit permutation should be counted as new independent evidence of learning.
5. **Trustworthy recovery:** a completion message and a successful persistence result are separate events. Preserve progress through storage failures and communicate recovery without interrupting every move.
6. **Measured efficiency:** retain one-tap normal level selection and one-tap repeat actions. Do not replace existing direct controls with a compulsory New game configuration wizard.

## Recommended investment

First fix save/completion durability and stale navigation. Next consolidate the board, tool model and accessibility structure. Then improve saved-game recognition, contextual hints and the learning path. Content expansion and optional local learning records should follow usability and beginner explanation review.

The proposed releases, evidence requirements and unresolved choices are in the [UX polish plan](gameplay-ux-polish-plan.md). Native-app behavior, real-phone keypad preference and learning effectiveness remain validation work rather than inferred competitive parity.

## Sources

- **S1** — [SudokuPad official controls](https://sudokupad.app/) and [observed classic example](https://sudokupad.app/94Qq6qGjh2).
- **S2** — [Sudoku Exchange official overview](https://sudokuexchange.com/).
- **S3** — [Sudoku Exchange project README](https://github.com/grantm/sudoku-web-app).
- **S4** — [Sudoku.com developer feature page](https://easybrain.com/sudoku).
- **S5** — [Sudoku.com publisher mobile image](https://easybrain.com/uploads/media/634x1232/03/303-Sudoku_Screenshot_1.png?v=1-0).
- **S6** — [Good Sudoku developer site](https://www.playgoodsudoku.com/).
- **S7** — [Good Sudoku developer press kit](https://www.playgoodsudoku.com/presskit/).
- **S8** — [Sudoku Coach home](https://sudoku.coach/en/home).
- **S9** — [Sudoku Coach campaign](https://sudoku.coach/en/campaign).
- **S10** — [Sudoku Coach practice](https://sudoku.coach/en/practice).
- **S11** — [Logic Wiz developer listing](https://play.google.com/store/apps/details?id=com.uvmlab.usudoku&hl=en_US).
- **S12** — [Logic Wiz explanation of hints and its observational evidence](https://logic-wiz.com/blog/is-using-a-hint-cheating/).
- **S13** — [Open Sudoku project site](https://opensudoku.moire.org/).
- **S14** — [Open Sudoku distribution listing](https://f-droid.org/packages/org.moire.opensudoku/).
- **S15** — [WAI-ARIA grid-cell structure](https://www.w3.org/TR/wai-aria-1.2/#gridcell).

Sources establish observed or documented patterns only. Product recommendations and proposed acceptance targets are our judgments, not claims made by the referenced developers.

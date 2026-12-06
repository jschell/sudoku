# Engine 4: aligned generation and rating improvements

Released with app 0.5.0. Existing `js/engine/` files remain the frozen engine 3; `js/legacy/engine-v2/` remains engine 2. Current generation and import grading use `js/engine-v4/`. G2/G3 codes continue to select the original engines; new codes select G4. All three published puzzle packs and their independent ratings remain unchanged.

## Behavior

- Generation targets the application bands directly: Easy <1.5, Medium 1.5–2.4, Hard 2.5–4.9, Expert 5.0–6.4, Master ≥6.5. Engine 4's generated `stars` now equals the application level.
- Expert requires at least one deduction in its own band; Master retains two. Clue limits remain 22–32 for these levels. Search starts from a new random solution, removes clues with uniqueness checks, restores clues into the requested band, and explores up to three neighboring clue masks. It never transforms bank puzzles to manufacture generated output.
- Added single/double-linked WXYZ and VWXYZ ALS wings, three/four/five strong-link chains, and aligned pair exclusion. The default-SE profile omits direct hidden quads, which default SE does not enable. Each new finder has a stated logical proof in its source. The original algorithms and source bytes are not rewritten.
- Unique rectangles (types 1–4), unique-loop type 1 and BUG variants (types 1–4) run only when the grader itself has verified exactly one solution. The public grader defaults to no uniqueness-dependent rules. Imported puzzles and generation explicitly request that verification. A caller cannot enable the automatic uniqueness profile by merely asserting the puzzle is unique.
- The worker yields during clue removal and between grading operations; grading checks its deadline between finders, and bounded advanced searches check within their loops. The parent terminates and recreates an unresponsive worker at the requested generation budget plus 250 ms. Stop terminates active work immediately, settles queued requests and ignores stale worker messages.
- Higher levels make bounded background attempts with **one buffered puzzle each**, an eight-second per-attempt budget, immediate audited-bank fallback, and no further attempts at a timed-out level until the next launch. This replaces the old all-or-nothing hard-level enablement assumption with a bounded fallback policy. It does **not** certify the original physical-iPhone p95 target. Hiding/leaving the page stops work. Lower levels retain the user's buffer setting. Invalid, stale-engine and off-target replies are not buffered.

## Independent validation

Samples were frozen before the new engine was evaluated. `development-v4.txt` and `holdout-v4.txt` contain 240 puzzles each, drawn with a fixed hash ordering from the pinned public-domain SE bank, excluding every previous calibration/holdout set, all published pack bases and the eleven previous generated development examples. The holdout was not used to tune deductions. Default SE v1.18.1 independently re-rated all 480 references. Exact executable and input hashes, raw outputs and parsed ratings are retained.

Untouched holdout category agreement:

| Application level | Puzzles | Engine 3 | Engine 4 |
|---|---:|---:|---:|
| Easy | 6 | 6 | 6 |
| Medium | 24 | 24 | 24 |
| Hard | 96 | 78 | 93 |
| Expert | 60 | 11 | 60 |
| Master | 54 | 52 | 54 |

The score-stratified sample is not representative of puzzle frequency or human difficulty. Engine 4 does not reproduce every SE technique or every numeric score. The per-level release gate is no regression against engine 3 on either disjoint split, rather than a universal accuracy claim.

Generated validation used **200 new seeded puzzles**, 50 trials for each Expert/Master × rotational/no-symmetry combination, with source hashes and the plan recorded before the trials. All 200 met the eight-second desktop target, were unique, and were independently re-rated by default SE:

| Requested level | Generated within budget | Independent category agreement | Desktop median | Desktop p95 | Desktop max |
|---|---:|---:|---:|---:|---:|
| Expert | 100/100 | 100/100 | 197 ms | 2,337 ms | 3,196 ms |
| Master | 100/100 | 99/100 | 249 ms | 788 ms | 1,240 ms |

Environment: Node v24.22.3, Linux x64, Intel Xeon Platinum 8573C. The one remaining generated mismatch is a locally 7.2 puzzle where SE uses a 5.6 WXYZ wing on a different path. It remains visible in the checked-in data and contributes to the 99% result. These empirical samples passed the frozen ≥99% target-agreement gate; they do not establish a statistical lower bound of 99% for arbitrary future output.

Every deduction in the references, generated samples and transformed samples was checked against a solution witness. Two deterministic transforms of every generated validation puzzle (400 checks) retained the category and numeric score. The original engine 3 remains byte-frozen and continues passing its own historical holdout and pack gates. The audited pack continues to provide at least 750 base puzzles per application level.

## Physical-device validation still pending

Neither desktop timings nor WebKit CI prove physical iPhone performance, power use or thermal behavior. `generation-study.html` now compares engines 3/4, one/two Expert deductions, and fresh-grid/neighbor search on the actual device. It runs serial workers, exports JSON, and stops on cancellation or hiding the page without changing saved games. Production always falls back to the pack if a device cannot generate within its budget.

Reproduce the new sampling/measurement with `tools/sample-v4.mjs` and `tools/bench-v4.mjs`; re-rate using the pinned SE jar. `npm run calibrate` checks historical engine 3 and the new independent evidence, source hashes, category agreement, uniqueness-sensitive proofs, transform consistency and timing records. `tools/evaluate-v4.mjs` reproduces detailed reference evaluation. New grader changes require new generated validation seeds and a new untouched holdout rather than tuning these released samples.

Algorithm references: SudokuMonster/SukakuExplainer v1.18.1 documents WXYZ/VWXYZ wing and strong-link scores. The implementation here is independently written from the ALS pigeonhole, alternating-link, bounded assignment and uniqueness parity proofs; no Java implementation is embedded or required at runtime.

# Calibration (engine spec §9.2–9.3, measurement M6)

`corpus-v1.txt` holds 5,000 puzzles, 1,000 per star level, made with
`node tools/calibrate.mjs corpus --per-level=1000 --seed=calib-v1 --out=calibration/corpus-v1.txt`
(about 4 minutes). It is committed so every serate run rates the same input.

serate (Sukaku Explainer, LGPL-2.1) is a reference tool for a developer PC. It is never shipped
or committed here.

## Run

1. Build or download `SukakuExplainer.jar` from SudokuMonster/SukakuExplainer (Java 8+).
2. Print the serate commands, then run both (each takes a while; `--threads=N` speeds it up):

   ```
   node tools/calibrate.mjs command --jar=/path/to/SukakuExplainer.jar --input=calibration/corpus-v1.txt
   ```

   The restricted run enables only the serate techniques that match ours (spec §4.1–4.3):
   singles, pointing/claiming, naked and hidden sets up to quads, X-Wing/Swordfish/Jellyfish,
   turbot fish, XY-Wing, XYZ-Wing, and non-dynamic chains and cycles. It is the run used for acceptance.
3. Compare:

   ```
   node tools/calibrate.mjs compare --input=calibration/corpus-v1.txt \
     --se=calibration/corpus-v1.se-restricted.txt --md=calibration/report-v1.md --json=calibration/report-v1.json
   ```

   It exits 0 when §9.3's acceptance holds (≥ 90% exact overall, ≥ 85% per level, ≥ 99% within one star).
   Commit the serate output and the report; record M6 in the spec.

serate prints 20.0 for a puzzle it cannot finish with the enabled techniques (shown as `stuck`)
and 0.0 for a processing error (shown as `error`).

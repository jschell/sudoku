# Relative challenge preferences (app 0.7)

New games offer Any (default), Gentle, Standard and Challenging within each existing SE level. The setting persists across launches and selects only matching prebuilt bases. SE categories, the 36-given Easy floor, existing banks, chunks, seeds, codes, saved games and shared Daily choices are unchanged. Generated buffers remain available for Any; they have no calibrated relative profile and are excluded from specific preferences.

These are **relative heuristic rankings, not a validated measure of human difficulty**. The UI states this. No completion-time or player evidence has been collected. Before claiming predictive accuracy, gather consented play-test comparisons of matched SE/clue-count puzzles across the groups, with puzzle order balanced, and compare perceived difficulty, completion times and hint use. Do not quietly redefine historical assignments from that feedback: version the model.

## Reproducible analysis

`node tools/build-challenge-profiles.mjs` traces all 4,834 selectable bases. Evidence and group boundaries are in `calibration/challenge-v1.json`; the runtime assignment map is `puzzles/challenge-v1.json`. `node tools/publish-library.mjs` publishes a checksum-addressed metadata snapshot and adds its descriptor to the mutable catalog. Original seven-field puzzle rows and immutable starter/bootstrap are unchanged.

Easy traces use only full houses and box hidden singles (the SE 1.2 repertoire). At each round, enumerate all distinct currently valid placements and apply them together; this avoids arbitrary row/digit traversal order. Record rounds, total missing cells, narrow rounds (at most two choices with more than two cells empty), and the mean ratio of remaining cells to available placements. Rank first by that scarcity ratio, then narrow rounds, rounds and placements. Clue count is not a primary ranking measure. Every Easy trace completes; all 750 remain SE 1.2 and have at least 36 givens. Tests reproduce every trace and compare 45 shuffled versions against their originals.

For levels 2–5, use independent SE first, then the count of highest-score steps, total effort and step count from the frozen authoring grader. This is a deterministic solver path, not a claim about the best human path. Initially partition at approximately thirds, never splitting identical metric tuples using arbitrary IDs. Boundaries and existing assignments are frozen for future additions. Each group has at least 200 bases in each level; Easy has exactly 250 in each group. This establishes internal separation, not player validation.

## Runtime and offline behavior

The small baseline assignment map is installed with the app. Catalog metadata updates may append assignments without an application update; hashes, schema and existing assignments are checked before acceptance. Download selection and the 25-unplayed refill threshold count only the selected group. Packs can contain multiple groups; download a pack containing eligible unplayed matches and filter selection locally. Optional storage retains the existing two-packs-per-level/2 MiB limits. Metadata shares that quota; if optional metadata is evicted, installed baseline profiles remain available and unknown assignments cannot silently match a specific preference.

An explicit new-game click can download a missing matching reserve online. A missing match offline shows an explanation and preserves the unfinished game; it never silently substitutes another group. Settings shows total offline counts and matching counts. Switching a preference cancels old downloads. Preference changes do not alter an in-progress puzzle. Codes reproduce the same givens; they are puzzle identifiers, not encoded difficulty preferences.

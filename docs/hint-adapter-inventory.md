# Hint and teaching adapter inventory

The shipped teaching adapter is `js/hints.js`; immutable generator/grader implementations remain unchanged. Its replay contract is `HINT_VERSION` in `js/hint-state.js`. User pencil marks and personal annotations are never proof premises.

| Family | Exported engine deductions | Teaching adapter | Proof/teaching work before expansion |
|---|---|---|---|
| Full house | `findFullHouse` in `techniques/singles.js` | Shipped | Existing independent candidate/uniqueness/forced-value audits |
| Singles | Naked single, hidden single in box/line | Shipped | Existing audits and varied demonstration/guided/fresh positions; beginner review pending |
| Locked candidates | Pointing, claiming | Shipped | Complete candidates, source/target unit overlap, all target effects audited; beginner direction review pending |
| Sets | `techniques/sets.js` naked/hidden pairs, triples, quads | Follow-up candidate | Inventory pattern/effect shapes, independently prove named premises and all effects, write beginner explanations; version/replay review |
| Fish | `techniques/fish.js` X-wing, swordfish, jellyfish | Follow-up candidate after sets | Verify base/cover geometry and eliminated candidates; named proof review and visual explanation |
| Wings/strong links/chains | `wings.js`, `turbot.js`, `chains.js`, `grouped.js`, plus engine-v4 adapters | Separately scoped | Proof data varies; require a bounded family-by-family contract and independent explanation audit |

Existing exported deductions use step records containing technique, pattern cells/digits/units, placements and eliminations. A solver step's presence alone does not establish that the teaching adapter can explain it safely. Advanced steps must not bypass saved-solution verification, stale-session/revision rejection, optional Apply or atomic undo.

This release adds no advanced adapter and makes no claim of complete Expert/Master hint coverage. Historical codes, frozen engine bytes, puzzle banks, Daily identity and SE boundaries remain unchanged. Additional named technique batches require their own proof/explanation review; do not mix them with a difficulty recalibration.

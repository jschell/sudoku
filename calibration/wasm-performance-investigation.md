# Wasm generation performance investigation

Date: 2026-12-17 (America/Los_Angeles). Scope: experimental uniqueness-backed generation, not production adoption.

## Paired phone evidence before optimization

The uploaded Quick and Full reports identify an iPhone-family browser, Safari 27.2, display 375×667/2×. Their observations do not verify the exact hardware model or actual OS version. Both match source digest `a8086ca248bd143fad0aeadb33e0ac3576d46ee5c08bcaebe450dfeb1aea2c08`, corpus `d4c4703bbb933c1dafc0a7c86aea00c102370a61ed6277df222997ad9f4816fb` and the original kernel `c3d2ff2f3637b995a38f79360b99df5fcc98e0703d93b07c5dc973604f370889` (6,022 bytes).

Full recorded 1,926 checks and 200 generation pairs. JS succeeded on 194/200 and the hybrid on 197/200. All 194 common-success pairs produced identical puzzles; 188 favored Wasm, with median paired elapsed reduction 10.09%. Median reduction was 10.07% when JS ran first and 10.10% when Wasm ran first. Every successful generated output was independently checked for solution validity and uniqueness. Failures remain in the all-attempt distributions.

| Cell | JS/hybrid successes | All-attempt p95 JS/hybrid |
| --- | --- | --- |
| Expert rotational | 50/50, 50/50 | 7,343 / 6,472 ms |
| Expert none | 47/50, 48/50 | 8,003 / 7,837 ms |
| Master rotational | 48/50, 49/50 | 7,891 / 6,827 ms |
| Master none | 49/50, 50/50 | 6,473 / 5,407 ms |

The eight-second deadline censors slow trials; common-success ratios do not replace the success/failure counts. Existing adoption gates are unmet.

## Why the improvement was limited

Development measurements below used Node 24/V8 on a shared Xeon host. They are diagnostic observations, not predictions of Safari performance or evidence for production adoption.

1. In an instrumented four-fixture synchronous sample, JavaScript grading consumed about 84% of elapsed time and the selected clue-removal uniqueness work about 15%. StrongLinks3/4/5 consumed approximately 40% of grading time, including costly searches returning no deduction. The grader's own JS uniqueness proof was only about 0.65% of grading time. Technique hit counts alone miss unsuccessful-search cost.
2. The initial Rust port scanned all 81 cells to recompute peers. JavaScript already used the 20 precomputed peers. Precomputed peer/unit tables reduced the original raw kernel from 62.02 to 26.05 microseconds per call in one warmed alternating-order sample of 160 captured clue-removal boards. Validation and the 81-byte copy were small in that desktop experiment. Compiler release optimization and LTO were already enabled.
3. Both generators yield through setTimeout(0) every four iterator checkpoints. Four seed-zero fixtures made 645 yields per backend (276, 20, 289, 60). An explicit four-millisecond scheduling simulation spent about 2.7 seconds awaiting timers. This is not a measurement of Safari timer behavior. Actual phone exports need the new optional wait attribution before assigning a phone-specific cause or changing scheduling policy.
4. Phone initialization normally added approximately seven milliseconds for Wasm, outside generation elapsed time. Occasional approximately one-second startup stalls occurred in both backends; the previous report cannot locate the browser/device resource cause. Repeated worker creation and compiler warmup are hypotheses requiring fresh-versus-reused diagnostics, not established explanations for the ten-percent generation result.

The HTML timer specification documents a four-millisecond floor after sufficiently nested timers, including workers: https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html . The new diagnostic records actual waits rather than assuming that floor occurred.

## Implemented response

- Static peer/unit tables preserve deterministic traversal, capped counts and first solutions.
- Optimized artifact: 6,949 bytes (+927 bytes), fixed 256 KiB linear memory, SHA-256 `e1d033938153adfa2b242b66202033f6327a3530a4c3d1d7a5e36187f2feb6ce`.
- An independent development differential run covered 172 captured/corpus boards at caps 1/2/5 and exact first solutions. Committed kernel, generation and grading parity tests remain required.
- Optional diagnostics separate generator phases, finder outcomes, awaited yields and initialization stages. Reused-worker diagnostics remain sequential and explicitly labeled. Uninstrumented defaults retain their policy.

See [usage and field interpretation](../docs/wasm-prototype.md). Collect fresh uninstrumented paired phone data for the new binary and a separate diagnostic run. If on-device attribution confirms strong-link cost, port the complete search and shared graph construction with exact deduction/grade-trace parity. Do not skip finders, trust a host assertion of uniqueness, weaken deadlines or infer phone gains from the desktop kernel ratio. Full grading ports, scheduler changes and production activation remain pending evidence.

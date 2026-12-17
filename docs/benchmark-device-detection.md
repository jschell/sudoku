# Device detection for the Sudoku benchmark

The default is a one-click run. No model, OS version, browser name, checkbox or artifact is required. Observed browser data fills the report automatically. Optional entries can correct or add identity information, but missing, inconsistent or unreadable metadata never blocks measurement. Only missing APIs required to execute the benchmark disable Run.

## Methods assessed

| Method | Use here | Interpretation |
| --- | --- | --- |
| UA browser tokens and basic Client Hints | Automatically label the reported browser/version and device/OS family; retain original values | Reported data, not verified hardware. Distinguish CriOS, FxiOS, EdgiOS/Edg, Opera and Safari tokens. |
| Screen, viewport, pixel ratio and touch | Display observations and recognize compatible display classes | A 375×667/2× screen is compatible with several generations; never assign SE 2022 from it. Touch + Mac platform is an iPad-like inference, not hardware attestation. |
| Actual API checks | Check Workers, WebAssembly, Web Crypto and timing before a run; record optional API exposure | Decide whether code can execute by checking the APIs it needs, never by a guessed device model. WebGPU exposure does not prove a usable adapter. |
| CSS media queries | Record pointer/hover and standalone mode; use responsive layout | Input/layout behavior, not a hardware identifier or guaranteed OS release floor. |
| CSS/JS feature-based OS inference | Keep individual capabilities as observations | Backports, flags and alternative engines make capability-to-exact-OS mappings unreliable. Do not derive an actual OS release from Safari's Version token. |
| WebGL vendor/renderer and GPU fingerprints | Do not initialize graphics contexts for this CPU benchmark | Generic/withheld strings do not solve exact-model identification; graphics setup adds unnecessary activity to the measurement environment. |
| Optional Settings A-model or crash metadata | Retain as separate declared/evidence-supported identity | Supplied information may be stale or from another device; does not prevent a run or prove current hardware. |
| Performance-based model guessing | Do not use | Circular: benchmark timings should characterize performance, not decide which device supposedly produced them. |

Safari 26+ no longer reports the actual OS release in its UA. A Version/27.2 browser token can label reported Safari 27.2 while `iPhone OS 18_7` stays in the raw observations. The default OS label is therefore iOS with version unavailable, rather than falsely reporting either 18.7 or 27.2 as the actual OS. Older reported tokens are retained with provenance too. In-app browsers without a trustworthy browser-version token remain unresolved.

A browser identifies its brand independently from the rendering engine. Do not assume a brand token proves the underlying engine; Apple permits alternative browser engines under regional entitlements. The benchmark tests required capabilities directly and makes no engine-family decision from the device label.

## Libraries assessed

| Project | Assessment for this app |
| --- | --- |
| UAParser.js | The strongest candidate if this grows into broad browser taxonomy. Its documented feature checks include iPad/Brave classification; reduced-UA helpers identify patterns, not missing hardware truth. Current v2 documentation lists AGPLv3 and PRO licensing. No dependency is added for the present small set of display-only labels. |
| etienne-martin/device-detector-js | The named JavaScript port documents `parse(userAgent)`, a port of Matomo 4.2.3, and discourages browser deployment due to its rule/code payload. Do not assume it inherits current upstream PHP Client Hints support. No benefit for this narrow offline benchmark justifies adding it. |
| mobile-detect.js | Its own README recommends against HTML-page use and points to feature detection/media queries. It adds little to the required labels and cannot reverse UA reduction. |
| 51Degrees / WURFL | Vendor solutions offer richer classification, but database results remain classifications rather than hardware attestation. Cloud snippets require network services; on-premise options require a separate deployment/data lifecycle. Neither fits this static, offline, account-free benchmark's current scope. |

A bounded parser is isolated in `detectDevice()` and is used only for presentation/report labels. Raw observations, sources, unknown values and optional declarations remain available for later reprocessing. A missed browser label never blocks supported benchmark APIs. No runtime CDN, paid database or graphics fingerprint is introduced.

## Progress and cancellation

Before test execution the page shows source-file preparation and separate browser/worker calibration stages. During execution it shows:

- Completed/total recorded checks and a progress bar, including warmups and worker startup.
- Separate category counts (for example Generation 10 / 200), so a high overall check percentage does not imply most generation time has elapsed.
- Current task, fixture, repeat, level and symmetry where relevant.
- Total elapsed time and a live current-task timer with its work budget. Elapsed time is not presented as an invented percentage of a generation search.
- Counts of unsuccessful checks/timeouts, with JSON details collapsed by default.

Quick schedules 150 recorded checks; full schedules 1,326, including 200 generation trials. Progress callbacks run outside timed worker operations. The report adds elapsed duration, finish timestamp, planned totals, last progress and a specific cancellation reason (`user`, `page-hidden`, or `page-left`). Partial results remain downloadable. Missing metadata is distinct from a test failure; an identity inconsistency is preserved without preventing measurement.

The current SE calibration importer still requires a declared SE target. A fully automatic generic iPhone export is useful device performance evidence, but it is not silently promoted to an exact SE calibration profile. Actual OS/browser provenance is retained, including when the OS version is unavailable.

## Primary sources checked

- [Safari 26 UA behavior](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [Apple alternative browser-engine entitlements](https://developer.apple.com/support/alternative-browser-engines/)
- [UAParser v2 migration and licensing](https://docs.uaparser.dev/intro/whats-new/)
- [UAParser feature checks](https://docs.uaparser.dev/api/main/idata/with-feature-check/)
- [device-detector-js README and API](https://github.com/etienne-martin/device-detector-js)
- [mobile-detect.js README warning](https://github.com/hgoebl/mobile-detect.js/)
- [51Degrees deployment options](https://51degrees.com/documentation/_device_detection__quickstart.html)
- [WURFL.js cloud operation](https://docs.scientiamobile.com/documentation/wurfl-js/wurflDotjs-getting-started-guide)

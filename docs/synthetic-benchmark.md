# Synthetic iPhone SE benchmark

Status: diagnostic implementation; physical SE calibration and Wasm Sudoku backend remain pending.
The page now [detects browser/device information automatically and shows live progress](benchmark-device-detection.md). All manual details and artifacts are optional and never block measurements.

Target: iPhone SE (3rd generation, 2022), A15. No published device timing is fabricated or bundled as a default.

## What this delivers

`synthetic-bench.html` runs the actual engine-4 count/import-grade/generation workloads in a dedicated worker. It exports local device observations and optional device identity evidence. `npm run bench:synthetic` runs the same workloads in Chromium at reproducible CPU slowdown settings, checks both page and worker throttling, and writes a JSON report after each completed trial. Frozen engine files, production worker policy, puzzle identities, saves and packs are unchanged.

The small JS/Wasm integer probe is calibration infrastructure, **not a Sudoku Wasm backend**. Its checksum verifies both implementations execute the defined work. Its speed ratio cannot predict a future Wasm Sudoku speedup.

## Run

```sh
npm ci
npx playwright install --with-deps chromium
npm run bench:synthetic -- --mode=quick
npm run bench:synthetic -- --mode=full --out=calibration/synthetic-results/full.json
```

The synthetic CLI requires Linux so it can throttle the entire owned renderer process, including workers. On macOS/Windows, use the manual GitHub Actions workflow below; the device page itself runs across supported browsers. Optional `--executable=/absolute/path/to/chromium` uses an installed browser; its version is recorded. Custom stress settings: `--rates=1,3,6`. Output defaults to `calibration/synthetic-results/latest.json` (ignored by Git). Keep selected reports separately when accepting a performance decision. Interrupted/failed runs retain partial rows and an incomplete/error marker. The CLI exits unsuccessfully on initialization/verification/correctness errors; expected generation timeouts are reported as data.

Without calibration, defaults are **uncalibrated stress scenarios** at 1×, 2×, 4× and 6× the current host. They are never labeled measured SE performance. `quick` is a smoke check, not a statistical adoption report.

| Mode | Count/grade repetitions per case | Generation seeds per level × symmetry | Fresh worker starts |
| --- | ---: | ---: | ---: |
| quick | 3 | 1 | 2 |
| full | 30 | 50 | 10 |

Full covers Expert/Master × rotational/no symmetry: 200 generation trials **per scenario**. Each generation has an eight-second engine budget and a parent watchdog at budget + 250 ms, including startup. Full multi-scenario runs can take hours under stress. Count runs at both cap 1 and cap 2. Count and grade also have eight-second request limits. One task runs at a time. Warmup rows are recorded separately before each count/grade class. Generation uses a new worker per trial; count/grade reuse a worker until failure. A later backend must use this same task corpus and accounting.

## Frozen workload and measurements

`js/synthetic-bench/corpus.json` is versioned before comparative optimization: eight score-targeted examples chosen as the first qualifying records in `calibration/development-v4.txt` at thresholds 1.2, 1.5, 2.5, 5.0, 5.6, 6.2, 6.5 and 7.2; one existing hard/stuck example; and empty/multiple, duplicate and no-room synthetic examples. The JSON retains exact givens, source, capped counts and current-engine grade results. This reuses development material; it is not an untouched rating holdout. Do not tune rating algorithms against it and claim fresh independent SE agreement.

Generation seeds are `synthetic-se-v1:<symmetry>:<level>:<index>`, fixed across scenarios. Production generator defaults (one Expert hard step, three neighbor searches), application selection filters and engine-4 semantics are retained. No alternate seed is substituted after failure.

Reports contain all raw rows, worker compute time, parent elapsed time, warmups, successful-only and all-attempt p50/p95/max, timeout/error/mismatch/off-target status, generation attempts/graded counts and observed-work throughput (work lost to watchdog termination is explicitly unobserved), source/corpus hashes and byte counts, host CPU/OS/browser, Node, Git head/dirty state, trial order, calibration evidence and verification. Missing/cancelled trials remain distinguishable from completed runs. All-attempt timings are observed times to outcome, not estimates of uncensored solve latency. There is no independent SE rerating in this harness.

Identity hashing primes asset caches before timing. **Cold means fresh worker initialization, not cold network download or a fresh browser process.** JS/Wasm probes each include two untimed warmups. Source byte counts exclude browser/runtime/HTTP overhead. Peak memory, battery and thermal state are not measured. These require separate physical-device evaluation. Ordinary prebuilt game startup and UI regressions remain covered by existing browser tests; this harness does not measure their p95. Optional diagnostic runs now attribute generation phases, grading searches and awaited timer time; these include instrumentation overhead and are separate from uninstrumented performance comparisons. See [the prototype guide](wasm-prototype.md).

## Run synthetic scenarios through GitHub Actions

After merging, open repository **Actions → Synthetic device benchmark → Run workflow**. Choose `quick` or `full` and comma-separated rates. The Linux runner verifies page/worker slowdown and uploads `synthetic-benchmark-results`, including partial JSON on failure. This needs no local Linux installation and no CLI on the phone. It measures a hosted runner under synthetic constraints; it does not remotely run on your SE. The manual job allows 180 minutes; full runs can still be incomplete if that limit is reached. Cancelled runs may lose the final in-flight trial; completed rows are checkpointed to the artifact directory.

## Calibrate with a physical device

After merging and deploying this release, open [the device benchmark on GitHub Pages](https://jschell.github.io/sudoku/synthetic-bench.html) on the phone, press Run with no data entry. To identify the exact SE for a calibration export, expand Optional device details and confirm the SE or supply its A-model number. OS/browser overrides and an Apple `.ips` crash report are optional. Reported browser data is used by default; a hidden actual OS version stays explicitly unavailable. Download JSON. Alternatively serve the built site on a LAN address:

```sh
node tools/build-site.mjs _site
python3 -m http.server 8765 --directory _site
```

Use HTTPS for access from the phone: this diagnostic relies on Web Crypto for hashing/run IDs and a secure context for consistent capabilities. The deployed GitHub Pages URL already provides HTTPS. The page registers no service worker itself; it is part of the normal site precache for installed offline use after that release has installed.

Then run:

```sh
npm run bench:synthetic -- --device=/path/to/sudoku-device-benchmark.json
```

The importer checks corpus hash, probe version/work/checksums, target metadata, identity status and absence of reported automation. It computes **separate JS and Wasm** worker ratios: `device median / current host median`. The current Sudoku implementation is JS, so only its JS factor drives CPU emulation; the independent Wasm factor and observed probe alignment are reported, not silently reused as a Wasm Sudoku prediction. The estimate is still approximate because a tiny probe does not model allocation, binding overhead, JIT or Safari's actual generator performance. Retain the device's actual Sudoku rows to quantify prediction error during review.

Profiles use central JS factor, factor × 1.5 and factor × 2. Those extra multipliers are engineering sensitivity scenarios, not confidence intervals or measured thermal/low-power states. A requested factor below 1 is clamped to 1 and reported: CPU throttling cannot emulate a device faster than the host. Factors above 20 abort rather than inventing an unsupported profile. No profile can approve physical-device adoption.

## Calibrate from published measurements

`--reference=/path/to/reference.json` accepts paired external measurements. Use the **same benchmark version and exact subtest** for each host/target pair, separately for JS and Wasm. Do not divide a host Geekbench score by an SE Speedometer score, combine benchmark generations, or use one browser aggregate to imply both backend factors. Reference scores do not establish actual Sudoku performance.

Required structure (replace every placeholder with recorded evidence):

```json
{
  "format": 1,
  "target": {"id": "iphone-se-2022", "os": "actual target iOS", "browser": "actual target browser/version"},
  "hostBinding": {"cpu": "exact environment.cpu", "chromium": "exact environment.chromium", "platform": "exact environment.platform"},
  "js": {
    "benchmark": "benchmark name", "version": "exact version", "subtest": "exact JS workload", "better": "higher",
    "host": {"score": 100, "source": "https://example.org/replace-with-host-evidence", "measuredAt": "2026-12-16", "device": "host description", "os": "host OS", "browser": "host browser/version"},
    "target": {"score": 50, "source": "https://example.org/replace-with-target-evidence", "measuredAt": "2026-12-16", "device": "iphone-se-2022", "os": "actual target iOS", "browser": "actual target browser/version"}
  },
  "wasm": {
    "benchmark": "benchmark name", "version": "exact version", "subtest": "exact Wasm workload", "better": "lower",
    "host": {"score": 10, "source": "https://example.org/replace-with-host-evidence", "measuredAt": "2026-12-16", "device": "host description", "os": "host OS", "browser": "host browser/version"},
    "target": {"score": 20, "source": "https://example.org/replace-with-target-evidence", "measuredAt": "2026-12-16", "device": "iphone-se-2022", "os": "actual target iOS", "browser": "actual target browser/version"}
  }
}
```

The numbers above are **schema examples, not device measurements**. `higher` scores derive host/target; `lower` times derive target/host. Host binding must match the executing CPU, platform and Chromium version; source references and dates are retained verbatim. Schema validation cannot authenticate a publication, the operator's benchmark procedure, or its actual machine. Review this evidence before relying on estimates. Calibration is pending until compatible evidence exists; no ready-made SE multiplier is bundled.

## Verify slowdown and failures

The runner duty-cycles only the renderer processes descended from its own launched Chromium PID using Linux SIGSTOP/SIGCONT. All threads in those renderers, including workers, pause together; the Node controller and browser control process stay live. A 20 ms nominal period varies active time by the requested factor. It obtains renderer PIDs from its own launched browser’s CDP SystemInfo process list every cycle (process ancestry alone can miss Chromium renderers), checks Linux process start identities against PID reuse, and resumes all tracked renderers before cleanup/interruption. Renderer identities, requested rates, cycles and errors are retained. Scheduling overhead means the requested factor is approximate; measured probes remain authoritative. Current Chromium’s page-only CDP override leaves workers unthrottled, and its worker override rejects the operation, so neither is accepted as worker simulation. Before any scenario, the runner measures the exact same fixed-work probe in both the page and a dedicated worker at 1× and 4×. Each JS and Wasm ratio must be within `[max(1.4, rate × 0.5), rate × 2]`. This broad sanity interval detects unsupported/page-only throttling; it does not certify precise device emulation. Each scenario at ≥2× repeats that verification against baseline. Lower rates are covered by the mandatory preflight, with no exact-rate claim. Verification failure aborts estimates and preserves the diagnostic report.

Node tests exercise report accounting, calibration provenance rejection, count/grade equivalence, and the probe checksum. Browser tests cover actual worker execution, cancellation/watchdog termination, source hashing and quick end-to-end trials. The CI synthetic smoke job records 1×/4× results and uploads partial/full JSON as an informational artifact. Timing/ratio noise on shared runners never sets the adoption gate.

## Device identity and evidence

The report separates browser `environment`, declared `target`, optional `deviceArtifact`, and `deviceIdentity`. Status is `unknown`, `observed`, `declared`, `evidence-supported`, `inconsistent`, or `synthetic`; `exactModelVerified` remains false. The CLI always marks synthetic identity even if its viewport resembles an SE.

Automatically observed: raw UA, basic UA Client Hints when available, platform, touch points, hardware concurrency, optional memory hint, screen/viewport/DPR, standalone mode, secure context and `webdriver`. Values may be unavailable, coarsened or overridden. A true automation flag conflicts with a physical-device declaration; a false flag does not prove physical hardware. An incompatible A-model number or non-iPhone UA is flagged. Screen differences produce a note because zoom/privacy can affect them. Speed is never used to infer model: that would make calibration circular.

Safari 26+ freezes its UA OS token at a pre-26 value. Never reject actual declared iOS 26/27 because UA says 18.x. Feature-detect Client Hints rather than assuming Safari never exposes them. Neither hints nor the identical SE 2020/2022 display dimensions uniquely identify generation.

Settings → General → About → tap Model Number to reveal the A-model number. Apple maps SE 2022 to A2595/A2782/A2783/A2784/A2785. This remains a declaration unless independently observed. An optional `.ips` crash file (bug_type 309, two JSON objects) is processed only locally. The export allowlists `modelCode`, OS train/build/release, capture time, byte count and SHA-256. It discards private contents, `crashReporterKey`, incident/app/thread data and filenames. Artifacts over 30 days old produce a note. `isSimulated` describes simulated/nonfatal crashes, not whether the phone is an iOS Simulator; it is never used for hardware identification. An artifact can be old, edited or from a different phone and is not tied to the current run. The parser retains `modelCode` without asserting an unverified exact-model mapping.

For stronger procedural evidence, compare the displayed fresh `runId` against the same page selected under a connected **physical** device in Safari Apps and Devices or Xcode Device Hub. Record that observation with the acceptance results. This distinguishes a contemporaneous inspected run better than a historical artifact. The static app provides no cryptographic device attestation and collects no serial, UDID, GPU/canvas fingerprint or persistent device identifier. Raw crash files never enter report exports or uploads.

## Decision boundaries and next work

1. This harness freezes the corpus, seed policy, failure accounting and source identities. It supports S0 development and selecting kernels for S2.
2. Synthetic estimates may prioritize optimization and expose deadline/fallback problems. They do not prove Safari speedup, device identity, memory safety under iOS pressure, offline upgrades, battery behavior or physical acceptance.
3. Before S2: define the injected count/solve interface, return/validation contract, bounded initialization and one shared fallback deadline. Enforce pinned source-to-binary builds. Keep all published reproduction routes unchanged.
4. Before app integration: remove the heavy main-thread import fallback; define content-addressed glue/binary release consistency, ABI checks and old-tab/worker-recreation behavior.
5. Before adoption: freeze the decisive level/symmetry/device workload, download/memory budgets, allowed cell regressions and timeout handling; then collect physical SE evidence. The full plan's proposed 30% + 250 ms latency / 10 percentage-point yield gate remains a physical-device gate. No synthetic run passes it automatically.

## Primary references

- [Apple SE 2022 specifications](https://support.apple.com/en-us/111866)
- [Apple SE 2020 specifications](https://support.apple.com/en-us/111882)
- [Apple model identification](https://support.apple.com/en-us/108044) and [finding the model number](https://support.apple.com/en-us/106343)
- [Chrome CPU throttling calibration](https://developer.chrome.com/docs/devtools/settings/throttling/) and [simulation limitations](https://developer.chrome.com/docs/devtools/device-mode)
- [CDP CPU throttling](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate)
- [BrowserBench JetStream](https://browserbench.org/JetStream/)
- [Safari 26 UA changes](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- [WebKit Client Hints implementation](https://results.webkit.org/commit?id=298242%40main&repository_id=webkit)
- [Apple crash JSON documentation](https://developer.apple.com/documentation/xcode/interpreting-the-json-format-of-a-crash-report)
- [Safari Apps and Devices](https://developer.apple.com/documentation/safari-developer-tools/inspect-apps-and-devices)
- [Xcode Device Hub](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub)

## Experimental paired generation

See [the Wasm prototype guide](wasm-prototype.md). On the device page, select **Compare JavaScript with experimental Wasm uniqueness** to add balanced sequential generation pairs. This compares JS against a hybrid with Wasm clue-removal uniqueness and JS filling/grading; it is not a Wasm Sudoku grader. Paired quick records 162 checks; paired full records 1,926, including separate backend initializations. Standard JS-only totals remain unchanged. Errors and unsuccessful attempts remain visible and exported.

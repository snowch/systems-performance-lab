# Systems Performance Lab

An original hardware-optional course in Linux systems performance. Follow a request, identify where time goes, change one thing, and defend the conclusion with evidence.

- [Open the course](https://snowch.github.io/systems-performance-lab/)
- [Start here](https://snowch.github.io/systems-performance-lab/#/start)
- [Chapter 1: Where did one request spend its time?](https://snowch.github.io/systems-performance-lab/#/chapter/1)
- [Contents and 90-investigation roadmap](https://snowch.github.io/systems-performance-lab/#/contents)
- [Chapter and target status matrix](https://snowch.github.io/systems-performance-lab/#/status)
- [All labs and courses](https://snowch.github.io/labs/)

## First release

Basic C and shell literacy; no hardware required. The first chapter is usable end-to-end. The other 89 entries are explicitly planned and have stable links, learning objectives and acceptance checks; they are not released investigations. Issue #1 requires a learner pilot of the opening route before bulk chapter production. See [pilot protocol](docs/PILOT.md) and [review and evidence](docs/review/README.md).

### Reader paths

- **Browser:** change `service_ms`, run the bounded deterministic FIFO program compiled to WASM, step backward/forward through its events and check a transfer task. Logical time is not native elapsed time.
- **Recorded native evidence:** inspect one of two genuine, five-repetition Linux x86-64 captures at the supplied inputs. Raw ns, source digests, capabilities, commands and run IDs are visible. The captures are not Raspberry Pi 5 runs, and their separate configurations are not an interleaved A/B timing claim.
- **Measure locally:** save [native_queue.c](site/workload/native_queue.c) and [capture.py](site/workload/capture.py) together, run the commands below, import the JSON. No account or upload. Local edits, answers and validated selected capture remain in browser storage and can be reset. The RISC-V Assembly Lab-inspired visual design includes System, Light and Dark themes; your theme choice is saved independently of lesson progress.
- **Offline:** click **Download for offline use** over HTTPS or localhost and wait for success. The content-versioned service worker caches the complete required set; reload the same course URL in the same browser profile. A new release requires a new explicit download.

## Local development

Node 24 and npm; Python 3.12 and a C compiler for native checks; Python Playwright for browser checks.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run serve
```

Open http://localhost:3000/. The build generates `site/manifest.json` from `scripts/manifest-data.mjs`, compiles the full WAT program with WABT 1.0.39, and generates the offline asset inventory and cache version. Commit generated files with source changes. GitHub Actions verifies the rebuild, tests and project-subpath routing before publishing `site/` to Pages on main.

```sh
python3 -m pip install -r tests/requirements-browser.txt
python3 -m playwright install chromium
python3 tests/browser_test.py
# Or CHROMIUM_BINARY=/path/to/chromium python3 tests/browser_test.py
```

Screenshots are written to `test-results/`.

## Native workload

Linux POSIX threads, monotonic clock and Python 3.9+ required. No privilege escalation; no network or storage load beyond temporary files. The harness checks compiler output/checksum equivalence at both service inputs, discards a warm-up process, and collects 1–20 fresh processes at a bounded 1–100 ms service target. The worker transforms the record and deliberately sleeps to model in-worker wait; elapsed service is not CPU time. Clock and permissions are probed; unavailable event counting, sampling and trace access are explicit, not zero counts. Output file remains; the temporary binary and any perf probe data are removed automatically.

```sh
python3 site/workload/capture.py --service-ms 2 --repetitions 5 --output /tmp/queue.json
python3 site/workload/capture.py --service-ms 1 --repetitions 5 --output /tmp/queue-1ms.json
```

Import either JSON from Chapter 1. Do not commit identifying local captures unless their provenance and metadata have been reviewed. See the [capture schema](site/captured-run-format.json) and the [import validation](site/assets/capture.mjs) (which also checks cross-field timing invariants and counts that JSON Schema cannot express).

## Repository structure

- `scripts/manifest-data.mjs`: owner-specified chapter inventory; `site/manifest.json`: generated lesson, target, status and acceptance metadata
- `site/workload/`: runnable WAT, WASM, standalone native C and bounded Python collector
- `site/captures/`: immutable original native run fixtures
- `site/assets/queue.mjs`: row decoding and timeline operations; `runner.mjs` and `worker.mjs`: time-bounded WASM execution off the UI thread
- `site/assets/capture.mjs`: versioned capture validation and derivation
- `site/assets/lesson1.mjs`: original lesson content; `app.mjs`: routing, rendering, grading and controls
- `tests/`: model/invariant, importer, recovery, persistence, native and browser checks
- [Authorship, sources and dependency notices](site/NOTICE.md)

Raspberry Pi 5 is the reference target, not yet verified. Milk-V Duo and Pico 2 are untested and the firmware path is pending. Passing browser checks establishes functional behavior, not hardware performance. Human pilot results and physical-board captures must be separately recorded.

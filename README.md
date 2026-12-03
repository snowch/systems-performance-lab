# Systems Performance Lab

An original, hardware-optional course in Linux systems performance. Follow a
request, identify where time goes, change one thing, and defend the conclusion
with evidence. Basic C and shell literacy; no hardware purchase required.

- [Open the course](https://snowch.github.io/systems-performance-lab/)
- [Start here](https://snowch.github.io/systems-performance-lab/#/start)
- [Chapter 1: Where did one request spend its time?](https://snowch.github.io/systems-performance-lab/#/chapter/1)
- [All 90 investigations](https://snowch.github.io/systems-performance-lab/#/contents)
- [Capstone incident](https://snowch.github.io/systems-performance-lab/#/chapter/90)
- [Chapter and target status matrix](https://snowch.github.io/systems-performance-lab/#/status)
- [All labs and courses](https://snowch.github.io/labs/)

## Course release

All **90 chapters across 11 parts** have an interactive hardware-free route,
original explanation, editable bounded workload/model, inspectable evidence,
prediction, independent assessment with specific feedback, native-path
instructions and explicit limits. Chapter 1 executes the original WebAssembly
FIFO; Chapter 8 cross-checks an actual WASM checksum against reference and
native arithmetic. Other browser models are deterministic teaching experiments,
not measurements. Every part ends in an incident; the capstone requires a
discriminating observation before revealing the staged collector evidence,
a controlled intervention, raw evidence export and written reasoning.

The 22 archived JSON files are genuine owned Linux x86-64 observations:
two opening FIFO captures, 19 native probe recordings (17 probe kinds plus
two matched pipeline configurations), and an actual specialist host-survey
recording with unavailable tool states. The staged native collector adds
workers, bounded admission, scheduled arrivals and a disposable buffered
file sink, with 24 raw request events per repetition. Its before/after output
target and worker-count configurations can be compared in the browser.
The native recordings are **not** Pi 5 timings, and related probes are not
substitutes for mechanism-specific hardware measurements.

Actual learner pilot, independent human review, reference Pi 5 physical
verification, selected secondary-target verification and some specialized
mechanism captures remain pending. See [pilot protocol](docs/PILOT.md),
[review evidence](docs/review/README.md), [physical validation protocol](docs/HARDWARE.md) and the in-course chapter-by-chapter
status matrix. Browser release refers to the usable hardware-free investigations,
not completed physical validation.

### Reader paths

- **Browser:** predict, run, edit one bounded input and step through evidence.
  Model time is logical; browser execution never establishes hardware timing.
  Every analytical result can be downloaded as explicitly labelled model evidence.
- **Browser analysis:** where an archive is relevant, inspect actual native
  raw samples, units, source digests, capability states, commands and run IDs.
  The archive input is immutable. Related evidence has a scope note per lesson;
  specialized captures are explicitly pending where tools/hardware are unavailable.
- **Measure locally:** download the shared source files, run the matching
  bounded probe or specialist extension and import its captured JSON in the
  same lesson. No account or upload. Imports are schema-checked, not
  provenance-authenticated. Edits, reasoning, checks and selected captures
  remain local and can be reset without removing progress from other chapters.
- **Offline:** explicitly download the release assets over HTTPS or localhost
  and wait for success. Reload the same URL in the same browser profile.
  Self-hosted IBM Plex fonts and System/Light/Dark themes follow the RISC-V
  Assembly Lab visual design. New releases require a new explicit download; the prior complete offline release stays available if an update is interrupted or fails.

## Local development

Node 24 and npm; Python 3.12 and a C compiler for native checks; Python
Playwright for browser checks.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run serve
```

Open http://localhost:3000/. The build derives `site/manifest.json` from the
chapter inventory and executable lesson definitions, compiles both complete
WAT programs with WABT 1.0.39 and generates the content-versioned offline
inventory. Commit generated artifacts with source changes. GitHub Actions
verifies rebuild, model invariants, native runs and all routes under the
repository subpath, then publishes `site/` on main.

```sh
python3 -m pip install -r tests/requirements-browser.txt
python3 -m playwright install chromium
python3 tests/browser_test.py
python3 tests/course_browser_test.py
# Or CHROMIUM_BINARY=/path/to/chromium python3 tests/course_browser_test.py
```

Screenshots are written to `test-results/`. The all-chapter browser suite
uses each starter and a changed input, checks all assessment feedback,
navigation, archive loads, capstone gating, local state, and offline reload
at 1440 × 1000 and 390 × 844. It does not stand in for learner reasoning.

## Native workloads and evidence

Linux POSIX threads, monotonic clock, Python 3.9+ and C compiler required.
The collectors use only reader-owned local processes, bounded inputs,
temporary regular files and local loopback. There is no root escalation,
host memory exhaustion, external network contact or raw disk access. Each
probe checks useful output before writing JSON. Available software/hardware
event counting and sampling, trace read permission, clock, memory and disk
capabilities are recorded; unavailable counts are not zero. The optional
specialized runners require installed tools and permissions, and may return
an explicit unavailable result.

```sh
python3 site/workload/capture.py --service-ms 2 --repetitions 5 --output /tmp/queue.json
python3 site/workload/native_probes.py --probe checksum --input 32 --output /tmp/checksum.json
python3 site/workload/native_probes.py --probe pipeline --input 2 --output /tmp/before.json
python3 site/workload/native_probes.py --probe pipeline --input 1 --output /tmp/after.json
python3 site/workload/native_extensions.py --exercise host-survey --output /tmp/survey.json
```

The first queue and pipeline intentionally include elapsed sleeps; elapsed
service is not CPU use. Pipeline file acknowledgement is buffered, not
durable. All stored runs are independent and fixed order, not a causal,
interleaved A/B speed claim. Repeat fairly and preserve per-run evidence.

- [Queue format](site/captured-run-format.json) and [validator](site/assets/capture.mjs)
- [Native probe format](site/probe-format.json) and [validator](site/assets/probe-capture.mjs)
- [Specialist extension format](site/extension-format.json) and [validator](site/assets/extension-view.mjs)
- [Optional Pico 2 firmware path](site/workload/pico2/README.md) — source and pinned SDK instructions, untested physical board

Do not commit identifying local captures without reviewing provenance and
metadata. Specialized paths such as two-host networking, NUMA,
virtualization, paid cloud, ftrace and bpftrace depend on capabilities and
permissions; models remain available. No paid or external resource is
provisioned automatically.

## Repository structure

- `scripts/manifest-data.mjs` and `site/assets/investigations/part*.mjs`: course outline and original executable investigations
- `site/assets/investigations/common.mjs`, `model-worker.mjs`, `model-page.mjs`: bounded model execution and independent feedback
- `site/workload/`: complete WAT/WASM, native C/Python probes, opt-in specialist tools, optional separate embedded firmware
- `site/captures/`: immutable real native run fixtures, versioned raw events and probe metadata
- `site/manifest.json`: release and chapter/target status, generated from actual lesson implementations
- `tests/`: independent model reference checks, all-input invariants, import validation, cancellation/recovery, native and browser evidence
- [Authorship, technical sources and licences](site/NOTICE.md)

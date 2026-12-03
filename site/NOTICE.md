# Authorship, provenance and references

The course text, assessments, model, native workload, diagrams, interface, and captures in this repository were created for Systems Performance Lab. The only copied course outline is the owner-supplied chapter list and objectives in [issue #1](https://github.com/snowch/systems-performance-lab/issues/1). No book excerpt, third-party course sequence, screenshot, figure, example, or dataset is reproduced. The interface follows the requested predict → run → inspect → change convention; it is not copied from another site.

| Material | Origin and revision | Rights and notices |
| --- | --- | --- |
| `scripts/manifest-data.mjs` | Owner's issue #1, updated 2026-12-03 | Owner-supplied titles and requirements; original implementation |
| `site/assets/lesson1.mjs`, `app.mjs`, CSS, SVG and charts | Original design and prose for this repository | No external assets; system fonts only |
| Illustrative A/B case | Owner's issue #1 | Model data (not recorded measurements); explanation and checks written for this lesson |
| `site/workload/queue.wat`, `queue.wasm` | Original deterministic FIFO workload; WAT compiled by pinned WABT | Generated WASM contains only the lab's instruction stream, no bundled WABT runtime |
| `site/workload/native_queue.c`, `capture.py` | Original native POSIX queue and capture harness | Source and collector SHA-256 revisions in both archived captures |
| `site/captures/queue-linux*.json` | Owned workload runs on the Linux x86-64 task host, 2026-12-03; five raw repetitions per configuration | Actual measurements generated locally; no hostname, IP or user path in archived files; source, command and conditions in capture |
| WABT | [WebAssembly Binary Toolkit](https://github.com/WebAssembly/wabt), npm `wabt@1.0.39`; integrity in package-lock.json | Apache-2.0; build-time dev dependency only; [licence](licenses/WABT-LICENSE.txt) |
| [RISC-V Assembly Lab](https://github.com/snowch/riscv-assembly-lab), `README.md`, `LICENSE` | Revision `6d1d256d5cd1f2baf018ffcb1081c231a392409c` | Editorial convention reference only; interface MIT, course content separately licensed; no code, prose or assets copied |
| [C Linux Systems Lab](https://github.com/snowch/c-linux-systems-lab), `README.md`, `LICENSE` | Revision `2aff48c85e8cc9e3c2d71abf8e6231913e5ca8c5` | All rights reserved; linked as a refresher. No experiments adapted in this release |
| C Foundry, Benchmarking Lab, xv6 Lab | Course links verified via owner's [All labs](https://snowch.github.io/labs/) | Links only; no material copied |
| CI dependencies | Workflow references, Node/Python version and pinned Playwright requirement in repository | Used for verification/build, not shipped to learners |

The generated `asset-manifest.json` lists SHA-256 digests of the distributed offline assets. Both native captures record their exact C source and Python collector digests. The reference Raspberry Pi 5, Milk-V Duo and Pico 2 have not been physically exercised; browser results and this Linux capture must not be substituted for those boards.

## Technical references

- [WebAssembly core specification](https://www.w3.org/TR/wasm-core-2/) — module validation, linear memory and numeric operations.
- [POSIX clock_gettime and clock_getres](https://pubs.opengroup.org/onlinepubs/9799919799/functions/clock_gettime.html) — monotonic clock and reported resolution.
- [POSIX pthread_cond_wait](https://pubs.opengroup.org/onlinepubs/9799919799/functions/pthread_cond_wait.html) — mutex/condition-variable coordination.
- [Linux clock_nanosleep(2)](https://man7.org/linux/man-pages/man2/clock_nanosleep.2.html) — absolute sleep deadlines and scheduling delay.
- [Linux kernel perf security](https://docs.kernel.org/admin-guide/perf-security.html) — access controls and limitations on performance events.

These references establish API facts, not permission to reproduce teaching material. Review each newly added lesson's source, data, and imagery before release.

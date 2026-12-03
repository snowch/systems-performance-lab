# Chapter 1 functional and interface review

**Scope:** implementer checks in Chromium, not an independent learner or human-reviewer study. All timings are either deterministic model values or recorded Linux x86-64 host samples. No Pi 5, Pico 2 or Milk-V hardware was available.

## Reproducible browser evidence

The browser suite serves the actual static site at `/systems-performance-lab/` on localhost, matching the production project subpath. It runs at 1440×1000 and 390×844 with reduced motion, verifies System/Light/Dark theme behavior and persistence, self-hosted fonts online and offline, tests direct hash routes, predicts, edits and actually executes WASM, steps source/row/diagram, verifies feedback, imports captures, checks keyboard skip, saves and resets edits/progress, downloads required assets, disconnects and reloads. It also deliberately supplies malformed WASM bytes, observes a compile error beside the editor, then restores the program and runs successfully.

| View | Landing | Experiment (edited to 1 logical ms) | Native evidence (test import) |
| --- | --- | --- | --- |
| Desktop 1440 px | [Light](home-1440.png) · [Dark](home-dark-1440.png) | [Light](experiment-1440.png) · [Dark](experiment-dark-1440.png) | [Light](native-1440.png) |
| Phone 390 px | [Light](home-390.png) · [Dark](home-dark-390.png) | [Light](experiment-390.png) · [Dark](experiment-dark-390.png) | [Light](native-390.png) |

Both configurations passed the end-to-end test. The browser test generates these screenshots again. These are not measured phone performance results.

## Design reference

The layout follows the RISC-V Assembly Lab shared design guide at revision `6d1d256d5cd1f2baf018ffcb1081c231a392409c`: IBM Plex type, restrained mint/teal light and dark palettes, a light instructional landing hero with a prominent contents row, compact breadcrumbs and a bordered desktop workbench with a numbered dark source panel. On phone, the workbench preserves reading order: editor and Run, then output. Queue, timeline, and assessment material remain original to this course. Source and font licences are recorded in [NOTICE](../../site/NOTICE.md).

## Findings and resolutions

| Finding (implementer review) | Resolution |
| --- | --- |
| Reloading a fragment route while disconnected produced a Chromium network error. | Normalize the URL, cache the entry page for navigation requests, and serve explicitly downloaded versioned assets. Retested offline reload and WASM execution on both viewports. |
| Annotated code spans inherited extra whitespace, moving the result far from Run. | Separate wrapped code-line styles from full-source preformatted text; Run sits at the foot of the numbered editor; the result is adjacent on desktop, immediately below on mobile. |
| Landing illustration did not proportionally display the 0/1/2 ms waits. | Use the same 0–6 logical ms scale for all three rows and provide a textual equivalent. |
| Small-screen code/metadata and wide tables could obscure evidence. | Wrap code/metadata, provide keyboard-focusable horizontal table regions and visible small-screen hints. Assert no page-level horizontal overflow. |
| Visual sidebar order differed from DOM reading order on mobile. | Use a compact section navigation strip before the lesson body; section route links are also in Start here. |
| Prior checks/selected capture were lost on navigation. | Persist locally and revalidate restored captures, scope native checks to the run/repetition, permit explicit reset. |
| The opening visual design differed from the requested RISC-V Assembly Lab reference. | Adapt the shared interface design and licensed fonts, with original performance illustrations, persistent System/Light/Dark themes, and the responsive workbench. Rechecked on both viewports including offline fonts. |
| Imported JSON could be mistaken for an authenticated archive. | Archive loading and imported captures have distinct UI labels; schema validation is not provenance verification. |

## Native evidence

The two JSON archives contain original five-repetition native runs from 2026-12-03. Inspect the full native [2 ms capture](../../site/captures/queue-linux.json) and [1 ms capture](../../site/captures/queue-linux-1ms.json). The CPU is an x86-64 Intel Xeon cloud host, Linux 6.18.64, GCC 14.2.0; `perf`/trace access was unavailable. Compiler flags, clock resolution, raw timestamps, acknowledgement, checksums, command, run IDs and capability results are in the files. Source and collector hashes are checked by the unit tests.

## Pending

- Real learner pilot on phone and desktop; independent reviewer findings and their resolutions.
- Published Pages verification after merge (local project-subpath checks have passed).
- Remaining chapter implementation (chapters 2–90) after pilot and pattern review.
- Reference Pi 5 capture, physical verification on secondary targets and optional embedded firmware.

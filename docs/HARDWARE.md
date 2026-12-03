# Physical verification — pending actual targets

The reference is Raspberry Pi 5 running Linux; x86-64 archive timings are
not Pi timing evidence. The browser investigations are functional without
a board. Do not convert a model result, browser execution duration, or
unavailable event into a hardware measurement.

## Reference Pi 5 and secondary Linux targets

On a reader-owned board, record the board model, CPU, OS/kernel, compiler,
clock, free memory/disk, permissions, and tool versions. Use the exact
course revision. Start with the shortest probes, check the output and
capability results, and only run supported extensions. Do not change
system-wide trace permissions or provoke memory/storage exhaustion.

```sh
python3 site/workload/capture.py --service-ms 2 --repetitions 5 --output /tmp/board-queue.json
python3 site/workload/native_probes.py --probe checksum --input 32 --output /tmp/board-checksum.json
python3 site/workload/native_probes.py --probe clock --output /tmp/board-clock.json
python3 site/workload/native_probes.py --probe cpu --output /tmp/board-cpu.json
python3 site/workload/native_probes.py --probe pipeline --input 2 --output /tmp/board-before.json
python3 site/workload/native_probes.py --probe pipeline --input 1 --output /tmp/board-after.json
python3 site/workload/native_probes.py --probe survey --output /tmp/board-survey.json
```

The suite separately supports `memory`, `syscall`, `threads`, `lock`,
`sharing`, `scale`, `copy`, `storage`, `metadata`, `durability`,
`network` (loopback only) and `pipeline-workers`. Each probe is bounded;
`--help` gives available commands and lesson pages state input ranges.
The specialist runner attempts actual fio, ftrace/trace-cmd, bpftrace,
NUMA, host survey or a specifically authorized disposable PostgreSQL
database only when requested. A board may execute basic probes without
access to either hardware event counting or sampling. Record these
independently, plus trace permission and any absent kernel feature.

For a valid physical comparison, interleave configurations, preserve raw
independent repetitions, check output equivalence, record frequency and
temperature where exposed, document starting state and normalize by
successful work. Timing variability is not a test failure. Verify exact
target features before attributing an effect to a cache, PMU, NUMA,
storage or scheduler mechanism. Import the capture into the corresponding
lesson and record the evidence in an appropriately reviewed archive.

| Target | State at this PR | Evidence |
| --- | --- | --- |
| x86-64 Linux task host | Functional native probes executed | 22 owned archive JSON files; tool and scope limitations recorded |
| Raspberry Pi 5 | Untested | Await reference board run |
| Linux PC / compact Linux cards | Supported only by capability | Await selected physical targets |
| Milk-V Duo 256M | Untested | Probe compiler, available memory, timer and both event counting/sampling; do not assume support |
| Pico 2 RP2350 | Source supplied, untested | [Separate firmware build and microsecond evidence](../site/workload/pico2/README.md), not Linux |

## Acceptance record for a physical run

- Board / architecture / OS / kernel or SDK revision:
- Course source revision / run ID / exact command and parameters:
- Clock, units, nominal and observed resolution:
- Counting, sampling, trace, memory, disk and workload capability states:
- Output identity and successful work count:
- Starting state, ordering, repetitions and raw capture:
- Measured effect, spread, limitations and next discriminating test:
- Reviewed identifying data removed before publication:

No physical record may be marked verified until the actual raw evidence
and source revision are recorded. Human learner pilot and independent
review remain separate gates.

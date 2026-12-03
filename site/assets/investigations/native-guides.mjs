// Native extensions are instructions, not claims that a measurement exists.
// Keep all file/network work bounded and on reader-owned targets.
const guides = {
  2: [
    "Use the native FIFO collector and subtract each raw arrival, start, finish and ack on the same clock. Compare repeat variation, not logical numbers.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  3: [
    "Count all outcomes at the same interval boundary. The supplied queue emits exactly three successful checksums; add an explicit error field for a future failure variant. Do not infer error counts from latency.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  4: [
    "Collect independent native request runs. Each archive contains only three requests per run; nearest-rank p99 of three is the maximum, not a reliable high-tail estimate. Report count and the estimation limitation.",
    "python3 capture.py --service-ms 2 --repetitions 20 --output queue.json",
  ],
  5: [
    "Sweep a controlled arrival rate and record per-stage arrivals, completions and queue occupancy. The first tiny FIFO runner is not a sustained two-stage capacity test.",
    "python3 capture.py --service-ms 1 --repetitions 5 --output queue.json",
  ],
  6: [
    "Inspect per-thread CPU and elapsed time with the bounded thread probe, then correlate request/error and device observations at matched load. Host utilization alone cannot identify the collector.",
    "python3 native_probes.py --probe threads --output threads.json",
  ],
  7: [
    "Set target before workload execution. Use raw timestamps to compute sample percentile and reconcile errors; only three records per run are captured here, so a production service-target test remains unverified.",
    "python3 capture.py --service-ms 2 --repetitions 20 --output queue.json",
  ],
  8: [
    "Use the exact chosen record count in C and WASM. Verify both sum i mod 17 and report clocks separately; no cross-target timing claim.",
    "python3 native_probes.py --probe checksum --input 32 --output checksum.json",
  ],
  9: [
    "Estimate timer nominal resolution and minimum observed positive step. Compare empty bracket with a larger batch; minimum observed step includes observation overhead.",
    "python3 native_probes.py --probe clock --input 64 --output clock64.json\npython3 native_probes.py --probe clock --input 256 --output clock256.json",
  ],
  10: [
    "Compile the owned complete workload with different optimization levels, run checksum identity and inspect generated instructions. The native collector pins its own exact flags independently.",
    "cc -O0 -pthread native_probes.c -o probe-O0\ncc -O2 -pthread native_probes.c -o probe-O2\n./probe-O0 checksum 64; ./probe-O2 checksum 64\nobjdump -d probe-O2",
  ],
  11: [
    "Repeat fresh and warmed phases without privileged cache dropping. Measure the allocation, first write and repeat access separately; the memory probe provides real phase boundaries.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  12: [
    "Run alternating A/B and B/A order with independent processes. Save each raw file, timestamps and environment; do not compare only the fastest. Changing probe kind changes work; use a matched source variant.",
    "python3 native_probes.py --probe cpu --input 64 --repetitions 5 --output run-a.json",
  ],
  13: [
    "For an independent paired A/B study, compute differences in per-run metrics, mean, sample SD and a method-appropriate interval. Do not use request samples as run replicates. The bracket archive demonstrates repetition spread only.",
    "python3 native_probes.py --probe clock --input 64 --repetitions 10 --output clock.json",
  ],
  14: [
    "Native queue producer advances absolute scheduled deadlines; subtract its actual arrival offsets from scheduled [0,1,2] ms. Check actual starts rather than assuming the generator reached its offered schedule.",
    "python3 capture.py --service-ms 5 --repetitions 5 --output delayed.json",
  ],
  15: [
    "For a longer stable run, integrate the outstanding count over the matching boundary and compare L with completed rate × residence. The tiny transient queue requires boundary accounting.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  16: [
    "Compare thread CLOCK_THREAD_CPUTIME_ID with monotonic wall intervals, and verify equal checked work.",
    "python3 native_probes.py --probe threads --input 64 --output threads.json",
  ],
  17: [
    "Compile the owned CPU probe; if perf is authorized, count cycles and instructions and normalize by printed records/elements. The collector attempts these events and preserves unavailable states.",
    "python3 native_probes.py --probe cpu --input 64 --output cpu.json",
  ],
  18: [
    "An actual sample recording needs perf-event sampling permission and adequate duration. The collector attempts perf record/report on its own process; missing samples are unavailable, not a model profile.",
    "python3 native_probes.py --probe cpu --input 256 --output cpu.json",
  ],
  19: [
    "Inspect the actual binary and matching compiler flags. The CPU probe archives objdump output. Where permitted, use perf record and annotate only the owned lab binary.",
    "python3 native_probes.py --probe cpu --input 64 --output cpu.json\ncc -O2 -g -fno-inline -pthread native_probes.c -o probe\nobjdump -d --disassemble=cpu_probe probe",
  ],
  20: [
    "Use equal sums, same elements and source flags. Inspect disassembly; compiler may vectorize either variant. Repeated timings are not a direct dependency event count.",
    "python3 native_probes.py --probe cpu --input 64 --output cpu.json",
  ],
  21: [
    "Use the serial and multiple-accumulator workload as a qualitative prediction test; if output or instructions differ, interpret actual code first.",
    "python3 native_probes.py --probe cpu --input 64 --output cpu.json",
  ],
  22: [
    "Inspect actual branch instruction and match branch outcomes/work before interpreting branch-miss events. The CPU archive does not include a verified branch-pattern comparison.",
    "cc -O2 -g -pthread native_probes.c -o probe\nobjdump -d probe",
  ],
  23: [
    "Compare scalar compilation with vectorization enabled/disabled at equal output. Verify actual generated SIMD by disassembly; flags are compiler-specific.",
    "cc -O2 -fno-tree-vectorize -pthread native_probes.c -o scalar\ncc -O3 -pthread native_probes.c -o optimized\n./scalar cpu 64; ./optimized cpu 64\nobjdump -d optimized",
  ],
  24: [
    "Record available numeric CPU-frequency and thermal sensors with repeats. Missing sensors are null; a short bounded probe is not sustained thermal verification.",
    "python3 native_probes.py --probe cpu --input 256 --output cpu.json",
  ],
  25: [
    "Native memory probe performs equal useful byte reads at two strides. Verify actual line size and footprint; source checksums differ because addresses differ, not because useful byte count changes.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  26: [
    "Sweep page counts with safe small allocations, repeat passes and record page size. Distinguish cache transitions from first-touch faults; a cache-size conclusion needs matching access pattern and counters.",
    "python3 native_probes.py --probe memory --input 16 --output small.json\npython3 native_probes.py --probe memory --input 256 --output larger.json",
  ],
  27: [
    "Inspect real cache topology by read-only sysfs if available. The associativity model remains separate; do not infer measured misses from model lines.",
    "cat /sys/devices/system/cpu/cpu0/cache/index0/{size,ways_of_associativity,coherency_line_size}",
  ],
  28: [
    "Construct equal-count dependent and independent traversals in an owned small allocation. Native memory probe illustrates actual strides and first/repeat access, not pointer-chain latency.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  29: [
    "Use an equal-size deterministic permutation and sequential traversal, with identical access counts and observable outputs. Actual prefetch events are target-specific and optional.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  30: [
    "Record actual page size and map the same useful data bytes over different pages; verify translation events before claiming TLB attribution. No hardware-counter fixture is fabricated.",
    "getconf PAGESIZE\npython3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  31: [
    "Use the native mapping, first write and repeat-read intervals/faults; no cache dropping or memory exhaustion.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  32: [
    "Check available memory, pressure and swap first. Use the small bounded probe only; stress of a shared host is not required. Read PSI and reclaim counters without changing host settings.",
    "cat /proc/pressure/memory\ncat /proc/swaps\npython3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  33: [
    "Only on a verified multi-node host, inspect NUMA topology and page placement. Use a bounded workload, verified allocation affinity, and matched local/remote placement; no single-node claim.",
    "numactl --hardware\ngetconf PAGESIZE",
  ],
  34: [
    "Compare actual explicit Linux clock_gettime syscall with library call of the same API; both must return monotonically ordered results. Library implementation may or may not use vDSO.",
    "python3 native_probes.py --probe syscall --input 256 --output syscall.json",
  ],
  35: [
    "On an authorized owned Linux test host, inspect tracepoint formats and availability; actual wake-to-run requires matched task IDs, clock and loss checks. Do not change global trace settings to bypass permissions.",
    "cat /sys/kernel/tracing/events/sched/sched_wakeup/format\ncat /sys/kernel/tracing/events/sched/sched_switch/format",
  ],
  36: [
    "The native FIFO measures combined dispatch delay and elapsed service. To split signaling and runnable delay, add monotonic signal timestamps and supported scheduler events.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  37: [
    "Read the native condition-wait predicate and exact queue timestamps. Correlate blocked intervals with verified wake events on a permitted target.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  38: [
    "Run correct adjacent and padded atomics. Verify actual spacing, cache coherency-line size and whether workers ran on different cores before inferring false sharing.",
    "python3 native_probes.py --probe sharing --input 64 --output sharing.json",
  ],
  39: [
    "Review the native mutex/condition-variable source for happens-before. Compare correct publication strategies only; use matching output and record actual synchronization operations.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  40: [
    "Compare acquisition wait and lock-held intervals across two threads; acquisition order and placement vary. To test section duration, change one bounded work count under the lock and rebuild.",
    "python3 native_probes.py --probe lock --input 64 --output locks.json",
  ],
  41: [
    "On an owned host, read interrupt counters before/after the bounded workload, align with request intervals and verify CPU scope. Counts are not time.",
    "cat /proc/interrupts\npython3 capture.py --service-ms 2 --repetitions 5 --output queue.json\ncat /proc/interrupts",
  ],
  42: [
    "Sweep worker counts while keeping total elements and verified output fixed. Thread creation overhead is included; repeat and compare same successful work.",
    "python3 native_probes.py --probe scale --input 1 --output scale1.json\npython3 native_probes.py --probe scale --input 4 --output scale4.json",
  ],
  43: [
    "Use a disposable file. Inspect write-return and sync-return offsets; read back the bytes. A successful sync requests durability; power-loss testing is not part of this runner.",
    "python3 native_probes.py --probe storage --input 16 --output storage.json",
  ],
  44: [
    "Use matched bounded file-backed reads. Optional fio on an owned host: create one temporary directory, keep size/block count equal, record cache policy and remove the directory. No raw device.",
    "python3 native_probes.py --probe storage --input 16 --output storage.json",
  ],
  45: [
    "With fio installed and a disposable directory, compare bounded IOPS/latency at depths 1,4,8 using the same ioengine, size, block size and cache policy. Async support must be verified; do not change raw devices.",
    "fio --version\n# Use a new disposable directory and a small file, not a block device.",
  ],
  46: [
    "Native file probe reads its newly written file twice. Inspect process read_bytes (may be unavailable or zero from caching) and logical bytes. It does not establish cold device reads.",
    "python3 native_probes.py --probe storage --input 16 --output storage.json",
  ],
  47: [
    "Verify direct-I/O support and actual required alignment on a disposable regular file. Compare equal successful bytes and report EINVAL/unsupported explicitly. The simple buffered capture is not direct-I/O evidence.",
    "fio --version\n# Check direct I/O alignment and support in a temporary file before a comparison.",
  ],
  48: [
    "Compare individual and packed files of exactly equal contents. This probe times write/create/close without durability; cleanup is automatic.",
    "python3 native_probes.py --probe metadata --input 16 --output metadata.json",
  ],
  49: [
    "Compare one fsync per record against grouped synchronization with identical verified contents. State which acknowledgements are covered by completed syncs.",
    "python3 native_probes.py --probe durability --input 4 --output sync4.json",
  ],
  50: [
    "Read Dirty and Writeback in /proc/meminfo before/after a small disposable-file run. Avoid global dirty-page changes or host cache clearing; sustained writeback verification requires matched intervals.",
    'grep -E "^(Dirty|Writeback):" /proc/meminfo\npython3 native_probes.py --probe storage --input 16 --output storage.json',
  ],
  51: [
    "Check available fio engines and io_uring capability on an owned host. Use only a bounded disposable regular file, matched total bytes/concurrency, and verify checksums. Model overlap is not an actual io_uring result.",
    "fio --enghelp\n# Verify io_uring access and explicitly match concurrency before running.",
  ],
  52: [
    "The native TCP echo binds only to 127.0.0.1 and verifies payloads; records round-trip times on one clock.",
    "python3 native_probes.py --probe network --input 64 --output echo.json",
  ],
  53: [
    "Use the local echo as RTT evidence. A two-host extension is opt-in and requires two reader-owned endpoints and independent clock calibration for one-way timing.",
    "python3 native_probes.py --probe network --input 64 --output echo.json",
  ],
  54: [
    "Compare useful echoed bytes, elapsed and process CPU at matched messages. Physical-link bytes require interface counters on an owned two-host path, not loopback.",
    "python3 native_probes.py --probe network --input 128 --output echo.json",
  ],
  55: [
    "On a controlled owned TCP connection, inspect ss -tin for RTT, cwnd and retransmits with the exact socket scope. A short loopback echo is not congestion evidence.",
    "ss --version\n# Use ss -tin with a filter for the owned test connection only.",
  ],
  56: [
    "Add a bounded receiver delay only to a loopback experiment, record send durations and pending bytes, and ensure timeout and cleanup. Current echo captures healthy request/response, not backpressure.",
    "python3 native_probes.py --probe network --input 64 --output echo.json",
  ],
  57: [
    "Run matched message count at two payload sizes, compare verified application bytes/RTT/CPU. Physical packet/interrupt evidence needs device and offload checks.",
    "python3 native_probes.py --probe network --input 16 --output echo16.json\npython3 native_probes.py --probe network --input 256 --output echo256.json",
  ],
  58: [
    "Compare recorded connection setup against steady echo RTT; bounded concurrent connection scaling is a separate extension. No external hosts are contacted.",
    "python3 native_probes.py --probe network --input 64 --output echo.json",
  ],
  59: [
    "If installed, survey system with short vmstat/sar/iostat intervals and pidstat filtered to your own process PID. Keep scopes and interval aligned; the runner captures actual scoped procfs readings.",
    "vmstat 1 3\n# Optional on owned host: sar -u 1 3; iostat -x 1 3\npython3 native_probes.py --probe survey --output survey.json",
  ],
  60: [
    "Check both event counting and sampling access, raw count and time-running percentage. The CPU runner attempts these separately; unavailable is not zero.",
    "python3 native_probes.py --probe cpu --input 128 --output cpu.json",
  ],
  61: [
    "A supported perf sample recording can be folded by call path and rendered with a permission-cleared tool. The runner captures a real report only when successful; do not draw a native flame graph from the model.",
    "python3 native_probes.py --probe cpu --input 256 --output cpu.json",
  ],
  62: [
    "Check available scheduler tracepoint formats and permission on an owned host. Filter only the lab task and record wake/switch events and loss; use the same time base.",
    "cat /sys/kernel/tracing/events/sched/sched_switch/format\ncat /sys/kernel/tracing/events/sched/sched_wakeup/format",
  ],
  63: [
    "Verify tracepoint fields and dynamic-probe symbols on the exact owned lab binary; record kernel and compiler revision. If tools/access unavailable use model; do not alter host trace permissions.",
    'cat /sys/kernel/tracing/available_events | grep "^sched:"\ncc -g -O0 -pthread native_probes.c -o probe\nnm probe | grep cpu_probe',
  ],
  64: [
    "With authorized bpftrace, choose a supported event pair for the owned lab process; restrict to its PID, use finite workload, bound map entries and validate histogram denominator against completed records. No privileged probe is run by default.",
    'bpftrace --version\nbpftrace -l "tracepoint:syscalls:sys_*clock_nanosleep"',
  ],
  65: [
    "Use exact same workload unobserved and with scoped observation, interleave repeats and record loss/overrun. Native clock bracket probe illustrates measurement overhead but is not trace overhead.",
    "python3 native_probes.py --probe clock --input 64 --output clock.json",
  ],
  66: [
    "Specify input seed, sizes, arrivals and checksum success before timing. The native collector records exact input, command, outputs and units for each run.",
    "python3 native_probes.py --probe checksum --input 64 --output checksum.json",
  ],
  67: [
    "Compare logical bytes copied and exact output checksum. Inspect generated source instructions; compiler may remove intermediate copies. Timing is not direct memory bus traffic.",
    "python3 native_probes.py --probe copy --input 64 --output copy.json",
  ],
  68: [
    "Track live scratch buffers and allocator retention/RSS separately. A bounded native mapping probe illustrates fault/residency phases but does not instrument allocator churn.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  69: [
    "In a bounded queue experiment, timestamp arrival and dispatch of each batch; compare same arrivals and correct outputs, and account for the first record’s added wait.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  70: [
    "Verify cache keys and invalidation under repeated inputs including updates; record hits, misses, correct outputs and retained bytes before timing. A cache model is not native evidence.",
    " # Use a disposable data set and verify every derived result against uncached computation.",
  ],
  71: [
    "Sweep fixed work using the native scale probe; it shows worker overhead and verified throughput by element count, not the application’s shared output capacity.",
    "python3 native_probes.py --probe scale --input 1 --output w1.json\npython3 native_probes.py --probe scale --input 4 --output w4.json",
  ],
  72: [
    "Compare actual per-request queue versus elapsed worker intervals, then choose a separate discriminator for internal CPU or blocking.",
    "python3 capture.py --service-ms 2 --repetitions 20 --output queue.json",
  ],
  73: [
    "Keep a held-out input set distinct from tuning. Check all outputs, normalize by successful records, and rerun both variants with the held-out set and recorded conditions.",
    "python3 native_probes.py --probe cpu --input 128 --output held-out.json",
  ],
  74: [
    "Inspect process RSS, host and cgroup readings, with current cgroup scope. The read-only native survey does not adjust constraints.",
    "python3 native_probes.py --probe survey --output survey.json",
  ],
  75: [
    "Read quota and throttling deltas in your own cgroup. Apply a quota only inside an authorized disposable user scope/cgroup; do not alter shared host settings.",
    "python3 native_probes.py --probe survey --output survey.json",
  ],
  76: [
    "Read own cgroup pressure and events, allocate only a small bounded workload, compare stall signals and latency. No artificial host memory exhaustion.",
    "python3 native_probes.py --probe survey --output survey.json",
  ],
  77: [
    "On an owned isolated test machine, vary only one small competing workload and record both progress streams. Do not induce resource exhaustion on a shared host.",
    "python3 native_probes.py --probe cpu --input 64 --output isolated.json",
  ],
  78: [
    "In an authorized VM, compare guest CPU accounting/steal with accessible host scheduler metrics. Host evidence is required for host attribution; do not infer invisible scheduling.",
    'grep "^cpu " /proc/stat\npython3 native_probes.py --probe survey --output guest.json',
  ],
  79: [
    "Sweep bounded offered arrival intervals at fixed mix and loss/latency target. The queue runner gives three raw requests; long-run capacity verification is a separate controlled study.",
    "python3 capture.py --service-ms 1 --repetitions 20 --output queue.json",
  ],
  80: [
    "Use your actual billed interval and successful work at matched service quality. Model cost units are fictional, never actual cloud pricing or authorization to make paid purchases.",
    " # Calculate total billed cost / verified successes for the same interval.",
  ],
  81: [
    "Compare one vs two owned instances at equal aggregate offered load and success contract. Observe shared stage counters; cloud provisioning is opt-in only. Use fixed-work local scale probe for a related worker comparison.",
    "python3 native_probes.py --probe scale --input 4 --output workers.json",
  ],
  82: [
    "Replay a bounded captured burst on an owned test workload, record offered and completed counts and backlog recovery. A real reduced-capacity interval requires isolated controls.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  83: [
    "Match output and actual loop source; then trace request critical-path intervals independently. The CPU probe compares computational variants but not the complete service.",
    "python3 native_probes.py --probe cpu --input 64 --output cpu.json",
  ],
  84: [
    "Record live allocations, RSS and file/anonymous residency over repeated matched bursts. The mapping probe focuses on first-touch faults, not an allocator leak detector.",
    "python3 native_probes.py --probe memory --input 64 --output memory.json",
  ],
  85: [
    "Verify core placement and line size, inspect lock wait separately from atomic-counter results, and compare matched work.",
    "python3 native_probes.py --probe sharing --input 64 --output sharing.json\npython3 native_probes.py --probe lock --input 64 --output lock.json",
  ],
  86: [
    "Use actual write and sync boundaries on disposable files, then correlate device/dirty observations at fixed durability.",
    "python3 native_probes.py --probe storage --input 16 --output storage.json\npython3 native_probes.py --probe durability --input 4 --output sync.json",
  ],
  87: [
    "Start from bounded local echo RTT, then on owned endpoints measure each stage queue separately. Do not infer external link bottlenecks from local timings.",
    "python3 native_probes.py --probe network --input 64 --output echo.json",
  ],
  88: [
    "Use only a disposable PostgreSQL database you own. Create a small synthetic telemetry table, verify result count, compare EXPLAIN (ANALYZE, BUFFERS) with the same query and record host CPU/memory/I/O. No server is provisioned automatically.",
    "psql --version\n# In your disposable database: EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM telemetry WHERE stream_id = 7;",
  ],
  89: [
    "Replay the same bounded burst with each policy, reconcile rejected and completed records, and report latency for successful requests. Existing FIFO capture has no admission rejection.",
    "python3 capture.py --service-ms 2 --repetitions 5 --output queue.json",
  ],
  90: [
    "On an owned test system, plan a bounded intervention only after examining stage queues. Archive the original and changed workload, input, raw event times, success counts and conditions; report what remains unverified. The native pipeline archives provide independent output-delay configurations at identical scheduled arrivals; compare raw stage boundaries and acknowledge order/host variation.",
    "python3 native_probes.py --probe pipeline --input 2 --output before.json\npython3 native_probes.py --probe pipeline --input 1 --output after.json",
  ],
};
export const nativeGuide = (id) =>
  guides[id] || [
    "Native verification is pending; use the explicit model assumptions for diagnosis.",
    "",
  ];

const extensions = {
  33: "numa",
  35: "trace-sched",
  41: "trace-sched",
  44: "fio-pattern",
  45: "fio-depth",
  47: "fio-direct",
  51: "fio-async",
  59: "host-survey",
  62: "trace-sched",
  63: "bpf-probe",
  64: "bpf-histogram",
  65: "trace-sched",
  88: "postgres-plan",
};
export const extensionFor = (id) => extensions[id] || null;

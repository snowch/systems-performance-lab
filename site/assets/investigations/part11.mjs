import { lab, check, round, seq, queue } from "./common.mjs";
export default [
  lab(
    83,
    "Why did the faster loop not improve the service?",
    "Incident: profiling found a checksum loop that was optimized. Model critical path dominated by a separate 40 ms queue; checksum runs concurrently, originally 10 ms and now editable. End-to-end is max(queue path, checksum path) in this fork/join model.",
    ["New loop duration", 3, 1, 50, "logical ms"],
    [
      "Run",
      "Loop (ms)",
      "Concurrent queue path (ms)",
      "Critical-path latency (ms)",
    ],
    (n) => [
      ["Before", 10, 40, 40],
      ["After", n, 40, Math.max(n, 40)],
    ],
    ["Predict after latency (ms)", 1, 3],
    "A faster non-critical path may provide no end-to-end improvement. Locate dependence and overlap, compare actual service quality at held-out load, and check whether the optimized path becomes critical.",
    check(
      "The loop improves 3× but requests do not. Hypotheses: non-critical path or performance loss elsewhere. Which observation?",
      [
        "Trace per-request dependencies and compare matched critical-path intervals before/after.",
        "Correct; verify time did not shift to another stage.",
      ],
      [
        "Claim the service is 3× faster anyway.",
        "The loop is not the service.",
      ],
      ["Remove the queue timestamps.", "Those are discriminating evidence."],
    ),
  ),
  lab(
    84,
    "What owns the growing memory?",
    "Incident: collector RSS increases after each burst. Model live application bytes 80 MiB, fixed file cache 40 MiB, editable allocator-retained MiB. The components are disjoint by assumption; real RSS accounting does not generally decompose so simply.",
    ["Allocator retained", 60, 0, 150, "MiB"],
    [
      "Observation",
      "Live (MiB)",
      "Retained (MiB)",
      "File (MiB)",
      "Total modeled (MiB)",
    ],
    (n) => [
      ["Initial", 80, 0, 40, 120],
      ["After", 80, n, 40, 120 + n],
    ],
    ["Predict after total MiB", 1, 4],
    "A leak grows live allocations over repeated matched work. Allocator retention can grow then stabilize; file mappings/cache are another scope. Measure ownership and live bytes, not RSS alone.",
    check(
      "RSS grows, allocation count and live bytes return to baseline. What is the next discriminator?",
      [
        "Inspect retained allocator state and file-backed versus anonymous residency over repeated cycles.",
        "Correct; retained memory can explain RSS without live leaks.",
      ],
      [
        "Conclude the program leaks exactly all RSS.",
        "RSS is not a live-object inventory.",
      ],
      [
        "Drop system caches globally.",
        "That is not a bounded controlled test.",
      ],
    ),
    {
      kind: "memory",
      note: "Native memory probe reports process faults and RSS observation; does not identify allocator retention.",
    },
  ),
  lab(
    85,
    "Which wait explains a stalled multicore worker?",
    "Incident: two workers lose throughput. In a 20 ms model request, observed runnable delay is 3, lock wait editable, and remaining time executing. False sharing could increase execution time but is not identified by elapsed interval alone.",
    ["Observed lock wait", 11, 0, 17, "logical ms"],
    ["Interval", "Duration (ms)"],
    (n) => [
      ["Runnable", 3],
      ["Lock", n],
      ["Executing", 17 - n],
      ["Total", 20],
    ],
    ["Predict executing interval (ms)", 2, 1],
    "Scheduler delay, lock waiting and coherence overhead have distinct evidence signatures. Use on-CPU, acquisition/hold, addresses/line placement and relevant events to separate them; do not infer false sharing merely from multicore slowdown.",
    check(
      "Lock wait is near zero but CPU time per record rises when adjacent independent counters are updated on separate cores. What test?",
      [
        "Compare correct padded vs adjacent counters at verified placement and equal outputs.",
        "Correct; this tests a false-sharing hypothesis.",
      ],
      ["Add another shared lock.", "That introduces a new contention source."],
      [
        "Attribute everything to scheduling.",
        "On-CPU cost rose; verify scheduling separately.",
      ],
    ),
  ),
  lab(
    86,
    "Why does the logger pause periodically?",
    "Incident: latency spikes every fourth record. Model normal write cost 1 ms; every fourth record performs a sync costing editable additional time. No writeback contention assumed. These are logical times, not recorded storage results.",
    ["Sync extra time", 15, 0, 60, "logical ms"],
    ["Record", "Write (ms)", "Sync (ms)", "Service (ms)"],
    (n) =>
      seq(8).map((i) => [
        i + 1,
        1,
        (i + 1) % 4 === 0 ? n : 0,
        1 + ((i + 1) % 4 === 0 ? n : 0),
      ]),
    ["Predict record 4 service (ms)", 3, 3],
    "Durability work can align spikes with sync calls, but writeback and device saturation can also stall buffered writes. Timestamp write/sync boundaries, inspect dirty pages and device queues; keep the acknowledgement contract constant.",
    check(
      "Pauses occur in write, not fsync, while dirty pages rise then fall. What next?",
      [
        "Examine writeback and device queues in aligned intervals at fixed durability and arrivals.",
        "Correct; investigate foreground throttling or device saturation.",
      ],
      [
        "Disable fsync immediately.",
        "The pause was outside sync and durability changes.",
      ],
      [
        "Claim every storage stall is file corruption.",
        "Latency alone does not show corruption.",
      ],
    ),
    {
      kind: "storage",
      note: "Inspect actual write/sync timestamps from the bounded file workload; no cause assigned from one run.",
    },
  ),
  lab(
    87,
    "Where does a slow client first create backlog?",
    "Incident: all requests finish at the server but responses are slow. Model three stages per tick: server produces 6 records, network capacity 5, client consumes editable n. Unbounded logical queues only; no real network traffic.",
    ["Client consumption", 2, 1, 8, "records/tick"],
    ["Tick", "Server output backlog", "Client receive backlog", "Consumed"],
    (n) => {
      let a = 0,
        b = 0;
      return seq(5).map((i) => {
        a += 6;
        let sent = Math.min(a, 5);
        a -= sent;
        b += sent;
        let x = Math.min(n, b);
        b -= x;
        return [i + 1, a, b, x];
      });
    },
    ["Predict client backlog after tick 5", 4, 2],
    "Compare queue growth at every boundary. The first constrained stage along the path may be network even if a later queue also grows. Vary one capacity and inspect upstream/downstream changes.",
    check(
      "Server output queue is empty, receive backlog grows, client CPU is low. Which next test?",
      [
        "Measure client blocked reads/processing, drain rate and socket queues, then increase drain at fixed offered load.",
        "Correct; isolate receiver progress.",
      ],
      ["Increase server workers regardless.", "Server queue is not growing."],
      ["Treat network RTT as client CPU use.", "Different observation scopes."],
    ),
    {
      kind: "network",
      note: "Examine local echo samples as RTT evidence; multi-stage external paths require a controlled two-host extension.",
    },
  ),
  lab(
    88,
    "Did the query plan change useful work?",
    "Incident: a PostgreSQL report slows on a bigger telemetry table. Illustrative plan model: index path touches editable matching rows plus 10 setup units; scan reads 1000 rows. Each touched row costs one logical unit; ignore visibility, heap fetch, I/O and planning.",
    ["Matching rows", 200, 1, 1000, "rows"],
    ["Plan", "Table rows", "Matching rows", "Modeled touched-row cost"],
    (n) => [
      ["Index path", 1000, n, n + 10],
      ["Sequential scan", 1000, n, 1000],
    ],
    ["Predict index path cost", 0, 3],
    "Actual EXPLAIN ANALYZE reports plan rows, loops and execution, and BUFFERS helps interpret cache/I/O. Estimate mismatches and changed selectivity can alter plans. Use a disposable database, matched result sets and server resource observations; this toy cost is not a plan capture.",
    check(
      "A plan’s estimated rows are 10, actual rows 10000 per loop. Which test helps?",
      [
        "Inspect statistics, actual rows×loops, buffers and matched result counts; compare a controlled plan/data change.",
        "Correct; cardinality error may change work and resource use.",
      ],
      [
        "Force a production plan without validation.",
        "Unsafe and may violate workload correctness.",
      ],
      [
        "Treat planner cost units as milliseconds.",
        "Planner cost units are not elapsed time.",
      ],
    ),
  ),
  lab(
    89,
    "How should a burst be handled?",
    "Incident: 18 records arrive together, worker completes 6 per tick. Model buffer capacity n and reject excess immediately; no further arrivals. Compare accepted work, rejection and worst accepted tick of completion.",
    ["Admission buffer", 12, 1, 18, "records"],
    ["Policy", "Arrivals", "Accepted", "Rejected", "Last completion tick"],
    (n) => [
      ["Unlimited model", 18, 18, 0, 3],
      ["Bounded", 18, n, 18 - n, Math.ceil(n / 6)],
    ],
    ["Predict bounded rejections", 1, 3],
    "Buffering trades loss against queue wait; batching can alter service capacity but not erase an overload. Test all policies on the same arrival stream and report admitted, rejected and completed counts with target quality.",
    check(
      "Lower p99 after admission control coincides with higher rejections. Which metric pair is essential?",
      [
        "Latency distribution for accepted successes and loss over all offered arrivals.",
        "Correct; the tradeoff must be visible.",
      ],
      ["Report only accepted p99.", "Selective admission can hide failures."],
      ["Report only arrival rate.", "It does not measure success or delay."],
    ),
  ),
  lab(
    90,
    "Can you defend a fix for a hidden change?",
    "Capstone: incident window has 12 offered records per tick but only 8 complete; there is growing backlog. Hypotheses are a worker-stage limit or output-stage limit. Compare the same arrivals over four ticks. Select a stage observation before inspecting the evidence. The intervention changes only one candidate stage. Start empty and model no losses.",
    ["Output capacity (intervention)", 12, 4, 16, "records/tick"],
    ["Run / tick", "Arrivals", "Worker backlog", "Output backlog", "Completed"],
    (n) => [
      ...[8, n].flatMap((cap, i) => {
        let a = 0,
          b = 0;
        return seq(4).map((j) => {
          a += 12;
          let x = Math.min(a, 16);
          a -= x;
          b += x;
          let y = Math.min(b, cap);
          b -= y;
          return [
            (i ? "Intervention" : "Incident") + " " + (j + 1),
            12,
            a,
            b,
            y,
          ];
        });
      }),
    ],
    ["Predict intervention output backlog at final tick", 7, 3],
    "Record a hypothesis, select stage queue measurements, change one capacity, replay identical arrivals and reconcile counts. The incident’s output backlog grows without a worker backlog; increasing workers alone cannot fix it. If intervention output capacity reaches 12, modeled backlog stays zero; actual overhead and quality require native verification. A failed intervention is informative.",
    check(
      "A held-out burst of 20 offered records/tick still causes a queue after the 12/s fix. What can you defend?",
      [
        "The fix removes growth at the tested 12/tick load under assumptions; held-out overload exposes a new capacity limit. Report raw evidence and next bounded test.",
        "Correct; do not generalize beyond the experiment.",
      ],
      [
        "The capstone proves all future arrivals are served.",
        "Capacity is finite.",
      ],
      [
        "Hide the held-out result to preserve the conclusion.",
        "That invalidates a reproducible investigation.",
      ],
    ),
  ),
];

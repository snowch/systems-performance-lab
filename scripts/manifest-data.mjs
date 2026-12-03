// Titles and evidence questions originate in issue #1, not another course.
export const parts = [
  [
    "Follow one request",
    [
      [
        "Trace a request",
        "Follow arrival, start, completion and acknowledgement through a telemetry collector.",
      ],
      [
        "Account for time",
        "Compute waiting and service from event timestamps.",
      ],
      [
        "Count useful work",
        "Reconcile arrivals, completions, errors and outstanding requests.",
      ],
      ["Read the tail", "Compare equal medians with different p99."],
      [
        "Find saturation",
        "Increase offered load and identify the first growing queue.",
      ],
      [
        "Triage an incident",
        "Use request and resource signals to choose a test.",
      ],
      [
        "Set a service target",
        "Specify a percentile, load, interval and acceptable loss.",
      ],
    ],
  ],
  [
    "Trust an experiment",
    [
      [
        "Know the target",
        "Run a checksum in WASM and native C; identify portable observations.",
      ],
      [
        "Measure the clock",
        "Estimate timer resolution and measurement overhead.",
      ],
      ["Keep work observable", "Inspect generated code for eliminated work."],
      [
        "Control starting state",
        "Compare cold, warm-up and steady-state work.",
      ],
      ["Repeat fairly", "Interleave A/B runs and expose drift."],
      ["Quantify uncertainty", "Report effect, spread, count and uncertainty."],
      ["Audit arrivals", "Compare scheduled and actual starts."],
      [
        "Check Little’s Law",
        "Reconcile occupancy, arrival rate and residence time.",
      ],
    ],
  ],
  [
    "Explain CPU time",
    [
      [
        "Find the busy thread",
        "Compare thread execution time and elapsed time.",
      ],
      [
        "Count cycles and instructions",
        "Normalise perf stat totals by completed records.",
      ],
      [
        "Locate hot code",
        "Use perf record and report to identify a hot call path.",
      ],
      [
        "Read the generated loop",
        "Connect annotated instructions to source and compiler flags.",
      ],
      [
        "Expose dependencies",
        "Compare independent accumulators and a dependent chain.",
      ],
      [
        "Explore out-of-order execution",
        "Step a pipeline and test a qualitative prediction.",
      ],
      [
        "Change branch predictability",
        "Hold useful work constant and verify the branch.",
      ],
      [
        "Vectorise a loop",
        "Compare scalar and SIMD results and cost per element.",
      ],
      [
        "Track operating conditions",
        "Record frequency and temperature with sustained load.",
      ],
    ],
  ],
  [
    "Follow data through memory",
    [
      ["Walk a cache line", "Vary stride at equal useful work."],
      [
        "Grow the working set",
        "Sweep footprint and identify changes in access cost.",
      ],
      ["Create a conflict", "Vary cache associativity and classify misses."],
      [
        "Separate latency from bandwidth",
        "Compare dependent pointer chasing with independent reads.",
      ],
      ["Test prefetching", "Shuffle access order at constant footprint."],
      [
        "Translate a page",
        "Vary pages touched while controlling cache footprint.",
      ],
      [
        "Touch fresh memory",
        "Compare allocation, first write, repeat pass and faults.",
      ],
      [
        "Observe memory pressure",
        "Bound memory and observe residency, reclaim and swap.",
      ],
      [
        "Change memory placement",
        "Verify page size and compare local and remote NUMA memory.",
      ],
    ],
  ],
  [
    "Find time spent waiting",
    [
      [
        "Cross into the kernel",
        "Compare a syscall with a library or vDSO path.",
      ],
      ["Wait while runnable", "Measure wake-up to scheduled execution."],
      [
        "Hand work to another thread",
        "Decompose signalling, scheduling and execution.",
      ],
      ["Follow a blocked task", "Identify the wait and wake event."],
      ["Share a cache line", "Compare adjacent and padded counters."],
      [
        "Publish a result safely",
        "Compare correct atomic communication strategies.",
      ],
      [
        "Queue behind a lock",
        "Vary critical-section duration and measure wait.",
      ],
      [
        "Account for interrupt work",
        "Correlate interrupts and application latency.",
      ],
      ["Find the scaling limit", "Sweep workers and test Amdahl’s prediction."],
    ],
  ],
  [
    "Follow a write to storage",
    [
      [
        "Trace an acknowledgement",
        "Distinguish write return and durability request.",
      ],
      [
        "Vary access pattern",
        "Compare bounded file-backed fio jobs at matched size.",
      ],
      ["Increase queue depth", "Find the IOPS plateau and rising p99."],
      [
        "Read the same file twice",
        "Use process and device counters to identify caching.",
      ],
      [
        "Compare direct and buffered I/O",
        "Verify alignment and support at equal bytes.",
      ],
      ["Pay for metadata", "Compare many small files and packed records."],
      [
        "Change durability policy",
        "Vary fsync frequency and identify durable acknowledgements.",
      ],
      ["Observe writeback", "Relate dirty pages to foreground stalls."],
      [
        "Submit asynchronously",
        "Compare sync and io_uring at matched concurrency.",
      ],
    ],
  ],
  [
    "Follow a message across a network",
    [
      [
        "Establish loopback cost",
        "Separate application cost from physical link effects.",
      ],
      ["Measure a round trip", "Distinguish RTT and one-way latency."],
      ["Fill the link", "Compare payload, transmitted bytes and CPU."],
      [
        "Observe TCP progress",
        "Interpret retransmissions, RTT and congestion window.",
      ],
      ["Slow the receiver", "Follow backpressure to producers."],
      [
        "Change message size",
        "Measure packet rate, batching wait and interrupts.",
      ],
      ["Scale connections", "Distinguish setup, backlog and steady state."],
    ],
  ],
  [
    "Choose an observation tool",
    [
      [
        "Survey the host",
        "Use vmstat, pidstat, sar and iostat to select a test.",
      ],
      ["Count or sample", "Compare totals, uncertainty and multiplexing."],
      [
        "Read a flame graph",
        "Identify expensive call paths and interpret width.",
      ],
      [
        "Build an event timeline",
        "Use ftrace to reconstruct a scheduler wait.",
      ],
      ["Choose a probe", "Compare tracepoint and dynamic probe."],
      [
        "Aggregate in the kernel",
        "Build a bounded bpftrace histogram and validate its denominator.",
      ],
      ["Measure the observer", "Vary scope and report overhead and drops."],
    ],
  ],
  [
    "Improve a running application",
    [
      [
        "Describe the workload",
        "Specify mix, arrivals, distribution and success.",
      ],
      ["Reduce copying", "Count bytes moved per successful record."],
      [
        "Change allocation strategy",
        "Compare churn, retained memory and latency.",
      ],
      ["Choose a batch size", "Quantify throughput and first-item wait."],
      [
        "Cache a derived result",
        "Include invalidation, hit rate and memory cost.",
      ],
      ["Size a worker pool", "Locate throughput plateau and queue growth."],
      ["Investigate tail latency", "Partition slow requests by wait reason."],
      [
        "Validate the fix",
        "Use held-out inputs and locate the new bottleneck.",
      ],
    ],
  ],
  [
    "Operate under resource limits",
    [
      [
        "Interpret container metrics",
        "Reconcile process, cgroup and host views.",
      ],
      ["Apply a CPU quota", "Distinguish throttling and runnable delay."],
      ["Set a memory budget", "Relate pressure and bounded workload latency."],
      ["Introduce competition", "Vary one competing resource at a time."],
      ["Compare guest and host", "Identify exposed VM scheduling delays."],
      ["Plan capacity", "Find highest load meeting the service target."],
      [
        "Price useful work",
        "Compare cost per successful request at matched quality.",
      ],
      [
        "Test a scaling decision",
        "Compare workers and second instance at equal offered load.",
      ],
      ["Budget headroom", "Replay burst and reduced-capacity interval."],
    ],
  ],
  [
    "Investigate unfamiliar failures",
    [
      [
        "A faster loop, an unchanged service",
        "Test whether the improved loop lies on the critical path.",
      ],
      [
        "A growing memory footprint",
        "Distinguish live data, allocator retention and file cache.",
      ],
      [
        "A stalled multicore worker",
        "Discriminate scheduling, locks and false sharing.",
      ],
      [
        "A logger that pauses",
        "Separate durability, writeback and saturation.",
      ],
      ["A slow network client", "Find the first growing queue."],
      ["A PostgreSQL regression", "Reconcile query plan, CPU, memory and I/O."],
      [
        "A bursty telemetry pipeline",
        "Compare buffering, batching and admission control.",
      ],
      [
        "Capstone incident",
        "Diagnose a hidden change, test explanations and defend a fix.",
      ],
    ],
  ],
];

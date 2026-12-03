import { lab, check, round, seq } from "./common.mjs";
export default [
  lab(
    59,
    "Which host survey selects the next test?",
    "One illustrative 1 s window: 80% of one CPU equivalent used, 4 runnable tasks, zero swap input, editable pending disk requests, 90 completed records. The table is model evidence with metric meanings, not vmstat/pidstat/sar/iostat output.",
    ["Pending disk requests", 12, 0, 40, "requests"],
    ["Signal", "Value", "Observation boundary"],
    (n) => [
      ["CPU busy", 80, "% of one CPU equivalent"],
      ["Runnable tasks", 4, "tasks"],
      ["Swap in", 0, "pages"],
      ["Pending disk", n, "requests"],
      ["Completed", 90, "records"],
    ],
    ["Predict pending disk requests", 3, 1],
    "vmstat summarizes system activity; pidstat attributes process activity; sar records intervals; iostat summarizes device activity. First choose a plausible competing mechanism, then obtain aligned per-process and resource evidence. High occupancy does not prove device latency.",
    check(
      "Host CPU is busy, but your collector thread is mostly blocked. Which next step is discriminating?",
      [
        "Use per-process/thread CPU and blocked intervals, align with storage/network counters.",
        "Correct; system activity may belong to another process.",
      ],
      ["Attribute all host CPU to the collector.", "Metric scope differs."],
      [
        "Install a new OS to improve it.",
        "No controlled hypothesis was tested.",
      ],
    ),
    {
      kind: "survey",
      note: "Capture Linux procfs system and process counters with scope and raw values; do not claim these are sysstat tool output.",
    },
  ),
  lab(
    60,
    "When is an event count different from a sample estimate?",
    "Model 1000 event occurrences. Counter runs for editable percentage of interval; assume uniform occurrence. Scaled total = observed / running fraction. Sample estimate is from 20 observed samples, eight fall in one path. Assumptions are visible.",
    ["Counter running fraction", 50, 10, 100, "%"],
    ["Method", "Raw observations", "Scale factor", "Estimated total or share"],
    (n) => [
      ["Count", 10 * n, round(100 / n), 1000],
      ["Sample path", 8, 1, 40],
    ],
    ["Predict raw counting observations", 0, 1],
    "A count tracks selected events while enabled/running; multiplex scaling assumes representative running windows and may be biased. Sampling estimates distribution, with uncertainty and possible drops. A not-supported event is not zero.",
    check(
      "A multiplexed event ran 5% of the interval during periodic bursts. What caution applies?",
      [
        "Scaling may be biased if event rate differs in the running window; reduce event set and repeat.",
        "Correct; report time running/enabled and raw counts.",
      ],
      ["Scaled estimate is exact.", "Representativeness is an assumption."],
      [
        "Use zero for unsupported events.",
        "Absence of measurement is not zero.",
      ],
    ),
    {
      kind: "cpu",
      tool: "perf-stat",
      note: "Try both event counting and sampling capability. Actual unsupported states remain explicit.",
    },
  ),
  lab(
    61,
    "What does flame width represent?",
    "Illustrative folded stacks: 20 samples collector;parse, editable n collector;checksum, and 80−n other;flush, total 100 samples. Width is samples containing a path; horizontal position is not time ordering.",
    ["Checksum stack samples", 55, 0, 80, "samples"],
    ["Folded stack", "Leaf samples", "Width (%)"],
    (n) => [
      ["collector;parse", 20, 20],
      ["collector;checksum", n, n],
      ["other;flush", 80 - n, 80 - n],
      ["collector (inclusive)", 20 + n, 20 + n],
    ],
    ["Predict collector inclusive width (%)", 3, 2],
    "A flame graph aggregates sampled stack ancestry. A parent includes children; width is proportional to samples of the selected event, not chronological duration. Missing stacks, symbolization and sample bias matter.",
    check(
      "A wide parent has two wide children. Should their shares be added to the parent share?",
      [
        "No; they are inclusive descendants already counted in the parent.",
        "Correct; avoid double-counting.",
      ],
      [
        "Yes, width equals function call count.",
        "Width represents sampled stacks, not calls.",
      ],
      [
        "Read left-to-right as execution order.",
        "Flame graph horizontal arrangement is not a timeline.",
      ],
    ),
    {
      kind: "cpu",
      tool: "perf-record",
      note: "If sampling succeeds, inspect actual folded stacks/report; no sample capture is fabricated.",
    },
  ),
  lab(
    62,
    "Can scheduler timestamps reconstruct a wait?",
    "Model trace events for one task: switch out blocked at 1 ms; wake at editable t; switch in at t+3; next switch out at t+5. No dropped events, single time domain.",
    ["Wake timestamp", 8, 1, 30, "logical ms"],
    ["Interval", "Start (ms)", "End (ms)", "Duration (ms)"],
    (n) => [
      ["Blocked", 1, n, n - 1],
      ["Runnable", n, n + 3, 3],
      ["On CPU", n + 3, n + 5, 2],
    ],
    ["Predict blocked interval (ms)", 0, 3],
    "Tracepoint timelines require event ordering, task identity, timestamp units and loss checks. A switch-out state helps tell runnable preemption from blocking. These model events are not an ftrace capture.",
    check(
      "A switch-in appears with no wake event after a trace-buffer overrun. How do you account for waiting?",
      [
        "Mark the interval unknown; reduce scope or increase bounded buffer and repeat.",
        "Correct; missing evidence cannot be filled by guessing.",
      ],
      ["Assume wake exactly at switch-out.", "That invents an event."],
      ["Assign the whole gap to CPU.", "Task was not observed running."],
    ),
  ),
  lab(
    63,
    "Which observation point survives a kernel version change?",
    "Model 12 known request completions. A stable defined event is emitted for each. A dynamic probe on a chosen internal function sees only editable n calls owing to an alternate path. These are assumed event semantics, not actual kernel probes.",
    ["Internal function hits", 7, 0, 12, "events"],
    [
      "Probe choice",
      "Observed events",
      "Known completions",
      "Missing vs completions",
    ],
    (n) => [
      ["Defined completion event", 12, 12, 0],
      ["Internal function", n, 12, 12 - n],
    ],
    ["Predict internal-probe missing count", 1, 3],
    "A tracepoint has a defined event location/fields but still depends on kernel support; dynamic probes depend on compiled symbols, inlining and implementation. Validate denominator and version, and probe only an owned workload with authorized access.",
    check(
      "After a kernel update a dynamic probe reports zero while completions continue. What next?",
      [
        "Check symbol/version and alternate paths, compare with verified completion counters.",
        "Correct; zero observed events may mean absent probe coverage.",
      ],
      ["Assume every request vanished.", "Application counters disagree."],
      [
        "Change privileged tracing permissions globally.",
        "Check capability without weakening host protections.",
      ],
    ),
  ),
  lab(
    64,
    "Does the histogram count the right population?",
    "A model histogram has 4 latency buckets, [0,2), [2,4), [4,8), [8,16] ms. There are 20 completed requests; counts are 4, 6, editable n, and 10−n. No losses in the complete model.",
    ["4–8 ms bucket", 7, 0, 10, "records"],
    ["Latency bucket (ms)", "Count", "Cumulative count"],
    (n) => [
      ["0–<2", 4, 4],
      ["2–<4", 6, 10],
      ["4–<8", n, 10 + n],
      ["8–16", 10 - n, 20],
    ],
    ["Predict last bucket count", 3, 1],
    "Aggregation can reduce exported trace volume. Pair start/end events correctly, handle unmatched keys, bound map size and verify histogram count equals the included completion population. These are model counts, not bpftrace output.",
    check(
      "A histogram contains 90 entries, application reports 100 completions. What next?",
      [
        "Investigate filter scope, unmatched events and dropped observations; report denominator mismatch.",
        "Correct; do not silently rescale to 100.",
      ],
      ["Assume ten durations were zero.", "There is no such evidence."],
      [
        "Interpret bucket counts as exact p99 latency.",
        "Buckets constrain ranges, not exact order statistics.",
      ],
    ),
  ),
  lab(
    65,
    "How much does observation perturb the result?",
    "Incident: service slows only while broad tracing runs. Model 100 requests, each 5 ms unobserved, editable events per request, 0.02 ms overhead/event. Trace capacity is 500 events per run; excess is dropped after generation. Ignore concurrency.",
    ["Events per request", 8, 0, 30, "events"],
    ["Scope", "Generated events", "Dropped events", "Model total (ms)"],
    (n) => [
      ["Unobserved", 0, 0, 500],
      ["Traced", 100 * n, Math.max(0, 100 * n - 500), round(500 + 2 * n)],
    ],
    ["Predict dropped events", 1, 2],
    "Observers can add overhead and drop events. Measure unobserved and scoped-observer runs at matched work, report dropped events and observer settings. Trace broadness is not automatically more accurate.",
    check(
      "Incident: tracing raises p99. Hypotheses: observer overhead or underlying incident worsening. Which controlled test?",
      [
        "Interleave unobserved and scoped trace runs; keep workload/conditions fixed and count drops.",
        "Correct; broad trace may both perturb and lose evidence.",
      ],
      [
        "Assume all observed delay existed unobserved.",
        "The observer changed the system.",
      ],
      ["Ignore drops.", "Missing events can bias attribution."],
    ),
    {
      kind: "clock",
      note: "Measure empty brackets and workload overhead; actual tracing overhead needs a supported trace experiment.",
    },
  ),
];

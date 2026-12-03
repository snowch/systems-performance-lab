import { lab, check, round, seq } from "./common.mjs";
export default [
  lab(
    16,
    "Which thread consumes CPU?",
    "Over a 100 ms interval, the producer uses 12 CPU ms and worker A uses 70. Worker B uses editable CPU time; all three exist over the whole interval. Threads may run concurrently; sum CPU time can exceed elapsed.",
    ["Worker B CPU", 45, 0, 100, "ms"],
    ["Thread", "Elapsed (ms)", "CPU (ms)", "CPU/elapsed (%)"],
    (n) => [
      ["Producer", 100, 12, 12],
      ["Worker A", 100, 70, 70],
      ["Worker B", 100, n, n],
      ["Process total", 100, 82 + n, 82 + n],
    ],
    ["Predict total process CPU ms", 3, 2],
    "Per-thread CPU time identifies execution, not necessarily the request’s critical path. Process CPU divided by elapsed is expressed in equivalent cores, not automatically bounded by 100%.",
    check(
      "Two threads each use 80 CPU ms in 100 elapsed ms on two cores. What does that establish?",
      [
        "160 ms total CPU; approximately 1.6 cores on average.",
        "Correct; concurrent execution permits aggregate CPU > elapsed.",
      ],
      ["The timer is broken.", "The clocks measure different quantities."],
      ["Each request waited 60 ms.", "No request timestamps were given."],
    ),
    {
      kind: "threads",
      note: "Read each thread CPU clock as well as monotonic wall time.",
    },
  ),
  lab(
    17,
    "What changes after normalizing by useful records?",
    "A model count scenario contains 1000 successful records, 4000 instructions and 6000 cycles in A. B uses editable instructions per record and modeled 1.5 cycles per instruction; successes remain 1000. These are assumed counts, not PMU observations.",
    ["B instructions/record", 3, 1, 20, "instructions"],
    [
      "Run",
      "Completions",
      "Instructions",
      "Cycles",
      "Instructions/record",
      "Cycles/record",
    ],
    (n) => [
      ["A", 1000, 4000, 6000, 4, 6],
      ["B", 1000, n * 1000, n * 1500, n, 1.5 * n],
    ],
    ["Predict B cycles/record", 1, 5],
    "Normalize perf stat event totals by verified successful records. Instructions and cycles describe different quantities; cycles/instruction can change, counts may be multiplexed, and wall time depends on frequency and other waits.",
    check(
      "Run A retires more instructions but also completes twice the records. Which comparison matters?",
      [
        "Instructions and cycles per verified completed record at matched quality.",
        "Correct; totals alone confound work volume.",
      ],
      ["Compare total cycles only.", "The denominator differs."],
      [
        "Treat unavailable events as zero.",
        "Unavailable events are not measurements.",
      ],
    ),
    {
      kind: "cpu",
      tool: "perf-stat",
      note: "Attempt perf stat on an owned process; unavailable/multiplexed events must be explicit.",
    },
  ),
  lab(
    18,
    "Which call path deserves inspection?",
    "Model a sampler taking 100 equally weighted on-CPU samples: 30 in decode→parse, editable n in collector→checksum, and the remainder in output→format. These are illustrative sample counts, not perf recordings.",
    ["Checksum samples", 55, 0, 70, "samples"],
    ["Call path", "Samples", "Sample share (%)"],
    (n) => [
      ["decode → parse", 30, 30],
      ["collector → checksum", n, n],
      ["output → format", 70 - n, 70 - n],
    ],
    ["Predict output sample share (%)", 2, 2],
    "Sampling estimates where the sampled event occurred. A hot subtree may include descendants; sample shares are not exact elapsed service or call counts. Use perf record/report only with adequate permissions and symbols.",
    check(
      "A profile has 5 samples, 3 in a function. What should you report?",
      [
        "60% of these five samples; collect more and check event/symbol coverage.",
        "Correct; small counts create large uncertainty.",
      ],
      [
        "Exactly 60% of request latency.",
        "On-CPU samples do not measure waiting.",
      ],
      ["The function was called three times.", "Samples are not calls."],
    ),
    {
      kind: "cpu",
      tool: "perf-record",
      note: "Attempt a bounded perf record on the owned workload, then perf report.",
    },
  ),
  lab(
    19,
    "Where does generated work correspond to source?",
    "Simplified instruction accounting: each element uses load, multiply and add; loop control has compare and branch per group. Editable group size models unrolling with no remainder (120 elements). This is not real annotated assembly.",
    ["Unroll group", 4, 1, 12, "elements"],
    [
      "Variant",
      "Elements",
      "Groups",
      "Body instructions",
      "Loop-control instructions",
      "Total",
    ],
    (n) => [
      ["Scalar", 120, 120, 360, 240, 600],
      [
        "Grouped",
        120,
        Math.ceil(120 / n),
        360,
        2 * Math.ceil(120 / n),
        360 + 2 * Math.ceil(120 / n),
      ],
    ],
    ["Predict grouped total instructions", 1, 5],
    "An unrolled model amortizes loop control. Real compiler transformations may vectorize, use addressing modes or remove work; inspect source-linked disassembly and actual compiler flags rather than equating these counts with hardware instructions.",
    check(
      "perf annotate highlights a load rather than the multiply from the source line. What next?",
      [
        "Inspect the exact binary, compiler flags and instruction mapping.",
        "Correct; optimization can merge or move instructions.",
      ],
      [
        "Assume the profiler is wrong.",
        "Sampling and mappings have limitations but evidence matters.",
      ],
      [
        "Assign samples equally to source statements.",
        "Instructions need not map one-to-one.",
      ],
    ),
    {
      kind: "cpu",
      tool: "disassembly",
      note: "Inspect objdump output for the compiled workload; try perf annotate only with actual samples.",
    },
  ),
  lab(
    20,
    "What limits a dependent chain?",
    "An abstract machine issues up to four additions per logical cycle; each add has latency 3 cycles. Process 120 adds. Independent accumulators each permit one add per three cycles; use the minimum of issue width and available independence. Ignore setup and drain except dependency latency.",
    ["Independent accumulators", 4, 1, 16, "chains"],
    ["Case", "Adds", "Throughput limit (adds/cycle)", "Logical cycles"],
    (n) => [
      ["Dependent", 120, round(1 / 3), 360],
      [
        "Independent",
        120,
        round(Math.min(4, n / 3)),
        Math.ceil(120 / Math.min(4, n / 3)),
      ],
    ],
    ["Predict independent logical cycles", 1, 3],
    "Dependency latency constrains a single chain; independent operations can fill execution capacity. The simplified bound is not a CPU cycle measurement; real ports, register pressure, compiler output and drain matter.",
    check(
      "A wider issue machine does not accelerate one dependent addition chain. Which change tests the explanation?",
      [
        "Use independent accumulators, verify equal sums and inspect emitted instructions.",
        "Correct; increasing available independence tests dependency limits.",
      ],
      ["Raise memory footprint.", "That changes another resource."],
      ["Assume four times frequency.", "Issue width is not clock rate."],
    ),
    {
      kind: "cpu",
      note: "Compare checksum outputs and compiler flags before interpreting native timing.",
    },
  ),
  lab(
    21,
    "Can independent instructions run before an older stalled instruction?",
    "Teaching pipeline: an early load completes at editable cycle L. Its dependent add takes one cycle. A separate add is ready at cycle 1. One in-order issue stream waits behind the dependency; an out-of-order model can issue the independent add at cycle 1. Ignore retirement and resource conflicts.",
    ["Load ready cycle", 6, 2, 20, "logical cycles"],
    [
      "Policy",
      "Load ready",
      "Independent finish",
      "Dependent finish",
      "All finished",
    ],
    (n) => [
      ["In order", n, n + 2, n + 1, n + 2],
      ["Out of order", n, 2, n + 1, n + 1],
    ],
    ["Predict independent finish out of order", 1, 2],
    "Out-of-order issue can make progress on ready independent work during a stall; retirement and dependence remain constrained. This deliberately tiny model predicts direction, not physical cycles.",
    check(
      "The independent version is equally slow on a real machine. Which observation matters?",
      [
        "Check compiler output and whether both runs are limited by memory or issue resources.",
        "Correct; model assumptions may not hold.",
      ],
      [
        "Conclude out-of-order CPUs do not exist.",
        "One workload cannot establish that.",
      ],
      [
        "Increase the claimed model speedup.",
        "A prediction must face evidence.",
      ],
    ),
  ),
  lab(
    22,
    "What if branch outcomes are harder to predict?",
    "Toy one-bit predictor starts taken. In one 64-outcome pattern, outcomes alternate in blocks of editable length n, starting taken. Every record executes equal useful work; only misprediction count changes. No physical predictor is modeled.",
    ["Outcome block length", 4, 1, 32, "records"],
    ["Pattern", "Branches", "Mispredictions", "Rate (%)"],
    (n) => [
      ["All taken", 64, 0, 0],
      [
        "Blocks",
        64,
        Math.floor(63 / n),
        round((100 * Math.floor(63 / n)) / 64),
      ],
    ],
    ["Predict block pattern mispredictions", 1, 2],
    "A one-bit last-outcome predictor misses at each transition. Real predictors are more complex, and compilers may replace a branch with arithmetic or conditional select. Verify the actual branch and equal outputs.",
    check(
      "The shuffled input runs faster but disassembly contains no conditional branch. What is wrong with attribution?",
      [
        "You cannot attribute it to this branch predictor; investigate actual code and data access.",
        "Correct; the mechanism is absent.",
      ],
      ["The predictor improved anyway.", "There is no observed branch."],
      [
        "Treat the timing as a misprediction count.",
        "Elapsed time is not an event counter.",
      ],
    ),
    {
      kind: "cpu",
      note: "Inspect actual conditional branch and output equivalence before any predictor claim.",
    },
  ),
  lab(
    23,
    "Can one instruction cover multiple elements?",
    "Model 128 integer elements, with one load, add and store per scalar element. SIMD groups have editable lane count and one load/add/store per group, plus scalar remainder. Ignore alignment, tails other than remainder and instruction latency.",
    ["Lanes", 4, 1, 16, "elements"],
    [
      "Variant",
      "Elements",
      "Vector groups",
      "Scalar remainder",
      "Model body instructions",
    ],
    (n) => [
      ["Scalar", 128, 0, 128, 384],
      [
        "Grouped",
        128,
        Math.floor(128 / n),
        128 % n,
        3 * (Math.floor(128 / n) + (128 % n)),
      ],
    ],
    ["Predict grouped body instructions", 1, 4],
    "Fewer instructions per element is a qualitative SIMD prediction, not a throughput guarantee. Compare exact scalar/SIMD results; inspect vectorizer output and memory bottlenecks.",
    check(
      "Vector and scalar outputs disagree on the last three elements. What do you do?",
      [
        "Fix the remainder path before comparing time.",
        "Correct; equivalence is a prerequisite.",
      ],
      [
        "Report the vector speedup anyway.",
        "Less correct work is not a fair comparison.",
      ],
      ["Remove those elements from output.", "That silently changes work."],
    ),
    {
      kind: "cpu",
      tool: "disassembly",
      note: "Use compiler vectorization reports and disassembly; the archive contains portable CPU workload timing, not asserted SIMD counts.",
    },
  ),
  lab(
    24,
    "Did the CPU condition change during the load?",
    "Incident: a sustained collector becomes slow late in a run. Model a fixed 1 million cycles of work at 2 GHz initially, then editable MHz. Ignore memory stalls and power-management overhead. Frequency values are assumed, not sensor readings.",
    ["Late frequency", 1000, 500, 3000, "MHz"],
    ["Interval", "Frequency (MHz)", "Cycles", "Modeled elapsed (ms)"],
    (n) => [
      ["Early", 2000, 1000000, 0.5],
      ["Late", n, 1000000, round(1000 / n)],
    ],
    ["Predict late time (ms)", 1, 3],
    "For fixed cycles, lower frequency can raise time. Real frequency and temperature are conditions, not proof of throttling. Record them during the same workload, along with completed work and actual events.",
    check(
      "Incident: throughput falls late in a run. Hypotheses: thermal/frequency reduction or a growing lock queue. Which observation separates them?",
      [
        "Record frequency/temperature and runnable/lock wait alongside completions over time.",
        "Correct; either correlation alone still needs a controlled test.",
      ],
      [
        "Change cooling and worker count together.",
        "Two changes confound the result.",
      ],
      [
        "Attribute all elapsed change to temperature.",
        "The relevant operating conditions were not measured.",
      ],
    ),
    {
      kind: "cpu",
      note: "Read available CPU frequency and thermal sysfs values, then run the bounded CPU probe. Missing sensors are unavailable.",
    },
  ),
];

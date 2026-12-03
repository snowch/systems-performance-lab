import { lab, check, round, seq, mean, queue } from "./common.mjs";
export default [
  lab(
    8,
    "What transfers between targets?",
    "Compute a portable integer checksum: sum i mod 17 for i=0..n−1. The first row uses reference arithmetic and the browser worker executes the compiled bounded WebAssembly checksum independently for the second row. There is no timer in this experiment. Native reproduction computes the same checksum in C; compare output, not browser time.",
    ["Record count", 32, 1, 256, "records"],
    ["Execution contract", "Records", "Checksum"],
    (n) => [
      ["Reference arithmetic", n, seq(n).reduce((s, i) => s + (i % 17), 0)],
      [
        "Second traversal",
        n,
        seq(n)
          .reverse()
          .reduce((s, i) => s + (i % 17), 0),
      ],
    ],
    ["Predict checksum for the chosen record count", 0, 2],
    "Integer results and operation counts can transfer if semantics match. Elapsed browser time includes its engine, OS and isolation, and is not a physical CPU benchmark.",
    check(
      "The browser and Linux produce checksum 123 but different elapsed times. What is portable?",
      [
        "The verified checksum, not the timing ratio.",
        "Correct; the targets differ.",
      ],
      [
        "Native cycles from browser milliseconds.",
        "No clock/event relationship establishes that.",
      ],
      [
        "Whichever result ran faster is correct.",
        "Speed does not establish equivalence.",
      ],
    ),
    {
      kind: "checksum",
      note: "Run identical n in C and compare the checksum with the model.",
    },
  ),
  lab(
    9,
    "How much work belongs inside a clock bracket?",
    "Assume a timer tick of 10 ns, combined timestamp overhead of 40 ns and useful work of 6 ns per operation. A read rounds down to a tick; for this model the interval begins on a tick.",
    ["Batch operations", 16, 1, 256, "operations"],
    [
      "Bracket",
      "Operations",
      "Observed (ns)",
      "After overhead (ns)",
      "Per op (ns)",
    ],
    (n) => [
      ["Empty", 0, 40, 0, 0],
      [
        "Batched",
        n,
        Math.floor((40 + 6 * n) / 10) * 10,
        Math.floor((40 + 6 * n) / 10) * 10 - 40,
        round((Math.floor((40 + 6 * n) / 10) * 10 - 40) / n),
      ],
    ],
    ["Predict observed batched interval (ns)", 1, 2],
    "A single short operation may be below the clock resolution. Calibrate the empty bracket and batch enough work to reduce relative overhead; report quantization and do not subtract a noisy estimate as if exact.",
    check(
      "One start/stop pair reports 0 ns for an operation. What is justified?",
      [
        "Increase the batch and inspect the resolution and empty bracket.",
        "Correct; zero may mean below measurement granularity.",
      ],
      [
        "The operation has no cost.",
        "Timer resolution does not prove zero work.",
      ],
      [
        "Switch to wall-calendar time.",
        "A monotonic clock is appropriate for intervals.",
      ],
    ),
    {
      kind: "clock",
      note: "Inspect nominal resolution, empirical clock increments and bracket costs.",
    },
  ),
  lab(
    10,
    "Did the optimizer keep the work?",
    "Illustrative abstract optimizer: a loop computes n additions. In variant A the final value is unused, so the compiler is permitted to eliminate all additions. In B the returned checksum is observed; this model assumes it retains the loop (real optimizers may algebraically simplify it).",
    ["Source loop iterations", 100, 1, 1000, "iterations"],
    [
      "Variant",
      "Source additions",
      "Model emitted additions",
      "Observable result",
    ],
    (n) => [
      ["Unused", n, 0, "none"],
      ["Observed", n, n, (n * (n - 1)) / 2],
    ],
    ["Predict model emitted additions for unused variant", 0, 2],
    "Source lines do not guarantee executed instructions. Compare disassembly, output equivalence, flags and compiler revision before interpreting timings. Even an observable sum may be transformed into a closed form.",
    check(
      "The optimized version has no loop branch but returns the expected sum. Which claim is defensible?",
      [
        "It may have replaced the loop; inspect actual instructions before benchmarking the loop.",
        "Correct; equivalent computation need not have the same instruction sequence.",
      ],
      ["It must be incorrect.", "As-if transformations can preserve output."],
      [
        "The source still has a for loop; count n branches.",
        "Source syntax is not machine evidence.",
      ],
    ),
    {
      kind: "checksum",
      note: "Compile the source with -O0 and -O2; use objdump -d on the local executable. No disassembly is invented.",
    },
  ),
  lab(
    11,
    "Is a cold observation representative?",
    "Model six requests with a one-time initialization cost on request 1; steady service time is 4 ms. This is an analytical model, not a cache or JIT benchmark.",
    ["Initialization cost", 20, 0, 100, "logical ms"],
    ["Run", "Init (ms)", "Steady work (ms)", "Total (ms)"],
    (n) =>
      seq(6).map((i) => [i + 1, i === 0 ? n : 0, 4, 4 + (i === 0 ? n : 0)]),
    ["Predict first total (ms)", 0, 3],
    "A cold request can legitimately cost more than later ones. Define whether cold starts matter to your service, warm-up policy and starting state; do not silently discard an inconvenient result.",
    check(
      "A command-line tool starts afresh each invocation. Which comparison is useful?",
      [
        "Report cold process time for each invocation; report warm service separately if relevant.",
        "Correct; it matches the workload.",
      ],
      ["Discard all first invocations.", "That removes the user-visible work."],
      [
        "Assume steady-state timings explain cold latency.",
        "Initialization is different work.",
      ],
    ),
    {
      kind: "clock",
      note: "Repeat independent process invocations and label the warm-up policy.",
    },
  ),
  lab(
    12,
    "Can ordering create a false improvement?",
    "Model A=10 ms and B=10 ms intrinsically. Ambient drift adds n ms per successive run. Compare blocked A,A,B,B with interleaved A,B,B,A; each starts at the same modeled condition.",
    ["Drift per run", 2, 0, 10, "ms"],
    ["Ordering", "Mean A (ms)", "Mean B (ms)", "B−A (ms)"],
    (n) => [
      ["AABB", 10 + n / 2, 10 + 2.5 * n, 2 * n],
      ["ABBA", 10 + 1.5 * n, 10 + 1.5 * n, 0],
    ],
    ["Predict blocked-order B−A (ms)", 0, 3],
    "Matching the mean run positions cancels linear drift in this toy example. Randomize or counterbalance independent repeats, record conditions, and do not assume all real drift is linear.",
    check(
      "A is always measured in the cool morning, B in the hot afternoon. What change helps?",
      [
        "Interleave and record temperature/frequency with independent runs.",
        "Correct; compare matched conditions.",
      ],
      [
        "Increase only B samples.",
        "More samples may preserve systematic bias.",
      ],
      ["Report just the fastest observation.", "Selection adds bias."],
    ),
  ),
  lab(
    13,
    "How large is the effect compared with variability?",
    "Five independent A run means are 9,10,11,10,10 ms. Five matched B means are generated by adding an editable shift plus paired changes −1,0,1,0,0 ms. The unit of replication is a run, not a request.",
    ["B shift", 2, -5, 5, "ms"],
    [
      "Comparison",
      "Independent pairs",
      "Mean B−A (ms)",
      "Min difference (ms)",
      "Max difference (ms)",
      "Sample SD (ms)",
      "95% t interval lower (ms)",
      "Upper (ms)",
    ],
    (n) => [
      [
        "Paired",
        5,
        n,
        n - 1,
        n + 1,
        round(Math.sqrt(2 / 4)),
        round(n - 2.776 * Math.sqrt(0.5 / 5)),
        round(n + 2.776 * Math.sqrt(0.5 / 5)),
      ],
    ],
    ["Predict mean paired difference (ms)", 0, 2],
    "Report effect size, spread, sample count and uncertainty. Here paired differences have sample standard deviation sqrt(2/4); the displayed illustrative 95% paired t interval uses t=2.776 (4 df) and SD/√5, assuming independent approximately normal differences. Five constructed pairs do not establish generalization. Actual uncertainty needs independent runs.",
    check(
      "A single run contains one million requests. Can you claim a million independent run replicates?",
      [
        "No; repeat independent runs and distinguish within-run variation from between-run uncertainty.",
        "Correct; requests share conditions.",
      ],
      [
        "Yes, if all timings are different.",
        "Difference does not imply independence.",
      ],
      [
        "Use the largest difference only.",
        "That is not an estimate of the mean effect.",
      ],
    ),
  ),
  lab(
    14,
    "Did the generator hide missed arrivals?",
    "Five scheduled requests are due every 2 ms. A closed-loop generator actually begins each request after the preceding service finishes, with editable service time. Compare scheduled-arrival latency to measured-only service.",
    ["Service duration", 5, 1, 20, "logical ms"],
    [
      "Record",
      "Scheduled (ms)",
      "Actual start (ms)",
      "Finish (ms)",
      "Reported service (ms)",
      "Scheduled latency (ms)",
    ],
    (n) =>
      seq(5)
        .map((i) => [i + 1, i * 2, i * n, (i + 1) * n, n, (i + 1) * n - i * 2])
        .map((r) => (r[2] < r[1] ? [r[0], r[1], r[1], r[1] + n, n, n] : r)),
    ["Predict R5 scheduled latency (ms)", 4, 5],
    "When service is slower than offered arrivals, measuring only actual starts misses queueing relative to the intended schedule. A generator must record scheduled and actual timings or explicitly state it is closed-loop.",
    check(
      "A load tool stops sending while the service stalls. Its report omits due-but-unsent work. What should change?",
      [
        "Record intended arrivals and missed starts, or explicitly label a closed-loop workload.",
        "Correct; the original report cannot represent open-loop demand.",
      ],
      ["Delete high values as outliers.", "That compounds omission."],
      [
        "Convert durations to seconds.",
        "Units do not fix missing observations.",
      ],
    ),
  ),
  lab(
    15,
    "Can rate, occupancy and residence agree?",
    "Incident: a steady collector claims high queue occupancy despite short residence. Model a stable interval of 10 s, 40 arrivals and 40 departures, each present for editable residence time. Boundary occupancy is matched; assume complete residence contributions over windows, no loss.",
    ["Mean residence", 2, 1, 10, "seconds"],
    [
      "Window",
      "Completions",
      "Rate (/s)",
      "Total residence (record-s)",
      "Mean occupancy (records)",
    ],
    (n) => [["Stable", 40, 4, 40 * n, 4 * n]],
    ["Predict mean occupancy (records)", 0, 4],
    "Little’s Law L=λW applies to a consistent system boundary and stable population. Here time-integrated occupancy is 40×W record-seconds; dividing by 10 yields L. Short arbitrary windows may require boundary contributions.",
    check(
      "Incident: occupancy graph says 20, successful rate=4/s and residence=2 s. Hypotheses: different queue boundary or non-stationary burst. Which observation distinguishes them?",
      [
        "Reconcile arrival/departure counts, boundary occupancy and summed residence over the same interval.",
        "Correct; 4×2=8 only under consistent, stable definitions.",
      ],
      ["Declare the equation false.", "Its assumptions may be violated."],
      [
        "Increase workers without inspecting counts.",
        "This changes the system before testing the explanations.",
      ],
    ),
  ),
];

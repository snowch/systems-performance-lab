import { lab, check, round, seq, queue, percentile } from "./common.mjs";
export default [
  lab(
    2,
    "Which interval grew?",
    "The recorder stores an arrival, dispatch and finish for each request. Two arrivals are fixed at 0 and 3 logical ms; request 1 finishes at 5. In this simplified FIFO, request 2 needs the editable service time. Its start is max(3,5), not arrival.",
    ["R2 service", 4, 1, 12, "logical ms"],
    [
      "Request",
      "Arrival (ms)",
      "Start (ms)",
      "Finish (ms)",
      "Wait (ms)",
      "Service (ms)",
      "Latency (ms)",
    ],
    (n) => [
      [1, 0, 0, 5, 0, 5, 5],
      [2, 3, 5, 5 + n, 2, n, n + 2],
    ],
    ["Predict R2 latency (ms)", 1, 6],
    "The queue wait is start minus arrival. Changing the second service changes its elapsed service but does not retroactively change the preceding wait. Finish minus arrival equals the sum of the two intervals.",
    check(
      "R8 arrives at 11, begins at 17, finishes at 19. Which statement is supported?",
      ["6 ms wait plus 2 ms elapsed service.", "Correct; 19−11=8 and 17−11=6."],
      ["8 ms CPU use.", "Elapsed latency is not CPU time."],
      ["2 ms queue wait.", "That is finish minus start, not queue wait."],
    ),
    {
      kind: "queue",
      note: "Use the real queue timestamps and recompute the same identities.",
    },
  ),
  lab(
    3,
    "Did accepted arrivals become useful work?",
    "Start with 10 outstanding records. During one model interval 100 arrive, 88 succeed and the editable number fail terminally. There is no retry or loss outside these categories.",
    ["Terminal errors", 7, 0, 22, "records"],
    ["Boundary", "Arrivals", "Successful", "Errors", "Outstanding"],
    (n) => [
      ["Before", 0, 0, 0, 10],
      ["After", 100, 88, n, 22 - n],
    ],
    ["Predict final outstanding records", 1, 4],
    "Conservation: initial outstanding + arrivals = successes + terminal errors + final outstanding. Throughput counts successful records; completed errors still leave the system.",
    check(
      "An initially empty collector takes 60 records, reports 50 successes and 4 errors. Its dashboard says 0 outstanding. What should you do?",
      [
        "Reconcile the missing six records or an unreported exit.",
        "Correct; the categories do not balance.",
      ],
      [
        "Call 60 a successful throughput.",
        "Arrivals are not successful completions.",
      ],
      [
        "Assume four retries explain everything.",
        "Retries were not reported and the balance is still unknown.",
      ],
    ),
  ),
  lab(
    4,
    "Can equal typical latency hide a bad tail?",
    "Two model runs each contain 100 observations. In A every latency is 5 ms. In B 98 observations are 5 ms and two are the editable tail value. Use nearest-rank percentiles (rank = ceil(p × N/100)).",
    ["B tail latency", 80, 5, 200, "logical ms"],
    ["Run", "Count", "p50 (ms)", "p95 (ms)", "p99 (ms)", "Max (ms)"],
    (n) => [
      ["A", 100, 5, 5, 5, 5],
      ["B", 100, percentile([...Array(98).fill(5), n, n], 50), 5, n, n],
    ],
    ["Predict B p99 (ms)", 1, 4],
    "The 99th sorted value belongs to the two slow observations. The median stays fixed; a small fraction may dominate user experience. Percentile estimates are sample- and method-dependent.",
    check(
      "A dashboard has 10 samples and reports p99. What is a sensible caveat?",
      [
        "Nearest rank p99 equals the maximum here; collect more independent evidence.",
        "Correct; the resolution of empirical quantiles depends on n.",
      ],
      ["p99 is the arithmetic mean.", "The percentile is an order statistic."],
      [
        "Median and p99 must move together.",
        "Different portions of the distribution can change independently.",
      ],
    ),
  ),
  lab(
    5,
    "Which queue first sustains growth?",
    "In each logical second the producer offers n records. Stage A serves at most 8 per second and stage B at most 6. Both start empty. Each stage completes its available records up to its capacity before the next second; no drops.",
    ["Offered load", 9, 1, 15, "records/s"],
    ["Second", "Accepted", "Queue A", "Queue B", "Completed"],
    (n) => {
      let a = 0,
        b = 0;
      return seq(6).map((i) => {
        a += n;
        let f = Math.min(a, 8);
        a -= f;
        b += f;
        let out = Math.min(b, 6);
        b -= out;
        return [i + 1, n, a, b, out];
      });
    },
    ["Predict queue B after second 6", 5, 3],
    "A stage saturates when demand persistently exceeds its capacity. Extra capacity at A alone cannot raise completions above B’s limit. Growth in the queue and completion plateau together distinguish saturation from busy-but-stable use.",
    check(
      "At load 7, queue A stays empty and queue B grows one per second. Which intervention tests the bottleneck?",
      [
        "Increase B’s capacity while holding arrivals fixed.",
        "Correct; predict the B queue slope falls.",
      ],
      [
        "Add capacity to A first.",
        "A is not the first constrained stage at this load.",
      ],
      [
        "Raise load until CPU is 100%.",
        "Changing the offered load obscures the controlled test.",
      ],
    ),
  ),
  lab(
    6,
    "Is the slow collector busy or waiting?",
    "Model a 10 s window with 100 arrivals, 90 successful records and 10 terminal errors. Worker elapsed busy time is 9 s; editable on-CPU time is part of that elapsed interval. Disk queue occupancy is 4 records in this illustrative model, not a device measurement.",
    ["Worker CPU time", 3, 0, 9, "seconds"],
    ["Signal", "Value", "Denominator", "Ratio (%)"],
    (n) => [
      ["Success", 90, 100, 90],
      ["Errors", 10, 100, 10],
      ["Worker elapsed busy (s)", 9, 10, 90],
      ["CPU (s)", n, 10, 10 * n],
      ["Non-CPU with worker (s)", 9 - n, 10, 10 * (9 - n)],
      ["Disk queue (records)", 4, "—", "—"],
    ],
    ["Predict worker non-CPU seconds", 4, 1],
    "Request rate, errors and duration describe the service; resource utilization and saturation help localize a cause. Worker busy time is not CPU utilization. The disk queue is a clue, not attribution; occupancy is a count, not a utilization ratio.",
    check(
      "Latency rises with a full worker pool but low thread CPU use. Which investigation discriminates causes?",
      [
        "Inspect blocked intervals and storage/network completion events at matched load.",
        "Correct; compare internal waits versus runnable delay.",
      ],
      [
        "Buy more CPU immediately.",
        "Low CPU does not establish a CPU-capacity bottleneck.",
      ],
      ["Ignore request errors.", "A change that drops work can look fast."],
    ),
  ),
  lab(
    7,
    "What does “fast enough” mean?",
    "Incident: a collector meets its median target, yet customers complain during bursts. In each 60 s model window 120 requests arrive. 117 succeed: 115 at 8 ms and 2 at editable duration; 3 fail. Target p99 of successful requests ≤ 20 ms and loss ≤ 2%, at 2 offered requests/s.",
    ["Two slow successes", 30, 8, 80, "logical ms"],
    [
      "Window",
      "Offered (/s)",
      "Success",
      "p99 (ms)",
      "Loss (%)",
      "Pass (1=yes)",
    ],
    (n) => [
      ["Observed", 2, 117, n, 2.5, 0],
      [
        "After eliminating one failure (same tail)",
        2,
        118,
        n,
        round(200 / 120),
        n <= 20 ? 1 : 0,
      ],
    ],
    ["Predict first-window loss percentage", 0, 4],
    "A target specifies percentile, offered load, observation interval, population and acceptable loss. Success and failure denominators differ; a low p99 with excessive loss still fails. A shorter interval or lower load is not equivalent.",
    check(
      "Incident: a vendor reports p99=12 ms after filtering timeouts; 6% of offered records timed out. Two hypotheses: genuine latency improvement, or selective omission. What check distinguishes them?",
      [
        "Replay the same arrival stream; count all outcomes and calculate the specified percentile/loss.",
        "Correct; missing outcomes and changed load could falsify the improvement.",
      ],
      ["Accept the p99 alone.", "The loss clause is independent."],
      [
        "Use a mean over successful requests.",
        "That changes both the metric and population.",
      ],
    ),
  ),
];

import { lab, check, round, seq } from "./common.mjs";
export default [
  lab(
    74,
    "Why do process, cgroup and host totals differ?",
    "Model memory readings with scope: collector RSS is editable MiB, sibling process RSS 100 MiB, cgroup charged file cache 50 MiB. No shared accounting in this toy scenario. Host also contains 800 MiB outside the cgroup.",
    ["Collector RSS", 200, 50, 500, "MiB"],
    ["Scope", "Modeled memory (MiB)"],
    (n) => [
      ["Collector process", n],
      ["Cgroup", n + 150],
      ["Host", n + 950],
    ],
    ["Predict cgroup memory (MiB)", 1, 1],
    "Process RSS is not identical to cgroup charged memory, and host metrics include other workloads. Real cgroup accounting includes shared pages and kernel charges; do not add arbitrary RSS figures and call them exact charges.",
    check(
      "The application RSS is stable but cgroup memory.current increases. Which explanation is plausible?",
      [
        "Other cgroup charges (file cache, kernel memory, sibling processes); inspect memory.stat and scope.",
        "Correct; process RSS is one view.",
      ],
      [
        "The process certainly leaks.",
        "Different accounting boundaries do not establish a leak.",
      ],
      [
        "Host free memory equals container limit.",
        "Limits and availability differ.",
      ],
    ),
    {
      kind: "survey",
      note: "Read current process, host and cgroup metrics (read-only); scope and unavailable files are labelled.",
    },
  ),
  lab(
    75,
    "Is the task throttled or merely waiting for a CPU?",
    "Model a 100 ms cgroup CPU period, demand 90 CPU ms from one runnable thread. Editable quota in CPU ms; assume no competing tasks and quota refreshed each period. Throttled remainder=max(0,demand−quota).",
    ["CPU quota per period", 50, 10, 100, "CPU ms"],
    [
      "Period",
      "Demand (CPU ms)",
      "Executed (CPU ms)",
      "Throttled remainder (ms)",
    ],
    (n) => [
      [1, 90, Math.min(90, n), Math.max(0, 90 - n)],
      [2, 90, Math.min(90, n), Math.max(0, 90 - n)],
    ],
    ["Predict modeled throttled remainder (ms)", 0, 3],
    "A quota is a CPU-time budget over a period; throttling differs from normal runqueue delay. Actual multithreaded elapsed throttled time can not be inferred by subtracting CPU demand. Inspect cpu.max and cpu.stat plus scheduling evidence.",
    check(
      "A container has high latency despite idle host cores. What discriminates quota from host contention?",
      [
        "Read cgroup CPU quota/throttling deltas and per-task runnable delay over the same interval.",
        "Correct; idle host cores do not cancel cgroup limits.",
      ],
      [
        "Assume the host scheduler is broken.",
        "A configured quota may be operative.",
      ],
      ["Change global CPU settings.", "Start with read-only measurements."],
    ),
    {
      kind: "survey",
      note: "Inspect cgroup v2 cpu.max/cpu.stat if visible. This runner does not modify quota or host settings.",
    },
  ),
  lab(
    76,
    "What signal distinguishes a budget from memory pressure?",
    "Model live demand 120 MiB, editable memory budget. Each tick uses the whole live set; simplified pressure proxy is unmet bytes. No swap or host OOM is modeled.",
    ["Memory budget", 96, 32, 200, "MiB"],
    ["Budget", "Live demand (MiB)", "Budget (MiB)", "Unmet demand (MiB)"],
    (n) => [
      ["Unconstrained", 120, 200, 0],
      ["Chosen", 120, n, Math.max(0, 120 - n)],
    ],
    ["Predict unmet demand (MiB)", 1, 3],
    "A budget limits available resources; pressure describes stalls due to contention/reclaim, not just high occupancy. Read memory.current, memory.events, PSI and fault/reclaim counters at bounded work; never exhaust a shared host.",
    check(
      "An allocation reaches the memory.max budget and latency rises. Which observations distinguish reclaim and outright failures?",
      [
        "Inspect memory.events, pressure, reclaim/fault counters and errors at matched work.",
        "Correct; distinguish stalls from failed work.",
      ],
      ["Force OOM repeatedly on host.", "Unnecessary and unsafe."],
      ["Treat every resident byte as a stall.", "Occupancy is not delay."],
    ),
    {
      kind: "survey",
      note: "Read budget and pressure files only; no cgroup changes or high-pressure allocation.",
    },
  ),
  lab(
    77,
    "Can one competing demand isolate a shared bottleneck?",
    "Model 10 storage service units per tick shared by collector and competitor. Collector demand 8; competitor consumes editable units first. Other resources are fixed; no fairness claim.",
    ["Competing storage demand", 5, 0, 10, "units/tick"],
    ["Scenario", "Collector demand", "Collector served", "Unserved"],
    (n) => [
      ["Isolated", 8, 8, 0],
      ["Shared", 8, Math.min(8, 10 - n), 8 - Math.min(8, 10 - n)],
    ],
    ["Predict shared unserved units", 1, 3],
    "Perturb one resource at a time while preserving workload and safety. Real sharing policies differ; isolate the competitor type, record both progress streams and test the predicted resource queue.",
    check(
      "A co-located benchmark consumes CPU, memory and storage simultaneously. What conclusion can you defend?",
      [
        "Only that that combined workload affected the service; separate one demand at a time for attribution.",
        "Correct; the intervention is confounded.",
      ],
      ["It proves only disk saturation.", "Several resources changed."],
      ["Increase all demands further.", "Not a discriminating, bounded test."],
    ),
  ),
  lab(
    78,
    "Which scheduling delay can a guest expose?",
    "Model a virtual CPU scheduled 70 ms of a 100 ms elapsed interval, editable execution time inside guest ≤70. Host withholds 30 ms; guest sees own CPU and scheduler activity, host scheduling separate. This is illustrative accounting, not hypervisor instrumentation.",
    ["Guest on-CPU", 50, 0, 70, "ms"],
    [
      "Interval",
      "Elapsed (ms)",
      "Guest CPU (ms)",
      "Guest non-CPU in scheduled window (ms)",
      "Host withheld (ms)",
    ],
    (n) => [["Model guest", 100, n, 70 - n, 30]],
    ["Predict guest non-CPU in scheduled window", 0, 3],
    "Guest clocks and accounting may expose steal time depending on virtualization and configuration; not every host delay is visible. Compare guest and host data where authorized and available, and state observation limits.",
    check(
      "A VM’s wall latency grows while guest CPU count is stable. Which observation distinguishes host scheduling from a guest lock?",
      [
        "Inspect available steal/host scheduling and guest lock/runnable evidence; explicitly mark unavailable host evidence.",
        "Correct; the guest alone may not identify cause.",
      ],
      ["Host must be compromised.", "No such evidence."],
      ["Treat virtual elapsed time as instructions.", "Different quantities."],
    ),
  ),
  lab(
    79,
    "What is the highest offered load meeting the target?",
    "Model capacity 10 records/s; offered n. If n≤10, all succeed with modeled p99=10 ms; if n>10, excess rejected (same p99 for successes). Target p99≤20 ms and loss≤2%. This is an admission model.",
    ["Offered rate", 12, 1, 20, "records/s"],
    [
      "Offered (/s)",
      "Success (/s)",
      "Loss (%)",
      "p99 (ms)",
      "Meets target (1=yes)",
    ],
    (n) => [
      [
        n,
        Math.min(n, 10),
        round((100 * Math.max(0, n - 10)) / n),
        10,
        n <= 10 ? 1 : 0,
      ],
      [10, 10, 0, 10, 1],
    ],
    ["Predict chosen loss percentage", 0, 2],
    "Capacity is load meeting the complete service target, not the peak throughput point. Sweep offered load, keep work mix and interval constant, and record errors and tail. Native queue growth may appear before outright loss.",
    check(
      "At 1000/s p99 meets target but 10% requests are rejected. Do you claim capacity 1000/s?",
      [
        "No if allowed loss is lower; identify highest load satisfying every clause.",
        "Correct; a throughput plateau alone is insufficient.",
      ],
      ["Yes, only p99 matters.", "Loss is a separate requirement."],
      [
        "Count rejected requests as successful.",
        "That violates the denominator.",
      ],
    ),
  ),
  lab(
    80,
    "How much does one successful record cost?",
    "Model a fixed one-hour interval. Plan A charges 100 cost units and completes 8000 records. Plan B charges editable cost units, completes 10000 records, assumed equal service quality. Cost per thousand successes.",
    ["Plan B cost per hour", 140, 20, 300, "cost units"],
    ["Plan", "Cost/hour", "Successful records", "Cost per 1000 successes"],
    (n) => [
      ["A", 100, 8000, 12.5],
      ["B", n, 10000, n / 10],
    ],
    ["Predict B cost per 1000 successes", 1, 3],
    "Normalize price by successful work over comparable intervals and quality. Include provisioning, idle capacity and relevant external charges. Values here are fictional units, not current cloud prices or actual purchases.",
    check(
      "A cheaper instance drops 20% and fails the target. Which claim is valid?",
      [
        "It may cost less per hour but is not an equivalent service-quality comparison.",
        "Correct; include success and target compliance.",
      ],
      ["Always select lowest hourly price.", "Useful work and quality matter."],
      [
        "Include failed requests as successes.",
        "That biases cost per success.",
      ],
    ),
  ),
  lab(
    81,
    "Why might a second instance help more than workers?",
    "Model offered 18 records/s, each worker handles 4/s, each instance has private output capacity 10/s, both share global storage 15/s. Compare editable workers on one instance versus two instances with same total workers split as evenly as possible.",
    ["Total workers", 6, 2, 20, "workers"],
    [
      "Topology",
      "Worker capacity (/s)",
      "Instance output capacity (/s)",
      "Shared cap (/s)",
      "Completion rate (/s)",
    ],
    (n) => [
      ["One", 4 * n, 10, 15, Math.min(18, 4 * n, 10, 15)],
      [
        "Two",
        4 * n,
        20,
        15,
        Math.min(18, 4 * Math.floor(n / 2), 10) +
          Math.min(
            4 * Math.ceil(n / 2),
            10,
            Math.max(0, 15 - Math.min(4 * Math.floor(n / 2), 10)),
          ),
      ],
    ],
    ["Predict two-instance completion rate", 1, 4],
    "Scale-up and scale-out change different bottlenecks. Shared storage still caps the aggregate; distributing workers may relieve a private limit. Keep aggregate offered work and quality fixed; verify balance between instances.",
    check(
      "Two instances gain throughput until storage saturates. What next test?",
      [
        "Measure shared storage queue and compare a controlled output-path change at matched offered load.",
        "Correct; further instances cannot exceed the observed shared limit.",
      ],
      [
        "Assume each instance delivers its isolated maximum.",
        "Shared resources limit aggregate.",
      ],
      ["Double offered work on each.", "That changes total load."],
    ),
  ),
  lab(
    82,
    "How much reserve lets the system recover?",
    "Incident: a burst coincides with reduced capacity. Model five 1 s intervals, arrivals [8,16,16,8,8], capacities [n,n,5,n,n] with editable normal capacity. Queue starts empty; no loss or time within slot modeled.",
    ["Normal capacity", 12, 8, 24, "records/s"],
    ["Interval", "Arrivals", "Capacity", "Completed", "End backlog"],
    (n) => {
      let q = 0;
      return [8, 16, 16, 8, 8].map((a, i) => {
        let c = i === 2 ? 5 : n;
        q += a;
        let x = Math.min(q, c);
        q -= x;
        return [i + 1, a, c, x, q];
      });
    },
    ["Predict backlog after interval 5", 4, 4],
    "Headroom lets a service absorb bursts and recover after capacity loss. Compute backlog and recovery time under the same arrivals; reserve is not an arbitrary CPU percentage. Evaluate target compliance and failure cases.",
    check(
      "Incident: burst clears only after normal arrivals stop. Hypotheses: insufficient reserve or an ongoing reduced resource. Which test?",
      [
        "Replay identical arrivals with measured capacity restored, track queue drain and confirm resource recovery.",
        "Correct; queue slope discriminates restored vs still constrained.",
      ],
      [
        "Count only successful requests after recovery.",
        "That hides the burst impact.",
      ],
      [
        "Add unrelated memory without observing capacity.",
        "No diagnosis supports that intervention.",
      ],
    ),
  ),
];

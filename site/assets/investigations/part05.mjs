import { lab, check, round, seq, queue } from "./common.mjs";
export default [
  lab(
    34,
    "Did the call actually cross into the kernel?",
    "Model 1000 reads of a time value. A local library/vDSO path costs 15 logical ns per read; an actual kernel entry adds editable overhead. This is a teaching cost model, not system-call latency evidence.",
    ["Kernel entry overhead", 100, 0, 500, "logical ns"],
    ["Path", "Calls", "Model kernel entries", "Total (ns)"],
    (n) => [
      ["Local", 1000, 0, 15000],
      ["System call", 1000, 1000, 1000 * (15 + n)],
    ],
    ["Predict syscall total (ns)", 1, 3],
    "A library API can execute entirely in userspace; even clock_gettime may use vDSO. Compare the actual syscall path, not API names; verify return values and clocks.",
    check(
      "strace shows no syscall for a successful clock_gettime call. What explanation fits?",
      [
        "A vDSO or userspace path; compare against an explicit syscall and inspect the target.",
        "Correct; absence of syscall is not failure.",
      ],
      ["The function did nothing.", "It can return a valid userspace result."],
      [
        "Every library call incurs a context switch.",
        "Kernel entry and task switching are distinct.",
      ],
    ),
    {
      kind: "syscall",
      note: "Compare actual explicit clock_gettime syscall and library clock_gettime, check monotonic values and successful call counts; library path may use vDSO.",
    },
  ),
  lab(
    35,
    "How long was the task runnable before running?",
    "Interpret model scheduler events: task T wakes at 2 ms, another task continues until the editable scheduled time, T executes for 3 ms. Model assumes wake makes T runnable immediately.",
    ["Scheduled time", 7, 2, 20, "logical ms"],
    ["Event", "Timestamp (ms)", "Runnable delay (ms)"],
    (n) => [
      ["Wake", 2, 0],
      ["Switch to T", n, n - 2],
      ["Switch away", n + 3, n - 2],
    ],
    ["Predict wake-to-run delay (ms)", 1, 2],
    "Wake-up to sched_switch-in measures runnable delay, not time blocked before wake. Correlate events for the same task, handle migrations and missing events, check clock domain.",
    check(
      "A task blocks at 1, wakes at 9, runs at 12. How much runnable delay?",
      [
        "3 ms, from wake to scheduled execution.",
        "Correct; 8 ms preceded wake.",
      ],
      ["11 ms runnable.", "That includes the blocked interval."],
      ["8 ms CPU time.", "Blocked time is not CPU time."],
    ),
  ),
  lab(
    36,
    "Where is a handoff round trip spent?",
    "One model request signals another thread at t=0. Signal/wakeup costs 1 ms; dispatch wait is editable; worker executes 2 ms and reply costs 1 ms. No overlap in this path.",
    ["Dispatch delay", 4, 0, 20, "logical ms"],
    ["Stage", "Start (ms)", "End (ms)", "Duration (ms)"],
    (n) => [
      ["Signal", 0, 1, 1],
      ["Runnable wait", 1, 1 + n, n],
      ["Worker", 1 + n, 3 + n, 2],
      ["Reply", 3 + n, 4 + n, 1],
      ["Round trip", 0, n + 4, n + 4],
    ],
    ["Predict round trip (ms)", 4, 3],
    "A handoff includes signal, scheduling and actual execution. Measuring only total round trip cannot separate them; timestamp boundaries using one monotonic clock.",
    check(
      "Handoff latency doubles but worker execution duration is unchanged. What would distinguish signaling from runnable wait?",
      [
        "Record signaled, wake and scheduled events on the same clock.",
        "Correct; boundaries separate the two.",
      ],
      [
        "Time only the worker function again.",
        "That excludes the suspected intervals.",
      ],
      [
        "Double threads immediately.",
        "That may increase scheduling contention.",
      ],
    ),
    {
      kind: "queue",
      note: "Inspect producer arrival and native worker start; this workload measures combined dispatch delay, not wake-to-run separately.",
    },
  ),
  lab(
    37,
    "Which event made a blocked task eligible again?",
    "Model timeline: worker begins at 0, blocks for a completion at 2, receives completion at editable t, runs at t+2 and finishes at t+3. Model assumes exactly one wake and no competing causal events.",
    ["Completion timestamp", 10, 2, 30, "logical ms"],
    ["State", "Start (ms)", "End (ms)", "Duration (ms)"],
    (n) => [
      ["Running", 0, 2, 2],
      ["Blocked", 2, n, n - 2],
      ["Runnable", n, n + 2, 2],
      ["Running", n + 2, n + 3, 1],
    ],
    ["Predict blocked duration (ms)", 1, 3],
    "A blocked task is not runnable until its wait condition is satisfied. Trace the wait site, relevant completion/waker and scheduled execution; a wake alone does not prove the cause if multiple events can wake a task.",
    check(
      "A thread sleeps in a condition wait; it is signaled but condition is still false. What should you inspect?",
      [
        "The protected predicate and wake source; condition waits must recheck the predicate.",
        "Correct; wake does not guarantee progress.",
      ],
      [
        "Treat every wake as useful completion.",
        "Spurious or non-progress wakes are possible.",
      ],
      [
        "Count sleep as execution.",
        "The scheduler may not run the task during sleep.",
      ],
    ),
    {
      kind: "queue",
      note: "The C queue uses a mutex/condition variable; source shows the predicate. Archive contains arrival/start/finish, not scheduler wake events.",
    },
  ),
  lab(
    38,
    "Can independent counters contend through one cache line?",
    "Model two cores alternately updating separate counters. If distance between counter starts is less than 64 bytes (first aligned at 0), a single shared line moves between cores on each change of ownership. 64 updates total, initial line unowned. Ignore protocol details.",
    ["Counter spacing", 8, 8, 128, "bytes"],
    ["Placement", "Updates", "Model inter-core transfers"],
    (n) => [
      ["Adjacent", 64, 63],
      ["Chosen spacing", 64, n < 64 ? 63 : 0],
    ],
    ["Predict transfers for chosen spacing", 1, 2],
    "False sharing arises when independent writes occupy one coherency granule. Padding may remove ownership traffic without changing useful work. Verify actual addresses, line size, thread placement and atomics.",
    check(
      "Padded counters are not faster on a single-core host. What is justified?",
      [
        "The experiment cannot exercise inter-core sharing there; verify physical placement and cores.",
        "Correct; the model assumes two cores.",
      ],
      [
        "False sharing is impossible on all CPUs.",
        "The host does not test the mechanism.",
      ],
      ["Use racy non-atomic counters.", "That can invalidate the program."],
    ),
    {
      kind: "threads",
      note: "Compare per-thread CPU and elapsed time; false sharing requires a dedicated padded-counter experiment and topology verification.",
    },
  ),
  lab(
    39,
    "What cost is associated with a correct publication strategy?",
    "A teaching model sends 64 records between producer and consumer with correct release/acquire publication after each batch. Each publication counts two atomic operations, one release and one acquire, excluding polling. Batch size is editable; a partial final batch still publishes.",
    ["Records per publication", 8, 1, 64, "records"],
    ["Strategy", "Records", "Publications", "Model atomic operations"],
    (n) => [
      ["One-by-one", 64, 64, 128],
      ["Batched", 64, Math.ceil(64 / n), 2 * Math.ceil(64 / n)],
    ],
    ["Predict batched atomic operations", 1, 3],
    "Correct synchronization establishes a happens-before relationship; relaxed publication of ordinary shared data is not interchangeable. Batching amortizes synchronization but can add waiting. Actual atomic cost depends on architecture, contention and compiler.",
    check(
      "Removing acquire makes one x86 run faster and output appears correct. Is that adequate evidence?",
      [
        "No; establish C memory-model correctness and verify all outputs before comparing speed.",
        "Correct; a single observed run does not establish synchronization.",
      ],
      [
        "Yes, tests passing prove the data race safe.",
        "Tests do not eliminate undefined behavior.",
      ],
      [
        "All atomics are sequentially consistent.",
        "Memory orders have distinct guarantees.",
      ],
    ),
    {
      kind: "threads",
      note: "Run the safe POSIX workload; no racy variant is provided.",
    },
  ),
  lab(
    40,
    "What happens as the critical section lengthens?",
    "Four threads arrive together at t=0 and enter one FIFO lock for editable duration. No work outside the lock; no scheduler delays. Wait for thread k is k times lock-held duration.",
    ["Critical section", 3, 1, 20, "logical ms"],
    ["Thread", "Lock acquired (ms)", "Released (ms)", "Wait (ms)"],
    (n) => seq(4).map((i) => [i + 1, i * n, (i + 1) * n, i * n]),
    ["Predict thread 4 wait (ms)", 3, 3],
    "Longer critical sections serialize more work and can amplify waiting. Measuring mutex wait plus hold intervals distinguishes contention from slow protected work; real locks need not be FIFO.",
    check(
      "Wait increases while critical section duration is stable. What next?",
      [
        "Measure contender count, acquisition events and scheduling; test fewer contenders at matched offered work.",
        "Correct; queue occupancy can change independently of holds.",
      ],
      ["Assume lock implementation changed.", "No such evidence."],
      [
        "Remove the lock regardless of correctness.",
        "Synchronization semantics must remain correct.",
      ],
    ),
  ),
  lab(
    41,
    "Can interrupt activity line up with application delay?",
    "Model 10 ms observation slots with steady 4 ms baseline request latency. In slots with n interrupt-related CPU ms the application is delayed by n ms. This is deliberately constructed correlation, not measured causality.",
    ["Interrupt CPU per affected slot", 3, 0, 6, "logical ms"],
    ["Slot", "Interrupt CPU (ms)", "Application latency (ms)"],
    (n) => seq(6).map((i) => [i + 1, i % 2 ? n : 0, 4 + (i % 2 ? n : 0)]),
    ["Predict affected slot latency (ms)", 1, 2],
    "Interrupt handling may consume CPU on the same core as application work. Real counters show activity, not necessarily time or causality; align timestamps, CPU affinity and workload. Try an intervention with matched load.",
    check(
      "Interrupt counts rise with network load and latency. Which competing explanation remains?",
      [
        "Greater offered demand itself could create queueing; measure CPU/queue intervals and isolate load.",
        "Correct; correlation alone is insufficient.",
      ],
      ["Interrupts must be malicious.", "No such evidence follows."],
      [
        "Every interrupt costs exactly 1 ms.",
        "Counts do not measure duration.",
      ],
    ),
  ),
  lab(
    42,
    "Why does adding workers stop helping?",
    "Incident: four workers improved throughput, eight did not as expected. Model a fixed workload with serial fraction 25%, rest perfectly parallel; no extra overhead. Time relative to one worker = 0.25 + 0.75/n.",
    ["Workers", 4, 1, 32, "workers"],
    ["Workers", "Relative time", "Speedup"],
    (n) => [
      [1, 1, 1],
      [n, round(0.25 + 0.75 / n), round(1 / (0.25 + 0.75 / n))],
      [32, round(0.25 + 0.75 / 32), round(1 / (0.25 + 0.75 / 32))],
    ],
    ["Predict chosen-worker modeled speedup", 1, 2],
    "Amdahl’s law models a fixed amount of work, not unlimited arrivals. Serial work bounds ideal speedup; actual contention and resource saturation can be worse. Compare measured throughput for matched work and worker counts.",
    check(
      "Incident: throughput plateaus. Hypotheses: serial lock or saturated storage. Which evidence distinguishes?",
      [
        "Measure lock wait/hold and device queue throughput as workers rise at fixed workload.",
        "Correct; the bottleneck predicts different growing queues.",
      ],
      [
        "Fit Amdahl exactly and declare the lock guilty.",
        "A fitted curve does not identify a mechanism.",
      ],
      [
        "Raise offered load with each worker count.",
        "That confounds capacity and demand.",
      ],
    ),
    {
      kind: "threads",
      note: "Use independent thread CPU/elapsed observations; fixed workload scaling requires a controlled worker sweep.",
    },
  ),
];

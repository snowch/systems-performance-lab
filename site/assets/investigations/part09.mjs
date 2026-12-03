import { lab, check, round, seq, queue } from "./common.mjs";
export default [
  lab(
    66,
    "What exactly is one unit of work?",
    "Model a 100-record mix: editable number large records of 4096 B, remaining small records of 128 B. Each must produce a correct acknowledgement. All arrive evenly over 10 s; no errors in this model.",
    ["Large records", 25, 0, 100, "records"],
    ["Class", "Records", "Payload bytes", "Arrivals (/s)"],
    (n) => [
      ["Small", 100 - n, 128 * (100 - n), (100 - n) / 10],
      ["Large", n, 4096 * n, n / 10],
      ["Total", 100, 128 * (100 - n) + 4096 * n, 10],
    ],
    ["Predict total payload bytes", 2, 2],
    "A workload specifies mix, distribution, arrival pattern, data and success conditions. Records/s alone cannot compare different sizes or processing requirements. Preserve an input manifest and completion denominator.",
    check(
      "A new run doubles records/s after reducing all record sizes. Is the service faster for the original workload?",
      [
        "Not established; replay the original mix and success contract.",
        "Correct; useful work changed.",
      ],
      ["Yes, records/s is always comparable.", "Record complexity varies."],
      [
        "Compare only median payload size.",
        "The distribution and arrivals matter.",
      ],
    ),
  ),
  lab(
    67,
    "Where can unnecessary copying be removed?",
    "Model 100 successful 1024 B records. A baseline copies payload three times; edited path uses n full copies. Count copied bytes, not physical bus transactions; checksum and output bytes remain equal.",
    ["Full copies per record", 1, 0, 5, "copies"],
    [
      "Path",
      "Successful records",
      "Payload B/record",
      "Copied bytes",
      "Copied B/success",
    ],
    (n) => [
      ["Baseline", 100, 1024, 307200, 3072],
      ["Edited", 100, 1024, 102400 * n, 1024 * n],
    ],
    ["Predict edited copied bytes", 1, 3],
    "Avoiding a copy reduces logical bytes moved only if semantics remain correct (ownership, lifetime and output). Actual memory traffic can differ due to cache and write policies; instrument copy sites.",
    check(
      "A zero-copy variant passes pointers to temporary storage and corrupts delayed requests. What next?",
      [
        "Fix lifetime/ownership and verify outputs before measuring.",
        "Correct; copied bytes are only useful if required behavior holds.",
      ],
      ["Accept corruption for speed.", "Success conditions changed."],
      [
        "Report zero memory traffic.",
        "Logical copies and memory traffic differ.",
      ],
    ),
    {
      kind: "cpu",
      note: "CPU checksum probe isolates portable output; actual copy savings need matched copy-path instrumentation.",
    },
  ),
  lab(
    68,
    "Can retained memory rise while allocation churn falls?",
    "Model 100 sequential requests each needing a 256 B scratch buffer. Strategy A allocates/frees each request. Pool retains editable slots at 256 B; after pool initialization, requests reuse slots. Peak live demand one slot.",
    ["Retained pool slots", 8, 1, 64, "slots"],
    ["Strategy", "Allocations", "Frees during window", "Retained bytes"],
    (n) => [
      ["Per request", 100, 100, 0],
      ["Pool", n, 0, 256 * n],
    ],
    ["Predict pool retained bytes", 1, 3],
    "Allocation count, retained memory and live demand differ. A pool may reduce churn but raise retained RSS; distinguish allocator retention from leaked live objects. Real allocation overhead and fragmentation require measurement.",
    check(
      "RSS rises after introducing a pool, then stabilizes despite requests completing. What evidence distinguishes retention from leak?",
      [
        "Track live objects/bytes, pool occupancy and RSS over repeated equal load.",
        "Correct; stable retained capacity is plausible.",
      ],
      ["RSS proves a leak.", "RSS alone does not identify ownership."],
      ["Free all buffers while in use.", "That violates lifetime correctness."],
    ),
  ),
  lab(
    69,
    "Which batch size balances work and waiting?",
    "Eight records arrive 1 ms apart; processing one batch costs fixed 2 ms + 1 ms per record. Compare total modeled batch service for 8 records, and first full batch’s accumulation wait. No overlapping processing; final partial batch dispatched.",
    ["Batch records", 4, 1, 8, "records"],
    [
      "Batch size",
      "Batch count",
      "Total worker service (ms)",
      "First-item accumulation wait (ms)",
    ],
    (n) => [
      [1, 8, 24, 0],
      [n, Math.ceil(8 / n), 8 + 2 * Math.ceil(8 / n), n - 1],
    ],
    ["Predict total service at chosen batch size", 1, 2],
    "Batching amortizes fixed work but delays early items as the batch fills. Measure throughput and tail at same arrival stream; a timeout can bound accumulation delay but changes batch distribution.",
    check(
      "Batch 8 improves throughput but first-record wait breaches target. What should you test?",
      [
        "A smaller size or bounded flush timeout at matched arrivals and loss.",
        "Correct; evaluate both cost and quality.",
      ],
      ["Keep increasing batch size.", "That can worsen accumulation wait."],
      ["Exclude first records from p99.", "That changes the population."],
    ),
  ),
  lab(
    70,
    "When does a cached derived result pay off?",
    "100 model lookups, editable hit count. Miss computes for 8 logical cost units, hit costs 1; fixed cache maintenance 50 units. Cached results consume 32 B per entry, assume 10 entries, all invalidations correctly applied.",
    ["Cache hits", 70, 0, 100, "lookups"],
    ["Strategy", "Hits", "Cost (units)", "Retained B"],
    (n) => [
      ["No cache", 0, 800, 0],
      ["Cache", n, n + 8 * (100 - n) + 50, 320],
    ],
    ["Predict cache logical cost", 1, 2],
    "Caching trades recomputation for lookup, memory and invalidation. State key and freshness semantics. A high hit rate alone cannot prove latency improvement when maintenance or coherence dominates.",
    check(
      "A cache is fast but returns stale derived values after updates. What is the control?",
      [
        "Ensure invalidation and compare correct result versions before measuring.",
        "Correct; correctness constrains the performance comparison.",
      ],
      ["Count stale hits as successes.", "They fail the contract."],
      [
        "Disable updates in the experiment without labeling.",
        "That changes the workload.",
      ],
    ),
  ),
  lab(
    71,
    "How many workers are enough?",
    "Model arrivals 12 records/s, each worker can serve 4/s, shared output capacity 10/s. Over 5 seconds, start empty, no drops. Throughput=min(offered,4n,10); backlog accumulates upstream.",
    ["Worker count", 3, 1, 12, "workers"],
    ["Workers", "Completions (/s)", "Backlog after 5 s"],
    (n) => [
      [1, 4, 40],
      [n, Math.min(12, 4 * n, 10), 5 * (12 - Math.min(12, 4 * n, 10))],
      [12, 10, 10],
    ],
    ["Predict chosen backlog", 1, 2],
    "A throughput plateau may indicate shared output bottleneck, not a need for more workers. Track stage queues and resource saturation, not only total concurrency.",
    check(
      "Workers rise 3→6, completion rate stays 10/s and output queue grows. Which test?",
      [
        "Measure output capacity and test one change there at matched arrivals.",
        "Correct; extra workers do not improve the shared limit.",
      ],
      ["Add more workers indefinitely.", "No gain and more queueing."],
      [
        "Reduce arrival count and call comparison fair.",
        "Offered work differs.",
      ],
    ),
  ),
  lab(
    72,
    "Which reason dominates the slow requests?",
    "Illustrative 100 latency observations: 95 normal at 8 ms; 5 slow each with 40 ms added. Editable slow count is attributed to ready-queue wait, remainder to an internal delay, by construction. Both models have identical p99.",
    ["Queue-attributed slow requests", 3, 0, 5, "requests"],
    ["Reason", "Requests", "Latency (ms)", "Share of slow (%)"],
    (n) => [
      ["Normal", 95, 8, 0],
      ["Queue wait", n, 48, 20 * n],
      ["Internal wait", 5 - n, 48, 20 * (5 - n)],
    ],
    ["Predict internal wait share of slow (%)", 2, 3],
    "Decompose the tail by observed intervals and reasons while holding load/distribution fixed. An elapsed service interval alone may contain execution or blocking; use additional scheduler/I/O evidence. Same p99 can require different interventions.",
    check(
      "Two runs have equal p99, one slow group waits before dispatch and one inside work. What matters?",
      [
        "Compare partitions and next discriminating measurements, not only the aggregate percentile.",
        "Correct; fixes may target different mechanisms.",
      ],
      [
        "Apply identical worker increase to both.",
        "Internal wait may not improve.",
      ],
      ["Use only median.", "Median hides tail mechanism."],
    ),
  ),
  lab(
    73,
    "Did the fix survive held-out work?",
    "Incident: the collector was optimized for small inputs. Model 100 records where small work was reduced from 4 to 2 cost units, large records remain 20. Editable held-out large share. Compare same input before/after, no other change.",
    ["Held-out large records", 60, 0, 100, "records"],
    ["Run", "Large records", "Total cost (units)", "Large-record cost (units)"],
    (n) => [
      ["Before", n, 4 * (100 - n) + 20 * n, 20 * n],
      ["After", n, 2 * (100 - n) + 20 * n, 20 * n],
      ["Difference", n, 2 * (100 - n), 0],
    ],
    ["Predict held-out improvement (cost units)", 2, 2],
    "Validate against a held-out distribution with matched success conditions. Improvement can shrink or vanish when a different workload dominates; identify the new limiting resource rather than claiming universal speedup.",
    check(
      "Incident: benchmark speedup disappears on held-out data. Hypotheses: overfit optimization or changed bottleneck. Which observation?",
      [
        "Verify output/mix, partition time/cost by relevant work class and compare matching runs.",
        "Correct; a zero improvement is a legitimate result.",
      ],
      ["Discard held-out data.", "That hides generalization failure."],
      [
        "Claim the original speedup applies everywhere.",
        "Evidence is limited to its workload.",
      ],
    ),
  ),
];

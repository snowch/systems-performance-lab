import { lab, check, round, seq } from "./common.mjs";
export default [
  lab(
    43,
    "When does acknowledgement mean durable?",
    "A model record starts a buffered write at t=0, write returns at 1 ms; fsync completes at editable t. Assume fsync success and a storage stack honoring flushes. Compare acknowledgements at write return and after sync.",
    ["Sync completes", 8, 1, 30, "logical ms"],
    [
      "Policy",
      "Write return (ms)",
      "Sync return (ms)",
      "Ack (ms)",
      "Durability requested before ack (1=yes)",
    ],
    (n) => [
      ["Buffered ack", 1, n, 1, 0],
      ["After sync", 1, n, n, 1],
    ],
    ["Predict durable-policy ack time (ms)", 1, 3],
    "Write return makes data available to the kernel; it does not alone promise survival after power loss. Explicit successful durability operations and filesystem/device guarantees matter, including directory metadata where required.",
    check(
      "A logger returns success after write but loses recent records after power failure. What claim was invalid?",
      [
        "Write return was treated as durable acknowledgement without a successful durability contract.",
        "Correct; buffered writes can be lost.",
      ],
      [
        "Every buffered write is corrupt.",
        "Unflushed data can be valid until failure.",
      ],
      [
        "Increasing file size guarantees durability.",
        "Size does not set flush semantics.",
      ],
    ),
    {
      kind: "storage",
      note: "Observe actual write and fsync return boundaries on a disposable file.",
    },
  ),
  lab(
    44,
    "Why can access order change the cost of equal I/O?",
    "Model reading 100 blocks of 4096 B. Sequential access uses one setup of 10 logical ms; nonsequential access uses editable setup per block. Transfer cost is 0.1 ms/block; ignore real filesystem/cache behavior.",
    ["Random setup per block", 4, 0, 20, "logical ms"],
    ["Pattern", "Useful bytes", "Setup (ms)", "Transfer (ms)", "Total (ms)"],
    (n) => [
      ["Sequential", 409600, 10, 10, 20],
      ["Nonsequential", 409600, n * 100, 10, n * 100 + 10],
    ],
    ["Predict nonsequential time (ms)", 1, 4],
    "Matched bytes and block size are required before comparing access patterns. Device media, queues, page cache and seek behavior differ. Use bounded file-backed fio jobs only in a disposable directory, never raw devices.",
    check(
      "Random reads come from a cached file and sequential reads from a cold file. What is wrong?",
      [
        "Starting cache/device state differs; repeat with an explicit matched policy.",
        "Correct; compare actual bytes and I/O counters.",
      ],
      [
        "Random always slower, ignore cache.",
        "Storage access may be bypassed by cache.",
      ],
      [
        "Use a production disk raw device.",
        "Unnecessary and risky; use disposable files.",
      ],
    ),
    {
      kind: "storage",
      note: "Native probe uses bounded temporary file reads/writes; use fio only if present and on disposable files.",
    },
  ),
  lab(
    45,
    "When does queue depth increase tail without IOPS gain?",
    "Ideal device completes 1000 operations/s at capacity; each outstanding slot can supply 250 operations/s. At depth n, IOPS=min(1000,250n). Mean residence follows L/λ; illustrative p99 is twice mean by assumption, not a measured percentile.",
    ["Queue depth", 8, 1, 32, "operations"],
    ["Depth", "IOPS", "Mean residence (ms)", "Illustrative p99 (ms)"],
    (n) => [
      [1, 250, 4, 8],
      [
        n,
        Math.min(1000, 250 * n),
        round((1000 * n) / Math.min(1000, 250 * n)),
        round((2000 * n) / Math.min(1000, 250 * n)),
      ],
    ],
    ["Predict chosen IOPS", 1, 1],
    "After the capacity plateau, increasing outstanding work raises residence time in this steady-boundary model. Real p99 must be measured from raw request latencies; do not infer its value from mean residence.",
    check(
      "Depth 32 has the same throughput as depth 8 and higher measured p99. What is a reasonable next test?",
      [
        "Select lower depth at matched useful throughput and compare raw latency distribution.",
        "Correct; test reducing queued work.",
      ],
      [
        "Increase depth again without measurement.",
        "There is no observed throughput gain.",
      ],
      ["Infer p99 exactly from IOPS.", "Tail depends on the distribution."],
    ),
  ),
  lab(
    46,
    "Did the second read reach the device?",
    "A model file is 64 pages of 4096 bytes. First buffered pass fetches all pages from the device. Editable number remain resident at repeat; the rest must be fetched. Both passes return all bytes to the process.",
    ["Cached pages", 48, 0, 64, "pages"],
    ["Pass", "Process read bytes", "Device bytes", "Cache-served bytes"],
    (n) => [
      ["First", 262144, 262144, 0],
      ["Repeat", 262144, (64 - n) * 4096, n * 4096],
    ],
    ["Predict repeat device bytes", 1, 2],
    "Process logical bytes and physical device bytes are different. Page-cache state may make a second pass faster without changing storage device performance. Verify process/device counters and avoid global cache dropping.",
    check(
      "The repeat pass returns 1 MiB but device reads stay unchanged. Which explanation is plausible?",
      [
        "Data may be served from page cache; verify counter scope and cache conditions.",
        "Correct; process bytes need not be device I/O.",
      ],
      ["The process fabricated the file data.", "That does not follow."],
      [
        "The disk bandwidth is infinite.",
        "The device may not have served the read.",
      ],
    ),
    {
      kind: "storage",
      note: "Read a temporary file twice; process rchar/read_bytes counters are optional and device attribution is not claimed.",
    },
  ),
  lab(
    47,
    "Does direct I/O meet its alignment contract?",
    "Illustrative model accepts direct I/O only when buffer, offset and length align to an assumed 4096-byte requirement. Length is fixed 8192; buffer aligned; editable offset is multiples of 512. Buffered policy accepts these offsets. Actual alignment and support vary.",
    ["Offset sectors (512 B)", 1, 0, 16, "sectors"],
    ["Policy", "Offset (B)", "Length (B)", "Model accepted (1=yes)"],
    (n) => [
      ["Buffered", 512 * n, 8192, 1],
      ["Direct model", 512 * n, 8192, n % 8 === 0 ? 1 : 0],
    ],
    ["Predict direct-model accepted flag", 1, 3],
    "Direct I/O can bypass some caching but has filesystem- and device-specific requirements. Check return values, statx DIO alignment where available and matching useful bytes; unsupported is not slower or zero.",
    check(
      "O_DIRECT returns EINVAL for a buffer. What should you report?",
      [
        "Unsupported or alignment mismatch; check actual requirements before comparing.",
        "Correct; no successful direct run exists.",
      ],
      [
        "Count error as zero-latency successful IO.",
        "It did not complete useful work.",
      ],
      [
        "Retry on a raw production device.",
        "Use a supported disposable file instead.",
      ],
    ),
  ),
  lab(
    48,
    "How much metadata work follows file count?",
    "Model 120 telemetry records, each 128 bytes. Pack n records per file. Each file needs one create and one close; model ignores filesystem internals. Useful bytes stay fixed.",
    ["Records per file", 12, 1, 120, "records"],
    ["Layout", "Useful bytes", "Files", "Create+close operations"],
    (n) => [
      ["Individual", 15360, 120, 240],
      ["Packed", 15360, Math.ceil(120 / n), 2 * Math.ceil(120 / n)],
    ],
    ["Predict packed file count", 1, 2],
    "Packing can reduce file namespace and metadata operations while increasing update/recovery complexity. Real costs depend on filesystem, cache and durability policy.",
    check(
      "Packed files are faster but cannot recover individual records after partial writes. Is the comparison valid?",
      [
        "Not at matched required semantics; verify recovery and durability before comparing.",
        "Correct; useful work includes correctness.",
      ],
      ["Yes, only bytes matter.", "Required behavior differs."],
      [
        "Assume metadata operations are always slow.",
        "Measure rather than generalize.",
      ],
    ),
    {
      kind: "storage",
      note: "The bounded file probe uses a single disposable file; metadata comparison requires a matched small-file/packed variant.",
    },
  ),
  lab(
    49,
    "Which acknowledgements are covered by fsync?",
    "Model 12 records buffered, fsync after each editable group and after the final partial group. Under policy A acknowledge immediately at write return; policy B acknowledge after the corresponding successful sync. Assume failure just before first sync.",
    ["Records per fsync", 4, 1, 12, "records"],
    [
      "Policy",
      "Records",
      "Sync calls",
      "Acked before first sync",
      "Guaranteed covered before first sync",
    ],
    (n) => [
      ["Immediate", 12, Math.ceil(12 / n), n, 0],
      ["After sync", 12, Math.ceil(12 / n), 0, 0],
    ],
    ["Predict sync calls", 0, 2],
    "Batching sync reduces calls but changes delay and crash exposure. State acknowledgement contract and test at matched durability. A successful sync can cover a batch under applicable storage guarantees.",
    check(
      "A change reduces fsync frequency and improves latency but acknowledges unsynced records. What is the finding?",
      [
        "It changed durability semantics; compare with a matched policy or report the tradeoff explicitly.",
        "Correct; results are not directly interchangeable.",
      ],
      [
        "It proves storage is twice as fast.",
        "Changed synchronization work is the mechanism.",
      ],
      ["Write return guarantees persistence.", "Not generally true."],
    ),
    {
      kind: "storage",
      note: "Record actual fsync return and write times; default probe performs one final synchronization only.",
    },
  ),
  lab(
    50,
    "Can dirty pages accumulate before a foreground stall?",
    "Model dirty bytes in MiB: each interval writer dirties n MiB and background writer drains 4 MiB. If dirty exceeds 12 MiB, foreground is delayed and extra dirty bytes are drained to 12. Start clean. This is not Linux’s real writeback algorithm.",
    ["Write rate per slot", 7, 1, 16, "MiB"],
    [
      "Slot",
      "Before throttle (MiB)",
      "Foreground drained (MiB)",
      "After (MiB)",
    ],
    (n) => {
      let dirty = 0;
      return seq(6).map((i) => {
        let before = Math.max(0, dirty + n - 4),
          stall = Math.max(0, before - 12);
        dirty = before - stall;
        return [i + 1, before, stall, dirty];
      });
    },
    ["Predict sixth-slot dirty MiB", 5, 3],
    "Buffers absorb bursts only until writeback limits or capacity constrain progress. Look for dirty accumulation, writeback and foreground latency in aligned intervals; this toy threshold is not a Linux tunable recommendation.",
    check(
      "Latency spikes as dirty pages fall. Two explanations: foreground throttling or unrelated work. Which test helps?",
      [
        "Correlate writer stalls with dirty/writeback counters and matched offered writes.",
        "Correct; temporal correlation needs discriminating evidence.",
      ],
      ["Disable writeback globally.", "Unsafe and not necessary."],
      [
        "Assume falling dirty proves faster writes.",
        "Drain may be caused by throttling.",
      ],
    ),
  ),
  lab(
    51,
    "What changes when submission overlaps completion?",
    "Incident: a logger improves by switching submission API, but depth also doubled. Model eight requests, each 4 logical ms, with editable maximum concurrency. Submission cost ignored, completions run in parallel up to concurrency.",
    ["Concurrent submissions", 4, 1, 8, "requests"],
    ["Policy", "Requests", "Concurrency", "Logical total (ms)"],
    (n) => [
      ["Serial sync", 8, 1, 32],
      ["Async overlap", 8, n, 4 * Math.ceil(8 / n)],
    ],
    ["Predict overlapped total (ms)", 1, 3],
    "Compare synchronous workers and async submissions at matched concurrency, bytes and durability. This model isolates overlap, not io_uring overhead or kernel support. Feature and permissions probes are required.",
    check(
      "Incident: async is twice as fast at depth 8 versus sync depth 4. Hypotheses: submission overhead or concurrency. Which test?",
      [
        "Compare matched depth and durability, then CPU cost/latency at equal successful bytes.",
        "Correct; depth is a confounder.",
      ],
      ["Credit all improvement to API.", "Concurrency also changed."],
      [
        "Increase depth until queues grow without bound.",
        "Use bounded matched experiments.",
      ],
    ),
  ),
];

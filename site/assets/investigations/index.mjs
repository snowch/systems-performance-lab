import p1 from "./part01.mjs";
import p2 from "./part02.mjs";
import p3 from "./part03.mjs";
import p4 from "./part04.mjs";
import p5 from "./part05.mjs";
import p6 from "./part06.mjs";
import p7 from "./part07.mjs";
import p8 from "./part08.mjs";
import p9 from "./part09.mjs";
import p10 from "./part10.mjs";
import p11 from "./part11.mjs";
export const investigations = [
  ...p1,
  ...p2,
  ...p3,
  ...p4,
  ...p5,
  ...p6,
  ...p7,
  ...p8,
  ...p9,
  ...p10,
  ...p11,
];
export const byId = (id) => investigations.find((l) => l.id === id);
export const partFor = (id) =>
  [7, 15, 24, 33, 42, 51, 58, 65, 73, 82, 90].findIndex((last) => id <= last) +
  1;

// The native archive is a real related probe, not a substitute for each model's
// mechanism-specific measurement. Keep its limitations visible per chapter.
const extraNative = {
  4: [
    "queue",
    "Use actual raw latencies as a small-sample example; n=3 per run makes p99 the maximum.",
  ],
  5: [
    "queue",
    "Inspect measured queue-wait intervals from the finite FIFO; this is not a sustained two-stage saturation experiment.",
  ],
  6: [
    "threads",
    "Native thread CPU and wall time are scoped observations; no service resource attribution is inferred.",
  ],
  11: [
    "memory",
    "Compare bounded mapping, first touch and repeat read; the native timing is specific to its starting state.",
  ],
  12: [
    "cpu",
    "Repeat actual CPU samples; ordering is fixed, not counterbalanced, so use a separate A/B policy for causal comparison.",
  ],
  22: [
    "cpu",
    "Inspect actual disassembly; no branch-pattern performance comparison is claimed.",
  ],
  30: [
    "memory",
    "Actual mapped page size and page access/fault observations are recorded; no measured TLB events.",
  ],
  39: [
    "queue",
    "Correct mutex/condition-variable publication is implemented in the C FIFO source; this is not a memory-order performance comparison.",
  ],
  50: [
    "storage",
    "Actual write and fsync boundaries; dirty/writeback attribution still requires aligned system observations.",
  ],
  58: [
    "network",
    "Actual TCP loopback connection setup and repeated echo RTT are separate intervals; concurrent scaling is unverified.",
  ],
  66: [
    "checksum",
    "Recorded workload input and verified checksum make the work unit explicit.",
  ],
  68: [
    "memory",
    "Actual first-touch and repeat phase evidence; allocator retention/churn remains an extension.",
  ],
  69: [
    "queue",
    "Native FIFO shows arrival and start intervals; actual batching policy is not implemented in this probe.",
  ],
  73: [
    "cpu",
    "Verified equivalent work at a recorded input; use another input as a held-out run, not this archive as proof of a universal improvement.",
  ],
  77: [
    "cpu",
    "Baseline owned CPU workload; simultaneous competing demand is a separate controlled extension.",
  ],
  78: [
    "survey",
    "Guest-visible host/process/cgroup readings if run inside a VM; no host attribution is claimed.",
  ],
  79: [
    "queue",
    "Finite native FIFO timestamps, not a sustained service-target capacity measurement.",
  ],
  81: [
    "scale",
    "Actual fixed-work local scaling, not a two-instance cloud comparison.",
  ],
  82: [
    "queue",
    "Actual small burst-like FIFO input, not a fault-injection or reserve-capacity measurement.",
  ],
  3: [
    "queue",
    "Reconcile the actual three arrivals, checksums and acknowledgements across repetitions; no errors were injected.",
  ],
  7: [
    "queue",
    "Evaluate raw request latencies and exact sample count; the tiny archive cannot establish a production p99 target.",
  ],
  13: [
    "clock",
    "Use independent bracket observations to calculate spread; this archive is not a paired A/B experiment.",
  ],
  14: [
    "queue",
    "Compare scheduled input arrivals with actual producer timestamps; this harness is a bounded open-loop producer.",
  ],
  15: [
    "queue",
    "Check measured arrival/start/finish identities; a three-request transient does not satisfy steady-state assumptions.",
  ],
  21: [
    "cpu",
    "Compare serial and multiple accumulator sums; actual pipeline issue is not traced.",
  ],
  38: [
    "sharing",
    "Compare actual adjacent and padded atomic counters and spacing. Threads are not pinned; cache line size and placement must be confirmed.",
  ],
  40: [
    "lock",
    "Inspect measured acquisition wait and protected hold intervals separately for two threads.",
  ],
  42: [
    "scale",
    "Compare serial vs multiple workers for the same verified elements; thread creation overhead is included.",
  ],
  48: [
    "metadata",
    "Compare many individual files with packed records, exact bytes and output checked. No durability guarantee is claimed.",
  ],
  49: [
    "durability",
    "Compare one sync per record with grouped sync, verified bytes, and observed sync counts. Acknowledgement policy must still be specified.",
  ],
  59: [
    "survey",
    "Read actual scoped procfs and cgroup observations; this is not captured sysstat output.",
  ],
  67: [
    "copy",
    "Run equal output/checksum through source-level one-copy and three-copy paths; compiler may eliminate copies.",
  ],
  71: [
    "scale",
    "Run fixed verified work across one or several threads; it does not model the application output capacity.",
  ],
  72: [
    "queue",
    "Compute actual wait and elapsed service for each recorded request. The archive cannot identify all internal wait reasons.",
  ],
  83: [
    "cpu",
    "Actual equivalent-loop timings are available; the archive is not a request critical-path trace.",
  ],
  85: [
    "sharing",
    "Inspect padded and adjacent counter timings; no claim of false sharing without placement and cache evidence.",
  ],
  89: [
    "queue",
    "Inspect native arrival and backlog evidence for the tiny queue; admission control remains a logical model.",
  ],
};
for (const s of investigations)
  if (extraNative[s.id]) {
    const [kind, note] = extraNative[s.id];
    s.native = { kind, note };
  }

const pipelineNative = {
  3: [
    "pipeline-workers",
    "Reconcile offered, accepted/successful and rejected records; select 1 versus 2 recorded workers.",
  ],
  4: [
    "pipeline",
    "Compare recorded latency distributions at 1 and 2 ms output targets; each window has only 24 offered records, so p99 is a small-sample maximum.",
  ],
  5: [
    "pipeline",
    "Inspect actual ready and output stage waits and reconstructed queue peaks at fixed arrivals.",
  ],
  7: [
    "pipeline",
    "Compare actual successful latency and loss at immutable recorded inputs; the 24-request sample is not a production service-target test.",
  ],
  14: [
    "pipeline",
    "Compare scheduled arrivals to actual producer timestamps, including rejected records.",
  ],
  15: [
    "pipeline",
    "Reconcile actual boundary counts and integrated per-stage waits across a transient interval; do not assume stationarity.",
  ],
  71: [
    "pipeline-workers",
    "Compare recorded 1 and 2 worker configurations at fixed scheduled arrivals and output target; output stage may remain a shared bottleneck.",
  ],
  72: [
    "pipeline",
    "Partition actual pre-worker and pre-output waiting from worker and output elapsed service; no CPU attribution without CPU evidence.",
  ],
  79: [
    "pipeline",
    "Inspect actual p99/loss at fixed arrivals and alternative output target; this is not a full offered-load sweep.",
  ],
  89: [
    "pipeline-workers",
    "Count actual rejected records at bounded admission queue capacity and compare checked successes under changed worker count.",
  ],
  90: [
    "pipeline",
    "Native capstone: inspect ready/output queues and raw request boundaries at matching scheduled arrivals, then compare the independent 1 ms output intervention recording. Fixed run order means causal confirmation remains a controlled-repeat task.",
  ],
};
for (const s of investigations)
  if (pipelineNative[s.id]) {
    const [kind, note] = pipelineNative[s.id];
    s.native = { kind, note };
  }

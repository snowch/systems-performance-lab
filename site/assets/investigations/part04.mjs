import { lab, check, round, seq } from "./common.mjs";
export default [
  lab(
    25,
    "How many cache lines does a stride touch?",
    "A cold teaching cache has 64-byte lines and no eviction during 32 reads of one byte. Addresses start at zero and advance by editable byte stride. All runs read 32 useful bytes.",
    ["Byte stride", 16, 1, 128, "bytes"],
    ["Pattern", "Useful bytes", "Unique lines", "Line bytes fetched"],
    (n) => [
      ["Contiguous", 32, 1, 64],
      [
        "Stride",
        32,
        new Set(seq(32).map((i) => Math.floor((i * n) / 64))).size,
        64 * new Set(seq(32).map((i) => Math.floor((i * n) / 64))).size,
      ],
    ],
    ["Predict unique lines for stride", 1, 2],
    "Striding spreads equal useful work over more lines. This cold compulsory-fill count ignores eviction, prefetching, write policy and actual cache line size; verify target properties.",
    check(
      "A 64-byte stride is slower than stride 1 at the same lookup count. What other difference must be controlled?",
      [
        "Footprint and access order, then compare useful bytes and actual line size.",
        "Correct; larger footprint itself can cause misses.",
      ],
      [
        "Normalize by address range instead of useful work.",
        "That changes the question.",
      ],
      ["Assume every access misses in all cases.", "Cache state matters."],
    ),
    {
      kind: "memory",
      note: "Run bounded memory traversal; verify line size and access count before interpreting changes.",
    },
  ),
  lab(
    26,
    "When does a working set stop fitting?",
    "Model a fully associative cache holding eight lines, LRU replacement. Traverse n distinct lines in order twice. On a cyclic scan, all second-pass hits when n≤8, otherwise all miss. No prefetch or other traffic.",
    ["Working set", 12, 1, 32, "lines"],
    ["Pass", "Accesses", "Hits", "Misses"],
    (n) => [
      ["Cold", n, 0, n],
      ["Repeat", n, n <= 8 ? n : 0, n <= 8 ? 0 : n],
    ],
    ["Predict repeat-pass misses", 1, 3],
    "A footprint transition can suggest a capacity boundary; real caches have associativity, shared traffic, prefetch and multiple levels. Sweep enough sizes and compare repeat passes rather than claiming exact cache size from one knee.",
    check(
      "The knee shifts when another workload is active. Which explanation is plausible?",
      [
        "Shared cache capacity or contention; repeat with controlled competing workload.",
        "Correct; usable cache differs from nominal size.",
      ],
      ["Processor cache permanently shrank.", "That is unsupported."],
      ["Ignore the footprint.", "Working set is the controlled variable."],
    ),
    {
      kind: "memory",
      note: "Sweep bounded allocation sizes on the host; native time is not cache-miss classification.",
    },
  ),
  lab(
    27,
    "Can conflict misses occur below total capacity?",
    "Model eight cache lines total, set-associative LRU replacement. The request sequence accesses line addresses 0, 8, 0, 8, 0, 8. Both map to set 0 at any allowed associativity. The input is log₂(ways): 0, 1, 2, 3 selects 1, 2, 4, 8 ways with exactly eight total lines.",
    ["Associativity exponent", 0, 0, 3, "log₂(ways)"],
    ["Access", "Line address", "Hit (1=yes)", "Evicted line"],
    (n) => {
      n = 2 ** n;
      let cache = [];
      return [0, 8, 0, 8, 0, 8].map((a, i) => {
        let sets = Math.max(1, Math.floor(8 / n)),
          s = a % sets;
        let index = cache.findIndex((x) => x.a === a),
          hit = index >= 0;
        let ev = "—";
        if (hit) cache.splice(index, 1);
        else if (cache.filter((x) => x.s === s).length >= n) {
          let j = cache.findIndex((x) => x.s === s);
          ev = cache[j].a;
          cache.splice(j, 1);
        }
        cache.push({ a, s });
        return [i + 1, a, +hit, ev];
      });
    },
    ["Predict access 3 hit flag", 2, 2],
    "Two alternating lines conflict in a direct-mapped cache although total capacity is eight lines. Higher associativity may retain both; compulsory misses still occur on first touches. The model holds actual mapping visible.",
    check(
      "Two lines map to the same direct-mapped set and repeatedly evict each other. What miss category applies after the first touches?",
      [
        "Conflict misses if both fit in a fully associative cache of equal capacity.",
        "Correct; capacity alone is sufficient.",
      ],
      ["Compulsory misses forever.", "They have already been seen."],
      [
        "TLB misses by definition.",
        "Cache mapping and address translation are distinct.",
      ],
    ),
  ),
  lab(
    28,
    "Why can high bandwidth coexist with high latency?",
    "Model memory request latency 20 logical cycles and a peak of 2 requests per cycle. Complete 120 requests. A pointer chain allows one outstanding request; streaming allows editable independent outstanding requests. Ignore setup and tail.",
    ["Outstanding requests", 16, 1, 64, "requests"],
    ["Pattern", "Accesses", "Logical cycles", "Requests/cycle"],
    (n) => [
      ["Dependent", 120, 2400, 0.05],
      [
        "Independent",
        120,
        Math.ceil(120 / Math.min(2, n / 20)),
        round(120 / Math.ceil(120 / Math.min(2, n / 20))),
      ],
    ],
    ["Predict independent logical cycles", 1, 2],
    "Memory-level parallelism can hide latency up to a bandwidth limit. A pointer chain serializes address discovery; a stream permits overlap. Real prefetcher and memory-controller behavior are outside the model.",
    check(
      "Streaming throughput rises but pointer-chain latency is unchanged. Is that contradictory?",
      [
        "No; additional overlap improves throughput without reducing individual access latency.",
        "Correct; latency and bandwidth differ.",
      ],
      [
        "It proves the timer is wrong.",
        "The workloads test different properties.",
      ],
      [
        "Multiply bandwidth by clock rate to obtain latency.",
        "Units and dependencies do not support that.",
      ],
    ),
    {
      kind: "memory",
      note: "Compare a dependent index chain against an independent traversal with matching access counts.",
    },
  ),
  lab(
    29,
    "Does access order permit a next-line prefetch?",
    "Model a perfect one-line lookahead prefetch after each miss, no eviction except a one-entry prefetch buffer. Access n distinct cache lines sequentially or in reverse order. A forward next-line prefetch cannot help reverse access in this model.",
    ["Lines visited", 24, 2, 64, "lines"],
    ["Order", "Useful accesses", "Demand misses", "Prefetch hits"],
    (n) => [
      ["Forward", n, Math.ceil(n / 2), Math.floor(n / 2)],
      ["Reverse", n, n, 0],
    ],
    ["Predict forward demand misses", 0, 2],
    "The same footprint can have different predictability. Real prefetchers can recognize other strides and reverse streams; use shuffled order, verify useful work and compare demand misses if counters are supported.",
    check(
      "Random order is slower at the same footprint. Which evidence would strengthen a prefetch hypothesis?",
      [
        "Compare actual cache-miss and bandwidth events, verify access count/order, and test a controlled prefetch setting if supported.",
        "Correct; timing alone allows TLB or dependency explanations.",
      ],
      [
        "Claim all difference is prefetching.",
        "There may be competing explanations.",
      ],
      [
        "Increase the allocation only for random order.",
        "Footprint becomes a confounder.",
      ],
    ),
    {
      kind: "memory",
      note: "Compare access order in the same bounded allocation; native hardware events are optional.",
    },
  ),
  lab(
    30,
    "Does touching more pages change translation pressure?",
    "A teaching TLB has 8 fully associative entries. Each logical page contributes exactly one 64-byte useful record. Repeat a cyclic traversal of n pages; the data-cache model is unlimited so only translation capacity changes.",
    ["Distinct pages", 12, 1, 32, "pages"],
    ["Pass", "Useful records", "Distinct pages", "TLB misses"],
    (n) => [
      ["First", n, n, n],
      ["Repeat", n, n, n <= 8 ? 0 : n],
    ],
    ["Predict repeat TLB misses", 1, 3],
    "A cache line and a page address translation are different resources. Controlling byte footprint while varying pages helps isolate translation pressure; real page size, huge pages, TLB levels and walks matter.",
    check(
      "The same number of bytes is spread over more pages and latency rises. What check helps?",
      [
        "Verify actual page size and compare translation events at matched data accesses.",
        "Correct; data-cache misses remain a competing explanation.",
      ],
      [
        "Call it memory bandwidth saturation.",
        "No bandwidth evidence was given.",
      ],
      [
        "Assume all pages are 4 KiB.",
        "Page size is target- and mapping-dependent.",
      ],
    ),
  ),
  lab(
    31,
    "Does allocation imply resident physical pages?",
    "Model lazy anonymous memory with n pages of 4096 bytes. Allocation reserves virtual address space; first writes materialize one page each and cause modeled minor faults; repeat writes reuse them. Ignore allocator metadata and huge-page behavior.",
    ["Pages", 16, 1, 64, "pages"],
    ["Phase", "Virtual bytes", "Model resident bytes", "New minor faults"],
    (n) => [
      ["Allocate", 4096 * n, 0, 0],
      ["First write", 4096 * n, 4096 * n, n],
      ["Repeat write", 4096 * n, 4096 * n, 0],
    ],
    ["Predict first-write minor faults", 1, 3],
    "Reserved virtual addresses do not imply residency. First touch can allocate/map pages. Native faults include other process activity; compare phase deltas and record page size, allocator and mapping policy.",
    check(
      "malloc appears fast but the first initialization is slow. Which experiment localizes cost?",
      [
        "Time allocation, first write and repeat pass separately; inspect fault and residency changes.",
        "Correct; separate phases before attributing.",
      ],
      ["Benchmark only malloc time.", "That omits work the application needs."],
      [
        "Assume every malloc is a syscall.",
        "Allocators may reuse existing memory.",
      ],
    ),
    {
      kind: "memory",
      note: "Record page faults around allocation and first/repeat touch in the native probe.",
    },
  ),
  lab(
    32,
    "What changes when the resident budget is smaller than the live set?",
    "Model a 64-page cyclic access pattern under an editable resident budget. If all fit, the repeat pass hits; otherwise every repeat access requires reclaim/refill under ideal LRU. Swap is not modeled and the native exercise is bounded.",
    ["Resident budget", 32, 8, 64, "pages"],
    ["Pass", "Live pages", "Resident budget", "Refills"],
    (n) => [
      ["Initial", 64, n, 64],
      ["Repeat", 64, n, n < 64 ? 64 : 0],
    ],
    ["Predict repeat refills", 1, 3],
    "Pressure is demand relative to available capacity; refills, reclaim, stalls and swap are distinct. A bounded actual experiment must check available memory and configured limits; never induce host OOM.",
    check(
      "Latency grows while RSS stays flat. Which observation distinguishes reuse from reclaim?",
      [
        "Measure reclaim/fault deltas, pressure signals and swap configuration together with latency.",
        "Correct; a flat footprint alone is insufficient.",
      ],
      ["Allocate until the host crashes.", "That is unnecessary and unsafe."],
      [
        "Assume no memory pressure because RSS is flat.",
        "RSS can stay at a budget while reclaim repeats.",
      ],
    ),
    {
      kind: "memory",
      note: "Observe available memory and fault deltas in a small bounded allocation; no pressure stress is performed.",
    },
  ),
  lab(
    33,
    "Can placement matter even at equal footprint?",
    "Incident: migrating a worker to a different socket increases latency. Model a NUMA machine with local access cost 10 ns and remote cost 20 ns; 100 accesses, editable percentage remote. This is a model, not any board’s measured cost.",
    ["Remote fraction", 50, 0, 100, "%"],
    ["Placement", "Local accesses", "Remote accesses", "Average (ns)"],
    (n) => [
      ["Local", 100, 0, 10],
      ["Mixed", 100 - n, n, round((100 - n) * 0.1 + n * 0.2)],
    ],
    ["Predict mixed average latency (ns)", 1, 3],
    "Memory placement and CPU affinity are separate. Validate NUMA topology, actual page placement and page size on a capable host; a single-node board cannot verify a remote-memory hypothesis.",
    check(
      "Incident: after migration latency rises. Hypotheses: remote placement or competing task. Which evidence discriminates?",
      [
        "Verify node/CPU placement and compare matched local/remote runs with background demand recorded.",
        "Correct; no NUMA claim on single-node hardware.",
      ],
      [
        "Assume every cache miss is remote.",
        "Cache absence does not establish location.",
      ],
      ["Change allocation size simultaneously.", "That confounds placement."],
    ),
  ),
];

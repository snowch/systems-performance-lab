// Primary technical references. Course explanations and data are original.
const posix = [
  "POSIX clock_gettime",
  "https://pubs.opengroup.org/onlinepubs/9799919799/functions/clock_gettime.html",
];
const perf = [
  "Linux perf event ABI",
  "https://man7.org/linux/man-pages/man2/perf_event_open.2.html",
];
const cgroup = [
  "Linux cgroup v2",
  "https://docs.kernel.org/admin-guide/cgroup-v2.html",
];
const pressure = [
  "Linux pressure stall information",
  "https://docs.kernel.org/accounting/psi.html",
];
const proc = ["Linux procfs", "https://docs.kernel.org/filesystems/proc.html"];
const ftrace = ["Linux ftrace", "https://docs.kernel.org/trace/ftrace.html"];
const tcp = [
  "TCP specification (RFC 9293)",
  "https://www.rfc-editor.org/rfc/rfc9293.html",
];
const fio = [
  "fio documentation",
  "https://fio.readthedocs.io/en/latest/fio_doc.html",
];
const fsync = [
  "Linux fsync(2)",
  "https://man7.org/linux/man-pages/man2/fsync.2.html",
];
const references = [
  [
    posix,
    [
      "Google SRE: monitoring distributed systems (named latency/traffic/errors/saturation method)",
      "https://sre.google/sre-book/monitoring-distributed-systems/",
    ],
    [
      "USE method (author’s description)",
      "https://www.brendangregg.com/usemethod.html",
    ],
  ],
  [
    posix,
    ["WebAssembly core specification", "https://www.w3.org/TR/wasm-core-2/"],
    [
      "Little, 1961: a proof of the queuing formula L=λW",
      "https://doi.org/10.1287/opre.9.3.383",
    ],
    [
      "Gil Tene: coordinated omission discussion",
      "https://www.youtube.com/watch?v=lJ8ydIuPFeU",
    ],
  ],
  [
    perf,
    [
      "GCC optimization options",
      "https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html",
    ],
    [
      "Linux CPU frequency scaling",
      "https://docs.kernel.org/admin-guide/pm/cpufreq.html",
    ],
  ],
  [
    [
      "Linux memory management concepts",
      "https://docs.kernel.org/admin-guide/mm/concepts.html",
    ],
    [
      "Linux NUMA memory policy",
      "https://docs.kernel.org/admin-guide/mm/numa_memory_policy.html",
    ],
    proc,
  ],
  [
    posix,
    [
      "POSIX pthread_cond_wait",
      "https://pubs.opengroup.org/onlinepubs/9799919799/functions/pthread_cond_wait.html",
    ],
    ["Amdahl 1967", "https://doi.org/10.1145/1465482.1465560"],
    ftrace,
  ],
  [
    fsync,
    fio,
    [
      "Linux open(2) and O_DIRECT",
      "https://man7.org/linux/man-pages/man2/open.2.html",
    ],
    [
      "io_uring documentation",
      "https://man7.org/linux/man-pages/man7/io_uring.7.html",
    ],
  ],
  [
    tcp,
    [
      "TCP congestion control RFC 5681",
      "https://www.rfc-editor.org/rfc/rfc5681.html",
    ],
    ["Linux tcp(7)", "https://man7.org/linux/man-pages/man7/tcp.7.html"],
  ],
  [
    perf,
    ftrace,
    [
      "bpftrace language reference",
      "https://bpftrace.org/docs/release_024/language",
    ],
    [
      "Flame graphs (author’s method)",
      "https://www.brendangregg.com/flamegraphs.html",
    ],
    proc,
  ],
  [
    posix,
    ["Linux malloc(3)", "https://man7.org/linux/man-pages/man3/malloc.3.html"],
    [
      "GCC optimization options",
      "https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html",
    ],
  ],
  [cgroup, pressure, proc],
  [
    proc,
    fsync,
    tcp,
    [
      "PostgreSQL EXPLAIN",
      "https://www.postgresql.org/docs/current/using-explain.html",
    ],
  ],
];
export function referenceList(part) {
  return references[part - 1] || [];
}

// Validate generic native probes separately from the Chapter 1 request-event schema.
export const probeInputs = Object.freeze({
  checksum: [32, 256, "records"],
  clock: [64, 256, "operations"],
  cpu: [64, 256, "records"],
  memory: [64, 256, "pages"],
  syscall: [256, 256, "calls"],
  threads: [64, 256, "records per thread"],
  lock: [64, 256, "increments per thread"],
  sharing: [64, 256, "512 increments per thread per unit"],
  scale: [4, 8, "workers"],
  copy: [64, 256, "records"],
  storage: [16, 256, "4096-byte blocks"],
  metadata: [16, 32, "128-byte records"],
  durability: [4, 32, "records per sync"],
  network: [64, 256, "bytes per message"],
  survey: [1, 1, "snapshot"],
  pipeline: [2, 8, "output service ms"],
  "pipeline-workers": [2, 8, "workers"],
});
// Required unit names are the v1 native probe contract, including optional null observations.
const requiredUnits = {
  checksum: {
    records: "count",
    checksum: "dimensionless checksum",
    elapsed_ns: "ns",
    thread_cpu_ns: "ns",
  },
  clock: {
    operations: "count",
    checksum: "dimensionless checksum",
    min_positive_step_ns: "ns",
    min_empty_bracket_ns: "ns",
    batch_ns: "ns",
  },
  copy: {
    records: "count",
    payload_bytes: "bytes",
    logical_triple_bytes: "bytes",
    logical_single_bytes: "bytes",
    checksum: "dimensionless checksum",
    triple_ns: "ns",
    single_ns: "ns",
  },
  cpu: {
    records: "count",
    elements: "count",
    checksum: "dimensionless checksum",
    dependent_ns: "ns",
    independent_ns: "ns",
    dependent_cpu_ns: "ns",
    independent_cpu_ns: "ns",
    cpu0_freq_khz: "kHz",
    max_thermal_millic: "millidegrees C",
  },
  durability: {
    records: "count",
    useful_bytes: "bytes",
    each_syncs: "count",
    group_syncs: "count",
    each_elapsed_ns: "ns",
    group_elapsed_ns: "ns",
    group_size: "count",
  },
  lock: {
    successful_increments: "count",
    wait_a_ns: "ns",
    hold_a_ns: "ns",
    wait_b_ns: "ns",
    hold_b_ns: "ns",
  },
  memory: {
    pages: "count",
    page_bytes: "bytes",
    mapped_bytes: "bytes",
    allocation_ns: "ns",
    first_write_ns: "ns",
    repeat_read_ns: "ns",
    allocation_minor_faults: "faults",
    first_minor_faults: "faults",
    repeat_minor_faults: "faults",
    useful_stride_reads: "count",
    stride1_ns: "ns",
    stride64_ns: "ns",
    page_checksum: "dimensionless checksum",
    stride1_checksum: "dimensionless checksum",
    stride64_checksum: "dimensionless checksum",
  },
  metadata: {
    records: "count",
    useful_bytes: "bytes",
    individual_files: "count",
    packed_files: "count",
    individual_write_ns: "ns",
    packed_write_ns: "ns",
    checksum: "dimensionless checksum",
  },
  network: {
    messages: "count",
    payload_bytes_each: "count",
    returned_bytes: "bytes",
    connect_ns: "ns",
    total_echo_ns: "ns",
    process_cpu_ns: "ns",
    rtt_01_ns: "ns",
    rtt_02_ns: "ns",
    rtt_03_ns: "ns",
    rtt_04_ns: "ns",
    rtt_05_ns: "ns",
    rtt_06_ns: "ns",
    rtt_07_ns: "ns",
    rtt_08_ns: "ns",
    rtt_09_ns: "ns",
    rtt_10_ns: "ns",
    rtt_11_ns: "ns",
    rtt_12_ns: "ns",
    rtt_13_ns: "ns",
    rtt_14_ns: "ns",
    rtt_15_ns: "ns",
    rtt_16_ns: "ns",
  },
  pipeline: {
    offered: "count",
    successful: "count",
    rejected: "count",
    workers: "count",
    scheduled_interval_ns: "ns",
    worker_service_target_ns: "ns",
    output_service_target_ns: "ns",
    max_worker_wait_ns: "ns",
    max_output_wait_ns: "ns",
    max_latency_ns: "ns",
    sum_worker_wait_ns: "ns",
    sum_output_wait_ns: "ns",
    completed_checksum: "dimensionless checksum",
  },
  "pipeline-workers": {
    offered: "count",
    successful: "count",
    rejected: "count",
    workers: "count",
    scheduled_interval_ns: "ns",
    worker_service_target_ns: "ns",
    output_service_target_ns: "ns",
    max_worker_wait_ns: "ns",
    max_output_wait_ns: "ns",
    max_latency_ns: "ns",
    sum_worker_wait_ns: "ns",
    sum_output_wait_ns: "ns",
    completed_checksum: "dimensionless checksum",
  },
  scale: {
    workers: "count",
    elements: "count",
    checksum: "dimensionless checksum",
    serial_ns: "ns",
    parallel_ns: "ns",
  },
  sharing: {
    increments_per_thread: "count",
    adjacent_spacing_bytes: "bytes",
    padded_spacing_bytes: "bytes",
    adjacent_ns: "ns",
    padded_ns: "ns",
  },
  storage: {
    blocks: "count",
    useful_bytes: "bytes",
    write_return_ns: "ns",
    sync_return_ns: "ns",
    sync_interval_ns: "ns",
    first_read_ns: "ns",
    repeat_read_ns: "ns",
    shuffled_read_ns: "ns",
    first_process_read_bytes: "bytes",
    repeat_process_read_bytes: "bytes",
    checksum: "dimensionless checksum",
  },
  survey: {
    host_available_memory_bytes: "bytes",
    process_rss_bytes: "bytes",
    cgroup_memory_current_bytes: "bytes",
    cgroup_memory_max_bytes: "bytes",
    cgroup_memory_unlimited: "count",
    cgroup_cpu_quota_us: "\u00b5s",
    cgroup_cpu_period_us: "\u00b5s",
    cgroup_cpu_unlimited: "count",
    cgroup_memory_some_pressure_total_us: "\u00b5s",
    host_memory_some_pressure_total_us: "\u00b5s",
    cgroup_cpu_usage_us: "\u00b5s",
    cgroup_throttled_us: "\u00b5s",
    cgroup_throttle_count: "count",
    cgroup_oom_events: "count",
    process_minor_faults: "faults",
    process_major_faults: "faults",
    host_runnable_tasks: "count",
    logical_cpus: "count",
  },
  syscall: {
    calls: "count",
    library_success: "count",
    syscall_success: "count",
    library_ns: "ns",
    explicit_syscall_ns: "ns",
  },
  threads: {
    records_per_thread: "count",
    checksum: "dimensionless checksum",
    process_wall_ns: "ns",
    busy_wall_ns: "ns",
    busy_cpu_ns: "ns",
    sleeping_wall_ns: "ns",
    sleeping_cpu_ns: "ns",
  },
};
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const string = (v) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= 4000;
const int = (v, min = 0) => Number.isSafeInteger(v) && v >= min;
const revision = (v) =>
  typeof v === "string" && /^sha256:[a-f0-9]{64}$/.test(v);
const fail = (m) => {
  throw Error("Capture: " + m);
};
export function validateProbeCapture(c, expected) {
  if (!object(c) || c.schema_version !== 1 || c.format !== "native-probe-v1")
    fail("unsupported native probe schema");
  if (
    !["archived-native", "local-native"].includes(c.kind) ||
    c.workload !== "telemetry-native-probes-v1" ||
    !string(c.run_id)
  )
    fail("invalid identity");
  if (
    !Object.hasOwn(probeInputs, c.probe) ||
    (expected && c.probe !== expected)
  )
    fail("wrong probe for this lesson");
  const [initial, max, unit] = probeInputs[c.probe];
  if (
    !object(c.input) ||
    !int(c.input.value, 1) ||
    c.input.value > max ||
    c.input.unit !== unit
  )
    fail("invalid input or units");
  if (
    c.seed !== (c.probe === "storage" ? 173 : null) ||
    ![c.source_revision, c.collector_revision, c.support_revision].every(
      revision,
    ) ||
    !string(c.collected_at_utc) ||
    !Number.isFinite(Date.parse(c.collected_at_utc))
  )
    fail("invalid revisions, seed or date");
  if (
    !object(c.target) ||
    !["board", "cpu", "architecture", "os", "kernel"].every((k) =>
      string(c.target[k]),
    )
  )
    fail("target metadata missing");
  if (
    !object(c.compiler) ||
    !string(c.compiler.version) ||
    !Array.isArray(c.compiler.flags) ||
    !c.compiler.flags.every(string)
  )
    fail("compiler metadata missing");
  if (
    c.clock?.name !== "CLOCK_MONOTONIC" ||
    !int(c.clock.resolution_ns, 1) ||
    !string(c.clock.origin) ||
    !string(c.command) ||
    !object(c.tools)
  )
    fail("clock or command metadata missing");
  if (
    !object(c.capabilities) ||
    ![
      "event_counting",
      "event_sampling",
      "hardware_event_counting",
      "hardware_event_sampling",
    ].every(
      (k) =>
        ["available", "unavailable"].includes(c.capabilities[k]?.status) &&
        int(c.capabilities[k]?.exit_code),
    ) ||
    !["available", "unavailable"].includes(c.capabilities.trace_read) ||
    !int(c.capabilities.disk_free_bytes) ||
    !(
      c.capabilities.available_memory_bytes === null ||
      int(c.capabilities.available_memory_bytes)
    ) ||
    c.capabilities.monotonic_timer !== "available" ||
    c.capabilities.probe_execution !== "available"
  )
    fail("capability metadata missing");
  if (
    !Array.isArray(c.events) ||
    c.events.length > 128 ||
    !c.events.every(
      (e) =>
        object(e) &&
        string(e.name) &&
        string(e.unit) &&
        ["available", "unavailable", "not-measured", "multiplexed"].includes(
          e.status,
        ) &&
        (["unavailable", "not-measured"].includes(e.status)
          ? e.value === null
          : typeof e.value === "number" &&
            Number.isFinite(e.value) &&
            e.value >= 0) &&
        (e.status !== "multiplexed" ||
          (Number.isFinite(e.running_fraction) &&
            e.running_fraction > 0 &&
            e.running_fraction <= 1)),
    )
  )
    fail("invalid event states");
  if (
    !object(c.observations) ||
    Object.keys(c.observations).length > 16 ||
    !Object.values(c.observations).every(
      (o) =>
        object(o) &&
        ["available", "unavailable"].includes(o.status) &&
        typeof o.text === "string" &&
        o.text.length <= 20000 &&
        (o.status !== "unavailable" || o.text === ""),
    )
  )
    fail("invalid tool observations");
  if (
    !object(c.policy) ||
    !["warmup", "starting_state", "ordering", "normalisation"].every((k) =>
      string(c.policy[k]),
    ) ||
    !Array.isArray(c.errors) ||
    !c.errors.every(string) ||
    !Array.isArray(c.limitations) ||
    !c.limitations.every(string)
  )
    fail("reproduction policy missing");
  if (
    !object(c.units) ||
    !Object.keys(c.units).length ||
    Object.keys(c.units).length > 128 ||
    !Object.entries(c.units).every(
      ([k, v]) => /^[a-z0-9_]+$/.test(k) && string(v),
    )
  )
    fail("missing metric units");
  const keys = Object.keys(c.units);
  const required = requiredUnits[c.probe];
  if (
    keys.length !== Object.keys(required).length ||
    !Object.entries(required).every(([key, unit]) => c.units[key] === unit)
  )
    fail("metric names or units differ from the probe contract");

  if (
    !int(c.repetitions, 1) ||
    c.repetitions > 10 ||
    !Array.isArray(c.raw_samples) ||
    c.raw_samples.length !== c.repetitions
  )
    fail("repetition count");
  for (const [i, r] of c.raw_samples.entries()) {
    if (
      !object(r) ||
      r.index !== i + 1 ||
      !object(r.metrics) ||
      Object.keys(r.metrics).length !== keys.length ||
      !keys.every(
        (k) =>
          Object.hasOwn(r.metrics, k) &&
          (r.metrics[k] === null ||
            (Number.isSafeInteger(r.metrics[k]) && r.metrics[k] >= 0)),
      )
    )
      fail("invalid raw observation");
    const m = r.metrics,
      n = c.input.value;
    if (
      c.probe === "checksum" &&
      (m.records !== n ||
        m.checksum !==
          Array.from({ length: n }, (_, j) => j % 17).reduce(
            (a, b) => a + b,
            0,
          ))
    )
      fail("checksum does not match input");
    if (
      c.probe === "memory" &&
      (m.pages !== n ||
        m.page_checksum !== n ||
        m.mapped_bytes !== n * m.page_bytes)
    )
      fail("memory output mismatch");
    if (
      c.probe === "syscall" &&
      (m.calls !== n || m.library_success !== n || m.syscall_success !== n)
    )
      fail("syscall outcome mismatch");
    if (
      c.probe === "network" &&
      (m.messages !== 16 ||
        m.payload_bytes_each !== n ||
        m.returned_bytes !== 16 * n ||
        Array.from(
          { length: 16 },
          (_, j) => m["rtt_" + String(j + 1).padStart(2, "0") + "_ns"],
        ).some((x) => !int(x)))
    )
      fail("network output mismatch");
    if (c.probe === "lock" && m.successful_increments !== 2 * n)
      fail("lock output mismatch");
    if (
      c.probe === "storage" &&
      (m.blocks !== n ||
        m.useful_bytes !== 4096 * n ||
        m.sync_return_ns < m.write_return_ns ||
        m.sync_interval_ns !== m.sync_return_ns - m.write_return_ns)
    )
      fail("storage boundary mismatch");
    if (
      c.probe === "durability" &&
      (m.records !== 32 ||
        m.each_syncs !== 32 ||
        m.group_size !== n ||
        m.group_syncs !== Math.ceil(32 / n))
    )
      fail("sync count mismatch");
    if (
      c.probe === "scale" &&
      (m.workers !== n || m.elements !== 1048576 || m.checksum !== 8388600)
    )
      fail("scale output mismatch");
    if (c.probe === "pipeline" || c.probe === "pipeline-workers") {
      if (
        !Array.isArray(r.request_events) ||
        r.request_events.length !== 24 ||
        m.offered !== 24 ||
        m.successful + m.rejected !== 24 ||
        m.workers !== (c.probe === "pipeline" ? 2 : n) ||
        m.output_service_target_ns !==
          (c.probe === "pipeline" ? n : 2) * 1000000 ||
        m.worker_service_target_ns !==
          (c.probe === "pipeline" ? 1 : 2) * 1000000
      )
        fail("pipeline input or counts mismatch");
      const successful = [],
        rejected = [];
      for (const [j, event] of r.request_events.entries()) {
        if (
          !object(event) ||
          event.id !== j + 1 ||
          event.scheduled !== j * 1000000 ||
          !int(event.arrival) ||
          event.arrival < event.scheduled
        )
          fail("invalid pipeline arrival");
        if (event.outcome === "rejected") {
          if (
            ["start", "finish", "output_start", "ack", "checksum"].some(
              (k) => event[k] !== null,
            )
          )
            fail("rejected record has fabricated events");
          rejected.push(event);
        } else if (event.outcome === "success") {
          if (
            !["start", "finish", "output_start", "ack", "checksum"].every((k) =>
              int(event[k]),
            ) ||
            event.arrival > event.start ||
            event.start > event.finish ||
            event.finish > event.output_start ||
            event.output_start > event.ack ||
            event.checksum !==
              Array.from(
                { length: 128 },
                (_, k) => (event.id * 17 + k) % 251,
              ).reduce((a, b) => a + b, 0)
          )
            fail("pipeline event identity");
          successful.push(event);
        } else fail("invalid final outcome");
      }
      if (
        successful.length !== m.successful ||
        rejected.length !== m.rejected ||
        !successful.length
      )
        fail("pipeline count mismatch");
      const waits = successful.map((e) => e.start - e.arrival),
        out = successful.map((e) => e.output_start - e.finish),
        lat = successful.map((e) => e.ack - e.arrival);
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      if (
        m.max_worker_wait_ns !== Math.max(...waits) ||
        m.max_output_wait_ns !== Math.max(...out) ||
        m.max_latency_ns !== Math.max(...lat) ||
        m.sum_worker_wait_ns !== sum(waits) ||
        m.sum_output_wait_ns !== sum(out) ||
        m.completed_checksum !== sum(successful.map((e) => e.checksum))
      )
        fail("pipeline derived totals mismatch");
    } else if (r.request_events !== undefined)
      fail("unexpected request event rows");
    if (
      c.probe === "copy" &&
      (m.records !== n ||
        m.logical_triple_bytes !== 3072 * n ||
        m.logical_single_bytes !== 1024 * n ||
        m.payload_bytes !== 1024 * n)
    )
      fail("copy output mismatch");
  }
  return c;
}

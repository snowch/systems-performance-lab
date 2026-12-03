const integer = (v, min = 0) => Number.isSafeInteger(v) && v >= min;
const string = (v) => typeof v === "string" && v.trim().length > 0;
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const fail = (msg) => {
  throw new Error("Capture: " + msg);
};
export function validateCapture(c) {
  if (!object(c) || c.schema_version !== 1)
    fail("unsupported schema version (expected 1)");
  if (!["archived-native", "local-native"].includes(c.kind))
    fail("native capture kind required");
  if (
    !string(c.run_id) ||
    c.workload !== "telemetry-fifo-v1" ||
    !/^sha256:[a-f0-9]{64}$/.test(c.source_revision) ||
    !/^sha256:[a-f0-9]{64}$/.test(c.collector_revision) ||
    !string(c.collected_at_utc) ||
    !Number.isFinite(Date.parse(c.collected_at_utc))
  )
    fail("invalid run identity or source revision");
  if (
    !object(c.input) ||
    !integer(c.input.service_ms, 1) ||
    c.input.service_ms > 100 ||
    JSON.stringify(c.input.scheduled_arrivals_ms) !== "[0,1,2]" ||
    c.seed !== null
  )
    fail("invalid queue input or seed");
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
    !integer(c.clock.resolution_ns, 1) ||
    !string(c.clock.origin)
  )
    fail("invalid clock");
  if (
    c.units?.timestamps !== "ns" ||
    c.units?.service_input !== "ms" ||
    c.units?.checksum !== "dimensionless"
  )
    fail("invalid units");
  if (
    !string(c.command) ||
    !object(c.tools) ||
    !object(c.capabilities) ||
    !object(c.policy) ||
    !["warmup", "starting_state", "ordering", "normalisation"].every((k) =>
      string(c.policy[k]),
    ) ||
    !Array.isArray(c.limitations) ||
    !c.limitations.every(string) ||
    !Array.isArray(c.errors) ||
    !c.errors.every(string)
  )
    fail("missing reproduction metadata");
  if (
    !["available", "unavailable"].includes(c.capabilities.trace_read) ||
    !integer(c.capabilities.disk_free_bytes) ||
    !(
      c.capabilities.available_memory_bytes === null ||
      integer(c.capabilities.available_memory_bytes)
    ) ||
    c.capabilities.monotonic_timer !== "available" ||
    c.capabilities.pthread !== "available"
  )
    fail("missing workload capabilities");
  for (const key of [
    "event_counting",
    "event_sampling",
    "hardware_event_counting",
    "hardware_event_sampling",
  ]) {
    if (
      !["available", "unavailable"].includes(c.capabilities[key]?.status) ||
      !integer(c.capabilities[key]?.exit_code)
    )
      fail("missing " + key + " capability");
  }
  if (
    !Array.isArray(c.events) ||
    !c.events.every(
      (e) =>
        object(e) &&
        string(e.name) &&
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
    !integer(c.repetitions, 1) ||
    c.repetitions > 20 ||
    !Array.isArray(c.raw_samples) ||
    c.raw_samples.length !== c.repetitions
  )
    fail("repetition count mismatch");
  for (const [i, run] of c.raw_samples.entries()) {
    if (
      run?.index !== i + 1 ||
      !Array.isArray(run.rows) ||
      run.rows.length !== 3
    )
      fail("invalid repetition " + (i + 1));
    for (const [j, r] of run.rows.entries()) {
      if (
        !object(r) ||
        r.id !== j + 1 ||
        !["arrival", "start", "finish", "ack"].every((k) => integer(r[k])) ||
        r.arrival > r.start ||
        r.start > r.finish ||
        r.finish > r.ack ||
        r.checksum !== r.id * 17 + 23 ||
        (j > 0 &&
          (r.arrival < run.rows[j - 1].arrival ||
            r.start < run.rows[j - 1].finish))
      )
        fail("invalid FIFO timestamp or checksum in repetition " + (i + 1));
    }
  }
  return c;
}
export const decompose = (row) => ({
  ...row,
  wait: row.start - row.arrival,
  service: row.finish - row.start,
  latency: row.finish - row.arrival,
  ack_delay: row.ack - row.finish,
});

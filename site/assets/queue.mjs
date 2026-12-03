// Decode precisely the four exported fields per request, in little endian.
export function readRows(instance, service) {
  if (!Number.isInteger(service) || service < 1 || service > 100)
    throw new Error(
      "Service time must be a whole number from 1 to 100 logical ms.",
    );
  const n = instance.exports.run(service);
  if (n !== 3) throw new Error("Unexpected row count");
  const view = new DataView(instance.exports.memory.buffer);
  return Array.from({ length: n }, (_, i) => {
    const [id, arrival, start, finish] = [0, 4, 8, 12].map((off) =>
      view.getInt32(i * 16 + off, true),
    );
    return {
      id,
      arrival,
      start,
      finish,
      wait: start - arrival,
      service: finish - start,
      latency: finish - arrival,
    };
  });
}
export function timeline(rows) {
  // Ties: completion frees the worker, then arrivals, then next dispatch.
  const order = { finish: 0, arrival: 1, start: 2 };
  return rows
    .flatMap((r) =>
      ["arrival", "start", "finish"].map((operation) => ({
        id: r.id,
        operation,
        time: r[operation],
      })),
    )
    .sort(
      (a, b) =>
        a.time - b.time ||
        order[a.operation] - order[b.operation] ||
        a.id - b.id,
    );
}
export function nearestRank(values, p) {
  if (!values.length || !(p > 0 && p <= 100))
    throw new Error("Invalid percentile");
  return [...values].sort((a, b) => a - b)[
    Math.ceil((values.length * p) / 100) - 1
  ];
}

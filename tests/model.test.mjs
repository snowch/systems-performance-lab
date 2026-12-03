import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { readRows, timeline, nearestRank } from "../site/assets/queue.mjs";
import { validateCapture, decompose } from "../site/assets/capture.mjs";
import { createRunner } from "../site/assets/runner.mjs";
import { loadState, saveState, resetState } from "../site/assets/state.mjs";
const wasm = await readFile(
  new URL("../site/workload/queue.wasm", import.meta.url),
);
const manifest = JSON.parse(
  await readFile(new URL("../site/manifest.json", import.meta.url), "utf8"),
);
const archive = JSON.parse(
  await readFile(
    new URL("../site/captures/queue-linux.json", import.meta.url),
    "utf8",
  ),
);
const instance = (await WebAssembly.instantiate(wasm)).instance;
test("default and edited WASM queue", () => {
  let rows = readRows(instance, 2);
  assert.deepEqual(
    rows.map((r) => r.start),
    [0, 2, 4],
  );
  assert.deepEqual(
    rows.map((r) => r.finish),
    [2, 4, 6],
  );
  assert.equal(rows[2].wait, 2);
  assert.equal(rows[2].latency, 4);
  rows = readRows(instance, 1);
  assert.deepEqual(
    rows.map((r) => r.finish),
    [1, 2, 3],
  );
  assert.equal(rows[2].wait, 0);
  assert.equal(rows[2].latency, 1);
});
test("all bounded inputs preserve FIFO, ordering, latency identity and memory cap", () => {
  for (let service = 1; service <= 100; service++) {
    const rows = readRows(instance, service),
      events = timeline(rows);
    assert.equal(events.length, 9);
    for (let i = 0; i < 3; i++) {
      const r = rows[i];
      assert.equal(r.latency, r.wait + r.service);
      assert.equal(r.service, service);
      assert(r.start >= r.arrival);
      if (i) assert(r.start >= rows[i - 1].finish);
    }
    assert(events.every((e, i) => !i || e.time >= events[i - 1].time));
  }
  assert.throws(() => instance.exports.memory.grow(1));
  for (const bad of [0, -1, 101, 1.5, NaN, "2"])
    assert.throws(() => readRows(instance, bad));
  assert.equal(nearestRank([1, 2, 3, 9], 99), 9);
});
test("manifest stable and complete inventory", () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.chapters.length, 90);
  assert.equal(new Set(manifest.chapters.map((c) => c.route)).size, 90);
  for (const [i, c] of manifest.chapters.entries()) {
    assert.equal(c.id, i + 1);
    assert.equal(c.route, "#/chapter/" + c.id);
    assert(c.objective && c.acceptanceChecks.length && c.verification);
    if (c.status === "released")
      assert(c.evidenceTypes.length && c.supportedTargets.length);
  }
});
test("authentic archive validates, source hash matches and decomposition holds", async () => {
  const archive1 = JSON.parse(
    await readFile(
      new URL("../site/captures/queue-linux-1ms.json", import.meta.url),
      "utf8",
    ),
  );
  validateCapture(archive);
  validateCapture(archive1);
  assert.equal(archive1.input.service_ms, 1);
  const collector = await readFile(
    new URL("../site/workload/capture.py", import.meta.url),
  );
  assert.equal(
    archive.collector_revision,
    "sha256:" + createHash("sha256").update(collector).digest("hex"),
  );
  assert.equal(archive1.collector_revision, archive.collector_revision);
  const src = await readFile(
    new URL("../site/workload/native_queue.c", import.meta.url),
  );
  assert.equal(
    archive.source_revision,
    "sha256:" + createHash("sha256").update(src).digest("hex"),
  );
  for (const run of archive.raw_samples)
    for (const row of run.rows) {
      const r = decompose(row);
      assert.equal(r.latency, r.wait + r.service);
      assert(r.ack_delay >= 0);
    }
});
test("reject bad versions, units, timestamps, checksum, metadata and counters", () => {
  for (const edit of [
    (c) => (c.schema_version = 2),
    (c) => (c.units.timestamps = "ms"),
    (c) => (c.raw_samples[0].rows[0].start = -1),
    (c) => (c.raw_samples[0].rows[1].start = 0),
    (c) => (c.raw_samples[0].rows[0].checksum = 0),
    (c) => c.repetitions++,
    (c) => delete c.target.cpu,
    (c) => delete c.capabilities.event_sampling,
    (c) => (c.events[0] = { name: "cycles", status: "unavailable", value: 0 }),
    (c) =>
      (c.events[0] = {
        name: "cycles",
        status: "multiplexed",
        value: 1,
        running_fraction: 0,
      }),
  ]) {
    const c = structuredClone(archive);
    edit(c);
    assert.throws(() => validateCapture(c));
  }
  const c = structuredClone(archive);
  c.events = [
    {
      name: "cycles",
      status: "multiplexed",
      value: 100,
      running_fraction: 0.5,
    },
    { name: "branches", status: "unavailable", value: null },
  ];
  assert.deepEqual(validateCapture(c).events, c.events);
});
test("worker cancellation, timeout, recovery and stale result isolation", async () => {
  const workers = [],
    messages = [];
  const runner = createRunner({
    timeout: 20,
    makeWorker: () => {
      const w = {
        terminate() {
          this.terminated = true;
        },
        postMessage() {},
      };
      workers.push(w);
      return w;
    },
    onSuccess: (r) => messages.push(r),
    onError: (e) => messages.push(e),
    onStatus: (s) => messages.push(s),
  });
  runner.run(2);
  runner.cancel();
  assert(workers[0].terminated);
  workers[0].onmessage({ data: { rows: ["old"] } });
  runner.run(1);
  workers[1].onmessage({ data: { error: "compile error" } });
  runner.run(2);
  await new Promise((resolve) => setTimeout(resolve, 35));
  assert(workers[2].terminated);
  runner.run(1);
  workers[3].onmessage({ data: { rows: ["new"] } });
  assert.deepEqual(messages, [
    "Running…",
    "Cancelled. Run again when ready.",
    "Running…",
    "compile error",
    "Running…",
    "Run timed out. Run again to recover.",
    "Running…",
    ["new"],
  ]);
});
test("state persistence and reset, corrupted state recovery", () => {
  let value;
  const storage = {
    getItem: () => value,
    setItem: (k, v) => {
      value = v;
    },
  };
  let state = loadState(storage);
  state.service = "1";
  state.completed = [1];
  saveState(state, storage);
  assert.equal(loadState(storage).service, "1");
  assert.deepEqual(loadState(storage).completed, [1]);
  assert.equal(resetState(storage).service, "2");
  value = "invalid";
  assert.equal(loadState(storage).service, "2");
});
test("offline inventory pins each published resource and the worker caches it", async () => {
  const base = new URL("../site/", import.meta.url);
  const inventory = JSON.parse(
    await readFile(new URL("asset-manifest.json", base), "utf8"),
  );
  const worker = await readFile(new URL("sw.js", base), "utf8");
  assert(worker.includes(inventory.version));
  for (const [path, hash] of Object.entries(inventory.sha256)) {
    assert.equal(
      hash,
      createHash("sha256")
        .update(await readFile(new URL(path, base)))
        .digest("hex"),
      path,
    );
    assert(worker.includes(JSON.stringify(path)), path);
  }
});

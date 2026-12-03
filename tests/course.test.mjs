import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { investigations, byId } from "../site/assets/investigations/index.mjs";
import { runModel } from "../site/assets/investigations/common.mjs";
import { nativeGuide } from "../site/assets/investigations/native-guides.mjs";
import {
  validateProbeCapture,
  probeInputs,
} from "../site/assets/probe-capture.mjs";
const get = async (path) =>
  JSON.parse(
    await readFile(new URL("../site/" + path, import.meta.url), "utf8"),
  );
const hash = async (path) =>
  "sha256:" +
  createHash("sha256")
    .update(await readFile(new URL("../site/" + path, import.meta.url)))
    .digest("hex");
const manifest = await get("manifest.json");
test("all 90 chapters released, exactly 89 complete independent models", () => {
  assert.equal(investigations.length, 89);
  assert.equal(manifest.chapters.length, 90);
  assert(
    manifest.chapters.every(
      (c) =>
        c.status === "released" &&
        c.evidenceTypes.length &&
        c.editableInputs.length,
    ),
  );
  for (const [index, s] of investigations.entries()) {
    assert.equal(s.id, index + 2);
    assert(s.question && s.setup && s.explanation && s.prediction.prompt);
    assert.equal(s.transfer.options.length, 3);
    assert.equal(s.transfer.options.filter((x) => x.correct).length, 1);
    assert(s.transfer.options.every((x) => x.label && x.feedback));
    assert(nativeGuide(s.id).every((s) => s.length > 0));
    assert(s.input.min < s.input.max);
    for (let input = s.input.min; input <= s.input.max; input++) {
      const rows = runModel(s, input);
      assert(rows.every((row) => typeof row[s.prediction.col] === "number"));
      assert.equal(typeof rows[s.prediction.row][s.prediction.col], "number");
    }
    assert.throws(() => runModel(s, s.input.min - 1));
    assert.throws(() => runModel(s, s.input.max + 1));
    assert.throws(() => runModel(s, NaN));
  }
});
test("independent reference values span all eleven parts and model invariants", () => {
  const a = (id, n, r, c) => runModel(byId(id), n)[r][c];
  assert.equal(a(2, 4, 1, 6), 6);
  assert.equal(a(3, 7, 1, 4), 15);
  assert.equal(a(4, 80, 1, 4), 80);
  assert.equal(a(5, 9, 5, 3), 12);
  assert.equal(a(7, 20, 1, 5), 1);
  assert.equal(a(9, 16, 1, 2), 130);
  assert.equal(a(12, 2, 0, 3), 4);
  assert.equal(a(14, 5, 4, 5), 17);
  assert.equal(a(15, 2, 0, 4), 8);
  assert.equal(a(17, 3, 1, 5), 4.5);
  assert.equal(a(20, 4, 1, 3), 90);
  assert.equal(a(22, 4, 1, 2), 15);
  assert.equal(a(25, 64, 1, 2), 32);
  assert.equal(a(27, 0, 2, 2), 0);
  assert.equal(a(27, 1, 2, 2), 1);
  assert.equal(a(31, 16, 1, 3), 16);
  assert.equal(a(36, 4, 4, 3), 8);
  assert.equal(a(40, 3, 3, 3), 9);
  assert.equal(a(42, 4, 1, 2), 2.286);
  assert.equal(a(43, 8, 1, 3), 8);
  assert.equal(a(45, 8, 1, 1), 1000);
  assert.equal(a(49, 5, 0, 2), 3);
  assert.equal(a(53, 7, 0, 4), 11);
  assert.equal(a(55, 4, 3, 2), 1);
  assert.equal(a(57, 10, 1, 1), 6);
  assert.equal(a(60, 50, 0, 1), 500);
  assert.equal(a(64, 7, 3, 1), 3);
  assert.equal(a(65, 8, 1, 2), 300);
  assert.equal(a(67, 1, 1, 3), 102400);
  assert.equal(a(69, 4, 1, 2), 12);
  assert.equal(a(73, 100, 2, 2), 0);
  assert.equal(a(74, 200, 1, 1), 350);
  assert.equal(a(75, 50, 0, 3), 40);
  assert.equal(a(81, 6, 1, 4), 15);
  assert.equal(a(82, 12, 4, 4), 7);
  assert.equal(a(83, 3, 1, 3), 40);
  assert.equal(a(89, 12, 1, 3), 6);
  const incident = runModel(byId(90), 12);
  assert.deepEqual(
    incident.slice(0, 4).map((r) => r[3]),
    [4, 8, 12, 16],
  );
  assert.deepEqual(
    incident.slice(4).map((r) => r[3]),
    [0, 0, 0, 0],
  );
  for (const n of [4, 8, 12, 16])
    for (const r of runModel(byId(90), n))
      assert(r[2] >= 0 && r[3] >= 0 && r[4] <= 16);
});
test("chapter 8 actual WASM output matches reference for every bounded record count", async () => {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../site/workload/checksum.wasm", import.meta.url)),
  );
  for (let n = 1; n <= 256; n++)
    assert.equal(instance.exports.checksum(n), runModel(byId(8), n)[0][2]);
  assert.equal(instance.exports.checksum(0), -1);
  assert.equal(instance.exports.checksum(257), -1);
});
test("all seventeen archived native probes validate and pin actual source/harness", async () => {
  const source = await hash("workload/native_probes.c"),
    collector = await hash("workload/native_probes.py"),
    support = await hash("workload/capture.py");
  for (const kind of Object.keys(probeInputs)) {
    const c = await get("captures/probes/" + kind + ".json");
    assert.equal(validateProbeCapture(c, kind), c);
    assert.equal(c.kind, "archived-native");
    assert.equal(c.repetitions, 5);
    assert.equal(c.source_revision, source);
    assert.equal(c.collector_revision, collector);
    assert.equal(c.support_revision, support);
  }
  const pipeline = await get("captures/probes/pipeline-1ms.json");
  assert.equal(validateProbeCapture(pipeline, "pipeline"), pipeline);
  const workers = await get("captures/probes/pipeline-workers-1.json");
  assert.equal(validateProbeCapture(workers, "pipeline-workers"), workers);
  const invalid = structuredClone(pipeline);
  invalid.raw_samples[0].request_events[0].ack = 0;
  assert.throws(() => validateProbeCapture(invalid, "pipeline"));
  const cpu = await get("captures/probes/cpu.json");
  for (const mutate of [
    (c) => (c.schema_version = 2),
    (c) => delete c.target.cpu,
    (c) => (c.units = {}),
    (c) => (c.raw_samples[0].metrics.records = -1),
    (c) => (c.raw_samples[0].metrics.elements = NaN),
    (c) => c.repetitions++,
    (c) => (c.capabilities.event_sampling.status = "yes"),
    (c) =>
      (c.events = [
        { name: "cycles", status: "unavailable", value: 0, unit: "events" },
      ]),
  ]) {
    const c = structuredClone(cpu);
    mutate(c);
    assert.throws(() => validateProbeCapture(c, "cpu"));
  }
  assert.throws(() => validateProbeCapture(cpu, "storage"));
});

test("specialist host survey is genuine and unavailable tools remain explicit", async () => {
  const { validateExtension } = await import(
    "../site/assets/extension-view.mjs"
  );
  const c = await get("captures/host-survey-extension.json");
  assert.equal(validateExtension(c, "host-survey"), c);
  assert.equal(c.source_revision, await hash("workload/native_extensions.py"));
  assert.equal(c.probe_source_revision, await hash("workload/native_probes.c"));
  assert(
    c.raw_samples.some((r) => r.label === "vmstat" && r.status === "available"),
  );
  const bad = structuredClone(c);
  bad.raw_samples[0].elapsed_ns = -1;
  assert.throws(() => validateExtension(bad, "host-survey"));
  assert.throws(() => validateExtension(c, "fio-depth"));
});

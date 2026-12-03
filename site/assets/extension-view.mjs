import { extensionFor } from "./investigations/native-guides.mjs";
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const nonempty = (v) =>
  typeof v === "string" && v.length > 0 && v.length <= 4000;
const digest = (v) => typeof v === "string" && /^sha256:[a-f0-9]{64}$/.test(v);
export function validateExtension(c, expected) {
  if (
    !object(c) ||
    c.schema_version !== 1 ||
    c.format !== "native-extension-v1" ||
    !["local-native", "archived-native"].includes(c.kind) ||
    c.exercise !== expected ||
    !nonempty(c.run_id)
  )
    throw Error("Extension: unsupported format or wrong exercise");
  if (
    ![
      c.source_revision,
      c.queue_source_revision,
      c.probe_source_revision,
    ].every(digest) ||
    !nonempty(c.collected_at_utc) ||
    !Number.isFinite(Date.parse(c.collected_at_utc)) ||
    !object(c.target) ||
    !["board", "cpu", "architecture", "os", "kernel"].every((k) =>
      nonempty(c.target[k]),
    )
  )
    throw Error("Extension: missing source or target metadata");
  if (
    c.input?.exercise !== expected ||
    c.clock?.name !== "CLOCK_MONOTONIC" ||
    !Number.isSafeInteger(c.clock.resolution_ns) ||
    c.clock.resolution_ns <= 0 ||
    !object(c.compiler) ||
    !Array.isArray(c.compiler.flags) ||
    !object(c.tools) ||
    !object(c.capabilities) ||
    !object(c.policy) ||
    !nonempty(c.command) ||
    c.units?.elapsed_ns !== "ns" ||
    c.repetitions !== 1 ||
    !Array.isArray(c.errors) ||
    !Array.isArray(c.limitations)
  )
    throw Error("Extension: missing reproduction metadata");
  if (
    !Array.isArray(c.raw_samples) ||
    !c.raw_samples.length ||
    c.raw_samples.length > 10 ||
    !c.raw_samples.every(
      (r) =>
        object(r) &&
        nonempty(r.label) &&
        ["available", "unavailable"].includes(r.status) &&
        Number.isSafeInteger(r.exit_code) &&
        r.exit_code >= 0 &&
        ((r.elapsed_ns === null && r.status === "unavailable") ||
          (Number.isSafeInteger(r.elapsed_ns) && r.elapsed_ns >= 0)) &&
        typeof r.stdout === "string" &&
        r.stdout.length <= 60000 &&
        typeof r.stderr === "string" &&
        r.stderr.length <= 24000 &&
        (r.status !== "available" || r.exit_code === 0),
    )
  )
    throw Error("Extension: invalid raw tool results");
  return c;
}
export function extensionMarkup(id) {
  const e = extensionFor(id);
  if (!e) return "";
  const options =
    e === "postgres-plan"
      ? " --confirm-owned-database"
      : e === "numa"
        ? " # inspect topology first; then supply --cpu-node and --remote-node"
        : "";
  return `<details class="extension-panel"><summary>Specialist tool path · ${esc(e)}</summary><p>This optional runner probes the real installed tool and produces raw native results or explicit unavailable diagnostics. Run only on an owned, authorized machine. No installation, root escalation, global settings or raw devices are required; unsupported tools remain unavailable.</p><p><a href="workload/native_extensions.py" download>Download native_extensions.py</a> (save with the shared C sources and capture.py listed above).</p>${e === "postgres-plan" ? "<p>Set PGDATABASE for a disposable database that you own. The script creates a temporary table inside a transaction, verifies results, returns actual JSON plans and rolls back. No credentials are saved by the runner; review any local tool diagnostic before sharing.</p>" : ""}<pre class="code">python3 native_extensions.py --exercise ${esc(e)} --output extension.json${esc(options)}</pre><div class="actions">${e === "host-survey" ? '<button id="extension-load">Open recorded host survey</button>' : ""}<label for="extension-import">Import matching extension JSON</label><input type="file" id="extension-import" accept=".json,application/json"></div><p id="extension-status" role="status">No extension evidence selected. <a href="extension-format.json" download>Extension schema</a></p><div id="extension-view" hidden><div class="section-heading"><h3>Tool evidence</h3><span id="extension-kind" class="badge native"></span></div><div id="extension-results"></div><details><summary>Full raw JSON, target and command</summary><pre id="extension-raw" class="code"></pre></details></div></details>`;
}
export function bindExtension(id, disposed) {
  const e = extensionFor(id);
  if (!e) return;
  let generation = 0;
  function show(c, archived) {
    validateExtension(c, e);
    if (disposed()) return;
    $("extension-kind").textContent = archived
      ? "Archived native tool observation"
      : "Local import · provenance unverified";
    $("extension-status").textContent =
      "Run " +
      c.run_id +
      " · " +
      c.target.cpu +
      " · " +
      c.target.os +
      " " +
      c.target.kernel +
      ". Unavailable variants contain diagnostics, not measured work.";
    $("extension-status").classList.remove("error");
    $("extension-results").replaceChildren();
    for (const r of c.raw_samples) {
      const section = document.createElement("section");
      section.className = "card";
      const title = document.createElement("h3");
      title.textContent = r.label + " · " + r.status;
      const timing = document.createElement("p");
      timing.textContent =
        r.elapsed_ns === null
          ? "No run executed."
          : "Command elapsed: " +
            r.elapsed_ns +
            " ns (includes tool overhead).";
      const output = document.createElement("pre");
      output.className = "code";
      output.textContent =
        (r.stdout || "No tool stdout") +
        (r.stderr ? "\n\nDiagnostics:\n" + r.stderr : "");
      section.append(title, timing, output);
      $("extension-results").append(section);
    }
    $("extension-raw").textContent = JSON.stringify(c, null, 2);
    $("extension-view").hidden = false;
  }
  function error(err) {
    if (disposed()) return;
    $("extension-view").hidden = true;
    $("extension-status").classList.add("error");
    $("extension-status").textContent = err.message + " — choose another file.";
  }
  if ($("extension-load"))
    $("extension-load").onclick = async () => {
      const seq = ++generation;
      try {
        const r = await fetch("captures/host-survey-extension.json");
        if (!r.ok) throw Error("Archive unavailable");
        const c = await r.json();
        if (seq === generation) show(c, true);
      } catch (err) {
        if (seq === generation) error(err);
      }
    };
  $("extension-import").onchange = async () => {
    const seq = ++generation,
      file = $("extension-import").files[0];
    if (!file) return;
    try {
      if (file.size > 512 * 1024) throw Error("Extension capture too large");
      const c = JSON.parse(await file.text());
      if (seq === generation) show(c, false);
    } catch (err) {
      if (seq === generation) error(err);
    }
    if (!disposed()) $("extension-import").value = "";
  };
  return () => generation++;
}

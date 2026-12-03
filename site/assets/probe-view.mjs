import { validateCapture, decompose } from "./capture.mjs";
import { probeInputs, validateProbeCapture } from "./probe-capture.mjs";
import { percentile, round } from "./investigations/common.mjs";
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const sources =
  '<p>Download to one directory: <a href="workload/native_probes.py" download>native_probes.py</a> · <a href="workload/native_probes.c" download>native_probes.c</a> · <a href="workload/capture.py" download>capture.py</a> · <a href="workload/native_queue.c" download>native_queue.c</a>. Requires Linux, Python 3.9+ and a C compiler. No root; bounded inputs; temporary files are cleaned up. Network probe is localhost only.</p>';
export function renderNative(spec, guide) {
  const n = spec.native,
    queue = n?.kind === "queue",
    pipeline = n?.kind === "pipeline",
    workers = n?.kind === "pipeline-workers",
    def = probeInputs[n?.kind];
  return `<p>${esc(guide[0])}</p>${n ? `<div class="note"><span class="badge native">Related recorded native evidence</span><p>${esc(n.note)} The archive is an independent native workload at its recorded input, not a measured version of the model. Editing model inputs does not change this recording.</p></div><div class="actions">${queue ? '<label for="probe-archive-choice">Recorded service</label><select id="probe-archive-choice"><option value="captures/queue-linux.json">2 ms</option><option value="captures/queue-linux-1ms.json">1 ms</option></select>' : pipeline ? '<label for="probe-archive-choice">Recorded output target</label><select id="probe-archive-choice"><option value="captures/probes/pipeline.json">2 ms (incident)</option><option value="captures/probes/pipeline-1ms.json">1 ms (intervention)</option></select>' : workers ? '<label for="probe-archive-choice">Recorded worker count</label><select id="probe-archive-choice"><option value="captures/probes/pipeline-workers.json">2 workers</option><option value="captures/probes/pipeline-workers-1.json">1 worker</option></select>' : ""}<button id="probe-load">Open recorded native run</button><label for="probe-import">or import matching capture</label><input id="probe-import" type="file" accept=".json,application/json"></div><p id="probe-status" role="status">No recording selected. Imports remain local to the browser.</p><div id="probe-view" hidden><div class="section-heading"><h3>Raw native evidence</h3><span class="badge native" id="probe-kind"></span></div><dl class="metadata" id="probe-meta"></dl><label for="probe-repetition">Independent run</label> <select id="probe-repetition"></select><div class="table-scroll" role="region" tabindex="0" aria-label="Raw native probe metrics"><table id="probe-table"></table></div><p class="note" id="probe-derived"></p><div id="probe-requests" hidden><h3>Raw request events</h3><p class="hint">Scroll to inspect every boundary. Timestamps are monotonic ns relative to the producer epoch; rejected rows have no worker or acknowledgement event.</p><div class="table-scroll probe-event-table" role="region" tabindex="0" aria-label="Pipeline request timestamps"><table id="probe-request-table"></table></div></div>${spec.id === 90 ? '<section class="card"><h3>Independent native capstone check</h3><p>Analyse both recorded output targets, 2 ms incident and 1 ms intervention, at a selected repetition. Compute the largest finish-to-output-start wait using raw request events. Compare it with the largest arrival-to-worker-start wait; neither interval is CPU time.</p><label for="capstone-max-wait">Largest output-stage wait (ns)</label><input type="number" id="capstone-max-wait" min="0" step="1"><fieldset><legend>Which measured maximum wait is larger?</legend><label class="choice"><input type="radio" name="capstone-stage" value="worker">Ready queue</label><label class="choice"><input type="radio" name="capstone-stage" value="output">Output queue</label><label class="choice"><input type="radio" name="capstone-stage" value="equal">Equal</label></fieldset><button id="capstone-native-check" class="secondary">Check native evidence</button><p id="capstone-native-feedback" class="feedback" role="status"></p></section>' : ""}<details><summary>Capability and tool observations · raw JSON · exact reproduction</summary><pre class="code" id="probe-raw"></pre><button class="secondary" id="probe-download">Download this capture</button></details></div>` : '<p><span class="badge">Mechanism-specific native capture pending</span> Complete the logical investigation without hardware. The following is a native extension plan, not a claim that it has been verified.</p>'}
 <details><summary>Measure on my machine · bounded native path</summary>${sources}${n && !queue && def ? `<p>Reproduce the related probe with a native input from 1 to ${def[1]} ${esc(def[2])}; the model field uses its own units. Import the resulting JSON in this view.</p><pre class="code">python3 native_probes.py --probe ${esc(n.kind)} --input ${def[0]} --repetitions 5 --output probe.json</pre>` : ""}<p>Lesson-specific extension (if supported):</p><pre class="code">${esc(guide[1])}</pre><p>Record actual target, tool versions, checked successful work, raw output, permissions and limitations. Do not fabricate unsupported events or treat the model as native performance. <a href="probe-format.json" download>Native probe capture schema</a> · <a href="captured-run-format.json" download>Queue capture schema</a>.</p></details>
 ${[9, 25, 41].includes(spec.id) ? '<details><summary>Optional Pico 2 firmware comparison (untested)</summary><p>Separate embedded path with its own microsecond clock, checksum and alarm observations. No physical run is bundled. <a href="workload/pico2/README.md">Firmware build and evidence guide</a> · <a href="workload/pico2/main.c" download>main.c</a> · <a href="workload/pico2/CMakeLists.txt" download>CMakeLists.txt</a>.</p></details>' : ""}`;
}
export function bindNative(spec, isDisposed, progress, persist) {
  if (!spec.native) return;
  const kind = spec.native.kind,
    queue = kind === "queue",
    pipeline = kind === "pipeline" || kind === "pipeline-workers";
  let capture = null,
    archived = false,
    req = 0;
  const archivePath = () =>
    queue || pipeline
      ? $("probe-archive-choice").value
      : "captures/probes/" + kind + ".json";
  const metadata = (c, claim) => {
    const pairs = [
      ["Run ID", c.run_id],
      ["Workload", c.workload],
      [
        "Input",
        queue
          ? c.input.service_ms + " requested ms"
          : c.input.value + " " + c.input.unit,
      ],
      [
        "Target",
        c.target.board + " · " + c.target.cpu + " · " + c.target.architecture,
      ],
      ["OS/kernel", c.target.os + " " + c.target.kernel],
      ["Collected UTC", c.collected_at_utc],
      ["Source revision", c.source_revision],
      ["Collector revision", c.collector_revision],
      ["Compiler", c.compiler.version],
      ["Clock", c.clock.name + " · " + c.clock.resolution_ns + " ns nominal"],
      [
        "Counting / sampling",
        c.capabilities.event_counting.status +
          " / " +
          c.capabilities.event_sampling.status,
      ],
      [
        "Hardware counting / sampling",
        c.capabilities.hardware_event_counting.status +
          " / " +
          c.capabilities.hardware_event_sampling.status,
      ],
      ["Run origin", claim],
      ["Order", c.policy.ordering],
    ];
    $("probe-meta").innerHTML = pairs
      .map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>")
      .join("");
  };
  function renderRep() {
    if (!capture) return;
    const run = capture.raw_samples[Number($("probe-repetition").value) - 1];
    if (spec.id === 90) {
      $("capstone-max-wait").value = "";
      for (const input of document.querySelectorAll(
        'input[name="capstone-stage"]',
      ))
        input.checked = false;
      $("capstone-native-feedback").textContent = "";
    }
    progress.probeRepetition = run.index;
    persist();
    $("probe-requests").hidden = !pipeline;
    if (queue) {
      let rows = run.rows.map(decompose),
        cols = [
          "id",
          "arrival",
          "start",
          "finish",
          "ack",
          "checksum",
          "wait",
          "service",
          "latency",
        ];
      $("probe-table").innerHTML =
        "<caption>Raw monotonic offsets and derived intervals (ns); checksum dimensionless.</caption><thead><tr>" +
        cols.map((k) => "<th>" + k + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows
          .map(
            (r) =>
              "<tr>" +
              cols.map((k) => "<td>" + r[k] + "</td>").join("") +
              "</tr>",
          )
          .join("") +
        "</tbody>";
      $("probe-derived").textContent =
        "For this run, R3 wait = " +
        rows[2].start +
        " − " +
        rows[2].arrival +
        " = " +
        rows[2].wait +
        " ns; service " +
        rows[2].service +
        " ns. These are measured elapsed intervals, not CPU time.";
    } else {
      const metrics = run.metrics;
      $("probe-table").innerHTML =
        "<caption>Unmodified raw metrics from this repetition. Null means unavailable, not zero.</caption><thead><tr><th>Metric</th><th>Value</th><th>Unit</th></tr></thead><tbody>" +
        Object.entries(metrics)
          .map(
            ([k, v]) =>
              '<tr><th scope="row">' +
              esc(k) +
              "</th><td>" +
              esc(v === null ? "Unavailable" : v) +
              "</td><td>" +
              esc(capture.units[k]) +
              "</td></tr>",
          )
          .join("") +
        "</tbody>";
      let derived =
        "Inspect the raw values, compare independent repetitions and use only the denominator appropriate to this workload.";
      if (kind === "network") {
        const rtts = Object.entries(metrics)
          .filter(([k]) => /^rtt_\d+_ns$/.test(k))
          .map(([, v]) => v);
        derived =
          "Nearest-rank p50 = " +
          percentile(rtts, 50) +
          " ns; p99 of " +
          rtts.length +
          " samples = " +
          percentile(rtts, 99) +
          " ns (here the maximum). This is loopback RTT, not physical-link or one-way delay.";
      } else if (kind === "cpu")
        derived =
          "Dependent: " +
          round(metrics.dependent_ns / metrics.elements) +
          " ns/element; independent: " +
          round(metrics.independent_ns / metrics.elements) +
          " ns/element. Check compiler code and ordering before attributing any difference.";
      else if (kind === "threads")
        derived =
          "Busy thread CPU/wall = " +
          round(
            (100 * metrics.busy_cpu_ns) / Math.max(1, metrics.busy_wall_ns),
          ) +
          "%; sleeping thread = " +
          round(
            (100 * metrics.sleeping_cpu_ns) /
              Math.max(1, metrics.sleeping_wall_ns),
          ) +
          "%. Elapsed service can include non-CPU time.";
      else if (kind === "checksum")
        derived =
          "Verify the native checksum against the identical record count. Native elapsed ns and CPU ns include target-specific clock and call overhead.";
      else if (kind === "storage")
        derived =
          "Sync interval = " +
          metrics.sync_return_ns +
          " − " +
          metrics.write_return_ns +
          " = " +
          metrics.sync_interval_ns +
          " ns. A process read-byte counter does not establish the device’s latency.";
      if (pipeline) {
        const events = run.request_events,
          success = events.filter((e) => e.outcome === "success");
        let columns = [
          "id",
          "scheduled",
          "arrival",
          "start",
          "finish",
          "output_start",
          "ack",
          "checksum",
          "outcome",
        ];
        $("probe-request-table").innerHTML =
          "<caption>Raw records, including rejections; timestamps in ns.</caption><thead><tr>" +
          columns.map((k) => "<th>" + esc(k) + "</th>").join("") +
          "</tr></thead><tbody>" +
          events
            .map(
              (e) =>
                "<tr>" +
                columns
                  .map(
                    (k) => "<td>" + esc(e[k] === null ? "—" : e[k]) + "</td>",
                  )
                  .join("") +
                "</tr>",
            )
            .join("") +
          "</tbody>";
        const lat = success.map((e) => e.ack - e.arrival);
        // Reconstruct occupancy from recorded accepted events; same-time starts
        // occur after their corresponding admission/finish in this replay.
        const boundary = success
          .flatMap((e) => [
            [e.arrival, 0, 1],
            [e.start, 1, -1],
            [e.finish, 2, 1],
            [e.output_start, 3, -1],
          ])
          .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        let worker = 0,
          output = 0,
          maxWorker = 0,
          maxOutput = 0;
        for (const [, op, change] of boundary) {
          if (op < 2) {
            worker += change;
            maxWorker = Math.max(maxWorker, worker);
          } else {
            output += change;
            maxOutput = Math.max(maxOutput, output);
          }
        }
        derived =
          "Verified " +
          metrics.successful +
          " successes / " +
          metrics.offered +
          " offered; " +
          metrics.rejected +
          " rejected. Nearest-rank p99 of successful latency = " +
          percentile(lat, 99) +
          " ns (n=" +
          lat.length +
          "). Reconstructed peak ready queue " +
          maxWorker +
          " and output queue " +
          maxOutput +
          " records; max worker wait " +
          metrics.max_worker_wait_ns +
          " ns, max output wait " +
          metrics.max_output_wait_ns +
          " ns. Queue replay is based on measured timestamps, not model times.";
      }
      $("probe-derived").textContent = derived;
    }
  }
  function show(c, isArchived, restore = false) {
    if (isDisposed()) return;
    capture = queue ? validateCapture(c) : validateProbeCapture(c, kind);
    archived = isArchived;
    $("probe-kind").textContent = isArchived
      ? "Archived Linux native run"
      : "Local import · origin unverified";
    metadata(
      c,
      isArchived
        ? "Owned Linux x86-64 archive"
        : "Schema-valid imported recording; provenance unverified",
    );
    $("probe-repetition").innerHTML = c.raw_samples
      .map(
        (r) =>
          '<option value="' +
          r.index +
          '">Run ' +
          r.index +
          " / " +
          c.repetitions +
          "</option>",
      )
      .join("");
    if (restore && progress.probeRepetition <= c.repetitions)
      $("probe-repetition").value = String(progress.probeRepetition || 1);
    $("probe-raw").textContent = JSON.stringify(c, null, 2);
    $("probe-view").hidden = false;
    $("probe-status").classList.remove("error");
    $("probe-status").textContent =
      "Valid native recording loaded. Model inputs do not alter this evidence.";
    if (!restore) {
      progress.nativeCapture = isArchived
        ? { archive: archivePath() }
        : { local: c };
      progress.probeRepetition = 1;
    }
    renderRep();
  }
  function error(e) {
    if (isDisposed()) return;
    capture = null;
    $("probe-view").hidden = true;
    $("probe-status").classList.add("error");
    $("probe-status").textContent =
      e.message + " — choose another capture and retry.";
  }
  async function load(path, restore = false) {
    const request = ++req;
    capture = null;
    $("probe-view").hidden = true;
    $("probe-status").classList.remove("error");
    $("probe-status").textContent = "Loading selected native recording…";
    try {
      const r = await fetch(path);
      if (!r.ok) throw Error("Archive unavailable");
      const c = await r.json();
      if (request === req && !isDisposed()) show(c, true, restore);
    } catch (e) {
      if (request === req) error(e);
    }
  }
  $("probe-load").onclick = () => load(archivePath());
  $("probe-import").onchange = async () => {
    const request = ++req,
      file = $("probe-import").files[0];
    if (!file) return;
    capture = null;
    $("probe-view").hidden = true;
    $("probe-status").textContent = "Validating imported recording…";
    try {
      if (file.size > 256 * 1024)
        throw Error("Capture too large (256 KiB maximum)");
      const c = JSON.parse(await file.text());
      if (request === req && !isDisposed()) show(c, false);
    } catch (e) {
      if (request === req) error(e);
    }
    if (!isDisposed()) $("probe-import").value = "";
  };
  if (spec.id === 90) {
    $("capstone-native-check").onclick = () => {
      if (!capture) return;
      const run = capture.raw_samples[Number($("probe-repetition").value) - 1],
        m = run.metrics;
      const stage =
        m.max_worker_wait_ns > m.max_output_wait_ns
          ? "worker"
          : m.max_worker_wait_ns < m.max_output_wait_ns
            ? "output"
            : "equal";
      const chosen = document.querySelector(
        'input[name="capstone-stage"]:checked',
      )?.value;
      const valid =
        $("capstone-max-wait").value !== "" &&
        Number($("capstone-max-wait").value) === m.max_output_wait_ns &&
        chosen === stage;
      if (valid) {
        progress.nativeChecks = [
          ...new Set([...(progress.nativeChecks || []), capture.input.value]),
        ];
        persist();
        $("capstone-native-feedback").textContent =
          "Correct. Ready max " +
          m.max_worker_wait_ns +
          " ns; output max " +
          m.max_output_wait_ns +
          " ns. Checked output targets: " +
          progress.nativeChecks.join(", ") +
          " ms. Cite run ID and compare the two controlled-input observations; fixed ordering limits causal attribution.";
      } else
        $("capstone-native-feedback").textContent =
          "Recompute output_start − finish for each successful request and take the maximum; compare start − arrival maxima. Rejected rows have no service interval.";
    };
  }
  $("probe-repetition").onchange = renderRep;
  $("probe-download").onclick = () => {
    if (!capture) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(capture, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "native-capture.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (progress.nativeCapture?.local) {
    try {
      show(progress.nativeCapture.local, false, true);
    } catch (e) {
      error(e);
    }
  } else if (progress.nativeCapture?.archive) {
    const path = progress.nativeCapture.archive;
    const allowed = queue
      ? ["captures/queue-linux.json", "captures/queue-linux-1ms.json"]
      : kind === "pipeline"
        ? ["captures/probes/pipeline.json", "captures/probes/pipeline-1ms.json"]
        : kind === "pipeline-workers"
          ? [
              "captures/probes/pipeline-workers.json",
              "captures/probes/pipeline-workers-1.json",
            ]
          : ["captures/probes/" + kind + ".json"];
    if (allowed.includes(path)) {
      if (queue || pipeline) $("probe-archive-choice").value = path;
      load(path, true);
    }
  }
  return () => {
    req++;
  };
}

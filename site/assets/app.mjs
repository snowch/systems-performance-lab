import { createRunner } from "./runner.mjs";
import { timeline } from "./queue.mjs";
import { validateCapture, decompose } from "./capture.mjs";
import { loadState, saveState, resetState } from "./state.mjs";
import { lesson1 } from "./lesson1.mjs";
import { modelPage, bindModelPage } from "./model-page.mjs";
const main = document.querySelector("#main");
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let manifest,
  state = loadState(),
  activeRoute = "",
  cleanup = () => {};
let storageWarned = false;
function persist() {
  if (!saveState(state) && !storageWarned) {
    storageWarned = true;
    const message = document.createElement("p");
    message.className = "note warning";
    message.textContent =
      "Local storage is unavailable. Your edits cannot be saved between visits.";
    main.prepend(message);
  }
}
function home() {
  const total = manifest.chapters.length,
    released = manifest.chapters.filter((c) => c.status === "released"),
    done = released.filter((c) => state.completed.includes(c.id)).length;
  const resume = released.find((c) => c.id === state.last) || released[0];
  return `<section class="hero"><div class="hero-copy"><h1>Find where the time goes.</h1><p class="hero-lead">Learn to follow a request through a Linux system, distinguish competing explanations, change one thing and defend your conclusion with evidence.</p><h2>Before you start</h2><p>Know basic C and shell commands. No systems performance experience or dedicated hardware is required. Follow the first investigation in your browser, then examine real native measurements.</p><div class="actions hero-actions"><a class="button" href="${resume.route}">${state.visited || done || state.service !== "2" ? "Resume lesson" : "Start Chapter 1"} →</a><a href="#/start">Start here guide</a></div></div>
  <figure class="hero-visual"><div class="hero-diagram"><div class="eyebrow">Your first investigation · logical model</div><h2>Same worker. Growing wait.</h2><div class="hero-mechanism" aria-hidden="true"><div class="hero-arrivals"><span>R1</span><span>R2</span><span>R3</span><small>Arrivals</small></div><span class="hero-arrow">→</span><div class="hero-queue"><span>R2</span><span>R3</span><small>FIFO queue</small></div><span class="hero-arrow">→</span><div class="hero-worker"><svg width="28" height="28" viewBox="0 0 28 28" fill="none"><rect x="6" y="6" width="16" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M10 1v5m8-5v5m-8 16v5m8-5v5M1 10h5m-5 8h5m16-8h5m-5 8h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><small>Worker</small></div></div><div class="hero-chart" aria-hidden="true"><div class="mini"><label>R1</label><div class="hero-track"><span style="left:0;width:33.333%"></span></div></div><div class="mini"><label>R2</label><div class="hero-track"><span class="wait" style="left:16.667%;width:16.667%"></span><span style="left:33.333%;width:33.333%"></span></div></div><div class="mini"><label>R3</label><div class="hero-track"><span class="wait" style="left:33.333%;width:33.333%"></span><span style="left:66.667%;width:33.333%"></span></div></div><div class="hero-axis"><span>0</span><span>2</span><span>4</span><span>6 ms</span></div></div><div class="legend"><span><i class="wait"></i> Waiting</span><span><i class="service"></i> With worker</span></div></div><figcaption>Three records, one FIFO worker. Their model waits are 0, 1 and 2 logical ms. Each receives 2 ms of service.</figcaption></figure></section>
  <p class="course-progress">${total} investigations · ${released.length} browser lessons released · ${done} marked complete in this browser. <a href="#/status">Verification matrix</a></p>
  <a class="contents-row" href="#/contents"><span><strong>Course contents</strong><span class="contents-count">${total} investigations · ${released.length} browser lessons</span></span><span class="contents-link">View contents →</span></a>
  <section class="section"><h2>Three ways to investigate</h2><div class="grid"><div class="card"><span class="badge model">Browser experiment</span><h3>Run a model</h3><p>Change a parameter, step events, and compare logical results. Not a physical performance measurement.</p></div><div class="card"><span class="badge native">Browser capture analysis</span><h3>Inspect real evidence</h3><p>Read recorded native samples and reproduction metadata, even without hardware.</p></div><div class="card"><span class="badge native">Measure locally</span><h3>Run your own experiment</h3><p>Download the matching workload and import a validated capture. No upload required.</p></div></div></section>
  <section class="section prose"><h2>Reference hardware</h2><p>Raspberry Pi 5 is the reference target; verification is pending. The first capture is from an x86-64 Linux host. Linux PCs are supported by capability; Milk-V Duo and Pico 2 are untested. <a href="#/status">View capability matrix.</a></p><h2>Build your foundation</h2><p>For C and shell refreshers, comparison design or operating system mechanisms, visit <a href="https://snowch.github.io/c-foundry/">C Foundry</a>, <a href="https://snowch.github.io/benchmarking-lab/chapters/start-here.html">Benchmarking Lab</a>, and <a href="https://snowch.github.io/xv6-lab/">xv6 Lab</a> for mechanism detail. For thread APIs, see <a href="https://snowch.github.io/c-linux-systems-lab/#threads">Coordinate a producer and a consumer</a> in C Linux Systems Lab.</p><p>Edits and progress stay in your browser. <a href="#/start">Follow the short start route.</a></p></section>`;
}
function start() {
  return `<div class="eyebrow">Start here · one sitting</div><h1>From a symptom to a diagnosis</h1><p class="lead">You need basic C and shell knowledge, but no hardware. Work through these four stops in order. Use the model to learn the identity, then test your reasoning on unfamiliar evidence.</p>
  <div class="route-list">${[
    [
      "Predict the delay",
      "Three telemetry arrivals: predict the last completion before executing.",
      "predict",
    ],
    [
      "Run, edit and step",
      "Run unchanged; change the service time to 1 logical ms and explain the wait.",
      "experiment",
    ],
    [
      "Choose the evidence",
      "Two equally slow requests: decide what to inspect, then test your explanation.",
      "transfer",
    ],
    [
      "Diagnose a recorded native run",
      "Locate the delay using actual raw timestamps and propose a next measurement.",
      "native",
    ],
  ]
    .map(
      ([title, desc, anchor], i) =>
        `<div class="card stop"><span class="step-number">${i + 1}</span><div><h2>${title}</h2><p>${desc}</p><a href="#/chapter/1/${anchor}">Open this stop →</a></div></div>`,
    )
    .join("")}</div>
  <div class="actions section"><a class="button" href="#/chapter/1">Start the chapter →</a><a class="button secondary" href="#/contents">Full contents</a></div>`;
}
function contents() {
  const released = manifest.chapters.filter(
    (c) => c.status === "released",
  ).length;
  let html = `<div class="eyebrow">Course roadmap · Manifest v${manifest.schemaVersion}</div><h1>Course contents</h1><p>${released} released of ${manifest.chapters.length} investigations. Every released chapter has a working hardware-free investigation; native evidence and mechanism-specific verification are tracked separately. <a href="#/status">Technical status matrix</a>.</p><div class="actions"><a class="button" href="#/start">Start here →</a><a class="button secondary" href="#/chapter/${state.last}">Resume investigation</a></div>`;
  for (const part of new Set(manifest.chapters.map((c) => c.part))) {
    const cs = manifest.chapters.filter((c) => c.part === part);
    html += `<section class="section card"><div class="section-heading"><h2>Part ${part} — ${esc(cs[0].partTitle)}</h2><span class="badge">${cs.filter((c) => c.status === "released").length}/${cs.length} released</span></div><ol class="chapter-list">${cs.map((c) => `<li><strong>${c.id}</strong><div><a href="${c.route}"><strong>${esc(c.title)}</strong></a><p>${esc(c.objective)}</p></div><span class="badge ${c.status}">${c.status === "released" && state.completed.includes(c.id) ? "Complete" : c.status === "released" ? "Released" : "Planned"}</span></li>`).join("")}</ol></section>`;
  }
  return html;
}
function status() {
  return `<div class="eyebrow">Evidence and implementation</div><h1>Verification matrix</h1><section class="panel"><h2>Target capabilities</h2><p>Functional browser verification does not establish physical performance.</p><div class="table-scroll" tabindex="0" role="region" aria-label="Target capability matrix"><table><thead><tr><th>Target</th><th>Capability / implementation</th><th>Timing evidence</th></tr></thead><tbody><tr><td>Browser (WASM + models)</td><td>90 hardware-free lessons</td><td>Logical model units only</td></tr><tr><td>x86-64 Linux host</td><td>Owned native probes executed</td><td>Archived Linux captures; scope per lesson</td></tr><tr><td>Raspberry Pi 5</td><td>Untested</td><td>Pending</td></tr><tr><td>Milk-V Duo 256M</td><td>Untested; probe capabilities</td><td>Pending</td></tr><tr><td>Pico 2</td><td>Optional firmware source supplied; untested</td><td><a href="workload/pico2/README.md">Pending — firmware guide</a></td></tr></tbody></table></div></section>
  <section class="panel section"><h2>All chapters</h2><div class="table-scroll" tabindex="0" role="region" aria-label="Chapter status matrix"><table><thead><tr><th>Chapter</th><th>Browser</th><th>Capture</th><th>Native runner</th><th>Physical Pi 5</th><th>Milk-V Duo</th><th>Pico 2</th></tr></thead><tbody>${manifest.chapters.map((c) => `<tr><td><a href="${c.route}">${c.id}. ${esc(c.title)}</a></td><td>${esc(c.verification.browser)}</td><td>${esc(c.verification.capture)}</td><td>${esc(c.verification.nativeRunner)}</td><td>${esc(c.verification.physicalPi5)}</td><td>${esc(c.verification.milkVDuo)}</td><td>${esc(c.verification.pico2)}</td></tr>`).join("")}</tbody></table></div></section>`;
}
function planned(c) {
  return `<div class="eyebrow">Part ${c.part} · Chapter ${c.id}</div><h1>${esc(c.title)}</h1><p><span class="badge planned">Planned — not released</span></p><section class="panel"><h2>Evidence question</h2><p>${esc(c.objective)}</p><p>This entry is part of the course roadmap. Browser investigation, assessment and native verification are pending. It is not counted as complete.</p><a class="button" href="#/contents">← Back to contents</a></section>`;
}
function radioValue(name) {
  return (
    document.querySelector('input[name="' + name + '"]:checked')?.value || ""
  );
}
function setRadio(name, value) {
  for (const input of document.querySelectorAll('input[name="' + name + '"]'))
    input.checked = input.value === value;
}
function bindRadio(name, key) {
  setRadio(name, state[key]);
  for (const input of document.querySelectorAll('input[name="' + name + '"]'))
    input.addEventListener("change", () => {
      state[key] = radioValue(name);
      persist();
    });
}
function bindLesson() {
  let rows = [],
    events = [],
    step = 0,
    capture = null,
    transferPassed = state.transferPassed,
    nativePassed = false,
    disposed = false;
  const setStatus = (message, error = false) => {
    $("run-status").textContent = message;
    $("run-status").classList.toggle("error", error);
    $("cancel").disabled = true;
    $("run").disabled = false;
  };
  const runner = createRunner({
    onStatus: (message) => {
      setStatus(message);
      $("cancel").disabled = message !== "Running…";
      $("run").disabled = message === "Running…";
    },
    onError: (message) => {
      setStatus(message, true);
      $("output").hidden = true;
    },
    onSuccess: (result) => {
      rows = result;
      events = timeline(rows);
      step = 0;
      $("output").hidden = false;
      setStatus(
        "Run complete: 3 rows emitted. Use Back and Next to inspect events.",
      );
      renderRows();
    },
  });
  cleanup = () => {
    disposed = true;
    runner.cancel();
  };
  function renderRows() {
    const event = events[step],
      limit = Math.max(...rows.map((r) => r.finish), 1),
      pos = (t) => (100 * t) / limit;
    $("prev").disabled = step === 0;
    $("next").disabled = step === events.length - 1;
    const label = {
      arrival: "arrives",
      start: "starts",
      finish: "finishes / acknowledges",
    };
    $("event-status").textContent =
      `Event ${step + 1}/${events.length} · R${event.id} ${label[event.operation]} at ${event.time} ms`;
    document
      .querySelectorAll(".code-line")
      .forEach((el) =>
        el.classList.toggle("active", el.id === "line-" + event.operation),
      );
    $("model-rows").innerHTML = rows
      .map(
        (r) =>
          `<tr class="${r.id === event.id ? "current" : ""}"><th scope="row">R${r.id}${r.id === event.id ? " · active" : ""}</th>${["arrival", "start", "finish", "wait", "service", "latency"].map((k) => "<td>" + r[k] + "</td>").join("")}</tr>`,
      )
      .join("");
    $("timeline").innerHTML = rows
      .map(
        (r) =>
          `<div class="strip ${r.id === event.id ? "active" : ""}"><strong>R${r.id}</strong><div class="track"><span class="segment wait" style="left:${pos(r.arrival)}%;width:${pos(r.wait)}%"></span><span class="segment service" style="left:${pos(r.start)}%;width:${pos(r.service)}%"></span><span class="cursor" style="left:${Math.min(99.6, pos(event.time))}%"></span></div></div>`,
      )
      .join("");
    const r = rows[2];
    $("model-reason").textContent =
      `R3: ${r.finish} − ${r.arrival} = ${r.wait} waiting + ${r.service} service = ${r.latency} logical ms. ${r.wait ? "The worker was still occupied at arrival." : "The worker was free by arrival; no queue delay."}`;
  }
  $("service").value = state.service;
  $("code-service").textContent = state.service;
  $("prediction").value = state.prediction;
  $("native-answer").value = state.nativeAnswer;
  $("native-reason").value = state.nativeReason;
  for (const [id, key] of [
    ["prediction", "prediction"],
    ["service", "service"],
    ["native-answer", "nativeAnswer"],
    ["native-reason", "nativeReason"],
  ]) {
    $(id).addEventListener("input", () => {
      state[key] = $(id).value;
      persist();
      if (id === "service") {
        $("code-service").textContent = $(id).value || "…";
        runner.cancel();
        $("output").hidden = true;
        setStatus("Input changed. Run to obtain new output.");
      }
      if (id.startsWith("native-")) {
        nativePassed = false;
        state.nativeCheck = null;
        persist();
      }
    });
  }
  $("check-prediction").onclick = () => {
    const value = $("prediction").value;
    $("prediction-feedback").textContent =
      value === ""
        ? "Enter a prediction in logical ms."
        : Number(value) === 6
          ? "Correct. Each record holds the worker for 2 ms, so request 3 finishes at 6."
          : "Try tracking when the worker becomes free after each record. The third arrival is not the third start.";
  };
  $("reset-input").onclick = () => {
    state.service = "2";
    $("service").value = "2";
    $("service").dispatchEvent(new Event("input"));
  };
  $("run").onclick = () => {
    const service = Number($("service").value);
    $("output").hidden = true;
    if (!Number.isInteger(service) || service < 1 || service > 100) {
      setStatus(
        "Enter a whole service time from 1 to 100 logical ms, then run again.",
        true,
      );
      return;
    }
    runner.run(service);
  };
  $("cancel").onclick = () => runner.cancel();
  $("prev").onclick = () => {
    if (step > 0) {
      step--;
      renderRows();
    }
  };
  $("next").onclick = () => {
    if (step < events.length - 1) {
      step++;
      renderRows();
    }
  };
  fetch("workload/queue.wat")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.text();
    })
    .then((t) => {
      if (!disposed) $("wasm-source").textContent = t;
    })
    .catch(() => {
      if (!disposed)
        $("wasm-source").textContent =
          "Unable to load source. Reconnect and retry.";
    });
  bindRadio("diagnosis", "diagnosis");
  bindRadio("nextMeasurement", "nextMeasurement");
  bindRadio("nativeDominant", "nativeDominant");
  bindRadio("nativeObservation", "nativeObservation");
  for (const input of document.querySelectorAll(
    "input[name=nativeDominant],input[name=nativeObservation]",
  ))
    input.addEventListener("change", () => {
      nativePassed = false;
      state.nativeCheck = null;
      persist();
    });
  for (const input of document.querySelectorAll(
    "input[name=diagnosis],input[name=nextMeasurement]",
  ))
    input.addEventListener("change", () => {
      transferPassed = false;
      state.transferPassed = false;
      persist();
    });
  $("reveal").onclick = () => {
    const choice = radioValue("observe");
    $("observe-feedback").textContent =
      choice === "all"
        ? "The three timestamps expose two intervals; inspect the table."
        : choice === "finish"
          ? "Finish alone cannot say when either request became ready or started. Choose the interval boundaries."
          : choice === "arrival"
            ? "Equal arrivals say nothing about dispatch delay. Choose the interval boundaries."
            : "Choose which observation to inspect.";
    $("transfer-evidence").hidden = choice !== "all";
  };
  if (state.diagnosis || state.nextMeasurement) {
    setRadio("observe", "all");
    $("transfer-evidence").hidden = false;
  }
  $("check-transfer").onclick = () => {
    const diagnosis = radioValue("diagnosis"),
      next = radioValue("nextMeasurement");
    transferPassed = diagnosis === "a" && next === "cpu";
    state.transferPassed = transferPassed;
    persist();
    $("transfer-feedback").textContent = transferPassed
      ? "Correct. A waits 3 ms and serves for 1 ms; more capacity is a hypothesis, not proof. B waits 0 ms and serves for 4 ms; compare on-CPU time and blocked time to distinguish explanations."
      : (diagnosis === "a"
          ? "You located A’s queue delay. "
          : "Recalculate start − arrival: A waits 3 ms, B waits 0 ms. ") +
        (next === "cpu"
          ? "On-CPU versus elapsed time is a useful discriminator."
          : "For B, elapsed service can be CPU work or an internal wait. Another finish alone cannot distinguish them.");
  };
  function showCapture(c, archived = false, restore = false) {
    capture = validateCapture(c);
    $("capture-kind").textContent = archived
      ? "Archived native capture · ns"
      : "Imported native capture · ns (unverified provenance)";
    $("capture-meta").replaceChildren();
    for (const [label, value] of [
      ["Run ID", c.run_id],
      ["Target", c.target.board + " · " + c.target.cpu],
      [
        "Kernel",
        c.target.os + " " + c.target.kernel + " · " + c.target.architecture,
      ],
      ["Recorded UTC", c.collected_at_utc],
      ["Source", c.source_revision],
      [
        "Clock",
        c.clock.name + " · resolution " + c.clock.resolution_ns + " ns",
      ],
      ["Input", c.input.service_ms + " ms requested service"],
      ["Compiler", c.compiler.version],
      [
        "Software event count / sample",
        c.capabilities.event_counting.status +
          " / " +
          c.capabilities.event_sampling.status,
      ],
      [
        "Hardware cycles count / sample",
        c.capabilities.hardware_event_counting.status +
          " / " +
          c.capabilities.hardware_event_sampling.status,
      ],
      ["Repeat policy", c.policy.warmup],
      [
        "Run type",
        archived
          ? "Owned archived run, x86-64 cloud host"
          : "User imported; schema checked, origin unverified",
      ],
    ]) {
      const dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      $("capture-meta").append(dt, dd);
    }
    $("repetition").replaceChildren(
      ...c.raw_samples.map((r) => {
        let option = document.createElement("option");
        option.value = r.index;
        option.textContent = "Run " + r.index + " / " + c.repetitions;
        return option;
      }),
    );
    $("raw-capture").textContent = JSON.stringify(c, null, 2);
    $("capture-view").hidden = false;
    $("capture-status").textContent =
      "Valid capture loaded. All timestamps are relative to the producer epoch of their own run.";
    if (restore && state.selectedRun >= 1 && state.selectedRun <= c.repetitions)
      $("repetition").value = state.selectedRun;
    if (!restore) {
      state.capture = { data: c, archived };
      state.selectedRun = 1;
      state.nativeCheck = null;
    }
    renderCapture();
  }
  function renderCapture() {
    if (!capture) return;
    const index = Number($("repetition").value);
    state.selectedRun = index;
    const run = capture.raw_samples[index - 1];
    nativePassed =
      state.nativeCheck?.run_id === capture.run_id &&
      state.nativeCheck?.index === index &&
      state.nativeCheck?.answer === Number($("native-answer").value) &&
      $("native-answer").value !== "" &&
      decompose(run.rows[2]).wait === state.nativeCheck.answer;
    persist();
    const derived = $("show-derived").checked;
    const fields = [
      "id",
      "arrival",
      "start",
      "finish",
      "ack",
      "checksum",
      ...(derived ? ["wait", "service", "latency", "ack_delay"] : []),
    ];
    $("native-table").innerHTML =
      "<caption>Raw integer timestamps (ns); checksum is dimensionless.</caption><thead><tr>" +
      fields.map((f) => '<th scope="col">' + esc(f) + "</th>").join("") +
      "</tr></thead><tbody>" +
      run.rows
        .map((row) => {
          let r = decompose(row);
          return (
            "<tr>" +
            fields.map((f) => "<td>" + r[f] + "</td>").join("") +
            "</tr>"
          );
        })
        .join("") +
      "</tbody>";
    const waits = capture.raw_samples.map((r) => decompose(r.rows[2]).wait);
    $("native-summary").textContent = derived
      ? `R3 waiting varies across ${waits.length} independent runs, from ${Math.min(...waits)} to ${Math.max(...waits)} ns. Derived wait is start − arrival; service is finish − start.`
      : "Derived columns hidden — calculate the intervals from raw timestamps.";
  }
  function captureError(e) {
    capture = null;
    nativePassed = false;
    state.capture = null;
    state.nativeCheck = null;
    persist();
    $("capture-view").hidden = true;
    $("capture-status").textContent =
      e.message + " Try another capture or open the archive.";
    $("capture-status").classList.add("error");
  }
  $("load-archive").onclick = async () => {
    $("capture-status").classList.remove("error");
    $("capture-status").textContent = "Loading capture…";
    try {
      const r = await fetch($("archive-choice").value);
      if (!r.ok) throw Error("Archive unavailable");
      const c = await r.json();
      if (!disposed) showCapture(c, true);
    } catch (e) {
      if (!disposed) captureError(e);
    }
  };
  $("import").onchange = async () => {
    $("capture-status").classList.remove("error");
    const file = $("import").files[0];
    if (!file) return;
    try {
      if (file.size > 512 * 1024) throw Error("Capture exceeds 512 KiB");
      const c = JSON.parse(await file.text());
      if (!disposed) showCapture(c);
    } catch (e) {
      if (!disposed) captureError(e);
    }
    if (!disposed) $("import").value = "";
  };
  $("repetition").onchange = renderCapture;
  $("show-derived").onchange = renderCapture;
  $("download-capture").onclick = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(capture, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "queue-capture.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("check-native").onclick = () => {
    if (!capture) {
      $("native-feedback").textContent = "Select a native capture first.";
      return;
    }
    const r = decompose(
      capture.raw_samples[Number($("repetition").value) - 1].rows[2],
    );
    const dominant =
      r.wait > r.service ? "wait" : r.wait < r.service ? "service" : "equal";
    const intervalCorrect =
      $("native-answer").value !== "" &&
      Number($("native-answer").value) === r.wait;
    const dominantCorrect = radioValue("nativeDominant") === dominant;
    const observationCorrect = radioValue("nativeObservation") === "thread";
    nativePassed = intervalCorrect && dominantCorrect && observationCorrect;
    state.nativeCheck = nativePassed
      ? {
          run_id: capture.run_id,
          index: Number($("repetition").value),
          answer: r.wait,
        }
      : null;
    persist();
    $("native-feedback").textContent = nativePassed
      ? `Correct: ${r.start} − ${r.arrival} = ${r.wait} ns. Service = ${r.service} ns; latency = ${r.latency} ns. These add exactly. Inspect the next observation: scheduler events or thread CPU time could help partition service.`
      : (!intervalCorrect
          ? "Use the selected run’s R3 start minus arrival in raw ns (not logical ms or finish minus start). "
          : "Waiting interval correct. ") +
        (!dominantCorrect
          ? "Compare start − arrival against finish − start before choosing the larger interval. "
          : "Interval comparison correct. ") +
        (!observationCorrect
          ? "Wall time alone cannot establish CPU use: pair elapsed service with thread CPU time or blocked intervals."
          : "Your next observation distinguishes work from waiting.");
  };
  if (state.capture) {
    try {
      showCapture(state.capture.data, state.capture.archived, true);
    } catch (e) {
      captureError(e);
    }
  }
  $("mark-complete").onclick = () => {
    if (!transferPassed || !nativePassed) {
      $("completion-feedback").textContent =
        "Complete the independent model and native interval checks first. Your passed checks are saved locally.";
      return;
    }
    if (!$("native-reason").value.trim()) {
      $("completion-feedback").textContent =
        "Write your evidence and proposed next measurement in the native check first.";
      return;
    }
    state.completed = [...new Set([...state.completed, 1])];
    persist();
    $("completion-feedback").textContent =
      "Chapter 1 complete. Your interval and observation checks passed; your written reasoning is saved for human review.";
  };
  if (state.completed.includes(1))
    $("completion-feedback").textContent =
      "Chapter 1 previously marked complete.";
  if (transferPassed)
    $("transfer-feedback").textContent =
      "Previously passed. You can check your reasoning again.";
  if (nativePassed)
    $("native-feedback").textContent = "Previously passed for this repetition.";
  $("reset-lesson").onclick = () => {
    const otherProgress = {
      lessons: state.lessons,
      completed: state.completed.filter((id) => id !== 1),
    };
    state = { ...resetState(), ...otherProgress };
    persist();
    cleanup();
    cleanup = () => {};
    activeRoute = "";
    route();
  };
}
function route() {
  const [page = "", id = "", anchor = ""] = location.hash
    .replace(/^#\/?/, "")
    .split("/");
  // Same lesson deep links must not reset the current experiment.
  const key = page === "chapter" ? "chapter/" + id : page;
  if (key === activeRoute && page === "chapter") {
    if (anchor) requestAnimationFrame(() => $(anchor)?.scrollIntoView());
    return;
  }
  cleanup();
  cleanup = () => {};
  activeRoute = key;
  if (page === "start") main.innerHTML = start();
  else if (page === "contents") main.innerHTML = contents();
  else if (page === "status") main.innerHTML = status();
  else if (page === "chapter") {
    const c = manifest.chapters.find((c) => String(c.id) === id);
    if (!c)
      main.innerHTML =
        '<h1>Chapter not found</h1><a href="#/contents">Course contents</a>';
    else if (c.id === 1) {
      state.last = 1;
      state.visited = true;
      persist();
      main.innerHTML =
        '<p class="breadcrumb"><a href="#/contents">Course contents</a><span aria-hidden="true"> / </span><a href="#/contents">Part 1 — Follow one request</a><span aria-hidden="true"> / </span> Trace a request</p>' +
        lesson1;
      bindLesson();
    } else if (c.status === "released") {
      state.last = c.id;
      state.visited = true;
      persist();
      main.innerHTML = modelPage(c);
      cleanup = bindModelPage(c, state, persist, () => {
        activeRoute = "";
        route();
      });
    } else main.innerHTML = planned(c);
  } else main.innerHTML = home();
  document.title =
    (page === "chapter"
      ? (manifest.chapters.find((c) => String(c.id) === id)?.title ||
          "Chapter") + " · "
      : "") + "Systems Performance Lab";
  if (anchor) requestAnimationFrame(() => $(anchor)?.scrollIntoView());
  else {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}
try {
  const r = await fetch("manifest.json");
  if (!r.ok) throw Error("Manifest unavailable");
  manifest = await r.json();
  route();
  window.addEventListener("hashchange", route);
} catch (e) {
  main.innerHTML =
    '<h1>Course unavailable</h1><p>Reconnect and reload to recover the course assets.</p><button id="retry">Reload</button>';
  $("retry").onclick = () => location.reload();
}
$("offline").onclick = async () => {
  const status = $("offline-status");
  try {
    if (!("serviceWorker" in navigator))
      throw Error("Offline downloads require HTTPS or localhost.");
    $("offline").disabled = true;
    status.textContent = "Downloading required lesson assets…";
    await navigator.serviceWorker.register("sw.js");
    const registration = await navigator.serviceWorker.ready;
    await new Promise((resolve, reject) => {
      const channel = new MessageChannel(),
        timeout = setTimeout(
          () => reject(Error("Download timed out. Retry while online.")),
          30000,
        );
      channel.port1.onmessage = ({ data }) => {
        clearTimeout(timeout);
        if (data.ok) resolve();
        else reject(Error(data.error));
      };
      registration.active.postMessage({ type: "download" }, [channel.port2]);
    });
    status.textContent =
      "Offline download complete. You can reload this course without a connection.";
  } catch (e) {
    status.textContent = e.message;
  } finally {
    $("offline").disabled = false;
  }
};

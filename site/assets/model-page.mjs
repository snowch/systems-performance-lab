import { byId, partFor } from "./investigations/index.mjs";
import { createRunner } from "./runner.mjs";
import { renderNative, bindNative } from "./probe-view.mjs";
import { nativeGuide } from "./investigations/native-guides.mjs";
import { referenceList } from "./investigations/references.mjs";
import { evidenceVisual } from "./investigations/visuals.mjs";
import { extensionMarkup, bindExtension } from "./extension-view.mjs";
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const sectionEnd = new Set([7, 15, 24, 33, 42, 51, 58, 65, 73, 82, 90]);
function sourceLink(id) {
  return (
    "assets/investigations/part" + String(partFor(id)).padStart(2, "0") + ".mjs"
  );
}
const orderOptions = (spec) =>
  spec.transfer.options
    .map((o, i) => ({ ...o, index: i }))
    .sort((a, b) => ((a.index + spec.id) % 3) - ((b.index + spec.id) % 3));
export function modelPage(chapter) {
  const s = byId(chapter.id),
    i = s.input,
    incident = sectionEnd.has(s.id) || s.id >= 83;
  const prior = chapter.id - 1,
    next = chapter.id + 1;
  const native = s.native,
    guide = nativeGuide(s.id);
  return `<p class="breadcrumb"><a href="#/contents">Course contents</a><span aria-hidden="true"> / </span><a href="#/contents">Part ${chapter.part} — ${esc(chapter.partTitle)}</a><span aria-hidden="true"> / </span> ${esc(chapter.title)}</p>
 <div class="lesson-header"><div class="eyebrow">Chapter ${s.id} · ${incident ? "Incident investigation" : "Investigation"}</div><h1>${esc(s.question)}</h1><p class="lead">${esc(chapter.objective)}</p><div class="actions"><span class="badge model">${s.id === 8 ? "WASM checksum + analytical reference" : "Deterministic teaching model"}</span>${native ? '<span class="badge native">Related native evidence available</span>' : ""}<span class="badge">Physical verification pending</span></div></div>
 <nav class="lesson-stops" aria-label="Lesson stops"><strong>On this page</strong><ol><li><a href="#/chapter/${s.id}/predict">Prediction</a></li><li><a href="#/chapter/${s.id}/experiment">Experiment</a></li><li><a href="#/chapter/${s.id}/transfer">Independent check</a></li><li><a href="#/chapter/${s.id}/native">Native path</a></li></ol></nav>
 <div class="lesson-main">
 <section class="panel" id="predict"><div class="eyebrow">01 · Predict</div><h2>Prepare the investigation</h2><p>${esc(s.setup)}</p>
 ${incident ? '<label for="incident-hypotheses"><strong>Before inspecting: two competing explanations</strong></label><textarea id="incident-hypotheses" rows="3" placeholder="One explanation; another plausible explanation"></textarea>' : ""}
 ${s.id === 90 ? `<fieldset><legend>Choose a discriminating observation before revealing evidence</legend><label class="choice"><input type="radio" name="capstoneProbe" value="stage">Count arrivals, completions and both stage queues on each tick.</label><label class="choice"><input type="radio" name="capstoneProbe" value="total">Count total completed records only.</label><label class="choice"><input type="radio" name="capstoneProbe" value="cpu">Measure total CPU utilization only.</label></fieldset><button id="capstone-probe" class="secondary">Inspect observation</button><p id="capstone-feedback" role="status" class="feedback"></p>` : ""}
 <div class="model-prediction"><label for="model-predict"><strong>${esc(s.prediction.prompt)}</strong></label><div class="actions"><input id="model-predict" type="number" step="any" placeholder="Your prediction" inputmode="decimal"><button id="check-prediction-model" class="secondary">Check after running</button></div><p id="prediction-model-feedback" class="feedback" role="status"></p></div>
 <p class="hint">Start with the prepared input. Make a prediction, run, then change only the editable value. The model is not a measured hardware run.</p></section>
 <section class="panel section" id="experiment"><div class="eyebrow">02 · Run, inspect, change</div><h2>Test the model</h2><p>Change <strong>${esc(i.name)}</strong>. Inspect the named evidence column: <strong>${esc(s.columns[s.prediction.col])}</strong>. Step between evidence rows to compare observations. This is logical evidence; do not interpret model timing as browser or physical CPU timing.</p>
 <div class="experiment-workbench"><div class="editor"><div class="workbench-heading"><strong>Editable model</strong><span class="badge model">Logical evidence</span></div><div class="input-block"><label for="model-input">${esc(i.name)} (${esc(i.unit)})</label><input id="model-input" type="number" value="${i.initial}" min="${i.min}" max="${i.max}" step="1"><button id="model-reset-input" class="secondary">Restore starter</button><p class="hint">Whole numbers ${i.min}–${i.max}. All other assumptions are fixed.</p></div>
 <pre class="code model-source" tabindex="0" aria-label="Model calculation"><code>input = <span id="model-code-input">${i.initial}</span>;\n<span id="model-code-body">${s.id === 90 ? "// Inspect stage evidence first.\n// Model calculation revealed after your observation." : esc(s.calculate.toString())}</span></code></pre>
 <details><summary>Complete runnable source and model assumptions</summary><p>${esc(s.setup)}</p><p><a href="${sourceLink(s.id)}" download>Download chapter model module</a> · <a href="assets/investigations/common.mjs" download>Download common helpers</a></p>${s.id === 8 ? '<p><a href="workload/checksum.wat" download>Checksum WebAssembly source</a> · <a href="workload/checksum.wasm" download>Compiled module</a></p>' : ""}<p class="hint">Save the module and common helpers together. For a deterministic replay outside the browser with Node.js, use:</p><pre class="code">node --input-type=module -e "import chapters from './part${String(partFor(s.id)).padStart(2, "0")}.mjs'; import {runModel} from './common.mjs'; console.log(runModel(chapters.find(x=&gt;x.id===${s.id}), ${i.initial}))"</pre><p class="hint">The browser invokes this exact model in a bounded worker. The source is a program, not an archived measurement.</p></details><div class="actions runbar"><button id="model-run">Run model</button><button id="model-cancel" class="secondary" disabled>Cancel run</button></div></div>
 <div class="result" aria-labelledby="model-output-heading"><div class="section-heading"><h3 id="model-output-heading">Model output</h3><span class="badge model">Not measured</span></div><p id="model-run-status" role="status">Run to see evidence rows.</p>
 <div id="model-output" hidden><div class="step-controls"><button class="secondary" id="model-prev" aria-label="Previous evidence row">← Back</button><button class="secondary" id="model-next" aria-label="Next evidence row">Next →</button><output id="model-row-status" aria-live="polite"></output></div><div class="model-flow" aria-hidden="true"><span id="flow-input"></span><span>→</span><span id="flow-rule">Model rule</span><span>→</span><span id="flow-output"></span></div><div id="model-bars" class="model-bars" aria-hidden="true"></div><p class="hint" id="visual-description">The diagram uses the recorded model rows; the table provides exact evidence.</p><p class="hint scroll-hint">Scroll horizontally to read every column.</p><div class="table-scroll" role="region" tabindex="0" aria-label="Model evidence table"><table><caption>Model evidence; all quantities have the units specified in column headings.</caption><thead><tr>${s.columns.map((c) => '<th scope="col">' + esc(c) + "</th>").join("")}</tr></thead><tbody id="model-table-rows"></tbody></table></div><p class="note" id="model-insight"></p><button id="download-model" class="secondary">Download model evidence</button></div></div></div>
 <details id="model-worked" ${s.id === 90 ? "hidden" : ""}><summary>Worked reasoning and limits of this model</summary><p>${esc(s.explanation)}</p></details></section>
 <section class="panel section" id="transfer"><div class="eyebrow">03 · Independent diagnosis</div><h2>Check your reasoning</h2><p>${esc(s.transfer.prompt)}</p><fieldset><legend>Choose the defensible conclusion or next test</legend>${orderOptions(
   s,
 )
   .map(
     (o) =>
       `<label class="choice"><input type="radio" name="model-transfer" value="${o.index}">${esc(o.label)}</label>`,
   )
   .join("")}</fieldset>
 <button id="model-check-transfer">Check reasoning</button><p id="model-transfer-feedback" class="feedback" role="status"></p>
 ${incident ? '<label for="incident-notes"><strong>Write your incident reasoning</strong></label><p class="hint">State two competing explanations, the evidence that distinguishes them, one controlled intervention, and what would change your conclusion. Cite numeric evidence and units from the run. Your written work is saved for review, not graded by a text classifier.</p><textarea id="incident-notes" rows="5" placeholder="Hypotheses → observation → intervention → limitation"></textarea>' : ""}</section>
 <section class="panel section" id="native"><div class="eyebrow">04 · Native evidence and reproduction</div><h2>From the model to a Linux measurement</h2>${renderNative(s, guide)}${extensionMarkup(s.id)}</section>
 <section class="panel section" id="complete"><div class="eyebrow">05 · Reflect and continue</div><h2>What your evidence establishes</h2><p id="model-takeaway" ${s.id === 90 ? "hidden" : ""}>${esc(s.explanation)}</p><details><summary>Primary technical references and focused refreshers</summary><ul>${referenceList(
   chapter.part,
 )
   .map(
     ([name, url]) =>
       '<li><a href="' + esc(url) + '">' + esc(name) + "</a></li>",
   )
   .join(
     "",
   )}<li><a href="https://snowch.github.io/benchmarking-lab/chapters/start-here.html">Benchmarking Lab</a></li><li><a href="https://snowch.github.io/xv6-lab/">xv6 Lab</a></li></ul></details><div class="actions"><button id="model-complete">Mark lesson complete</button><button id="model-reset" class="secondary">Reset this lesson</button></div><p id="model-completion-feedback" class="feedback" role="status"></p></section>
 <div class="lesson-nav"><a class="button secondary" href="#/chapter/${prior}">← Previous chapter</a><a class="button secondary" href="#/contents">Course contents</a>${next <= 90 ? `<a class="button" href="#/chapter/${next}">Next chapter →</a>` : '<a class="button" href="#/">Course overview →</a>'}</div></div>`;
}
export function bindModelPage(chapter, state, persist, rerender) {
  const s = byId(chapter.id),
    incident = sectionEnd.has(s.id) || s.id >= 83;
  state.lessons ||= {};
  const progress = (state.lessons[s.id] ||= {
    input: String(s.input.initial),
    prediction: "",
    choice: "",
    checked: false,
    ran: false,
    ranInputs: [],
    predicted: false,
    notes: "",
    hypotheses: "",
    capstone: false,
  });
  let rows = [],
    step = 0,
    disposed = false,
    observedInput = null;
  const status = (text, err = false) => {
    $("model-run-status").textContent = text;
    $("model-run-status").classList.toggle("error", err);
    $("model-run").disabled =
      text === "Running…" || (s.id === 90 && !progress.capstone);
    $("model-cancel").disabled = text !== "Running…";
  };
  const runner = createRunner({
    makeWorker: () =>
      new Worker(new URL("./model-worker.mjs", import.meta.url), {
        type: "module",
      }),
    onStatus: status,
    onError: (m) => {
      status(m, true);
      $("model-output").hidden = true;
    },
    onSuccess: (data) => {
      rows = data;
      step = 0;
      progress.ran = true;
      progress.ranInputs = [
        ...new Set([...(progress.ranInputs || []), observedInput]),
      ].slice(-10);
      persist();
      $("model-output").hidden = false;
      status("Run complete. Inspect the evidence and step through the rows.");
      if (s.id === 90) {
        $("model-worked").hidden = false;
        $("model-takeaway").hidden = false;
      }
      render();
    },
  });
  const sel = (name) =>
    document.querySelector('input[name="' + name + '"]:checked')?.value ?? "";
  function render() {
    const col = s.prediction.col;
    $("model-prev").disabled = step === 0;
    $("model-next").disabled = step === rows.length - 1;
    $("model-row-status").textContent =
      `Row ${step + 1}/${rows.length} · ${rows[step][0]}`;
    $("flow-rule").textContent =
      s.id === 90 ? "Worker → output stage" : chapter.title;
    $("flow-input").textContent =
      `${s.input.name}: ${observedInput} ${s.input.unit}`;
    $("flow-output").textContent = `${s.columns[col]}: ${rows[step][col]}`;
    const visual = evidenceVisual(s, rows, step, observedInput);
    $("model-bars").innerHTML = visual.html;
    $("visual-description").textContent = visual.description;
    $("model-table-rows").innerHTML = rows
      .map(
        (r, i) =>
          `<tr class="${i === step ? "current" : ""}"><th scope="row">${esc(r[0])}</th>${r
            .slice(1)
            .map((v) => "<td>" + esc(v) + "</td>")
            .join("")}</tr>`,
      )
      .join("");
    $("model-insight").textContent =
      `Evidence row ${s.prediction.row + 1}: ${s.columns[col]} = ${rows[s.prediction.row][col]}. Compare the model assumptions and units before making a conclusion.`;
  }
  $("model-input").value = progress.input;
  $("model-code-input").textContent = progress.input;
  $("model-predict").value = progress.prediction;
  $("model-input").oninput = () => {
    progress.input = $("model-input").value;
    $("model-code-input").textContent = progress.input || "…";
    runner.cancel();
    $("model-output").hidden = true;
    rows = [];
    observedInput = null;
    $("prediction-model-feedback").textContent =
      "Input changed. Make a prediction for this input, then run.";
    status("Input changed. Run to obtain new evidence.");
    persist();
  };
  $("model-predict").oninput = () => {
    progress.prediction = $("model-predict").value;
    persist();
  };
  $("model-reset-input").onclick = () => {
    $("model-input").value = s.input.initial;
    $("model-input").dispatchEvent(new Event("input"));
  };
  $("model-run").onclick = () => {
    const n = Number($("model-input").value);
    $("model-output").hidden = true;
    rows = [];
    if (
      !Number.isSafeInteger(n) ||
      n < s.input.min ||
      n > s.input.max ||
      $("model-input").value === ""
    ) {
      status("Enter a whole number within the stated range.", true);
      return;
    }
    observedInput = n;
    runner.run({ id: s.id, input: n });
  };
  $("model-cancel").onclick = () => runner.cancel();
  $("download-model").onclick = async () => {
    if (!rows.length) return;
    let revision = null;
    try {
      const inv = await fetch("asset-manifest.json").then((r) => r.json());
      revision = inv.sha256[sourceLink(s.id)] || null;
    } catch {}
    const evidence = {
      schema_version: 1,
      source_sha256: revision,
      kind:
        s.id === 8
          ? "deterministic-wasm-model"
          : "deterministic-analytical-model",
      chapter: s.id,
      input: { name: s.input.name, value: observedInput, unit: s.input.unit },
      columns: s.columns,
      rows,
      assumptions: s.setup,
      source: sourceLink(s.id),
      limitations: s.explanation,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(evidence, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "model-chapter-" + s.id + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("model-prev").onclick = () => {
    if (step > 0) {
      step--;
      render();
    }
  };
  $("model-next").onclick = () => {
    if (step < rows.length - 1) {
      step++;
      render();
    }
  };
  $("check-prediction-model").onclick = () => {
    if (rows.length && $("model-predict").value !== "") {
      progress.predicted = true;
      persist();
    }
    $("prediction-model-feedback").textContent = !rows.length
      ? "Run the current input first."
      : $("model-predict").value === ""
        ? "Enter a prediction first."
        : Math.abs(
              Number($("model-predict").value) -
                rows[s.prediction.row][s.prediction.col],
            ) < 0.00051
          ? "Correct. The predicted quantity matches the model output."
          : `Not quite. Inspect row ${s.prediction.row + 1}, ${s.columns[s.prediction.col]}: ${rows[s.prediction.row][s.prediction.col]}. Explain the difference using the model rule.`;
  };
  for (const radio of document.querySelectorAll(
    'input[name="model-transfer"]',
  )) {
    radio.checked = radio.value === progress.choice;
    radio.onchange = () => {
      progress.choice = radio.value;
      progress.checked = false;
      persist();
    };
  }
  $("model-check-transfer").onclick = () => {
    const value = sel("model-transfer"),
      option = value === "" ? null : s.transfer.options[Number(value)];
    progress.checked = !!option?.correct;
    persist();
    $("model-transfer-feedback").textContent = option
      ? option.feedback
      : "Choose an explanation first.";
  };
  if (progress.checked)
    $("model-transfer-feedback").textContent =
      "Previously passed. You may inspect the feedback again.";
  if (incident) {
    $("incident-hypotheses").value = progress.hypotheses || "";
    $("incident-hypotheses").oninput = () => {
      progress.hypotheses = $("incident-hypotheses").value;
      persist();
    };
    $("incident-notes").value = progress.notes;
    $("incident-notes").oninput = () => {
      progress.notes = $("incident-notes").value;
      persist();
    };
  }
  if (s.id === 90) {
    function reveal() {
      if (progress.capstone) {
        if (progress.ran) {
          $("model-worked").hidden = false;
          $("model-takeaway").hidden = false;
        }
        $("capstone-feedback").textContent =
          "Stage evidence distinguishes where backlog grows. Run the incident and intervention on identical arrivals.";
        $("model-run").disabled = false;
        $("flow-rule").textContent = "Worker → output stage";
        $("model-code-body").textContent = s.calculate.toString();
      } else $("model-run").disabled = true;
    }
    if (progress.capstone)
      document.querySelector("input[name=capstoneProbe][value=stage]").checked =
        true;
    $("capstone-probe").onclick = () => {
      if (!$("incident-hypotheses").value.trim()) {
        $("capstone-feedback").textContent =
          "Write two competing hypotheses before choosing evidence.";
        return;
      }
      if (sel("capstoneProbe") === "stage") {
        progress.capstone = true;
        persist();
        reveal();
      } else
        $("capstone-feedback").textContent =
          "That observation does not localize the queue. Choose the stage boundaries and reconcile counts.";
    };
    reveal();
  }
  $("model-complete").onclick = () => {
    if (
      (progress.ranInputs || []).length < 2 ||
      !progress.predicted ||
      !progress.checked ||
      (incident && (!progress.notes.trim() || !progress.hypotheses?.trim())) ||
      (s.id === 90 &&
        ![1, 2].every((n) => (progress.nativeChecks || []).includes(n)))
    ) {
      $("model-completion-feedback").textContent =
        "Run two distinct inputs, check a prediction, pass the independent check" +
        (incident
          ? ", and write your initial hypotheses and incident reasoning"
          : "") +
        " first." +
        (s.id === 90
          ? " Check both native output-target recordings (1 and 2 ms) as well."
          : "");
      return;
    }
    state.completed = [...new Set([...state.completed, s.id])];
    persist();
    $("model-completion-feedback").textContent =
      "Chapter complete. Model checks passed; physical verification is a separate status.";
  };
  if (state.completed.includes(s.id))
    $("model-completion-feedback").textContent = "Previously marked complete.";
  $("model-reset").onclick = () => {
    delete state.lessons[s.id];
    state.completed = state.completed.filter((id) => id !== s.id);
    persist();
    rerender();
  };
  const nativeCleanup = bindNative(s, () => disposed, progress, persist);
  const extensionCleanup = bindExtension(s.id, () => disposed);
  return () => {
    disposed = true;
    runner.cancel();
    nativeCleanup?.();
    extensionCleanup?.();
  };
}

export const lesson1 = `
<div class="lesson-header">
  <div class="eyebrow">Part 1 · Chapter 1 · Follow one request</div>
  <h1>Where did one request spend its time?</h1>
  <p class="lead">The collector receives a record, waits for a worker, transforms the record, then acknowledges it. A slow request might spend most of its life before the worker even starts. Find out which.</p>
  <div class="actions"><span class="badge model">Deterministic WASM model</span><span class="badge native">Recorded Linux evidence</span><span class="badge">Pi 5 verification pending</span></div>
</div>
<nav class="lesson-stops" aria-label="Lesson stops">
  <strong>On this page</strong>
  <ol><li><a href="#/chapter/1/predict">Prediction</a></li><li><a href="#/chapter/1/experiment">Experiment</a></li><li><a href="#/chapter/1/transfer">Independent diagnosis</a></li><li><a href="#/chapter/1/native">Native evidence</a></li><li><a href="#/chapter/1/complete">Takeaway</a></li></ol>

</nav>
<div class="lesson-layout">
<div class="lesson-main">
<section id="predict" class="panel">
  <div class="eyebrow">01 · Predict before running</div>
  <h2>Three arrivals. One worker.</h2>
  <p>The page prepares three records arriving at logical times 0, 1 and 2 ms. The worker serves requests in arrival order (FIFO), without preemption: it finishes one record before taking the next. Every record needs 2 logical ms of service. At simultaneous events we release the worker, admit arrivals, then start the next record.</p>
  <div class="grid two">
    <div class="card"><strong>Ready queue</strong><p class="muted">Records accumulate when the worker is occupied.</p><div class="mechanism" aria-label="Requests 2 and 3 queued"><span>R2</span><span>R3</span><span aria-hidden="true">→</span></div></div>
    <div class="card"><strong>Worker</strong><p class="muted">One active request. Finish frees the worker.</p><div class="mechanism worker-box"><span>R1 · collecting</span><span aria-hidden="true">→ ack</span></div></div>
  </div>
  <label for="prediction"><strong>At what logical millisecond will request 3 finish?</strong></label>
  <div class="actions"><input type="number" id="prediction" min="0" max="300" placeholder="Time in ms"><button id="check-prediction" class="secondary">Check prediction</button></div>
  <p id="prediction-feedback" class="feedback" role="status"></p>
  <p class="hint">Make a prediction before running; if it is wrong, that is useful evidence.</p>
</section>
<section class="panel section" id="experiment">
  <div class="eyebrow">02 · Run, inspect, change</div>
  <h2>Step through the collector</h2>
  <p>Run unchanged first. Look at <strong>request 3</strong> in the output table. Then change only <strong>service_ms</strong> from 2 to 1 and run again. The input is passed to the complete WebAssembly program linked below; the annotated equivalent shows its three operations. All times here are logical model ms, not timing of your browser or hardware.</p>
  <div class="experiment-workbench">
  <div class="editor">
    <div class="workbench-heading"><strong>Queue program</strong><span class="badge">WebAssembly</span></div>
    <div class="input-block"><label for="service">Editable field: service_ms (logical ms)</label>
    <input id="service" type="number" min="1" max="100" step="1" inputmode="numeric" aria-describedby="service-help"><button class="secondary" id="reset-input">Reset input</button>
    <p id="service-help" class="hint">Whole numbers 1–100. Three fixed arrivals; one worker; no scheduler, network or disk.</p></div>
    <div class="code code-annotated" aria-label="Annotated equivalent of the queue program">
      <span class="code-line" id="line-config"><span class="code-text">service_ms = <span id="code-service">2</span>;</span></span>
      <span class="code-line"><span class="code-text">worker_free = 0;</span></span>
      <span class="code-line"><span class="code-text">for (i = 0; i &lt; 3; i++) {</span></span>
      <span class="code-line" id="line-arrival"><span class="code-text">  arrival = i; // record received</span></span>
      <span class="code-line" id="line-start"><span class="code-text">  start = max(arrival, worker_free);</span></span>
      <span class="code-line" id="line-finish"><span class="code-text">  finish = start + service_ms;</span></span>
      <span class="code-line"><span class="code-text">  worker_free = finish; // instant ack</span></span>
      <span class="code-line"><span class="code-text">  emit(i + 1, arrival, start, finish);</span></span>
      <span class="code-line"><span class="code-text">}</span></span>
    </div>
    <details><summary>Read the complete compiled program (WebAssembly text)</summary><pre class="code" id="wasm-source">Loading…</pre><a href="workload/queue.wat" download>Download queue.wat</a> · <a href="workload/queue.wasm" download>Download queue.wasm</a></details>
    <div class="actions runbar"><button id="run">Run queue</button><button id="cancel" class="secondary" disabled>Cancel run</button></div>
  </div>
  <div class="result" aria-labelledby="output-heading">
    <div class="section-heading"><h3 id="output-heading">Queue output</h3><span class="badge model">Model · logical ms</span></div>
    <p id="run-status" role="status">Run the queue to see the event rows.</p>
    <div id="output" hidden>
      <div class="step-controls"><button id="prev" class="secondary" aria-label="Previous event">← Back</button><button id="next" class="secondary" aria-label="Next event">Next →</button><output id="event-status" aria-live="polite"></output></div>
      <div id="timeline" class="timeline" aria-hidden="true"></div>
      <div class="legend"><span><i class="wait"></i> Waiting</span><span><i class="service"></i> With worker</span><span>│ Current event (logical ms)</span></div>
      <p class="hint scroll-hint">On small screens, scroll the table for service and latency.</p>
      <div class="table-scroll" role="region" tabindex="0" aria-label="Queue output table, scroll horizontally if needed">
        <table><caption class="muted">Arrival/start/finish; acknowledgement = finish in this model.</caption><thead><tr><th scope="col">Request</th><th scope="col">Arrival</th><th scope="col">Start</th><th scope="col">Finish</th><th scope="col">Wait</th><th scope="col">Service</th><th scope="col">Latency</th></tr></thead><tbody id="model-rows"></tbody></table>
      </div>
      <p id="model-reason" class="note"></p>
    </div>
  </div>
  </div>
  <details><summary>Worked reasoning: why waiting changes</summary><p>With 2 ms of service, worker availability moves from 0 to 2 to 4. Starts are 0, 2, 4; finishes are 2, 4, 6. R3 waited 4 − 2 = 2 ms and spent 6 − 2 = 4 ms end to end. The service decreased to 1 ms: availability becomes 0, 1, 2, so R3 starts on arrival at 2, finishes at 3 and waits 0. The arrival spacing now matches the service time.</p><p>Use the identity <strong>finish − arrival = (start − arrival) + (finish − start)</strong>. Acknowledgement is instantaneous in the model; real acknowledgements may have further delay.</p></details>
</section>
<section class="panel section" id="transfer">
  <div class="eyebrow">03 · Independent diagnosis</div>
  <h2>Would another worker help?</h2>
  <p>Two unfamiliar requests have equal latency of 4 ms. Before seeing their events, choose the observation that distinguishes waiting in the ready queue from time with a worker.</p>
  <fieldset id="observation"><legend>Which timestamps do you want?</legend>
    <label class="choice"><input type="radio" name="observe" value="finish">Finish only — compare which completed first.</label>
    <label class="choice"><input type="radio" name="observe" value="all">Arrival, worker start, finish — split each interval.</label>
    <label class="choice"><input type="radio" name="observe" value="arrival">Arrival only — compare when the requests entered.</label>
  </fieldset>
  <button id="reveal" class="secondary">Inspect chosen evidence</button><p id="observe-feedback" class="feedback" role="status"></p>
  <div id="transfer-evidence" hidden>
    <span class="badge model">Illustrative model case · ms (not captured)</span>
    <div class="table-scroll" tabindex="0" role="region" aria-label="Illustrative request evidence"><table><thead><tr><th>Request</th><th>Arrival</th><th>Worker start</th><th>Finish</th></tr></thead><tbody><tr><td>A</td><td>0</td><td>3</td><td>4</td></tr><tr><td>B</td><td>0</td><td>0</td><td>4</td></tr></tbody></table></div>
    <fieldset><legend>Where would you test another worker first?</legend>
      <label class="choice"><input type="radio" name="diagnosis" value="a">A: most of the delay precedes worker start.</label>
      <label class="choice"><input type="radio" name="diagnosis" value="b">B: the worker takes longer, so another worker must help.</label>
      <label class="choice"><input type="radio" name="diagnosis" value="both">Both: their end-to-end times match.</label>
    </fieldset>
    <fieldset><legend>For B, which next observation distinguishes CPU work from an internal wait?</legend>
      <label class="choice"><input type="radio" name="nextMeasurement" value="cpu">Compare worker on-CPU time with the wall-clock service interval; trace blocked intervals if available.</label>
      <label class="choice"><input type="radio" name="nextMeasurement" value="finish">Record another finish timestamp only.</label>
      <label class="choice"><input type="radio" name="nextMeasurement" value="workers">Double the workers immediately; assume every delay is a queue.</label>
    </fieldset>
    <button id="check-transfer">Check reasoning</button><p id="transfer-feedback" class="feedback" role="status"></p>
  </div>
</section>
<section class="panel section" id="native">
  <div class="eyebrow">04 · Analyse a native run</div>
  <h2>A collector on a Linux host</h2>
  <p>Now investigate actual monotonic timestamps, not logical time. A real producer enqueues three records; a POSIX worker computes a checksum and waits to model an internal delay. Scheduling, wake-ups and timer granularity perturb the observed times. The captures are immutable: editing the model above does not change a recording. Two separately executed native configurations are available. Compare their raw samples, but note the runs were not interleaved, so do not claim a controlled speedup.</p>
  <div class="actions"><label for="archive-choice">Recorded input</label><select id="archive-choice"><option value="captures/queue-linux.json">2 ms requested service</option><option value="captures/queue-linux-1ms.json">1 ms requested service</option></select><button id="load-archive">Open recorded native run</button><label for="import">or import your own JSON capture</label><input id="import" type="file" accept=".json,application/json"></div>
  <p id="capture-status" role="status">No capture selected. Imports stay in this browser; use Reset lesson progress to remove your local copy.</p>
  <div id="capture-view" hidden>
    <div class="section-heading"><h3>Raw request evidence</h3><span class="badge native" id="capture-kind"></span></div>
    <dl class="metadata" id="capture-meta"></dl>
    <label for="repetition"><strong>Independent repetition</strong></label> <select id="repetition"></select>
    <label class="choice"><input id="show-derived" type="checkbox"> Show derived intervals alongside raw timestamps</label>
    <p class="hint scroll-hint">On small screens, scroll the table to inspect all columns.</p>
    <div class="table-scroll" tabindex="0" role="region" aria-label="Raw native timestamp table"><table id="native-table"></table></div>
    <p id="native-summary" class="note"></p>
    <details><summary>Capabilities, event states, exact command, and raw JSON</summary><pre id="raw-capture" class="code"></pre><button id="download-capture" class="secondary">Download this capture</button></details>
  </div>
    <details><summary>Measure on my machine (Linux with POSIX threads)</summary>
      <p>Save both files in one directory: <a href="workload/native_queue.c" download>native_queue.c</a> and <a href="workload/capture.py" download>capture.py</a>. Requires Python 3 and a C compiler. No root privileges, network traffic or storage stress. Runs are limited to 1–20 repetitions and 1–100 ms service. The collector checks output, probes permissions without escalation, uses a temporary directory and removes its binary and perf data.</p>
      <pre class="code">python3 capture.py --service-ms 2 --repetitions 5 --output queue.json
python3 capture.py --service-ms 1 --repetitions 5 --output queue-1ms.json</pre>
      <p>Import queue.json with the file control. Compare identities first; independent timings can differ. For a fair A/B speed comparison, interleave configurations, preserve raw results and report variability. Neither capture by itself proves a causal speedup.</p>
      <p><a href="captured-run-format.json" download>Capture schema</a> · <a href="workload/native_queue.c">Read native source</a></p>
    </details>
  <h3>Independent native check</h3>
  <p>A telemetry operator reports that the third record is slow even though its checksum matches. You have the run capture, not the model. Decide which interval accounts for the delay and what you would measure next. For the selected repetition, calculate how long the third record waited before worker start and cite the actual timestamps.</p>
  <label for="native-answer">Account for waiting (enter a measured number in ns)</label><input id="native-answer" type="number" min="0" step="1" placeholder="Waiting ns">
  <fieldset><legend>Which measured interval is larger for this request?</legend>
      <label class="choice"><input name="nativeDominant" value="wait" type="radio">Arrival to worker start (queue wait)</label>
      <label class="choice"><input name="nativeDominant" value="service" type="radio">Worker start to finish (elapsed service)</label>
      <label class="choice"><input name="nativeDominant" value="equal" type="radio">Exactly equal</label>
    </fieldset>
    <fieldset><legend>What would you measure next to determine whether the worker is CPU-bound?</legend>
      <label class="choice"><input name="nativeObservation" type="radio" value="thread">Per-thread CPU time alongside elapsed service; blocked intervals if trace access permits.</label>
      <label class="choice"><input name="nativeObservation" type="radio" value="finish">One more finish timestamp only.</label>
      <label class="choice"><input name="nativeObservation" type="radio" value="clock">Replace the clock; assume every delay is measurement error.</label>
    </fieldset>
    <label for="native-reason"><strong>Explain the evidence supporting your conclusion.</strong></label>
  <textarea id="native-reason" placeholder="Cite arrival, start or finish; propose a test that would separate two explanations."></textarea>
  <button id="check-native">Check measured interval</button><p id="native-feedback" class="feedback" role="status"></p>
  <p class="hint">The numerical and interval checks use the selected repetition, not fixed native timings. Your written reasoning remains available for human review.</p>
</section>
<section class="panel section" id="complete">
  <div class="eyebrow">05 · Reflect and continue</div>
  <h2>What your evidence establishes</h2>
  <p>The deterministic model proves the timing identity for its assumptions. Native timestamps establish elapsed intervals for that target and invocation, not CPU consumption, general Pi performance, or the cause of an internal wait. A faster worker can eliminate queueing under the given arrival spacing; adding capacity remains a hypothesis until tested.</p><p>Technical reading: <a href="https://pubs.opengroup.org/onlinepubs/9799919799/functions/clock_gettime.html">POSIX monotonic clock</a> and <a href="https://pubs.opengroup.org/onlinepubs/9799919799/functions/pthread_cond_wait.html">condition variables</a>. See <a href="NOTICE.md">provenance and references</a> for the original source and evidence boundaries.</p>
  <div class="actions"><button id="mark-complete">Mark lesson complete</button><button id="reset-lesson" class="secondary">Reset lesson progress</button></div>
  <p id="completion-feedback" class="feedback" role="status"></p>
</section>
<div class="lesson-nav"><a class="button secondary" href="#/start">← Start here</a><a class="button secondary" href="#/contents">All chapters</a><a class="button" href="#/chapter/2">Next chapter →</a></div>
</div>

</div>`;

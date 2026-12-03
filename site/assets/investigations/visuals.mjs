// Original mechanism diagrams generated from model rows, not measured charts.
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const bar = (width, cls = "") =>
  `<span class="${cls}" style="width:${Math.max(0, Math.min(100, width))}%"></span>`;
export function evidenceVisual(spec, rows, step, input) {
  const id = spec.id,
    col = spec.prediction.col;
  if (id === 61) {
    const parse = rows[0][1],
      checksum = rows[1][1],
      flush = rows[2][1],
      collector = parse + checksum;
    const tile = (label, width, active) =>
      width
        ? '<div class="flame-tile ' +
          (active ? "chosen" : "") +
          '" style="width:' +
          width +
          '%"><span>' +
          esc(label) +
          "</span></div>"
        : "";
    return {
      html:
        '<div class="flame-diagram"><div class="flame-level">' +
        tile("parse " + parse + "%", parse, step === 0) +
        tile("checksum " + checksum + "%", checksum, step === 1) +
        tile("flush " + flush + "%", flush, step === 2) +
        '</div><div class="flame-level">' +
        tile("collector " + collector + "%", collector, step === 3) +
        tile("other " + flush + "%", flush, step === 2) +
        '</div><div class="flame-level">' +
        tile("all sampled stacks · 100%", 100, false) +
        "</div></div>",
      description:
        "Model flame graph: width is inclusive sampled stack share. The root spans 100%; child widths partition their parent. Neither horizontal position nor width is time order.",
    };
  }
  if (id === 27) {
    const ways = 2 ** input,
      sets = 8 / ways,
      state = Array.from({ length: sets }, () => []);
    for (const r of rows.slice(0, step + 1)) {
      const set = state[r[1] % sets],
        hit = set.indexOf(r[1]);
      if (hit >= 0) set.splice(hit, 1);
      else if (set.length === ways) set.shift();
      set.push(r[1]);
    }
    const row = rows[step];
    return {
      html: `<div class="cache-diagram"><p><strong>Access ${row[0]}: line ${row[1]} → set ${row[1] % sets} · ${row[2] ? "hit" : "miss"}</strong></p>${state.map((entries, i) => '<div class="cache-set ' + (i === row[1] % sets ? "chosen" : "") + '"><strong>Set ' + i + "</strong><div>" + Array.from({ length: ways }, (_, j) => '<span class="cache-slot">' + (entries[j] === undefined ? "—" : "L" + entries[j]) + "</span>").join("") + "</div></div>").join("")}</div>`,
      description:
        "Eight logical cache lines, grouped by the chosen number of ways. Each step replays accesses through the selected row; leftmost occupied slot is least recently used. The event table is the text equivalent.",
    };
  }
  const timelineColumns = { 2: [1, 2, 3], 14: [1, 2, 3], 40: [null, 1, 2] };
  if (timelineColumns[id]) {
    const [arrival, start, finish] = timelineColumns[id],
      max = Math.max(1, ...rows.map((r) => r[finish]));
    return {
      html: rows
        .map((r, i) => {
          const a = arrival === null ? 0 : r[arrival],
            s = r[start],
            f = r[finish];
          return `<div class="model-bar-row ${i === step ? "active" : ""}"><span>${esc(r[0])}</span><div class="track evidence-track"><span class="segment wait" style="left:${(100 * a) / max}%;width:${(100 * (s - a)) / max}%"></span><span class="segment service" style="left:${(100 * s) / max}%;width:${(100 * (f - s)) / max}%"></span></div><strong>${f} ms</strong></div>`;
        })
        .join(""),
      description:
        "Logical timeline aligned at 0 ms: amber is waiting, teal is elapsed service, blank before arrival. End labels and exact boundaries appear in the table.",
    };
  }
  if ([36, 37, 62].includes(id)) {
    const max = Math.max(1, ...rows.map((r) => r[2]));
    return {
      html: rows
        .map(
          (r, i) =>
            `<div class="model-bar-row ${i === step ? "active" : ""}"><span>${esc(r[0])}</span><div class="track evidence-track"><span class="segment ${/Wait|Blocked|Runnable/i.test(r[0]) ? "wait" : "service"}" style="left:${(100 * r[1]) / max}%;width:${(100 * (r[2] - r[1])) / max}%"></span></div><strong>${r[3]} ms</strong></div>`,
        )
        .join(""),
      description:
        "Logical event timeline shown at a common time scale. Amber marks waiting, teal marks other intervals. Each row is aligned to the exact modeled start and end timestamps in the table.",
    };
  }
  const queueColumns = { 5: [2, 3], 56: [1, 2], 87: [1, 2], 90: [2, 3] };
  if (queueColumns[id]) {
    const [a, b] = queueColumns[id],
      max = Math.max(1, ...rows.flatMap((r) => [r[a], r[b]]));
    return {
      html:
        `<div class="legend"><span><i class="wait"></i> ${esc(spec.columns[a])}</span><span><i class="service"></i> ${esc(spec.columns[b])}</span></div>` +
        rows
          .map(
            (r, i) =>
              `<div class="model-bar-row ${i === step ? "active" : ""}"><span>${esc(r[0])}</span><div class="double-track"><div class="model-bar-track">${bar((r[a] / max) * 100, "queue-a")}</div><div class="model-bar-track">${bar((r[b] / max) * 100, "queue-b")}</div></div><strong>${r[a]} / ${r[b]}</strong></div>`,
          )
          .join(""),
      description:
        "Both model queues use the same occupancy scale; inspect their growth independently. The labels give exact counts for the two stages. This is not a native queue trace.",
    };
  }
  const values = rows.map((r) => Number(r[col])),
    max = Math.max(1, ...values.map(Math.abs));
  return {
    html: rows
      .map(
        (r, i) =>
          `<div class="model-bar-row ${i === step ? "active" : ""}"><span>${esc(r[0])}</span><div class="model-bar-track">${bar((Math.abs(values[i]) / max) * 100)}</div><strong>${esc(r[col])}</strong></div>`,
      )
      .join(""),
    description:
      "Bars show magnitudes of the selected numeric column; signed values and exact units are in the table.",
  };
}

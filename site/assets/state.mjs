const key = "systems-performance-lab:v1";
const defaults = () => ({
  service: "2",
  prediction: "",
  diagnosis: "",
  nextMeasurement: "",
  nativeAnswer: "",
  nativeReason: "",
  nativeDominant: "",
  nativeObservation: "",
  completed: [],
  last: 1,
  visited: false,
  transferPassed: false,
  capture: null,
  selectedRun: 1,
  nativeCheck: null,
  lessons: {},
});
export function loadState(storage) {
  try {
    const s = JSON.parse(
      (storage ?? globalThis.localStorage).getItem(key) || "null",
    );
    if (!s || typeof s !== "object") return defaults();
    const d = defaults();
    for (const k of [
      "service",
      "prediction",
      "diagnosis",
      "nextMeasurement",
      "nativeAnswer",
      "nativeReason",
      "nativeDominant",
      "nativeObservation",
    ]) {
      if (typeof s[k] === "string") d[k] = s[k].slice(0, 4000);
    }
    if (Array.isArray(s.completed))
      d.completed = [
        ...new Set(
          s.completed.filter((x) => Number.isInteger(x) && x >= 1 && x <= 90),
        ),
      ];
    if (Number.isInteger(s.last) && s.last >= 1 && s.last <= 90)
      d.last = s.last;
    d.visited = s.visited === true;
    d.transferPassed = s.transferPassed === true;
    if (
      s.capture &&
      typeof s.capture === "object" &&
      typeof s.capture.archived === "boolean"
    )
      d.capture = s.capture;
    if (
      Number.isInteger(s.selectedRun) &&
      s.selectedRun >= 1 &&
      s.selectedRun <= 20
    )
      d.selectedRun = s.selectedRun;
    if (s.nativeCheck && typeof s.nativeCheck === "object")
      d.nativeCheck = s.nativeCheck;
    if (
      s.lessons &&
      typeof s.lessons === "object" &&
      !Array.isArray(s.lessons)
    ) {
      for (const [id, v] of Object.entries(s.lessons)) {
        if (
          !/^\d+$/.test(id) ||
          Number(id) < 2 ||
          Number(id) > 90 ||
          !v ||
          typeof v !== "object"
        )
          continue;
        const next = {
          input: typeof v.input === "string" ? v.input.slice(0, 30) : "",
          prediction:
            typeof v.prediction === "string" ? v.prediction.slice(0, 30) : "",
          choice: ["0", "1", "2"].includes(v.choice) ? v.choice : "",
          checked: v.checked === true,
          ran: v.ran === true,
          ranInputs: Array.isArray(v.ranInputs)
            ? v.ranInputs.filter(Number.isSafeInteger).slice(-10)
            : [],
          predicted: v.predicted === true,
          notes: typeof v.notes === "string" ? v.notes.slice(0, 8000) : "",
          hypotheses:
            typeof v.hypotheses === "string" ? v.hypotheses.slice(0, 8000) : "",
          capstone: v.capstone === true,
          nativeChecks: Array.isArray(v.nativeChecks)
            ? v.nativeChecks.filter(
                (n) => Number.isInteger(n) && n >= 1 && n <= 8,
              )
            : [],
        };
        if (
          Number.isInteger(v.probeRepetition) &&
          v.probeRepetition >= 1 &&
          v.probeRepetition <= 20
        )
          next.probeRepetition = v.probeRepetition;
        if (
          v.nativeCapture &&
          typeof v.nativeCapture === "object" &&
          JSON.stringify(v.nativeCapture).length <= 262144
        )
          next.nativeCapture = v.nativeCapture;
        d.lessons[id] = next;
      }
    }
    return d;
  } catch {
    return defaults();
  }
}
export function saveState(state, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
export function resetState(storage) {
  const s = defaults();
  saveState(s, storage);
  return s;
}

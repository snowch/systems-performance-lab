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

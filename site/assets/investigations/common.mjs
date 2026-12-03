// Models are original, deterministic arithmetic; all units appear in column labels.
export const round = (x) => Math.round(x * 1000) / 1000;
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const mean = (a) => sum(a) / a.length;
export const seq = (n) => Array.from({ length: n }, (_, i) => i);
export const percentile = (a, p) =>
  [...a].sort((a, b) => a - b)[Math.ceil((a.length * p) / 100) - 1];
export const queue = (arrivals, service, workers = 1) => {
  const free = Array(workers).fill(0);
  return arrivals.map((arrival, i) => {
    const w = free.indexOf(Math.min(...free)),
      start = Math.max(arrival, free[w]),
      finish = start + service;
    free[w] = finish;
    return [i + 1, arrival, start, finish, start - arrival, finish - arrival];
  });
};
export const check = (prompt, correct, wrong1, wrong2) => ({
  prompt,
  options: [correct, wrong1, wrong2].map(([label, feedback], i) => ({
    label,
    feedback,
    correct: i === 0,
  })),
});
export function lab(
  id,
  question,
  setup,
  input,
  columns,
  calculate,
  prediction,
  explanation,
  transfer,
  native = null,
) {
  const [name, initial, min, max, unit] = input;
  const [prompt, row, col] = prediction;
  return {
    id,
    question,
    setup,
    input: { name, initial, min, max, unit, step: 1 },
    columns,
    calculate,
    prediction: { prompt, row, col },
    explanation,
    transfer,
    native,
  };
}
export function runModel(spec, input) {
  if (
    !Number.isSafeInteger(input) ||
    input < spec.input.min ||
    input > spec.input.max
  )
    throw Error("Enter a whole number within the stated bounds.");
  const rows = spec.calculate(input);
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 128 ||
    rows.some(
      (r) =>
        !Array.isArray(r) ||
        r.length !== spec.columns.length ||
        r.some(
          (v) =>
            typeof v !== "string" &&
            (typeof v !== "number" || !Number.isFinite(v)),
        ),
    )
  )
    throw Error("Invalid model output.");
  return rows;
}

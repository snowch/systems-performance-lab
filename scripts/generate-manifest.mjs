import { parts } from "./manifest-data.mjs";
import { writeFile } from "node:fs/promises";
let id = 0;
const chapters = parts.flatMap(([part, entries], index) =>
  entries.map(([title, objective]) => {
    id++;
    const released = id === 1;
    return {
      id,
      part: index + 1,
      partTitle: part,
      title,
      objective,
      route: "#/chapter/" + id,
      prerequisites: id === 1 ? ["Basic C and shell literacy"] : [id - 1],
      status: released ? "released" : "planned",
      editableInputs: released
        ? [
            {
              name: "service_ms",
              default: 2,
              min: 1,
              max: 100,
              units: "logical ms",
            },
          ]
        : [],
      evidenceTypes: released
        ? [
            "deterministic-wasm-model",
            "archived-native",
            "local-native",
            "illustrative-model",
          ]
        : [],
      supportedTargets: released
        ? ["browser", "Linux with POSIX threads and monotonic clock"]
        : [],
      acceptanceChecks: released
        ? [
            "Default starts 0,2,4 and finishes 2,4,6",
            "Edited 1 ms finishes third at 3",
            "Timeline forward/back aligns row and operation",
            "Native raw timestamps and metadata validate",
            "Independent assessment explains queue versus internal wait",
          ]
        : [objective],
      verification: {
        browser: released ? "implemented" : "planned",
        capture: released ? "available — Linux x86_64" : "pending",
        nativeRunner: released ? "implemented" : "planned",
        physicalPi5: "untested",
        pico2: "untested",
        milkVDuo: "untested",
      },
    };
  }),
);
await writeFile(
  new URL("../site/manifest.json", import.meta.url),
  JSON.stringify({ schemaVersion: 1, chapters }, null, 2) + "\n",
);

import { parts } from "./manifest-data.mjs";
import { byId } from "../site/assets/investigations/index.mjs";
import {
  nativeGuide,
  extensionFor,
} from "../site/assets/investigations/native-guides.mjs";
import { writeFile } from "node:fs/promises";
let id = 0;
const chapters = parts.flatMap(([part, entries], index) =>
  entries.map(([title, objective]) => {
    id++;
    const spec = byId(id),
      opening = id === 1;
    if (!opening && !spec) throw Error("Missing investigation " + id);
    const native = opening || !!spec?.native;
    const extension = extensionFor(id);
    return {
      id,
      part: index + 1,
      partTitle: part,
      title,
      objective,
      route: "#/chapter/" + id,
      prerequisites: opening ? ["Basic C and shell literacy"] : [id - 1],
      status: "released",
      editableInputs: opening
        ? [
            {
              name: "service_ms",
              default: 2,
              min: 1,
              max: 100,
              units: "logical ms",
            },
          ]
        : [
            {
              name: spec.input.name,
              default: spec.input.initial,
              min: spec.input.min,
              max: spec.input.max,
              units: spec.input.unit,
            },
          ],
      evidenceTypes: opening
        ? [
            "deterministic-wasm-model",
            "archived-native",
            "local-native",
            "illustrative-model",
          ]
        : [
            id === 8
              ? "deterministic-wasm-model"
              : "deterministic-analytical-model",
            ...(native
              ? ["related-archived-native", "related-local-native"]
              : []),
            ...(extension ? ["local-native-extension"] : []),
          ],
      supportedTargets: opening
        ? ["browser", "Linux with POSIX threads and monotonic clock"]
        : [
            "browser",
            ...(native
              ? ["Linux capability-dependent native probe"]
              : ["specialized Linux extension (unverified)"]),
          ],
      acceptanceChecks: opening
        ? [
            "Default starts 0,2,4 and finishes 2,4,6",
            "Edited 1 ms finishes third at 3",
            "Timeline forward/back aligns row and operation",
            "Native raw timestamps and metadata validate",
            "Independent assessment explains queue versus internal wait",
          ]
        : [
            spec.prediction.prompt,
            "Editable bounded model produces valid units and rows",
            "Independent diagnosis has feedback for each option",
            "Model assumptions and actual evidence distinguished",
            "Native path and limitations visible",
          ],
      nativePath: opening ? "queue" : spec.native?.kind || null,
      specialistExtension: extension,
      nativeExtension: opening
        ? "Matching native FIFO harness"
        : nativeGuide(id)[0],
      verification: {
        browser: "implemented",
        capture: opening
          ? "available — Linux x86_64"
          : native
            ? "related archive — Linux x86_64"
            : "mechanism-specific capture pending",
        nativeRunner: opening
          ? "implemented (FIFO)"
          : native
            ? "related probe — " +
              spec.native.kind +
              (extension ? " + specialist extension" : "")
            : extension
              ? "specialist extension runner — " +
                extension +
                " (unverified on target)"
              : "extension instructions; unverified",
        physicalPi5: "untested",
        pico2: [9, 25, 41].includes(id)
          ? "firmware supplied; untested"
          : "untested",
        milkVDuo: "untested",
      },
    };
  }),
);
await writeFile(
  new URL("../site/manifest.json", import.meta.url),
  JSON.stringify({ schemaVersion: 1, chapters }, null, 2) + "\n",
);

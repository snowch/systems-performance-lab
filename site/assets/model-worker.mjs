import { byId } from "./investigations/index.mjs";
import { runModel } from "./investigations/common.mjs";
self.onmessage = async ({ data }) => {
  try {
    const { id, input } = data.service;
    const spec = byId(id);
    if (!spec) throw Error("Unknown investigation");
    const rows = runModel(spec, input);
    // Chapter 8 executes the matching full WebAssembly checksum, independently
    // of the reference calculation. Only its integer output is compared.
    if (id === 8) {
      const response = await fetch("../workload/checksum.wasm");
      if (!response.ok) throw Error("Checksum module unavailable");
      const { instance } = await WebAssembly.instantiate(
        await response.arrayBuffer(),
      );
      const actual = instance.exports.checksum(input);
      if (actual !== rows[0][2])
        throw Error("WASM checksum differs from reference");
      rows[1] = ["WebAssembly execution", input, actual];
    }
    self.postMessage({ rows });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

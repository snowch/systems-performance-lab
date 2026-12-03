import { readRows } from "./queue.mjs";
self.onmessage = async ({ data }) => {
  try {
    const response = await fetch("../workload/queue.wasm");
    if (!response.ok) throw new Error("Unable to load the queue program");
    const { instance } = await WebAssembly.instantiate(
      await response.arrayBuffer(),
    );
    self.postMessage({ rows: readRows(instance, data.service) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

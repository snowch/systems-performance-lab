import "./generate-manifest.mjs";
import { readFile, writeFile } from "node:fs/promises";
import wabtFactory from "wabt";
const wabt = await wabtFactory();
for (const name of ["queue", "checksum"]) {
  const filename = new URL(
    "../site/workload/" + name + ".wat",
    import.meta.url,
  );
  const mod = wabt.parseWat(name + ".wat", await readFile(filename, "utf8"));
  try {
    mod.resolveNames();
    mod.validate();
    const { buffer } = mod.toBinary({
      canonicalize_lebs: true,
      write_debug_names: true,
    });
    await writeFile(
      new URL("../site/workload/" + name + ".wasm", import.meta.url),
      buffer,
    );
  } finally {
    mod.destroy();
  }
}

// Pin the exact release of cached app assets; every new release has a new cache.
const { readdir } = await import("node:fs/promises");
const { createHash } = await import("node:crypto");
const site = new URL("../site/", import.meta.url);
const files = [];
async function walk(dir = "") {
  for (const entry of await readdir(new URL(dir, site), {
    withFileTypes: true,
  })) {
    const path = dir + entry.name;
    if (entry.isDirectory() && entry.name !== "__pycache__")
      await walk(path + "/");
    else if (
      !entry.isDirectory() &&
      !["sw.js", "asset-manifest.json"].includes(path) &&
      !/^workload\/[^/]+\.json$/.test(path) &&
      !path.endsWith(".pyc")
    )
      files.push(path);
  }
}
await walk();
files.sort();
const hashes = Object.fromEntries(
  await Promise.all(
    files.map(async (file) => [
      file,
      createHash("sha256")
        .update(await readFile(new URL(file, site)))
        .digest("hex"),
    ]),
  ),
);
const version = createHash("sha256")
  .update(JSON.stringify(hashes))
  .digest("hex")
  .slice(0, 16);
const inventory = { schemaVersion: 1, version, sha256: hashes };
await writeFile(
  new URL("asset-manifest.json", site),
  JSON.stringify(inventory, null, 2) + "\n",
);
const template = await readFile(
  new URL("./sw.template.js", import.meta.url),
  "utf8",
);
await writeFile(
  new URL("sw.js", site),
  template
    .replace("__VERSION__", version)
    .replace(
      "__ASSETS__",
      JSON.stringify(["./", ...files, "asset-manifest.json"]),
    ),
);

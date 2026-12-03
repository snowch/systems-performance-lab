// An explicit successful download is required; navigation alone does not cache.
const VERSION = "systems-performance-lab-offline-e51c47b45b7fa6f6";
const ASSETS = ["./","NOTICE.md","assets/app.mjs","assets/capture.mjs","assets/icon.svg","assets/lesson1.mjs","assets/queue.mjs","assets/runner.mjs","assets/state.mjs","assets/style.css","assets/worker.mjs","captured-run-format.json","captures/queue-linux-1ms.json","captures/queue-linux.json","index.html","licenses/WABT-LICENSE.txt","manifest.json","workload/capture.py","workload/native_queue.c","workload/queue.wasm","workload/queue.wat","asset-manifest.json"];
const url = (p) => new URL(p, self.registration.scope).href;
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (
          key.startsWith("systems-performance-lab-offline-") &&
          key !== VERSION
        )
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data?.type !== "download") return;
  const port = event.ports[0];
  event.waitUntil(
    (async () => {
      try {
        // Fetch and validate every required asset before reporting a successful download.
        const responses = await Promise.all(
          ASSETS.map(async (p) => {
            const response = await fetch(url(p), { cache: "reload" });
            if (!response.ok) throw Error("Failed to download " + p);
            return [url(p), response];
          }),
        );
        const cache = await caches.open(VERSION);
        await Promise.all(responses.map(([key, r]) => cache.put(key, r)));
        port.postMessage({ ok: true });
      } catch (error) {
        port.postMessage({ error: error.message });
      }
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requested = new URL(event.request.url);
  requested.hash = "";
  const isEntry =
    event.request.mode === "navigate" &&
    [url("./"), url("index.html")].includes(requested.href);
  const key = isEntry ? url("index.html") : requested.href;
  if (!isEntry && !ASSETS.some((p) => url(p) === key)) return;
  event.respondWith(
    (async () => {
      // A downloaded version stays internally consistent online and offline.
      const saved = await caches.match(key, { cacheName: VERSION });
      if (saved) return saved;
      try {
        return await fetch(event.request);
      } catch {
        return Response.error();
      }
    })(),
  );
});

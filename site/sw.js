// Cache.addAll commits its batch atomically. Publish the selected version only
// after every asset is stored, so an interrupted refresh preserves the course.
const PREFIX = "systems-performance-lab-offline-";
const VERSION = PREFIX + "b10e0d9956d56519";
const ASSETS = ["./","NOTICE.md","assets/app.mjs","assets/capture.mjs","assets/icon.svg","assets/lesson1.mjs","assets/queue.mjs","assets/runner.mjs","assets/state.mjs","assets/style.css","assets/theme.mjs","assets/worker.mjs","captured-run-format.json","captures/queue-linux-1ms.json","captures/queue-linux.json","fonts/ibmplexmono-OFL.txt","fonts/ibmplexsans-OFL.txt","fonts/plex-mono-400.woff2","fonts/plex-mono-600.woff2","fonts/plex-sans.woff2","index.html","licenses/RISC-V-interface-MIT.txt","licenses/WABT-LICENSE.txt","manifest.json","workload/capture.py","workload/native_queue.c","workload/queue.wasm","workload/queue.wat","asset-manifest.json"];
const url = (p) => new URL(p, self.registration.scope).href;
const META = "systems-performance-lab-saved-release";
const pointer = url(".saved-release");

async function selected() {
  const response = await caches.match(pointer, { cacheName: META });
  return response && response.text();
}

async function select(name) {
  const meta = await caches.open(META);
  await meta.put(pointer, new Response(name));
}

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  // The opening release saved an inventory but did not record a pointer.
  if (!(await selected())) {
    for (const name of (await caches.keys()).reverse()) {
      if (!name.startsWith(PREFIX)) continue;
      const cache = await caches.open(name);
      const response = await cache.match(url("asset-manifest.json"));
      if (!response) continue;
      const inventory = await response.json();
      const keys = new Set((await cache.keys()).map(request => request.url));
      if (name === PREFIX + inventory.version &&
          Object.keys(inventory.sha256).every(path => keys.has(url(path)))) {
        await select(name);
        break;
      }
    }
  }
  await self.clients.claim();
})()));

let downloading;
async function download() {
  const cache = await caches.open(VERSION);
  await cache.addAll(ASSETS.map(path => new Request(url(path), { cache: "reload" })));
  await select(VERSION);
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== VERSION) await caches.delete(name);
  }
}

self.addEventListener("message", (event) => {
  if (event.data?.type !== "download") return;
  downloading ??= download().finally(() => { downloading = undefined; });
  const port = event.ports[0];
  event.waitUntil(downloading.then(
    () => port.postMessage({ ok: true }),
    error => port.postMessage({ error: error.message })
  ));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" ||
      !event.request.url.startsWith(self.registration.scope)) return;
  const key = event.request.mode === "navigate" && event.request.url === url("./")
    ? url("index.html") : event.request.url;
  event.respondWith((async () => {
    const active = await selected();
    if (active) {
      const saved = await caches.match(key, { cacheName: active });
      if (saved) return saved;
    }
    return fetch(event.request);
  })());
});

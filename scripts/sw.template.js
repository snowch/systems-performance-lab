// Cache.addAll commits its batch atomically. Publish the selected version only
// after every asset is stored, so an interrupted refresh preserves the course.
const PREFIX = "systems-performance-lab-offline-";
const VERSION = PREFIX + "__VERSION__";
const ASSETS = __ASSETS__;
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

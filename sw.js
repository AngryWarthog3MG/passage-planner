/* Passage planner offline support */
const VERSION = "pp-v5";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"];
const KEEP = /tile\.openstreetmap\.org|tiles\.openseamap\.org|fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com/;
const MAX_TILES = 800;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== "pp-tiles").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await cache.delete(keys[i]);
}
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (/open-meteo\.com/.test(url.hostname)) return;
  if (url.origin === self.location.origin && url.pathname.indexOf("/api/") >= 0) return;   // live readings and warnings: never serve a saved copy            // forecast: the page handles its own fallback
  if (url.origin === self.location.origin) {                    // the app itself: newest first, saved copy if offline
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("./index.html"))));
    return;
  }
  if (KEEP.test(url.hostname)) {                                // map tiles, fonts, map library: saved copy first
    const isTile = /openstreetmap|openseamap/.test(url.hostname);
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(isTile ? "pp-tiles" : VERSION).then(c => c.put(req, copy).then(() => isTile && trim(c)));
      return res;
    })));
  }
});

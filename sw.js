// Sound It Out service worker: keeps the app working offline and fetches new versions in the background.
// A new version waits until the learner taps Update, so a lesson is never interrupted.
const VERSION = "80ffd19ee6";
const FILES = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "icons/apple-touch-icon.png",
 "voice/00.58d1bc6e4e.js",
 "voice/01.3316a72d3a.js",
 "voice/02.e6911b46b2.js",
 "voice/03.c71636b017.js",
 "voice/04.50d5ba2067.js",
 "voice/05.087c5fc60a.js",
 "voice/06.4ba31094bd.js",
 "voice/07.b50dfee601.js",
 "voice/08.afb3ba8865.js",
 "voice/09.ff32a6fb10.js",
 "voice/10.301ee6ea4a.js",
 "voice/11.241f59b2a2.js",
 "voice/12.736e7ecaf1.js",
 "voice/13.bc6476c63e.js",
 "voice/14.9e0b0aaa47.js",
 "voice/15.d776bbe365.js"
];
const CACHE = "sio-" + VERSION;
const FONTS = "sio-fonts";
// Voice files are named by their content, so one already on the phone is reused instead of downloaded again.
const SAME_NAME_SAME_CONTENT = name => /^voice\//.test(name) || /^icons\//.test(name);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const name of FILES) {
      const kept = SAME_NAME_SAME_CONTENT(name) ? await caches.match(name) : null;
      if (kept) await cache.put(name, kept);
      else await cache.add(new Request(name, { cache: "reload" }));
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("sio-") && key !== CACHE && key !== FONTS) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

// The page sends this when the learner taps Update.
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.endsWith("/version.json") || url.pathname.endsWith("/sw.js")) return;   // always ask the server
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await cache.match("./") : null);
      return hit || fetch(req);
    })());
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    // Fonts: use the saved copy, refresh it in the background when online
    event.respondWith((async () => {
      const cache = await caches.open(FONTS);
      const hit = await cache.match(req);
      const fresh = fetch(req).then(res => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || fresh;
    })());
  }
});

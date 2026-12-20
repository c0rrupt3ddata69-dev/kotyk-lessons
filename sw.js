// Kotyk Lessons: offline support.
// Same-origin files: network first (so updates arrive), cache as a fallback.
// The cache name is versioned automatically from the service worker's
// file timestamp, so every redeploy of sw.js rotates and purges the old cache.

const CACHE = "kotyk-lessons-" + new Date().toISOString().slice(0, 10).replaceAll("-", "");
const ASSETS = [
  "./",
  "index.html",
  "style.css",
  "db.js",
  "app.js",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "fonts/comfortaa-cyrillic.woff2",
  "fonts/comfortaa-cyrillic-ext.woff2",
  "fonts/comfortaa-latin.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function saveToCache(request, response) {
  if (response && (response.status === 200 || response.type === "opaque")) {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => saveToCache(request, response))
        .catch(() =>
          caches.match(request, { ignoreSearch: true })
            .then((cached) => cached || caches.match("index.html"))
        )
    );
  }
});

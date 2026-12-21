// Kotyk Lessons: offline support.
// Same-origin files: network first (so updates arrive), cache as a fallback.
// Bump the version by hand when old cached files have to be dropped.

const CACHE = "kotyk-lessons-v3";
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
  "icon-maskable-512.png",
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
            .then((cached) =>
              cached || (request.mode === "navigate" ? caches.match("index.html") : Response.error()))
        )
    );
  }
});

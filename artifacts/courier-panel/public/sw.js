const CACHE_NAME = "cd-kurye-v1";
const STATIC_ASSETS = [
  "/courier-panel/",
  "/courier-panel/index.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // API isteklerini her zaman ağdan al
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Navigasyon isteklerinde önce ağ, sonra cache
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match("/courier-panel/index.html")
      )
    );
    return;
  }

  // Diğer istekler: önce cache, sonra ağ
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

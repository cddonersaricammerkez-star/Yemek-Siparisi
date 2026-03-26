const CACHE_NAME = "cd-kurye-v2";
const STATIC_ASSETS = [
  "/courier-panel/",
  "/courier-panel/index.html"
];

// Son bilinen konum — arka planda tekrar gönderilmek için
let lastLocation = null;
let lastCourierId = null;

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

// Sayfadan gelen mesajları işle
self.addEventListener("message", (event) => {
  if (!event.data) return;

  // Konum güncellemesi: sayfadan SW'a gelir, SW API'ye gönderir
  if (event.data.type === "LOCATION_UPDATE") {
    lastLocation = event.data.location;
    lastCourierId = event.data.courierId;

    event.waitUntil(
      fetch(`/api/couriers/${lastCourierId}/location`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lastLocation),
      }).catch(() => {})
    );
  }

  // Arka planda keepalive: son konumu tekrar gönder
  if (event.data.type === "KEEPALIVE") {
    if (lastLocation && lastCourierId) {
      event.waitUntil(
        fetch(`/api/couriers/${lastCourierId}/location`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(lastLocation),
        }).catch(() => {})
      );
    }
    // Cevap gönder — bağlantının açık olduğunu bildir
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ type: "PONG", ts: Date.now() });
    }
  }

  // Çıkış — son konumu temizle
  if (event.data.type === "LOGOUT") {
    lastLocation = null;
    lastCourierId = null;
  }
});

// Background Sync (Chrome Android PWA)
self.addEventListener("sync", (event) => {
  if (event.tag === "location-sync" && lastLocation && lastCourierId) {
    event.waitUntil(
      fetch(`/api/couriers/${lastCourierId}/location`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lastLocation),
      }).catch(() => {})
    );
  }
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match("/courier-panel/index.html")
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

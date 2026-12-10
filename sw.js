const CACHE_NAME = "wingspan-companion-offline-v1";
const APP_SHELL_URLS = [
  "./",
  "./index.html",
  "./manifest.json"
];

// Pre-cache core app shell files on install
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_URLS))
  );
  self.skipWaiting();
});

// Clean up any outdated caches on activation
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Network-first strategy with offline cache fallback for GET requests
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  // Skip live Firebase/Google API calls so auth and Firestore stay real-time when online
  if (
    url.hostname.includes("googleapis.com") &&
    !url.hostname.includes("fonts.googleapis.com")
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && (networkResponse.ok || networkResponse.type === "opaque")) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          return caches.match("./index.html");
        }
        throw new Error("Offline and resource not cached");
      })
  );
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open("cinder-shell-v1").then((cache) => cache.addAll(["/"])),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match("/").then((r) => r || Response.error())),
  );
});

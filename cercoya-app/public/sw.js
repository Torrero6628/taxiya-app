const CACHE_NAME = "taxiya-shell-v5";
const APP_SHELL = [
  "/manifest.webmanifest",
  "/apple-touch-icon.png",
  "/taxiya-icon-192.png",
  "/taxiya-icon-512.png",
  "/taxiya-maskable-512.png",
  "/taxiya-install-qr.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(APP_SHELL.map(async (path) => {
      const response = await fetch(path, { cache: "reload" });
      if (!response.ok) throw new Error(`Shell asset failed: ${path} (${response.status})`);
      await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("taxiya-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;
  if (request.headers.has("authorization")) return;
  if (request.mode === "navigate") {
    if (url.pathname !== "/") return;
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cacheControl = response.headers.get("cache-control") || "";
        const vary = response.headers.get("vary") || "";
        const isExplicitlyPublic = /(?:^|,)\s*public\b|s-maxage=/i.test(cacheControl);
        const variesByIdentity = /\b(cookie|authorization)\b/i.test(vary);
        if (
          response.ok &&
          response.headers.get("content-type")?.includes("text/html") &&
          !response.headers.has("set-cookie") &&
          isExplicitlyPublic &&
          !/(?:^|,)\s*(private|no-store)\b/i.test(cacheControl) &&
          !variesByIdentity
        ) {
          await (await caches.open(CACHE_NAME)).put("/", response.clone());
        }
        return response;
      } catch {
        return (await caches.match("/")) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || APP_SHELL.includes(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await (await caches.open(CACHE_NAME)).put(request, response.clone());
      return response;
    })());
  }
});

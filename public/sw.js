// Service worker: a small script the browser runs between the app and the network.
//   pages        -> network first, saved copy if offline (so updates always win when online)
//   /_next/static -> saved copy first (these files have unique names and never change)
//   /api/*       -> never touched, never saved
// Raise VERSION to throw away all saved copies.
const VERSION = "v1";
const CACHE = `levelup-${VERSION}`;
const PAGES = ["/", "/plan", "/progress", "/diet", "/library", "/onboarding", ...[1, 2, 3, 4, 5, 6].map((d) => `/workout/${d}`)];

// Save a page plus the scripts, styles and fonts it mentions.
async function savePage(cache, path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put(path, res);
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? []);
  await Promise.allSettled([...assets].map(async (url) => (await cache.match(url)) ?? cache.add(url)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(PAGES.map((p) => savePage(cache, p)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith("levelup-") && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const saved = await cache.match(request);
        if (saved) return saved;
        const res = await fetch(request);
        if (res.ok) await cache.put(request, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(request);
          if (res.ok) event.waitUntil(cache.put(url.pathname, res.clone()));
          return res;
        } catch {
          return (await cache.match(url.pathname)) ?? (await cache.match("/plan")) ?? Response.error();
        }
      })(),
    );
  }
});

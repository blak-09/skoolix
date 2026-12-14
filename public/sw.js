/*
 * Skoolix service worker: keeps the app working on a weak connection.
 *
 * - Built files (/_next/static, icons) are kept, because their names change when they change.
 * - App pages (/parent, /teacher, /admin) are fetched fresh, and the last copy is kept
 *   so the app shell opens offline. These pages hold no personal data in their HTML:
 *   the data comes from the data layer, which is never cached here.
 * - Anything else that fails offline shows /offline, in English and Hindi.
 * - Only our own domain, only GET. Nothing from other sites is ever cached.
 *
 * Bump VERSION whenever this file changes, so old caches are removed.
 */
const VERSION = "v2";
const STATIC_CACHE = `skoolix-static-${VERSION}`;
const PAGE_CACHE = `skoolix-pages-${VERSION}`;
const PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"];
const APP_PAGE = /^\/(parent|teacher|admin)(\/|$)/;

// The offline page is plain HTML that needs no JavaScript. Its scripts are removed, because
// the files they point to may not be saved and would only fail to load with no internet.
async function offlinePage() {
  const cached = await caches.match("/offline");
  if (!cached) return undefined;
  const html = (await cached.text()).replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<link[^>]+rel="(?:preload|modulepreload)"[^>]*>/gi, "");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("skoolix-") && k !== STATIC_CACHE && k !== PAGE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page tells us which built files it already loaded (before this worker was in charge),
// so the very first visit is enough to open the app offline later.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "warm" || !Array.isArray(data.urls)) return;
  const own = data.urls
    .map((u) => { try { return new URL(u, self.location.origin); } catch { return null; } })
    .filter((u) => u && u.origin === self.location.origin && u.pathname.startsWith("/_next/static/"))
    .slice(0, 200);
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.all(own.map(async (u) => { if (!(await cache.match(u.href))) await cache.add(u.href).catch(() => undefined); }));
      const page = typeof data.page === "string" ? data.page : "";
      if (APP_PAGE.test(page)) {
        const res = await fetch(page, { credentials: "same-origin" }).catch(() => null);
        if (res && res.ok) await (await caches.open(PAGE_CACHE)).put(page, res);
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Hashed build files and icons: use the kept copy first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  if (req.mode !== "navigate") return;

  // Pages: network first. Keep the last good copy of app pages for offline use.
  event.respondWith(
    (async () => {
      try {
        const res = await fetch(req);
        if (res.ok && APP_PAGE.test(url.pathname)) {
          const cache = await caches.open(PAGE_CACHE);
          cache.put(url.pathname, res.clone());
        }
        return res;
      } catch {
        const cache = await caches.open(PAGE_CACHE);
        const page = APP_PAGE.test(url.pathname) ? (await cache.match(url.pathname)) ?? (await cache.match(`/${url.pathname.split("/")[1]}`)) : undefined;
        return page ?? (await offlinePage()) ?? Response.error();
      }
    })(),
  );
});

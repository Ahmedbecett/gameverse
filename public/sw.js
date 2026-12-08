/* GameVerse service worker — R118 offline layer.
   Strategies (all same-origin GET only):
   - Precached app shell: '/', '/offline', manifest, icons (installable + offline home).
   - Immutable assets (/_next/static/, /covers/, /icons/, /marketing/, /dl/): cache-first.
   - Navigations (HTML): network-first with a 4s timeout, cached on success, cache
     fallback when offline, final fallback to the precached /offline page.
   - Everything else same-origin: network-first, cached on success.
   - NEVER touched: /api/* (sessions, play data, rate limits), non-GET, cross-origin.
   Bump VERSION on every deploy that changes shell/assets to rotate caches. */
const VERSION = 'gv-v3.9.0';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const PAGES = `${VERSION}-pages`;
const PRECACHE = ['/', '/offline', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
const IMMUTABLE = ['/_next/static/', '/covers/', '/icons/', '/marketing/', '/dl/'];
const CAP_ASSETS = 150;
const CAP_PAGES = 40;

/* No skipWaiting here on purpose: updates park in `waiting` until the user
   accepts the in-page "Reload" bar (SKIP_WAITING message). First installs
   still activate immediately — there is no active worker to replace. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Update flow: the page shows a one-tap "Reload" bar when a new worker is
   waiting (see PwaInstall); accepting posts SKIP_WAITING so the fresh worker
   takes control immediately, then the page reloads on controllerchange. */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname === '/sw.js') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      withTimeout(fetch(req), 4000)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') store(PAGES, req, res.clone(), CAP_PAGES);
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('/offline')))
    );
    return;
  }

  if (IMMUTABLE.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req)
            .then((res) => {
              if (res.ok) store(ASSETS, req, res.clone(), CAP_ASSETS);
              return res;
            })
            .catch(() => hit)
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) store(ASSETS, req, res.clone(), CAP_ASSETS);
        return res;
      })
      .catch(() => caches.match(req))
  );
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('sw-timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

async function store(cacheName, req, res, cap) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(req, res);
    const keys = await cache.keys();
    if (keys.length > cap) await cache.delete(keys[0]);
  } catch {
    /* quota or opaque edge cases — caching is best-effort, never break the request */
  }
}

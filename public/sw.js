/**
 * Service worker: makes the site load fast on repeat visits and work offline.
 *
 * Strategies:
 *  - Page navigations: network-first, so readers always get fresh news when online;
 *    falls back to the cached page offline.
 *  - /assets/* (content-hashed, immutable): cache-first.
 *  - /data/* (site data, same names between deploys): network-first, cache offline.
 *  - Other same-origin GETs (icons, manifest): stale-while-revalidate.
 * Cross-origin requests are never touched.
 *
 * Bump CACHE_VERSION to force old caches to be dropped.
 */
const CACHE_VERSION = 'v5';
const CACHE = `wm-${CACHE_VERSION}`;
const PAGES = ['/', '/news/', '/rankings/', '/events/', '/results/', '/brackets/', '/interviews/'];
// Game hubs (/games/<id>/) are cached the first time they are visited.
const PRECACHE = [...PAGES, '/manifest.webmanifest', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          // Also clears caches from the site's previous name (ifw-*).
          keys
            .filter((k) => (k.startsWith('wm-') || k.startsWith('ifw-')) && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const isCacheable = (response) => response && response.ok && response.type === 'basic';

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  // Each page is cached under its own URL (query strings ignored), falling back to the
  // home page when an uncached page is opened offline.
  const key = new URL(request.url);
  key.search = '';
  key.hash = '';
  try {
    const response = await fetch(request);
    if (isCacheable(response)) cache.put(key.href, response.clone());
    return response;
  } catch {
    return (await cache.match(key.href)) ?? (await cache.match('/')) ?? Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (isCacheable(response)) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (isCacheable(response)) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached ?? Response.error());
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith('/data/')) {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});

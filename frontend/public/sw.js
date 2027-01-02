// Quranic Academy PWA service worker.
// Security design:
//   - /api* and /uploads* ALWAYS go to the network; never cached, never served from cache.
//   - Static assets (JS/CSS/images/manifest/icons) are cache-first; they contain no user data.
//   - SPA navigation falls back to the cached shell (/); never intercepts API requests.
//   - On logout, the client sends CLEAR_CACHE_ON_LOGOUT so no account-specific cache survives
//     for a subsequent sign-in on the same device.
//   - Cache name is versioned; activate() wipes older caches so users get fresh assets on deploy.

const CACHE_NAME = 'quranic-academy-v3';
const STATIC_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/favicon.png',
];

// Paths that must ALWAYS reach the backend (authenticated / private data).
const NETWORK_ONLY_PREFIXES = ['/api', '/uploads'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)))
    ).then(() => self.clients.claim())
  );
});

// Clear every cache when the client signals logout, preventing a later account on the
// same device from inheriting cached files from a previous account.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHE_ON_LOGOUT') {
    event.waitUntil(
      caches.keys()
        .then((names) => Promise.all(names.map((name) => caches.delete(name))))
        .then(() => self.clients.matchAll())
        .then((clients) => clients.forEach((client) => client.postMessage({ type: 'CACHE_CLEARED' })))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. API / uploads: ALWAYS reach the backend; never serve from cache, never cache.
  if (NETWORK_ONLY_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  if (event.request.method !== 'GET') return;

  // 2. SPA navigation fallback for deep links (API excluded above, so never intercepted).
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/'))
    );
    return;
  }

  // 3. Static assets (JS, CSS, images, manifest, icons): cache-first with network fallback;
  //    populate cache from successful network responses.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => caches.match('/'));
    })
  );
});

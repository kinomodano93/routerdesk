const CACHE_PREFIX = 'routerdesk-offline-';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const OFFLINE_PAGE = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.add(OFFLINE_PAGE)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const { origin, pathname } = new URL(request.url);
  if (origin !== self.location.origin || /^\/(api|__)(\/|$)/.test(pathname)) return;

  event.respondWith(fetch(request).catch(async () =>
    await caches.match(OFFLINE_PAGE, { cacheName: CACHE_NAME }) || Response.error()
  ));
});

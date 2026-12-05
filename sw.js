// Service worker (README "Offline", "Updates"). VERSION is stamped by tools/build-site.mjs;
// the precache list is precache.json, written by the same tool.
const VERSION = '__VERSION__';
const CACHE = `sudoku-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const res = await fetch('precache.json', { cache: 'reload' });
    const files = await res.json();
    const cache = await caches.open(CACHE);
    // The complete new file set is cached before the worker finishes installing.
    await cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('sudoku-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'skipWaiting') self.skipWaiting();
  if (event.data?.type === 'version') event.source?.postMessage({ type: 'version', version: VERSION });
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      const page = (await cache.match(req, { ignoreSearch: true })) ?? (await cache.match('./'));
      return page ?? fetch(req);
    }
    return (await cache.match(req, { ignoreSearch: true })) ?? fetch(req);
  })());
});

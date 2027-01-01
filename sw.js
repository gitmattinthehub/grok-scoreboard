/* Scoreboard PWA service worker: network-first for pages, cache-first for static assets, same-origin only. */
const VERSION = 'scoreboard-pwa-v2.11.1';
const PRECACHE = ['./', './manifest.json', './icon-192.png?v=2', './icon-512.png?v=2', './apple-touch-icon.png?v=2', './favicon.ico?v=2', './favicon-32.png?v=2'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(PRECACHE.map(u => cache.add(new Request(u, {cache: 'reload'})).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => (k.startsWith('scoreboard-pwa-') || k.startsWith('grok-scoreboard-')) && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isStatic(url) {
  return /\/(manifest\.json|icon-[^/]*\.png|apple-touch-icon\.png|icon\.svg)$/.test(url.pathname);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch ESPN / Open-Meteo / logos / other APIs

  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isPage) {
    event.respondWith(
      fetch(req, {cache: 'no-cache'})
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then(c => c.put(req.mode === 'navigate' ? './' : req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(VERSION);
          return (await cache.match(req)) || (await cache.match('./')) || (await caches.match('./')) || Response.error();
        })
    );
    return;
  }

  if (isStatic(url)) {
    event.respondWith(
      caches.open(VERSION).then(async cache => {
        const hit = await cache.match(req);
        const refresh = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()).catch(() => {}); return res; }).catch(() => null);
        if (hit) { refresh; return hit; }
        const res = await refresh;
        return res || Response.error();
      })
    );
    return;
  }
  // other same-origin GET (e.g. tickets.json): straight to network
});

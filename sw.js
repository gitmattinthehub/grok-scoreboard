/* Scoreboard PWA service worker v2.12.0: network-first for pages, versioned cache-first for CSS/JS modules & static assets, same-origin only. */
const VERSION = 'scoreboard-pwa-v2.12.0';
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png?v=2",
  "./icon-512.png?v=2",
  "./apple-touch-icon.png?v=2",
  "./favicon.ico?v=2",
  "./favicon-32.png?v=2",
  "./css/01-base.css",
  "./css/02-live-pulse-apex.css",
  "./css/03-brownie-cheesecake.css",
  "./css/04-donut-eclair-fudge.css",
  "./css/05-gelato-hazelnut-icecream.css",
  "./css/06-jellybean-keylime.css",
  "./css/07-keylime-layout-legal.css",
  "./css/08-jumbotron-quad-wall.css",
  "./js/data.js",
  "./js/data-fetch.js",
  "./js/ui/cards-core.js",
  "./js/ui/playoffs.js",
  "./js/data-slate.js",
  "./js/ui/cards.js",
  "./js/ui/header-gestures.js",
  "./js/ui/hud-card.js",
  "./js/sports/ufc.js",
  "./js/ui/details.js",
  "./js/data-prewarm.js",
  "./js/ui/chrome.js",
  "./js/sports/racing.js",
  "./js/sports/pga.js",
  "./js/ui/settings-notifs.js",
  "./js/ui/livepulse.js",
  "./js/ui/bracket.js",
  "./js/ui/details-extras.js",
  "./js/sports/boxing.js",
  "./js/ui/jumbotron.js",
  "./js/ui/playoffs-refresh.js",
  "./games/clutch-kick.js",
  "./js/ui/jellybean.js",
  "./js/ui/keylime.js",
  "./js/ui/d3-tv-board.js",
  "./legal/about-legal.js"
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(PRECACHE.map(async u => {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (!res || !res.ok) throw new Error('Precache failed: ' + u + ' (' + (res ? res.status : 'network') + ')');
        await cache.put(u, res);
      })))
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

function isModule(url) {
  return /\/(css|js|games|legal)\/.+\.(css|js)$/.test(url.pathname);
}

function isStatic(url) {
  return /\/(manifest\.json|icon-[^/]*\.png|apple-touch-icon\.png|favicon\.(ico|png)|favicon-32\.png|icon\.svg)$/.test(url.pathname);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch ESPN / Open-Meteo / logos / other APIs

  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isPage) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then(c => c.put(req.mode === 'navigate' ? './' : req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(VERSION);
          return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
        })
    );
    return;
  }

  if (isModule(url)) {
    event.respondWith(
      caches.open(VERSION).then(async cache => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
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

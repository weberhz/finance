/* Keeps a copy of the site on the device so it opens without internet.
   The page itself: network first (always the newest version when online), the saved copy when offline or slow.
   Icons and fonts: saved copy first. Bump VERSION when icons or fonts change. */
const VERSION = 'financas-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fonts/geist-latin.woff2', 'fonts/geist-latin-ext.woff2'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate' || req.destination === 'document') {
    ev.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const net = fetch(req).then(res => {
        if (res.ok) cache.put('./', res.clone());
        return res;
      });
      // wait up to 4 s for the network, then fall back to the saved page
      const slow = new Promise(r => setTimeout(r, 4000));
      const res = await Promise.race([net.catch(() => null), slow]);
      if (res) return res;
      const saved = await cache.match('./');
      return saved || net;
    })());
    return;
  }

  ev.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});

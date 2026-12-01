/* Offline cache. Bump VERSION on every build (build.mjs does it automatically).
   - Install: fetch every file with cache:'reload' so GitHub Pages' 10-minute HTTP cache can't sneak an old copy in.
   - The page itself (navigation / index.html): network first with a 3 s timeout, so a new version shows as soon as
     you are online; offline (or on a very slow mountain connection) it falls back to the saved copy.
   - Everything else: cache first. */
const VERSION = 'a6700-guide-202612011652';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => fetch(new Request(f, { cache: 'reload' })).then(r => { if (r.ok) return c.put(f, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const isPage = req => req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
function networkFirst(req) {
  const net = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); }
    return res;
  });
  const timeout = new Promise(r => setTimeout(r, 3000)).then(() => caches.match('./index.html'));
  return Promise.race([net.catch(() => caches.match('./index.html')), timeout.then(hit => hit || net)])
    .then(res => res || caches.match('./index.html'));
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin === location.origin && isPage(e.request)) { e.respondWith(networkFirst(e.request)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});

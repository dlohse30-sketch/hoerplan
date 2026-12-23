/* Hörplan – Service Worker: App offline verfügbar, Updates beim nächsten Öffnen */
importScripts('version.js');
const VERSION = 'hp-' + self.HP_VERSION,
  CORE = self.HP_FILES;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  if (e.data === 'ver' && e.ports && e.ports[0]) e.ports[0].postMessage(self.HP_VERSION);
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.mp4')) return;
  e.respondWith(
    caches.match(e.request, {ignoreSearch: true}).then(
      r =>
        r ||
        fetch(e.request).then(res => {
          if (res.ok) {
            const cp = res.clone();
            caches.open(VERSION).then(c => c.put(e.request, cp));
          }
          return res;
        })
    )
  );
});

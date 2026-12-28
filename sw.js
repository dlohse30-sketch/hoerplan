/* Ersetzt den alten Service Worker des „Hörplans“: Offline-Speicher leeren, abmelden und offene Fenster zu BuchZeit schicken. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll({type: 'window'})) c.navigate('https://dlohse30-sketch.github.io/buchzeit/');
    })()
  )
);

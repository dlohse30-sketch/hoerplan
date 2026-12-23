/* Hörplan – Service Worker: App offline verfügbar, Updates beim nächsten Öffnen */
const VERSION='hp-2026-12-23-4';
const CORE=['./','index.html','manifest.webmanifest','css/app.css','fonts/manrope-latin-400-normal.woff2','fonts/manrope-latin-600-normal.woff2','fonts/manrope-latin-700-normal.woff2','fonts/manrope-latin-800-normal.woff2',
 'js/00-lokal.js','js/01-grundlagen.js','js/02-speichern.js','js/03-ansichten.js','js/04-bearbeiten.js','js/05-tempo.js','js/06-import.js','js/07-erfolge.js','js/08-auswertung.js','js/09-quellen.js','js/10-hoerstand.js','js/12-reihen.js','js/13-spiel.js','js/14-aufgaben.js','js/15-anleitung.js','js/16-drive.js','js/17-probe.js','js/18-sammelband.js','js/19-hp.js','js/11-start.js',
 'icons/icon-192.png','icons/icon-512.png','icons/favicon.png','media/teaser.jpg','beispiel-hoerplan.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.mp4'))return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{
    if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(e.request,cp))}return res})));
});

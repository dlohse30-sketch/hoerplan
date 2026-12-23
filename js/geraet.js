/* Hörplan – geraet: Dateien speichern, Offline-Speicher (Service Worker) und Hinweis auf neue Version */
export let LOCAL_DL;

/* ---------- App installierbar und offline; Hinweis auf neue Version ---------- */

export function init() {
  LOCAL_DL =
    typeof window === 'undefined'
      ? null
      : {
          async save({filename, data}) {
            const blob =
              data instanceof Blob
                ? data
                : new Blob([data], {
                    type: /\.json$/.test(filename)
                      ? 'application/json'
                      : /\.csv$/.test(filename)
                        ? 'text/csv'
                        : /\.html?$/.test(filename)
                          ? 'text/html'
                          : 'text/plain'
                  });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              URL.revokeObjectURL(a.href);
              a.remove();
            }, 5000);
          }
        };
  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' || window.__hpSW)
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('sw.js?v=' + encodeURIComponent(self.HP_VERSION || ''), {updateViaCache: 'none'})
        .then(reg => {
          /* Version des wartenden Service Workers erfragen (ältere antworten nicht) */
          const verOf = w =>
            new Promise(r => {
              try {
                const ch = new MessageChannel();
                ch.port1.onmessage = e => r(e.data);
                w.postMessage('ver', [ch.port2]);
              } catch (e) {
                r('');
              }
              setTimeout(() => r(''), 1500);
            });
          const offer = async w => {
            if (!w) return;
            /* Gleiche Version wie die laufende Seite: still übernehmen, kein zweiter Knopf */
            if ((await verOf(w)) === self.HP_VERSION) {
              quiet = true;
              w.postMessage('skip');
              return;
            }
            const show = () => {
              if (document.querySelector('#swupd')) return;
              const b = document.createElement('div');
              b.className = 'upd';
              b.id = 'swupd';
              b.innerHTML = '<span>Neue Version verfügbar</span><button>Aktualisieren</button>';
              b.querySelector('button').onclick = () => {
                w.postMessage('skip');
              };
              document.body.appendChild(b);
            };
            if (navigator.serviceWorker.controller) show();
          };
          if (reg.waiting) offer(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const w = reg.installing;
            w &&
              w.addEventListener('statechange', () => {
                if (w.state === 'installed') offer(w);
              });
          });
          setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
        })
        .catch(() => {});
      let rl = false,
        quiet = false;
      const had = !!navigator.serviceWorker.controller; /* erster Besuch: Übernahme ohne Neuladen */
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (rl || !had || quiet) return;
        rl = true;
        location.reload();
      });
    });
  }
}

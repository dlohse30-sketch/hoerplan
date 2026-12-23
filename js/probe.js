/* Hörplan – probe: Probemodus mit Beispieldaten und Zurücksetzen */
import {V} from './zustand.js';
import {LOCAL_DL} from './geraet.js';
import {$, DEMO, LS, S, WM, WY, markDel, today, undoStack} from './grundlagen.js';
import {ask, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {S_DEF, saveLocal} from './speichern.js';
import {render} from './ansichten.js';
import {exportText} from './bearbeiten.js';
import {DRV, driveOff, driveSync, dropToken, dset} from './drive.js';

/* ---------- Probemodus ---------- */
export async function demoStart() {
  try {
    const r = await fetch('beispiel-hoerplan.json');
    if (!r.ok) throw 0;
    const d = await r.json();
    if (!d || !Array.isArray(d.books)) throw 0;
    demoShift(d);
    if (d.covers && typeof d.covers === 'object') await demoCovers(d.covers);
    const p = {...(d.set || {}), books: d.books, speed: +d.speed || 1, onb: true, ui: 'all', uiT: 1};
    localStorage.setItem('hoerplan.demo', JSON.stringify(p));
    sessionStorage.setItem('hpDemo', '1');
    location.reload();
  } catch (e) {
    toast('Die Beispieldaten konnten nicht geladen werden');
  }
}
/* Beispiel-Cover in den eigenen Bildspeicher des Probemodus legen (vorher leeren) */
export function demoCovers(c) {
  return new Promise(ok => {
    try {
      const r = indexedDB.open('hoerplan-cover-demo', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('c');
      r.onerror = () => ok();
      r.onsuccess = () => {
        const tx = r.result.transaction('c', 'readwrite'),
          st = tx.objectStore('c'),
          t = Date.now();
        st.clear();
        for (const k in c) {
          const d = typeof c[k] === 'string' ? c[k] : c[k] && c[k].d;
          if (typeof d === 'string' && d.startsWith('data:image/')) st.put({d, t}, k);
        }
        tx.oncomplete = () => {
          r.result.close();
          ok();
        };
        tx.onerror = () => ok();
      };
    } catch (e) {
      ok();
    }
  });
}
/* Beispieldaten stammen vom 15.12.2026: alle Daten so verschieben, dass sie zum heutigen Tag passen */
export function demoShift(d) {
  const ref = d.stand || '2026-12-15',
    D = Math.round((Date.parse(today()) - Date.parse(ref)) / 864e5);
  if (!D) return;
  const sh = x => {
    if (!/^\d{4}-\d\d-\d\d$/.test(x || '')) return x;
    const t = new Date(Date.parse(x) + D * 864e5);
    return t.toISOString().slice(0, 10);
  };
  const [ry, rm] = ref.split('-').map(Number),
    [ty, tm] = today().split('-').map(Number),
    M = ty * 12 + tm - (ry * 12 + rm);
  for (const b of d.books) {
    for (const k of ['done', 'start', 'upd', 'pausedAt']) if (b[k]) b[k] = sh(b[k]);
    if (b.status === 'done' && b.done) {
      b.year = +b.done.slice(0, 4);
      b.month = +b.done.slice(5, 7);
    } else if (b.year && b.month && !(b.year === WY && b.month === WM)) {
      const k = b.year * 12 + b.month - 1 + M;
      b.year = Math.floor(k / 12);
      b.month = (k % 12) + 1;
    }
  }
  const L = d.set && d.set.log;
  if (L && typeof L === 'object') {
    const o = {};
    for (const k in L) o[sh(k)] = L[k];
    d.set.log = o;
  }
}
export function demoEnd() {
  try {
    localStorage.removeItem('hoerplan.demo');
    sessionStorage.removeItem('hpDemo');
  } catch (e) {}
  location.reload();
}

/* Knopf im Willkommensfenster und auf der leeren Startseite */

/* ---------- Zurücksetzen ---------- */
export const RST = {
  a: {
    t: 'Erfolge zurücksetzen',
    ok: 'Erfolge zurücksetzen',
    weg: 'Monats-Aufgaben, Joker, Serie und Ziehungen',
    bleibt:
      'Bücher, Hörkalender und Einstellungen. Abzeichen und Stufe richten sich nach deinen gehörten Büchern und bleiben deshalb.'
  },
  p: {
    t: 'Plan leeren',
    ok: 'Plan leeren',
    weg: 'alle Bücher, der Hörkalender und alle Erfolge',
    bleibt: 'Einstellungen wie Hörgeschwindigkeit, Tempo, Genres und Guthaben.'
  },
  x: {
    t: 'Alles zurücksetzen',
    ok: 'Alles zurücksetzen',
    weg: 'alle Bücher, der Hörkalender, alle Erfolge und Einstellungen',
    bleibt: 'nichts – die App startet wie neu installiert, mit dem Willkommensfenster.'
  }
};
export let rsLv = null;
export function openReset(lv) {
  const c = RST[lv];
  if (!c) return;
  sheetOnly('rs');
  rsLv = lv;
  openSheet2(`<h3>${c.t}?</h3>
  <p><b>Weg:</b> ${c.weg}.</p>
  <p><b>Bleibt:</b> ${c.bleibt}</p>
  <p class="meta">Vorher speichert die App automatisch eine Sicherungsdatei. Mit ihr kannst du den jetzigen Stand über „Sicherung laden“ zurückholen.</p>
  ${DRV.on ? `<label class="chk"><input type="checkbox" id="rsdrv" checked> Auch in Google Drive zurücksetzen (gilt dann für alle verbundenen Geräte)</label><p class="meta" id="rsdrvh">Ohne Haken wird Google Drive getrennt, damit die alten Daten nicht beim nächsten Abgleich zurückkommen.</p>` : ''}
  <label class="f" for="rsin">Zum Bestätigen LÖSCHEN eintippen</label>
  <input type="text" id="rsin" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="LÖSCHEN eintippen">
  <div class="acts"><button class="btn del" id="rsok" disabled>${c.ok}</button><button class="btn" data-close>Abbrechen</button></div>`);
}
export const rsMatch = v => /^l(ö|oe|o)schen$/i.test(String(v || '').trim());

export async function doReset(lv, withDrive) {
  /* 1. Sicherung */
  try {
    await LOCAL_DL.save({filename: `hoerplan-vor-zuruecksetzen-${today()}.json`, data: exportText()});
  } catch (e) {
    if (
      !(await ask(
        'Sicherung ging nicht',
        'Die Sicherungsdatei konnte nicht gespeichert werden. Trotzdem zurücksetzen?',
        'Trotzdem'
      ))
    )
      return;
  }
  closeSheet2();
  rsLv = null;
  /* 2. Zurücksetzen */
  const freshAch = () => {
    S.ach = null;
    S.qst = {};
  };
  if (lv === 'a') {
    freshAch();
  } else if (lv === 'p') {
    for (const b of S.books) markDel(b.id);
    S.books = [];
    S.log = {};
    freshAch();
    S.recap = -1;
    S.dismissed = -1;
    S.col = {};
  } else if (lv === 'x') {
    Object.assign(S, JSON.parse(JSON.stringify(S_DEF)));
    S.ach = null;
    S.qst = {};
  }
  undoStack.length = 0;
  V.setDirty = true;
  saveLocal();
  /* 3. Google Drive */
  if (DRV.on) {
    if (withDrive) {
      DRV.rst = Date.now();
      dset('hpRst', String(DRV.rst));
      DRV.force = true;
      if (DRV.busy) {
        await new Promise(r => {
          const i = setInterval(() => {
            if (!DRV.busy) {
              clearInterval(i);
              r();
            }
          }, 200);
        });
      }
      await driveSync(false);
      if (DRV.force) {
        DRV.force = false;
        toast('Google Drive war nicht erreichbar – Drive wurde getrennt');
        driveOff();
      }
    } else driveOff();
  }
  if (lv === 'x') {
    if (DRV.on) {
      DRV.on = false;
      dset('hpDrive', null);
      dset('hpDriveId', null);
      dset('hpDriveVer', null);
      dset('hpDriveInit', null);
      dropToken();
    }
    try {
      localStorage.removeItem(LS);
      localStorage.removeItem('hoerplan.det');
    } catch (e) {}
    location.reload();
    return;
  }
  render();
  toast(lv === 'a' ? 'Erfolge zurückgesetzt' : 'Plan geleert');
}

export function init() {
  if (DEMO) {
    const b = document.createElement('div');
    b.className = 'demob';
    b.setAttribute('role', 'status');
    b.innerHTML =
      '<span><b>Probemodus</b> · Beispiel zeigt alle Funktionen – dein eigener Plan bleibt unberührt</span><button type="button" id="demoend">Beenden</button>';
    document.body.prepend(b);
    document.body.classList.add('demo');
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('#demoend,[data-demo]');
    if (!t) return;
    if (t.id === 'demoend') demoEnd();
    else demoStart();
  });
  new MutationObserver(() => {
    if (DEMO) return;
    const ob = $('#sh2 #obdone');
    if (ob && !$('#sh2 [data-demo]')) {
      const a = document.createElement('div');
      a.className = 'acts';
      a.innerHTML = '<button class="btn" data-demo>Mit Beispieldaten ausprobieren</button>';
      ob.parentElement.after(a);
    }
    const em = $('#list .empty #obopen');
    if (em && !$('#list .empty [data-demo]')) {
      const x = document.createElement('button');
      x.className = 'btn';
      x.dataset.demo = '';
      x.textContent = 'Mit Beispieldaten ausprobieren';
      em.after(x);
    }
  }).observe(document.body, {subtree: true, childList: true});
  $('#sh2').addEventListener('input', e => {
    if (e.target.id === 'rsin' && $('#rsok')) $('#rsok').disabled = !rsMatch(e.target.value);
  });
  $('#sh2').addEventListener('click', e => {
    if (e.target.id === 'rsok' && !e.target.disabled && rsLv) doReset(rsLv, !!($('#rsdrv') && $('#rsdrv').checked));
  });
  $('#rsbox').addEventListener('click', e => {
    const t = e.target.closest('[data-rs]');
    if (t) openReset(t.dataset.rs);
  });
}

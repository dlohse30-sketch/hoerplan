/* Hörplan – speichern */
import {speedLog} from './verlauf.js';
import {curK, isWish} from './grundlagen.js';
import {V} from './zustand.js';
import {
  $,
  LS,
  S,
  dayNum,
  extraOut,
  heardOf,
  loadExtra,
  loadPace,
  markDel,
  markSet,
  markUpd,
  mk,
  paceOut,
  pendOut,
  store,
  sum,
  today,
  undoStack
} from './grundlagen.js';
import {ask, toast} from './fenster.js';
import {render} from './ansichten.js';
import {afterDone, logDelta, okLogDay} from './erfolge.js';
import {achEvents} from './spiel.js';
import {drawSheet} from './aufgaben.js';
import {DRV, driveSchedule} from './drive.js';
/* ---------- Speichern ---------- */
export let S_DEF;

export function migrateSrc() {
  if (S.srcMig || !S.books.length || store.mode === 'loading') return;
  for (const b of S.books)
    if (!b.src) {
      b.src = 'aud';
      markUpd(b.id, ['src']);
    }
  S.srcMig = true;
  V.setDirty = true;
  saveLocal();
  schedule();
}
/* Hörprotokoll geräteübergreifend zusammenführen: pro Tag gilt der höhere Wert, damit kein Gerät Einträge eines anderen überschreibt */
export function logMax(a, b) {
  const o = {...(a || {})};
  let up = false;
  for (const k in b || {}) {
    const v = +b[k];
    if (Number.isFinite(v) && v > (o[k] || 0)) {
      o[k] = v;
      up = true;
    }
  }
  return [o, up];
}
export function saveLocal() {
  try {
    localStorage.setItem(
      LS,
      JSON.stringify({
        books: S.books,
        speed: S.speed,
        col: S.col,
        ...paceOut(),
        ...extraOut(),
        dismissed: S.dismissed,
        pend: pendOut(),
        dirty: V.setDirty
      })
    );
    if (V.full) {
      V.full = false;
      toast('Speichern klappt wieder');
    }
    return true;
  } catch (e) {
    /* Speicher voll (QuotaExceededError): sichtbar warnen statt still Daten zu verlieren */
    if (!V.full) {
      V.full = true;
      ask(
        'Speicher auf dem Gerät ist voll',
        'Deine letzten Änderungen konnten nicht auf diesem Gerät gespeichert werden. Exportiere jetzt eine Sicherung (Einstellungen → Sicherung) und gib im Browser Speicher frei. Lösche dabei keine Websitedaten des Hörplans.',
        'Verstanden'
      );
    }
    return false;
  }
}
/* Merkliste-Bücher sind immer offen und fest; wird eins begonnen oder abgehakt, wandert es in den laufenden Monat */
export function wishFix() {
  const k = curK();
  for (const b of S.books) {
    if (!isWish(b)) continue;
    if (b.status !== 'open' || b.heard > 0) {
      const y = Math.floor(k / 12),
        m = (k % 12) + 1,
        o = S.books.filter(x => x.year === y && x.month === m).map(x => x.order);
      b.year = y;
      b.month = m;
      b.order = (o.length ? Math.max(...o) : 0) + 1000;
      b.pinned = false;
    } else b.pinned = true;
  }
}
export function change(fn, msg) {
  undoStack.push(JSON.stringify({b: S.books, p: paceOut(), l: S.log, s: S.serSt}));
  if (undoStack.length > 40) undoStack.shift();
  const before = new Map(S.books.map(b => [b.id, JSON.stringify(b)]));
  fn();
  wishFix();
  const td = today(),
    newIds = [];
  let dl = 0;
  const dlx = {};
  for (const b of S.books) {
    const o = before.get(b.id),
      ob = o ? JSON.parse(o) : null;
    if (!ob || o === JSON.stringify(b)) continue;
    if (!b.start && b.status !== 'done' && heardOf(b) > 0) b.start = heardOf(ob) > 0 ? ob.upd || td : td;
    if (b.status === 'pause' && ob.status !== 'pause') b.pausedAt = td;
    if (ob.status === 'pause' && b.status !== 'pause') {
      if (b.pausedAt) b.pauseDays = (b.pauseDays || 0) + Math.max(0, dayNum(td) - dayNum(b.pausedAt));
      b.pausedAt = '';
    }
    {
      const dh = V.nolog && V.nolog.has(b.id) ? 0 : heardOf(b) - heardOf(ob);
      if (dh) {
        let k = null;
        if (b.status === 'done' && b.done && (ob.status !== 'done' || b.done !== ob.done)) k = b.done;
        else if (b.upd) k = b.upd;
        else k = td;
        if (k && okLogDay(k)) {
          if (k === td) dl += dh;
          else dlx[k] = (dlx[k] || 0) + dh;
        }
      }
    }
    if (b.status === 'done' && ob.status !== 'done') newIds.push(b.id);
  }
  if (dl) logDelta(dl);
  for (const k in dlx) logDelta(dlx[k], k);
  diffWrite(before);
  render();
  let extra = '';
  if (newIds.length) {
    try {
      extra = afterDone(
        [...before.values()].map(x => JSON.parse(x)),
        newIds
      );
    } catch (e) {}
  } else {
    try {
      const q = achEvents();
      if (q.length)
        extra = q.map(e => (e.q ? 'Aufgabe geschafft: ' + e.x : e.draw != null ? e.t : e.t + ': ' + e.x)).join(' · ');
      const d = q.find(e => e.draw != null);
      if (d)
        setTimeout(() => {
          if ($('#ov2').classList.contains('hide')) drawSheet(d.draw);
        }, 500);
    } catch (e) {}
  }
  if (typeof msg === 'function') msg = msg(); /* Meldung, die erst nach der Änderung feststeht */
  if (msg) toast(msg + (extra ? ' · ' + extra : ''), true);
}
export function diffWrite(before) {
  const seen = new Set();
  for (const b of S.books) {
    seen.add(b.id);
    const o = before.get(b.id);
    if (!o) {
      markSet(b.id);
      continue;
    }
    if (o === JSON.stringify(b)) continue;
    const ob = JSON.parse(o);
    markUpd(
      b.id,
      Object.keys(b).filter(k => JSON.stringify(b[k]) !== JSON.stringify(ob[k]))
    );
  }
  for (const id of before.keys()) if (!seen.has(id)) markDel(id);
  saveLocal();
  schedule();
}
export function undo() {
  const s = undoStack.pop();
  if (!s) return;
  const before = new Map(S.books.map(b => [b.id, JSON.stringify(b)]));
  const h0 = sum(S.books, heardOf);
  const o = JSON.parse(s);
  if (Array.isArray(o)) S.books = o.map(mk);
  else {
    S.books = o.b.map(mk);
    const p0 = JSON.stringify(paceOut());
    loadPace(o.p);
    if (JSON.stringify(paceOut()) !== p0) V.setDirty = true;
  }
  if (o && o.s && typeof o.s === 'object' && !Array.isArray(o)) {
    if (JSON.stringify(o.s) !== JSON.stringify(S.serSt)) {
      const t = Date.now(),
        n = {};
      /* zurückgenommene Reihen-Änderungen mit neuer Zeit, damit der Abgleich sie übernimmt */
      for (const k of new Set([...Object.keys(o.s), ...Object.keys(S.serSt)]))
        n[k] = {st: (o.s[k] && o.s[k].st) || '', t};
      S.serSt = n;
      V.setDirty = true;
    }
  }
  if (o && o.l && typeof o.l === 'object' && !Array.isArray(o)) {
    if (JSON.stringify(o.l) !== JSON.stringify(S.log)) {
      S.log = o.l;
      V.setDirty = true;
    }
  } else {
    const dl = sum(S.books, heardOf) - h0;
    if (dl < 0) logDelta(dl);
  }
  diffWrite(before);
  render();
  toast('Rückgängig gemacht');
}
export function schedule() {
  clearTimeout(V.ftimer);
  V.ftimer = setTimeout(flush, 600);
}
/* Gespeichert wird immer lokal (saveLocal); mit Google Drive wird zusätzlich abgeglichen */
export function flush() {
  if (typeof DRV !== 'undefined' && DRV.on) {
    DRV.gen = (DRV.gen || 0) + 1;
    driveSchedule();
  }
}
export function start() {
  store.mode = 'local';
  {
    const v = String(self.HP_VERSION || '').match(/^(\d{4})-(\d\d)-(\d\d)-(\d+)$/),
      e = $('#vno');
    if (e) e.textContent = v ? `${v[3]}.${v[2]}.${v[1]}-${v[4]}` : '';
  }
  if (!S.spdH.length) speedLog(); /* Ausgangswert für den Geschwindigkeitsverlauf */
  render();
}

export function init() {
  S_DEF = JSON.parse(JSON.stringify(S));
  try {
    const d = JSON.parse(localStorage.getItem(LS) || 'null');
    if (d && Array.isArray(d.books)) {
      S.books = d.books.map(mk);
      S.speed = +d.speed || 1;
      loadPace(d);
      loadExtra(d);
      S.dismissed = Number.isFinite(+d.dismissed) ? +d.dismissed : -1;
      S.col = d.col && typeof d.col === 'object' ? d.col : {};
      if (Array.isArray(d.pend))
        for (const [id, op, fs] of d.pend) {
          if (typeof id !== 'string') continue;
          if (op === 'set') markSet(id);
          else if (op === 'del') markDel(id);
          else if (op === 'upd' && Array.isArray(fs))
            markUpd(
              id,
              fs.filter(f => typeof f === 'string')
            );
        }
      if (d.dirty === true) V.setDirty = true;
    }
  } catch (e) {}
}

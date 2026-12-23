/* Hörplan – cover: Cover aus Screenshots der Detailseite ausschneiden und als kleines Bild speichern.
   Die Bilder liegen im eigenen Bildspeicher des Browsers (IndexedDB), getrennt vom Plan, und werden
   über eine eigene Datei im versteckten Drive-Ordner abgeglichen. */
import {DEMO, S} from './grundlagen.js';
import {V} from './zustand.js';

export const CSIZE = 160,
  CQ = 0.78;
/* ---------- Speicher ---------- */
export const COV = new Map(); /* id → {d: Daten-URL ('' = gelöscht), t: Zeit} */
let dbP = null;
export function covDb() {
  if (!dbP)
    dbP = new Promise((ok, no) => {
      try {
        /* Probemodus: eigener Bildspeicher, damit Beispiel-Cover nie zu deinen echten kommen */
        const r = indexedDB.open(DEMO ? 'hoerplan-cover-demo' : 'hoerplan-cover', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('c');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      } catch (e) {
        no(e);
      }
    }).catch(e => {
      dbP = null;
      throw e;
    });
  return dbP;
}
export async function covLoad() {
  try {
    const db = await covDb();
    await new Promise((ok, no) => {
      const tx = db.transaction('c', 'readonly'),
        st = tx.objectStore('c'),
        rq = st.openCursor();
      rq.onsuccess = () => {
        const c = rq.result;
        if (!c) return ok();
        const v = c.value;
        if (v && typeof v.d === 'string') COV.set(String(c.key), {d: v.d, t: +v.t || 0});
        c.continue();
      };
      rq.onerror = () => no(rq.error);
    });
  } catch (e) {}
}
export async function covPut(id, v) {
  COV.set(id, v);
  try {
    const db = await covDb();
    await new Promise((ok, no) => {
      const tx = db.transaction('c', 'readwrite');
      tx.objectStore('c').put(v, id);
      tx.oncomplete = ok;
      tx.onerror = () => no(tx.error);
    });
  } catch (e) {}
}
export let covDirty = false;
export const covClean = () => (covDirty = false);
export const covDirtySet = () => (covDirty = true);
export const covOf = id => {
  const v = COV.get(id);
  return v && v.d ? v.d : '';
};
export async function covSet(id, d) {
  await covPut(id, {d: d || '', t: Date.now()});
  covDirty = true;
  try {
    const m = await import('./drive.js');
    if (m.DRV && m.DRV.on) m.driveSchedule(1500);
  } catch (e) {}
}
/* Abgleich: je Buch gilt der neuere Stand (auch Löschungen) */
export async function covMerge(o) {
  let ch = false;
  if (!o || typeof o !== 'object') return false;
  for (const id in o) {
    const v = o[id];
    if (
      !v ||
      typeof v.d !== 'string' ||
      v.d.length > 200000 ||
      (v.d && !/^data:image\/(jpeg|png|webp);base64,/.test(v.d))
    )
      continue;
    const l = COV.get(id);
    if (!l || (+v.t || 0) > l.t) {
      await covPut(id, {d: v.d, t: +v.t || 0});
      ch = true;
    }
  }
  return ch;
}
/* Für Drive und Sicherung: nur Bücher, die es noch gibt (gelöschte Cover als Löschvermerk) */
export function covOut() {
  const ids = new Set(S.books.map(b => b.id)),
    o = {};
  for (const [id, v] of COV) if (ids.has(id) || !v.d) o[id] = v;
  return o;
}
export const covCount = () => [...COV.values()].filter(v => v.d).length;

/* ---------- Ausschneiden ---------- */
export async function fileBitmap(file) {
  if (window.createImageBitmap)
    try {
      return await createImageBitmap(file);
    } catch (e) {}
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(u);
      ok(im);
    };
    im.onerror = no;
    im.src = u;
  });
}
/* Lage des Covers finden: der größte „unruhige“ Block (Bild) im oberen Teil des Screenshots;
   Text sind dünne Streifen, Hintergründe sind ruhig. Ergebnis in Pixeln des Originals oder null. */
export function covDetect(img) {
  const iw = img.width,
    ih = img.height,
    w = 180,
    sc = w / iw,
    h = Math.round(ih * sc),
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', {willReadFrequently: true});
  x.drawImage(img, 0, 0, w, h);
  const D = x.getImageData(0, 0, w, h).data,
    busy = new Uint8Array(w * h);
  for (let y = 0; y < h - 1; y++)
    for (let i = 0; i < w - 1; i++) {
      const p = (y * w + i) * 4,
        q = p + 4,
        r = p + w * 4;
      const g =
        Math.abs(D[p] - D[q]) +
        Math.abs(D[p + 1] - D[q + 1]) +
        Math.abs(D[p + 2] - D[q + 2]) +
        Math.abs(D[p] - D[r]) +
        Math.abs(D[p + 1] - D[r + 1]) +
        Math.abs(D[p + 2] - D[r + 2]);
      busy[y * w + i] = g > 28 ? 1 : 0;
    }
  /* Zeilen mit vielen unruhigen Punkten, längster zusammenhängender Lauf im oberen 75 % */
  const lim = Math.round(h * 0.75),
    rowOk = y => {
      let n = 0;
      for (let i = 0; i < w; i++) n += busy[y * w + i];
      return n > w * 0.18;
    };
  let best = [0, 0],
    st = -1,
    gap = 0;
  for (let y = 0; y <= lim; y++) {
    const ok = y < lim && rowOk(y);
    if (ok) {
      if (st < 0) st = y;
      gap = 0;
    } else if (st >= 0) {
      if (++gap > 2 || y === lim) {
        const e = y - gap;
        if (e - st > best[1] - best[0]) best = [st, e];
        st = -1;
        gap = 0;
      }
    }
  }
  const [y0, y1] = best,
    rh = y1 - y0 + 1;
  if (rh < w * 0.25) return null;
  /* Spalten im Lauf */
  const col = new Array(w).fill(0);
  for (let y = y0; y <= y1; y++) for (let i = 0; i < w; i++) col[i] += busy[y * w + i];
  let x0 = -1,
    x1 = -1;
  for (let i = 0; i < w; i++)
    if (col[i] > rh * 0.25) {
      if (x0 < 0) x0 = i;
      x1 = i;
    }
  if (x0 < 0) return null;
  const rw = x1 - x0 + 1;
  if (rw < w * 0.25 || rw / rh > 1.35 || rh / rw > 1.35) return null;
  const s = Math.min(rw, rh),
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  return {x: (cx - s / 2) / sc, y: (cy - s / 2) / sc, s: s / sc};
}
/* Ausschnitt → kleines JPEG */
export function covCut(img, r) {
  const c = document.createElement('canvas');
  c.width = c.height = CSIZE;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, r.x, r.y, r.s, r.s, 0, 0, CSIZE, CSIZE);
  return c.toDataURL('image/jpeg', CQ);
}
/* Vorgabe, wenn nichts erkannt wird: Mitte oben, halbe Breite */
export const covDefault = img => ({x: img.width * 0.26, y: img.height * 0.13, s: img.width * 0.48});
export async function covFromFile(file) {
  const img = await fileBitmap(file),
    r = covDetect(img);
  return {img, r: r || covDefault(img), auto: !!r};
}

/* ---------- Auswahl im Import und im Buch ---------- */
export function covPick(i, c) {
  return `<span class="covp"><img src="${covCut(c.img, c.r)}" alt="Cover" class="cv cvl" data-covimg="${i}"><span><label class="chk"><input type="checkbox" data-cov="${i}"${c.auto ? ' checked' : ''}> Cover übernehmen</label>${c.auto ? '' : '<small class="meta">Cover nicht sicher erkannt – Ausschnitt prüfen.</small>'}<button type="button" class="lnk" data-covadj="${i}">Ausschnitt anpassen</button></span></span><span class="covs hide" data-covsl="${i}">${covSliders(c, i)}</span>`;
}
export const covSliders = (c, i) => {
  const w = c.img.width,
    h = c.img.height,
    v = k => Math.round(c.r[k]);
  return `<label class="f">Links/rechts<input type="range" class="rng" data-covk="x" data-covi="${i}" min="0" max="${w}" value="${v('x')}"></label>
  <label class="f">Oben/unten<input type="range" class="rng" data-covk="y" data-covi="${i}" min="0" max="${h}" value="${v('y')}"></label>
  <label class="f">Größe<input type="range" class="rng" data-covk="s" data-covi="${i}" min="${Math.round(w * 0.15)}" max="${w}" value="${v('s')}"></label>`;
};
/* Regler bewegen: Ausschnitt im Bild halten und Vorschau erneuern */
export function covSlide(c, k, val) {
  c.r[k] = +val;
  c.r.s = Math.min(c.r.s, c.img.width, c.img.height);
  c.r.x = Math.max(0, Math.min(c.r.x, c.img.width - c.r.s));
  c.r.y = Math.max(0, Math.min(c.r.y, c.img.height - c.r.s));
  return covCut(c.img, c.r);
}
export const covImg = (id, cls = '') => {
  const d = covOf(id);
  return d ? `<img src="${d}" alt="" class="cv ${cls}" loading="lazy">` : '';
};
export async function init() {
  /* Regler im Import-Fenster */
  document.addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset || !t.dataset.covk) return;
    const i = t.dataset.covi,
      c = i === 'f' ? V.fcov : V.imp && V.imp.rows[+i] && V.imp.rows[+i].cov;
    if (!c) return;
    const d = covSlide(c, t.dataset.covk, t.value),
      im = document.querySelector(`[data-covimg="${i}"]`);
    if (im) im.src = d;
    if (i === 'f') V.fcovD = d;
    const ck = document.querySelector(`[data-cov="${i}"]`);
    if (ck) ck.checked = true;
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-covadj]');
    if (!a) return;
    const s = document.querySelector(`[data-covsl="${a.dataset.covadj}"]`);
    if (s) s.classList.toggle('hide');
  });
  await covLoad();
  if (COV.size) {
    const {render} = await import('./ansichten.js');
    render();
  }
}

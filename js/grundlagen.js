/* Hörplan – grundlagen */
import {V} from './zustand.js';
import {saveLocal, schedule} from './speichern.js';
import {qMerge} from './aufgaben.js';
import {colBuyer} from './sammelband.js';
export const $ = s => document.querySelector(s);
export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const MN = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember'
];
export const MS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const ST = [
  ['open', 'Offen'],
  ['run', 'Läuft'],
  ['pause', 'Pausiert'],
  ['done', 'Gehört'],
  ['dnf', 'Abgebrochen']
];
export const FI = [
  ['all', 'Alle'],
  ['open', 'Offen'],
  ['run', 'Läuft'],
  ['pause', 'Pausiert'],
  ['done', 'Gehört'],
  ['owned', 'Vorhanden'],
  ['aud', 'Audible'],
  ['spo', 'Spotify'],
  ['dnf', 'Abgebrochen'],
  ['chk', 'Prüfen']
];
/* Probemodus: Beispieldaten unter eigenem Schlüssel, nur für diese Sitzung – der eigene Plan bleibt unberührt */
export const DEMO = (() => {
  try {
    if (sessionStorage.getItem('hpDemo') === '1' && localStorage.getItem('hoerplan.demo')) return true;
    localStorage.removeItem('hoerplan.demo');
    sessionStorage.removeItem('hpDemo');
  } catch (e) {}
  return false;
})();
export const LS = DEMO ? 'hoerplan.demo' : 'hoerplan.v1';

export const uid = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const str = v => (typeof v === 'string' ? v.slice(0, 500) : '');
export const int = (v, lo, hi, d) => {
  v = Math.round(+v);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
};
export function mk(o) {
  o = o || {};
  const t = new Date();
  return {
    id: /^[A-Za-z0-9_\-]{1,60}$/.test(o.id || '') ? o.id : uid(),
    title: str(o.title),
    author: str(o.author),
    narrator: str(o.narrator),
    series: str(o.series),
    min: int(o.min, 0, 100000, 0),
    heard: int(o.heard, 0, 100000, 0),
    status: ['open', 'run', 'pause', 'done', 'dnf'].includes(o.status) ? o.status : 'open',
    genre: str(o.genre).slice(0, 60),
    src: ['aud', 'spo', 'oth'].includes(o.src) ? o.src : '',
    pausedAt: /^\d{4}-\d\d-\d\d$/.test(o.pausedAt || '') ? o.pausedAt : '',
    pauseDays: int(o.pauseDays, 0, 5000, 0),
    owned: !!o.owned,
    spoT: o.spoT === 'album' ? 'album' : '',
    pinned: !!o.pinned,
    thought: str(o.thought).slice(0, 2000),
    gift: !!o.gift && !o.owned /* auf der Wunschliste */,
    giftOrd: Number.isFinite(+o.giftOrd) && +o.giftOrd > 0 ? +o.giftOrd : 0 /* eigene Reihenfolge beim Teilen */,
    giftFrom: str(o.giftFrom).slice(0, 80),
    giftAt: /^\d{4}-\d\d-\d\d$/.test(o.giftAt || '') ? o.giftAt : '',
    thankAt: /^\d{4}-\d\d-\d\d$/.test(o.thankAt || '') ? o.thankAt : '' /* Danke gesagt am */,
    rating: int(o.rating, 0, 5, 0),
    note: str(o.note),
    done: /^\d{4}-\d\d-\d\d$/.test(o.done || '') ? o.done : '',
    upd: /^\d{4}-\d\d-\d\d$/.test(o.upd || '') ? o.upd : '',
    start: /^\d{4}-\d\d-\d\d$/.test(o.start || '') ? o.start : '',
    reOf: /^[A-Za-z0-9_\-]{1,60}$/.test(o.reOf || '') ? o.reOf : '',
    round: int(o.round, 1, 99, 1),
    lang: o.lang === 'en' || (o.lang === undefined && /englische ausgabe/i.test(o.note || '')) ? 'en' : '',
    year: int(o.year, 2000, 2200, t.getFullYear()),
    month: int(o.month, 1, 12, t.getMonth() + 1),
    order: Number.isFinite(+o.order) ? +o.order : 0,
    ...(/^[A-Za-z0-9_\-]{1,60}$/.test(o.cid || '')
      ? {
          cid: o.cid,
          ct: str(o.ct),
          ci: int(o.ci, 1, 99, 1),
          cn: int(o.cn, 1, 99, 1),
          ...(/^[A-Za-z0-9_\-]{1,60}$/.test(o.cof || '') ? {cof: o.cof} : {}),
          ...(/^[A-Za-z0-9_\-]{1,60}$/.test(o.rpl || '') ? {rpl: o.rpl} : {})
        }
      : {})
  };
}

export const S = {
  books: [],
  speed: 1,
  col: {},
  paceWin: 6,
  dismissed: -1,
  pm: 'meas',
  corr: 0,
  perDay: 90,
  goal: -1,
  seas: {},
  log: {},
  recap: -1,
  spoQ: 12,
  defSrc: 'aud',
  cred: {n: 0, per: 1, k: -1},
  srcMig: false,
  onb: false,
  ach: null,
  gam: true,
  qst: {},
  gpz: {on: false, at: 0, t: 0},
  spoDay: 0 /* Tag, an dem sich das Spotify-Kontingent erneuert (0 = nicht angegeben) */,
  serSt: {} /* Reihe pausiert/beendet: {Reihe: {st: 'pause'|'end'|'', t}} */,
  gap: 0 /* Umplanen: mindestens so viele andere Bücher zwischen zwei Bänden einer Reihe */,
  fill: false /* Umplanen: Lücken aus der Merkliste füllen */,
  cpz: {a: -1, b: -1} /* Audible-Abo pausiert von Monat a bis b */,
  spdH: [] /* Verlauf der Hörgeschwindigkeit: [[Datum, Wert], …] */,
  gopt: {len: true, link: true, ed: true} /* Wunschliste teilen: Längen, Links, „genau diese Ausgabe“ */,
  ui: '' /* Ansicht: 'simple' (einfach), 'all' (alle Funktionen), '' (noch nicht gewählt) */,
  uiT: 0,
  uiAt: '' /* seit wann einfach */,
  onbAt: '' /* Tag der Einrichtung */,
  hint: {more: 0, ser: 0, drv: '', bk: 0} /* einmalige Hinweise */,
  thg: {} /* Danke: eigene Anrede je Person {name klein: Anrede} */,
  gl: {} /* benannte Wunschlisten: {id: {n: Name, o: [Reihenfolge], x: [nicht dabei], t, del}} */,
  glCur: '',
  pcov: true /* Cover im Plan zeigen */,
  logFix: {} /* von Hand korrigierte Hörtage: {Datum: {v: Minuten, t}} – haben beim Abgleich Vorrang */
};
export function loadExtra(d) {
  if (!d) return;
  if (d.log && typeof d.log === 'object') {
    const o = {};
    for (const k in d.log)
      if (/^\d{4}-\d\d-\d\d$/.test(k)) {
        const v = Math.round(+d.log[k]);
        if (v > 0 && v < 100000) o[k] = v;
      }
    S.log = o;
  }
  if (Number.isInteger(+d.recap)) S.recap = +d.recap;
  const q = +d.spoQ;
  if (q >= 0 && q <= 200) S.spoQ = Math.round(q);
  if (['aud', 'spo', 'oth'].includes(d.defSrc)) S.defSrc = d.defSrc;
  if (d.cred && typeof d.cred === 'object')
    S.cred = {n: int(d.cred.n, 0, 99, 0), per: int(d.cred.per, 0, 12, 1), k: int(d.cred.k, -1, 1e6, -1)};
  if (d.srcMig === true) S.srcMig = true;
  if (d.onb === true) S.onb = true;
  if (d.ach && typeof d.ach === 'object' && !Array.isArray(d.ach)) {
    const o = {};
    for (const k in d.ach) if (typeof d.ach[k] === 'string' && k.length < 200) o[k] = d.ach[k];
    S.ach = {...o, ...(S.ach || {})};
  }
  if (typeof d.gam === 'boolean') S.gam = d.gam;
  if (d.qst && typeof qMerge === 'function')
    try {
      qMerge(d.qst);
    } catch (e) {}
  if (d.gpz && typeof d.gpz === 'object' && Number.isInteger(d.gpz.at) && (+d.gpz.t || 0) >= (S.gpz.t || 0))
    S.gpz = {on: !!d.gpz.on, at: d.gpz.at, t: +d.gpz.t || 0};
  if (d.spoDay != null) S.spoDay = int(d.spoDay, 0, 31, 0);
  if (d.gap != null) S.gap = int(d.gap, 0, 2, 0);
  /* Wunschlisten: je Liste gilt die jüngere Änderung (auch Löschungen) */
  if (d.gl && typeof d.gl === 'object' && !Array.isArray(d.gl)) {
    const o = {...S.gl},
      ids = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.length <= 60).slice(0, 2000) : []);
    for (const k in d.gl) {
      const v = d.gl[k];
      if (!/^[a-z0-9]{1,20}$/.test(k) || !v || typeof v !== 'object') continue;
      const t = +v.t || 0;
      if (o[k] && (o[k].t || 0) > t) continue;
      o[k] = {
        n: str(v.n).slice(0, 40) || 'Liste',
        o: ids(v.o),
        x: ids(v.x),
        ...(Array.isArray(v.i) ? {i: ids(v.i)} : {}),
        sh: /^\d{4}-\d\d-\d\d$/.test(v.sh || '') ? v.sh : '',
        t,
        ...(v.del ? {del: true} : {})
      };
    }
    S.gl = o;
  }
  if (typeof d.pcov === 'boolean') S.pcov = d.pcov;
  logFixMerge(d.logFix);
  if (typeof d.glCur === 'string' && /^[a-z0-9]{1,20}$/.test(d.glCur)) S.glCur = d.glCur;
  if (['simple', 'all'].includes(d.ui) && (+d.uiT || 0) >= S.uiT) {
    S.ui = d.ui;
    S.uiT = +d.uiT || 0;
  }
  if (typeof d.onbAt === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.onbAt) && !S.onbAt) S.onbAt = d.onbAt;
  if (typeof d.uiAt === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.uiAt) && (!S.uiAt || d.uiAt < S.uiAt)) S.uiAt = d.uiAt;
  if (d.hint && typeof d.hint === 'object') {
    const h = d.hint,
      rk = x => ['', 'later', 'done'].indexOf(x);
    S.hint = {
      more: h.more || S.hint.more ? 1 : 0,
      ser: h.ser || S.hint.ser ? 1 : 0,
      bk: h.bk || S.hint.bk ? 1 : 0,
      drv: rk(h.drv) > rk(S.hint.drv) ? h.drv : S.hint.drv
    };
  }
  if (d.thg && typeof d.thg === 'object' && !Array.isArray(d.thg)) {
    const o = {...S.thg};
    for (const k in d.thg) if (typeof d.thg[k] === 'string') o[String(k).slice(0, 80)] = d.thg[k].slice(0, 120);
    S.thg = o;
  }
  if (d.gopt && typeof d.gopt === 'object')
    S.gopt = {len: d.gopt.len !== false, link: d.gopt.link !== false, ed: d.gopt.ed !== false};
  if (typeof d.fill === 'boolean') S.fill = d.fill;
  if (d.cpz && typeof d.cpz === 'object') S.cpz = {a: int(d.cpz.a, -1, 1e6, -1), b: int(d.cpz.b, -1, 1e6, -1)};
  /* Reihen-Status: je Reihe gilt die jüngere Änderung */
  if (d.serSt && typeof d.serSt === 'object' && !Array.isArray(d.serSt)) {
    const o = {...S.serSt};
    for (const k in d.serSt) {
      const v = d.serSt[k];
      if (!v || typeof v !== 'object' || k.length > 200) continue;
      const st = ['pause', 'end'].includes(v.st) ? v.st : '',
        t = +v.t || 0;
      if (!o[k] || t >= (o[k].t || 0)) o[k] = {st, t};
    }
    S.serSt = o;
  }
  /* Geschwindigkeitsverlauf: Einträge beider Seiten zusammenführen */
  if (Array.isArray(d.spdH)) {
    const m = new Map(S.spdH.map(x => [x[0], x[1]]));
    for (const x of d.spdH)
      if (Array.isArray(x) && /^\d{4}-\d\d-\d\d$/.test(x[0]) && +x[1] >= 0.5 && +x[1] <= 4) m.set(x[0], +x[1]);
    S.spdH = [...m].sort((a, b) => a[0].localeCompare(b[0])).slice(-400);
  }
}
/* Korrigierte Tage überschreiben den Hörkalender (auch nach dem Zusammenführen mit anderen Geräten) */
export function logFixMerge(f) {
  if (f && typeof f === 'object' && !Array.isArray(f)) {
    const o = {...S.logFix};
    for (const k in f) {
      const v = f[k];
      if (!/^\d{4}-\d\d-\d\d$/.test(k) || !v || typeof v !== 'object') continue;
      if (!o[k] || (+v.t || 0) > (o[k].t || 0)) o[k] = {v: int(v.v, 0, 1440, 0), t: +v.t || 0};
    }
    S.logFix = o;
  }
  logFixApply();
}
export function logFixApply() {
  for (const k in S.logFix) {
    const v = S.logFix[k].v;
    if (v > 0) S.log[k] = v;
    else delete S.log[k];
  }
}
/* Reihen-Status lesen: '' (aktiv), 'pause' oder 'end' */
/* Anteil des Monats, der bis heute gehört sein sollte. Im Monat der Einrichtung zählt erst ab diesem Tag. */
export function expFrac(k, day, dim) {
  const o = S.onbAt;
  if (o && +o.slice(0, 4) * 12 + +o.slice(5, 7) - 1 === k) {
    const s0 = +o.slice(8, 10);
    if (s0 > 1) return Math.max(0, day - s0) / (dim - s0 + 1);
  }
  return day / dim;
}
/* Suche: Titel, Autor, Sprecher, Reihe, Genre, Notiz, Geschenk von */
export const qHit = (b, q) =>
  !q || [b.title, b.author, b.narrator, b.series, b.genre, b.note, b.giftFrom].join(' ').toLowerCase().includes(q);
/* Einfacher Modus: gewählt oder (ohne Wahl) eine ganz neue, leere App */
export const simple = () => S.ui === 'simple' || (!S.ui && !S.onb && !S.books.length);
export const serState = k => (S.serSt[k] && S.serSt[k].st) || '';
export const extraOut = () => ({
  log: S.log,
  recap: S.recap,
  spoQ: S.spoQ,
  defSrc: S.defSrc,
  cred: S.cred,
  srcMig: S.srcMig,
  onb: S.onb,
  ui: S.ui,
  uiT: S.uiT,
  uiAt: S.uiAt,
  onbAt: S.onbAt,
  hint: S.hint,
  ach: S.ach,
  gam: S.gam,
  qst: S.qst,
  gpz: S.gpz,
  spoDay: S.spoDay,
  serSt: S.serSt,
  gap: S.gap,
  fill: S.fill,
  cpz: S.cpz,
  spdH: S.spdH,
  gopt: S.gopt,
  thg: S.thg,
  gl: S.gl,
  glCur: S.glCur,
  pcov: S.pcov,
  logFix: S.logFix
});
export function loadPace(d) {
  if (!d) return;
  const w = +d.paceWin;
  if (w >= 1 && w <= 12) S.paceWin = Math.round(w);
  if (['meas', 'own', 'goal'].includes(d.pm)) S.pm = d.pm;
  const c = +d.corr;
  if (c >= -20 && c <= 20) S.corr = Math.round(c / 5) * 5;
  const p = +d.perDay;
  if (p >= 15 && p <= 300) S.perDay = Math.round(p / 15) * 15;
  if (Number.isInteger(+d.goal)) S.goal = +d.goal;
  if (d.seas && typeof d.seas === 'object') {
    const o = {};
    for (let i = 1; i <= 12; i++) {
      const v = +d.seas[i];
      if ([0.5, 0.75, 1.25, 1.5, 2].includes(v)) o[i] = v;
    }
    S.seas = o;
  }
}

export const C = () => V.rpD || S;
export const dimK = k => new Date(Math.floor(k / 12), (k % 12) + 1, 0).getDate();
export const facK = k => +C().seas[(k % 12) + 1] || 1;
export const paceOut = () => ({
  paceWin: S.paceWin,
  pm: S.pm,
  corr: S.corr,
  perDay: S.perDay,
  goal: S.goal,
  seas: S.seas
});
export const T = new Date();
export const view = {y: T.getFullYear(), m: T.getMonth() + 1};

export const undoStack = [];
export const store = {mode: 'loading'};
export const pending = new Map();
export const pf = new Map();
export function markSet(id) {
  pending.set(id, 'set');
  pf.delete(id);
}
export function markDel(id) {
  pending.set(id, 'del');
  pf.delete(id);
}
export function markUpd(id, fields) {
  const p = pending.get(id);
  if (p === 'set' || p === 'del') return;
  pending.set(id, 'upd');
  const x = pf.get(id) || new Set();
  for (const f of fields) x.add(f);
  pf.set(id, x);
}
export const pendOut = () => [...pending].map(([id, op]) => [id, op, op === 'upd' ? [...(pf.get(id) || [])] : null]);

export const ymi = (y, m) => y * 12 + m - 1;
export const curK = () => {
  const t = new Date();
  return ymi(t.getFullYear(), t.getMonth() + 1);
};
export const kOf = b => ymi(b.year, b.month);
export const serKey = b => {
  const s = ((b && b.series) || '').trim(),
    k = s
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/[\s,:–-]*(?:band|bd\.?|teil|buch|vol\.?|nr\.?)?\s*\d+(?:[.,]\d+)?\s*$/i, '')
      .trim();
  return k || s;
};
export const rootOf = b => b.reOf || b.id;
export const preferOpen = b => {
  if (!b || isOpen(b)) return b;
  const r = rootOf(b);
  return S.books.find(x => isOpen(x) && rootOf(x) === r) || b;
};
/* Merkliste: Bücher ohne Monat. Gespeichert im Platzhalter-Monat Dezember 2199 und fest (pinned) –
   so schiebt auch eine ältere App-Version sie nie in einen echten Monat. Sie zählen nirgends als geplant. */
export const WY = 2199,
  WM = 12,
  WK = WY * 12 + WM - 1;
export const isWish = b => !!b && b.year === WY && b.month === WM;
export const isOpen = b =>
  (b.status === 'open' || b.status === 'run' || b.status === 'pause') && !(b.year === WY && b.month === WM);
/* offen im Plan oder auf der Merkliste (z. B. für Hörstand und Import) */
export const isOpenW = b => isOpen(b) || (isWish(b) && b.status === 'open');
export const wishList = () => S.books.filter(isWish).sort((a, b) => a.order - b.order);
export const SRC = [
  ['aud', 'Audible', 'AUD'],
  ['spo', 'Spotify', 'SPO'],
  ['oth', 'Andere', 'AND']
];
export const srcName = k => (SRC.find(x => x[0] === k) || [, ''])[1];
/* Spotify-Kontingent: zählt nur Hörbuch+ (nicht Album, nicht gekauft) */
export const spoPlus = b => b.src === 'spo' && !b.owned && b.spoT !== 'album';
export const spoNeed = k =>
  sum(
    S.books.filter(b => kOf(b) === k && spoPlus(b) && b.status !== 'dnf'),
    planOf
  );
/* Sammelband: nur einmal kaufen – beim ersten offenen Teil, solange keiner gekauft ist */
export const audBuy = b =>
  b.src === 'aud' && !b.owned && isOpen(b) && (!b.cid || typeof colBuyer !== 'function' || colBuyer(b.cid) === b);
export const persist = () => {
  V.setDirty = true;
  saveLocal();
  schedule();
};
export const today = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
export const rem = b => (b.status === 'done' || b.status === 'dnf' ? 0 : Math.max(0, b.min - b.heard));
export const heardOf = b => (b.status === 'done' ? b.min : Math.min(b.heard, b.min));
export const planOf = b => (b.status === 'dnf' ? Math.min(b.heard, b.min) : b.min);
export const sum = (a, f) => a.reduce((s, b) => s + f(b), 0);
export const fmt = x => {
  x = Math.round(x);
  const h = Math.floor(x / 60),
    m = x % 60;
  return h ? (m ? `${h} Std. ${m} Min.` : `${h} Std.`) : `${m} Min.`;
};
export const hm = x => {
  x = Math.round(x);
  return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0');
};
export const hrs = x => (x / 60).toLocaleString('de-DE', {maximumFractionDigits: x < 600 ? 1 : 0}) + ' Std.';
export const spT = () => S.speed.toLocaleString('de-DE', {minimumFractionDigits: 1, maximumFractionDigits: 2}) + '×';
export const find = id => S.books.find(b => b.id === id);
export const inMonth = (y, m) => S.books.filter(b => b.year === y && b.month === m).sort((a, b) => a.order - b.order);
export const endOrder = (y, m, ex) => {
  const o = inMonth(y, m)
    .filter(b => b.id !== ex)
    .map(b => b.order);
  return (o.length ? Math.max(...o) : 0) + 1000;
};
export const isEst = n => /geschätzt|Länge fehlt/.test(n || '');
export const dayNum = s => {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};
export const serNum = b => {
  const m = String((b && b.series) || '').match(/(\d+(?:[.,]\d+)?)\s*\)?\s*$/);
  return m ? parseFloat(m[1].replace(',', '.')) : NaN;
};
export function seqIssue(b) {
  const n = serNum(b);
  if (!(n >= 1) || b.reOf || !isOpen(b)) return null;
  const s = serKey(b),
    k = kOf(b);
  if (serState(s)) return null; /* pausierte oder beendete Reihe: keine Hinweise */
  let w = null;
  for (const x of S.books) {
    if (x === b || x.reOf || !isOpen(x) || serKey(x) !== s) continue;
    const m = serNum(x);
    if (!(m >= 1 && m < n)) continue;
    const kx = kOf(x);
    if (kx > k || (kx === k && x.order > b.order)) {
      if (w === null || m < w) w = m;
    }
  }
  return w;
}
export function issues(b) {
  const r = {lvl: 0, est: false, noLen: false, stale: false, over: false, seq: null};
  if (b.status === 'done' || b.status === 'dnf') return r;
  const cur = curK(),
    k = kOf(b),
    near = k <= cur + 1;
  r.noLen = !b.min;
  r.est = !r.noLen && isEst(b.note);
  r.stale = b.status === 'run' && (!b.upd || dayNum(today()) - dayNum(b.upd) > 7);
  r.over = k < cur;
  r.seq = seqIssue(b);
  if (r.seq !== null || r.stale || r.over || ((r.noLen || r.est) && near)) r.lvl = 2;
  else if (r.noLen || r.est) r.lvl = 1;
  return r;
}
export const fdate = s => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE');
};

/* ---------- Doppelte Bücher erkennen ---------- */
export const dupKey = t =>
  String(t || '')
    .toLowerCase()
    .replace(/[([].*?[)\]]/g, ' ')
    .replace(/\b(band|bd|teil|folge|buch)\.?\s*\d+(?:[.,]\d+)?\b/g, ' ')
    .replace(/[^a-z0-9äöüß]+/g, ' ')
    .trim();
export const lastName = a => {
  const p = String(a || '')
    .toLowerCase()
    .split(/[,&]|\bund\b/)[0]
    .trim()
    .split(/\s+/);
  return p[p.length - 1] || '';
};
export function findDup(c, exId) {
  const k = dupKey(c.title),
    sk = c.series ? serKey(c) : '',
    sn = c.series ? serNum(c) : NaN,
    la = lastName(c.author);
  let best = null;
  for (const x of S.books) {
    if (x.id === exId || x.reOf) continue;
    const kx = dupKey(x.title),
      ln = lastName(x.author),
      authOk = !la || !ln || la === ln;
    const tMatch =
      k && kx && (k === kx || (Math.min(k.length, kx.length) >= 8 && (k.startsWith(kx) || kx.startsWith(k)) && authOk));
    const sMatch = sk && x.series && serKey(x) === sk && !isNaN(sn) && serNum(x) === sn && authOk;
    if (tMatch || sMatch) {
      if (!best || (isOpen(x) && !isOpen(best))) best = x;
    }
  }
  return best;
}
export const dupText = x =>
  `„${x.title}“ steht schon im Plan (${MN[x.month - 1]} ${x.year}, ${x.status === 'done' ? 'gehört' + (x.done ? ' am ' + x.done.split('-').reverse().join('.') : '') : x.status === 'dnf' ? 'abgebrochen' : x.status === 'run' ? 'läuft' : 'offen'})`;

export const dayKeyAgo = n => {
  const t = new Date();
  t.setDate(t.getDate() - n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

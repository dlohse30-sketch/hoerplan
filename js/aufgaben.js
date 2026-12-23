/* Hörplan – aufgaben: Monats-Aufgaben mit Stufen, Wahl, Joker (Bronze/Silber/Gold) und Ziehung */
import {isWish, simple} from './grundlagen.js';
import {V} from './zustand.js';
import {
  $,
  LS,
  MN,
  MS,
  S,
  curK,
  dayNum,
  esc,
  find,
  hm,
  isOpen,
  kOf,
  persist,
  rem,
  serNum,
  store,
  sum,
  today
} from './grundlagen.js';
import {closeSheet2, openSheet2, toast} from './fenster.js';
import {saveLocal, schedule} from './speichern.js';
import {mLabel, render} from './ansichten.js';
import {openSheet} from './bearbeiten.js';
import {computePlan} from './tempo.js';
import {dkey} from './erfolge.js';
import {splitNar} from './reihen.js';
import {rulesBody} from './anleitung.js';
export const QT = {
  plan: {t: 'Monatsplan schaffen', x: 'Alle Bücher hören, die zu Beginn für diesen Monat geplant waren'},
  hrs: {t: 'Stundenziel', x: 'So viele Stunden in diesem Monat hören', m: 1},
  days: {t: 'Hörtage', x: 'An so vielen Tagen hören', m: 1},
  ser: {t: 'Reihe weiter', x: 'Einen Folgeband einer Reihe abschließen'},
  long: {t: 'Langer Atem', x: 'An einem einzigen Tag so lange hören', m: 1},
  early: {t: 'Früh dran', x: 'Bis zum 15. einen Teil des Monatsplans hören', m: 1},
  voice: {t: 'Neue Stimme', x: 'Ein Buch mit einer Stimme abschließen, die du noch nicht gehört hast'},
  en: {t: 'Auf Englisch', x: 'Ein englisches Hörbuch abschließen'}
};
export const JXN = {b: 'Tausch-Joker', s: 'Rettungs-Joker', g: 'Serien-Joker'};
export const LVN = ['normal', 'schwer', 'extrem'];
export const JN = {b: 'Bronze', s: 'Silber', g: 'Gold'};
export const JX = {b: 'Tausch', s: 'Rettung', g: 'Serie'};
export const JCAP = {b: 3, s: 2, g: 1};
/* Regelwerte – die Anleitung (15-anleitung) liest sie für ihre Texte */
export const QC = {wahl: 7, F: [1.1, 1.25, 1.4], gar: 2, rr: 3, mid: 5, hard: 7};
export const JODDS = {
  leicht: {b: 0.7, s: 0.25, g: 0.05},
  mittel: {b: 0.45, s: 0.4, g: 0.15},
  schwer: {b: 0.2, s: 0.45, g: 0.35}
};
export const isEn = b => b.lang === 'en';
export const kStart = k => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-01`;
export const kDays = k => new Date(Math.floor(k / 12), (k % 12) + 1, 0).getDate();
export const kEnd = k =>
  `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-${String(kDays(k)).padStart(2, '0')}`;
export const dAdd = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  return dkey(new Date(y, m - 1, d + n));
};
export const dShort = s => s.split('-').reverse().slice(0, 2).join('.') + '.';
export function logRange(a, b) {
  let sum = 0,
    days = 0,
    max = 0;
  for (const k in S.log)
    if (k >= a && k <= b) {
      const v = S.log[k];
      sum += v;
      if (v > 0) days++;
      if (v > max) max = v;
    }
  return {sum, days, max};
}
export function narBefore(day) {
  const s = new Set();
  for (const b of S.books)
    if (b.status === 'done' && b.done && b.done < day) for (const n of splitNar(b.narrator)) s.add(n.toLowerCase());
  return s;
}
export function hash(a, b) {
  let x = (a * 2654435761 + b * 40503 + 12345) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 3266489917) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
export function seedShuffle(arr, seed) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(hash(seed, i) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/* Schnitt der letzten 90 Tage vor Beginn */
export function qBase(c) {
  const from = dAdd(c, -90),
    to = dAdd(c, -1),
    ks = Object.keys(S.log)
      .filter(k => k >= from && k <= to)
      .sort();
  let avg, sh;
  if (ks.length) {
    const span = dayNum(to) - dayNum(ks[0]) + 1,
      r = logRange(from, to);
    if (span >= 14) {
      avg = r.sum / span;
      sh = r.days / span;
    }
  }
  if (avg === undefined) {
    try {
      avg = computePlan().d;
    } catch (e) {
      avg = 60;
    }
    sh = 0.6;
  }
  return {avg: Math.round(avg), sh: Math.round(sh * 100) / 100};
}
/* Ziel einer Aufgabe je Stufe (Minuten bzw. Tage) */
export function qTarget(q, t, l) {
  if (!q.v) {
    if (t === 'hrs') return q.tg.hrs * 60;
    if (t === 'days') return q.tg.days;
    if (t === 'long') return 180;
    if (t === 'early') return Math.max(60, q.R / 2);
    return 1;
  }
  const F = QC.F[l - 1] || QC.F[0];
  if (t === 'hrs') return Math.max(3, Math.round((q.avg * q.per * F) / 60)) * 60;
  if (t === 'days') return Math.min(Math.floor(q.per * 0.95), Math.max(3, Math.ceil(q.sh * q.per * F)));
  if (t === 'long') return [180, 240, 300][l - 1];
  if (t === 'early') return Math.max(60, Math.round(q.R * [0.5, 0.6, 0.7][l - 1]));
  return 1;
}
export function qLab(q, x) {
  const T = qTarget(q, x.t, x.l);
  if (x.t === 'hrs') return `${T / 60} Std. hören`;
  if (x.t === 'days') return `An ${T} Tagen hören`;
  if (x.t === 'long') return `An einem Tag ${T / 60} Std. hören`;
  if (x.t === 'early') return `Bis zum 15.: ${hm(T)} Std.`;
  return QT[x.t].t;
}
export const qKey = x => x.t + ':' + x.l;
export function qCreate(k) {
  const td = today(),
    c = kStart(k) > td ? kStart(k) : td,
    per = dayNum(kEnd(k)) - dayNum(c) + 1;
  const mb = S.books.filter(b => !b.reOf && kOf(b) === k && (isOpen(b) || (b.status === 'done' && b.done >= c)));
  const open = mb.filter(isOpen),
    nb = narBefore(c),
    B = qBase(c),
    R = Math.round(sum(open, rem));
  const el = ['hrs', 'days', 'long'];
  if (+c.slice(8) <= 5 && open.length) el.push('early');
  if (open.some(b => b.series && serNum(b) > 1)) el.push('ser');
  if (open.some(b => splitNar(b.narrator).some(n => !nb.has(n.toLowerCase())))) el.push('voice');
  if (open.some(isEn)) el.push('en');
  const pl = mb.length ? (R <= B.avg * per ? 1 : R <= B.avg * per * 1.3 ? 2 : 3) : 1;
  const fixed = mb.length ? {t: 'plan', l: pl} : {t: 'hrs', l: 1};
  const pool = seedShuffle(
    el.filter(t => t !== fixed.t),
    k
  );
  const sec = pool[0],
    secL = QT[sec].m ? 1 + Math.floor(hash(k, 77) * 2) : 1;
  const rest = pool.slice(1),
    meas = rest.filter(t => QT[t].m),
    off = [];
  for (const l of [3, 2]) {
    const t = meas.find(t => !off.some(o => o.t === t));
    if (t) off.push({t, l});
  }
  const t1 = rest.find(t => !off.some(o => o.t === t));
  if (t1) off.push({t: t1, l: 1});
  off.sort((a, b) => a.l - b.l);
  return {
    v: 2,
    c,
    per,
    R,
    avg: B.avg,
    sh: B.sh,
    ids: mb.map(b => b.id),
    a: [fixed, {t: sec, l: secL}],
    off,
    ch: null,
    sw: [],
    rr: 0,
    dz: false,
    dr: false,
    res: null,
    pop: false,
    st: {}
  };
}
export const qDeadline = q => dAdd(q.c, QC.wahl);
/* Aufgabenliste eines Monats (nach Wahl und Tausch) */
export function qTasks(q) {
  if (!q.v) {
    const t = q.a.slice();
    const ch = q.ch || (today() > qDeadline(q) || !q.off.length ? q.off[0] : null);
    if (ch) t.push(ch);
    return t.map(t => ({t, l: 1}));
  }
  const T = q.a.map(x => ({...x}));
  let ch = q.ch != null ? q.off[q.ch] : null;
  if (!ch && today() > qDeadline(q)) ch = q.off[0];
  if (ch) T.push({...ch});
  for (const s of q.sw || []) if (T[s.p]) T[s.p] = {t: s.t, l: s.l};
  return T;
}
export function qEval(q, k, x) {
  const a = q.c,
    b = kEnd(k),
    r = () => logRange(a, b),
    T = qTarget(q, x.t, x.l);
  let v = 0,
    txt = '',
    ok = false;
  const doneIn = b2 => b2.status === 'done' && b2.done && b2.done >= a && b2.done <= b && !b2.reOf;
  if (x.t === 'plan') {
    const bs = qPlanBooks(q, k)
        .filter(y => y.b)
        .map(y => y.b),
      n = bs.length,
      d = bs.filter(y => y.status === 'done' || y.status === 'dnf').length;
    ok = n > 0 && d === n;
    v = n ? d / n : 0;
    txt = `${d} / ${n} Bücher`;
  } else if (x.t === 'hrs') {
    const m = r().sum;
    ok = m >= T;
    v = m / T;
    txt = `${hm(m)} / ${T / 60} Std.`;
  } else if (x.t === 'days') {
    const d = r().days;
    ok = d >= T;
    v = d / T;
    txt = `${d} / ${T} Tage`;
  } else if (x.t === 'long') {
    const m = r().max;
    ok = m >= T;
    v = m / T;
    txt = `bester Tag ${hm(m)} Std.`;
  } else if (x.t === 'early') {
    const m = logRange(a, dAdd(kStart(k), 14)).sum;
    ok = m >= T;
    v = m / T;
    txt = `${hm(m)} / ${hm(T)} Std.`;
  } else if (x.t === 'ser') {
    ok = S.books.some(y => doneIn(y) && y.series && serNum(y) > 1);
    v = ok ? 1 : 0;
    txt = ok ? 'geschafft' : 'noch kein Folgeband';
  } else if (x.t === 'voice') {
    const nb = narBefore(a);
    ok = S.books.some(y => doneIn(y) && splitNar(y.narrator).some(n => !nb.has(n.toLowerCase())));
    v = ok ? 1 : 0;
    txt = ok ? 'geschafft' : 'noch keine neue Stimme';
  } else if (x.t === 'en') {
    ok = S.books.some(y => doneIn(y) && isEn(y));
    v = ok ? 1 : 0;
    txt = ok ? 'geschafft' : 'noch kein englisches Buch';
  }
  if (qLatch(q, x)) {
    ok = true;
    v = 1;
  }
  return {ok, v: Math.max(0, Math.min(1, v)), txt};
}
export const qPts = T => T.reduce((s, x) => s + x.l, 0);
export const qVal = p => (p >= QC.hard ? 'schwer' : p >= QC.mid ? 'mittel' : 'leicht');
export function qDraw(k, i, val, force) {
  if (force) return 'g';
  const o = JODDS[val],
    u = hash(k * 7 + 3, i + 1);
  return u < o.g ? 'g' : u < o.g + o.s ? 's' : 'b';
}
/* Alles nachrechnen: Joker-Lager, Serie, Monatsstatus */
export function qState() {
  const cur = curK(),
    ks = Object.keys(S.qst || {})
      .map(Number)
      .filter(k => k <= cur)
      .sort((a, b) => a - b);
  const inv = {b: 0, s: 1, g: 0},
    L = [];
  let run = 0,
    best = 0,
    gem = 0,
    G = 0;
  const add = x => {
    const o = ['b', 's', 'g'];
    let i = o.indexOf(x);
    while (i < 3 && inv[o[i]] >= JCAP[o[i]]) i++;
    if (i < 3) {
      inv[o[i]]++;
      return o[i];
    }
    return null;
  };
  for (const k of ks) {
    const q = S.qst[k],
      T = qTasks(q),
      done = k < cur && q.fz ? q.fz.n : T.filter(x => qEval(q, k, x).ok).length,
      N = Math.max(3, T.length);
    for (const s of q.sw || []) inv.b = Math.max(0, inv.b - 1);
    const pts = qPts(T) + (N - T.length),
      val = qVal(pts),
      m = {k, n: done, N, pts, val, q};
    if (q.pz) {
      m.st = 'paused';
      L.push(m);
      continue;
    }
    if (done === N) {
      m.st = 'gem';
      const sch = val === 'schwer',
        force = sch && G >= QC.gar,
        seq = [qDraw(k, 0, val, force)];
      for (let i = 1; i <= (q.rr || 0); i++) {
        if (inv.b < 1) break;
        inv.b--;
        seq.push(qDraw(k, i, val, false));
      }
      if (seq.includes('g')) G = 0;
      else if (sch) G++;
      m.seq = seq;
      m.force = force;
      m.fin = seq[seq.length - 1];
      m.got = add(m.fin);
      run++;
      gem++;
    } else if (k === cur) m.st = 'cur';
    else if (q.res === 's' && done === N - 1 && inv.s > 0) {
      inv.s--;
      m.st = 'rescued';
      m.by = 's';
      run++;
      gem++;
    } else if (q.res === 'g' && inv.g > 0) {
      inv.g--;
      m.st = 'rescued';
      m.by = 'g';
      run++;
      gem++;
    } else if (q.res === 'x' || k < cur - 1) {
      m.st = 'fail';
      run = 0;
    } else m.st = 'pending';
    best = Math.max(best, run);
    L.push(m);
  }
  return {inv, L, run, best, gem, G};
}
export function qHist() {
  return qState();
}
/* Monat anlegen */
export function questEnsure() {
  if (store.mode === 'loading' || !S.books.length) return null;
  if (!S.qst || typeof S.qst !== 'object') S.qst = {};
  const k = curK();
  let ch = false;
  if (!S.qst[k]) {
    S.qst[k] = qCreate(k);
    if (pausedAt(k)) S.qst[k].pz = true;
    ch = true;
  }
  if (S.qst[k] && qNames(S.qst[k])) ch = true;
  {
    const q = S.qst[k];
    if (q && q.rp && Object.keys(q.rp).length && !q.rpd) {
      q.rpd = today();
      ch = true;
    }
  }
  /* Vergangene Monate einfrieren: Ergebnis wird gespeichert und nicht mehr neu berechnet */
  for (const kk in S.qst) {
    const q = S.qst[kk];
    if (+kk >= k || q.fz) continue;
    const T = qTasks(q);
    q.fz = {n: T.filter(x => qEval(q, +kk, x).ok).length, d: today()};
    ch = true;
  }
  if (ch) qSave();
  return S.qst[k];
}
export function qSave() {
  V.setDirty = true;
  saveLocal();
  schedule();
}
/* Neu erledigte Aufgaben und Ziehung */
export let drawOpen = null;
/* Erledigt bleibt erledigt – außer beim Monatsplan, wenn danach gelöschte Bücher ersetzt wurden (q.rpd) */
export function qLatch(q, x) {
  const v = q.st && q.st[q.v ? qKey(x) : x.t];
  if (!v) return false;
  if (x.t === 'plan' && q.rpd && String(v) <= q.rpd) return false;
  return true;
}
export function questEvents() {
  const q = questEnsure();
  if (!q || q.pz) return [];
  const k = curK(),
    td = today(),
    ev = [],
    T = qTasks(q),
    nt = [];
  for (const x of T) {
    const key = q.v ? qKey(x) : x.t;
    if (qLatch(q, x)) continue;
    if (qEval(q, k, x).ok) {
      q.st[key] = td;
      nt.push(qLab(q, x));
    }
  }
  if (nt.length) {
    ev.push({
      t: nt.length === 1 ? 'Monats-Aufgabe geschafft' : `${nt.length} Monats-Aufgaben geschafft`,
      x: nt.join(' · '),
      q: 1
    });
    qSave();
  }
  if (T.length === 3 && T.every(x => qEval(q, k, x).ok) && !q.dr) {
    q.dr = true;
    qSave();
    drawOpen = k;
    ev.push({
      t: `${MN[k % 12]} gemeistert`,
      x: 'Alle drei Monats-Aufgaben geschafft – deine Joker-Ziehung:',
      h: `<div class="qdraw" data-k="${k}">${drawInner(k)}</div>${rulesFold()}`,
      draw: k
    });
  }
  return S.gam && !simple() ? ev : [];
}
export function drawInner(k) {
  const st = qState(),
    m = st.L.find(x => x.k === k);
  if (!m || !m.seq) return '';
  const q = S.qst[k];
  const f = m.fin,
    rest = m.got ? '' : ' – Lager voll, verfällt';
  const up = m.got && m.got !== f ? ` – Lager voll, wird zu ${JN[m.got]}` : '';
  const can = !q.dz && st.inv.b > 0 && (q.rr || 0) < QC.rr && k === curK();
  return `<div class="jk jk-${f}"><b>${JN[f]}</b><span>${JXN[f]}${m.force && m.seq.length === 1 ? ' (Garantie)' : ''}${up}${rest}</span></div>
  ${m.seq.length > 1 ? `<p class="meta">Ziehungen: ${m.seq.map(x => JN[x]).join(' → ')}</p>` : ''}
  ${can ? `<button class="btn" data-qrr="${k}">Mit Bronze neu ziehen (noch ${st.inv.b})</button><p class="meta">Das neue Ergebnis gilt – auch wenn es schlechter ist.</p>` : ''}`;
}
export function drawSheet(k) {
  drawOpen = k;
  openSheet2(
    `<div class="cel"><div class="celx" aria-hidden="true">★</div><h3>Joker-Ziehung ${MN[k % 12]}</h3><div class="qdraw" data-k="${k}">${drawInner(k)}</div>${rulesFold()}<div class="acts"><button class="btn pri" data-close>Weiter</button></div></div>`
  );
}
/* Ziehung schließen = Ergebnis gilt */
export let drawSeen = false;

/* Lokalen Stand nachladen (02 liest den Speicher, bevor dieses Modul geladen ist) */
export function qMerge(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return;
  const L = S.qst && typeof S.qst === 'object' ? S.qst : {};
  const R = {};
  const okT = x => x && typeof x === 'object' && QT[x.t] && [1, 2, 3].includes(x.l);
  for (const k in o) {
    const q = o[k];
    if (!/^\d+$/.test(k) || !q || typeof q !== 'object' || !Array.isArray(q.a) || typeof q.c !== 'string') continue;
    const st = q.st && typeof q.st === 'object' ? q.st : {},
      ids = Array.isArray(q.ids) ? q.ids.filter(x => typeof x === 'string') : [];
    if (q.v === 2) {
      if (!q.a.every(okT)) continue;
      const off = Array.isArray(q.off) ? q.off.filter(okT) : [];
      R[k] = {
        v: 2,
        c: q.c,
        per: +q.per || 30,
        R: +q.R || 0,
        avg: +q.avg || 60,
        sh: +q.sh || 0.6,
        ids,
        a: q.a,
        off,
        ch: Number.isInteger(q.ch) && q.ch >= 0 && q.ch < off.length ? q.ch : null,
        sw: Array.isArray(q.sw) ? q.sw.filter(s => s && Number.isInteger(s.p) && okT(s)) : [],
        rr: Math.max(0, Math.min(QC.rr, +q.rr || 0)),
        dz: !!q.dz,
        dr: !!q.dr,
        res: ['s', 'g', 'x'].includes(q.res) ? q.res : null,
        pop: !!q.pop,
        pz: !!q.pz,
        st,
        ...(q.nm && typeof q.nm === 'object'
          ? {
              nm: Object.fromEntries(
                Object.entries(q.nm)
                  .filter(([a, b]) => typeof b === 'string')
                  .slice(0, 80)
              )
            }
          : {}),
        ...(/^\d{4}-\d\d-\d\d$/.test(q.rpd || '') ? {rpd: q.rpd} : {}),
        ...(q.rp && typeof q.rp === 'object'
          ? {
              rp: Object.fromEntries(
                Object.entries(q.rp)
                  .filter(([a, b]) => typeof b === 'string')
                  .slice(0, 80)
              )
            }
          : {}),
        ...(q.fz && Number.isInteger(q.fz.n) ? {fz: {n: q.fz.n, d: String(q.fz.d || '')}} : {})
      };
    } else {
      const ok = t => typeof t === 'string' && QT[t];
      if (!q.a.every(ok)) continue;
      R[k] = {
        pz: !!q.pz,
        c: q.c,
        ids,
        R: +q.R || 0,
        tg: {hrs: +(q.tg && q.tg.hrs) || 10, days: +(q.tg && q.tg.days) || 10},
        a: q.a,
        off: Array.isArray(q.off) ? q.off.filter(ok) : [],
        ch: ok(q.ch) ? q.ch : null,
        st,
        ...(q.fz && Number.isInteger(q.fz.n) ? {fz: {n: q.fz.n, d: String(q.fz.d || '')}} : {})
      };
    }
  }
  for (const k in L) {
    if (!R[k]) {
      R[k] = L[k];
      continue;
    }
    const l = L[k],
      r = R[k];
    if (!!l.v !== !!r.v) {
      R[k] = l;
      continue;
    }
    R[k] = {
      ...l,
      ch: l.ch != null ? l.ch : r.ch,
      st: {...r.st, ...l.st},
      fz: l.fz || r.fz,
      nm: {...(r.nm || {}), ...(l.nm || {})},
      rp: {...(r.rp || {}), ...(l.rp || {})},
      ...(l.rpd || r.rpd ? {rpd: [l.rpd || '', r.rpd || ''].sort().pop()} : {})
    };
    if (!R[k].fz) delete R[k].fz;
    if (l.v) {
      Object.assign(R[k], {
        sw: (l.sw || []).length >= (r.sw || []).length ? l.sw : r.sw,
        rr: Math.max(l.rr || 0, r.rr || 0),
        dz: l.dz || r.dz,
        dr: l.dr || r.dr,
        res: l.res || r.res,
        pop: l.pop || r.pop
      });
    }
  }
  S.qst = R;
}

/* Wahl der dritten Aufgabe */
export function chooseHTML(k) {
  const q = S.qst[k];
  const st = qState(),
    base = qPts(q.a);
  return `<div class="qchs"><h3>Deine dritte Aufgabe für ${MN[k % 12]}</h3><p class="meta">Zwei Aufgaben stehen fest: ${q.a.map(x => `${esc(qLab(q, x))} (${LVN[x.l - 1]})`).join(' · ')}. Je schwerer deine Wahl, desto besser die Joker-Chancen. Wählbar bis ${dShort(qDeadline(q))}</p>${rulesFold()}
  ${q.off
    .map((x, i) => {
      const v = qVal(base + x.l),
        o = JODDS[v];
      return `<button class="qopt l${x.l}" data-qch="${i}"><span class="qlv">${LVN[x.l - 1]}</span><b>${esc(qLab(q, x))}</b><span class="meta">${esc(QT[x.t].x)}</span><span class="qodd">Monat ${v} · Gold ${Math.round(o.g * 100)} % · Silber ${Math.round(o.s * 100)} % · Bronze ${Math.round(o.b * 100)} %</span></button>`;
    })
    .join('')}</div>`;
}
/* Tausch mit Bronze */
export function swapOpts(q, k, p) {
  const T = qTasks(q),
    cur = T[p],
    used = new Set(T.map(x => x.t)),
    c = [];
  const el = ['hrs', 'days', 'long'];
  if (q.v && +q.c.slice(8) <= 5 && q.R) el.push('early');
  for (const t of el) if (!used.has(t)) for (let l = Math.max(1, cur.l); l <= 3; l++) c.push({t, l});
  for (const t of ['ser', 'voice', 'en'])
    if (!used.has(t) && cur.l <= 1 && q.off.concat(q.a).some(x => x.t === t)) c.push({t, l: 1});
  const by = {};
  for (const x of seedShuffle(c, k * 31 + p * 7 + (q.sw || []).length)) if (!by[x.t]) by[x.t] = x;
  return Object.values(by)
    .slice(0, 3)
    .sort((a, b) => a.l - b.l);
}
export function swapHTML(k, p) {
  const q = S.qst[k],
    T = qTasks(q),
    O = swapOpts(q, k, p);
  return `<div class="qchs"><h3>Aufgabe tauschen</h3><p class="meta">Statt „${esc(qLab(q, T[p]))}“ (${LVN[T[p].l - 1]}). Kostet einen Bronze-Joker. Nur gleiche oder höhere Stufe.</p>
  ${O.length ? O.map(x => `<button class="qopt l${x.l}" data-qsw="${p}:${x.t}:${x.l}"><span class="qlv">${LVN[x.l - 1]}</span><b>${esc(qLab(q, x))}</b><span class="meta">${esc(QT[x.t].x)}</span></button>`).join('') : '<p class="meta">Keine passende Aufgabe zum Tauschen.</p>'}</div>`;
}
/* Karte im Erfolge-Tab */
export function jokerHTML(inv) {
  return `<div class="jks">${['b', 's', 'g'].map(j => `<div class="jk jk-${j}${inv[j] ? '' : ' off'}"><b>${JN[j]} ${inv[j]} / ${JCAP[j]}</b><span>${JX[j]}</span></div>`).join('')}</div>`;
}
/* Bücher der Aufgabe „Monatsplan schaffen“: Stand zu Monatsbeginn.
   Aufgeteilte Sammelbände → ihre Bücher in diesem Monat; gelöschte bleiben mit Titel sichtbar, zählen aber nicht. */
export function qPlanBooks(q, k) {
  const out = [],
    seen = new Set(),
    add = b => {
      if (!seen.has(b.id)) {
        seen.add(b.id);
        out.push({id: b.id, b});
      }
    };
  const res = (id, d) => {
    const b = find(id);
    if (b && !isWish(b)) return [b];
    const rp = S.books.find(x => x.rpl === id);
    if (rp) return [rp];
    const kids = S.books.filter(x => x.cof === id).sort((a, c) => a.ci - c.ci);
    if (kids.length) {
      const inK = kids.filter(x => kOf(x) === k);
      return inK.length ? inK : [kids.find(isOpen) || kids[0]];
    }
    if (d < 3 && q.rp && q.rp[id]) {
      const to = q.rp[id];
      /* ersetzt durch einen inzwischen aufgeteilten Sammelband: i-tes gelöschtes Buch → i-tes Buch des Bands */
      if (!find(to)) {
        const kd = S.books.filter(x => x.cof === to).sort((a, c) => a.ci - c.ci);
        if (kd.length) {
          const same = (q.ids || []).filter(x => q.rp[x] === to && !find(x)),
            i = same.indexOf(id);
          if (i >= 0 && kd[i]) return [kd[i]];
        }
      }
      return res(to, d + 1);
    }
    return null;
  };
  for (const id of q.ids || []) {
    const r = res(id, 0);
    if (r) {
      r.forEach(add);
      continue;
    }
    /* gelöscht oder auf die Merkliste geschoben: zählt nicht mehr für die Aufgabe */
    const w = find(id);
    out.push({id, b: null, t: (w && w.title) || (q.nm && q.nm[id]) || '', wish: !!w});
  }
  return out;
}
export function qNames(q) {
  let ch = false;
  q.nm = q.nm && typeof q.nm === 'object' ? q.nm : {};
  for (const id of q.ids || []) {
    const b = find(id);
    if (b && q.nm[id] !== b.title) {
      q.nm[id] = b.title;
      ch = true;
    }
  }
  return ch;
}
export const qPlanSet = () => {
  try {
    const k = curK(),
      q = S.qst && S.qst[k];
    if (!q || q.pz || !(qTasks(q) || []).some(x => x.t === 'plan')) return new Set();
    return new Set(
      qPlanBooks(q, k)
        .filter(y => y.b && isOpen(y.b))
        .map(y => y.b.id)
    );
  } catch (e) {
    return new Set();
  }
};
export function qPlanList(q, k) {
  const L = qPlanBooks(q, k);
  if (!L.length) return '';
  return `<details class="qpl"><summary>Welche Bücher? (${L.length})</summary><ul>${L.map(({id, b, t, wish}) => {
    if (!b)
      return `<li class="gone"><span aria-hidden="true">–</span> ${esc(t || 'Ein Buch')} <span class="meta">${wish ? 'auf der Merkliste' : 'gelöscht'} – zählt nicht mehr</span>${k === curK() && !q.fz ? ` <button type="button" class="lnk" data-qrep="${esc(id)}">Ersetzen</button>` : ''}</li>`;
    const ok = b.status === 'done' || b.status === 'dnf',
      mv = kOf(b) !== k;
    return `<li${ok ? ' class="ok"' : ''}><span aria-hidden="true">${ok ? '✓' : '○'}</span> <button type="button" class="lnk" data-qbook="${b.id}">${esc(b.title)}</button>${ok ? '' : mv ? ` <span class="meta">inzwischen ${MS[kOf(b) % 12]} ${Math.floor(kOf(b) / 12) !== Math.floor(k / 12) ? Math.floor(kOf(b) / 12) : ''} geplant – zählt weiter</span>` : b.status === 'run' ? ` <span class="meta">${b.min ? Math.round((b.heard / b.min) * 100) : 0} % gehört</span>` : ''}</li>`;
  }).join(
    ''
  )}</ul><p class="meta">Zählt, was zu Monatsbeginn für ${MN[k % 12]} geplant war. Verschieben macht die Aufgabe nicht leichter; neu hinzugefügte Bücher zählen hier nicht.</p></details>`;
}
export function questHTML() {
  const q = questEnsure();
  if (!q) return '';
  const k = curK(),
    T = qTasks(q),
    st = qState(),
    m = st.L.find(x => x.k === k) || {};
  if (q.pz)
    return `<div class="qcard"><div class="lvlh"><span class="lvln">${MN[k % 12]}</span><b>Erfolge pausiert</b></div><p class="meta">Dieser Monat zählt nicht: keine Aufgaben, keine Ziehung. Serie (${st.run} ${st.run === 1 ? 'Monat' : 'Monate'}), Gold-Garantie und Joker bleiben erhalten.</p><p class="meta">${esc(pauseText())}</p>${jokerHTML(st.inv)}<button class="btn" data-qresume>Erfolge fortsetzen</button></div>`;
  const rows = T.map((x, p) => {
    const e = qEval(q, k, x);
    const sw = q.v && q.ch != null && !e.ok && x.t !== 'plan' && st.inv.b > 0 && m.st !== 'gem';
    return `<div class="qrow${e.ok ? ' ok' : ''}"><b aria-hidden="true">${e.ok ? '✓' : '○'}</b><div><div class="qt">${esc(qLab(q, x))}${q.v ? ` <span class="qlv l${x.l}">${LVN[x.l - 1]}</span>` : ''}</div><div class="meta">${x.t === 'hrs' || x.t === 'days' ? '' : esc(QT[x.t].x) + ' · '}${esc(e.txt)}</div><i class="bp"><i style="width:${Math.round(e.v * 100)}%"></i></i>${x.t === 'plan' ? qPlanList(q, k) : ''}${sw ? `<button class="lnk" data-qswo="${p}">Mit Bronze tauschen</button>` : ''}</div></div>`;
  }).join('');
  const choose =
    q.v && q.ch == null && T.length < 3
      ? `<div class="qch"><p class="qt">Deine dritte Aufgabe – wähle bis ${dShort(qDeadline(q))}</p><button class="btn" data-qcho="1">Aufgabe wählen</button></div>`
      : !q.v && !q.ch && T.length < 3 && q.off.length
        ? `<div class="qch"><p class="qt">Deine dritte Aufgabe – wähle bis ${dShort(qDeadline(q))}:</p>${q.off.map(t => `<button class="chip" data-qch1="${t}">${esc(qLab(q, {t, l: 1}))}</button>`).join('')}</div>`
        : '';
  const done = T.filter(x => qEval(q, k, x).ok).length,
    val = q.v && T.length === 3 ? ` · Monat ${qVal(qPts(T))}` : '';
  const drawBtn =
    m.seq && !S.qst[k].dz
      ? `<button class="btn" data-qdraw="${k}">Joker-Ziehung ansehen</button>`
      : m.seq
        ? `<p class="meta">Ziehung: ${m.seq.map(x => JN[x]).join(' → ')}</p>`
        : '';
  /* Abschluss des Vormonats */
  const pend = st.L.filter(x => x.st === 'pending')
    .map(x => {
      const miss = x.N - x.n;
      return `<div class="qres"><p class="qt">${MN[x.k % 12]} abschließen: ${x.n} / ${x.N} geschafft</p><p class="meta">Bis ${dShort(kEnd(x.k + 1))} entscheiden, sonst gilt der Monat als verpasst. Ein geretteter Monat hält die Serie, bringt aber keine Ziehung.</p>
    ${miss === 1 && st.inv.s > 0 ? `<button class="btn" data-qres="${x.k}:s">Silber einsetzen</button>` : ''}${st.inv.g > 0 ? `<button class="btn" data-qres="${x.k}:g">Gold einsetzen</button>` : ''}<button class="btn" data-qres="${x.k}:x">Verfallen lassen</button></div>`;
    })
    .join('');
  const past = st.L.filter(x => x.k < k)
    .slice(-6)
    .reverse()
    .map(
      x =>
        `<span class="${x.st === 'gem' || x.st === 'rescued' ? 'ok' : ''}">${MS[x.k % 12]}: ${x.st === 'paused' ? 'Pause' : `${x.n}/${x.N}${x.st === 'rescued' ? ` (${JN[x.by]})` : x.st === 'gem' ? ' ★' : x.st === 'pending' ? ' (offen)' : ''}`}</span>`
    )
    .join('');
  return `${pend}<div class="qcard"><div class="lvlh"><span class="lvln">${MN[k % 12]}</span><b>Monats-Aufgaben ${done} / 3</b><button class="qinfo" data-qrules aria-label="Spielregeln anzeigen">ⓘ</button></div><p class="meta">${val ? val.slice(3) : ''}</p>${rows}${choose}${drawBtn}
  <h3 class="bcat">Joker <small class="meta">Serie: ${st.run} ${st.run === 1 ? 'Monat' : 'Monate'}</small></h3>${jokerHTML(st.inv)}
  <p class="meta qft">Bronze tauscht eine offene Aufgabe oder wiederholt eine Ziehung · Silber rettet eine verpasste Aufgabe · Gold rettet einen ganzen Monat</p>
  ${past ? `<p class="meta qpast">${past}</p>` : ''}</div>`;
}
export function questTeaser() {
  try {
    const q = questEnsure();
    if (!q) return '';
    if (q.pz) return ' · Erfolge pausiert';
    const k = curK(),
      T = qTasks(q);
    return ` · Aufgaben ${T.filter(x => qEval(q, k, x).ok).length}/3`;
  } catch (e) {
    return '';
  }
}
/* Wahl erscheint zu Monatsbeginn einmal von selbst */
let popWait = false;
export function questPopup() {
  try {
    const q = questEnsure();
    if (!q || q.pz || !q.v || q.ch != null || q.pop || !S.gam || simple() || today() > qDeadline(q)) return;
    /* Ist gerade ein anderes Fenster offen (z. B. der Monatsrückblick), warten, bis es geschlossen ist */
    const tryOpen = n => {
      if (!S.qst || S.qst[curK()] !== q || q.pop || q.ch != null) return;
      if (['#ov', '#ov2', '#cf'].some(x => !$(x).classList.contains('hide'))) {
        if (n < 120) setTimeout(() => tryOpen(n + 1), 1000);
        return;
      }
      q.pop = true;
      qSave();
      openSheet2(chooseHTML(curK()));
    };
    if (!popWait) {
      popWait = true;
      setTimeout(() => {
        popWait = false;
        tryOpen(0);
      }, 900);
    }
  } catch (e) {}
}
export function afterQ() {
  try {
    const ev = questEvents();
    const d = ev.find(e => e.draw != null);
    if (d && $('#ov2').classList.contains('hide')) drawSheet(d.draw);
  } catch (e) {}
  render();
}

/* Spielregeln */
export const pc = x => Math.round(x * 100) + ' %';
export function rulesPersonal() {
  try {
    const q = questEnsure();
    if (!q) return '';
    const k = curK(),
      T = qTasks(q),
      st = qState(),
      m = st.L.find(x => x.k === k) || {};
    const L = [];
    if (q.v && T.length < 3 && q.off.length) {
      const b = qPts(q.a),
        vs = q.off.map(x => qVal(b + x.l)),
        gs = vs.map(v => JODDS[v].g);
      L.push(
        `<b>${MN[k % 12]}:</b> je nach Wahl Monat ${vs[0] === vs[vs.length - 1] ? vs[0] : vs[0] + ' bis ' + vs[vs.length - 1]} · Gold ${Math.min(...gs) !== Math.max(...gs) ? Math.round(Math.min(...gs) * 100) + '–' + pc(Math.max(...gs)) : pc(gs[0])}`
      );
    } else {
      const v = m.val || qVal(qPts(T)),
        o = JODDS[v];
      L.push(
        `<b>${MN[k % 12]}:</b> Monat ${v} · Bronze ${pc(o.b)} · Silber ${pc(o.s)} · Gold ${pc(o.g)}${m.seq ? ' · Ziehung schon erfolgt' : ''}`
      );
    }
    L.push(
      `<b>Gold-Garantie:</b> ${st.G >= QC.gar ? 'bereit – dein nächster schwerer Monat, den du ohne Joker schaffst, bringt sicher Gold' : `${st.G} von ${QC.gar} schweren Monaten ohne Gold`}`
    );
    L.push(`<b>Lager:</b> Bronze ${st.inv.b}/${JCAP.b} · Silber ${st.inv.s}/${JCAP.s} · Gold ${st.inv.g}/${JCAP.g}`);
    if (st.inv.b >= JCAP.b)
      L.push(
        st.inv.s >= JCAP.s
          ? st.inv.g >= JCAP.g
            ? 'Bronze, Silber und Gold voll: ein Gewinn verfällt.'
            : 'Bronze und Silber voll: ein Bronze- oder Silber-Gewinn wird zu Gold.'
          : 'Bronze voll: ein Bronze-Gewinn wird zu Silber.'
      );
    else if (st.inv.s >= JCAP.s)
      L.push(
        st.inv.g >= JCAP.g
          ? 'Silber und Gold voll: ein Silber- oder Gold-Gewinn verfällt.'
          : 'Silber voll: ein Silber-Gewinn wird zu Gold.'
      );
    else if (st.inv.g >= JCAP.g) L.push('Gold voll: ein Gold-Gewinn verfällt.');
    return `<div class="qrp">${L.map(x => `<p>${x}</p>`).join('')}</div>`;
  } catch (e) {
    return '';
  }
}
/* rulesBody() steht in 15-anleitung, zusammen mit allen anderen Erklärtexten */
export const rulesFold = () =>
  `<details class="qrules"><summary>Spielregeln</summary>${rulesPersonal()}${rulesBody()}</details>`;
export function rulesSheet() {
  openSheet2(
    `<div class="qrw"><h3>Spielregeln</h3>${rulesPersonal()}${rulesBody()}<div class="acts"><button class="btn pri" data-close>Schließen</button></div></div>`
  );
}

/* Pause */
export function pausedAt(k) {
  const P = S.gpz || {on: false, at: 0};
  return k >= P.at ? !!P.on : !P.on;
}
export function setPause(on) {
  const k = curK(),
    q = questEnsure();
  const inWin = q && today() <= qDeadline(q) && !q.dr;
  S.gam = !on;
  S.gpz = {on, at: inWin ? k : k + 1, t: Date.now()};
  if (q && inWin) {
    if (on) q.pz = true;
    else delete q.pz;
  }
  qSave();
}
export function pauseText() {
  const k = curK(),
    q = S.qst && S.qst[k],
    cur = q ? !!q.pz : pausedAt(k),
    nxt = pausedAt(k + 1);
  if (cur && nxt) return 'Erfolge sind pausiert.';
  if (cur && !nxt) return `Pausiert – geht ab ${mLabel(k + 1)} weiter.`;
  if (!cur && nxt) return `${MN[k % 12]} zählt noch normal, die Pause beginnt ab ${mLabel(k + 1)}.`;
  return 'Erfolge sind aktiv.';
}

/* Gelöschtes Buch der Monatsplan-Aufgabe durch ein anderes ersetzen (z. B. zurückgegebene Ausgabe → neue) */
export let qRepId = null;
export function qRepSheet(id) {
  const k = curK(),
    q = S.qst[k];
  if (!q) return;
  qRepId = id;
  const L = qPlanBooks(q, k),
    gone = L.filter(y => !y.b),
    inL = new Set(L.filter(y => y.b).map(y => y.b.id));
  const cand = S.books
    .filter(b => isOpen(b) && !inL.has(b.id))
    .sort((a, b) => Math.abs(kOf(a) - k) - Math.abs(kOf(b) - k) || kOf(a) - kOf(b));
  if (!cand.length) {
    toast('Kein offenes Buch zum Ersetzen im Plan');
    return;
  }
  const nm = (q.nm && q.nm[id]) || 'das gelöschte Buch';
  openSheet2(`<h3>„${esc(nm)}“ ersetzen</h3><p class="meta">Das gewählte Buch zählt für die Aufgabe „Monatsplan schaffen“ im ${MN[k % 12]} anstelle des gelöschten.</p>
    <label class="f" for="qrepsel">Ersetzen durch</label><select id="qrepsel" class="sel">${cand.map(b => `<option value="${b.id}">${esc(b.title)} · ${MS[b.month - 1]} ${b.year}</option>`).join('')}</select>
    ${gone.length > 1 ? `<label class="chk"><input type="checkbox" id="qrepall" checked> Gilt für alle ${gone.length} gelöschten Bücher – das neue Buch ersetzt sie gemeinsam</label>` : ''}
    <div class="acts"><button class="btn pri" id="qrepok">Ersetzen</button><button class="btn" data-close>Abbrechen</button></div>`);
}

export function init() {
  new MutationObserver(() => {
    if (drawOpen == null) {
      drawSeen = false;
      return;
    }
    const hidden = $('#ov2').classList.contains('hide'),
      has = !!document.querySelector('#sh2 .qdraw');
    if (!hidden && has) {
      drawSeen = true;
      return;
    }
    if (drawSeen && (hidden || !has)) {
      drawSeen = false;
      const q = S.qst && S.qst[drawOpen];
      drawOpen = null;
      if (q && !q.dz) {
        q.dz = true;
        qSave();
        try {
          render();
        } catch (e) {}
      }
    }
  }).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class']});
  try {
    const d = JSON.parse(localStorage.getItem(LS) || 'null');
    if (d && d.qst) qMerge(d.qst);
  } catch (e) {}
  document.addEventListener('click', e => {
    const t = e.target.closest(
      '[data-qch],[data-qch1],[data-qcho],[data-qswo],[data-qsw],[data-qrr],[data-qdraw],[data-qres]'
    );
    if (!t) return;
    const k = curK(),
      q = S.qst && S.qst[k];
    const d = t.dataset;
    if (d.qcho != null && q) {
      openSheet2(chooseHTML(k));
      return;
    }
    if (d.qch != null && q && q.v && q.ch == null) {
      q.ch = +d.qch;
      q.pop = true;
      qSave();
      closeSheet2();
      afterQ();
      return;
    }
    if (d.qch1 != null && q && !q.v && !q.ch) {
      q.ch = d.qch1;
      qSave();
      afterQ();
      return;
    }
    if (d.qswo != null && q) {
      openSheet2(swapHTML(k, +d.qswo));
      return;
    }
    if (d.qsw != null && q) {
      const [p, tt, l] = d.qsw.split(':');
      if (qState().inv.b < 1) return;
      q.sw = (q.sw || []).concat([{p: +p, t: tt, l: +l}]);
      qSave();
      closeSheet2();
      afterQ();
      toast(`Aufgabe getauscht (Bronze eingesetzt)`);
      return;
    }
    if (d.qrr != null) {
      const kk = +d.qrr,
        qq = S.qst[kk];
      if (!qq || qq.dz || qState().inv.b < 1 || (qq.rr || 0) >= QC.rr) return;
      qq.rr = (qq.rr || 0) + 1;
      qSave();
      const box = document.querySelector(`#sh2 .qdraw[data-k="${kk}"]`);
      if (box) box.innerHTML = drawInner(kk);
      const rp = document.querySelector('#sh2 .qrp');
      if (rp) rp.outerHTML = rulesPersonal();
      return;
    }
    if (d.qdraw != null) {
      drawSheet(+d.qdraw);
      return;
    }
    if (d.qres != null) {
      const [kk, r] = d.qres.split(':');
      const qq = S.qst[kk];
      if (!qq || qq.res) return;
      qq.res = r;
      qSave();
      render();
      toast(r === 'x' ? `${MN[kk % 12]} verfallen lassen` : `${MN[kk % 12]} mit ${JN[r]} gerettet`);
    }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-qrules]')) rulesSheet();
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-qresume]')) return;
    setPause(false);
    persist();
    render();
    toast(pauseText());
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-qbook]');
    if (t) {
      e.preventDefault();
      openSheet(t.dataset.qbook);
    }
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-qrep]');
    if (t) {
      e.preventDefault();
      qRepSheet(t.dataset.qrep);
      return;
    }
    if (e.target.id === 'qrepok' && qRepId) {
      const k = curK(),
        q = S.qst[k],
        to = $('#qrepsel').value;
      if (!q || !find(to)) return;
      q.rp = q.rp && typeof q.rp === 'object' ? q.rp : {};
      q.rpd = today();
      const all = $('#qrepall') && $('#qrepall').checked;
      const ids = all
        ? qPlanBooks(q, k)
            .filter(y => !y.b)
            .map(y => y.id)
        : [qRepId];
      for (const id of ids) q.rp[id] = to;
      qRepId = null;
      closeSheet2();
      qSave();
      render();
      toast(`„${find(to).title}“ zählt jetzt für den Monatsplan`, true);
    }
  });
}

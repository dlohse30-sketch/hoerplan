/* Hörplan – erfolge */
import {isWish, simple} from './grundlagen.js';
import {V} from './zustand.js';
import {
  $,
  MN,
  S,
  curK,
  dayNum,
  dimK,
  endOrder,
  esc,
  facK,
  find,
  hm,
  hrs,
  isOpen,
  kOf,
  mk,
  persist,
  rootOf,
  serKey,
  store,
  sum,
  today,
  ymi
} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly} from './fenster.js';
import {change} from './speichern.js';
import {mShort} from './ansichten.js';
import {paceDay} from './tempo.js';
import {achEvents} from './spiel.js';
/* ---------- Erfolge ---------- */
export const MILES = [25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000];
export function serStats() {
  if (serStats.c) return serStats.c;
  const o = {};
  for (const b of S.books) {
    const s = serKey(b);
    if (!s || b.reOf || isWish(b)) continue;
    const x = o[s] || (o[s] = {total: 0, done: 0});
    x.total++;
    if (b.status === 'done') x.done++;
  }
  return (serStats.c = o);
}
export function spreadBook(b, add) {
  const end = dayNum(b.done);
  let st = b.start ? dayNum(b.start) + (b.pauseDays || 0) : end - Math.max(0, Math.ceil(b.min / 90) - 1);
  if (!(st <= end)) st = end;
  if (end - st > 400) st = end - 400;
  const n = end - st + 1,
    per = b.min / n;
  for (let d = st; d <= end; d++) {
    const x = new Date(d * 864e5);
    add(ymi(x.getUTCFullYear(), x.getUTCMonth() + 1), per, d);
  }
}
export function doneByMonth(books) {
  const o = {};
  const g = k => o[k] || (o[k] = {min: 0, n: 0});
  for (const b of books) {
    if (b.status !== 'done' || !b.done) continue;
    const [y, m] = b.done.split('-').map(Number);
    g(ymi(y, m)).n++;
    if (b.reOf) g(ymi(y, m)).re = (g(ymi(y, m)).re || 0) + 1;
    spreadBook(b, (k, v) => {
      g(k).min += v;
    });
  }
  for (const k in o) o[k].min = Math.round(o[k].min);
  return o;
}
export function records(books) {
  const bm = doneByMonth(books),
    r = {month: null, monthN: null, quarter: null, longest: null};
  for (const k in bm) {
    const x = bm[k];
    if (!r.month || x.min > r.month.min) r.month = {k: +k, min: x.min};
    if (!r.monthN || x.n > r.monthN.n) r.monthN = {k: +k, n: x.n};
  }
  const q = {};
  for (const k in bm) {
    const qk = +k - (+k % 3);
    q[qk] = (q[qk] || 0) + bm[k].n;
  }
  for (const k in q) if (!r.quarter || q[k] > r.quarter.n) r.quarter = {k: +k, n: q[k]};
  for (const b of books) if (b.status === 'done' && (!r.longest || b.min > r.longest.min)) r.longest = b;
  return r;
}
export const totalDone = books =>
  sum(
    books.filter(b => b.status === 'done'),
    b => b.min
  );
export const qLabel = k => `Q${(k % 12) / 3 + 1} ${Math.floor(k / 12)}`;
/* Hörprotokoll pro Tag */
/* Erlaubte Tage fürs Nachtragen: heute bis 60 Tage zurück */
export function okLogDay(k) {
  if (typeof k !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(k)) return false;
  const n = dayNum(k),
    t = dayNum(today());
  return n <= t && n >= t - 60;
}
export function logDelta(d, k) {
  if (!d) return;
  if (!okLogDay(k)) k = today();
  S.log[k] = Math.max(0, (S.log[k] || 0) + Math.round(d));
  /* korrigierter Tag: die Korrektur wächst mit, damit spätere Hörstände nicht verloren gehen */
  if (S.logFix[k]) S.logFix[k] = {v: S.log[k], t: Date.now()};
  if (!S.log[k]) delete S.log[k];
  const ks = Object.keys(S.log).sort();
  while (ks.length > 420) delete S.log[ks.shift()];
  V.setDirty = true;
}
export const monday = dt => {
  const x = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export const dkey = x =>
  `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
export function weekInfo() {
  const d = paceDay().d,
    ks = Object.keys(S.log).sort(),
    now = monday(new Date());
  const wsum = m => {
    let s = 0;
    for (let i = 0; i < 7; i++) {
      const x = new Date(m);
      x.setDate(x.getDate() + i);
      s += S.log[dkey(x)] || 0;
    }
    return s;
  };
  const wtarget = m => d * 7 * facK(ymi(m.getFullYear(), m.getMonth() + 1));
  let streak = 0,
    best = 0;
  if (ks.length) {
    const [y, mo, da] = ks[0].split('-').map(Number);
    let m = monday(new Date(y, mo - 1, da));
    for (let g = 0; m < now && g < 5000; g++) {
      const ok = wsum(m) >= 0.8 * wtarget(m);
      streak = ok ? streak + 1 : Math.max(0, streak - 1);
      best = Math.max(best, streak);
      m.setDate(m.getDate() + 7);
    }
  }
  return {streak, best, cur: wsum(now), target: wtarget(now), has: ks.length > 0};
}
export function afterDone(beforeArr, newIds) {
  const cur = curK(),
    ev = [];
  const ser = serStats();
  for (const id of newIds) {
    const b = find(id);
    if (b && b.reOf) {
      ev.push({t: 'Wiederholungstäter', x: `„${b.title}“ zum ${b.round}. Mal gehört.`});
      continue;
    }
    const s = serKey(b);
    if (s && ser[s] && ser[s].total > 1 && ser[s].done === ser[s].total && !ev.some(e => e.s === s))
      ev.push({s, t: `Reihe abgeschlossen: ${s}`, x: `Alle ${ser[s].total} Bücher gehört.`});
  }
  const tb = totalDone(beforeArr) / 60,
    ta = totalDone(S.books) / 60,
    ml = MILES.filter(m => tb < m && ta >= m).pop();
  if (ml) ev.push({t: `${ml} Stunden gehört`, x: `Insgesamt hast du jetzt ${Math.round(ta)} Std. abgeschlossen.`});
  const bmB = doneByMonth(beforeArr),
    bmA = doneByMonth(S.books),
    prevBest = Math.max(
      0,
      ...Object.entries(bmB)
        .filter(([k]) => +k !== cur)
        .map(([, v]) => v.min)
    );
  const cb = (bmB[cur] || {min: 0}).min,
    ca = (bmA[cur] || {min: 0}).min;
  if (prevBest > 0 && cb <= prevBest && ca > prevBest)
    ev.push({t: 'Neuer Rekord: bester Monat', x: `${hrs(ca)} in ${MN[cur % 12]} – bisher ${hrs(prevBest)}.`});
  const fin = (arr, a, b) => {
    const xs = arr.filter(x => {
      const k = kOf(x);
      return k >= a && k <= b;
    });
    return xs.length && xs.every(x => x.status === 'done' || x.status === 'dnf');
  };
  const qa = cur - (cur % 3);
  if (!fin(beforeArr, qa, qa + 2) && fin(S.books, qa, qa + 2))
    ev.push({t: `Quartal geschafft: ${qLabel(qa)}`, x: 'Alle Bücher des Quartals sind gehört.'});
  else if (!fin(beforeArr, cur, cur) && fin(S.books, cur, cur))
    ev.push({t: `Monatsziel geschafft: ${MN[cur % 12]}`, x: 'Alle Bücher dieses Monats sind gehört.'});
  for (const id of newIds) {
    const r = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
    if (r) {
      r.classList.remove('pop');
      void r.offsetWidth;
      r.classList.add('pop');
    }
  }
  try {
    ev.push(...achEvents());
  } catch (e) {}
  if (ev.length && S.gam && !simple())
    setTimeout(() => {
      if (!$('#ov2').classList.contains('hide')) return;
      clearTimeout(V.tt);
      $('#toast').classList.add('hide');
      openSheet2(
        `<div class="cel"><div class="celx" aria-hidden="true">★</div>${ev.map(e => `<h3>${esc(e.t)}</h3><p class="meta">${esc(e.x)}</p>${e.h || ''}`).join('')}<div class="acts"><button class="btn pri" data-close>Weiter</button></div></div>`
      );
    }, 400);
  const open = S.books.filter(x => kOf(x) === cur && isOpen(x)).length;
  return open ? `noch ${open} bis zum Monatsziel` : '';
}
/* Monatsrückblick */
export function recapHTML(k) {
  const bm = doneByMonth(S.books),
    x = bm[k] || {min: 0, n: 0},
    d = paceDay().d,
    exp = d * dimK(k) * facK(k);
  const prev = bm[k - 1] || {min: 0, n: 0};
  let s6 = 0;
  for (let i = 1; i <= 6; i++) s6 += (bm[k - i] || {min: 0}).min;
  const avg = s6 / 6;
  const plan = S.books.filter(b => kOf(b) === k),
    pd = plan.filter(b => b.status === 'done').length;
  const rec = records(S.books),
    isRec = rec.month && rec.month.k === k && x.min > 0;
  const cmp = (a, b) => (!b ? '' : a >= b ? `+${hrs(a - b)}` : `−${hrs(b - a)}`);
  const list = S.books
    .filter(b => b.status === 'done' && b.done && ymi(+b.done.slice(0, 4), +b.done.slice(5, 7)) === k)
    .sort((a, b) => a.done.localeCompare(b.done));
  return `<h3>${MN[k % 12]} ${Math.floor(k / 12)} – dein Rückblick</h3>
  <div class="kp"><div><b>${x.n}</b><span>Bücher fertig${x.re ? ` (davon ${x.re} erneut)` : ''}</span></div><div><b>${hrs(x.min)}</b><span>abgeschlossen</span></div>
  <div><b>${exp ? Math.round((x.min / exp) * 100) : 0} %</b><span>von deinem Tempo</span></div><div><b>${pd} / ${plan.length}</b><span>geplante Bücher gehört</span></div></div>
  ${isRec ? '<p class="fc">Bester Monat bisher!</p>' : ''}
  <p class="meta">Vormonat: ${hrs(prev.min)}${prev.min ? ` (${cmp(x.min, prev.min)})` : ''} · Ø der 6 Monate davor: ${hrs(avg)}${avg ? ` (${cmp(x.min, avg)})` : ''}</p>
  ${list.length ? `<ul class="dl">${list.map(b => `<li><span>${esc(b.title)}</span><small>${hm(b.min)} Std.</small></li>`).join('')}</ul>` : ''}
  <div class="acts"><button class="btn pri" data-close>Schließen</button><button class="btn" data-mcard="${k}">Als Bild</button></div>`;
}
export let recapChecked = false;
export function maybeRecap() {
  if (recapChecked || store.mode === 'loading' || !S.books.length) return;
  recapChecked = true;
  const cur = curK(),
    k = cur - 1;
  if (S.recap >= k) return;
  const had = S.books.some(b => kOf(b) === k) || doneByMonth(S.books)[k];
  S.recap = k;
  persist();
  if (had)
    setTimeout(() => {
      if ($('#ov2').classList.contains('hide')) openSheet2(recapHTML(k));
    }, 700);
}
export function achHTML() {
  const r = records(S.books),
    w = weekInfo(),
    tot = totalDone(S.books) / 60,
    next = MILES.find(m => m > tot),
    last = [...MILES].reverse().find(m => m <= tot) || 0;
  const ser = Object.entries(serStats())
    .filter(([, v]) => v.total > 1)
    .sort((a, b) => b[1].done / b[1].total - a[1].done / a[1].total || a[0].localeCompare(b[0], 'de'));
  const doneS = ser.filter(([, v]) => v.done === v.total),
    runS = ser.filter(([, v]) => v.done > 0 && v.done < v.total);
  const y = new Date().getFullYear(),
    yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + ''));
  return `<h2>Serie und Jahr</h2>
  <div class="kp"><div><b>${w.has ? w.streak + ' ' + (w.streak === 1 ? 'Woche' : 'Wochen') : '–'}</b><span>auf Kurs${w.best > w.streak ? ` · Bestwert ${w.best}` : ''}</span></div>
  <div><b>${hm(w.cur)} / ${hm(w.target)}</b><span>Std. diese Woche (Ziel 80 %)</span></div>
  <div><b>${yb.length}</b><span>Bücher ${y}${yb.filter(b => b.reOf).length ? ` (davon ${yb.filter(b => b.reOf).length} erneut)` : ''} · ${hrs(sum(yb, b => b.min))}</span></div>
  <div><b>${Math.round(tot)} Std.</b><span>${next ? `nächster Meilenstein ${next} Std.` : 'alle Meilensteine erreicht'}</span></div></div>
  ${w.has ? '' : '<p class="meta">Die Wochen-Serie zählt ab dem ersten Hörstand oder Abhaken. Eine Woche gilt als auf Kurs, wenn du mindestens 80 % deines Tempos erreichst; eine schwache Woche zieht eine Woche ab.</p>'}
  <h2>Rekorde</h2><ul class="dl">
  ${r.month ? `<li><span>Bester Monat</span><small>${hrs(r.month.min)} · ${mShort(r.month.k)}</small></li>` : ''}
  ${r.monthN ? `<li><span>Meiste Bücher in einem Monat</span><small>${r.monthN.n} · ${mShort(r.monthN.k)}</small></li>` : ''}
  ${r.quarter ? `<li><span>Meiste Bücher in einem Quartal</span><small>${r.quarter.n} · ${qLabel(r.quarter.k)}</small></li>` : ''}
  ${r.longest ? `<li><span>Längstes Buch: ${esc(r.longest.title)}</span><small>${hm(r.longest.min)} Std.</small></li>` : ''}
  ${S.books.some(b => b.reOf && b.status === 'done') ? `<li><span>Erneut gehört</span><small>${S.books.filter(b => b.reOf && b.status === 'done').length} ${S.books.filter(b => b.reOf && b.status === 'done').length === 1 ? 'Buch' : 'Bücher'}</small></li>` : ''}</ul>`;
}

/* ---------- Nochmal hören ---------- */

export function openAgain(b) {
  const cur = curK(),
    open = S.books.filter(isOpen),
    end = open.length ? Math.max(...open.map(kOf)) : cur,
    r = rootOf(b);
  const n = Math.max(...S.books.filter(x => rootOf(x) === r).map(x => x.round || 1)) + 1;
  sheetOnly('again');
  V.again = {id: b.id, n};
  const ym = k => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
  openSheet2(`<h3>„${esc(b.title)}“ nochmal hören</h3>
  <p class="meta">Es entsteht ein neuer Eintrag „${n}. Mal“. Der bisherige Durchgang bleibt als gehört in Statistik und Rückblick.</p>
  <span class="lbl">Einplanen</span>
  <div class="seg" id="agw"><button type="button" class="chip" data-aw="cur" aria-pressed="true">Aktueller Monat</button><button type="button" class="chip" data-aw="end" aria-pressed="false">Ende des Plans (${mShort(end)})</button><button type="button" class="chip" data-aw="pick" aria-pressed="false">Monat wählen</button></div>
  <input type="month" id="agm" class="sel hide" style="margin-top:10px" value="${ym(cur)}" min="${ym(cur)}">
  <div class="acts"><button class="btn pri" id="aggo">Einplanen</button><button class="btn" data-close>Abbrechen</button></div>`);
  V.again.w = 'cur';
  V.again.end = end;
}

export function init() {
  $('#vstats').addEventListener('click', e => {
    const r = e.target.closest('[data-recap]');
    if (r) openSheet2(recapHTML(+r.dataset.recap));
  });
  $('#sh2').addEventListener('click', e => {
    if (!V.again || $('#ov2').classList.contains('hide')) return;
    const w = e.target.closest('[data-aw]');
    if (w) {
      V.again.w = w.dataset.aw;
      for (const x of document.querySelectorAll('#agw [data-aw]')) x.setAttribute('aria-pressed', x === w);
      $('#agm').classList.toggle('hide', V.again.w !== 'pick');
      return;
    }
    if (e.target.id === 'aggo') {
      const b = find(V.again.id);
      if (!b) {
        closeSheet2();
        return;
      }
      let k = curK();
      if (V.again.w === 'end') k = V.again.end;
      if (V.again.w === 'pick') {
        const v = $('#agm').value;
        if (!/^\d{4}-\d\d$/.test(v)) return;
        const [y, m] = v.split('-').map(Number);
        k = ymi(y, m);
      }
      const y = Math.floor(k / 12),
        m = (k % 12) + 1,
        n = V.again.n;
      change(
        () => {
          S.books.push(
            mk({
              title: b.title,
              author: b.author,
              narrator: b.narrator,
              series: b.series,
              genre: b.genre,
              src: b.src,
              min: b.min,
              owned: b.owned,
              reOf: rootOf(b),
              round: n,
              year: y,
              month: m,
              order: endOrder(y, m)
            })
          );
        },
        `„${b.title}“ zum ${n}. Mal eingeplant (${MN[m - 1]} ${y})`
      );
      V.again = null;
      closeSheet2();
    }
  });
}

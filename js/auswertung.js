/* Hörplan – auswertung */
import {logFixApply} from './grundlagen.js';
import {okLogDay} from './erfolge.js';
import {persist} from './grundlagen.js';
import {closeSheet2} from './fenster.js';
import {render} from './ansichten.js';
import {V} from './zustand.js';
import {LOCAL_DL} from './geraet.js';
import {$, MN, MS, S, dayNum, dimK, esc, facK, fdate, hm, hrs, kOf, planOf, serKey, today, ymi} from './grundlagen.js';
import {openSheet2, sheetOnly, toast} from './fenster.js';
import {ymStr} from './ansichten.js';
import {paceDay} from './tempo.js';
import {doneByMonth, records, serStats, spreadBook} from './erfolge.js';
/* ---------- Hörkalender ---------- */
export const dnDate = d => new Date(d * 864e5);
export const dnLabel = d => {
  const x = dnDate(d);
  return `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][x.getUTCDay()]} ${x.getUTCDate()}.${x.getUTCMonth() + 1}.${x.getUTCFullYear()}`;
};
/* Ein Tag im Hörkalender: Wert und – für die letzten 60 Tage – „Korrigieren“ */
export const dnKey = d => dnDate(d).toISOString().slice(0, 10);
export function dayLine(d, v) {
  const k = dnKey(d);
  return `${esc(dnLabel(d))}: ${v ? hm(v) + ' Std.' : 'nichts gehört'}${okLogDay(k) ? ` <button type="button" class="lnk" data-dayfix="${d}">Korrigieren</button>` : ''}`;
}
export function dayFixSheet(d) {
  const k = dnKey(d),
    v = S.log[k] || 0;
  sheetOnly('');
  V.dayFix = d;
  openSheet2(`<h3>${esc(dnLabel(d))} korrigieren</h3>
  <p class="meta">Wie viel hast du an diesem Tag wirklich gehört (Buchzeit)? Das ändert nur den Hörkalender, die Wochen-Serie und die Statistik – nicht den Fortschritt der Bücher.</p>
  <div class="hm"><input type="number" id="dfh" min="0" max="24" inputmode="numeric" value="${Math.floor(v / 60)}" aria-label="Stunden"> Std. <input type="number" id="dfm" min="0" max="59" inputmode="numeric" value="${v % 60}" aria-label="Minuten"> Min.</div>
  <div class="acts"><button class="btn pri" id="dfok">Speichern</button><button class="btn" data-close>Abbrechen</button></div>`);
}
export function dayMap() {
  const lk = Object.keys(S.log).sort(),
    first = lk.length ? dayNum(lk[0]) : Infinity,
    o = {};
  for (const b of S.books) {
    if (b.status !== 'done' || !b.done) continue;
    spreadBook(b, (k, v, d) => {
      if (d < first) o[d] = (o[d] || 0) + v;
    });
  }
  for (const k of lk) o[dayNum(k)] = (o[dayNum(k)] || 0) + S.log[k];
  return {o, first};
}
export const MLONG = [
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
export const heatLv = () => {
  const d = paceDay().d || 60;
  return v => (!v ? 0 : v < d * 0.5 ? 1 : v < d ? 2 : v < d * 1.5 ? 3 : 4);
};
export const dnDay = d => dnDate(d).getUTCDate();
export function calCell(dd, v, lv, td, at) {
  if (dd > td) return '<i class="hx"></i>';
  const n = dnDay(dd);
  return `<i class="h${lv(v)}${dd === td ? ' tdy' : ''}" ${at}="${dd}" data-hv="${v}" role="button" tabindex="0" aria-label="${dnLabel(dd)}: ${v ? hm(v) + ' Std.' : 'nichts gehört'}">${n}</i>`;
}
export const calHead =
  '<div class="cal calh">' +
  ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<span>${x}</span>`).join('') +
  '</div>';
export function heatHTML() {
  const {o, first} = dayMap(),
    td = dayNum(today()),
    dow = (dnDate(td).getUTCDay() + 6) % 7,
    end = td + (6 - dow),
    start = end - 6 * 7 + 1,
    lv = heatLv();
  let cells = '',
    days = 0,
    run = 0,
    best = 0,
    sum = 0;
  for (let dd = start; dd <= end; dd++) {
    const v = Math.round(o[dd] || 0);
    if (dd <= td) {
      if (v > 0) {
        days++;
        run++;
        best = Math.max(best, run);
        sum += v;
      } else run = 0;
    }
    cells += calCell(dd, v, lv, td, 'data-hd');
  }
  const tot = td - start + 1,
    m0 = dnDate(start).getUTCMonth(),
    m1 = dnDate(td).getUTCMonth();
  return `<h2>Hörkalender</h2>
  <p class="meta" style="margin:-4px 0 8px">Letzte 6 Wochen · ${MS[m0]}${m0 !== m1 ? ' – ' + MS[m1] : ''}</p>
  <div class="calw">${calHead}<div class="cal">${cells}</div></div>
  <div class="hml"><span>weniger</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>mehr</span></div>
  <p class="meta" id="hmsel" aria-live="polite">Tippe auf einen Tag. Hörtage: ${days} von ${tot} · ${hrs(sum)} · längste Serie: ${best} ${best === 1 ? 'Tag' : 'Tage'}</p>
  <div class="acts"><button class="btn" id="calall">Ganzer Kalender</button></div>
  ${first > start ? `<p class="meta">Tage ${first === Infinity ? '' : 'vor dem ' + dnLabel(first).slice(3) + ' '}sind aus den Fertig-Daten geschätzt; genau wird es durch Hörstand und Abhaken.</p>` : ''}`;
}

export function openCal() {
  const {o, first} = dayMap(),
    td = dayNum(today()),
    lv = heatLv(),
    ks = Object.keys(o)
      .map(Number)
      .filter(k => o[k] > 0);
  const t = dnDate(td),
    cy = t.getUTCFullYear(),
    cm = t.getUTCMonth();
  let k0 = ks.length ? Math.min(...ks) : td;
  const minK = Date.UTC(cy, cm - 23, 1) / 864e5;
  if (k0 < minK) k0 = minK;
  const s0 = dnDate(k0);
  let y = s0.getUTCFullYear(),
    m = s0.getUTCMonth(),
    html = '';
  while (y < cy || (y === cy && m <= cm)) {
    const d1 = Date.UTC(y, m, 1) / 864e5,
      dl = Date.UTC(y, m + 1, 0) / 864e5,
      off = (dnDate(d1).getUTCDay() + 6) % 7;
    let cells = '',
      sum = 0,
      days = 0;
    for (let i = 0; i < off; i++) cells += '<i class="hx"></i>';
    for (let dd = d1; dd <= dl; dd++) {
      const v = Math.round(o[dd] || 0);
      if (dd <= td && v > 0) {
        sum += v;
        days++;
      }
      cells += calCell(dd, v, lv, td, 'data-cd');
    }
    html += `<section class="calm"><h4>${MLONG[m]} ${y}</h4><p class="meta">${sum ? `${hrs(sum)} · ${days} ${days === 1 ? 'Tag' : 'Tage'} gehört` : 'nichts erfasst'}</p>${calHead}<div class="cal">${cells}</div></section>`;
    if (++m > 11) {
      m = 0;
      y++;
    }
  }
  sheetOnly('cal');
  V.calOpen = true;
  openSheet2(`<h3>Hörkalender</h3><p class="meta" id="calsel" aria-live="polite" style="position:sticky;top:-20px;background:var(--bg);padding:22px 52px 6px 0;margin-top:-22px;z-index:1">Tippe auf einen Tag.</p>${html}
  <div class="hml"><span>weniger</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>mehr</span></div>
  ${first !== Infinity && first > k0 ? `<p class="meta">Tage vor dem ${dnLabel(first).slice(3)} sind aus den Fertig-Daten geschätzt.</p>` : ''}`);
  setTimeout(() => {
    const last = [...document.querySelectorAll('#sh2 .calm')].pop();
    if (!last) return;
    let sc = last.parentElement;
    while (
      sc &&
      sc !== document.body &&
      !(sc.scrollHeight > sc.clientHeight + 4 && getComputedStyle(sc).overflowY !== 'visible')
    )
      sc = sc.parentElement;
    if (sc && sc !== document.body) sc.scrollTop = last.offsetTop - sc.offsetTop - 40;
    else last.scrollIntoView({block: 'start'});
  }, 80);
}

/* ---------- Genres ---------- */
export const GENRES = [
  'Fantasy',
  'Science-Fiction',
  'Krimi & Thriller',
  'Historischer Roman',
  'Abenteuer',
  'Klassiker',
  'Kinder- & Jugendbuch',
  'Gegenwartsliteratur',
  'Liebesroman',
  'Horror',
  'Humor',
  'Biografie',
  'Sachbuch'
];
export const genreList = () => [...new Set([...GENRES, ...S.books.map(b => b.genre).filter(Boolean)])];
export const genreBars = (B, Bp) =>
  keyBars(
    B,
    Bp,
    x => x.genre || 'Ohne Genre',
    n => (n === 'Ohne Genre' ? '' : `data-q="${esc(n)}"`)
  );
export function keyBars(B, Bp, kf, lf) {
  const g = {},
    gp = {};
  for (const x of B) {
    const n = kf(x);
    g[n] = (g[n] || 0) + planOf(x);
  }
  if (Bp)
    for (const x of Bp) {
      const n = kf(x);
      gp[n] = (gp[n] || 0) + planOf(x);
    }
  const top = Object.entries(g)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 10),
    mx = top.length ? top[0][1] : 1;
  return top
    .map(([n, v]) => {
      const a = lf ? lf(n) : '',
        tg = a ? 'button' : 'div';
      return `<${tg} class="br wide" ${a}><span>${esc(n)}</span><span class="t"><i style="width:${(v / mx) * 100}%"></i></span><em>${Math.round(v / 60)} Std.${Bp ? ` <small>(${Math.round((gp[n] || 0) / 60)})</small>` : ''}</em></${tg}>`;
    })
    .join('');
}
/* ---------- Rückblick als Bild ---------- */
export async function drawCard(o) {
  try {
    await document.fonts.ready;
  } catch (e) {}
  const W = 1080,
    H = 1350,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d'),
    F = 'Manrope, system-ui, sans-serif';
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b2d7c');
  g.addColorStop(1, '#17183f');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#ff6a4d';
  x.beginPath();
  x.arc(W - 90, 110, 240, 0, Math.PI * 2);
  x.globalAlpha = 0.18;
  x.fill();
  x.globalAlpha = 1;
  const fit = (t, max) => {
    t = String(t);
    if (x.measureText(t).width <= max) return t;
    while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  };
  x.fillStyle = '#ff6a4d';
  x.font = `800 34px ${F}`;
  x.fillText('HÖRPLAN', 72, 110);
  x.fillStyle = '#fff';
  /* Überschrift: erst kleiner setzen, erst dann kürzen */
  let ts = 92;
  x.font = `800 ${ts}px ${F}`;
  while (ts > 64 && x.measureText(String(o.title)).width > W - 144) x.font = `800 ${(ts -= 4)}px ${F}`;
  x.fillText(fit(o.title, W - 144), 72, 215);
  x.fillStyle = 'rgba(255,255,255,.75)';
  x.font = `600 38px ${F}`;
  x.fillText(fit(o.sub, W - 144), 72, 272);
  const bw = (W - 144 - 28) / 2,
    bh = 170;
  o.kpis.slice(0, 4).forEach(([v, l], i) => {
    const bx = 72 + (i % 2) * (bw + 28),
      by = 320 + Math.floor(i / 2) * (bh + 28);
    x.fillStyle = 'rgba(255,255,255,.1)';
    x.beginPath();
    x.roundRect(bx, by, bw, bh, 28);
    x.fill();
    x.fillStyle = '#fff';
    x.font = `800 68px ${F}`;
    x.fillText(fit(v, bw - 56), bx + 28, by + 92);
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `600 30px ${F}`;
    x.fillText(fit(l, bw - 56), bx + 28, by + 140);
  });
  let y = 320 + 2 * (bh + 28) + 30;
  if (o.badge) {
    x.font = `800 34px ${F}`;
    const t = '★ ' + o.badge,
      w = x.measureText(t).width + 56;
    x.fillStyle = '#ff6a4d';
    x.beginPath();
    x.roundRect(72, y, w, 68, 34);
    x.fill();
    x.fillStyle = '#1b0b07';
    x.fillText(t, 100, y + 46);
    y += 110;
  }
  if (o.bars && o.bars.length) {
    const mx = Math.max(1, ...o.bars.map(b => b[1])),
      bwid = (W - 144) / o.bars.length;
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `700 30px ${F}`;
    x.fillText(o.barsTitle || '', 72, y);
    y += 24;
    o.bars.forEach(([l, v], i) => {
      const h = (v / mx) * 170,
        bx = 72 + i * bwid;
      x.fillStyle = v ? '#9a9cff' : 'rgba(255,255,255,.15)';
      x.beginPath();
      x.roundRect(bx + 8, y + 170 - Math.max(h, 6), bwid - 16, Math.max(h, 6), 8);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,.7)';
      x.font = `600 24px ${F}`;
      x.textAlign = 'center';
      x.fillText(l, bx + bwid / 2, y + 204);
      x.textAlign = 'left';
    });
    y += 250;
  }
  if (o.list && o.list.length) {
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `700 30px ${F}`;
    x.fillText(o.listTitle || 'Gehört', 72, y);
    y += 52;
    const room = Math.max(1, Math.floor((H - 120 - y) / 50)),
      show = o.list.slice(0, o.list.length > room ? room - 1 : room);
    x.font = `600 36px ${F}`;
    for (const t of show) {
      x.fillStyle = '#ff6a4d';
      x.fillText('•', 72, y);
      x.fillStyle = '#fff';
      x.fillText(fit(t, W - 190), 110, y);
      y += 50;
    }
    if (o.list.length > show.length) {
      x.fillStyle = 'rgba(255,255,255,.7)';
      x.fillText(`… und ${o.list.length - show.length} weitere`, 110, y);
    }
  }
  x.fillStyle = 'rgba(255,255,255,.5)';
  x.font = `600 26px ${F}`;
  x.fillText(o.foot || '', 72, H - 60);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
export function monthCard(k) {
  const bm = doneByMonth(S.books),
    v = bm[k] || {min: 0, n: 0},
    d = paceDay().d,
    exp = d * dimK(k) * facK(k),
    rec = records(S.books);
  const plan = S.books.filter(b => kOf(b) === k),
    pd = plan.filter(b => b.status === 'done').length;
  const list = S.books
    .filter(b => b.status === 'done' && b.done && ymi(+b.done.slice(0, 4), +b.done.slice(5, 7)) === k)
    .sort((a, b) => a.done.localeCompare(b.done))
    .map(b => b.title + (b.rating ? ' ' + '★'.repeat(b.rating) : ''));
  return {
    file: `hoerplan-${ymStr(k)}.png`,
    title: `${MN[k % 12]} ${Math.floor(k / 12)}`,
    sub: 'Mein Hör-Monat',
    kpis: [
      [String(v.n), v.n === 1 ? 'Buch fertig' : 'Bücher fertig'],
      [hrs(v.min), 'gehört'],
      [`${exp ? Math.round((v.min / exp) * 100) : 0} %`, 'vom Tempo'],
      [`${pd} / ${plan.length}`, 'Plan geschafft']
    ],
    badge: rec.month && rec.month.k === k && v.min > 0 ? 'Bester Monat bisher' : '',
    list,
    foot: `Erstellt mit Hörplan – Planen. Hören. Abhaken. · ${fdate(today())}`
  };
}
export function yearCard(y) {
  const a = ymi(y, 1),
    bm = doneByMonth(S.books),
    yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + ''));
  let min = 0;
  const bars = [];
  for (let i = 0; i < 12; i++) {
    const v = (bm[a + i] || {min: 0}).min;
    min += v;
    bars.push([MS[i].slice(0, 1), v]);
  }
  const ser = Object.entries(serStats())
    .filter(
      ([s, v]) =>
        v.total > 1 &&
        v.done === v.total &&
        S.books.some(b => serKey(b) === s && b.status === 'done' && b.done.startsWith(y + ''))
    )
    .map(([s]) => s);
  const best = bars.reduce((m, b, i) => (b[1] > bars[m][1] ? i : m), 0),
    au = {};
  for (const b of yb) au[b.author] = (au[b.author] || 0) + b.min;
  const ta = Object.entries(au).sort((p, q) => q[1] - p[1])[0];
  return {
    file: `hoerplan-${y}.png`,
    title: `Mein Hörjahr ${y}`,
    sub: ta ? `Am meisten gehört: ${ta[0]}` : 'Jahresrückblick',
    kpis: [
      [String(yb.length), 'Bücher fertig'],
      [hrs(min), 'gehört'],
      [bars[best][1] ? MN[best] : '–', 'bester Monat'],
      [String(ser.length), ser.length === 1 ? 'Reihe beendet' : 'Reihen beendet']
    ],
    bars,
    barsTitle: 'Stunden pro Monat',
    list: ser.length
      ? ser
      : yb
          .slice()
          .sort((p, q) => (q.rating || 0) - (p.rating || 0))
          .map(b => b.title),
    listTitle: ser.length ? 'Abgeschlossene Reihen' : 'Gehört',
    foot: `Erstellt mit Hörplan – Planen. Hören. Abhaken. · ${fdate(today())}`
  };
}

export async function showCard(o) {
  openSheet2(`<h3>Bild wird erstellt …</h3><p><span class="spin"></span></p>`);
  let blob;
  try {
    blob = await drawCard(o);
  } catch (e) {
    blob = null;
  }
  if (!blob) {
    openSheet2(
      `<h3>Bild nicht möglich</h3><p>Dieser Browser kann das Bild nicht erstellen.</p><div class="acts"><button class="btn" data-close>Schließen</button></div>`
    );
    return;
  }
  if (V.card && V.card.url) URL.revokeObjectURL(V.card.url);
  const url = URL.createObjectURL(blob);
  sheetOnly('card');
  V.card = {blob, file: o.file, url};
  const canShare = !!(
    navigator.canShare && navigator.canShare({files: [new File([blob], o.file, {type: 'image/png'})]})
  );
  openSheet2(`<h3>${esc(o.title)}</h3><img src="${url}" alt="Rückblick als Bild" class="cardimg">
  <p class="meta">Tipp: Lange auf das Bild drücken, um es zu speichern oder zu teilen.</p>
  <div class="acts">${canShare ? '<button class="btn pri" id="cdshare">Teilen</button>' : ''}<button class="btn${canShare ? '' : ' pri'}" id="cdsave">Speichern</button><button class="btn" data-close>Schließen</button></div>`);
}

export function init() {
  $('#vstats').addEventListener('click', e => {
    if (e.target.id === 'calall') {
      openCal();
      return;
    }
    if (e.target.closest('[data-dayfix]')) {
      dayFixSheet(+e.target.closest('[data-dayfix]').dataset.dayfix);
      return;
    }
    const c = e.target.closest('[data-hd]');
    if (!c) return;
    $('#hmsel').innerHTML = dayLine(+c.dataset.hd, +c.dataset.hv);
  });
  $('#sh2').addEventListener('click', e => {
    if (!V.calOpen) return;
    if (e.target.closest('[data-dayfix]')) {
      dayFixSheet(+e.target.closest('[data-dayfix]').dataset.dayfix);
      return;
    }
    const c = e.target.closest('[data-cd]');
    if (!c) return;
    $('#calsel').innerHTML = dayLine(+c.dataset.cd, +c.dataset.hv);
  });
  $('#sh2').addEventListener('click', e => {
    if (e.target.id !== 'dfok' || V.dayFix == null) return;
    const d = V.dayFix,
      k = dnKey(d),
      v = Math.max(0, (Math.floor(+$('#dfh').value) || 0) * 60 + (Math.floor(+$('#dfm').value) || 0));
    V.dayFix = null;
    S.logFix[k] = {v, t: Date.now()};
    logFixApply();
    persist();
    closeSheet2();
    render();
    toast(`${dnLabel(d)}: ${v ? hm(v) + ' Std.' : 'nichts gehört'} gespeichert`);
  });
  for (const id of ['#vstats', '#sh2'])
    $(id).addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-hd],[data-cd]')) {
        e.preventDefault();
        e.target.click();
      }
    });
  $('#sh2').addEventListener('click', async e => {
    if (!V.card) return;
    if (e.target.id === 'cdshare') {
      try {
        await navigator.share({files: [new File([V.card.blob], V.card.file, {type: 'image/png'})]});
      } catch (err) {}
    }
    if (e.target.id === 'cdsave') {
      try {
        await LOCAL_DL.save({filename: V.card.file, data: V.card.blob});
        toast('Bild gespeichert');
      } catch (err) {
        toast(
          err && err.code === 'declined'
            ? 'Nicht gespeichert'
            : 'Speichern geht hier nicht – lange auf das Bild drücken'
        );
      }
    }
  });
  $('#vstats').addEventListener('click', e => {
    const y = e.target.closest('[data-ycard]');
    if (y) showCard(yearCard(+y.dataset.ycard));
    const m = e.target.closest('[data-mcard]');
    if (m) showCard(monthCard(+m.dataset.mcard));
  });
  $('#sh2').addEventListener('click', e => {
    const m = e.target.closest('[data-mcard]');
    if (m) showCard(monthCard(+m.dataset.mcard));
  });
}

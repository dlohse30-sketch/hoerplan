/* Hörplan – verlauf: Hörtempo über 12 Monate, Wochentage und Highlights (Bücher ab 4 Sternen) */
import {covImg, covOf} from './cover.js';
import {$, MN, S, dayNum, esc, fdate, hm, hrs, today} from './grundlagen.js';
import {renderStats} from './ansichten.js';
import {openSheet} from './bearbeiten.js';
import {dayMap, dnDate, dnLabel, showCard} from './auswertung.js';

/* ---------- Geschwindigkeit mitschreiben ---------- */
export function speedLog() {
  const td = today(),
    H = S.spdH,
    last = H[H.length - 1];
  if (last && last[1] === S.speed) return;
  if (last && last[0] === td) last[1] = S.speed;
  else H.push([td, S.speed]);
  if (H.length > 400) H.splice(0, H.length - 400);
}
/* Geschwindigkeit an einem Tag (Tagesnummer); vor dem ersten Eintrag unbekannt */
export function speedAt(d) {
  let v = null;
  for (const [k, s] of S.spdH) {
    if (dayNum(k) > d) break;
    v = s;
  }
  return v;
}

/* ---------- Hörtempo: gleitender Schnitt über 4 Wochen ---------- */
export function tempoSeries() {
  const {o} = dayMap(),
    td = dayNum(today()),
    keys = Object.keys(o).map(Number),
    first = keys.length ? Math.min(...keys) : td;
  const pts = [];
  for (let w = 51; w >= 0; w--) {
    const end = td - w * 7;
    if (end - 27 < first) continue;
    let s = 0,
      r = 0,
      rn = 0;
    for (let d = end - 27; d <= end; d++) {
      const v = o[d] || 0,
        sp = speedAt(d);
      s += v;
      if (sp) {
        r += v / sp;
        rn++;
      }
    }
    pts.push({end, v: s / 28, real: rn === 28 ? r / 28 : null});
  }
  return pts;
}
export let tempoSel = null;
export function tempoInfo(p) {
  return `<b>4 Wochen bis ${dnLabel(p.end)}:</b> ${hm(p.v)} Std. Buchzeit pro Tag${p.real != null ? ` · ${hm(p.real)} Std. echte Hörzeit` : ''}`;
}
export function tempoHTML() {
  const P = tempoSeries();
  if (P.length < 2)
    return '<h2>Hörtempo</h2><p class="meta">Der Verlauf erscheint, sobald mindestens fünf Wochen Hördaten da sind.</p>';
  const W = 340,
    H = 120,
    mx = Math.max(30, ...P.map(p => Math.max(p.v, p.real || 0))) * 1.1,
    x = i => (i / (P.length - 1)) * W,
    y = v => H - (v / mx) * H;
  const line = P.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const R = P.filter(p => p.real != null),
    rline = P.map((p, i) => (p.real != null ? `${x(i).toFixed(1)},${y(p.real).toFixed(1)}` : null))
      .filter(Boolean)
      .join(' ');
  const sel = tempoSel != null && P[tempoSel] ? tempoSel : null,
    hi = P.reduce((m, p, i) => (p.v > P[m].v ? i : m), 0),
    lo = P.reduce((m, p, i) => (p.v < P[m].v ? i : m), 0),
    now = P[P.length - 1];
  const hits = P.map(
    (p, i) =>
      `<rect x="${(x(i) - W / (P.length - 1) / 2).toFixed(1)}" y="0" width="${(W / (P.length - 1)).toFixed(1)}" height="${H}" fill="transparent" data-tw="${i}"/>`
  ).join('');
  const t0 = dnDate(P[0].end),
    lab = d => `${MN[d.getUTCMonth()].slice(0, 3)} ${String(d.getUTCFullYear()).slice(2)}`;
  return `<h2>Hörtempo</h2>
  <p class="meta">Buchstunden pro Tag, gleitend über 4 Wochen. Jetzt <b>${hm(now.v)} Std.</b> · höchster Wert ${hm(P[hi].v)} (bis ${dnLabel(P[hi].end)}) · niedrigster ${hm(P[lo].v)}</p>
  <svg class="tline" viewBox="-4 -6 ${W + 8} ${H + 12}" role="img" aria-label="Hörtempo der letzten ${P.length} Wochen, zuletzt ${hm(now.v)} Stunden pro Tag">
    <polyline points="${line}" class="tl"/>${R.length > 1 ? `<polyline points="${rline}" class="tr"/>` : ''}
    ${sel != null ? `<line x1="${x(sel)}" x2="${x(sel)}" y1="0" y2="${H}" class="tx"/><circle cx="${x(sel)}" cy="${y(P[sel].v)}" r="4" class="tc"/>` : ''}
    ${hits}
  </svg>
  <div class="tax"><span>${lab(t0)}</span><span>heute</span></div>
  <p class="colsel" aria-live="polite">${sel != null ? tempoInfo(P[sel]) : 'Linie antippen zeigt den Wert dieser Woche.'}</p>
  <p class="meta">${R.length > 1 ? 'Gestrichelt: echte Hörzeit bei deiner damaligen Geschwindigkeit.' : 'Ab jetzt merkt sich die App deine Hörgeschwindigkeit. Dann erscheint hier zusätzlich die echte Hörzeit.'}</p>`;
}

/* ---------- Wochentage ---------- */
export const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  WDL = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export let wdSel = null;
/* Schnitt je Wochentag im Zeitraum der Monate a…b (nur Tage bis heute, ab dem ersten Hörtag) */
export function wdStats(a, b) {
  const {o} = dayMap(),
    keys = Object.keys(o).map(Number),
    td = dayNum(today());
  if (!keys.length) return null;
  const first = Math.min(...keys),
    d0 = Math.max(first, Math.round(Date.UTC(Math.floor(a / 12), a % 12, 1) / 864e5)),
    d1 = Math.min(td, Math.round(Date.UTC(Math.floor(b / 12), (b % 12) + 1, 1) / 864e5) - 1);
  if (d1 < d0) return null;
  const s = [0, 0, 0, 0, 0, 0, 0],
    n = [0, 0, 0, 0, 0, 0, 0];
  for (let d = d0; d <= d1; d++) {
    const w = (dnDate(d).getUTCDay() + 6) % 7;
    s[w] += o[d] || 0;
    n[w]++;
  }
  return s.map((v, i) => ({i, avg: n[i] ? v / n[i] : 0, n: n[i]}));
}
export function wdHTML(a, b) {
  const W = wdStats(a, b);
  if (!W || W.every(x => !x.avg)) return '';
  const mx = Math.max(1, ...W.map(x => x.avg)),
    top = W.reduce((m, x) => (x.avg > m.avg ? x : m), W[0]),
    sel = wdSel != null ? W[wdSel] : null;
  return `<h2>Wochentage</h2>
  <div class="cols wd" style="--n:7">${W.map(x => `<button class="col${x.i === wdSel ? ' on' : ''}" data-wd="${x.i}" aria-pressed="${x.i === wdSel}" aria-label="${WDL[x.i]}: im Schnitt ${hm(x.avg)} Std."><em>${hm(x.avg)}</em><span class="cb"><i class="ch" style="height:${(x.avg / mx) * 100}%"></i></span><small>${WD[x.i]}</small></button>`).join('')}</div>
  <p class="colsel" aria-live="polite">${sel ? `<b>${WDL[sel.i]}:</b> im Schnitt ${hm(sel.avg)} Std. Buchzeit (aus ${sel.n} ${sel.n === 1 ? 'Tag' : 'Tagen'})` : `Am meisten hörst du ${top.i === 6 ? 'sonntags' : WDL[top.i].toLowerCase() + 's'}. Säule antippen zeigt den genauen Wert.`}</p>`;
}

/* ---------- Highlights ---------- */
export let hlYear = 0; /* 0 = alle Jahre */
export const hlBooks = y =>
  S.books
    .filter(b => b.status === 'done' && b.rating >= 4 && !b.reOf && (!y || (b.done || '').startsWith(y + '')))
    .sort((p, q) => q.rating - p.rating || (q.done || '').localeCompare(p.done || ''));
export function hlHTML() {
  const all = hlBooks(0),
    ys = [...new Set(all.map(b => +(b.done || '').slice(0, 4)).filter(Boolean))].sort((a, b) => b - a);
  if (hlYear && !ys.includes(hlYear)) hlYear = 0;
  const L = hlBooks(hlYear);
  if (!all.length)
    return '<h2>Highlights</h2><p class="meta">Hier erscheinen deine Bücher mit 4 und 5 Sternen – mit deinen Gedanken dazu. Bewerte ein gehörtes Buch, indem du es antippst.</p>';
  return `<h2>Highlights</h2>
  <div class="chips">${[0, ...ys].map(y => `<button class="chip" data-hly="${y}" aria-pressed="${y === hlYear}">${y || 'Alle'}</button>`).join('')}</div>
  <p class="meta">${L.length} ${L.length === 1 ? 'Buch' : 'Bücher'} mit 4 oder 5 Sternen${hlYear ? ' in ' + hlYear : ''}.</p>
  <div class="hl">${L.map(
    b =>
      `<button class="hli${covOf(b.id) ? ' hlc' : ''}" data-bid2="${esc(b.id)}">${covImg(b.id, 'cvh')}<span class="hls" aria-label="${b.rating} von 5 Sternen">${'★'.repeat(b.rating)}</span><b>${esc(b.title)}</b><small>${esc([b.author, b.done ? fdate(b.done) : ''].filter(Boolean).join(' · '))}</small>${b.thought ? `<q>${esc(b.thought)}</q>` : ''}</button>`
  ).join('')}</div>
  ${hlYear ? `<div class="acts"><button class="btn" data-hlcard="${hlYear}">Bestenliste ${hlYear} als Bild</button></div>` : ys.length ? `<p class="meta">Für die Bestenliste als Bild ein Jahr wählen.</p>` : ''}
  <p class="meta">Gedanken oder eine Lieblingsstelle trägst du im Buch unter „Gedanken / Lieblingsstelle“ ein.</p>`;
}
export function bestCard(y) {
  const L = hlBooks(y),
    five = L.filter(b => b.rating === 5),
    au = {};
  for (const b of L) if (b.author) au[b.author] = (au[b.author] || 0) + 1;
  const ta = Object.entries(au).sort((p, q) => q[1] - p[1])[0];
  return {
    file: `hoerplan-bestenliste-${y}.png`,
    title: `Meine Highlights ${y}`,
    sub: ta && ta[1] > 1 ? `Lieblingsautor·in: ${ta[0]}` : 'Bücher mit 4 und 5 Sternen',
    kpis: [
      [String(L.length), 'Highlights'],
      [String(five.length), five.length === 1 ? 'mit 5 Sternen' : 'mit 5 Sternen'],
      [hrs(L.reduce((s, b) => s + b.min, 0)), 'Hörzeit'],
      [L[0] ? '★'.repeat(L[0].rating) : '–', 'beste Bewertung']
    ],
    list: L.map(b => `${'★'.repeat(b.rating)}  ${b.title}${b.author ? ' – ' + b.author : ''}`),
    listTitle: 'Bestenliste',
    foot: `Erstellt mit Hörplan – Planen. Hören. Abhaken. · ${fdate(today())}`
  };
}

export function init() {
  $('#vstats').addEventListener('click', e => {
    const t = e.target.closest('[data-tw]');
    if (t) {
      tempoSel = +t.dataset.tw;
      renderStats();
      return;
    }
    const w = e.target.closest('[data-wd]');
    if (w) {
      wdSel = wdSel === +w.dataset.wd ? null : +w.dataset.wd;
      renderStats();
      return;
    }
    const y = e.target.closest('[data-hly]');
    if (y) {
      hlYear = +y.dataset.hly;
      renderStats();
      return;
    }
    const c = e.target.closest('[data-hlcard]');
    if (c) {
      showCard(bestCard(+c.dataset.hlcard));
      return;
    }
    const b = e.target.closest('[data-bid2]');
    if (b) openSheet(b.dataset.bid2);
  });
}

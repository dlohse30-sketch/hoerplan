/* Hörplan – ansichten */
import {covOf} from './cover.js';
import {hlHTML, tempoHTML, wdHTML} from './verlauf.js';
import {renderWish} from './merkliste.js';
import {expFrac, isWish, qHit, simple, wishList} from './grundlagen.js';
import {V} from './zustand.js';
import {
  $,
  FI,
  MN,
  MS,
  S,
  SRC,
  T,
  curK,
  esc,
  facK,
  fdate,
  fmt,
  heardOf,
  hm,
  hrs,
  inMonth,
  issues,
  kOf,
  planOf,
  rem,
  serKey,
  spT,
  srcName,
  store,
  sum,
  undoStack,
  view,
  ymi
} from './grundlagen.js';
import {migrateSrc, saveLocal} from './speichern.js';
import {setTab} from './bearbeiten.js';
import {paceDay, renderHint, renderSetPace} from './tempo.js';
import {achHTML, maybeRecap, serStats, weekInfo} from './erfolge.js';
import {genreBars, heatHTML, keyBars} from './auswertung.js';
import {credSum, monthBadges, srcSetHTML} from './quellen.js';
import {narHTML, renderNext, renderSeries} from './reihen.js';
import {renderAch, renderAchTeaser} from './spiel.js';
import {uiRender} from './einfach.js';
import {pauseText, qPlanSet} from './aufgaben.js';
import {DRV, driveLine} from './drive.js';
/* ---------- Kopfbereich ---------- */
/* Ausgewählte Säule im Diagramm „geplant / gehört“: Werte als Text statt nur als Höhe */
export let colSel = null;
export function setColSel(k) {
  colSel = colSel === k ? null : k;
}
export function colInfo(c, step) {
  const h = c.h / 60,
    p = c.p / 60,
    pc = p ? ` (${Math.round((c.h / c.p) * 100)} %)` : '';
  const name = step === 1 ? MN[c.k % 12] + ' ' + Math.floor(c.k / 12) : c.lab.replace(/ (\d\d)$/, ' 20$1');
  return `<b>${name}:</b> ${hm(c.h)} von ${hm(c.p)} Std. gehört${pc}${h > p + 0.05 ? ' – mehr als geplant' : ''} <button class="lnk" data-ym="${c.k}">Im Plan zeigen ›</button>`;
}

export function renderHero() {
  const t = new Date(),
    cur = curK(),
    v = ymi(view.y, view.m),
    sp = S.speed;
  $('#mname').textContent = MN[view.m - 1] + ' ' + view.y;
  const bs = S.books.filter(b => b.year === view.y && b.month === view.m);
  const P = sum(bs, planOf),
    H = sum(bs, heardOf),
    R = sum(bs, rem),
    dim = new Date(view.y, view.m, 0).getDate();
  const pace = [];
  let sub;
  $('#rem').textContent =
    store.mode === 'loading' && !S.books.length
      ? '…'
      : !bs.length
        ? 'Nichts geplant'
        : R
          ? fmt(R / sp)
          : 'Alles gehört';
  if (!bs.length) {
    const nx = S.books
      .filter(b => !isWish(b))
      .map(b => kOf(b))
      .filter(k => k > v)
      .sort((a, b) => a - b)[0];
    sub = 'in diesem Monat';
    if (nx != null) pace.push(`<button data-go="${nx}">Zu ${MN[nx % 12]} ${Math.floor(nx / 12)}</button>`);
  } else {
    const open = bs.filter(b => rem(b) > 0).length;
    sub = R
      ? `noch zu hören${sp !== 1 ? ' bei ' + spT() : ''} · ${open} von ${bs.length} Büchern offen`
      : `${bs.length} von ${bs.length} Büchern abgeschlossen`;
  }
  $('#remsub').textContent = sub;
  $('#tfill').style.width = (P ? Math.min(100, (H / P) * 100) : 0) + '%';
  const mk2 = $('#tmark');
  mk2.classList.add('hide');
  const det = [];
  if (bs.length) {
    if (v === cur) {
      const day = t.getDate(),
        left = dim - day + 1,
        exp = P * expFrac(cur, day, dim),
        d = H - exp;
      mk2.style.left = `calc(${(exp / P) * 100}% - 1px)`;
      mk2.classList.remove('hide');
      const back = sum(
        S.books.filter(b => kOf(b) < cur),
        rem
      );
      if (R)
        pace.push(
          `<span class="pill">${fmt(R / sp / left)} pro Tag</span><span>${left} ${left === 1 ? 'Tag' : 'Tage'} übrig</span>`
        );
      const diff =
        Math.abs(d) < 15 ? 'genau im Plan' : `${fmt(Math.abs(d) / sp)} ${d < 0 ? 'hinter dem' : 'vor dem'} Plan`;
      if (back) {
        pace.push(`<span class="pill warn">Rückstand aus Vormonaten: ${fmt(back / sp)}</span>`);
        if (R) det.push(`<span>${diff}</span>`);
      } else if (R) pace.push(`<span class="pill${d < -15 ? ' warn' : ''}">${diff}</span>`);
      try {
        const pd = paceDay().d * facK(cur),
          can = pd * left;
        if (R) {
          const gap = R - can;
          det.push(
            `<span class="tp">Dein Tempo (${hm(pd / sp)} Std./Tag) schafft bis Monatsende ca. ${hrs(can / sp)}${gap > 30 ? ` – es fehlen ca. ${hrs(gap / sp)}` : ' – das reicht'}.</span>`
          );
        }
      } catch (e) {}
    } else if (v > cur && R) pace.push(`<span class="pill">${fmt(R / sp / dim)} pro Tag</span>`);
    else if (v < cur && R) pace.push('<span class="pill warn">Monat vorbei, noch offen</span>');
    det.push(`<span class="tp">${hrs(H)} von ${hrs(P)} gehört</span>`);
  }
  if (v === cur && S.books.length) {
    try {
      const y = t.getFullYear(),
        yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + '')),
        w = weekInfo();
      det.push(
        `<span class="tp">${y}: ${yb.length} Bücher${yb.filter(b => b.reOf).length ? ` (davon ${yb.filter(b => b.reOf).length} erneut)` : ''} · ${hrs(sum(yb, b => b.min))}${w.has ? ` · ${w.streak} ${w.streak === 1 ? 'Woche' : 'Wochen'} auf Kurs` : ''}</span>`
      );
    } catch (e) {}
  }
  $('#pace2').innerHTML = det.join('');
  $('#hdet').classList.toggle('hide', !det.length);
  $('#pace').innerHTML = pace.join('');
  renderHint();
}

/* ---------- Liste ---------- */

export function match(b) {
  const q = V.query.trim().toLowerCase();
  const f =
    V.filter === 'all' ||
    (V.filter === 'owned'
      ? b.owned
      : V.filter === 'chk'
        ? issues(b).lvl > 0
        : V.filter === 'aud' || V.filter === 'spo'
          ? b.src === V.filter
          : b.status === V.filter);
  return f && qHit(b, q);
}
export function rowHTML(b) {
  const st = b.status,
    pct = b.min ? Math.min(100, (b.heard / b.min) * 100) : 0;
  const is = issues(b),
    wc = is.lvl === 2 ? 'w2' : 'w1';
  const len = is.noLen
    ? `<span class="${wc}">Länge fehlt</span>`
    : is.est
      ? `<span class="${wc}">~${hm(b.min)} Std.</span>`
      : hm(b.min) + ' Std.';
  const stand =
    st === 'run'
      ? b.upd
        ? `<span class="${is.stale ? 'w2' : ''}">Stand vom ${fdate(b.upd).slice(0, 6)}</span>`
        : '<span class="w2">Stand unbekannt</span>'
      : '';
  const meta = [
    esc(b.author),
    b.narrator ? 'gelesen von ' + esc(b.narrator) : '',
    len,
    st === 'run' ? 'noch ' + hm(rem(b)) : '',
    stand,
    is.over ? '<span class="w2">überfällig</span>' : '',
    is.seq !== null ? `<span class="w2">vor Band ${String(is.seq).replace('.', ',')} geplant</span>` : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const ss = serKey(b) && serStats()[serKey(b)];
  const sc = SRC.find(x => x[0] === b.src);
  const tags =
    (sc
      ? `<span class="tag src-${sc[0]}"${b.owned ? ` title="vorhanden" aria-label="${sc[1]}, vorhanden"` : ''}>${sc[2]}${b.owned ? ' ✓' : ''}</span>`
      : b.owned
        ? '<span class="tag">✓ vorhanden</span>'
        : '') +
    (b.round > 1 ? `<span class="tag">${b.round}. Mal</span>` : '') +
    (ss && ss.total > 1 ? `<span class="tag">Reihe ${ss.done}/${ss.total}</span>` : '') +
    (QPS.has(b.id)
      ? '<span class="tag qtag" title="gehört zur Monatsaufgabe „Monatsplan schaffen“">🎯 Aufgabe</span>'
      : '') +
    (b.pinned ? '<span class="tag">fest</span>' : '') +
    (b.gift && !b.owned ? '<span class="tag" title="auf der Wunschliste">🎁</span>' : '') +
    (b.src === 'spo' && b.spoT === 'album' && !b.owned ? '<span class="tag">Album</span>' : '') +
    (st === 'run' ? '<span class="tag">läuft</span>' : '') +
    (st === 'pause' ? '<span class="tag">pausiert</span>' : '') +
    (st === 'dnf' ? '<span class="tag">abgebrochen</span>' : '') +
    (b.rating ? '<span class="tag">' + '★'.repeat(b.rating) + '</span>' : '');
  return `<div class="row ${st}${is.lvl ? ' iss' + is.lvl : ''}" data-id="${esc(b.id)}"><button class="grip" data-grip aria-label="Verschieben: ziehen oder Pfeiltaste hoch/runter">⋮⋮</button><button class="ck" data-ck aria-pressed="${st === 'done'}" aria-label="${st === 'done' ? 'Wieder als offen markieren' : 'Als gehört abhaken'}"><span>${st === 'done' ? '✓' : ''}</span></button>${S.pcov ? (covOf(b.id) ? `<span class="cvw" data-ed aria-hidden="true"><img src="${covOf(b.id)}" alt="" class="cv cvp" loading="lazy"></span>` : '<span class="cvw" data-ed aria-hidden="true"><span class="cv cvp cvn">🎧</span></span>') : ''}<button class="bd" data-ed><strong>${esc(b.title)}</strong><span class="meta">${meta}${tags}</span>${st === 'run' ? `<span class="pb"><i style="width:${pct}%"></i></span>` : ''}</button>${st === 'run' ? '<button class="stb" data-stand>Stand</button>' : ''}</div>`;
}
export function renderList() {
  const el = $('#list');
  if (!S.books.some(b => !isWish(b))) {
    const busy = store.mode === 'loading';
    el.innerHTML = busy
      ? `<div class="empty"><h2>Wird geladen …</h2><p>Dein gespeicherter Stand wird abgerufen.</p></div>`
      : `<div class="empty"><h2>Dein eigener Hörplan</h2><p class="tagl">Planen. Hören. Abhaken.</p><p>Hier planst du deine Hörbücher nach Monaten, hakst sie ab und siehst, wie viel du noch hören musst. Dein Plan ist privat – niemand sonst sieht ihn.</p><div class="acts"><button class="btn pri" id="obopen">Jetzt einrichten</button></div></div>`;
    return;
  }
  const cur = curK();
  const ks = S.books.filter(b => !isWish(b)).map(b => kOf(b));
  const first = Math.min(...ks);
  const hi = Math.max(...ks, cur);
  {
    const n = S.books.filter(b => !isWish(b) && issues(b).lvl > 0).length,
      c = document.querySelector('#chips [data-f="chk"]');
    if (c) c.textContent = n ? `Prüfen ${n}` : 'Prüfen';
  }
  const filt = V.filter !== 'all' || !!V.query.trim();
  let h = '';
  {
    const q = V.query.trim().toLowerCase(),
      nw = q ? wishList().filter(b => qHit(b, q)).length : 0;
    if (nw)
      h += `<button class="add qwish" id="qwish">${nw} ${nw === 1 ? 'Treffer' : 'Treffer'} auf der Merkliste ›</button>`;
  }
  const from = filt || V.showPast || first >= cur ? first : cur;
  if (!filt && first < cur)
    h += `<button class="add" id="past">${V.showPast ? 'Vergangene Monate ausblenden' : `Vergangene Monate anzeigen (${MS[first % 12]} ${Math.floor(first / 12)} – ${MS[(cur - 1) % 12]} ${Math.floor((cur - 1) / 12)})`}</button>`;
  const lo = from - (from % 3);
  for (let qs = lo; qs <= hi; qs += 3) {
    const y = Math.floor(qs / 12),
      qn = (qs % 12) / 3 + 1,
      key = y + '-' + qn;
    const qb = S.books.filter(b => {
      const k = kOf(b);
      return k >= qs && k < qs + 3;
    });
    if (filt && !qb.some(match)) continue;
    const P = sum(qb, planOf),
      H = sum(qb, heardOf),
      coll = !filt && S.col[key];
    h += `<div class="q"><button class="qh" data-q="${key}" aria-expanded="${!coll}"><h2>Q${qn} ${y}</h2><small>${hrs(H)} / ${hrs(P)}</small><span aria-hidden="true">${coll ? '▸' : '▾'}</span></button><div class="qbar"><i style="width:${P ? (H / P) * 100 : 0}%"></i></div>`;
    if (!coll)
      for (let k = qs; k < qs + 3 && k <= hi; k++) {
        if (k < from) continue;
        const my = Math.floor(k / 12),
          mm = (k % 12) + 1,
          mb = inMonth(my, mm),
          shown = mb.filter(match);
        if (filt && !shown.length) continue;
        const R = sum(mb, rem);
        h += `<div class="m${k === cur ? ' now' : ''}" id="m-${my}-${mm}"><div class="mh"><b>${MN[mm - 1]}${k === cur ? '<span class="tag">aktuell</span>' : ''}</b><span>${mb.length ? hrs(sum(mb, planOf)) + ' geplant · ' + (R ? hrs(R) + ' offen' + (S.speed !== 1 ? ` (${hrs(R / S.speed)} real)` : '') : 'fertig') : 'noch leer'}</span></div>${monthBadges(k)}${shown.map(rowHTML).join('')}${filt ? '' : `<button class="add" data-ym="${my}-${mm}">+ Buch im ${MN[mm - 1]}</button>`}</div>`;
      }
    h += '</div>';
  }
  el.innerHTML = h || '<p class="meta" style="padding:20px 0">Keine Treffer.</p>';
}

/* ---------- Statistik ---------- */
export let sp;
export const MODES = [
  ['month', 'Monat'],
  ['quarter', 'Quartal'],
  ['year', 'Jahr'],
  ['all', 'Gesamt'],
  ['custom', 'Zeitraum']
];
export const ymStr = k => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
export const ymParse = s => {
  const m = /^(\d{4})-(\d{2})$/.exec(s || '');
  return m ? ymi(+m[1], +m[2]) : null;
};
export const mLabel = k => MS[k % 12] + ' ' + Math.floor(k / 12);
export const mShort = k => MS[k % 12] + ' ' + String(Math.floor(k / 12)).slice(2);
export function range() {
  const ks = S.books.filter(b => !isWish(b)).map(b => kOf(b)),
    mn = Math.min(...ks),
    mx = Math.max(...ks),
    k = sp.k;
  if (sp.mode === 'month') return [k, k, MN[k % 12] + ' ' + Math.floor(k / 12)];
  if (sp.mode === 'quarter') {
    const a = k - (k % 3);
    return [a, a + 2, `Q${(a % 12) / 3 + 1} ${Math.floor(a / 12)}`];
  }
  if (sp.mode === 'year') {
    const a = k - (k % 12);
    return [a, a + 11, String(Math.floor(a / 12))];
  }
  if (sp.mode === 'all') return [mn, mx, `${mLabel(mn)} – ${mLabel(mx)}`];
  let a = sp.from ?? mn,
    b = sp.to ?? mx;
  if (a > b) [a, b] = [b, a];
  return [a, b, a === b ? mLabel(a) : `${mLabel(a)} – ${mLabel(b)}`];
}
export function cmpHTML(B, Bp, pa, pb) {
  const f = X => {
    const d = X.filter(x => x.status === 'done'),
      r = d.filter(x => x.rating);
    return {h: sum(X, heardOf), p: sum(X, planOf), n: d.length, r: r.length ? sum(r, x => x.rating) / r.length : 0};
  };
  const c = f(B),
    p = f(Bp),
    dl = (x, y, fm) => {
      const d = x - y;
      return d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${fm(Math.abs(d))}</em>` : '<em>±0</em>';
    };
  const H = v => Math.round(v / 60) + ' Std.',
    N = v => String(v),
    R = v => v.toLocaleString('de-DE', {maximumFractionDigits: 1});
  return `<div class="cmp"><div class="cmh"><span></span><b>jetzt</b><b>${pa === pb ? mShort(pa) : mShort(pa) + '–' + mShort(pb)}</b><b>Diff.</b></div>
  <div><span>Gehört</span><b>${H(c.h)}</b><b>${H(p.h)}</b>${dl(c.h, p.h, H)}</div>
  <div><span>Geplant</span><b>${H(c.p)}</b><b>${H(p.p)}</b>${dl(c.p, p.p, H)}</div>
  <div><span>Bücher fertig</span><b>${c.n}</b><b>${p.n}</b>${dl(c.n, p.n, N)}</div>
  <div><span>Ø Bewertung</span><b>${c.r ? R(c.r) + ' ★' : '–'}</b><b>${p.r ? R(p.r) + ' ★' : '–'}</b>${c.r && p.r ? dl(c.r, p.r, R) : '<em>–</em>'}</div></div>`;
}
export let statSub = 'ov';
export const setStatSub = k => (statSub = k);
export function renderStats() {
  const el = $('#vstats');
  if (!S.books.some(b => !isWish(b))) {
    el.innerHTML = '<p class="meta" style="padding:24px 0">Noch keine Bücher im Plan.</p>';
    return;
  }
  const tabs = [
    ['ov', 'Überblick'],
    ['ver', 'Verlauf'],
    ['vt', 'Verteilung'],
    ['hl', 'Highlights']
  ];
  const few = simple() && !V.statAll;
  if (few && !['ov', 'hl'].includes(statSub)) statSub = 'ov';
  const tabHTML = `<div class="asub" role="tablist">${tabs
    .filter(([k]) => !few || k === 'ov' || k === 'hl')
    .map(
      ([k, t]) =>
        `<button role="tab" aria-selected="${statSub === k}" class="${statSub === k ? 'on' : ''}" data-ssub="${k}">${t}</button>`
    )
    .join('')}${few ? '<button type="button" class="lnk smore" data-sall>Mehr Auswertungen</button>' : ''}</div>`;
  if (statSub === 'hl') {
    el.innerHTML = tabHTML + hlHTML();
    return;
  }
  const [a, b, label] = range(),
    m = sp.mode;
  let ctl = `<div class="chips" id="smode">${MODES.map(([k, l]) => `<button class="chip" data-sm="${k}" aria-pressed="${k === m}">${l}</button>`).join('')}</div>`;
  if (m === 'month' || m === 'quarter' || m === 'year')
    ctl += `<div class="snav"><button class="ib2" data-step="-1" aria-label="Zurück">‹</button><b>${esc(label)}</b><button class="ib2" data-step="1" aria-label="Weiter">›</button></div>`;
  else if (m === 'custom')
    ctl += `<div class="g2 snav2"><label>Von<input type="month" id="sfrom" value="${ymStr(a)}"></label><label>Bis<input type="month" id="sto" value="${ymStr(b)}"></label></div>`;
  else ctl += `<div class="snav"><b>${esc(label)}</b></div>`;
  if (m !== 'all')
    ctl += `<label class="chk"><input type="checkbox" id="scmp"${sp.cmp ? ' checked' : ''}> Mit vorherigem Zeitraum vergleichen</label>`;
  const B = S.books.filter(x => {
    const k = kOf(x);
    return k >= a && k <= b && !isWish(x);
  });
  const pa = a - (b - a + 1),
    pb = a - 1,
    Bp =
      sp.cmp && m !== 'all'
        ? S.books.filter(x => {
            const k = kOf(x);
            return k >= pa && k <= pb && !isWish(x);
          })
        : null;
  if (!B.length) {
    el.innerHTML = ctl + tabHTML + '<p class="meta" style="padding:20px 0">Keine Bücher in diesem Zeitraum.</p>';
    return;
  }
  const P = sum(B, planOf),
    H = sum(B, heardOf),
    R = P - H,
    done = B.filter(x => x.status === 'done'),
    dnf = B.filter(x => x.status === 'dnf').length;
  const rated = done.filter(x => x.rating),
    avg = rated.length ? sum(rated, x => x.rating) / rated.length : 0;
  const start = new Date(Math.floor(a / 12), a % 12, 1),
    end = new Date(Math.floor(b / 12), (b % 12) + 1, 0),
    t = new Date();
  const td = new Date(t.getFullYear(), t.getMonth(), t.getDate()),
    day = 864e5;
  let fc;
  if (!R) fc = 'In diesem Zeitraum ist alles gehört.';
  else if (td < start) {
    const days = Math.round((end - start) / day) + 1;
    fc = `Der Zeitraum beginnt am ${start.toLocaleDateString('de-DE')}. Dafür brauchst du im Schnitt ${fmt(P / S.speed / days)} pro Tag.`;
  } else if (td > end) fc = `Der Zeitraum ist vorbei. Offen geblieben sind ${fmt(R / S.speed)}.`;
  else {
    const gone = Math.round((td - start) / day) + 1,
      left = Math.round((end - td) / day) + 1,
      pace = H / gone,
      need = R / S.speed / left;
    let x = `Bis zum ${end.toLocaleDateString('de-DE')} brauchst du noch ${fmt(need)} pro Tag.`;
    if (pace > 0) {
      const fin = new Date(td.getTime() + (R / pace) * day);
      x += ` Bei deinem bisherigen Tempo von ${fmt(pace / S.speed)} pro Tag wärst du am ${fin.toLocaleDateString('de-DE')} fertig, ${fin <= end ? 'also rechtzeitig' : 'also zu spät'}.`;
    }
    fc = x;
  }
  const span = b - a + 1;
  let rows = '',
    rt;
  if (span === 1) {
    rt = 'Bücher';
    rows = B.slice()
      .sort((x, y) => x.order - y.order)
      .map(x => {
        const h = heardOf(x),
          p = x.min || 1;
        return `<button class="br wide" data-bid="${esc(x.id)}"><span>${esc(x.title)}</span><span class="t"><i style="width:${Math.min(100, (h / p) * 100)}%"></i></span><em>${hm(h)} / ${hm(x.min)}</em></button>`;
      })
      .join('');
  } else {
    const step = span <= 24 ? 1 : 3;
    rt = step === 1 ? 'Monate' : 'Quartale';
    const cols = [];
    for (let k = a - (step === 3 ? a % 3 : 0); k <= b; k += step) {
      const qb = B.filter(x => {
        const kk = kOf(x);
        return kk >= k && kk < k + step;
      });
      if (!qb.length) continue;
      const p = sum(qb, planOf),
        h = sum(qb, heardOf);
      cols.push({
        k,
        lab:
          step === 1
            ? MS[k % 12] + (k % 12 === 0 || !cols.length ? ' ' + String(Math.floor(k / 12)).slice(2) : '')
            : `Q${(k % 12) / 3 + 1} ${String(Math.floor(k / 12)).slice(2)}`,
        p,
        h
      });
    }
    const mx = Math.max(1, ...cols.map(c => Math.max(c.p, c.h)));
    const sel = cols.find(c => c.k === colSel);
    rows = `<div class="cols" style="--n:${cols.length}">${cols.map(c => `<button class="col${c.k === colSel ? ' on' : ''}" data-colk="${c.k}" aria-pressed="${c.k === colSel}" aria-label="${c.lab}: ${Math.round(c.h / 60)} von ${Math.round(c.p / 60)} Std."><em>${Math.round(c.h / 60)}</em><span class="cb"><i class="cp" style="height:${(c.p / mx) * 100}%"></i><i class="ch" style="height:${(c.h / mx) * 100}%"></i></span><small>${c.lab}</small></button>`).join('')}</div><p class="colsel" aria-live="polite">${sel ? colInfo(sel, step) : 'Säule antippen zeigt die genauen Werte.'}</p><p class="meta">Säule hell: geplant · dunkel: gehört (Std.)</p>`;
  }
  const au = {};
  for (const x of B) {
    const n = (x.author || 'Unbekannt').replace(/\s+/g, ' ');
    au[n] = (au[n] || 0) + planOf(x);
  }
  const top = Object.entries(au)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 7),
    mx = top.length ? top[0][1] : 1;
  const fin = done
    .filter(x => x.done)
    .sort((x, y) => y.done.localeCompare(x.done))
    .slice(0, 20);
  const lim = (h, html) => {
    const n = (html.match(/class="br/g) || []).length;
    return `${h}<div class="lim${n > 3 ? '' : ' all'}">${html}</div>${n > 3 ? `<button class="lnk limb">Alle ${n} anzeigen</button>` : ''}`;
  };
  const nh = narHTML(B),
    ni = nh.indexOf('</h2>') + 5,
    np = nh.lastIndexOf('<p class="meta">');
  const narS = np > ni ? lim(nh.slice(0, ni), nh.slice(ni, np)) + nh.slice(np) : nh;
  let body = '';
  if (statSub === 'ov')
    body = `<div class="kp">
    <div><b>${Math.round(H / 60)} Std.</b><span>gehört von ${Math.round(P / 60)} Std. (${P ? Math.round((H / P) * 100) : 0} %)</span></div>
    <div><b>${done.length} / ${B.length}</b><span>Bücher fertig${done.filter(x => x.reOf).length ? ` (davon ${done.filter(x => x.reOf).length} erneut)` : ''}${dnf ? `, ${dnf} abgebrochen` : ''}</span></div>
    <div><b>${Math.round(R / S.speed / 60)} Std.</b><span>noch zu hören${S.speed !== 1 ? ' bei ' + spT() : ''}</span></div>
    <div><b>${avg ? avg.toLocaleString('de-DE', {maximumFractionDigits: 1}) + ' ★' : '–'}</b><span>Ø Bewertung${rated.length ? ` aus ${rated.length}` : ''}</span></div></div>
    ${Bp ? cmpHTML(B, Bp, pa, pb) : ''}
    <div class="fc">${esc(fc)}</div>
    ${m === 'month' ? `<div class="acts"><button class="btn" data-recap="${a}">Monatsrückblick ansehen</button><button class="btn" data-mcard="${a}">Als Bild</button></div>` : ''}
    ${m === 'year' ? `<div class="acts"><button class="btn" data-ycard="${Math.floor(a / 12)}">Jahresrückblick als Bild</button></div>` : ''}
    ${heatHTML()}`;
  else if (statSub === 'ver')
    body = `<h2>${rt}</h2>${rows}
    ${tempoHTML()}
    ${achHTML()}
    <details class="bcd"><summary><span class="bcn">Fertig gehört</span><span class="meta">${done.length} ${done.length === 1 ? 'Buch' : 'Bücher'}</span></summary>${fin.length ? `<ul class="dl">${fin.map(x => `<li><span>${esc(x.title)}${x.rating ? ' <span class="tag">' + '★'.repeat(x.rating) + '</span>' : ''}</span><small>${fdate(x.done)}</small></li>`).join('')}</ul>` : '<p class="meta">In diesem Zeitraum noch nichts abgehakt.</p>'}</details>`;
  else
    body = `${wdHTML(a, b)}${lim(`<h2>Genres${Bp ? ' <small class="meta">(vorher)</small>' : ''}</h2>`, genreBars(B, Bp))}
    ${lim(
      `<h2>Quellen${Bp ? ' <small class="meta">(vorher)</small>' : ''}</h2>`,
      keyBars(
        B,
        Bp,
        x => srcName(x.src) || 'Ohne Quelle',
        n => {
          const s = SRC.find(x => x[1] === n);
          return s && (s[0] === 'aud' || s[0] === 'spo') ? `data-src="${s[0]}"` : '';
        }
      )
    )}
    ${lim('<h2>Meistgehörte Autorinnen und Autoren</h2>', top.map(([n, v]) => `<${n === 'Unbekannt' ? 'div' : 'button'} class="br wide"${n === 'Unbekannt' ? '' : ` data-q="${esc(n)}"`}><span>${esc(n)}</span><span class="t"><i style="width:${(v / mx) * 100}%"></i></span><em>${Math.round(v / 60)} Std.</em></${n === 'Unbekannt' ? 'div' : 'button'}>`).join(''))}
    ${narS}`;
  el.innerHTML = ctl + tabHTML + body;
}

/* ---------- Einstellungen ---------- */
export function renderSet() {
  if ($('#pcov')) $('#pcov').checked = S.pcov !== false;
  try {
    $('#srcset').innerHTML = srcSetHTML();
  } catch (e) {}
  {
    const g = $('#gamon');
    if (g) g.checked = S.gam !== false;
    try {
      $('#gpzst').textContent = pauseText();
    } catch (e) {}
  }
  try {
    renderSetPace();
  } catch (e) {}
  $('#spd').value = S.speed;
  $('#spdv').textContent = spT();
  const m = [
    'Gespeichert auf diesem Gerät',
    'Deine Daten bleiben in diesem Browser. Speichere ab und zu eine Sicherung – oder verbinde Google Drive, dann sind sie zusätzlich in deinem Drive und auf allen Geräten.'
  ];
  if (typeof DRV !== 'undefined' && DRV.on) {
    m[0] = 'Gespeichert auf diesem Gerät und in Google Drive';
    m[1] =
      'Jede Änderung wird nach kurzer Zeit mit der Datei in deinem Drive abgeglichen. Andere Geräte holen sich den Stand beim Öffnen.';
  }
  $('#stt').textContent = m[0];
  $('#sttx').textContent = m[1];
  try {
    const sv = (id, t) => {
      const e = $('#' + id);
      if (e) e.textContent = t;
    };
    sv('sv_spd', spT());
    let cs = '';
    try {
      cs = credSum().short;
    } catch (e) {}
    sv('sv_src', `Guthaben ${S.cred.n} · ${cs}`);
    sv('sv_pace', ($('#pacev').textContent || '').split('≈')[0].replace(/\s+/g, ' ').trim().slice(0, 32));
    const gm = S.books.filter(b => !b.genre && !b.reOf).length;
    sv('sv_gn', gm ? `${gm} ohne Genre` : 'vollständig');
    sv('sv_stt', typeof driveLine === 'function' ? driveLine() : 'nur auf diesem Gerät');
    sv('sv_gam', S.gam !== false ? 'an' : 'aus');
  } catch (e) {}
}

export let QPS = new Set();
export function render() {
  migrateSrc();
  V.pdCache = null;
  serStats.c = null;
  try {
    QPS = typeof qPlanSet === 'function' ? qPlanSet() : new Set();
  } catch (e) {
    QPS = new Set();
  }
  renderHero();
  try {
    renderNext();
  } catch (e) {}
  if (V.tab === 'plan') renderList();
  else if (V.tab === 'stats') renderStats();
  else if (V.tab === 'wish') renderWish();
  else if (V.tab === 'series') renderSeries();
  else if (V.tab === 'ach') renderAch();
  else renderSet();
  try {
    renderAchTeaser();
  } catch (e) {}
  try {
    uiRender();
  } catch (e) {}
  $('#undo').disabled = !undoStack.length;
  try {
    maybeRecap();
  } catch (e) {}
}

/* ---------- Kleine Helfer ---------- */

export function goMonth(k) {
  view.y = Math.floor(k / 12);
  view.m = (k % 12) + 1;
  render();
}
export function showMonth() {
  V.tab = 'plan';
  setTab();
  S.col[view.y + '-' + Math.ceil(view.m / 3)] = false;
  saveLocal();
  render();
  const el = document.getElementById(`m-${view.y}-${view.m}`);
  if (el) el.scrollIntoView({block: 'start', behavior: 'smooth'});
}
export function placeNear(b, t, after) {
  const mb = inMonth(t.year, t.month).filter(x => x.id !== b.id);
  const i = mb.indexOf(t),
    nb = after ? mb[i + 1] : mb[i - 1];
  b.year = t.year;
  b.month = t.month;
  b.order = nb ? (t.order + nb.order) / 2 : t.order + (after ? 1000 : -1000);
  if (nb && Math.abs(b.order - t.order) < 0.001) {
    const all = inMonth(t.year, t.month).filter(x => x.id !== b.id);
    const i2 = all.indexOf(t);
    all.splice(after ? i2 + 1 : i2, 0, b);
    all.forEach((x, j) => (x.order = (j + 1) * 1000));
  }
}

export function init() {
  $('#chips').innerHTML = FI.map(
    ([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${k === V.filter}">${l}</button>`
  ).join('');
  sp = {mode: 'year', k: ymi(T.getFullYear(), T.getMonth() + 1), from: null, to: null};
  $('#vstats').addEventListener('click', e => {
    if (e.target.closest('[data-sall]')) {
      V.statAll = true;
      renderStats();
      return;
    }
    const c = e.target.closest('[data-sm]');
    if (c) {
      const [a, b] = range();
      const nm = c.dataset.sm;
      if (nm === 'custom') {
        sp.from = a;
        sp.to = b;
      } else if (sp.mode === 'custom' || sp.mode === 'all')
        sp.k =
          Math.min(b, ymi(T.getFullYear(), T.getMonth() + 1)) >= a
            ? Math.min(b, ymi(T.getFullYear(), T.getMonth() + 1))
            : a;
      sp.mode = nm;
      renderStats();
      return;
    }
    const s = e.target.closest('[data-step]');
    if (s) {
      sp.k += +s.dataset.step * ({month: 1, quarter: 3, year: 12}[sp.mode] || 1);
      renderStats();
    }
  });
  $('#vstats').addEventListener('change', e => {
    if (e.target.id === 'scmp') {
      sp.cmp = e.target.checked;
      renderStats();
      return;
    }
    if (e.target.id === 'sfrom') {
      const v = ymParse(e.target.value);
      if (v != null) {
        sp.from = v;
        renderStats();
      }
    }
    if (e.target.id === 'sto') {
      const v = ymParse(e.target.value);
      if (v != null) {
        sp.to = v;
        renderStats();
      }
    }
  });
  $('#vstats').addEventListener('click', e => {
    const t = e.target.closest('[data-ssub]');
    if (t) {
      statSub = t.dataset.ssub;
      renderStats();
      const n = document.querySelector('nav.tabs');
      if ($('#vstats').getBoundingClientRect().top < 0) window.scrollTo({top: n.offsetTop});
      return;
    }
    const l = e.target.closest('.limb');
    if (l) {
      const d = l.previousElementSibling;
      if (d && d.classList.contains('lim')) {
        d.classList.add('all');
        l.remove();
      }
    }
  });
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target;
      if (d.tagName === 'DETAILS' && !d.open) {
        const v = d.querySelector('video');
        if (v) v.pause();
      }
    },
    true
  );
}

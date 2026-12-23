/* Hörplan – reihen */
import {renderStats, setColSel} from './ansichten.js';
import {V} from './zustand.js';
import {
  $,
  MN,
  MS,
  S,
  curK,
  esc,
  find,
  heardOf,
  hrs,
  isOpen,
  issues,
  kOf,
  planOf,
  rem,
  serKey,
  serNum,
  store,
  sum,
  view
} from './grundlagen.js';
import {render, showMonth} from './ansichten.js';
import {setTab} from './bearbeiten.js';
/* ---------- Sprecher-Statistik ---------- */
export const splitNar = s =>
  String(s || '')
    .split(/\s*(?:,|;|&|\bund\b|\/)\s*/)
    .map(x => x.trim())
    .filter(x => x && x.length > 1);
export function narHTML(B) {
  const H = B.some(x => heardOf(x) > 0),
    val = H ? heardOf : planOf,
    o = {};
  let none = 0;
  for (const x of B) {
    const v = val(x);
    if (!v) continue;
    const ns = splitNar(x.narrator);
    if (!ns.length) {
      none++;
      continue;
    }
    for (const n of ns) {
      const r = o[n] || (o[n] = {m: 0, c: 0});
      r.m += v;
      r.c++;
    }
  }
  const top = Object.entries(o)
      .sort((a, b) => b[1].m - a[1].m)
      .slice(0, 8),
    mx = top.length ? top[0][1].m || 1 : 1;
  const ttl = `<h2>${H ? 'Meistgehörte' : 'Geplante'} Sprecherinnen und Sprecher</h2>`;
  if (!top.length)
    return `${ttl}<p class="meta">Bei den Büchern in diesem Zeitraum ist noch kein Sprecher eingetragen.</p>`;
  return `${ttl}${top.map(([n, v]) => `<button class="br wide" data-nar="${esc(n)}" aria-label="${esc(n)}: alle Bücher im Plan zeigen"><span>${esc(n)} <small class="meta">(${v.c})</small></span><span class="t"><i style="width:${(v.m / mx) * 100}%"></i></span><em>${Math.round(v.m / 60)} Std.</em></button>`).join('')}
  <p class="meta">In Klammern: Anzahl der Bücher. Antippen zeigt alle Bücher mit dieser Stimme im Plan.${none ? ` ${none} ${none === 1 ? 'Buch' : 'Bücher'} in diesem Zeitraum ohne Sprecher.` : ''}</p>`;
}
export function showInPlan(q) {
  V.tab = 'plan';
  V.filter = 'all';
  V.query = q;
  $('#q').value = q;
  for (const x of document.querySelectorAll('#chips [data-f]')) x.setAttribute('aria-pressed', x.dataset.f === 'all');
  setTab();
  render();
  window.scrollTo({top: document.querySelector('nav.tabs').offsetTop, behavior: 'smooth'});
}
export function planReset(f) {
  V.tab = 'plan';
  V.filter = f || 'all';
  V.query = '';
  $('#q').value = '';
  for (const x of document.querySelectorAll('#chips [data-f]'))
    x.setAttribute('aria-pressed', x.dataset.f === V.filter);
}
export function goBook(id) {
  const b = find(id);
  if (!b) return;
  planReset();
  if (kOf(b) < curK()) V.showPast = true;
  S.col[b.year + '-' + Math.ceil(b.month / 3)] = false;
  setTab();
  render();
  requestAnimationFrame(() => {
    const r = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
    if (!r) return;
    r.scrollIntoView({block: 'center', behavior: 'smooth'});
    r.classList.remove('pop');
    void r.offsetWidth;
    r.classList.add('pop');
  });
}

/* ---------- Reihen ---------- */
export function seriesList() {
  const g = {};
  for (const b of S.books) {
    if (b.reOf || !b.series || !b.series.trim()) continue;
    const k = serKey(b);
    (g[k] = g[k] || []).push(b);
  }
  const out = [];
  for (const k in g) {
    const bs = g[k];
    if (bs.length < 2) continue;
    bs.sort((a, b) => (serNum(a) || 0) - (serNum(b) || 0) || kOf(a) - kOf(b) || a.order - b.order);
    const done = bs.filter(b => b.status === 'done').length,
      open = bs.filter(isOpen),
      run = bs.filter(b => b.status === 'run' || b.status === 'pause');
    const nums = bs.map(serNum).filter(n => n >= 1),
      ints = new Set(nums.map(Math.floor)),
      gaps = [];
    if (nums.length >= 2) {
      for (let i = Math.min(...ints); i <= Math.max(...ints); i++) if (!ints.has(i)) gaps.push(i);
    }
    const nextB =
      run[0] ||
      open.slice().sort((a, b) => (serNum(a) || 0) - (serNum(b) || 0) || kOf(a) - kOf(b) || a.order - b.order)[0] ||
      null;
    const seq = open.filter(b => issues(b).seq !== null).length;
    const lastDone =
      bs
        .filter(b => b.done)
        .map(b => b.done)
        .sort()
        .pop() || '';
    out.push({
      k,
      bs,
      total: bs.length,
      done,
      open: open.length,
      rem: sum(open, rem),
      owned: bs.filter(b => b.owned).length,
      gaps,
      nextB,
      seq,
      lastDone,
      grp: open.length === 0 ? 2 : done > 0 || run.length ? 0 : 1
    });
  }
  return out.sort(
    (a, b) =>
      a.grp - b.grp ||
      (a.grp < 2
        ? kOf(a.nextB) - kOf(b.nextB) || a.nextB.order - b.nextB.order
        : b.lastDone.localeCompare(a.lastDone)) ||
      a.k.localeCompare(b.k)
  );
}
export let serSub = null;
export function serRow(s) {
  const pct = s.total ? (s.done / s.total) * 100 : 0,
    nb = s.nextB,
    n = nb && serNum(nb),
    warn = [
      s.gaps.length ? `Band ${s.gaps.slice(0, 3).join(', ')}${s.gaps.length > 3 ? ' …' : ''} fehlt im Plan` : '',
      s.seq ? `Reihenfolge prüfen (${s.seq})` : ''
    ].filter(Boolean);
  const sh = nb
    ? `${nb.status === 'run' ? 'läuft' : 'weiter'} ${MS[nb.month - 1]} ${String(nb.year).slice(2)}`
    : s.lastDone
      ? 'fertig ' + s.lastDone.slice(5, 7) + '/' + s.lastDone.slice(2, 4)
      : '';
  return `<details class="srow"><summary><span class="sn">${esc(s.k)}${warn.length ? ' <span class="w2" aria-label="mit Hinweis">!</span>' : ''}</span><span class="t"><i style="width:${pct}%"></i></span><span class="ss">${s.done}/${s.total}${sh ? ' · ' + sh : ''}</span></summary>
  <div class="sd"><span class="meta">${s.done} von ${s.total} gehört${s.open ? ` · noch ${hrs(s.rem)}` : ''} · ${s.owned} von ${s.total} vorhanden</span>
  ${nb ? `<span class="nx">${nb.status === 'run' ? 'Läuft' : 'Als Nächstes'}: <b>${n >= 0 && !isNaN(n) ? 'Band ' + String(n).replace('.', ',') + ' – ' : ''}${esc(nb.title)}</b> · ${MN[nb.month - 1]} ${nb.year}</span>` : ''}
  ${warn.length ? `<span class="meta w2">${warn.join(' · ')}</span>` : ''}
  <button class="lnk" data-ser="${esc(s.k)}">Reihe im Plan zeigen</button></div></details>`;
}
export function renderSeries() {
  const L = seriesList(),
    G = [L.filter(s => s.grp === 0), L.filter(s => s.grp === 1), L.filter(s => s.grp === 2)];
  if (serSub === null) serSub = G[0].length ? 0 : G[1].length ? 1 : 2;
  const warns = L.filter(s => s.gaps.length || s.seq).length,
    names = ['Laufend', 'Geplant', 'Fertig'];
  $('#vser').innerHTML =
    `<h2>Reihen</h2><p class="meta">${L.length} Reihen${warns ? ` · <span class="w2">${warns} mit Hinweis (!)</span>` : ''}. Antippen klappt eine Reihe auf.</p>
  ${
    L.length
      ? `<div class="asub" role="tablist">${names.map((t, i) => `<button role="tab" aria-selected="${serSub === i}" class="${serSub === i ? 'on' : ''}" data-rsub="${i}">${t} ${G[i].length}</button>`).join('')}</div>
  ${G[serSub].length ? G[serSub].map(serRow).join('') : '<p class="meta">Keine Reihen in dieser Gruppe.</p>'}`
      : '<p class="meta">Noch keine Reihen. Trage beim Bearbeiten eines Buchs eine Reihe mit Bandnummer ein, z. B. „Sturmlicht-Chroniken 3“.</p>'
  }`;
}

/* ---------- Als Nächstes ---------- */
export function nextUp() {
  return S.books.filter(b => b.status === 'open').sort((a, b) => kOf(a) - kOf(b) || a.order - b.order)[0] || null;
}
export function renderNext() {
  const el = $('#nextb');
  if (!el) return;
  const b = store.mode === 'loading' ? null : nextUp();
  if (!b) {
    el.classList.add('hide');
    return;
  }
  el.classList.remove('hide');
  el.dataset.id = b.id;
  el.innerHTML = `Als Nächstes: <b>${esc(b.title)}</b> · ${MS[b.month - 1]} ${b.year}<span class="sr"> – im Plan zeigen</span>`;
}

export function init() {
  $('#vstats').addEventListener('click', e => {
    const n = e.target.closest('[data-nar],[data-q]');
    if (n) {
      showInPlan(n.dataset.nar || n.dataset.q);
      return;
    }
    const s = e.target.closest('[data-src]');
    if (s) {
      planReset(s.dataset.src);
      setTab();
      render();
      window.scrollTo({top: document.querySelector('nav.tabs').offsetTop, behavior: 'smooth'});
      return;
    }
    const ck = e.target.closest('[data-colk]');
    if (ck) {
      setColSel(+ck.dataset.colk);
      renderStats();
      const n = document.querySelector(`[data-colk="${ck.dataset.colk}"]`);
      if (n) n.focus({preventScroll: true});
      return;
    }
    const m = e.target.closest('[data-ym]');
    if (m) {
      const k = +m.dataset.ym;
      planReset();
      if (k < curK()) V.showPast = true;
      view.y = Math.floor(k / 12);
      view.m = (k % 12) + 1;
      showMonth();
      return;
    }
    const b = e.target.closest('[data-bid]');
    if (b) goBook(b.dataset.bid);
  });
  $('#vser').addEventListener('click', e => {
    const r = e.target.closest('[data-rsub]');
    if (r) {
      serSub = +r.dataset.rsub;
      renderSeries();
      return;
    }
    const s = e.target.closest('[data-ser]');
    if (s) showInPlan(s.dataset.ser);
  });
  $('#nextb').addEventListener('click', () => {
    const id = $('#nextb').dataset.id;
    if (!id) return;
    if (V.tab !== 'plan' || V.filter !== 'all' || V.query) {
      V.tab = 'plan';
      V.filter = 'all';
      V.query = '';
      $('#q').value = '';
      for (const x of document.querySelectorAll('#chips [data-f]'))
        x.setAttribute('aria-pressed', x.dataset.f === 'all');
      setTab();
      render();
    }
    requestAnimationFrame(() => {
      const r = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
      if (!r) return;
      r.scrollIntoView({block: 'center', behavior: 'smooth'});
      r.classList.remove('pop');
      void r.offsetWidth;
      r.classList.add('pop');
    });
  });
}

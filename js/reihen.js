/* Hörplan – reihen */
import {serState} from './grundlagen.js';
import {closeSheet2, openSheet2} from './fenster.js';
import {change} from './speichern.js';
import {toWish} from './merkliste.js';
import {isWish} from './grundlagen.js';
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
      wish = bs.filter(isWish),
      run = bs.filter(b => (b.status === 'run' || b.status === 'pause') && !isWish(b)),
      st = serState(k);
    const nums = bs.map(serNum).filter(n => n >= 1),
      ints = new Set(nums.map(Math.floor)),
      gaps = [];
    if (nums.length >= 2) {
      for (let i = Math.min(...ints); i <= Math.max(...ints); i++) if (!ints.has(i)) gaps.push(i);
    }
    const nextB =
      run[0] ||
      open.slice().sort((a, b) => (serNum(a) || 0) - (serNum(b) || 0) || kOf(a) - kOf(b) || a.order - b.order)[0] ||
      wish.slice().sort((a, b) => (serNum(a) || 0) - (serNum(b) || 0) || a.order - b.order)[0] ||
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
      wish: wish.length,
      st,
      gaps: st ? [] : gaps,
      nextB: st ? null : nextB,
      seq: st ? 0 : seq,
      lastDone,
      /* 0 laufend · 1 geplant · 2 pausiert · 3 abgeschlossen (alles gehört oder beendet) */
      grp:
        st === 'end' || (open.length === 0 && wish.length === 0)
          ? 3
          : st === 'pause'
            ? 2
            : done > 0 || run.length
              ? 0
              : 1
    });
  }
  return out.sort(
    (a, b) =>
      a.grp - b.grp ||
      (a.grp < 2 && a.nextB && b.nextB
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
  const sh = s.st
    ? s.st === 'pause'
      ? 'pausiert'
      : 'beendet'
    : nb
      ? isWish(nb)
        ? 'Merkliste'
        : `${nb.status === 'run' ? 'läuft' : 'weiter'} ${MS[nb.month - 1]} ${String(nb.year).slice(2)}`
      : s.lastDone
        ? 'fertig ' + s.lastDone.slice(5, 7) + '/' + s.lastDone.slice(2, 4)
        : '';
  return `<details class="srow"><summary><span class="sn">${esc(s.k)}${warn.length ? ' <span class="w2" aria-label="mit Hinweis">!</span>' : ''}</span><span class="t"><i style="width:${pct}%"></i></span><span class="ss">${s.done}/${s.total}${sh ? ' · ' + sh : ''}</span></summary>
  <div class="sd"><span class="meta">${s.done} von ${s.total} gehört${s.open ? ` · noch ${hrs(s.rem)}` : ''}${s.wish ? ` · ${s.wish} auf der Merkliste` : ''} · ${s.owned} von ${s.total} vorhanden</span>
  ${nb ? `<span class="nx">${nb.status === 'run' ? 'Läuft' : 'Als Nächstes'}: <b>${n >= 0 && !isNaN(n) ? 'Band ' + String(n).replace('.', ',') + ' – ' : ''}${esc(nb.title)}</b> · ${isWish(nb) ? 'auf der Merkliste' : MN[nb.month - 1] + ' ' + nb.year}</span>` : ''}
  ${s.st ? `<span class="meta">${s.st === 'pause' ? 'Reihe pausiert – keine Hinweise und kein „Als Nächstes“.' : 'Reihe beendet – keine Hinweise mehr.'}</span>` : ''}
  ${warn.length ? `<span class="meta w2">${warn.join(' · ')}</span>` : ''}
  <div class="acts"><button class="lnk" data-ser="${esc(s.k)}">Reihe im Plan zeigen</button>${
    s.st
      ? `<button class="lnk" data-sst="" data-sk="${esc(s.k)}">${s.st === 'pause' ? 'Fortsetzen' : 'Wieder aufnehmen'}</button>`
      : s.open + s.wish
        ? `<button class="lnk" data-sst="pause" data-sk="${esc(s.k)}">Pausieren</button><button class="lnk" data-sst="end" data-sk="${esc(s.k)}">Beenden</button>`
        : ''
  }</div></div></details>`;
}
export function renderSeries() {
  const L = seriesList(),
    G = [0, 1, 2, 3].map(g => L.filter(s => s.grp === g));
  if (serSub === null || serSub > 3) serSub = G[0].length ? 0 : G[1].length ? 1 : 3;
  const warns = L.filter(s => s.gaps.length || s.seq).length,
    names = ['Laufend', 'Geplant', 'Pausiert', 'Abgeschlossen'];
  $('#vser').innerHTML =
    `<h2>Reihen</h2><p class="meta">${L.length} Reihen${warns ? ` · <span class="w2">${warns} mit Hinweis (!)</span>` : ''}. Antippen klappt eine Reihe auf.</p>
  ${
    L.length
      ? `<div class="asub" role="tablist">${names.map((t, i) => (i === 2 && !G[2].length && serSub !== 2 ? '' : `<button role="tab" aria-selected="${serSub === i}" class="${serSub === i ? 'on' : ''}" data-rsub="${i}">${t} ${G[i].length}</button>`)).join('')}</div>
  ${G[serSub].length ? G[serSub].map(serRow).join('') : '<p class="meta">Keine Reihen in dieser Gruppe.</p>'}`
      : '<p class="meta">Noch keine Reihen. Trage beim Bearbeiten eines Buchs eine Reihe mit Bandnummer ein, z. B. „Sturmlicht-Chroniken 3“.</p>'
  }`;
}

/* ---------- Reihe pausieren / beenden ---------- */
export let serPend = null;
/* noch nicht begonnene, eingeplante Bände einer Reihe */
export const serPlanned = k => S.books.filter(b => serKey(b) === k && b.status === 'open' && !isWish(b) && !b.reOf);
export function serAsk(k, st) {
  const P = serPlanned(k);
  if (!st || !P.length) {
    serSet(k, st, 'keep');
    return;
  }
  serPend = {k, st};
  openSheet2(`<h3>„${esc(k)}“ ${st === 'pause' ? 'pausieren' : 'beenden'}</h3>
  <p class="meta">${P.length === 1 ? 'Ein Band ist' : P.length + ' Bände sind'} noch eingeplant (${esc(
    P.map(b => b.title)
      .slice(0, 3)
      .join(', ')
  )}${P.length > 3 ? ' …' : ''}). Was soll damit passieren?</p>
  <div class="acts col"><button class="btn pri" data-ssa="wish">🔖 Auf die Merkliste</button><button class="btn" data-ssa="keep">Im Plan lassen</button><button class="btn del" data-ssa="del">Aus dem Plan löschen</button><button class="btn" data-close>Abbrechen</button></div>`);
}
export function serSet(k, st, what) {
  const P = serPlanned(k);
  change(
    () => {
      S.serSt[k] = {st: st || '', t: Date.now()};
      V.setDirty = true;
      if (st && what === 'wish') for (const b of P) toWish(b);
      if (st && what === 'del') {
        const ids = new Set(P.map(b => b.id));
        S.books = S.books.filter(b => !ids.has(b.id));
      }
    },
    `Reihe „${k}“ ${!st ? 'wieder aktiv' : st === 'pause' ? 'pausiert' : 'beendet'}${st && what === 'wish' ? ' · Bände auf der Merkliste' : st && what === 'del' ? ' · Bände gelöscht' : ''}`
  );
}

/* ---------- Als Nächstes ---------- */
export function nextUp() {
  return (
    S.books.filter(b => b.status === 'open' && !isWish(b)).sort((a, b) => kOf(a) - kOf(b) || a.order - b.order)[0] ||
    null
  );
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
    const st = e.target.closest('[data-sst]');
    if (st) {
      serAsk(st.dataset.sk, st.dataset.sst);
      return;
    }
    const s = e.target.closest('[data-ser]');
    if (s) showInPlan(s.dataset.ser);
  });
  $('#sh2').addEventListener('click', e => {
    const a = e.target.closest('[data-ssa]');
    if (!a || !serPend) return;
    const {k, st} = serPend;
    serPend = null;
    closeSheet2();
    serSet(k, st, a.dataset.ssa);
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

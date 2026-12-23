/* Hörplan – merkliste: Bücher ohne Monat („irgendwann hören“).
   Sie liegen im Platzhalter-Monat WK, sind fest (pinned) und zählen nirgends als geplant. */
import {glLists, gotHTML, isGot, thankShare} from './wunsch.js';
import {giftOrdered, glDup, glNone} from './wunsch.js';
import {fdate, qHit} from './grundlagen.js';
import {covImg} from './cover.js';
import {giftDetails} from './wunsch.js';
import {giftList, giftShare, giftWhere} from './wunsch.js';
import {V} from './zustand.js';
import {
  $,
  MN,
  S,
  SRC,
  WM,
  WY,
  curK,
  dimK,
  esc,
  facK,
  find,
  hm,
  hrs,
  isOpen,
  isWish,
  kOf,
  rem,
  sum,
  wishList
} from './grundlagen.js';
import {change} from './speichern.js';
import {ask, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {openSheet} from './bearbeiten.js';
import {mLabel} from './ansichten.js';
import {paceDay} from './tempo.js';

/* ---------- Verschieben ---------- */
export const wishEnd = () => {
  const o = wishList().map(b => b.order);
  return (o.length ? Math.max(...o) : 0) + 1000;
};
export function toWish(b) {
  b.year = WY;
  b.month = WM;
  b.order = wishEnd();
  b.pinned = true;
}
export function fromWish(b, k) {
  const y = Math.floor(k / 12),
    m = (k % 12) + 1,
    o = S.books.filter(x => x.year === y && x.month === m && x !== b).map(x => x.order);
  b.year = y;
  b.month = m;
  b.order = (o.length ? Math.max(...o) : 0) + 1000;
  b.pinned = false;
}
/* Bücher, die ab Monat k noch nicht begonnen sind (laufende, pausierte und gehörte bleiben) */
export const wishMovable = k =>
  S.books
    .filter(b => !isWish(b) && kOf(b) >= k && b.status === 'open' && !b.heard)
    .sort((a, b) => kOf(a) - kOf(b) || a.order - b.order);

/* Vorschlag für „Einplanen“: erster Monat ab jetzt, in dem das Buch bei deinem Tempo noch Platz hat */
export function wishSuggest(b) {
  const cur = curK(),
    d = paceDay().d || 60,
    t = new Date(),
    need = rem(b);
  for (let k = cur; k < cur + 24; k++) {
    const days = k === cur ? dimK(k) - t.getDate() + 1 : dimK(k),
      cap = d * facK(k) * days,
      used = sum(
        S.books.filter(x => isOpen(x) && kOf(x) === k),
        rem
      );
    if (used + need <= cap * 1.1) return k;
  }
  const ks = S.books.filter(isOpen).map(kOf);
  return ks.length ? Math.max(...ks) : cur;
}

/* ---------- Ansicht ---------- */
export function wishRow(b, i, nogrip) {
  const sc = SRC.find(x => x[0] === b.src),
    sub = [b.author, b.series].filter(Boolean).join(' · ');
  return `<div class="row wrow" data-wid="${esc(b.id)}">${nogrip ? '<span class="grip" aria-hidden="true"></span>' : '<button class="grip" data-wgrip aria-label="Verschieben: ziehen oder Pfeiltaste hoch/runter">⋮⋮</button>'}<span class="wn" aria-hidden="true">${i + 1}</span>${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>${esc(b.title || 'Ohne Titel')}</b><small>${esc(sub)}${sub ? ' · ' : ''}${b.min ? hm(b.min) + ' Std.' : 'Länge fehlt'}${sc ? ` · ${sc[1]}` : ''}${b.src === 'spo' && b.spoT === 'album' ? ' (Album)' : ''}</small></button><button class="btn sm" data-wplan>Einplanen …</button></div>`;
}
/* ---------- Suche (ein Feld für Merkliste, Wünsche und Bekommen) ---------- */
export const WFI = [
  ['all', 'Alle'],
  ['gift', '🎁 Wunsch'],
  ['own', 'Gekauft'],
  ['nown', 'Noch nicht gekauft']
];
const wfOk = b => {
  const f = V.wf || 'all';
  return f === 'all' || (f === 'gift' ? b.gift && !b.owned : f === 'own' ? b.owned : !b.owned);
};
const wqBox = () =>
  `<div class="tools wtools"><input type="search" id="wq" placeholder="Titel, Autor, Sprecher, Reihe suchen" aria-label="Suchen" autocomplete="off" value="${esc(V.wq || '')}"></div>`;
const wCount = (n, all) =>
  `<p class="meta wcnt">${n} von ${all} ${all === 1 ? 'Buch' : 'Büchern'}${V.wq && V.wq.trim() ? ' · <button type="button" class="lnk" data-wqclr>Suche leeren</button>' : ''}</p>`;
export function wishRes() {
  const q = (V.wq || '').trim().toLowerCase();
  if (V.wmode === 'got') return gotHTML(q);
  if (V.wmode === 'gift') {
    const G = giftOrdered(),
      F = G.filter(b => qHit(b, q));
    return `${q ? wCount(F.length, G.length) : ''}${F.length ? `<div class="wl">${F.map(b => `<div class="row wrow" data-wid="${esc(b.id)}"><span class="wn" aria-hidden="true">${G.indexOf(b) + 1}</span>${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>🎁 ${esc(b.title || 'Ohne Titel')}</b><small>${esc([b.author, ...giftDetails(b, {len: true}).filter(x => !/^(Audible|Spotify)$/.test(x)), giftWhere(b)].filter(Boolean).join(' · '))}</small></button></div>`).join('')}</div>` : '<p class="meta">Keine Treffer.</p>'}`;
  }
  const L = wishList(),
    filt = !!q || (V.wf || 'all') !== 'all',
    F = L.filter(b => wfOk(b) && qHit(b, q));
  return `${filt ? wCount(F.length, L.length) : ''}${F.length ? `<div class="wl" id="wlist">${F.map(b => wishRow(b, L.indexOf(b), filt)).join('')}</div>` : '<p class="meta">Keine Treffer.</p>'}`;
}
export function renderWish() {
  const el = $('#vwish');
  if (!el) return;
  const L = wishList(),
    tot = sum(L, b => b.min),
    d = paceDay().d || 60,
    mo = tot / (d * 30.44);
  const cur = curK(),
    G = giftOrdered();
  const nGot = S.books.filter(isGot).length;
  const seg = `<div class="seg" id="wmode"><button type="button" class="chip" data-wm="list" aria-pressed="${V.wmode !== 'gift' && V.wmode !== 'got'}">Merkliste</button><button type="button" class="chip" data-wm="gift" aria-pressed="${V.wmode === 'gift'}">🎁 Wünsche (${G.length})</button><button type="button" class="chip" data-wm="got" aria-pressed="${V.wmode === 'got'}">💝 Bekommen${nGot ? ` (${nGot})` : ''}</button></div>`;
  if (V.wmode === 'got') {
    el.innerHTML = `<h2>Bekommen</h2>${seg}${S.books.some(isGot) ? wqBox() : ''}<div id="wres">${wishRes()}</div>`;
    return;
  }
  if (V.wmode === 'gift') {
    el.innerHTML = `<h2>Wunschliste</h2>${seg}
    <p class="meta">${G.length ? `${G.length} ${G.length === 1 ? 'Buch' : 'Bücher'}, die du dir wünschst – aus der Merkliste und aus dem Plan.` : 'Noch keine Wünsche. Im Buch „🎁 Auf meiner Wunschliste“ anhaken – das geht bei jedem Buch, das du noch nicht hast.'}</p>
    ${
      G.length
        ? `<div class="acts"><button class="btn pri" id="gopen">${glLists().length ? 'Wunschliste teilen' : 'Liste anlegen und teilen'}</button></div>
    <details class="bcd glov"${glLists().length ? ' open' : ''}><summary><span class="bcn">Deine Listen</span><span class="meta">${glLists().length}</span></summary>
    ${glLists().length ? '' : '<p class="meta">Noch keine Liste. Lege für jede Person oder Runde eine an – steht ein Buch schon auf einer verschickten Liste, warnt die App.</p>'}
    <ul class="dl">${glLists()
      .map(([k, l]) => {
        const nd = glDup(k).length;
        return `<li><span><b>${esc(l.n)}</b><small class="meta"> · ${giftList(k).length} von ${G.length} Wünschen · ${l.sh ? 'verschickt am ' + fdate(l.sh) : 'noch nicht verschickt'}${nd ? ` · <span class="w2">⚠ ${nd} doppelt</span>` : ''}</small></span><button type="button" class="lnk" data-glopen="${k}">Ansehen und teilen ›</button></li>`;
      })
      .join(
        ''
      )}</ul>${glLists().length && glNone().length ? `<p class="meta">${glNone().length} ${glNone().length === 1 ? 'Wunsch steht' : 'Wünsche stehen'} noch auf keiner Liste.</p>` : ''}
    <div class="acts"><button type="button" class="btn sm" data-glopen="__new">＋ Neue Liste</button></div></details>
    ${wqBox()}<div id="wres">${wishRes()}</div>`
        : ''
    }`;
    return;
  }
  el.innerHTML = `<h2>Merkliste</h2>${seg}
  <p class="meta">${L.length ? `${L.length} ${L.length === 1 ? 'Buch' : 'Bücher'} · ${hrs(tot)} · bei deinem Tempo etwa ${mo < 1 ? 'ein Monat oder weniger' : mo.toLocaleString('de-DE', {maximumFractionDigits: 1}) + ' Monate'}` : 'Bücher, die du irgendwann hören möchtest – ohne festen Monat. Sie zählen nicht im Plan, in der Statistik und bei den Erfolgen.'}</p>
  <div class="acts"><button class="btn pri" id="wadd">＋ Buch auf die Merkliste</button></div>
  ${L.length ? `${wqBox()}<div class="chips" id="wfi">${WFI.map(([k, t]) => `<button class="chip" data-wf="${k}" aria-pressed="${k === (V.wf || 'all')}">${t}</button>`).join('')}</div><div id="wres">${wishRes()}</div><p class="meta">Oben steht, was du am liebsten als Nächstes hören möchtest. „Lücken füllen“ beim Umplanen nimmt Bücher von oben.</p>` : ''}
  <details class="bcd"><summary><span class="bcn">Bücher aus dem Plan hierher verschieben</span></summary>
  <p class="meta">Alle noch nicht begonnenen Bücher ab dem gewählten Monat kommen auf die Merkliste – in ihrer bisherigen Reihenfolge. Laufende, pausierte und gehörte Bücher bleiben im Plan.</p>
  <div class="g2"><div><label class="f" for="wfrom">Ab</label><select id="wfrom" class="sel">${Array.from(
    {length: 36},
    (_, i) => cur + 1 + i
  )
    .map(k => `<option value="${k}">${mLabel(k)}</option>`)
    .join(
      ''
    )}</select></div><div><span class="f">&nbsp;</span><button class="btn" id="wmove">Verschieben</button></div></div></details>`;
}

export function wishPlanSheet(b) {
  sheetOnly('');
  const cur = curK(),
    sg = wishSuggest(b);
  V.wplan = b.id;
  openSheet2(`<h3>„${esc(b.title)}“ einplanen</h3>
  <label class="f" for="wpk">Monat</label><select id="wpk" class="sel">${Array.from({length: 36}, (_, i) => cur + i)
    .map(k => `<option value="${k}"${k === sg ? ' selected' : ''}>${MN[k % 12]} ${Math.floor(k / 12)}</option>`)
    .join('')}</select>
  <p class="meta">Vorgeschlagen ist der erste Monat, in dem das Buch bei deinem Tempo noch Platz hat.</p>
  <div class="acts"><button class="btn pri" id="wpok">Einplanen</button><button class="btn" data-close>Abbrechen</button></div>`);
}

/* ---------- Reihenfolge ändern ---------- */
export function wishMove(id, to) {
  const L = wishList(),
    i = L.findIndex(b => b.id === id);
  if (i < 0 || to < 0 || to >= L.length || to === i) return;
  const [b] = L.splice(i, 1);
  L.splice(to, 0, b);
  change(
    () => L.forEach((x, j) => (x.order = (j + 1) * 1000)),
    () => `„${b.title}“ jetzt Platz ${to + 1} von ${L.length} auf der Merkliste`
  );
}

export function init() {
  const el = $('#vwish');
  el.addEventListener('input', e => {
    if (e.target.id !== 'wq') return;
    V.wq = e.target.value;
    $('#wres').innerHTML = wishRes();
  });
  el.addEventListener('click', async e => {
    const wf = e.target.closest('[data-wf]');
    if (wf) {
      V.wf = wf.dataset.wf;
      for (const x of el.querySelectorAll('#wfi [data-wf]')) x.setAttribute('aria-pressed', x === wf);
      $('#wres').innerHTML = wishRes();
      return;
    }
    if (e.target.closest('[data-wqclr]')) {
      V.wq = '';
      $('#wq').value = '';
      $('#wres').innerHTML = wishRes();
      return;
    }
    const wm = e.target.closest('[data-wm]');
    if (wm) {
      V.wmode = wm.dataset.wm;
      renderWish();
      return;
    }
    const gy = e.target.closest('[data-gy]');
    if (gy) {
      V.gotY = +gy.dataset.gy;
      renderWish();
      return;
    }
    const gt = e.target.closest('[data-gthank]');
    if (gt) {
      thankShare(gt.dataset.gthank);
      return;
    }
    if (e.target.id === 'gopen') {
      giftShare();
      return;
    }
    const gl = e.target.closest('[data-glopen]');
    if (gl) {
      giftShare(gl.dataset.glopen);
      return;
    }
    if (e.target.id === 'wadd') {
      openSheet(null, {year: WY, month: WM});
      return;
    }
    if (e.target.id === 'wmove') {
      const k = +$('#wfrom').value,
        L = wishMovable(k);
      if (!L.length) {
        toast(`Ab ${mLabel(k)} gibt es keine noch nicht begonnenen Bücher`);
        return;
      }
      if (
        !(await ask(
          'Auf die Merkliste verschieben?',
          `${L.length} ${L.length === 1 ? 'Buch' : 'Bücher'} ab ${mLabel(k)} (${hrs(sum(L, b => b.min))}) kommen auf die Merkliste. Mit ↶ kannst du das rückgängig machen.`,
          'Verschieben'
        ))
      )
        return;
      change(() => L.forEach(toWish), `${L.length} ${L.length === 1 ? 'Buch' : 'Bücher'} auf der Merkliste`);
      return;
    }
    const row = e.target.closest('[data-wid]');
    if (!row) return;
    const b = find(row.dataset.wid);
    if (!b) return;
    if (e.target.closest('[data-wplan]')) wishPlanSheet(b);
    else if (e.target.closest('[data-wopen]')) openSheet(b.id);
  });
  $('#sh2').addEventListener('click', e => {
    if (e.target.id !== 'wpok' || !V.wplan) return;
    const b = find(V.wplan),
      k = +$('#wpk').value;
    V.wplan = null;
    closeSheet2();
    if (!b) return;
    change(() => fromWish(b, k), `„${b.title}“ eingeplant im ${MN[k % 12]} ${Math.floor(k / 12)}`);
  });
  /* Pfeiltasten auf dem Griff */
  el.addEventListener('keydown', e => {
    const g = e.target.closest('[data-wgrip]');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const id = g.closest('[data-wid]').dataset.wid,
      i = wishList().findIndex(b => b.id === id);
    wishMove(id, i + (e.key === 'ArrowUp' ? -1 : 1));
    requestAnimationFrame(() => {
      const n = document.querySelector(`[data-wid="${CSS.escape(id)}"] [data-wgrip]`);
      if (n) n.focus();
    });
  });
  /* Ziehen am Griff */
  let dr = null;
  el.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-wgrip]');
    if (!g) return;
    e.preventDefault();
    const row = g.closest('[data-wid]');
    dr = {id: row.dataset.wid, row, y0: e.clientY, pid: e.pointerId, to: null};
    try {
      g.setPointerCapture(e.pointerId);
    } catch (x) {}
    row.classList.add('dragging');
  });
  el.addEventListener('pointermove', e => {
    if (!dr || e.pointerId !== dr.pid) return;
    dr.row.style.transform = `translateY(${e.clientY - dr.y0}px)`;
    const rows = [...el.querySelectorAll('[data-wid]')].filter(r => r !== dr.row);
    let to = rows.length;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i].getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) {
        to = i;
        break;
      }
    }
    dr.to = to;
  });
  const end = e => {
    if (!dr || e.pointerId !== dr.pid) return;
    const {id, row, to} = dr;
    dr = null;
    row.classList.remove('dragging');
    row.style.transform = '';
    if (to != null) wishMove(id, to);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

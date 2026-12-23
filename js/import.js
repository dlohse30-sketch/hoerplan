/* Hörplan – import */
import {rem} from './grundlagen.js';
import {toWish} from './merkliste.js';
import {covCut, covOf, covPick, covSet} from './cover.js';
import {isOpenW} from './grundlagen.js';
import {V} from './zustand.js';
import {parseBooksText} from './text.js';
import {OCR_MAX, ocrBooks} from './ocr.js';
import {
  $,
  S,
  curK,
  endOrder,
  esc,
  find,
  findDup,
  hm,
  isEst,
  isOpen,
  kOf,
  mk,
  preferOpen,
  srcName,
  str,
  today
} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {colApply, colByTitle, colIdOf, colKids, colNext, colOwned, colPos, colTot, colWhere} from './sammelband.js';
/* ---------- Import per Screenshot ---------- */

export const norm = x =>
  String(x || '')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/g, ' ')
    .trim();
export async function runImport(files) {
  if (!files.length) return;
  const pics = [...files].slice(0, OCR_MAX);
  openSheet2(
    `<h3>Screenshot wird gelesen</h3><p><span class="spin"></span>Texterkennung liest ${pics.length === 1 ? 'den Screenshot' : pics.length + ' Screenshots'} … Beim ersten Mal werden die Sprachdaten geladen, das kann etwas dauern.</p><div class="acts"><button class="btn" data-close id="impstop">Abbrechen</button></div>`
  );
  const ctl = new AbortController();
  $('#impstop').onclick = () => ctl.abort();
  let items;
  try {
    items = await ocrBooks(pics, ctl.signal);
  } catch (e) {
    if (e && e.code === 'cancelled') {
      closeSheet2();
      return;
    }
    openSheet2(
      `<h3>Import nicht möglich</h3><p>Der Screenshot konnte nicht gelesen werden. Bitte noch einmal versuchen oder „Text einfügen“ nutzen.</p><div class="acts"><button class="btn" data-close>Schließen</button></div>`
    );
    return;
  }
  buildImport(items);
}
export function buildImport(items) {
  const rows = [],
    seen = new Set();
  /* Restzeit aus einer Player-Leiste ohne lesbaren Titel: fragen, zu welchem laufenden Buch sie gehört */
  for (const it of items)
    if (it && Number.isFinite(+it.playerRem) && !rows.some(r => r.kind === 'pr'))
      rows.push({
        kind: 'pr',
        rem: Math.max(0, Math.round(+it.playerRem)),
        d: [],
        title: 'Restzeit aus der Player-Leiste'
      });
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const title = str(it.title).trim();
    if (!title) continue;
    {
      const cid = colIdOf(it.matchId) || (!it.matchId || !find(String(it.matchId)) ? colByTitle(title) : null);
      if (cid && colKids(cid).length) {
        if (seen.has('col:' + cid)) continue;
        seen.add('col:' + cid);
        const k = colKids(cid),
          f = k[0],
          R =
            Number.isFinite(+it.remainingMin) && it.remainingMin !== null
              ? Math.max(0, Math.round(+it.remainingMin))
              : null,
          d = [];
        let pos = null;
        if (it.finished === true && k.some(x => x.status !== 'done')) {
          pos = colTot(cid);
          d.push('alle Bücher als gehört abhaken');
        } else if (R !== null) {
          const p0 = Math.max(0, colTot(cid) - R);
          if (Math.abs(p0 - colPos(cid)) > 1) {
            pos = p0;
            const w = colWhere(cid, R);
            d.push(`Fortschritt: Buch ${w.b.ci} von ${k.length} („${w.b.title}“)`);
          }
        }
        const own = typeof it.owned === 'boolean' && it.owned && !k.some(x => x.owned);
        if (own) d.push('als vorhanden markieren');
        rows.push({kind: d.length ? 'col' : 'same', cid, pos, own, d, title: f.ct + ' (Sammelband)'});
        continue;
      }
    }
    let b = it.matchId && find(String(it.matchId));
    if (!b) {
      const n = norm(title);
      b = S.books.find(x => norm(x.title) === n && isOpenW(x)) || S.books.find(x => norm(x.title) === n);
    }
    if (!b) b = findDup({title, author: str(it.author), series: str(it.series)});
    b = preferOpen(b);
    if (b && seen.has(b.id)) continue;
    if (b) seen.add(b.id);
    const L = Number.isFinite(+it.lengthMin) && +it.lengthMin > 0 ? Math.round(+it.lengthMin) : null;
    const R =
      Number.isFinite(+it.remainingMin) && it.remainingMin !== null ? Math.max(0, Math.round(+it.remainingMin)) : null;
    const fin = it.finished === true,
      own = typeof it.owned === 'boolean' ? it.owned : null;
    if (b) {
      const p = {},
        d = [];
      if (L && (isEst(b.note) || !b.min || Math.abs(b.min - L) > 3)) {
        p.min = L;
        d.push(`Länge ${hm(b.min)} → ${hm(L)}`);
        if (isEst(b.note)) p.note = '';
      }
      const tot = p.min ?? b.min;
      if (fin && b.status !== 'done') {
        p.status = 'done';
        p.heard = tot;
        p.done = today();
        p.upd = today();
        d.push('als gehört abhaken');
      } else if (R !== null && b.status !== 'done') {
        const h = Math.max(0, tot - R);
        if (Math.abs(h - b.heard) > 1) {
          p.heard = h;
          p.upd = today();
          p.status = h >= tot ? 'done' : h > 0 ? 'run' : 'open';
          if (p.status === 'done') p.done = today();
          d.push(`Fortschritt: noch ${hm(Math.min(R, tot))} Std.`);
        }
      }
      if (own !== null && own !== b.owned) {
        p.owned = own;
        d.push(own ? 'als vorhanden markieren' : 'nicht mehr als vorhanden markieren');
      }
      if (it.narrator && !b.narrator) {
        p.narrator = str(it.narrator);
        d.push('Sprecher: ' + p.narrator);
      }
      if (it.series && !b.series) {
        p.series = str(it.series);
        d.push('Reihe: ' + p.series);
      }
      {
        const a = it.app === 'spotify' ? 'spo' : it.app === 'audible' ? 'aud' : '';
        if (a && a !== b.src) {
          p.src = a;
          d.push('Quelle: ' + srcName(a));
        }
      }
      if (it.cov && !covOf(b.id)) d.push('Cover');
      rows.push({
        kind: d.length ? 'upd' : 'same',
        b,
        p,
        d,
        title: b.title,
        cov: it.cov && !covOf(b.id) ? it.cov : null
      });
    } else {
      const n = {
        title,
        author: str(it.author),
        narrator: str(it.narrator),
        series: str(it.series),
        min: L || 0,
        owned: !!own,
        note: L ? '' : 'Länge fehlt',
        src: it.app === 'spotify' ? 'spo' : it.app === 'audible' ? 'aud' : S.defSrc
      };
      if (n.src === 'spo' && it.album) n.spoT = 'album';
      if (fin) {
        n.status = 'done';
        n.heard = n.min;
        n.done = today();
      } else if (R !== null && L) {
        n.heard = Math.max(0, L - R);
        n.status = n.heard > 0 ? 'run' : 'open';
        n.upd = today();
      }
      rows.push({
        kind: 'new',
        n,
        d: [
          [str(it.author), L ? hm(L) + ' Std.' : 'Länge unbekannt', fin ? 'gehört' : own ? 'vorhanden' : '']
            .filter(Boolean)
            .join(' · ')
        ],
        title,
        cov: it.cov || null
      });
    }
  }
  sheetOnly('imp');
  V.imp = {rows};
  const act = rows.filter(r => r.kind !== 'same'),
    same = rows.length - act.length;
  if (!rows.length) {
    openSheet2(
      `<h3>Nichts erkannt</h3><p>Auf dem Screenshot wurde kein Hörbuch gefunden.</p><p class="meta">Am besten klappt es mit der Detailseite eines Buchs (Titel, „Hörbuch · 30h 6m“, Von / Gesprochen von) oder mit der Bibliotheksliste. Im Vollbild-Player steht der Titel oft nur auf dem Cover – den erkennt die App nur, wenn das Buch schon im Plan ist.</p>${window.lastOcrText ? `<details class="bcd"><summary><span class="bcn">Erkannter Text anzeigen</span></summary><pre class="ocrt">${esc(window.lastOcrText.trim().slice(0, 3000))}</pre></details>` : ''}<div class="acts"><button class="btn" data-close>Schließen</button></div>`
    );
    return;
  }
  const li = rows
    .map((r, i) =>
      r.kind === 'pr'
        ? `<li class="prq"><input type="checkbox" checked data-i="${i}" class="hide" aria-hidden="true"><span><b><span class="k">fragen</span>Restzeit aus der Player-Leiste</b><span class="meta">${hm(r.rem)} Std. verbleibend – der Titel in der Leiste war nicht lesbar. Zu welchem Buch gehört sie?</span><select class="sel" data-pr="${i}" aria-label="Buch für die Restzeit"><option value="">– keinem Buch zuordnen –</option>${prCands()
            .map(
              b =>
                `<option value="${esc(b.id)}">${esc(b.title)}${b.status === 'pause' ? ' (pausiert)' : ''} · noch ${hm(rem(b))} Std.</option>`
            )
            .join('')}</select></span></li>`
        : r.kind === 'same'
          ? ''
          : `<li><input type="checkbox" checked data-i="${i}" aria-label="Übernehmen"><span><b><span class="k${r.kind === 'new' ? ' n' : ''}">${r.kind === 'new' ? 'neu' : 'ändern'}</span>${esc(r.title)}</b><span class="meta">${r.d.map(esc).join(' · ')}</span>${r.kind === 'new' ? `<label class="colchk"><input type="checkbox" data-col="${i}"> Sammelband – aufteilen</label>` : ''}${r.cov ? covPick(i, r.cov) : ''}</span></li>`
    )
    .join('');
  const hasNew = rows.some(r => r.kind === 'new' && r.n.status !== 'done');
  openSheet2(`<h3>Vorschau</h3><p class="meta">${rows.filter(r => r.kind !== 'pr').length} Bücher erkannt${same ? `, ${same} davon schon aktuell` : ''}. Prüfe die Liste und übernimm, was stimmt.</p>
  ${act.length ? `<ul class="chg">${li}</ul>` : '<p>Alles ist schon auf dem neuesten Stand.</p>'}
  ${hasNew ? `<label class="f" for="impwhere">Neue Bücher einplanen</label><select id="impwhere" class="sel"><option value="end">am Ende des Plans</option><option value="cur">im aktuellen Monat</option><option value="wish">🔖 auf die Merkliste</option></select><p class="meta hide" id="impwn">Begonnene und gehörte Bücher kommen trotzdem in den Plan.</p>` : ''}
  <div class="acts">${act.length ? '<button class="btn pri" id="impgo">Übernehmen</button>' : ''}<button class="btn" data-close>${act.length ? 'Abbrechen' : 'Schließen'}</button></div>`);
  if (act.length) $('#impgo').onclick = applyImport;
  if ($('#impwhere'))
    $('#impwhere').onchange = e =>
      $('#impwn').classList.toggle(
        'hide',
        e.target.value !== 'wish' || !rows.some(r => r.kind === 'new' && (r.n.status !== 'open' || r.n.heard))
      );
}
/* laufende Bücher (zuerst die zuletzt gehörten) als Auswahl für eine Restzeit ohne Titel */
export const prCands = () =>
  S.books
    .filter(b => (b.status === 'run' || b.status === 'pause') && !b.cid && b.min)
    .sort((a, b) => (b.upd || '').localeCompare(a.upd || '') || a.title.localeCompare(b.title, 'de'));
export function applyImport() {
  if (!V.imp) return;
  const on = new Set([...document.querySelectorAll('#sh2 [data-i]')].filter(x => x.checked).map(x => +x.dataset.i));
  const col = new Set(
      [...document.querySelectorAll('#sh2 [data-col]')].filter(x => x.checked).map(x => +x.dataset.col)
    ),
    colIds = [];
  const where = ($('#impwhere') || {}).value || 'end';
  const cur = curK();
  let n = 0;
  /* „Fertig“ im Screenshot sagt nicht, wann gehört wurde: nicht in den Hörkalender (auch nicht Längenkorrekturen gehörter Bücher) */
  V.nolog = new Set(
    V.imp.rows
      .filter(
        (r, i) => on.has(i) && r.kind === 'upd' && (r.p.status === 'done' || (r.p.min != null && r.b.status === 'done'))
      )
      .map(r => r.b.id)
  );
  change(() => {
    V.imp.rows.forEach((r, i) => {
      if (!on.has(i)) return;
      n++;
      if (r.kind === 'pr') {
        const sel = document.querySelector(`#sh2 [data-pr="${i}"]`),
          b = sel && sel.value && find(sel.value);
        if (!b) {
          n--;
          return;
        }
        b.heard = Math.max(0, b.min - r.rem);
        b.status = b.heard >= b.min ? 'done' : b.heard > 0 ? 'run' : 'open';
        if (b.status === 'done') b.done = today();
        b.upd = today();
        return;
      }
      if (r.kind === 'upd') Object.assign(r.b, r.p);
      else if (r.kind === 'col') {
        if (r.pos !== null) colApply(r.cid, r.pos, today());
        if (r.own) {
          const k = colKids(r.cid);
          k[0].owned = true;
          colOwned(k[0]);
        }
      } else if (r.kind === 'new') {
        let k = cur;
        if (r.n.status !== 'done' && where === 'end') {
          const ks = S.books.filter(b => isOpen(b)).map(b => kOf(b));
          k = ks.length ? Math.max(...ks, cur) : cur;
        }
        const y = Math.floor(k / 12),
          m = (k % 12) + 1,
          nb = mk({...r.n, year: y, month: m, order: endOrder(y, m)});
        S.books.push(nb);
        r.bid = nb.id;
        /* Merkliste nur für noch nicht begonnene Bücher */
        if (where === 'wish' && nb.status === 'open' && !nb.heard) toWish(nb);
        if (col.has(i)) colIds.push(nb.id);
      }
    });
  }, '');
  V.nolog = null;
  /* Cover speichern (ausgewählt und angehakt) */
  V.imp.rows.forEach((r, i) => {
    if (!on.has(i) || !r.cov) return;
    const c = document.querySelector(`#sh2 [data-cov="${i}"]`);
    if (!c || !c.checked) return;
    const id = r.kind === 'new' ? r.bid : r.b && r.b.id;
    if (id) covSet(id, covCut(r.cov.img, r.cov.r));
  });
  closeSheet2();
  toast(n ? `${n} ${n === 1 ? 'Änderung' : 'Änderungen'} übernommen` : 'Nichts übernommen', !!n);
  if (colIds.length) {
    V.colQueue = colIds;
    colNext();
  }
}
/* ---------- Text einfügen (z. B. aus Google Lens kopiert) ---------- */
export function openPaste() {
  openSheet2(
    `<h3>Text einfügen</h3><p class="meta">Kopierten Text aus deiner Hörbuch-App hier einfügen. Erkannt werden Titel, „Von …“, Längen wie „15h 28min“ und Restzeiten wie „4h 23min übrig“.</p><textarea class="pastea" id="pastet" placeholder="Text hier einfügen" aria-label="Kopierter Text"></textarea><div class="acts"><button class="btn pri" id="pastego">Auswerten</button><button class="btn" data-close>Abbrechen</button></div>`
  );
}

export function init() {
  document.addEventListener('click', e => {
    if (e.target.id === 'pasteb') {
      openPaste();
      return;
    }
    if (e.target.id === 'pastego') {
      const t = ($('#pastet') || {}).value || '';
      const items = parseBooksText(t, S.books);
      if (!items.length) {
        toast('Im Text wurde kein Buch erkannt');
        return;
      }
      buildImport(items);
    }
  });
}

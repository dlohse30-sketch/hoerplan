/* Hörplan – bearbeiten */
import {covDirtySet, covMerge, covOut} from './cover.js';
import {covCut, covFromFile, covOf, covSet, covSliders} from './cover.js';
import {fdate} from './grundlagen.js';
import {giftDetails, giftList, giftOrdered, glGet, glLists, glNone, glTouch, giftedSheet} from './wunsch.js';
import {speedLog} from './verlauf.js';
import {toWish, wishEnd, wishPlanSheet} from './merkliste.js';
import {WM, WY, isWish, simple, wishList} from './grundlagen.js';
import {V} from './zustand.js';
import {LOCAL_DL} from './geraet.js';
import {
  $,
  MN,
  S,
  SRC,
  ST,
  dupText,
  endOrder,
  esc,
  extraOut,
  find,
  findDup,
  fmt,
  hm,
  inMonth,
  kOf,
  loadExtra,
  loadPace,
  mk,
  paceOut,
  persist,
  spT,
  today,
  uid,
  view,
  ymi
} from './grundlagen.js';
import {ask, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change, saveLocal, schedule, undo} from './speichern.js';
import {goMonth, placeNear, render, renderHero, renderList, showMonth} from './ansichten.js';
import {runImport} from './import.js';
import {openAgain} from './erfolge.js';
import {genreList} from './auswertung.js';
import {openStand, standShot} from './hoerstand.js';
import {colJoin, colKnown, colOwned, openSplit} from './sammelband.js';
/* ---------- Bearbeiten ---------- */
export let draft = null;
export let ins = null;
export function yearRange(y) {
  const t = new Date().getFullYear(),
    ys = S.books.filter(b => !isWish(b)).map(b => b.year);
  if (y === WY) y = t;
  const lo = Math.min(t, y, ...ys),
    hi = Math.max(t + 3, y, ...ys) + 1;
  const a = [];
  for (let i = lo; i <= hi; i++) a.push(i);
  return a;
}
/* Spotify: Hörbuch+ (zählt ins Kontingent), Album (frei) oder gekauft */
export const SPT = [
  ['plus', 'Hörbuch+'],
  ['album', 'Album'],
  ['own', 'Gekauft']
];
export const sptOf = d => (d.owned ? 'own' : d.spoT === 'album' ? 'album' : 'plus');
/* Merkliste gewählt: Quartal und Monat ausgrauen */
export function wishUI() {
  const w = +$('#f_y').value === WY;
  for (const id of ['#f_q', '#f_m']) $(id).disabled = w;
}
export function fillMonths(q, sel) {
  const o = [];
  for (let m = (q - 1) * 3 + 1; m <= q * 3; m++)
    o.push(`<option value="${m}"${m === sel ? ' selected' : ''}>${MN[m - 1]}</option>`);
  $('#f_m').innerHTML = o.join('');
}
export const readHM = (a, b) => Math.max(0, (Math.floor(+$(a).value) || 0) * 60 + (Math.floor(+$(b).value) || 0));
export function paint() {
  for (const c of document.querySelectorAll('#f_st [data-st]'))
    c.setAttribute('aria-pressed', c.dataset.st === draft.status);
  document.querySelectorAll('#f_r button').forEach((b, i) => b.classList.toggle('on', i < draft.rating));
}
export function syncProg(src) {
  const d = draft;
  d.min = readHM('#f_dh', '#f_dm');
  if (src === 'h') d.heard = readHM('#f_hh', '#f_hm');
  if (src === 'r') d.heard = Math.max(0, d.min - readHM('#f_rh', '#f_rm'));
  if (src === 'p') d.heard = Math.round((d.min * $('#f_p').value) / 100);
  d.heard = Math.min(d.heard, d.min);
  if (src && src !== 'd') {
    if (d.heard > 0 && d.heard < d.min && (d.status === 'open' || d.status === 'done')) d.status = 'run';
    if (d.min && d.heard >= d.min && d.status !== 'done') {
      d.status = 'done';
      if (!$('#f_d').value) $('#f_d').value = today();
    }
    if (d.heard === 0 && d.status === 'run') d.status = 'open';
  }
  if (src !== 'h') {
    $('#f_hh').value = Math.floor(d.heard / 60);
    $('#f_hm').value = d.heard % 60;
  }
  if (src !== 'r') {
    const r = d.min - d.heard;
    $('#f_rh').value = Math.floor(r / 60);
    $('#f_rm').value = r % 60;
  }
  if (src !== 'p') $('#f_p').value = d.min ? Math.round((d.heard / d.min) * 100) : 0;
  $('#f_pt').textContent =
    `${d.min ? Math.round((d.heard / d.min) * 100) : 0} % · ${fmt(d.heard)} von ${fmt(d.min)} gehört`;
  paint();
}
export function openSheet(id, preset) {
  V.fcov = null;
  V.fcovD = null;
  const b = id ? find(id) : null;
  draft = b ? {...b} : mk({year: view.y, month: view.m, src: S.defSrc, ...(preset || {})});
  ins = preset && preset.ref ? {ref: preset.ref, after: preset.after} : null;
  const d = draft,
    qn = Math.ceil(d.month / 3);
  $('#shc').innerHTML =
    `<div class="shxw"><button type="button" class="shx" id="f_close" aria-label="Fenster schließen">✕</button></div><h3>${b ? 'Buch bearbeiten' : ins ? (ins.after ? 'Neues Buch danach' : 'Neues Buch davor') : 'Neues Buch'}</h3>
  <div class="fcov">${d.id && covOf(d.id) ? `<img src="${covOf(d.id)}" alt="Cover" class="cv cvl" data-covimg="f">` : '<span class="cv cvl cvn" aria-hidden="true" data-covimg="f">🎧</span>'}<span class="fcb"><span class="btn filebtn sm">Cover aus Screenshot<input type="file" id="f_covf" accept="image/*" aria-label="Screenshot mit Cover wählen"></span>${d.id && covOf(d.id) ? '<button type="button" class="btn sm" id="f_covdel">Cover entfernen</button>' : ''}<button type="button" class="lnk hide" data-covadj="f" id="f_covadj">Ausschnitt anpassen</button></span></div><span class="covs hide" data-covsl="f"></span>
  <label class="f" for="f_t">Titel</label><input type="text" id="f_t" value="${esc(d.title)}" autocomplete="off">
  <div class="g2"><div><label class="f" for="f_a">Autor·in</label><input type="text" id="f_a" value="${esc(d.author)}" autocomplete="off"></div><!--mv--><div><label class="f" for="f_n">Sprecher·in</label><input type="text" id="f_n" value="${esc(d.narrator)}" autocomplete="off"></div><!--/mv--></div>
  <!--mv--><label class="f" for="f_s">Reihe</label><input type="text" id="f_s" value="${esc(d.series)}" placeholder="z. B. Sturmlicht-Chroniken 3" autocomplete="off">
  <label class="f" for="f_g">Genre</label><input type="text" id="f_g" list="f_gl" value="${esc(d.genre)}" autocomplete="off"><datalist id="f_gl">${genreList()
    .map(g => `<option value="${esc(g)}">`)
    .join('')}</datalist><!--/mv-->
  <span class="lbl">Länge</span><div class="hm"><input type="number" id="f_dh" min="0" inputmode="numeric" aria-label="Länge Stunden" value="${Math.floor(d.min / 60)}"> Std. <input type="number" id="f_dm" min="0" max="59" inputmode="numeric" aria-label="Länge Minuten" value="${d.min % 60}"> Min.</div>
  <div class="g3"><div><label class="f" for="f_y">Jahr</label><select id="f_y">${yearRange(d.year)
    .map(y => `<option${y === d.year ? ' selected' : ''}>${y}</option>`)
    .join(
      ''
    )}<option value="${WY}"${d.year === WY ? ' selected' : ''}>🔖 Merkliste</option></select></div><div><label class="f" for="f_q">Quartal</label><select id="f_q">${[1, 2, 3, 4].map(q => `<option value="${q}"${q === qn ? ' selected' : ''}>Q${q}</option>`).join('')}</select></div><div><label class="f" for="f_m">Monat</label><select id="f_m"></select></div></div>
  <span class="lbl">Status</span><div class="seg" id="f_st">${ST.map(([k, l]) => `<button type="button" class="chip" data-st="${k}">${l}</button>`).join('')}</div>
  <!--mv--><span class="lbl">Fortschritt</span>
  <div class="g2"><div><span class="meta">Gehört (Std. : Min.)</span><div class="hm"><input type="number" id="f_hh" min="0" inputmode="numeric" aria-label="Gehört Stunden"> : <input type="number" id="f_hm" min="0" max="59" inputmode="numeric" aria-label="Gehört Minuten"></div></div><div><span class="meta">Restzeit laut Hörbuch-App</span><div class="hm"><input type="number" id="f_rh" min="0" inputmode="numeric" aria-label="Rest Stunden"> : <input type="number" id="f_rm" min="0" max="59" inputmode="numeric" aria-label="Rest Minuten"></div></div></div>
  <input type="range" id="f_p" min="0" max="100" step="1" aria-label="Fortschritt in Prozent"><span class="meta" id="f_pt" aria-live="polite"></span>
  <span class="lbl">Quelle</span><div class="seg" id="f_src">${SRC.map(([k, l]) => `<button type="button" class="chip" data-src="${k}" aria-pressed="${k === d.src}">${l}</button>`).join('')}</div>
  <div id="f_spw"${d.src === 'spo' ? '' : ' class="hide"'}><span class="lbl">Bei Spotify als</span><div class="seg" id="f_spt">${SPT.map(([k, l]) => `<button type="button" class="chip" data-spt="${k}" aria-pressed="${k === sptOf(d)}">${l}</button>`).join('')}</div><p class="meta">Nur Hörbuch+ zählt ins monatliche Spotify-Kontingent.</p></div>
  <label class="chk${d.src === 'spo' ? ' hide' : ''}" id="f_ow"><input type="checkbox" id="f_o"${d.owned ? ' checked' : ''}> Gekauft bzw. in der Bibliothek</label>
  <label class="chk${d.owned ? ' hide' : ''}" id="f_gw"><input type="checkbox" id="f_gift"${d.gift ? ' checked' : ''}> 🎁 Auf meiner Wunschliste</label>
  ${d.giftFrom || d.giftAt ? `<p class="meta">🎁 Geschenk${d.giftFrom ? ' von ' + esc(d.giftFrom) : ''}${d.giftAt ? ', ' + fdate(d.giftAt) : ''}${d.id && find(d.id) ? ` · <button type="button" class="lnk" data-a="gifted">ändern</button> · ${d.thankAt ? `💝 bedankt am ${fdate(d.thankAt)} <button type="button" class="lnk" data-a="thank">zurücknehmen</button>` : '<button type="button" class="lnk" data-a="thank">als bedankt markieren</button>'}` : ''}</p>` : ''}
  <label class="chk"><input type="checkbox" id="f_en"${d.lang === 'en' ? ' checked' : ''}> Englische Ausgabe</label>
  <label class="chk"><input type="checkbox" id="f_pin"${d.pinned ? ' checked' : ''}> Fest in diesem Monat (beim Umplanen nicht verschieben)</label><!--/mv-->
  <span class="lbl">Bewertung</span><div class="stars" id="f_r">${[1, 2, 3, 4, 5].map(i => `<button type="button" aria-label="${i} von 5 Sternen">★</button>`).join('')}</div>
  <!--more--><!--mv--><label class="f" for="f_d">Fertig gehört am</label><input type="date" id="f_d" value="${esc(d.done)}">
  <label class="f" for="f_th">Gedanken / Lieblingsstelle</label><textarea id="f_th" placeholder="Erscheint bei den Highlights (ab 4 Sternen)">${esc(d.thought)}</textarea>
  <label class="f" for="f_x">Notiz</label><textarea id="f_x">${esc(d.note)}</textarea><!--/mv-->
  <div class="acts"><button class="btn pri" id="f_save">Speichern</button><button class="btn" id="f_cancel">Abbrechen</button></div>
  ${
    b
      ? isWish(b)
        ? `<div class="acts sep">${b.gift ? '<button class="btn" data-a="gifted">🎁 Geschenkt bekommen</button>' : ''}<button class="btn pri" data-a="plan">Einplanen …</button><button class="btn del" data-a="del">Löschen</button></div>`
        : `<div class="acts sep">${b.gift ? '<button class="btn pri" data-a="gifted">🎁 Geschenkt bekommen</button>' : ''}${b.status === 'open' && !b.heard ? '<button class="btn" data-a="wish">🔖 Auf die Merkliste</button>' : ''}<button class="btn" data-a="before">+ Neues davor</button><button class="btn" data-a="after">+ Neues danach</button><button class="btn" data-a="up">↑ Nach oben</button><button class="btn" data-a="down">↓ Nach unten</button><button class="btn del" data-a="del">Löschen</button></div>${b.status === 'done' ? '<div class="acts"><button class="btn pri" data-a="again">↻ Nochmal hören</button></div>' : ''}
  ${b.cid ? `<div class="box colinfo"><b>Buch ${b.ci} von ${b.cn}</b> aus dem Sammelband „${esc(b.ct)}“<p class="meta">Die Restzeit aus Audible gilt für den ganzen Band – beim Hörstand „Rest im Sammelband“ wählen. Gekauft wird der Band nur einmal.</p><div class="acts"><button class="btn" data-a="join">Wieder zu einem Hörbuch zusammenfügen</button></div></div>` : b.reOf ? '' : `<div class="acts"><button class="btn" data-a="split">${colKnown(b.title) ? 'Sammelband: in die enthaltenen Bücher aufteilen' : 'Enthält mehrere Bücher? Aufteilen'}</button></div>`}`
      : ''
  }`;
  if (simple()) {
    const sh = $('#shc'),
      mv = [];
    let h = sh.innerHTML.replace(/<!--mv-->([\s\S]*?)<!--\/mv-->/g, (_, x) => (mv.push(x), ''));
    const open = !!(d.narrator || d.series || d.note || d.thought || d.giftFrom || d.heard || d.lang || d.pinned);
    h = h.replace(
      '<!--more-->',
      `<details class="fmore"${open ? ' open' : ''}><summary>Mehr: Sprecher, Reihe, Fortschritt, Quelle, Notiz …</summary>${mv.join('')}</details>`
    );
    sh.innerHTML = h;
  }
  fillMonths(qn, d.month);
  wishUI();
  syncProg();
  $('#ov').classList.remove('hide');
  document.body.style.overflow = 'hidden';
  if (!b) setTimeout(() => $('#f_t').focus(), 60);
}
export function closeSheet() {
  $('#ov').classList.add('hide');
  document.body.style.overflow = '';
  draft = null;
  ins = null;
}
export async function saveSheet() {
  const d = draft;
  d.title = $('#f_t').value.trim();
  if (!d.title) {
    $('#f_t').setAttribute('aria-invalid', 'true');
    $('#f_t').focus();
    return;
  }
  d.author = $('#f_a').value.trim();
  d.narrator = $('#f_n').value.trim();
  d.series = $('#f_s').value.trim();
  d.genre = $('#f_g').value.trim().slice(0, 60);
  syncProg();
  d.year = +$('#f_y').value;
  d.month = d.year === WY ? WM : +$('#f_m').value;
  if (d.year === WY && d.status !== 'open') {
    /* begonnene oder fertige Bücher gehören in einen Monat */
    toast('Auf die Merkliste kommen nur Bücher, die du noch nicht begonnen hast');
    return;
  }
  if (d.src === 'spo') {
    const t = sptOf(d);
    d.owned = t === 'own';
    d.spoT = t === 'album' ? 'album' : '';
  } else d.owned = $('#f_o').checked;
  d.gift = !d.owned && $('#f_gift').checked;
  d.thought = $('#f_th').value.trim();
  if (V.fcovD != null) covSet(d.id, V.fcovD);
  d.lang = $('#f_en').checked ? 'en' : '';
  d.pinned = $('#f_pin').checked;
  d.note = $('#f_x').value.trim();
  d.done = d.status === 'done' || d.status === 'dnf' ? $('#f_d').value : '';
  if (d.status === 'done') d.heard = d.min;
  if (!find(d.id) || find(d.id).heard !== d.heard) d.upd = today();
  const ex = find(d.id),
    c = {...d},
    ii = ins;
  if (!ex) {
    const dup = findDup(c);
    if (dup && !(await ask('Doppelt?', `${dupText(dup)}. Trotzdem ein weiteres Mal anlegen?`, 'Trotzdem anlegen')))
      return;
  }
  change(
    () => {
      if (ex) {
        const moved = ex.year !== c.year || ex.month !== c.month,
          ow = ex.owned !== c.owned;
        Object.assign(ex, c);
        if (moved) ex.order = endOrder(c.year, c.month, ex.id);
        if (ow) colOwned(ex);
      } else {
        const r = ii && find(ii.ref);
        if (r && r.year === c.year && r.month === c.month) placeNear(c, r, ii.after);
        else c.order = endOrder(c.year, c.month);
        S.books.push(mk(c));
      }
    },
    ex ? 'Gespeichert' : `„${c.title}“ hinzugefügt`
  );
  closeSheet();
}
/* Ansage nach dem Verschieben: welches Buch, welcher Platz in welchem Monat (Bildschirmleser lesen die Meldung vor) */
export function moveMsg(b) {
  const mb = inMonth(b.year, b.month);
  return `„${b.title || 'Buch'}“ jetzt Platz ${mb.indexOf(b) + 1} von ${mb.length} im ${MN[b.month - 1]} ${b.year}`;
}
export function moveStep(b, dir) {
  const mb = inMonth(b.year, b.month),
    i = mb.indexOf(b),
    nb = mb[i + dir];
  change(
    () => {
      if (nb) {
        const o = b.order;
        b.order = nb.order;
        nb.order = o;
      } else {
        let k = kOf(b) + dir;
        b.year = Math.floor(k / 12);
        b.month = (k % 12) + 1;
        const o = inMonth(b.year, b.month).map(x => x.order);
        b.order = dir < 0 ? (o.length ? Math.max(...o) : 0) + 1000 : (o.length ? Math.min(...o) : 0) - 1000;
      }
    },
    () => moveMsg(b)
  );
}

/* ---------- Liste: Tippen, Abhaken, Ziehen ---------- */
export let list;

export let drag = null;
export const clearMarks = () => document.querySelectorAll('.db,.da').forEach(x => x.classList.remove('db', 'da'));

export function endDrag(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  const {row, id, tgt, after} = drag;
  drag = null;
  row.classList.remove('dragging');
  row.style.transform = '';
  clearMarks();
  const b = find(id);
  if (!tgt || !b) return;
  if (tgt.classList.contains('add')) {
    const [y, m] = tgt.dataset.ym.split('-').map(Number);
    change(
      () => {
        b.order = endOrder(y, m, b.id);
        b.year = y;
        b.month = m;
      },
      () => moveMsg(b)
    );
  } else {
    const t = find(tgt.dataset.id);
    if (!t || t.id === id) return;
    change(
      () => placeNear(b, t, after),
      () => moveMsg(b)
    );
  }
}

/* ---------- Bedienelemente ---------- */
export function setTab() {
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === V.tab);
  $('#vplan').classList.toggle('hide', V.tab !== 'plan');
  $('#vstats').classList.toggle('hide', V.tab !== 'stats');
  $('#vwish').classList.toggle('hide', V.tab !== 'wish');
  $('#vset').classList.toggle('hide', V.tab !== 'set');
  $('#vser').classList.toggle('hide', V.tab !== 'series');
  $('#vach').classList.toggle('hide', V.tab !== 'ach');
  $('#fab').classList.toggle('hide', V.tab !== 'plan');
}

/* ＋: Auswahl, wie ein Buch oder der Hörstand dazukommt */

/* ---------- Sicherung ---------- */
export const exportText = cov =>
  JSON.stringify(
    {
      app: 'hoerplan',
      v: 2,
      exported: today(),
      speed: S.speed,
      set: {...paceOut(), ...extraOut(), col: S.col},
      books: S.books,
      ...(cov ? {covers: covOut()} : {})
    },
    null,
    1
  );
const withCov = () => !!($('#dlcov') && $('#dlcov').checked);
export function showText() {
  const t = $('#tx');
  t.value = exportText();
  t.classList.remove('hide');
  t.select();
}

export async function importText(txt) {
  let d;
  try {
    d = JSON.parse(txt);
  } catch (e) {
    toast('Das ist keine gültige Sicherung');
    return;
  }
  /* Cover-Datei (nur Cover, keine Bücher): ergänzt Cover, ändert nichts am Plan */
  if (d && !Array.isArray(d) && !Array.isArray(d.books) && d.covers && typeof d.covers === 'object') {
    const ids = new Set(S.books.map(b => b.id)),
      c = {};
    let skip = 0;
    for (const id in d.covers) {
      if (!ids.has(id)) continue;
      if (covOf(id) && !d.replace) {
        skip++;
        continue;
      }
      c[id] = {d: String(d.covers[id].d || d.covers[id] || ''), t: Date.now()};
    }
    const n = Object.keys(c).length;
    if (!n) {
      toast(
        skip ? 'Diese Bücher haben schon Cover – nichts geändert' : 'Keine passenden Bücher für diese Cover gefunden'
      );
      return;
    }
    if (
      !(await ask(
        'Cover übernehmen?',
        `${n} ${n === 1 ? 'Cover wird' : 'Cover werden'} ergänzt${skip ? `, ${skip} vorhandene bleiben unverändert` : ''}. Dein Plan bleibt sonst unberührt.`,
        'Übernehmen'
      ))
    )
      return;
    await covMerge(c);
    covDirtySet();
    persist();
    render();
    toast(`${n} Cover übernommen`);
    return;
  }
  const arr = Array.isArray(d) ? d : d && Array.isArray(d.books) ? d.books : null;
  if (!arr) {
    toast('Keine Bücher in der Sicherung gefunden');
    return;
  }
  const set = d && d.set && typeof d.set === 'object' && !Array.isArray(d.set) ? d.set : null;
  if (
    !(await ask(
      'Sicherung laden?',
      `Dein aktueller Plan wird durch ${arr.length} Bücher aus der Sicherung ersetzt${set ? ', dazu Hörprotokoll und Einstellungen' : ''}. Mit ↶ kannst du das rückgängig machen.`,
      'Ersetzen'
    ))
  )
    return;
  const seen = new Set();
  change(() => {
    S.books = arr
      .slice(0, 2000)
      .map(mk)
      .map(b => {
        if (seen.has(b.id)) b.id = uid();
        seen.add(b.id);
        return b;
      });
    if (set) {
      loadPace(set);
      loadExtra(set);
      if (set.col && typeof set.col === 'object') S.col = set.col;
      V.setDirty = true;
    }
  }, 'Sicherung geladen');
  if (set) {
    const L = S.log;
    loadExtra({log: set.log});
    if (!set.log || typeof set.log !== 'object') S.log = L;
    V.setDirty = true;
    try {
      saveLocal();
    } catch (e) {}
    schedule && schedule();
  }
  if (d && d.covers && typeof d.covers === 'object') {
    await covMerge(d.covers);
    covDirtySet();
  }
  if (d && +d.speed >= 0.5 && +d.speed <= 4) {
    S.speed = +d.speed;
    persist();
    render();
  }
}

/* ---------- Ausgeben: Plan, Merkliste, Wunschliste oder alles ---------- */
export const STN = {open: 'offen', run: 'läuft', pause: 'pausiert', done: 'gehört', dnf: 'abgebrochen'};
export const STI = {open: '☐', run: '▶', pause: '⏸', done: '✓', dnf: '✗'};
export const outBooks = () =>
  S.books.filter(b => !isWish(b)).sort((a, b) => a.year - b.year || a.month - b.month || a.order - b.order);
/* aktuelle Auswahl im Bereich „Ausgeben“ */
export function outSel() {
  const w = (document.querySelector('#outw [aria-pressed="true"]') || {}).dataset;
  return {
    w: (w && w.ow) || 'plan',
    gl: ($('#outgl') && $('#outgl').value) || '__all',
    cov: !!($('#outcov') && $('#outcov').checked)
  };
}
export function outUI() {
  const o = outSel(),
    L = glLists();
  const sel = $('#outgl');
  if (sel) {
    const cur = sel.value || '__all';
    sel.innerHTML =
      '<option value="__all">Alle Wünsche</option>' +
      L.map(([id, l]) => `<option value="${id}">${esc(l.n)}</option>`).join('');
    sel.value = L.some(([id]) => id === cur) ? cur : '__all';
    $('#outglw').classList.toggle('hide', o.w !== 'gift' || !L.length);
  }
}
const covTag = (b, o) => {
  if (!o.cov) return '';
  const d = covOf(b.id);
  return d ? `<img class="cv" src="${d}" alt="">` : '<span class="cv"></span>';
};
const liRow = (b, o, pre = '') => {
  const sub = [b.author, b.series].filter(Boolean).join(' · ');
  return `<li class="${b.status}">${pre || `<span class="i">${STI[b.status]}</span>`}${covTag(b, o)}<span class="t"><b>${esc(b.title)}</b>${sub ? `<br><small>${esc(sub)}</small>` : ''}</span><span class="l">${hm(b.min)}${b.rating ? `<br><small>${'★'.repeat(b.rating)}</small>` : ''}</span></li>`;
};
const sumH = L =>
  `${L.length} ${L.length === 1 ? 'Buch' : 'Bücher'} · ${Math.round(L.reduce((s, x) => s + x.min, 0) / 60)} Std.`;
function outPlanHTML(o) {
  const bs = outBooks();
  let h = '',
    y = 0,
    m = 0;
  for (const b of bs) {
    if (b.year !== y) {
      if (y) h += '</ul>';
      y = b.year;
      m = 0;
      h += `<h2>${y} <small>${sumH(bs.filter(x => x.year === y))}</small></h2>`;
    }
    if (b.month !== m) {
      if (m) h += '</ul>';
      m = b.month;
      h += `<h3>${MN[m - 1]}</h3><ul>`;
    }
    h += liRow(b, o);
  }
  if (y) h += '</ul>';
  return h || '<p class="meta">Keine Bücher im Plan.</p>';
}
/* Merkliste: in ihrer Reihenfolge, nach Reihen gruppiert (Einzelbücher zuletzt) */
function outWishHTML(o, top = 'h2') {
  const L = wishList();
  if (!L.length) return `<${top}>Merkliste</${top}><p class="meta">Die Merkliste ist leer.</p>`;
  const g = new Map();
  for (const b of L) {
    const k = String(b.series || '')
      .replace(/\s*[\d.]+$/, '')
      .trim();
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(b);
  }
  const keys = [...g.keys()].filter(Boolean);
  if (g.has('')) keys.push('');
  let h = `<${top}>Merkliste <small>${sumH(L)}</small></${top}>`;
  for (const k of keys)
    h += `<h3>${k ? esc(k) : 'Einzelbücher'}</h3><ul>${g
      .get(k)
      .map(b => liRow(b, o))
      .join('')}</ul>`;
  return h;
}
function outGiftHTML(o, top = 'h2') {
  const L = o.none ? glNone() : giftList(o.gl),
    n = o.none ? 'noch auf keiner Liste' : (glGet(o.gl) || {}).n;
  let h = `<${top}>🎁 Wunschliste${n ? (o.none ? ' – ' + n : ' „' + esc(n) + '“') : ''} <small>${sumH(L)}</small></${top}>`;
  if (!L.length) return h + '<p class="meta">Keine Wünsche.</p>';
  h += '<ul>';
  L.forEach((b, i) => {
    const d = giftDetails(b, {len: false}),
      x = [b.author, b.series, ...d].filter(Boolean).join(' · ');
    h += `<li class="open"><span class="i">${i + 1}.</span>${covTag(b, o)}<span class="t"><b>${esc(b.title)}</b>${x ? `<br><small>${esc(x)}</small>` : ''}</span><span class="l">${b.min ? hm(b.min) : ''}</span></li>`;
  });
  return h + '</ul>';
}
export function outList(sel) {
  const o = {w: 'plan', gl: '__all', cov: false, ...(sel || {})};
  const T = {plan: 'Hörplan', wish: 'Merkliste', gift: 'Wunschliste', all: 'Hörplan – alles'}[o.w] || 'Hörplan';
  let h = '';
  if (o.w === 'plan') h = outPlanHTML(o);
  else if (o.w === 'wish') h = outWishHTML(o);
  else if (o.w === 'gift') h = outGiftHTML(o);
  else
    h = `<h1 class="sec">Plan</h1>${outPlanHTML(o)}<h1 class="sec">Merkliste</h1>${outWishHTML(o, 'h2')}<h1 class="sec">Wünsche</h1>${(glLists()
      .length
      ? [...glLists().map(([id]) => ({...o, gl: id})), ...(glNone().length ? [{...o, none: true}] : [])]
      : [{...o, gl: '__all'}]
    )
      .map(x => outGiftHTML(x, 'h2'))
      .join('')}`;
  const open = S.books.filter(b => !isWish(b) && (b.status === 'open' || b.status === 'run' || b.status === 'pause'));
  const meta =
    o.w === 'plan' || o.w === 'all'
      ? `${open.length} Bücher im Plan offen, noch ${Math.round(open.reduce((s, b) => s + Math.max(0, b.min - b.heard), 0) / 60)} Std. · ☐ offen ▶ läuft ✓ gehört ✗ abgebrochen`
      : o.w === 'gift'
        ? 'Bitte genau diese Ausgabe (gleiche Sprecherin bzw. gleicher Sprecher).'
        : '☐ offen ▶ läuft ✓ gehört ✗ abgebrochen';
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${T} ${today()}</title><style>
body{font:15px/1.4 system-ui,sans-serif;color:#1d1a2e;max-width:760px;margin:0 auto;padding:16px}
h1{font-size:22px;margin:0 0 4px}h1.sec{margin-top:34px;font-size:24px;break-before:page}h1.sec:first-of-type{break-before:auto}
h2{font-size:19px;margin:26px 0 4px;border-bottom:2px solid #4b3fd6;padding-bottom:3px;break-after:avoid}h2 small{font-weight:400;color:#666;font-size:13px}
h3{font-size:14px;margin:12px 0 2px;color:#4b3fd6;text-transform:uppercase;letter-spacing:.04em;break-after:avoid}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:center;padding:5px 0;border-bottom:1px solid #eee;break-inside:avoid}
.i{width:22px;flex:none}.t{flex:1}.l{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}small{color:#666}
.cv{width:44px;height:44px;flex:none;border-radius:6px;object-fit:cover;background:#eee}
li.done .t,li.dnf .t{color:#777}li.dnf b{text-decoration:line-through}.meta{color:#666;font-size:13px}
button{font:inherit;padding:8px 14px;border-radius:8px;border:0;background:#4b3fd6;color:#fff;margin:10px 0}
@media print{button{display:none}body{padding:0;font-size:12px}.cv{width:34px;height:34px}}
</style></head><body><h1>${T}</h1><p class="meta">Stand ${today().split('-').reverse().join('.')} · ${meta}</p><button onclick="print()">Drucken / als PDF</button>${h}</body></html>`;
}
export function outCsv(sel) {
  const o = {w: 'plan', gl: '__all', ...(sel || {})};
  const q = v => {
    v = String(v ?? '');
    return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  const rows = [
    [
      'Bereich',
      'Liste',
      'Jahr',
      'Monat',
      'Titel',
      'Autor',
      'Sprecher',
      'Reihe',
      'Länge (Std.)',
      'Gehört (Std.)',
      'Status',
      'Vorhanden',
      'Bewertung',
      'Fertig am',
      'Notiz',
      'Geschenk von',
      'Geschenkt am',
      'Bedankt am'
    ]
  ];
  const row = (area, list, b) =>
    rows.push([
      area,
      list,
      isWish(b) ? '' : b.year,
      isWish(b) ? '' : MN[b.month - 1],
      b.title,
      b.author,
      b.narrator,
      b.series,
      (b.min / 60).toFixed(2).replace('.', ','),
      (b.heard / 60).toFixed(2).replace('.', ','),
      STN[b.status],
      b.owned ? 'ja' : '',
      b.rating || '',
      b.done ? b.done.split('-').reverse().join('.') : '',
      b.note,
      b.giftFrom || '',
      b.giftAt ? b.giftAt.split('-').reverse().join('.') : '',
      b.thankAt ? b.thankAt.split('-').reverse().join('.') : ''
    ]);
  if (o.w === 'plan' || o.w === 'all') outBooks().forEach(b => row('Plan', '', b));
  if (o.w === 'wish' || o.w === 'all') wishList().forEach(b => row('Merkliste', '', b));
  if (o.w === 'gift' || o.w === 'all') {
    if (o.w === 'gift' && glGet(o.gl)) giftList(o.gl).forEach(b => row('Wunsch', glGet(o.gl).n, b));
    else {
      for (const [id, l] of glLists()) giftList(id).forEach(b => row('Wunsch', l.n, b));
      glNone().forEach(b => row('Wunsch', '', b));
    }
  }
  return '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n');
}
export async function outSave(name, data) {
  try {
    await LOCAL_DL.save({filename: name, data});
    toast('Datei gespeichert');
  } catch (e) {
    try {
      await navigator.clipboard.writeText(data);
      toast('Speichern ging nicht – Inhalt in die Zwischenablage kopiert');
    } catch (e2) {
      toast('Speichern ist hier nicht möglich');
    }
  }
}

/* ---------- Tabelle laden (CSV) ---------- */
export function parseCsv(t) {
  t = t.replace(/^﻿/, '');
  const sep =
    (t.split(/\r?\n/)[0].match(/;/g) || []).length >= (t.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [],
    f = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
      continue;
    }
    if (c === '"') q = true;
    else if (c === sep) {
      row.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(f);
      f = '';
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
export async function importCsv(txt) {
  const rows = parseCsv(txt);
  if (rows.length < 2) {
    toast('Keine Zeilen in der Tabelle gefunden');
    return;
  }
  const H = rows[0].map(h => h.trim().toLowerCase()),
    col = n => H.findIndex(h => h.startsWith(n));
  const c = {
    y: col('jahr'),
    m: col('monat'),
    t: col('titel'),
    a: col('autor'),
    n: col('sprecher'),
    s: col('reihe'),
    l: col('länge'),
    h: col('gehört'),
    st: col('status'),
    o: col('vorhanden'),
    r: col('bewertung'),
    d: col('fertig'),
    no: col('notiz'),
    gf: col('geschenk von'),
    ga: col('geschenkt am'),
    ba: col('bedankt am'),
    ar: col('bereich'),
    li: col('liste')
  };
  if (c.t < 0) {
    toast('Spalte „Titel“ fehlt – ist das eine Hörplan-Tabelle?');
    return;
  }
  const RS = {offen: 'open', läuft: 'run', pausiert: 'pause', gehört: 'done', abgebrochen: 'dnf'};
  const num = v => {
    v = String(v || '').trim();
    if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
    const x = parseFloat(v);
    return Number.isFinite(x) ? x : NaN;
  };
  const norm = s =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  const items = [];
  for (const r of rows.slice(1)) {
    const g = i => (i >= 0 ? String(r[i] ?? '').trim() : '');
    const title = g(c.t);
    if (!title) continue;
    const it = {title};
    const ar = g(c.ar).toLowerCase();
    it.area = ar.startsWith('wunsch') ? 'gift' : ar.startsWith('merk') ? 'wish' : ar.startsWith('plan') ? 'plan' : '';
    if (it.area === 'gift') it.list = /^standard$/i.test(g(c.li)) ? '' : g(c.li);
    const y = parseInt(g(c.y), 10);
    if (y >= 2000 && y <= 2200) it.year = y;
    const mv = g(c.m);
    if (mv) {
      const mi = MN.findIndex(x => x.toLowerCase() === mv.toLowerCase()),
        mn = parseInt(mv, 10);
      if (mi >= 0) it.month = mi + 1;
      else if (mn >= 1 && mn <= 12) it.month = mn;
    }
    if (c.a >= 0) it.author = g(c.a);
    if (c.n >= 0) it.narrator = g(c.n);
    if (c.s >= 0) it.series = g(c.s);
    if (c.no >= 0) it.note = g(c.no);
    /* Tabellen bis Dez. 2026 hatten eine Nachkommastelle (6 Min.) – dort Rundung tolerieren */ const rough = v =>
      !/[.,]\d{2}/.test(v);
    const l = num(g(c.l));
    if (l >= 0) {
      it.min = Math.round(l * 60);
      it.minRough = rough(g(c.l));
    }
    const hh = num(g(c.h));
    if (hh >= 0) {
      it.heard = Math.round(hh * 60);
      it.heardRough = rough(g(c.h));
    }
    const st = RS[g(c.st).toLowerCase()];
    if (st) it.status = st;
    if (c.o >= 0) it.owned = /^(ja|x|1|true|yes)$/i.test(g(c.o));
    if (c.r >= 0) {
      const rv = parseInt(g(c.r), 10);
      it.rating = rv >= 1 && rv <= 5 ? rv : 0;
    }
    if (c.d >= 0) {
      const dm = g(c.d).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      it.done = dm
        ? `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`
        : /^\d{4}-\d\d-\d\d$/.test(g(c.d))
          ? g(c.d)
          : '';
    }
    if (c.gf >= 0) it.giftFrom = g(c.gf);
    if (c.ga >= 0) {
      const gm = g(c.ga).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      it.giftAt = gm
        ? `${gm[3]}-${gm[2].padStart(2, '0')}-${gm[1].padStart(2, '0')}`
        : /^\d{4}-\d\d-\d\d$/.test(g(c.ga))
          ? g(c.ga)
          : '';
    }
    if (c.ba >= 0) {
      const bm = g(c.ba).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      it.thankAt = bm
        ? `${bm[3]}-${bm[2].padStart(2, '0')}-${bm[1].padStart(2, '0')}`
        : /^\d{4}-\d\d-\d\d$/.test(g(c.ba))
          ? g(c.ba)
          : '';
    }
    items.push(it);
  }
  if (!items.length) {
    toast('Keine Bücher in der Tabelle gefunden');
    return;
  }
  const used = new Set(),
    plan = [],
    gifts = [];
  for (const it of items) {
    if (it.area === 'gift') {
      const b =
        S.books.find(
          x => norm(x.title) === norm(it.title) && (!it.author || !x.author || norm(x.author) === norm(it.author))
        ) || S.books.find(x => norm(x.title) === norm(it.title));
      gifts.push({it, b});
      continue;
    }
    let b = S.books.find(
      x =>
        !used.has(x.id) &&
        norm(x.title) === norm(it.title) &&
        (!it.author || !x.author || norm(x.author) === norm(it.author))
    );
    if (!b) b = S.books.find(x => !used.has(x.id) && norm(x.title) === norm(it.title));
    if (b) used.add(b.id);
    plan.push({it, b});
  }
  const nUpd = plan.filter(p => p.b).length,
    nNew = plan.length - nUpd,
    gNames = [...new Set(gifts.map(g => g.it.list))].filter(Boolean);
  if (
    !(await ask(
      'Tabelle laden?',
      `${plan.length ? `${nUpd} Bücher werden aktualisiert${nNew ? `, ${nNew} neu angelegt` : ''}. ` : ''}${gifts.length ? `${gNames.length ? `${gNames.length === 1 ? 'Wunschliste' : gNames.length + ' Wunschlisten'} (${gNames.join(', ')})` : 'Wünsche'}: ${gifts.length} Wünsche${gifts.some(g => !g.b) ? `, davon ${gifts.filter(g => !g.b).length} neu auf der Merkliste` : ''}. ` : ''}Die Reihenfolge der Zeilen wird übernommen. Bücher, die nicht in der Tabelle stehen, bleiben unverändert. Mit ↶ kannst du das rückgängig machen.`,
      'Übernehmen'
    ))
  )
    return;
  const L0 = JSON.stringify(S.log);
  change(() => {
    plan.forEach(({it, b}, i) => {
      const o = (i + 1) * 10;
      const toW = it.area === 'wish' || (!it.area && it.year === WY);
      if (!b) {
        const t = new Date();
        S.books.push(
          toW
            ? mk({...it, year: WY, month: WM, order: o, pinned: true, src: S.defSrc})
            : mk({
                ...it,
                year: it.year || t.getFullYear(),
                month: it.month || t.getMonth() + 1,
                order: o,
                src: S.defSrc
              })
        );
        return;
      }
      if (toW) {
        if (!isWish(b)) toWish(b);
        delete it.year;
        delete it.month;
      } else if (isWish(b) && it.year && it.year !== WY) b.pinned = false;
      for (const k of [
        'year',
        'month',
        'author',
        'narrator',
        'series',
        'note',
        'status',
        'owned',
        'rating',
        'done',
        'giftFrom',
        'giftAt',
        'thankAt'
      ])
        if (it[k] !== undefined) b[k] = it[k];
      if (it.min !== undefined && Math.abs(it.min - b.min) > (it.minRough ? 6 : 1)) b.min = it.min;
      if (it.heard !== undefined && Math.abs(it.heard - b.heard) > (it.heardRough ? 6 : 1))
        b.heard = Math.min(it.heard, b.min || it.heard);
      if (b.status === 'done' && b.min) b.heard = b.min;
      b.order = o;
    });
    /* Wunschlisten: Reihenfolge und Auswahl aus der Tabelle; fehlende Wünsche sind in dieser Liste nicht dabei */
    const inPlan = new Set(plan.filter(p => p.b).map(p => p.b.id)),
      LS2 = [];
    for (const name of ['', ...gNames]) {
      let id = name ? (glLists().find(([, l]) => l.n.toLowerCase() === name.toLowerCase()) || [])[0] : null;
      if (!id && name) {
        id = 'gl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        S.gl[id] = {n: name, o: [], i: [], x: [], sh: '', t: Date.now()};
      }
      const ids = [];
      for (const g of gifts.filter(g => g.it.list === name)) {
        let b = g.b;
        if (!b) {
          b = g.b = mk({...g.it, year: WY, month: WM, order: wishEnd(), pinned: true, owned: false, src: S.defSrc});
          S.books.push(b);
        } else if (!inPlan.has(b.id))
          for (const k of ['author', 'narrator', 'series', 'note'])
            if (g.it[k] !== undefined && g.it[k] !== '') b[k] = g.it[k];
        b.gift = true;
        b.owned = false;
        if (!ids.includes(b.id)) ids.push(b.id);
      }
      if (id) LS2.push([id, ids]);
    }
    /* erst nach allen neuen Wünschen: nicht genannte Wünsche sind in den genannten Listen nicht dabei */
    for (const [id, ids] of LS2) {
      const l = glGet(id);
      l.o = ids;
      l.i = [...ids];
      l.x = [];
      glTouch(l);
    }
  }, 'Tabelle übernommen');
  if (JSON.stringify(S.log) !== L0) {
    S.log = JSON.parse(L0);
    V.setDirty = true;
    try {
      saveLocal();
    } catch (e) {}
  }
}

/* Tastatur: Griff mit Pfeiltasten verschieben */

/* Offene Fenster: Hintergrund sperren (inert) und Fokus zurückgeben */

/* Android-Zurück: schließt zuerst das oberste offene Fenster */

export function init() {
  $('#shc').addEventListener('click', e => {
    const sr = e.target.closest('[data-src]');
    if (sr) {
      draft.src = draft.src === sr.dataset.src ? '' : sr.dataset.src;
      for (const c of document.querySelectorAll('#f_src [data-src]'))
        c.setAttribute('aria-pressed', c.dataset.src === draft.src);
      $('#f_spw').classList.toggle('hide', draft.src !== 'spo');
      $('#f_ow').classList.toggle('hide', draft.src === 'spo');
      return;
    }
    if (e.target.id === 'f_covdel') {
      V.fcovD = '';
      $('[data-covimg="f"]').outerHTML = '<span class="cv cvl cvn" aria-hidden="true" data-covimg="f">🎧</span>';
      e.target.remove();
      return;
    }
    const spt = e.target.closest('[data-spt]');
    if (spt) {
      draft.owned = spt.dataset.spt === 'own';
      draft.spoT = spt.dataset.spt === 'album' ? 'album' : '';
      $('#f_o').checked = draft.owned;
      $('#f_gw').classList.toggle('hide', draft.owned);
      for (const c of document.querySelectorAll('#f_spt [data-spt]'))
        c.setAttribute('aria-pressed', c.dataset.spt === sptOf(draft));
      return;
    }
    const st = e.target.closest('[data-st]');
    if (st) {
      draft.status = st.dataset.st;
      if (draft.status === 'done') {
        draft.heard = readHM('#f_dh', '#f_dm');
        if (!$('#f_d').value) $('#f_d').value = today();
      }
      syncProg();
      return;
    }
    const r = e.target.closest('#f_r button');
    if (r) {
      const i = [...r.parentNode.children].indexOf(r) + 1;
      draft.rating = draft.rating === i ? 0 : i;
      paint();
      return;
    }
    if (e.target.id === 'f_save') return saveSheet();
    if (e.target.id === 'f_cancel' || e.target.id === 'f_close') return closeSheet();
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const b = find(draft.id);
    if (!b) return;
    const act = a.dataset.a;
    closeSheet();
    if (act === 'before' || act === 'after')
      openSheet(null, {year: b.year, month: b.month, ref: b.id, after: act === 'after'});
    else if (act === 'up') moveStep(b, -1);
    else if (act === 'down') moveStep(b, 1);
    else if (act === 'again') openAgain(b);
    else if (act === 'del')
      change(() => {
        S.books = S.books.filter(x => x.id !== b.id);
      }, `„${b.title}“ gelöscht`);
    else if (act === 'split') openSplit(b);
    else if (act === 'wish') change(() => toWish(b), `„${b.title}“ auf der Merkliste`);
    else if (act === 'plan') wishPlanSheet(b);
    else if (act === 'gifted') giftedSheet(b);
    else if (act === 'thank')
      change(
        () => (b.thankAt = b.thankAt ? '' : today()),
        b.thankAt ? `„${b.title}“: Danke zurückgenommen` : `💝 „${b.title}“ als bedankt gemerkt`
      );
    else if (act === 'join') colJoin(b);
  });
  $('#shc').addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'f_t') e.target.removeAttribute('aria-invalid');
    if (id === 'f_dh' || id === 'f_dm') syncProg('d');
    if (id === 'f_hh' || id === 'f_hm') syncProg('h');
    if (id === 'f_rh' || id === 'f_rm') syncProg('r');
    if (id === 'f_p') syncProg('p');
  });
  $('#shc').addEventListener('change', e => {
    if (e.target.id === 'f_q') fillMonths(+e.target.value, 0);
    if (e.target.id === 'f_y') wishUI();
    if (e.target.id === 'f_covf' && e.target.files[0]) {
      const f = e.target.files[0];
      e.target.value = '';
      covFromFile(f).then(c => {
        V.fcov = c;
        V.fcovD = covCut(c.img, c.r);
        $('[data-covimg="f"]').outerHTML = `<img src="${V.fcovD}" alt="Cover" class="cv cvl" data-covimg="f">`;
        $('[data-covsl="f"]').innerHTML = covSliders(c, 'f');
        $('#f_covadj').classList.remove('hide');
        if (!c.auto) {
          $('[data-covsl="f"]').classList.remove('hide');
          toast('Cover nicht sicher erkannt – bitte Ausschnitt anpassen');
        }
      });
    }
    if (e.target.id === 'f_o') $('#f_gw').classList.toggle('hide', e.target.checked);
  });
  $('#ov').addEventListener('click', e => {
    if (e.target.id === 'ov') closeSheet();
  });

  list = $('#list');
  list.addEventListener('click', e => {
    if (e.target.closest('#past')) {
      V.showPast = !V.showPast;
      renderList();
      return;
    }
    if (e.target.closest('#qwish')) {
      V.wq = V.query;
      V.wmode = 'list';
      V.wf = 'all';
      V.tab = 'wish';
      setTab();
      render();
      window.scrollTo({top: document.querySelector('nav.tabs').offsetTop});
      return;
    }
    const q = e.target.closest('[data-q]');
    if (q) {
      S.col[q.dataset.q] = !S.col[q.dataset.q];
      saveLocal();
      renderList();
      return;
    }
    const add = e.target.closest('.add');
    if (add) {
      const [y, m] = add.dataset.ym.split('-').map(Number);
      openSheet(null, {year: y, month: m});
      return;
    }
    const row = e.target.closest('.row');
    if (!row) return;
    const b = find(row.dataset.id);
    if (!b) return;
    if (e.target.closest('[data-stand]')) {
      openStand(b.id);
      return;
    }
    if (e.target.closest('[data-ck]')) {
      const was = b.status === 'done';
      change(
        () => {
          if (was) {
            b.status = 'open';
            b.heard = 0;
            b.done = '';
          } else {
            b.status = 'done';
            b.heard = b.min;
            b.done = today();
            b.upd = today();
          }
        },
        was ? `„${b.title}“ wieder offen` : `„${b.title}“ abgehakt`
      );
      return;
    }
    if (e.target.closest('[data-ed]')) openSheet(b.id);
  });
  list.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-grip]');
    if (!g) return;
    e.preventDefault();
    const row = g.closest('.row');
    drag = {row, id: row.dataset.id, y0: e.pageY, pid: e.pointerId, tgt: null, after: false};
    try {
      g.setPointerCapture(e.pointerId);
    } catch (x) {}
    row.classList.add('dragging');
  });
  list.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (e.clientY < 90) scrollBy(0, -14);
    else if (e.clientY > innerHeight - 90) scrollBy(0, 14);
    drag.row.style.transform = `translateY(${e.pageY - drag.y0}px)`;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const t = el && (el.closest('.row:not(.dragging)') || el.closest('.add'));
    clearMarks();
    drag.tgt = t || null;
    if (!t) return;
    const r = t.getBoundingClientRect();
    drag.after = t.classList.contains('row') && e.clientY > r.top + r.height / 2;
    t.classList.add(drag.after ? 'da' : 'db');
  });
  list.addEventListener('pointerup', endDrag);
  list.addEventListener('pointercancel', endDrag);
  document.querySelector('nav.tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    V.tab = b.dataset.tab;
    setTab();
    render();
  });
  /* Reiter mit Pfeiltasten wechseln (Tastatur, Bildschirmleser) */
  document.querySelector('nav.tabs').addEventListener('keydown', e => {
    const T = [...document.querySelectorAll('nav.tabs [data-tab]')],
      i = T.indexOf(e.target);
    if (i < 0) return;
    const j = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: T.length - 1}[e.key];
    if (j == null) return;
    e.preventDefault();
    const n = T[(j + T.length) % T.length];
    n.focus();
    n.click();
  });
  $('#chips').addEventListener('click', e => {
    const c = e.target.closest('[data-f]');
    if (!c) return;
    V.filter = c.dataset.f;
    for (const x of document.querySelectorAll('#chips [data-f]'))
      x.setAttribute('aria-pressed', x.dataset.f === V.filter);
    renderList();
  });
  $('#q').addEventListener('input', e => {
    V.query = e.target.value;
    renderList();
  });
  $('#prev').addEventListener('click', () => goMonth(ymi(view.y, view.m) - 1));
  $('#next').addEventListener('click', () => goMonth(ymi(view.y, view.m) + 1));
  $('#mname').addEventListener('click', showMonth);
  try {
    if (localStorage.getItem('hoerplan.det') === '1') $('#hdet').open = true;
  } catch (e) {}
  $('#hdet').addEventListener('toggle', () => {
    try {
      localStorage.setItem('hoerplan.det', $('#hdet').open ? '1' : '0');
    } catch (e) {}
  });
  $('#pace').addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) {
      goMonth(+g.dataset.go);
      showMonth();
    }
  });
  $('#undo').addEventListener('click', undo);
  $('#tundo').addEventListener('click', () => {
    $('#toast').classList.add('hide');
    undo();
  });
  $('#fab').addEventListener('click', () => {
    sheetOnly('fab');
    openSheet2(`<h3>Hinzufügen</h3>
  <div class="fabm">
    <label class="btn pri filebtn">📷 Bücher per Screenshot<input type="file" id="fabimp" accept="image/*" multiple aria-label="Screenshots mit Büchern auswählen"></label>
    <label class="btn filebtn">⏱ Hörstand per Screenshot<input type="file" id="fabst" accept="image/*" aria-label="Screenshot vom Player auswählen"></label>
    <button type="button" class="btn" id="fabnew">✎ Buch eintippen</button>
  </div><p class="meta">Screenshots aus Audible oder Spotify: Bibliothek, Merkzettel, Detailseite oder Player.</p>`);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'fabimp') {
      const f = [...e.target.files];
      e.target.value = '';
      if (!f.length) return;
      closeSheet2();
      runImport(f);
    } else if (e.target.id === 'fabst') {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      closeSheet2();
      openStand();
      setTimeout(() => standShot(f), 50);
    }
  });
  document.addEventListener('click', e => {
    if (e.target.id === 'fabnew') {
      closeSheet2();
      openSheet(null, {year: view.y, month: view.m});
    }
  });
  $('#pcov').addEventListener('change', e => {
    S.pcov = e.target.checked;
    persist();
    render();
  });
  $('#spd').addEventListener('input', e => {
    S.speed = Math.round(+e.target.value * 100) / 100;
    speedLog();
    $('#spdv').textContent = spT();
    persist();
    renderHero();
  });
  $('#dl').addEventListener('click', async () => {
    try {
      await LOCAL_DL.save({filename: `hoerplan-${today()}.json`, data: exportText(withCov())});
      S.hint.bk = 1;
      persist();
      toast('Sicherung gespeichert');
    } catch (e) {
      showText();
      toast('Datei ging nicht – Text unten kopieren');
    }
  });
  $('#cp').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportText(withCov()));
      toast('Sicherung in die Zwischenablage kopiert');
    } catch (e) {
      showText();
      toast('Text unten markiert – bitte kopieren');
    }
  });
  $('#fi').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importText(await f.text());
  });
  $('#txload').addEventListener('click', () => {
    const t = $('#tx');
    if (t.classList.contains('hide') || !t.value.trim()) {
      t.value = '';
      t.classList.remove('hide');
      t.focus();
      toast('Sicherungstext einfügen und erneut tippen');
      return;
    }
    importText(t.value);
  });
  const OWN = {plan: 'plan', wish: 'merkliste', gift: 'wuensche', all: 'alles'};
  $('#outw').addEventListener('click', e => {
    const x = e.target.closest('[data-ow]');
    if (!x) return;
    for (const c of document.querySelectorAll('#outw [data-ow]')) c.setAttribute('aria-pressed', c === x);
    outUI();
  });
  $('#outd').addEventListener('toggle', outUI);
  $('#outl').addEventListener('click', () =>
    outSave(`hoerplan-${OWN[outSel().w]}-liste-${today()}.html`, outList(outSel()))
  );
  $('#outc').addEventListener('click', () =>
    outSave(`hoerplan-${OWN[outSel().w]}-tabelle-${today()}.csv`, outCsv(outSel()))
  );
  $('#inc').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importCsv(await f.text());
  });
  list.addEventListener('keydown', e => {
    const g = e.target.closest('[data-grip]');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const id = g.closest('.row').dataset.id,
      b = find(id);
    if (!b) return;
    moveStep(b, e.key === 'ArrowUp' ? -1 : 1);
    requestAnimationFrame(() => {
      const n = document.querySelector(`.row[data-id="${CSS.escape(id)}"] [data-grip]`);
      if (n) n.focus();
    });
  });
  (() => {
    const ovs = [...document.querySelectorAll('.ov')],
      /* alles außer den Fenstern und der Meldungszeile (Probemodus-Leiste, Hinweisbanner …) */
      bg = () => [...document.body.children].filter(el => !el.classList.contains('ov') && el.id !== 'toast');
    const back = new Map();
    let lastOpen = new Set();
    const sync = () => {
      const open = ovs.filter(o => !o.classList.contains('hide'));
      for (const o of open) if (!lastOpen.has(o)) back.set(o, document.activeElement);
      const any = open.length > 0;
      for (const el of bg()) el.inert = any;
      for (const o of lastOpen)
        if (!open.includes(o)) {
          const el = back.get(o);
          back.delete(o);
          if (el && el.isConnected && !el.closest('.ov.hide')) {
            try {
              el.focus({preventScroll: true});
            } catch (x) {}
          }
        }
      const top = open.includes($('#cf')) ? $('#cf') : open[open.length - 1];
      for (const o of ovs) o.inert = !!top && o !== top && !o.classList.contains('hide');
      if (top && !top.contains(document.activeElement)) {
        const f = top.querySelector('.sh');
        if (f) {
          f.tabIndex = -1;
          try {
            f.focus({preventScroll: true});
          } catch (x) {}
        }
      }
      /* Fenster nach seiner Überschrift benennen (statt „Vorschau“/„Buch“) */
      for (const o of open) {
        const sh = o.querySelector('.sh'),
          h = sh && sh.querySelector('h2, h3');
        if (!h || !h.textContent.trim()) continue;
        if (!h.id) h.id = (sh.id || o.id) + '_t';
        sh.setAttribute('aria-labelledby', h.id);
        sh.removeAttribute('aria-label');
      }
      lastOpen = new Set(open);
    };
    /* Tab am Ende des Fensters springt wieder an den Anfang (und umgekehrt) */
    document.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const open = ovs.filter(o => !o.classList.contains('hide'));
      const top = open.includes($('#cf')) ? $('#cf') : open[open.length - 1];
      if (!top) return;
      const F = [
        ...top.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')
      ].filter(x => !x.disabled && x.getClientRects().length && !x.closest('[inert]'));
      if (!F.length) return;
      const i = F.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        F[F.length - 1].focus();
      } else if (!e.shiftKey && (i === F.length - 1 || i < 0)) {
        e.preventDefault();
        F[0].focus();
      }
    });
    const mo = new MutationObserver(sync);
    ovs.forEach(o => {
      mo.observe(o, {attributes: true, attributeFilter: ['class']});
      const sh = o.querySelector('.sh');
      if (sh) mo.observe(sh, {childList: true});
    });
  })();
  (() => {
    let pushed = false,
      skip = false;
    const ovs = () => [...document.querySelectorAll('.ov')].filter(o => !o.classList.contains('hide'));
    const closeTop = () => {
      const o = ovs();
      if (!o.length) return;
      const t = o.includes($('#cf')) ? $('#cf') : o[o.length - 1];
      if (t.id === 'cf') $('#cfno').click();
      else if (t.id === 'ov') closeSheet();
      else {
        const x = t.querySelector('[data-close]');
        if (x) x.click();
        else closeSheet2();
      }
    };
    const sync = () => {
      const open = ovs().length > 0;
      if (open && !pushed) {
        try {
          history.pushState({hpSheet: 1}, '');
          pushed = true;
        } catch (e) {}
      } else if (!open && pushed) {
        pushed = false;
        skip = true;
        try {
          history.back();
        } catch (e) {
          skip = false;
        }
      }
    };
    window.addEventListener('popstate', () => {
      if (skip) {
        skip = false;
        return;
      }
      if (!pushed) return;
      pushed = false;
      closeTop();
      setTimeout(sync, 350);
    });
    /* Escape schließt das oberste Fenster */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && ovs().length) {
        e.preventDefault();
        closeTop();
      }
    });
    const mo = new MutationObserver(() => setTimeout(sync, 0));
    document.querySelectorAll('.ov').forEach(o => mo.observe(o, {attributes: true, attributeFilter: ['class']}));
  })();
}

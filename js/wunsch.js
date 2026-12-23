/* Hörplan – wunsch: Wunschliste (🎁) aus allen noch nicht vorhandenen Büchern, Teilen als Bild und Text,
   „Geschenkt bekommen“. Die Reihenfolge einer Liste gilt nur hier, Plan und Merkliste bleiben unberührt. */
import {drawCard} from './auswertung.js';
import {covImg} from './cover.js';
import {ask} from './fenster.js';
import {covOf} from './cover.js';
import {openSheet} from './bearbeiten.js';
import {V} from './zustand.js';
import {$, MN, S, esc, fdate, find, isWish, kOf, persist, qHit, store, today} from './grundlagen.js';
import {change} from './speichern.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {LOCAL_DL} from './geraet.js';
import {splitNar} from './reihen.js';
import {renderWish, wishPlanSheet} from './merkliste.js';

/* ---------- Liste ---------- */
export const giftOpen = b => b.gift && !b.owned && b.status !== 'done' && b.status !== 'dnf';
/* Grundordnung: Merkliste in ihrer Reihenfolge, dann eingeplante nach Monat */
export const giftAuto = (a, b) =>
  isWish(b) - isWish(a) || (isWish(a) ? a.order - b.order : kOf(a) - kOf(b) || a.order - b.order);
/* ---------- Benannte Listen ----------
   Jede Liste enthält nur, was eingehakt ist (i), in eigener Reihenfolge (o). Neue Wünsche stehen auf keiner Liste.
   sh: Tag, an dem die Liste zuletzt verschickt wurde – nur dann warnt die App vor Doppelten. */
export function glMig() {
  if (store.mode === 'loading') return;
  const now = Date.now();
  if (S.gl.std && !S.gl.std.del) S.gl.std = {n: 'Standard', o: [], i: [], x: [], t: now, del: true};
  let ch = false;
  for (const k in S.gl) {
    const l = S.gl[k];
    if (l.del || Array.isArray(l.i)) continue;
    const x = new Set(l.x || []);
    l.i = S.books.filter(b => giftOpen(b) && !x.has(b.id)).map(b => b.id);
    l.x = [];
    l.sh = l.sh || '';
    l.t = now;
    ch = true;
  }
  if (ch) persist();
}
export function glGet(id) {
  glMig();
  const l = S.gl[id];
  return l && !l.del && id !== 'std' ? l : null;
}
export const glLists = () => {
  glMig();
  return Object.entries(S.gl)
    .filter(([k, v]) => k !== 'std' && !v.del)
    .sort((a, b) => a[1].n.localeCompare(b[1].n, 'de'));
};
export const glTouch = l => {
  l.t = Date.now();
  persist();
};
/* Wünsche in der Reihenfolge der Liste (ohne Liste: alle Wünsche, automatisch geordnet) */
export function giftOrdered(id) {
  const l = id && glGet(id),
    L = S.books.filter(giftOpen),
    pos = new Map((l ? l.o : []).map((x, i) => [x, i])),
    own = L.filter(b => pos.has(b.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id)),
    rest = L.filter(b => !pos.has(b.id)).sort(giftAuto);
  return [...own, ...rest];
}
/* Wünsche, die auf dieser Liste stehen; ohne Liste: alle Wünsche */
export function giftList(id) {
  const l = id && id !== '__all' && glGet(id);
  if (!l) return id && id !== '__all' ? [] : giftOrdered();
  const inc = new Set(l.i);
  return giftOrdered(id).filter(b => inc.has(b.id));
}
/* andere Listen, auf denen ein Wunsch steht ([id, Liste]); shared: nur verschickte */
export const glOthers = (b, id, shared) =>
  glLists().filter(([k, l]) => k !== id && l.i.includes(b.id) && (!shared || l.sh));
/* Bücher dieser Liste, die schon auf einer anderen verschickten Liste stehen */
export const glDup = id => giftList(id).filter(b => glOthers(b, id, true).length);
/* Wünsche, die auf keiner Liste stehen */
export const glNone = () => giftOrdered().filter(b => !glOthers(b, '', false).length);
export const giftWhere = b => (isWish(b) ? 'Merkliste' : `${MN[b.month - 1]} ${b.year}`);

/* ---------- Text ---------- */
export function giftLink(b) {
  const q = [
    String(b.title)
      .replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ')
      .trim(),
    b.author
  ]
    .filter(Boolean)
    .join(' ');
  if (b.src === 'aud') return 'https://www.audible.de/search?keywords=' + encodeURIComponent(q).replace(/%20/g, '+');
  if (b.src === 'spo') return 'https://open.spotify.com/search/' + encodeURIComponent(q);
  return '';
}
export const SRCN = {aud: 'Audible', spo: 'Spotify'};
export function giftDetails(b, o) {
  const nar = splitNar(b.narrator);
  return [
    nar.length ? `gelesen von ${nar.join(', ')}` : '',
    b.lang === 'en' ? 'englische Ausgabe' : '',
    o.len && b.min ? `${Math.floor(b.min / 60)} Std.${b.min % 60 ? ' ' + (b.min % 60) + ' Min.' : ''}` : '',
    SRCN[b.src] || ''
  ].filter(Boolean);
}
export function giftText(L, o) {
  const d = today().slice(8, 10) + '.' + today().slice(5, 7) + '.';
  let t = `🎁 Meine Hörbuch-Wünsche (Stand ${d})\n`;
  L.forEach((b, i) => {
    t += `\n${i + 1}. ${b.title}${b.author ? ' – ' + b.author : ''}`;
    const x = giftDetails(b, o);
    if (x.length) t += `\n   ${x.join(' · ')}`;
    const l = o.link ? giftLink(b) : '';
    if (l) t += `\n   ${l}`;
    t += '\n';
  });
  if (o.ed) t += '\nWichtig: bitte genau diese Ausgabe (gleiche Sprecherin bzw. gleicher Sprecher).';
  return t.trim();
}

/* ---------- Bild ---------- */
/* Zeilenumbruch statt Abschneiden: höchstens max Zeilen, erst die letzte wird gekürzt */
export function wrap(x, t, w, max) {
  const words = String(t).split(/\s+/).filter(Boolean),
    out = [];
  let line = '';
  for (const wd of words) {
    const tr = line ? line + ' ' + wd : wd;
    if (x.measureText(tr).width <= w || !line) line = tr;
    else {
      out.push(line);
      line = wd;
    }
  }
  if (line) out.push(line);
  if (out.length > max) {
    const keep = out.slice(0, max);
    let l = out.slice(max - 1).join(' ');
    while (l.length > 1 && x.measureText(l + '…').width > w) l = l.slice(0, -1);
    keep[max - 1] = l + '…';
    return keep;
  }
  return out;
}
const F = 'Manrope, system-ui, sans-serif',
  W = 1080,
  HMAX = 1920 /* Hochformat wie ein Handy-Bildschirm */,
  TXW = W - 240,
  CV = 112; /* Cover im Bild */
/* Zeilen eines Eintrags: Titel (fett, bis 3 Zeilen), Autor·in, Details (bis 2 Zeilen) */
export function giftRows(x, b, o, cv) {
  const tw = cv ? TXW - CV - 24 : TXW;
  x.font = `800 38px ${F}`;
  const t = wrap(x, b.title, tw, 3);
  x.font = `600 30px ${F}`;
  const a = b.author ? wrap(x, b.author, tw, 1) : [];
  x.font = `600 28px ${F}`;
  const d = wrap(x, giftDetails(b, o).join(' · '), tw, 2);
  return {t, a, d, cv, h: Math.max(cv ? CV + 36 : 0, 34 + t.length * 46 + a.length * 38 + d.length * 36 + 22)};
}
const loadImg = src =>
  new Promise(ok => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });
export async function giftImages(L, o) {
  try {
    await document.fonts.ready;
  } catch (e) {}
  const m = document.createElement('canvas').getContext('2d'),
    I = await Promise.all(L.map(b => (covOf(b.id) ? loadImg(covOf(b.id)) : null))),
    R = L.map((b, i) => giftRows(m, b, o, I[i])),
    foot = o.ed ? 190 : 120,
    pages = [];
  /* Seiten nach Platz füllen */
  let cur = [],
    h = 300;
  R.forEach((r, i) => {
    if (cur.length && h + r.h + 14 > HMAX - foot) {
      pages.push(cur);
      cur = [];
      h = 300;
    }
    cur.push(i);
    h += r.h + 14;
  });
  if (cur.length || !pages.length) pages.push(cur);
  const out = [];
  for (let p = 0; p < pages.length; p++)
    out.push(
      await giftPage(
        pages[p].map(i => [L[i], R[i], i]),
        p,
        pages.length,
        o,
        L.length,
        foot
      )
    );
  return out;
}
export function giftPage(B, p, np, o, n, foot) {
  const H = Math.max(760, 300 + B.reduce((s, [, r]) => s + r.h + 14, 0) + foot),
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b2d7c');
  g.addColorStop(1, '#17183f');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#ff6a4d';
  x.globalAlpha = 0.18;
  x.beginPath();
  x.arc(W - 90, 110, 240, 0, Math.PI * 2);
  x.fill();
  x.globalAlpha = 1;
  x.fillStyle = '#ff6a4d';
  x.font = `800 34px ${F}`;
  x.fillText('HÖRPLAN', 72, 110);
  x.fillStyle = '#fff';
  x.font = `800 80px ${F}`;
  x.fillText('Meine Hörbuch-Wünsche', 72, 205, W - 144);
  x.fillStyle = 'rgba(255,255,255,.75)';
  x.font = `600 34px ${F}`;
  x.fillText(
    `Stand ${fdate(today())} · ${n} ${n === 1 ? 'Buch' : 'Bücher'}${np > 1 ? ` · Seite ${p + 1} von ${np}` : ''}`,
    72,
    262
  );
  let y = 300;
  for (const [, r, i] of B) {
    x.fillStyle = 'rgba(255,255,255,.1)';
    x.beginPath();
    x.roundRect(60, y, W - 120, r.h, 22);
    x.fill();
    let ly = y + 34 + 18;
    x.fillStyle = '#ff6a4d';
    x.font = `800 34px ${F}`;
    x.fillText(String(i + 1), 88, ly);
    const tx = r.cv ? 150 + CV + 24 : 150;
    if (r.cv) {
      x.save();
      x.beginPath();
      x.roundRect(150, y + 18, CV, CV, 12);
      x.clip();
      x.drawImage(r.cv, 150, y + 18, CV, CV);
      x.restore();
    }
    x.fillStyle = '#fff';
    x.font = `800 38px ${F}`;
    for (const l of r.t) {
      x.fillText(l, tx, ly);
      ly += 46;
    }
    x.fillStyle = 'rgba(255,255,255,.9)';
    x.font = `600 30px ${F}`;
    for (const l of r.a) {
      x.fillText(l, tx, ly - 4);
      ly += 38;
    }
    x.fillStyle = 'rgba(255,255,255,.7)';
    x.font = `600 28px ${F}`;
    for (const l of r.d) {
      x.fillText(l, tx, ly - 4);
      ly += 36;
    }
    y += r.h + 14;
  }
  if (o.ed) {
    x.fillStyle = '#ff6a4d';
    x.font = `700 30px ${F}`;
    x.fillText('Bitte genau diese Ausgabe – gleiche Sprecherin bzw. gleicher Sprecher.', 72, H - 110, W - 144);
  }
  x.fillStyle = 'rgba(255,255,255,.5)';
  x.font = `600 26px ${F}`;
  x.fillText('Erstellt mit Hörplan – Planen. Hören. Abhaken.', 72, H - 60);
  return new Promise(r => c.toBlob(r, 'image/png'));
}

/* ---------- Teilen-Fenster ---------- */
export let gimg = [];
export function giftShare(lid) {
  const L = S.books.filter(giftOpen);
  if (!L.length) {
    toast('Noch keine Wünsche – im Buch „🎁 Auf meiner Wunschliste“ anhaken');
    return;
  }
  sheetOnly('gsh');
  V.gsh = true;
  V.glEdit = lid === '__new' || !glLists().length ? 'new' : null;
  if (lid && glGet(lid)) {
    S.glCur = lid;
    persist();
  }
  openSheet2(`<h3>Wunschliste teilen</h3>
  <div id="glbox"></div>
  <div id="gmain">
  <div id="gimgs" class="gimgs"><p><span class="spin"></span></p></div>
  <label class="chk"><input type="checkbox" id="go_len"${S.gopt.len ? ' checked' : ''}> Längen anzeigen</label>
  <label class="chk"><input type="checkbox" id="go_link"${S.gopt.link ? ' checked' : ''}> Links zu Audible/Spotify mitschicken (im Text)</label>
  <label class="chk"><input type="checkbox" id="go_ed"${S.gopt.ed ? ' checked' : ''}> „Bitte genau diese Ausgabe“</label>
  <p class="meta w1" id="gmiss"></p>
  <span class="lbl">Bücher und Reihenfolge</span><ol class="gord" id="gord"></ol>
  <div class="acts"><button class="btn" id="gauto">Automatisch ordnen</button></div>
  <div class="acts"><button class="btn pri" id="gshare">Teilen</button><button class="btn" id="gcopy">Nur Text kopieren</button><button class="btn" id="gsave">Bild speichern</button><button class="btn" data-close>Schließen</button></div>
  <p class="meta">„Teilen“ öffnet das Teilen-Menü deines Handys, z. B. für WhatsApp: Bild und Text gehen zusammen raus.</p></div>`);
  giftRefresh();
}
let gTimer = 0;
export const glCur = () => (glGet(S.glCur) ? S.glCur : (glLists()[0] || [''])[0]);
const shTxt = l => (l.sh ? `verschickt am ${fdate(l.sh)}` : 'noch nicht verschickt');
export function glBox() {
  const cur = glCur(),
    edit = V.glEdit,
    L = glLists();
  if (!cur) {
    $('#glbox').innerHTML = `<label class="f" for="glin">Für wen ist die Liste?</label>
  <div class="glrow"><input type="text" id="glin" maxlength="40" placeholder="z. B. Für Christina" aria-label="Name der Liste"><button type="button" class="btn sm pri" id="glok">Anlegen</button></div>
  <p class="meta">Jede Liste ist für eine Person oder eine Runde. Steht ein Buch schon auf einer verschickten Liste, warnt die App – so wird nichts doppelt geschenkt.</p>`;
    setTimeout(() => $('#glin') && $('#glin').focus(), 30);
    return;
  }
  const l = glGet(cur);
  $('#glbox').innerHTML = `<label class="f" for="glsel">Liste</label>
  <div class="glrow"><select id="glsel" class="sel">${L.map(([k, x]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(x.n)} (${giftList(k).length})</option>`).join('')}<option value="__new">＋ Neue Liste …</option></select><button type="button" class="btn sm" id="glren">Umbenennen</button><button type="button" class="btn sm del" id="gldel">Löschen</button></div>
  ${edit ? `<div class="glrow"><input type="text" id="glin" maxlength="40" placeholder="z. B. Für Christina" value="${edit === 'ren' ? esc(l.n) : ''}" aria-label="Name der Liste"><button type="button" class="btn sm pri" id="glok">${edit === 'ren' ? 'Umbenennen' : 'Anlegen'}</button><button type="button" class="btn sm" id="glno">Abbrechen</button></div>` : ''}
  <p class="meta">„${esc(l.n)}“: ${shTxt(l)}. Auf einer Liste steht nur, was du einhakst – neue Wünsche kommen auf keine Liste.</p>`;
  if (edit) setTimeout(() => $('#glin') && $('#glin').focus(), 30);
}
const othTxt = (b, id) =>
  glOthers(b, id, false)
    .map(([, x]) => `„${esc(x.n)}“${x.sh ? ` (verschickt am ${fdate(x.sh)})` : ''}`)
    .join(', ');
export function giftRefresh() {
  if (!V.gsh) return;
  /* „Deine Listen“ im Hintergrund gleich mitziehen: neue, umbenannte, gelöschte Listen und Zahl der Wünsche */
  if (V.tab === 'wish') renderWish();
  const id = glCur();
  glBox();
  $('#gmain').classList.toggle('hide', !id);
  if (!id) return;
  const inc = new Set(glGet(id).i),
    A = giftOrdered(id),
    L = A.filter(b => inc.has(b.id)),
    R = A.filter(b => !inc.has(b.id)),
    N = R.filter(b => !glOthers(b, id, false).length),
    O = R.filter(b => glOthers(b, id, false).length);
  const off = b =>
    `<li data-gid="${esc(b.id)}" class="gx"><input type="checkbox" data-gx aria-label="„${esc(b.title)}“ auf diese Liste"><span><b>${esc(b.title)}</b><small class="meta">${esc(giftWhere(b))}${glOthers(b, id, false).length ? ' · auf ' + othTxt(b, id) : ''}</small></span></li>`;
  $('#gord').innerHTML =
    (L.length ? '' : '<li class="ghd meta">Noch nichts auf dieser Liste – unten einhaken.</li>') +
    L.map((b, i) => {
      const w = glOthers(b, id, true);
      return `<li data-gid="${esc(b.id)}"${w.length ? ' class="gdup"' : ''}><input type="checkbox" checked data-gx aria-label="„${esc(b.title)}“ auf dieser Liste"><span><b>${esc(b.title)}</b><small class="meta">${esc(giftWhere(b))}</small>${w.length ? `<small class="gw">⚠ auch auf ${w.map(([, x]) => `„${esc(x.n)}“ (verschickt am ${fdate(x.sh)})`).join(', ')}</small>` : ''}</span><button type="button" class="ib2" data-gup aria-label="„${esc(b.title)}“ nach oben"${i ? '' : ' disabled'}>↑</button><button type="button" class="ib2" data-gdn aria-label="„${esc(b.title)}“ nach unten"${i < L.length - 1 ? '' : ' disabled'}>↓</button></li>`;
    }).join('') +
    (N.length
      ? `<li class="ghd"><b>Neu – noch auf keiner Liste (${N.length})</b> <button type="button" class="lnk" id="gall">alle einhaken</button></li>` +
        N.map(off).join('')
      : '') +
    (O.length ? `<li class="ghd"><b>Auf anderen Listen (${O.length})</b></li>` + O.map(off).join('') : '');
  $('#gshare').disabled = !L.length;
  {
    const nn = L.filter(b => !b.narrator.trim()),
      nl = L.filter(b => !b.min);
    $('#gmiss').innerHTML =
      nn.length || nl.length
        ? `Fehlende Angaben – im Buch ergänzen, damit die richtige Ausgabe gefunden wird:${nn.length ? `<br>ohne Sprecher·in: ${nn.map(b => `<button type="button" class="lnk" data-gfix="${esc(b.id)}">${esc(b.title)}</button>`).join(', ')}` : ''}${nl.length ? `<br>ohne Länge: ${nl.map(b => `<button type="button" class="lnk" data-gfix="${esc(b.id)}">${esc(b.title)}</button>`).join(', ')}` : ''}`
        : '';
    $('#gmiss').classList.toggle('hide', !nn.length && !nl.length);
  }
  clearTimeout(gTimer);
  gTimer = setTimeout(async () => {
    const bl = await giftImages(L, S.gopt);
    if (!V.gsh) return;
    for (const u of gimg) URL.revokeObjectURL(u.url);
    gimg = bl.filter(Boolean).map((b, i) => ({
      blob: b,
      url: URL.createObjectURL(b),
      file: `wunschliste${bl.length > 1 ? '-' + (i + 1) : ''}.png`
    }));
    $('#gimgs').innerHTML = gimg
      .map(
        (g, i) =>
          `<img src="${g.url}" class="cardimg" alt="Wunschliste als Bild${gimg.length > 1 ? ', Seite ' + (i + 1) : ''}">`
      )
      .join('');
  }, 250);
}
/* Reihenfolge fürs Teilen festhalten (alle aktuellen Wünsche nummeriert) */
export function giftMove(id, d) {
  const lid = glCur(),
    L = giftList(lid),
    i = L.findIndex(b => b.id === id),
    j = i + d;
  if (i < 0 || j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]];
  const l = glGet(lid),
    keep = new Set(L.map(b => b.id));
  l.o = [...L.map(b => b.id), ...l.o.filter(x => !keep.has(x))];
  glTouch(l);
  giftRefresh();
  const btn = document.querySelector(`[data-gid="${CSS.escape(id)}"] [data-g${d < 0 ? 'up' : 'dn'}]`);
  if (btn && !btn.disabled) btn.focus();
  toast(`„${L[j].title}“ jetzt Platz ${j + 1} von ${L.length}`);
}

/* ---------- Geschenkt bekommen ---------- */
/* ---------- Bekommen: wer hat mir was geschenkt ---------- */
export const isGot = b => !!(b && (b.giftAt || b.giftFrom));
export const GOT_NONE = 'Ohne Angabe';
/* bisher verwendete Namen, häufigste zuerst (für Vorschläge) */
export function gotNames() {
  const n = {};
  for (const b of S.books) {
    const w = (b.giftFrom || '').trim();
    if (w) n[w] = (n[w] || 0) + 1;
  }
  return Object.entries(n)
    .sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0], 'de'))
    .map(x => x[0]);
}
export const gotYears = () =>
  [
    ...new Set(
      S.books
        .filter(isGot)
        .map(b => +(b.giftAt || '').slice(0, 4))
        .filter(Boolean)
    )
  ].sort((a, b) => b - a);
/* Gruppen nach Person (Groß-/Kleinschreibung egal), meiste Geschenke zuerst; y = 0: alle Jahre */
export function gotGroups(y = 0) {
  const g = new Map();
  for (const b of S.books) {
    if (!isGot(b) || (y && +(b.giftAt || '').slice(0, 4) !== y)) continue;
    const w = (b.giftFrom || '').trim() || GOT_NONE,
      k = w.toLowerCase();
    if (!g.has(k)) g.set(k, {n: w, L: []});
    g.get(k).L.push(b);
  }
  for (const v of g.values())
    v.L.sort((p, q) => (q.giftAt || '').localeCompare(p.giftAt || '') || p.title.localeCompare(q.title, 'de'));
  return [...g.values()].sort(
    (p, q) => (p.n === GOT_NONE) - (q.n === GOT_NONE) || q.L.length - p.L.length || p.n.localeCompare(q.n, 'de')
  );
}
const gotState = b =>
  b.status === 'done'
    ? '✓ gehört' + (b.rating ? ' · ' + '★'.repeat(b.rating) : '')
    : b.status === 'dnf'
      ? 'abgebrochen'
      : b.heard > 0 || b.status === 'run' || b.status === 'pause'
        ? 'läuft'
        : 'noch nicht begonnen';
export function gotHTML(q = '') {
  const ys = gotYears(),
    y = ys.includes(V.gotY) ? V.gotY : 0,
    G = gotGroups(y)
      .map(g => ({...g, all: g.L, L: g.L.filter(b => qHit(b, q) || g.n.toLowerCase().includes(q))}))
      .filter(g => g.L.length),
    n = G.reduce((s, g) => s + g.L.length, 0);
  if (!S.books.some(isGot))
    return `<p class="meta">Noch keine Geschenke. Hast du einen Wunsch bekommen, tippe im Buch auf „🎁 Geschenkt bekommen“ und trag ein, von wem.</p>`;
  return `<p class="meta">${n} ${n === 1 ? 'Buch' : 'Bücher'} geschenkt bekommen${y ? ' ' + y : ''}${q ? ` – passend zur Suche · <button type="button" class="lnk" data-wqclr>Suche leeren</button>` : ''}.</p>
  ${ys.length ? `<div class="chips">${[0, ...ys].map(v => `<button class="chip" data-gy="${v}" aria-pressed="${v === y}">${v || 'Alle Jahre'}</button>`).join('')}</div>` : ''}
  ${G.map(
    g => `<div class="gotg"><div class="gotn"><span><b>${esc(g.n)}</b><small class="meta"> · ${g.L.length} ${g.L.length === 1 ? 'Buch' : 'Bücher'} · ${Math.round(g.L.reduce((s, b) => s + (b.min || 0), 0) / 60)} Std.${g.n !== GOT_NONE && g.L.some(b => !b.thankAt) ? ` · ${g.L.filter(b => !b.thankAt).length} noch ohne Danke` : ''}</small></span>${g.n === GOT_NONE ? '' : `<button type="button" class="btn sm" data-gthank="${esc(g.n)}">💝 Danke</button>`}</div>
    <div class="wl">${g.L.map(b => `<div class="row wrow" data-wid="${esc(b.id)}">${covImg(b.id, 'cvs')}<button class="rb" data-wopen><b>${esc(b.title || 'Ohne Titel')}</b><small>${esc([b.author, b.giftAt ? fdate(b.giftAt) : '', gotState(b), b.thankAt ? '💝 bedankt' : ''].filter(Boolean).join(' · '))}</small></button></div>`).join('')}</div></div>`
  ).join('')}
  <p class="meta">Name oder Datum ändern: im Buch auf „ändern“ neben dem Geschenk tippen.</p>`;
}
export function thankCard(name, y = 0, ids = null) {
  const g = gotGroups(y).find(x => x.n.toLowerCase() === String(name).toLowerCase());
  const L = ids ? ids.map(find).filter(Boolean) : g ? g.L : [],
    done = L.filter(b => b.status === 'done'),
    best = Math.max(0, ...done.map(b => b.rating || 0));
  return {
    file: `hoerplan-danke-${String(name).replace(/[^a-zA-Z0-9äöüÄÖÜß]+/g, '-')}${y ? '-' + y : ''}.png`,
    title: `Danke, ${g ? g.n : name}!`,
    sub: `Diese Hörbücher hast du mir geschenkt${y ? ' · ' + y : ''}`,
    kpis: [
      [String(L.length), L.length === 1 ? 'Hörbuch' : 'Hörbücher'],
      [Math.round(L.reduce((s, b) => s + (b.min || 0), 0) / 60) + ' Std.', 'zum Hören'],
      [`${done.length} / ${L.length}`, 'schon gehört'],
      [best ? '★'.repeat(best) : '–', 'beste Bewertung']
    ],
    list: L.map(b => `${b.title}${b.author ? ' – ' + b.author : ''}${b.status === 'done' ? '  ✓' : ''}`),
    listTitle: 'Deine Geschenke',
    foot: `Erstellt mit Hörplan – Planen. Hören. Abhaken. · ${fdate(today())}`
  };
}
/* ---------- Danke sagen: Auswahl, Bild und Text, gemerkt pro Buch ---------- */
const andList = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]);
export const thankGreet = name => S.thg[String(name).toLowerCase()] || `Hallo ${name},`;
export function thankText(name, L) {
  const t = L.map(b => `„${b.title}“`),
    heard = L.filter(b => b.status === 'done');
  let s = `${thankGreet(name)}\n\nvielen Dank für ${andList(t)}! Ich habe mich sehr darüber gefreut.`;
  if (heard.length)
    s += `\n\n${heard.length === 1 ? 'Schon gehört' : 'Schon gehört'}: ${andList(heard.map(b => `„${b.title}“${b.rating ? ' ' + '★'.repeat(b.rating) : ''}`))}.`;
  return s;
}
let tTimer = 0;
export function thankShare(name) {
  const g = gotGroups(0).find(x => x.n.toLowerCase() === String(name).toLowerCase());
  if (!g) return;
  const open = g.L.filter(b => !b.thankAt);
  sheetOnly('tsh');
  V.tsh = {n: g.n, sel: new Set((open.length ? open : g.L).map(b => b.id)), q: open.length ? 'open' : 'all'};
  openSheet2(`<h3>💝 Danke, ${esc(g.n)}!</h3>
  <div id="timg" class="gimgs"><p><span class="spin"></span></p></div>
  <label class="f" for="tgreet">Anrede</label><input type="text" id="tgreet" maxlength="120" value="${esc(thankGreet(g.n))}">
  <pre class="ttext" id="ttext"></pre>
  <span class="lbl">Welche Geschenke?</span><div class="chips" id="tq"></div>
  <ul class="dl tsel" id="tsel"></ul>
  <div class="acts"><button class="btn pri" id="tshare">Teilen</button><button class="btn" id="tcopy">Nur Text kopieren</button><button class="btn" id="tsave">Bild speichern</button><button class="btn" data-close>Schließen</button></div>
  <p class="meta">Danach fragt die App, ob du dich bedankt hast – diese Bücher sind beim nächsten Mal nicht mehr vorgewählt.</p>`);
  thankRefresh();
}
export function thankRefresh() {
  const t = V.tsh;
  if (!t) return;
  const g = gotGroups(0).find(x => x.n.toLowerCase() === t.n.toLowerCase());
  if (!g) return;
  const dates = [...new Set(g.L.map(b => b.giftAt).filter(Boolean))].sort().reverse(),
    nOpen = g.L.filter(b => !b.thankAt).length;
  $('#tq').innerHTML = [
    nOpen ? ['open', `Noch ohne Danke (${nOpen})`] : null,
    ...dates.map(d => [d, `${fdate(d)} (${g.L.filter(b => b.giftAt === d).length})`]),
    ['all', `Alle (${g.L.length})`]
  ]
    .filter(Boolean)
    .map(([k, l]) => `<button type="button" class="chip" data-tq="${k}" aria-pressed="${t.q === k}">${esc(l)}</button>`)
    .join('');
  $('#tsel').innerHTML = g.L.map(
    b =>
      `<li class="${t.sel.has(b.id) ? '' : 'off'}"><label class="chk"><input type="checkbox" data-tx="${esc(b.id)}"${t.sel.has(b.id) ? ' checked' : ''}> <span><b>${esc(b.title)}</b><small class="meta"> · ${b.giftAt ? fdate(b.giftAt) : 'ohne Datum'}${b.thankAt ? ' · 💝 bedankt am ' + fdate(b.thankAt) : ''}</small></span></label></li>`
  ).join('');
  const L = g.L.filter(b => t.sel.has(b.id));
  $('#ttext').textContent = L.length ? thankText(t.n, L) : 'Kein Buch ausgewählt.';
  clearTimeout(tTimer);
  tTimer = setTimeout(async () => {
    if (!V.tsh || !$('#timg')) return;
    if (!L.length) {
      V.tsh.blob = null;
      $('#timg').innerHTML = '<p class="meta">Kein Buch ausgewählt.</p>';
      return;
    }
    const o = thankCard(
      t.n,
      0,
      L.map(b => b.id)
    );
    let blob = null;
    try {
      blob = await drawCard(o);
    } catch (e) {}
    if (!V.tsh || !$('#timg')) return;
    if (V.tsh.url) URL.revokeObjectURL(V.tsh.url);
    V.tsh.blob = blob;
    V.tsh.file = o.file;
    V.tsh.url = blob ? URL.createObjectURL(blob) : '';
    $('#timg').innerHTML = blob
      ? `<img src="${V.tsh.url}" alt="Danke-Bild" class="cardimg">`
      : '<p class="meta">Das Bild ist hier nicht möglich – der Text geht trotzdem.</p>';
  }, 120);
}
async function thankDone() {
  const t = V.tsh;
  if (!t) return;
  const L = [...t.sel].map(find).filter(Boolean);
  if (!L.length) return;
  if (
    !(await ask(
      'Danke gesagt?',
      `${L.length === 1 ? `„${L[0].title}“` : L.length + ' Bücher'} als bedankt merken? Beim nächsten Danke an ${t.n} sind ${L.length === 1 ? 'es' : 'sie'} dann nicht mehr vorgewählt.`,
      'Ja, bedankt',
      'Später'
    ))
  )
    return;
  const d = today();
  change(
    () => L.forEach(b => (b.thankAt = d)),
    `💝 ${L.length === 1 ? '1 Buch' : L.length + ' Bücher'} als bedankt gemerkt`
  );
  closeSheet2();
}
/* Geschenkt bekommen – auch zum Nachtragen oder Ändern von Name und Datum */
export function giftedSheet(b) {
  sheetOnly('');
  V.gid = b.id;
  const ed = isGot(b) && !b.gift,
    names = gotNames();
  openSheet2(`<h3>🎁 „${esc(b.title)}“ ${ed ? '– Geschenk ändern' : 'geschenkt bekommen'}</h3>
  <label class="f" for="gfrom">Von wem? (optional)</label><input type="text" id="gfrom" autocomplete="off" maxlength="80" list="gfroml" value="${ed ? esc(b.giftFrom || '') : ''}">
  <datalist id="gfroml">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
  ${
    names.length
      ? `<div class="chips gfc">${names
          .slice(0, 6)
          .map(n => `<button type="button" class="chip" data-gname="${esc(n)}">${esc(n)}</button>`)
          .join('')}</div>`
      : ''
  }
  <label class="f" for="gat">Wann?</label><input type="date" id="gat" value="${ed && b.giftAt ? b.giftAt : today()}">
  ${ed ? '' : `<p class="meta">Das Buch gilt dann als vorhanden${b.src === 'spo' ? ' (Spotify: „Gekauft“)' : ''} und verschwindet von der Wunschliste.</p>`}
  <div class="acts"><button class="btn pri" id="gok">${ed ? 'Speichern' : 'Übernehmen'}</button>${ed ? '<button class="btn del" id="gdel">Kein Geschenk</button>' : ''}<button class="btn" data-close>Abbrechen</button></div>`);
  setTimeout(() => $('#gfrom') && !ed && $('#gfrom').focus(), 60);
}

export function init() {
  $('#sh2').addEventListener('input', e => {
    if (e.target.id !== 'tgreet' || !V.tsh) return;
    S.thg[V.tsh.n.toLowerCase()] = e.target.value.slice(0, 120);
    persist();
    $('#ttext').textContent = (() => {
      const g = gotGroups(0).find(x => x.n.toLowerCase() === V.tsh.n.toLowerCase()),
        L = g ? g.L.filter(b => V.tsh.sel.has(b.id)) : [];
      return L.length ? thankText(V.tsh.n, L) : 'Kein Buch ausgewählt.';
    })();
  });
  $('#sh2').addEventListener('click', async e => {
    if (V.tsh) {
      const q = e.target.closest('[data-tq]');
      if (q) {
        const g = gotGroups(0).find(x => x.n.toLowerCase() === V.tsh.n.toLowerCase()),
          k = q.dataset.tq;
        V.tsh.q = k;
        V.tsh.sel = new Set(
          g.L.filter(b => (k === 'all' ? true : k === 'open' ? !b.thankAt : b.giftAt === k)).map(b => b.id)
        );
        thankRefresh();
        return;
      }
      const tx = e.target.closest('[data-tx]');
      if (tx) {
        if (tx.checked) V.tsh.sel.add(tx.dataset.tx);
        else V.tsh.sel.delete(tx.dataset.tx);
        V.tsh.q = '';
        thankRefresh();
        return;
      }
      if (e.target.id === 'tcopy' || e.target.id === 'tshare' || e.target.id === 'tsave') {
        const g = gotGroups(0).find(x => x.n.toLowerCase() === V.tsh.n.toLowerCase()),
          L = g ? g.L.filter(b => V.tsh.sel.has(b.id)) : [];
        if (!L.length) return toast('Erst mindestens ein Buch auswählen');
        const text = thankText(V.tsh.n, L),
          blob = V.tsh.blob;
        let ok = false;
        if (e.target.id === 'tcopy')
          try {
            await navigator.clipboard.writeText(text);
            toast('Text kopiert');
            ok = true;
          } catch (x) {
            toast('Kopieren nicht möglich');
          }
        if (e.target.id === 'tsave' && blob)
          try {
            await LOCAL_DL.save({filename: V.tsh.file, data: blob});
            ok = true;
          } catch (x) {}
        if (e.target.id === 'tshare') {
          try {
            const files = blob ? [new File([blob], V.tsh.file, {type: 'image/png'})] : [];
            if (files.length && navigator.canShare && navigator.canShare({files})) await navigator.share({files, text});
            else if (navigator.share) await navigator.share({text});
            else {
              await navigator.clipboard.writeText(text);
              toast('Teilen geht hier nicht – Text kopiert');
            }
            ok = true;
          } catch (x) {}
        }
        if (ok) thankDone();
        return;
      }
    }
    const gn = e.target.closest('[data-gname]');
    if (gn && $('#gfrom')) {
      $('#gfrom').value = gn.dataset.gname;
      return;
    }
    if (e.target.id === 'gdel' && V.gid) {
      const b = find(V.gid);
      V.gid = null;
      closeSheet2();
      if (b)
        change(() => {
          b.giftFrom = '';
          b.giftAt = '';
        }, `„${b.title}“ ist nicht mehr als Geschenk eingetragen`);
      return;
    }
    if (e.target.id === 'gok' && V.gid) {
      const b = find(V.gid),
        typed = $('#gfrom').value.trim(),
        /* gleicher Name in anderer Schreibweise: den schon verwendeten nehmen */
        who = gotNames().find(n => n.toLowerCase() === typed.toLowerCase()) || typed,
        at = /^\d{4}-\d\d-\d\d$/.test($('#gat').value) ? $('#gat').value : today();
      V.gid = null;
      closeSheet2();
      if (!b) return;
      if (isGot(b) && !b.gift) {
        change(
          () => {
            b.giftFrom = who;
            b.giftAt = at;
          },
          `🎁 Geschenk geändert${who ? ' – von ' + who : ''}`
        );
        return;
      }
      change(
        () => {
          b.owned = true;
          b.gift = false;
          b.giftOrd = 0;
          b.giftFrom = who;
          b.giftAt = at;
        },
        `🎁 „${b.title}“ ist jetzt vorhanden${who ? ' – Geschenk von ' + who : ''}`
      );
      if (isWish(b)) setTimeout(() => wishPlanSheet(b), 400);
      return;
    }
    if (!V.gsh) return;
    const li = e.target.closest('[data-gid]');
    if (li && e.target.closest('[data-gup]')) return giftMove(li.dataset.gid, -1);
    if (li && e.target.closest('[data-gdn]')) return giftMove(li.dataset.gid, 1);
    const fx = e.target.closest('[data-gfix]');
    if (fx) {
      closeSheet2();
      openSheet(fx.dataset.gfix);
      return;
    }
    if (e.target.id === 'gall') {
      const l = glGet(glCur());
      l.i = [...new Set([...l.i, ...glNone().map(b => b.id)])];
      glTouch(l);
      giftRefresh();
      return;
    }
    if (e.target.id === 'gauto') {
      const l = glGet(glCur());
      l.o = [];
      glTouch(l);
      giftRefresh();
      toast('Wünsche automatisch geordnet');
      return;
    }
    if (e.target.id === 'glren') {
      V.glEdit = 'ren';
      glBox();
      return;
    }
    if (e.target.id === 'glno') {
      V.glEdit = null;
      if (!glCur()) closeSheet2();
      else glBox();
      return;
    }
    if (e.target.id === 'glok') {
      const n = $('#glin').value.trim().slice(0, 40);
      if (!n) return;
      if (V.glEdit === 'ren') {
        const l = glGet(glCur());
        l.n = n;
        glTouch(l);
      } else {
        const id = 'l' + Date.now().toString(36),
          first = !glLists().length,
          nn = first ? glNone().map(b => b.id) : [];
        S.gl[id] = {n, o: [], i: nn, x: [], sh: '', t: Date.now()};
        S.glCur = id;
        persist();
        if (nn.length) toast(`${nn.length} Wünsche übernommen – abhaken, was nicht auf diese Liste soll`);
      }
      V.glEdit = null;
      giftRefresh();
      return;
    }
    if (e.target.id === 'gldel') {
      const l = glGet(glCur());
      if (
        !(await ask('Liste löschen?', `Die Liste „${l.n}“ wird gelöscht. Deine Wünsche bleiben erhalten.`, 'Löschen'))
      )
        return;
      S.gl[glCur()] = {n: l.n, o: [], i: [], x: [], t: Date.now(), del: true};
      S.glCur = '';
      persist();
      giftRefresh();
      return;
    }
    if (!['gcopy', 'gsave', 'gshare'].includes(e.target.id)) return;
    const lid = glCur(),
      l = glGet(lid);
    if (!l) return;
    /* vorher: schon auf einer anderen verschickten Liste? */
    const D = glDup(lid);
    if (D.length) {
      const ok = await ask(
        'Schon auf einer anderen Liste',
        `${andList(D.map(b => `„${b.title}“`))} ${D.length === 1 ? 'steht' : 'stehen'} schon auf einer verschickten Liste (${[...new Set(D.flatMap(b => glOthers(b, lid, true).map(([, x]) => x.n)))].join(', ')}). Dann wird es vielleicht doppelt geschenkt.`,
        'Trotzdem teilen',
        'Herausnehmen'
      );
      if (!ok) {
        const dx = new Set(D.map(b => b.id));
        l.i = l.i.filter(x => !dx.has(x));
        glTouch(l);
        giftRefresh();
        toast(`${D.length} ${D.length === 1 ? 'Buch' : 'Bücher'} von „${l.n}“ genommen`);
        return;
      }
    }
    const L = giftList(lid),
      text = giftText(L, S.gopt);
    let done = false;
    if (e.target.id === 'gcopy') {
      try {
        await navigator.clipboard.writeText(text);
        toast('Text kopiert – in WhatsApp einfügen');
        done = true;
      } catch (x) {
        toast('Kopieren nicht möglich');
      }
    }
    if (e.target.id === 'gsave')
      for (const g of gimg)
        try {
          await LOCAL_DL.save({filename: g.file, data: g.blob});
          done = true;
        } catch (x) {}
    if (e.target.id === 'gshare') {
      const files = gimg.map(g => new File([g.blob], g.file, {type: 'image/png'}));
      try {
        if (files.length && navigator.canShare && navigator.canShare({files})) await navigator.share({files, text});
        else if (navigator.share) await navigator.share({text});
        else {
          await navigator.clipboard.writeText(text);
          toast('Teilen geht hier nicht – Text wurde kopiert');
        }
        done = true;
      } catch (x) {}
    }
    if (
      done &&
      (await ask(
        'Liste verschickt?',
        `Dann merkt sich die App „${l.n}“ als verschickt und warnt, wenn ein Buch daraus auch auf einer anderen Liste landet.`,
        'Ja, verschickt',
        'Später'
      ))
    ) {
      l.sh = today();
      glTouch(l);
      giftRefresh();
    }
  });
  $('#sh2').addEventListener('change', e => {
    if (!V.gsh) return;
    if (e.target.id === 'glsel') {
      if (e.target.value === '__new') V.glEdit = 'new';
      else {
        S.glCur = e.target.value;
        V.glEdit = null;
        persist();
      }
      giftRefresh();
      return;
    }
    if (e.target.dataset.gx != null) {
      const l = glGet(glCur()),
        id = e.target.closest('[data-gid]').dataset.gid;
      l.i = e.target.checked ? [...new Set([...l.i, id])] : l.i.filter(x => x !== id);
      glTouch(l);
      giftRefresh();
      return;
    }
    const k = {go_len: 'len', go_link: 'link', go_ed: 'ed'}[e.target.id];
    if (!k) return;
    S.gopt[k] = e.target.checked;
    persist();
    giftRefresh();
  });
}

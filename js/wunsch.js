/* Hörplan – wunsch: Wunschliste (🎁) aus allen noch nicht vorhandenen Büchern, Teilen als Bild und Text,
   „Geschenkt bekommen“. Die Reihenfolge fürs Teilen (giftOrd) gilt nur hier, Plan und Merkliste bleiben unberührt. */
import {covOf} from './cover.js';
import {openSheet} from './bearbeiten.js';
import {V} from './zustand.js';
import {$, MN, S, esc, fdate, find, isWish, kOf, persist, today} from './grundlagen.js';
import {change} from './speichern.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {LOCAL_DL} from './geraet.js';
import {splitNar} from './reihen.js';
import {wishPlanSheet} from './merkliste.js';

/* ---------- Liste ---------- */
export const giftOpen = b => b.gift && !b.owned && b.status !== 'done' && b.status !== 'dnf';
/* Grundordnung: Merkliste in ihrer Reihenfolge, dann eingeplante nach Monat */
export const giftAuto = (a, b) =>
  isWish(b) - isWish(a) || (isWish(a) ? a.order - b.order : kOf(a) - kOf(b) || a.order - b.order);
export function giftList() {
  const L = S.books.filter(giftOpen),
    own = L.filter(b => b.giftOrd > 0).sort((a, b) => a.giftOrd - b.giftOrd),
    rest = L.filter(b => !b.giftOrd).sort(giftAuto);
  return [...own, ...rest];
}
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
export function giftShare() {
  const L = giftList();
  if (!L.length) {
    toast('Noch keine Wünsche – im Buch „🎁 Auf meiner Wunschliste“ anhaken');
    return;
  }
  sheetOnly('gsh');
  V.gsh = true;
  openSheet2(`<h3>Wunschliste teilen</h3>
  <div id="gimgs" class="gimgs"><p><span class="spin"></span></p></div>
  <label class="chk"><input type="checkbox" id="go_len"${S.gopt.len ? ' checked' : ''}> Längen anzeigen</label>
  <label class="chk"><input type="checkbox" id="go_link"${S.gopt.link ? ' checked' : ''}> Links zu Audible/Spotify mitschicken (im Text)</label>
  <label class="chk"><input type="checkbox" id="go_ed"${S.gopt.ed ? ' checked' : ''}> „Bitte genau diese Ausgabe“</label>
  <p class="meta w1" id="gmiss"></p>
  <span class="lbl">Reihenfolge</span><ol class="gord" id="gord"></ol>
  <div class="acts"><button class="btn" id="gauto">Automatisch ordnen</button></div>
  <div class="acts"><button class="btn pri" id="gshare">Teilen</button><button class="btn" id="gcopy">Nur Text kopieren</button><button class="btn" id="gsave">Bild speichern</button><button class="btn" data-close>Schließen</button></div>
  <p class="meta">„Teilen“ öffnet das Teilen-Menü deines Handys, z. B. für WhatsApp: Bild und Text gehen zusammen raus.</p>`);
  giftRefresh();
}
let gTimer = 0;
export function giftRefresh() {
  if (!V.gsh) return;
  const L = giftList();
  $('#gord').innerHTML = L.map(
    (b, i) =>
      `<li data-gid="${esc(b.id)}"><span><b>${esc(b.title)}</b><small class="meta">${esc(giftWhere(b))}</small></span><button type="button" class="ib2" data-gup aria-label="„${esc(b.title)}“ nach oben"${i ? '' : ' disabled'}>↑</button><button type="button" class="ib2" data-gdn aria-label="„${esc(b.title)}“ nach unten"${i < L.length - 1 ? '' : ' disabled'}>↓</button></li>`
  ).join('');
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
  const L = giftList(),
    i = L.findIndex(b => b.id === id),
    j = i + d;
  if (i < 0 || j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]];
  change(() => L.forEach((b, k) => (b.giftOrd = k + 1)), '');
  giftRefresh();
  const btn = document.querySelector(`[data-gid="${CSS.escape(id)}"] [data-g${d < 0 ? 'up' : 'dn'}]`);
  if (btn && !btn.disabled) btn.focus();
  toast(`„${L[j].title}“ jetzt Platz ${j + 1} von ${L.length}`);
}

/* ---------- Geschenkt bekommen ---------- */
export function giftedSheet(b) {
  sheetOnly('');
  V.gid = b.id;
  openSheet2(`<h3>🎁 „${esc(b.title)}“ geschenkt bekommen</h3>
  <label class="f" for="gfrom">Von wem? (optional)</label><input type="text" id="gfrom" autocomplete="off" maxlength="80">
  <p class="meta">Das Buch gilt dann als vorhanden${b.src === 'spo' ? ' (Spotify: „Gekauft“)' : ''} und verschwindet von der Wunschliste.</p>
  <div class="acts"><button class="btn pri" id="gok">Übernehmen</button><button class="btn" data-close>Abbrechen</button></div>`);
  setTimeout(() => $('#gfrom') && $('#gfrom').focus(), 60);
}

export function init() {
  $('#sh2').addEventListener('click', async e => {
    if (e.target.id === 'gok' && V.gid) {
      const b = find(V.gid),
        who = $('#gfrom').value.trim();
      V.gid = null;
      closeSheet2();
      if (!b) return;
      change(
        () => {
          b.owned = true;
          b.gift = false;
          b.giftOrd = 0;
          b.giftFrom = who;
          b.giftAt = today();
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
    if (e.target.id === 'gauto') {
      change(() => S.books.forEach(b => (b.giftOrd = 0)), 'Wünsche automatisch geordnet');
      giftRefresh();
      return;
    }
    const L = giftList(),
      text = giftText(L, S.gopt);
    if (e.target.id === 'gcopy') {
      try {
        await navigator.clipboard.writeText(text);
        toast('Text kopiert – in WhatsApp einfügen');
      } catch (x) {
        toast('Kopieren nicht möglich');
      }
    }
    if (e.target.id === 'gsave')
      for (const g of gimg)
        try {
          await LOCAL_DL.save({filename: g.file, data: g.blob});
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
      } catch (x) {}
    }
  });
  $('#sh2').addEventListener('change', e => {
    if (!V.gsh) return;
    const k = {go_len: 'len', go_link: 'link', go_ed: 'ed'}[e.target.id];
    if (!k) return;
    S.gopt[k] = e.target.checked;
    persist();
    giftRefresh();
  });
}

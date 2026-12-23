/* Hörplan – wunsch: Wunschliste (🎁) aus allen noch nicht vorhandenen Büchern, Teilen als Bild und Text,
   „Geschenkt bekommen“. Die Reihenfolge fürs Teilen (giftOrd) gilt nur hier, Plan und Merkliste bleiben unberührt. */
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
  const q = [b.title, b.author].filter(Boolean).join(' ');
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
export const PER = 8;
export async function giftImages(L, o) {
  try {
    await document.fonts.ready;
  } catch (e) {}
  const pages = [];
  for (let i = 0; i < L.length; i += PER) pages.push(L.slice(i, i + PER));
  if (!pages.length) pages.push([]);
  const out = [];
  for (let p = 0; p < pages.length; p++) out.push(await giftPage(pages[p], p, pages.length, p * PER, o, L.length));
  return out;
}
export function giftPage(B, p, np, off, o, n) {
  /* Höhe passt sich der Zahl der Bücher an (voll: 8 Bücher ≈ 1350 px) */
  const W = 1080,
    H = Math.max(760, 300 + B.length * 128 + (o.ed ? 170 : 110)),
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
  x.globalAlpha = 0.18;
  x.beginPath();
  x.arc(W - 90, 110, 240, 0, Math.PI * 2);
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
  x.font = `800 80px ${F}`;
  x.fillText('Meine Hörbuch-Wünsche', 72, 205, W - 144);
  x.fillStyle = 'rgba(255,255,255,.75)';
  x.font = `600 34px ${F}`;
  x.fillText(
    `Stand ${fdate(today())} · ${n} ${n === 1 ? 'Buch' : 'Bücher'}${np > 1 ? ` · Seite ${p + 1} von ${np}` : ''}`,
    72,
    262
  );
  let y = 340;
  B.forEach((b, i) => {
    x.fillStyle = 'rgba(255,255,255,.1)';
    x.beginPath();
    x.roundRect(60, y - 52, W - 120, 112, 22);
    x.fill();
    x.fillStyle = '#ff6a4d';
    x.font = `800 34px ${F}`;
    x.fillText(String(off + i + 1), 88, y);
    x.fillStyle = '#fff';
    x.font = `800 38px ${F}`;
    x.fillText(fit(b.title + (b.author ? ' – ' + b.author : ''), W - 240), 150, y);
    x.fillStyle = 'rgba(255,255,255,.75)';
    x.font = `600 28px ${F}`;
    x.fillText(fit(giftDetails(b, o).join(' · '), W - 240), 150, y + 42);
    y += 128;
  });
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
  clearTimeout(gTimer);
  gTimer = setTimeout(async () => {
    const bl = await giftImages(L, S.gopt);
    if (!V.gsh) return;
    for (const u of gimg) URL.revokeObjectURL(u.url);
    gimg = bl
      .filter(Boolean)
      .map((b, i) => ({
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

/* Hörplan – quellen */
import {V} from './zustand.js';
import {$, S, SRC, audBuy, curK, hm, int, kOf, persist, spoNeed} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly} from './fenster.js';
import {mLabel, mShort, render} from './ansichten.js';
import {openSheet} from './bearbeiten.js';
import {runImport} from './import.js';
/* ---------- Quellen: Audible & Spotify ---------- */
/* Audible-Abo pausiert: in diesen Monaten kommen keine neuen Guthaben */
export const credPaused = k => S.cpz.a >= 0 && k >= S.cpz.a && k <= (S.cpz.b >= 0 ? S.cpz.b : S.cpz.a);
export function credPlan(n) {
  const c = S.cred,
    cur = curK(),
    k0 = c.k >= 0 ? c.k : cur,
    out = [];
  let bal = c.n;
  for (let k = k0; k < cur + n; k++) {
    if (k > k0 && !credPaused(k)) bal += c.per;
    const need = S.books.filter(b => kOf(b) === k && audBuy(b)).length;
    bal -= need;
    if (k >= cur) out.push({k, need, bal, spo: spoNeed(k)});
  }
  return out;
}
export function monthBadges(k) {
  if (k < curK()) return '';
  let t = '';
  const sp = spoNeed(k);
  if (sp)
    t += `<span class="mb${sp > S.spoQ * 60 ? ' warn' : ''}">Spotify ${Math.round(sp / 60)}/${S.spoQ} Std.${k === curK() && S.spoDay ? ` · neu am ${S.spoDay}.` : ''}</span>`;
  const need = S.books.filter(b => kOf(b) === k && audBuy(b)).length;
  if (need) {
    const r = credPlan(k - curK() + 1).find(x => x.k === k);
    t += `<span class="mb${r && r.bal < 0 ? ' warn' : ''}">Audible: ${need} kaufen${r ? ` · Guthaben danach ${r.bal}` : ''}</span>`;
  }
  return t ? `<div class="mbs">${t}</div>` : '';
}
export function credSum() {
  const rows = credPlan(12),
    neg = rows.find(r => r.bal < 0),
    last = rows[rows.length - 1],
    spo = rows.filter(r => r.spo > S.spoQ * 60).length;
  return {
    neg,
    last,
    spo,
    short: neg
      ? neg.k === curK()
        ? 'Guthaben reicht diesen Monat nicht'
        : `reicht bis ${mShort(neg.k - 1)}`
      : 'reicht 12 Monate'
  };
}
export function credSumHTML() {
  const c = credSum(),
    L = [];
  if (c.neg) {
    const miss = -c.last.bal,
      mo = Math.max(1, c.last.k - c.neg.k + 1);
    L.push(
      `Dein Audible-Guthaben ${c.neg.k === curK() ? 'reicht schon diesen Monat nicht' : `reicht bis <b>${mLabel(c.neg.k - 1)}</b>`}. Bis ${mLabel(c.last.k)} fehlen <b>${miss} Guthaben</b> – etwa ${(miss / mo).toLocaleString('de-DE', {maximumFractionDigits: 1})} zusätzliche pro Monat oder mehr Bücher über Spotify.`
    );
  } else L.push('Dein Audible-Guthaben reicht für die nächsten 12 Monate.');
  if (c.spo) L.push(`Spotify: In ${c.spo} ${c.spo === 1 ? 'Monat' : 'Monaten'} liegt der Plan über ${S.spoQ} Std.`);
  return `<div class="box csum">${L.map(x => `<p>${x}</p>`).join('')}</div>`;
}
export const pzOpts = (sel, none, from) => {
  const cur = curK(),
    lo = from >= 0 ? from : cur;
  return (
    `<option value="-1">${none}</option>` +
    Array.from({length: 24}, (_, i) => lo + i)
      .map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${mLabel(k)}</option>`)
      .join('')
  );
};
export function srcSetHTML() {
  const rows = credPlan(12).filter(r => r.need || r.spo);
  return `<div class="g2"><div><label class="f" for="cq">Spotify-Stunden pro Monat</label><select id="cq" class="sel">${[
    12, 27
  ]
    .concat(S.spoQ !== 12 && S.spoQ !== 27 ? [S.spoQ] : [])
    .map(
      v =>
        `<option value="${v}"${v === S.spoQ ? ' selected' : ''}>${v} Std.${v === 27 ? ' (mit Hörbücher+)' : ''}</option>`
    )
    .join('')}</select></div>
  <div><label class="f" for="cday">Spotify-Stunden erneuern sich am</label><select id="cday" class="sel"><option value="0">– nicht angegeben –</option>${Array.from(
    {length: 31},
    (_, i) => i + 1
  )
    .map(d => `<option value="${d}"${d === S.spoDay ? ' selected' : ''}>${d}. des Monats</option>`)
    .join('')}</select></div></div>
  <p class="meta">Zum Spotify-Kontingent zählen nur Bücher, die im Buch als „Hörbuch+“ markiert sind – nicht „Album“ und nicht „Gekauft“.${S.spoDay ? ` Geplant wird weiter nach Kalendermonaten; dein Kontingent erneuert sich am ${S.spoDay}.` : ''}</p>
  <div class="g2"><div><label class="f" for="cdef">Quelle für neue Bücher</label><select id="cdef" class="sel">${SRC.map(([k, l]) => `<option value="${k}"${k === S.defSrc ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
  <div class="g2"><div><label class="f" for="cn">Audible-Guthaben jetzt</label><input type="number" id="cn" class="sel" min="0" max="99" inputmode="numeric" value="${S.cred.n}"></div>
  <div><label class="f" for="cp">Neue Guthaben pro Monat</label><input type="number" id="cp" class="sel" min="0" max="12" inputmode="numeric" value="${S.cred.per}"></div></div>
  <div class="g2"><div><label class="f" for="cpa">Audible-Abo pausiert ab</label><select id="cpa" class="sel">${pzOpts(S.cpz.a, '– keine Pause –')}</select></div>
  <div><label class="f" for="cpb">bis einschließlich</label><select id="cpb" class="sel"${S.cpz.a < 0 ? ' disabled' : ''}>${pzOpts(S.cpz.b >= 0 ? S.cpz.b : S.cpz.a, '–', S.cpz.a)}</select></div></div>
  ${credSumHTML()}${rows.length ? `<details class="bcd"><summary><span class="bcn">Monate anzeigen</span><span class="meta">${rows.length}</span></summary><ul class="dl">${rows.map(r => `<li><span>${mLabel(r.k)}</span><small>${r.need ? `<span class="${r.bal < 0 ? 'w2' : ''}">${r.need} kaufen · Guthaben ${r.bal}</span>` : ''}${r.need && r.spo ? ' · ' : ''}${r.spo ? `<span class="${r.spo > S.spoQ * 60 ? 'w2' : ''}">Spotify ${Math.round(r.spo / 60)}/${S.spoQ} Std.</span>` : ''}</small></li>`).join('')}</ul></details>` : '<p class="meta">In den nächsten 12 Monaten ist nichts zu kaufen und keine Spotify-Zeit geplant.</p>'}`;
}

/* ---------- Einstieg für neue Nutzer ---------- */

export function openOnboard() {
  sheetOnly('ob');
  V.ob = {src: S.defSrc || 'aud', day: 60};
  openSheet2(`<h3>Willkommen beim Hörplan</h3>
  <p class="tagl">Planen. Hören. Abhaken.</p>
  <details class="bcd tvd"><summary><span class="bcn">▶ Kurzes Video: Was kann der Hörplan?</span><span class="meta">1:45</span></summary><video class="tvid" controls playsinline preload="none" poster="media/teaser.jpg" src="media/teaser.mp4" aria-label="Video: Was kann der Hörplan?"></video></details>
  <p class="meta">Dein eigener, privater Plan: Niemand sonst sieht deine Bücher (<a href="datenschutz.html">Datenschutz</a>). Drei kurze Fragen, dann geht es los.</p>
  <span class="lbl">1. Wo hörst du meistens?</span>
  <div class="seg" id="obsrc">${SRC.map(([k, l]) => `<button type="button" class="chip" data-obs="${k}" aria-pressed="${k === V.ob.src}">${l}</button>`).join('')}</div>
  <label class="f" for="obt">2. Wie viel hörst du ungefähr pro Tag? <span id="obv"></span></label>
  <input type="range" id="obt" min="15" max="300" step="15" value="${V.ob.day}" class="rng" aria-label="Hörzeit pro Tag">
  <span class="lbl">3. Deine ersten Bücher</span>
  <p class="meta">Am schnellsten: Screenshots deiner Bibliothek oder Merkliste in Audible bzw. Spotify. Die App liest Titel, Autor und Länge. Danach verteilt „Umplanen“ die Bücher auf die Monate.</p>
  <div class="acts"><span class="btn filebtn pri" id="obimp">Per Screenshot importieren<input type="file" id="obf" accept="image/*" multiple aria-label="Screenshots auswählen"></span><button class="btn" id="obadd">Buch eintippen</button></div>
  <div class="acts"><button class="btn" id="obdone">Erst einmal umsehen</button></div>
  <p class="meta"><a href="#" data-guide>Anleitung: alle Funktionen ansehen</a></p>`);
  $('#obv').textContent = hm(V.ob.day) + ' Std.';
}
export function obFinish() {
  if (!V.ob) return;
  S.defSrc = V.ob.src;
  S.pm = 'own';
  S.perDay = V.ob.day;
  S.onb = true;
  V.ob = null;
  persist();
  closeSheet2();
  render();
}

export function init() {
  $('#vset').addEventListener('change', e => {
    const id = e.target.id;
    if (!['cq', 'cdef', 'cn', 'cp', 'cday', 'cpa', 'cpb'].includes(id)) return;
    if (id === 'cq') S.spoQ = +e.target.value;
    if (id === 'cday') S.spoDay = int(e.target.value, 0, 31, 0);
    if (id === 'cpa') {
      const a = +e.target.value;
      S.cpz = a < 0 ? {a: -1, b: -1} : {a, b: Math.max(a, S.cpz.b)};
    }
    if (id === 'cpb') S.cpz = {a: S.cpz.a, b: +e.target.value < 0 ? S.cpz.a : Math.max(S.cpz.a, +e.target.value)};
    if (id === 'cdef') S.defSrc = e.target.value;
    if (id === 'cn') {
      S.cred.n = int(e.target.value, 0, 99, 0);
      S.cred.k = curK();
    }
    if (id === 'cp') S.cred.per = int(e.target.value, 0, 12, 1);
    persist();
    render();
  });
  $('#sh2').addEventListener('click', e => {
    if (!V.ob) return;
    const c = e.target.closest('[data-obs]');
    if (c) {
      V.ob.src = c.dataset.obs;
      for (const x of document.querySelectorAll('#obsrc [data-obs]')) x.setAttribute('aria-pressed', x === c);
      return;
    }
    if (e.target.id === 'obadd') {
      obFinish();
      openSheet(null);
      return;
    }
    if (e.target.id === 'obdone') {
      obFinish();
      return;
    }
  });
  $('#sh2').addEventListener('input', e => {
    if (V.ob && e.target.id === 'obt') {
      V.ob.day = +e.target.value;
      $('#obv').textContent = hm(V.ob.day) + ' Std.';
    }
  });
  $('#sh2').addEventListener('change', e => {
    if (V.ob && e.target.id === 'obf') {
      const f = [...e.target.files];
      e.target.value = '';
      obFinish();
      if (f.length) runImport(f);
    }
  });
  $('#list').addEventListener('click', e => {
    if (e.target.closest('#obopen')) openOnboard();
  });
}

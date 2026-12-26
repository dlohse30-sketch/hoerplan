/* Hörplan – hoerstand */
import {isOpenW, isWish} from './grundlagen.js';
import {V} from './zustand.js';
import {ocrStand} from './ocr.js';
import {
  $,
  S,
  curK,
  dayKeyAgo,
  dupText,
  endOrder,
  esc,
  find,
  findDup,
  fmt,
  hm,
  isEst,
  isOpen,
  kOf,
  mk,
  rem,
  str,
  sum,
  today
} from './grundlagen.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {render} from './ansichten.js';
import {setTab} from './bearbeiten.js';
import {previewReplan} from './tempo.js';
import {norm, runImport} from './import.js';
import {okLogDay} from './erfolge.js';
import {colApply, colByTitle, colIdOf, colKids, colStart, colTot, colWhere} from './sammelband.js';
/* ---------- Hörstand ---------- */

export function standCands() {
  const cur = curK(),
    k = b => kOf(b);
  const open = S.books.filter(b => isOpen(b));
  const run = open.filter(b => b.status === 'run').sort((a, b) => k(a) - k(b) || a.order - b.order);
  const now = open.filter(b => b.status === 'open' && k(b) <= cur).sort((a, b) => k(a) - k(b) || a.order - b.order);
  const rest = open
    .concat(S.books.filter(b => isWish(b) && b.status === 'open'))
    .filter(b => !run.includes(b) && !now.includes(b))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  return {run, now, rest};
}
export function openStand(id) {
  const c = standCands(),
    t = new Date(),
    cur = curK();
  const first = id || (c.run.find(b => kOf(b) <= cur) || c.run[0] || c.now[0] || c.rest[0] || {}).id;
  sheetOnly('stand');
  V.stand = {id: first, mode: 'rem', neu: null, day: today()};
  const og = (l, a) =>
    a.length
      ? `<optgroup label="${l}">${a.map(b => `<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('')}</optgroup>`
      : '';
  openSheet2(`<h3>Hörstand</h3>
  <label class="f" for="hsb">Buch</label>
  <select id="hsb" class="sel">${og('Läuft', c.run)}${og('Aktueller Monat', c.now)}${og('Alle offenen Bücher', c.rest)}</select>
  <div id="hsneu" class="hide box" style="margin-top:10px"></div>
  <div class="acts"><span class="btn filebtn" id="hsimg">Aus Screenshot lesen<input type="file" id="hsf" accept="image/*" aria-label="Screenshot auswählen"></span></div>
  <p class="meta hide" id="hsmsg"></p>
  <span class="lbl">Eingeben als</span>
  <div class="seg" id="hsmode"><button type="button" class="chip" data-hm="rem" aria-pressed="true">Restzeit</button><button type="button" class="chip" data-hm="heard" aria-pressed="false">Gehört</button><button type="button" class="chip" data-hm="pct" aria-pressed="false">Prozent</button><button type="button" class="chip hide" data-hm="crem" aria-pressed="false">Rest im Sammelband</button></div>
  <div id="hsin" style="margin-top:10px"></div>
  <p class="meta" id="hsdl" style="margin:10px 0 0">Gehört: <b id="hsdt">heute</b> · <button type="button" class="lnk" id="hsdch" aria-expanded="false" aria-controls="hsday">ändern</button></p>
  <div class="seg hide" id="hsday" style="margin-top:6px">${[0, 1, 2].map(i => `<button type="button" class="chip" data-hd="${i}" aria-pressed="${i === 0}">${['Heute', 'Gestern', 'Vorgestern'][i]}</button>`).join('')}<input type="date" id="hsdate" class="sel" style="width:auto;margin:0" max="${today()}" min="${dayKeyAgo(60)}" value="${today()}" aria-label="Anderes Datum"></div>
  <p class="big2" id="hsp" style="font-size:20px" aria-live="polite"></p>
  <div class="acts"><button class="btn pri" id="hssave">Speichern</button><button class="btn" id="hsdone">Fertig – abhaken</button><button class="btn" data-close>Abbrechen</button></div>`);
  if (first) $('#hsb').value = first;
  standInputs();
}
export function standBook() {
  return V.stand && V.stand.neu ? V.stand.neu : find(V.stand && V.stand.id);
}
export function standInputs(fill) {
  const b = standBook(),
    el = $('#hsin');
  if (!el) return;
  if (!b) {
    el.innerHTML = '<p class="meta">Kein offenes Buch vorhanden.</p>';
    $('#hsp').textContent = '';
    return;
  }
  {
    const cc = document.querySelector('#hsmode [data-hm="crem"]');
    if (cc) cc.classList.toggle('hide', !b.cid);
    if (!b.cid && V.stand.mode === 'crem') V.stand.mode = 'rem';
  }
  const m = V.stand.mode,
    v = Math.max(
      0,
      Math.round(
        fill ??
          (m === 'crem'
            ? Math.max(0, colTot(b.cid) - colStart(b) - b.heard)
            : m === 'rem'
              ? Math.max(0, b.min - b.heard)
              : m === 'heard'
                ? b.heard
                : b.min
                  ? Math.round((b.heard / b.min) * 100)
                  : 0)
      )
    );
  el.innerHTML =
    m === 'pct'
      ? `<div class="hm"><input type="number" id="hsp1" min="0" max="100" inputmode="numeric" value="${v}" aria-label="Prozent gehört"> %</div>`
      : `<div class="hm"><input type="number" id="hsh" min="0" inputmode="numeric" value="${Math.floor(v / 60)}" aria-label="Stunden"> Std. <input type="number" id="hsm" min="0" max="59" inputmode="numeric" value="${v % 60}" aria-label="Minuten"> Min.</div>`;
  for (const x of document.querySelectorAll('#hsmode [data-hm]')) x.setAttribute('aria-pressed', x.dataset.hm === m);
  standPrev();
}
export function standHeard() {
  const b = standBook();
  if (!b) return 0;
  const m = V.stand.mode;
  if (m === 'pct') return Math.round((b.min * Math.min(100, Math.max(0, +$('#hsp1').value || 0))) / 100);
  if (m === 'crem') {
    const v = (Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0);
    return Math.min(b.min, Math.max(0, colTot(b.cid) - v - colStart(b)));
  }
  const v = (Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0);
  return Math.min(b.min, Math.max(0, m === 'rem' ? b.min - v : v));
}
export function standPrev() {
  const b = standBook(),
    p = $('#hsp');
  if (!b || !p) return;
  if (!b.min) {
    p.textContent = 'Länge fehlt – bitte zuerst beim Buch eintragen.';
    return;
  }
  if (V.stand.mode === 'crem') {
    const v = (Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0),
      w = colWhere(b.cid, v),
      k = colKids(b.cid),
      n = k.filter(x => x.ci < w.b.ci && x.status !== 'done').length;
    p.textContent = `→ Buch ${w.b.ci} von ${k.length}: „${w.b.title}“, ${w.b.min ? Math.round((w.h / w.b.min) * 100) : 0} % gehört${n ? ` · ${n} ${n === 1 ? 'Buch wird' : 'Bücher werden'} abgehakt` : ''}`;
    return;
  }
  const h = standHeard(),
    r = b.min - h,
    t = new Date(),
    cur = curK();
  let x = `→ ${Math.round((h / b.min) * 100)} % gehört, noch ${hm(r)} Std.`;
  if (!V.stand.neu && kOf(b) === cur) {
    const ms = S.books.filter(y => kOf(y) === cur && y.id !== b.id);
    x += ` · Monatsrest danach: ${fmt((sum(ms, rem) + r) / S.speed)}`;
  }
  p.textContent = x;
  const d = $('#hsdone');
  if (d) d.classList.toggle('pri', r <= 5);
}
export function standSave(done) {
  const b = standBook();
  if (!b) return;
  const h = done ? b.min : standHeard(),
    neu = V.stand.neu;
  if (b.cid && !neu) {
    const dy = okLogDay(V.stand.day) ? V.stand.day : today();
    const pos =
      V.stand.mode === 'crem' && !done
        ? Math.max(0, colTot(b.cid) - ((Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0)))
        : colStart(b) + h;
    let r;
    change(() => {
      r = colApply(b.cid, pos, dy);
    }, '');
    toast(
      r.cur
        ? `Hörstand gespeichert: ${r.cur.title}${r.n ? ` · ${r.n} abgehakt` : ''}`
        : `${r.n} ${r.n === 1 ? 'Buch' : 'Bücher'} abgehakt`,
      true
    );
    closeSheet2();
    V.stand = null;
    return;
  }
  change(
    () => {
      let x = b;
      const dy = okLogDay(V.stand.day) ? V.stand.day : today();
      if (neu) {
        const t = new Date(),
          y = t.getFullYear(),
          m = t.getMonth() + 1;
        x = mk({...neu, year: y, month: m, order: endOrder(y, m)});
        S.books.push(x);
      }
      x.heard = Math.min(h, x.min);
      x.upd = dy;
      if (done || (x.min && h >= x.min)) {
        x.status = 'done';
        x.heard = x.min;
        x.done = dy;
      } else x.status = h > 0 ? 'run' : 'open';
    },
    done ? `„${b.title}“ abgehakt` : `Hörstand gespeichert: ${b.title}`
  );
  closeSheet2();
  V.stand = null;
}
export async function standShot(file) {
  const msg = $('#hsmsg');
  if (!file || !msg) return;
  msg.classList.remove('hide');
  msg.innerHTML = '<span class="spin"></span>Screenshot wird gelesen … (beim ersten Mal etwas länger)';
  let d;
  try {
    d = await ocrStand(file);
  } catch (e) {
    if (!$('#hsmsg')) return;
    msg.textContent = 'Der Screenshot konnte nicht gelesen werden – bitte Restzeit eintippen.';
    return;
  }
  if (!V.stand || !$('#hsmsg')) return;
  if (!d || typeof d !== 'object' || !d.title) {
    const R0 = d && Number.isFinite(+d.remainingMin) && d.remainingMin !== null ? Math.round(+d.remainingMin) : null;
    if (R0 !== null && standBook()) {
      /* Restzeit gelesen, aber kein Buchtitel (neuer Player zeigt nur das Kapitel): für das gewählte Buch übernehmen */
      const sb = standBook();
      msg.textContent = `Restzeit gelesen: noch ${hm(R0)} Std. Den Buchtitel zeigt der Player nicht – übernommen für „${sb.title}“. Stimmt das Buch nicht, oben auswählen.`;
      V.stand.mode = 'rem';
      standInputs(Math.min(R0, sb.min || R0));
      return;
    }
    msg.textContent = 'Kein Player erkannt – bitte Restzeit eintippen.';
    return;
  }
  {
    const cid = colIdOf(d.matchId) || (!d.matchId || !find(String(d.matchId)) ? colByTitle(d.title) : null);
    if (cid && colKids(cid).length) {
      const R =
        Number.isFinite(+d.remainingMin) && d.remainingMin !== null ? Math.max(0, Math.round(+d.remainingMin)) : null;
      const w = R !== null ? colWhere(cid, R) : {b: colKids(cid).find(isOpen) || colKids(cid)[0]};
      V.stand.neu = null;
      V.stand.id = w.b.id;
      if (![...$('#hsb').options].some(o => o.value === w.b.id)) {
        const o = document.createElement('option');
        o.value = w.b.id;
        o.textContent = w.b.title;
        $('#hsb').appendChild(o);
      }
      $('#hsb').value = w.b.id;
      $('#hsneu').classList.add('hide');
      msg.textContent = `Erkannt: Sammelband „${w.b.ct}“${R !== null ? ` – noch ${hm(R)} Std. insgesamt` : ''}`;
      V.stand.mode = 'crem';
      standInputs(R !== null ? R : undefined);
      return;
    }
  }
  let b = d.matchId && find(String(d.matchId));
  if (b && !isOpenW(b)) b = null;
  if (!b) {
    const n = norm(d.title),
      open = S.books.filter(isOpenW);
    b = open.find(x => norm(x.title) === n || norm(x.title).startsWith(n) || n.startsWith(norm(x.title))) || null;
  }
  const R =
    Number.isFinite(+d.remainingMin) && d.remainingMin !== null ? Math.max(0, Math.round(+d.remainingMin)) : null;
  const L = Number.isFinite(+d.lengthMin) && +d.lengthMin > 0 ? Math.round(+d.lengthMin) : null;
  if (b) {
    V.stand.neu = null;
    V.stand.id = b.id;
    $('#hsb').value = b.id;
    $('#hsneu').classList.add('hide');
    if (L && (isEst(b.note) || !b.min)) {
      change(() => {
        b.min = L;
        if (isEst(b.note)) b.note = '';
      }, '');
    }
    msg.textContent = `Erkannt: ${b.title}${R !== null ? ` – noch ${hm(R)} Std.` : ''}`;
  } else {
    const t = str(d.title);
    V.stand.neu = {
      title: t,
      author: str(d.author),
      min: L || (R !== null ? R : 0),
      heard: 0,
      status: 'run',
      note: L ? '' : 'Länge fehlt'
    };
    const nb = $('#hsneu');
    nb.classList.remove('hide');
    {
      const dp = findDup({title: t, author: str(d.author)});
      nb.textContent = dp
        ? `${dupText(dp)}. Beim Speichern wird es zusätzlich im aktuellen Monat als „läuft“ angelegt (z. B. zum erneuten Hören).`
        : `„${t}“ steht noch nicht im Plan. Beim Speichern wird es im aktuellen Monat als „läuft“ angelegt.`;
    }
    msg.textContent = 'Erkannt: ' + t;
  }
  V.stand.mode = 'rem';
  const sb = standBook();
  standInputs(R !== null ? Math.min(R, sb.min) : undefined);
}

/* Gehört am: Tag wählen */
export const hsDayLabel = k =>
  k === dayKeyAgo(0)
    ? 'heute'
    : k === dayKeyAgo(1)
      ? 'gestern'
      : k === dayKeyAgo(2)
        ? 'vorgestern'
        : 'am ' + k.split('-').reverse().join('.');
export function hsSetDay(k) {
  V.stand.day = k;
  const di = $('#hsdate');
  if (di) di.value = k;
  const t = $('#hsdt');
  if (t) t.textContent = hsDayLabel(k);
  for (const x of document.querySelectorAll('#hsday [data-hd]'))
    x.setAttribute('aria-pressed', dayKeyAgo(+x.dataset.hd) === k);
}

export function init() {
  $('#sh2').addEventListener('change', e => {
    if (e.target.id === 'hsb' && V.stand) {
      V.stand.id = e.target.value;
      V.stand.neu = null;
      $('#hsneu').classList.add('hide');
      standInputs();
    }
    if (e.target.id === 'hsf') {
      const f = e.target.files[0];
      e.target.value = '';
      standShot(f);
    }
  });
  $('#sh2').addEventListener('input', e => {
    if (V.stand && /^hs(h|m|p1)$/.test(e.target.id)) standPrev();
  });
  $('#sh2').addEventListener('click', e => {
    if (!V.stand) return;
    const m = e.target.closest('[data-hm]');
    if (m) {
      const b = standBook();
      if (!b) return;
      const h = standHeard();
      V.stand.mode = m.dataset.hm;
      standInputs(
        V.stand.mode === 'crem'
          ? colTot(b.cid) - colStart(b) - h
          : V.stand.mode === 'rem'
            ? b.min - h
            : V.stand.mode === 'heard'
              ? h
              : b.min
                ? Math.round((h / b.min) * 100)
                : 0
      );
      return;
    }
    if (e.target.id === 'hssave') standSave(false);
    if (e.target.id === 'hsdone') standSave(true);
  });
  $('#standb').addEventListener('click', () => openStand());
  $('#replanb').addEventListener('click', previewReplan);
  for (const id of ['#impf', '#impf2'])
    $(id).addEventListener('change', e => {
      const f = [...e.target.files];
      e.target.value = '';
      runImport(f);
    });
  setTab();
  render();
  $('#sh2').addEventListener('click', e => {
    if (!V.stand) return;
    if (e.target.id === 'hsdch') {
      const d = $('#hsday'),
        open = d.classList.toggle('hide') === false;
      e.target.setAttribute('aria-expanded', open);
      e.target.textContent = open ? 'fertig' : 'ändern';
      return;
    }
    const c = e.target.closest('[data-hd]');
    if (c) hsSetDay(dayKeyAgo(+c.dataset.hd));
  });
  $('#sh2').addEventListener('change', e => {
    if (!V.stand || e.target.id !== 'hsdate') return;
    const k = e.target.value;
    if (!okLogDay(k)) {
      e.target.value = V.stand.day;
      toast('Nur heute bis 60 Tage zurück');
      return;
    }
    hsSetDay(k);
  });
}

/* Hörplan – einfach: einfacher Modus, geführte Einrichtung, erste Schritte und einmalige Hinweise */
import {V} from './zustand.js';
import {$, DEMO, MN, S, curK, esc, hm, hrs, isWish, mk, persist, serKey, simple, today} from './grundlagen.js';
import {ask, close2Hooks, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {render} from './ansichten.js';
import {openSheet, setTab} from './bearbeiten.js';
import {runImport} from './import.js';
import {computePlan} from './tempo.js';
import {DRV, driveOn} from './drive.js';
import {guideGo} from './anleitung.js';

const planBooks = () => S.books.filter(b => !isWish(b) && !b.reOf);
/* Reihen mit mindestens zwei Büchern im Plan */
export function serCount() {
  const c = {};
  for (const b of planBooks()) {
    const k = serKey(b);
    if (k) c[k] = (c[k] || 0) + 1;
  }
  return Object.values(c).filter(n => n >= 2).length;
}
export function setMode(m) {
  S.ui = m;
  S.uiT = Date.now();
  if (m === 'simple' && !S.uiAt) S.uiAt = today();
  if (m === 'all') S.hint.more = 1;
  persist();
  render();
}

/* ---------- Anzeige je nach Modus (nach jedem render) ---------- */
export function uiRender() {
  const si = simple(),
    hs = si && serCount() > 0;
  document.body.classList.toggle('simple', si);
  if (hs && !document.body.classList.contains('hasser') && S.ui === 'simple' && !S.hint.ser) {
    S.hint.ser = 1;
    persist();
    setTimeout(() => toast('Neu: der Reiter „Reihen“ – deine Reihen auf einen Blick'), 400);
  }
  document.body.classList.toggle('hasser', hs);
  if (!si) document.body.classList.remove('advon');
  if (si) $('#achb').classList.add('hide');
  for (const b of document.querySelectorAll('#uiseg [data-ui]'))
    b.setAttribute('aria-pressed', b.dataset.ui === (si ? 'simple' : 'all'));
  const ux = $('#uix');
  if (ux)
    ux.textContent =
      (si
        ? 'Das Wichtigste: Plan, Merkliste und Statistik. Der Reiter „Reihen“ erscheint von selbst, sobald zwei Bücher einer Reihe im Plan stehen.'
        : 'Alles sichtbar: Reihen, Erfolge, ausführliche Statistik und alle Felder im Buch.') +
      (DEMO ? ' Im Probemodus gilt die Wahl nur für das Beispiel.' : '');
  const ab = $('#advb');
  if (ab) {
    const on = document.body.classList.contains('advon');
    ab.textContent = on ? 'Weniger Einstellungen' : 'Weitere Einstellungen';
    ab.setAttribute('aria-expanded', on);
  }
  renderFirst();
  if (!V.hintT) V.hintT = setTimeout(maybeHint, 1500);
}

/* ---------- Erste Schritte (nur im gewählten einfachen Modus) ---------- */
export function firstSteps() {
  return [
    ['book', 'Erstes Buch eintragen', S.books.some(b => !b.reOf)],
    ['done', 'Ein Buch als gehört abhaken', S.books.some(b => b.status === 'done')],
    ['save', 'Plan sichern', !!(DRV && DRV.on) || !!S.hint.bk]
  ];
}
function renderFirst() {
  const el = $('#fsb');
  if (!el) return;
  const F = firstSteps(),
    n = F.filter(x => x[2]).length;
  if (S.ui !== 'simple' || !simple() || n === F.length) {
    el.classList.add('hide');
    return;
  }
  el.classList.remove('hide');
  el.innerHTML = `<b>Erste Schritte · ${n} von ${F.length}</b><ul>${F.map(([k, t, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? `<span aria-hidden="true">✓</span> ${t}` : `<button type="button" class="lnk" data-fs="${k}">○ ${t}</button>`}</li>`).join('')}</ul>`;
}

/* ---------- Einmalige Hinweise ---------- */
async function maybeHint() {
  V.hintT = null;
  if (DEMO || V.hintDone) return;
  if (!$('#ov2').classList.contains('hide') || !$('#ov').classList.contains('hide')) {
    V.hintT = setTimeout(maybeHint, 4000);
    return;
  }
  const n = planBooks().length;
  if (S.hint.drv === 'later' && !(DRV && DRV.on) && n >= 5) {
    V.hintDone = true;
    S.hint.drv = 'done';
    persist();
    if (
      await ask(
        'Plan sichern?',
        'Mit Google Drive ist dein Plan gesichert und auf Handy, Tablet und PC gleich. Ohne Drive: ⚙ → Sicherung → „Sicherung speichern“.',
        'Mit Google Drive verbinden',
        'Später'
      )
    )
      driveOn();
    return;
  }
  const days = S.uiAt ? Math.round((Date.parse(today()) - Date.parse(S.uiAt)) / 864e5) : 0;
  if (S.ui === 'simple' && !S.hint.more && (n >= 10 || days >= 30)) {
    V.hintDone = true;
    S.hint.more = 1;
    persist();
    if (
      await ask(
        'Mehr entdecken?',
        'Der Hörplan kann noch mehr: Erfolge mit Monats-Aufgaben, ausführliche Statistik und alle Felder im Buch (Sprecher, Reihe, Notizen). Zurück geht es jederzeit in ⚙ → Ansicht.',
        'Alle Funktionen zeigen',
        'Später'
      )
    )
      setMode('all');
  }
}

/* ---------- Geführte Einrichtung ---------- */
const OBSRC = [
  ['aud', 'Audible'],
  ['spo', 'Spotify'],
  ['both', 'Beides'],
  ['oth', 'Andere']
];
function obSteps() {
  const s = ['src', 'day', 'books'];
  if (planBooks().some(b => b.status !== 'done')) s.push('prev');
  s.push('save');
  return s;
}
export function openOnboard(st) {
  sheetOnly('ob');
  V.ob = st || {
    st: 'src',
    src: S.defSrc || 'aud',
    day: 60,
    cp: 1,
    cn: 0,
    spq: S.spoQ || 12,
    add: false
  };
  obShow();
}
function obApply() {
  const o = V.ob;
  if (!o) return;
  if (!S.onbAt) S.onbAt = today();
  S.defSrc = o.src === 'both' ? 'aud' : o.src;
  S.pm = 'own';
  S.perDay = o.day;
  if (o.src === 'aud' || o.src === 'both') S.cred = {n: o.cn, per: o.cp, k: curK()};
  if (o.src === 'spo' || o.src === 'both') S.spoQ = o.spq;
  if (!S.ui) {
    S.ui = 'simple';
    S.uiT = 1;
    S.uiAt = today();
  }
  persist();
}
function obGo(dir) {
  const L = obSteps(),
    i = L.indexOf(V.ob.st);
  obApply();
  const j = i + dir;
  if (j < 0) return;
  if (j >= L.length) return obFinish();
  V.ob.st = L[j];
  V.ob.add = false;
  obShow();
}
export function obFinish(drv) {
  if (!V.ob) return;
  obApply();
  S.onb = true;
  if (!S.onbAt) S.onbAt = today();
  if (S.hint.drv !== 'done') S.hint.drv = 'later';
  persist();
  closeSheet2();
  render();
  if (drv) driveOn();
}
function prevHTML() {
  const p = computePlan(S.perDay),
    g = new Map();
  for (const x of p.res) {
    const e = g.get(x.k) || {n: 0, m: 0};
    e.n++;
    e.m += x.b.min - (x.b.heard || 0);
    g.set(x.k, e);
  }
  const rows = [...g]
    .sort((a, b) => a[0] - b[0])
    .slice(0, 8)
    .map(
      ([k, e]) =>
        `<li><span><b>${MN[k % 12]} ${Math.floor(k / 12)}</b><span class="meta">${e.n} ${e.n === 1 ? 'Buch' : 'Bücher'} · ${hrs(e.m)}</span></span></li>`
    )
    .join('');
  const end = Math.max(...p.res.map(x => x.k), curK());
  return `<p class="meta">Bei ${hm(S.perDay)} Std. pro Tag verteilt „Umplanen“ deine Bücher so auf die Monate:</p><ul class="chg obprev">${rows}</ul>${g.size > 8 ? `<p class="meta">… und ${g.size - 8} weitere Monate.</p>` : ''}<p>Fertig voraussichtlich im <b>${MN[end % 12]} ${Math.floor(end / 12)}</b>.</p><p class="meta">Später geht das jederzeit wieder mit „Umplanen“ oben.</p>`;
}
function obShow() {
  const o = V.ob,
    L = obSteps(),
    i = Math.max(0, L.indexOf(o.st)),
    nb = planBooks().length + S.books.filter(isWish).length,
    dots = `<div class="obdots" aria-label="Schritt ${i + 1} von ${L.length}">${L.map((_, j) => `<i class="${j === i ? 'on' : j < i ? 'ok' : ''}"></i>`).join('')}</div>`,
    back = i ? '<button type="button" class="btn" id="obback">Zurück</button>' : '',
    nav = (lbl, pri = true) =>
      `<div class="acts obnav"><button type="button" class="btn${pri ? ' pri' : ''}" id="obnext">${lbl}</button>${back}</div>`;
  let h = '';
  if (o.st === 'src') {
    const A = o.src === 'aud' || o.src === 'both',
      P = o.src === 'spo' || o.src === 'both';
    h = `<h3>Willkommen beim Hörplan</h3>${dots}<p class="tagl">Planen. Hören. Abhaken.</p>
  <details class="bcd tvd"><summary><span class="bcn">▶ Kurzes Video: Was kann der Hörplan?</span><span class="meta">1:45</span></summary><video class="tvid" controls playsinline preload="none" poster="media/teaser.jpg" src="media/teaser.mp4" aria-label="Video: Was kann der Hörplan?"></video></details>
  <p class="meta">Dein eigener, privater Plan: Niemand sonst sieht deine Bücher (<a href="datenschutz.html">Datenschutz</a>). Ein paar kurze Fragen, dann geht es los.</p>
  <span class="lbl">Wo hörst du meistens?</span>
  <div class="seg" id="obsrc">${OBSRC.map(([k, l]) => `<button type="button" class="chip" data-obs="${k}" aria-pressed="${k === o.src}">${l}</button>`).join('')}</div>
  ${A ? `<div class="g2"><div><label class="f" for="obcp">Audible-Guthaben pro Monat</label><input type="number" id="obcp" min="0" max="12" inputmode="numeric" value="${o.cp}"></div><div><label class="f" for="obcn">Guthaben gerade übrig</label><input type="number" id="obcn" min="0" max="99" inputmode="numeric" value="${o.cn}"></div></div>` : ''}
  ${P ? `<label class="f" for="obspq">Spotify: Hörbuch-Stunden pro Monat</label><input type="number" id="obspq" min="0" max="200" inputmode="numeric" value="${o.spq}">` : ''}
  ${nav('Weiter')}
  <div class="acts"><button type="button" class="btn" data-demo>Mit Beispieldaten ausprobieren</button></div>
  <p class="meta"><a href="#" id="obdrv">Schon auf einem anderen Gerät? Mit Google Drive verbinden</a> · <a href="#" data-guide>Anleitung</a></p>`;
  } else if (o.st === 'day') {
    h = `<h3>Wie viel hörst du?</h3>${dots}
  <label class="f" for="obt">Ungefähr pro Tag: <b id="obv">${hm(o.day)} Std.</b></label>
  <input type="range" id="obt" min="15" max="300" step="15" value="${o.day}" class="rng" aria-label="Hörzeit pro Tag">
  <p class="meta">Damit verteilt die App deine Bücher auf die Monate. Nach ein paar Wochen kann sie dein echtes Tempo messen – das stellst du unter „Umplanen“ um.</p>
  ${nav('Weiter')}`;
  } else if (o.st === 'books') {
    const B = S.books.filter(b => !b.reOf).slice(-6);
    h = `<h3>Deine ersten Bücher</h3>${dots}
  <p class="meta">Am schnellsten: Screenshots deiner Bibliothek oder Merkliste in Audible bzw. Spotify. Die App liest Titel, Autor und Länge direkt auf deinem Gerät.</p>
  <div class="acts"><span class="btn filebtn pri" id="obimp">Per Screenshot importieren<input type="file" id="obf" accept="image/*" multiple aria-label="Screenshots auswählen"></span><button type="button" class="btn" id="obadd">Buch eintippen</button></div>
  ${
    o.add
      ? `<div class="box obform"><label class="f" for="obtt">Titel</label><input type="text" id="obtt" autocomplete="off"><div class="g2"><div><label class="f" for="obta">Autor·in</label><input type="text" id="obta" autocomplete="off"></div><div><label class="f" for="obth">Länge (Std.)</label><input type="number" id="obth" min="0" max="200" step="0.5" inputmode="decimal"></div></div><div class="acts"><button type="button" class="btn pri" id="obtadd">Hinzufügen</button></div></div>`
      : ''
  }
  ${nb ? `<p><b>${nb} ${nb === 1 ? 'Buch' : 'Bücher'} im Plan</b></p><ul class="dl obbl">${B.map(b => `<li><span>${esc(b.title)}</span><small>${isWish(b) ? '🔖 Merkliste' : hrs(b.min)}</small></li>`).join('')}</ul>` : ''}
  ${nav(nb ? 'Weiter' : 'Später', !!nb)}`;
  } else if (o.st === 'prev') {
    h = `<h3>So sieht dein Plan aus</h3>${dots}${prevHTML()}
  <div class="acts obnav"><button type="button" class="btn pri" id="obplan">Übernehmen</button><button type="button" class="btn" id="obnext">So lassen</button>${back}</div>`;
  } else {
    h = `<h3>Plan sichern</h3>${dots}
  <p>Mit <b>Google Drive</b> ist dein Plan gesichert und auf Handy, Tablet und PC gleich. Die App sieht nur ihren eigenen, versteckten Ordner – nichts sonst in deinem Drive.</p>
  <p class="meta">Gut zu wissen: Google zeigt beim ersten Mal „Google hat diese App nicht überprüft“. Das ist bei kleinen privaten Apps üblich. Tippe dann auf „Erweitert“ und „Weiter zu …“.</p>
  <div class="acts obnav"><button type="button" class="btn pri" id="obdrvon">Mit Google Drive verbinden</button><button type="button" class="btn" id="oblater">Später</button>${back}</div>
  <p class="meta">Ohne Drive kannst du jederzeit in ⚙ → Sicherung eine Sicherungsdatei speichern.</p>`;
  }
  openSheet2(`<div class="ob">${h}</div>`);
}
function obAddBook() {
  const t = $('#obtt').value.trim();
  if (!t) {
    $('#obtt').setAttribute('aria-invalid', 'true');
    $('#obtt').focus();
    return;
  }
  const a = $('#obta').value.trim(),
    min = Math.round((+String($('#obth').value).replace(',', '.') || 0) * 60),
    k = curK();
  change(
    () => S.books.push(mk({title: t, author: a, min, year: Math.floor(k / 12), month: (k % 12) + 1, src: S.defSrc})),
    ''
  );
  toast(`„${t}“ hinzugefügt`);
  obShow();
  setTimeout(() => $('#obtt') && $('#obtt').focus(), 60);
}
function obPlan() {
  const q = computePlan(S.perDay);
  change(() => {
    q.res.forEach((x, i) => {
      x.b.year = Math.floor(x.k / 12);
      x.b.month = (x.k % 12) + 1;
      x.b.order = (i + 1) * 10;
    });
  }, 'Plan verteilt');
  obGo(1);
}

export function init() {
  /* nach dem Screenshot-Import zurück in die Einrichtung */
  close2Hooks.push(() => {
    if (!V.obRes || V.ob) return;
    const r = V.obRes;
    setTimeout(() => {
      if (V.ob) return;
      if (!$('#ov2').classList.contains('hide')) return; /* z. B. Sammelband-Frage: später fortsetzen */
      V.obRes = null;
      openOnboard(r);
    }, 350);
  });
  $('#sh2').addEventListener('click', e => {
    if (!V.ob) return;
    const t = e.target,
      c = t.closest('[data-obs]');
    if (c) {
      V.ob.src = c.dataset.obs;
      obShow();
      return;
    }
    const id = t.id;
    if (id === 'obnext') obGo(1);
    else if (id === 'obback') obGo(-1);
    else if (id === 'obplan') obPlan();
    else if (id === 'obadd') {
      V.ob.add = true;
      obShow();
      setTimeout(() => $('#obtt') && $('#obtt').focus(), 60);
    } else if (id === 'obtadd') obAddBook();
    else if (id === 'obdrvon') obFinish(true);
    else if (id === 'oblater') obFinish();
    else if (id === 'obdrv') {
      e.preventDefault();
      V.ob = null;
      closeSheet2();
      driveOn();
    }
  });
  $('#sh2').addEventListener('keydown', e => {
    if (V.ob && e.key === 'Enter' && ['obtt', 'obta', 'obth'].includes(e.target.id)) {
      e.preventDefault();
      obAddBook();
    }
  });
  $('#sh2').addEventListener('input', e => {
    if (!V.ob) return;
    const id = e.target.id,
      v = +e.target.value;
    if (id === 'obt') {
      V.ob.day = v;
      $('#obv').textContent = hm(v) + ' Std.';
    }
    if (id === 'obcp') V.ob.cp = Math.max(0, Math.min(12, Math.round(v) || 0));
    if (id === 'obcn') V.ob.cn = Math.max(0, Math.min(99, Math.round(v) || 0));
    if (id === 'obspq') V.ob.spq = Math.max(0, Math.min(200, Math.round(v) || 0));
  });
  $('#sh2').addEventListener('change', e => {
    if (V.ob && e.target.id === 'obf') {
      const f = [...e.target.files];
      e.target.value = '';
      if (!f.length) return;
      obApply();
      V.obRes = {...V.ob, st: 'books', add: false};
      V.ob = null;
      runImport(f);
    }
  });
  $('#list').addEventListener('click', e => {
    if (e.target.closest('#obopen')) openOnboard();
  });
  /* Ansicht umschalten, weitere Einstellungen */
  $('#vset').addEventListener('click', e => {
    const u = e.target.closest('[data-ui]');
    if (u) {
      setMode(u.dataset.ui);
      toast(u.dataset.ui === 'simple' ? 'Einfache Ansicht' : 'Alle Funktionen sichtbar');
      return;
    }
    if (e.target.id === 'advb') {
      document.body.classList.toggle('advon');
      uiRender();
    }
  });
  /* Erste Schritte */
  $('#fsb').addEventListener('click', e => {
    const b = e.target.closest('[data-fs]');
    if (!b) return;
    const k = b.dataset.fs;
    if (k === 'book') openSheet(null);
    else if (k === 'done') toast('Ist ein Buch fertig: im Plan auf den Kreis links neben dem Titel tippen');
    else {
      V.tab = 'set';
      setTab();
      guideGo({tab: 'set', open: 'Speichern'});
    }
  });
}

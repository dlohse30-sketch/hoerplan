/* Hörplan – spiel: Hörer-Stufen, Abzeichen, Mammut-Reihen, Erfolge-Tab */
import {isWish, simple} from './grundlagen.js';
import {V} from './zustand.js';
import {$, S, esc, hm, kOf, persist, serKey, store, today} from './grundlagen.js';
import {saveLocal, schedule} from './speichern.js';
import {render} from './ansichten.js';
import {setTab} from './bearbeiten.js';
import {totalDone, weekInfo} from './erfolge.js';
import {splitNar} from './reihen.js';
import {qHist, questEvents, questHTML, questPopup, questTeaser, setPause} from './aufgaben.js';
export const LEVELS = [
  [0, 'Neugieriger Zuhörer'],
  [25, 'Gelegenheitshörer'],
  [50, 'Kapitelsammler'],
  [100, 'Kopfhörer-Stammgast'],
  [200, 'Geschichtenfreund'],
  [350, 'Bücherwurm'],
  [500, 'Geschichtensammler'],
  [750, 'Weltenbummler'],
  [1000, 'Sagenkenner'],
  [1500, 'Chronist'],
  [2000, 'Weltenwanderer'],
  [3000, 'Bibliothekar'],
  [4000, 'Hüter der Geschichten'],
  [5000, 'Meister der Epen'],
  [6500, 'Legende']
];
export const MAMMUT_MIN = 100 * 60;
export function levelOf(h) {
  let i = 0;
  for (let j = 0; j < LEVELS.length; j++) if (h >= LEVELS[j][0]) i = j;
  const nx = LEVELS[i + 1];
  return {
    n: i + 1,
    name: LEVELS[i][1],
    from: LEVELS[i][0],
    to: nx ? nx[0] : null,
    nextName: nx ? nx[1] : null,
    p: nx ? (h - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) : 1
  };
}
export const fmtN = n => n.toLocaleString('de-DE');
/* Reihen mit Stunden (ohne Wiederholungen) */
export function seriesHours() {
  const o = {};
  for (const b of S.books) {
    if (b.reOf || !b.series || isWish(b)) continue;
    const k = serKey(b);
    if (!k) continue;
    const x = o[k] || (o[k] = {k, total: 0, done: 0, n: 0, nd: 0});
    x.n++;
    x.total += b.min || 0;
    if (b.status === 'done') {
      x.nd++;
      x.done += b.min || 0;
    }
  }
  return Object.values(o).filter(x => x.n > 1);
}
export const qOfDone = b => {
  const [y, m] = b.done.split('-').map(Number);
  return y * 4 + Math.floor((m - 1) / 3);
};
/* Alle Abzeichen mit Stand */
export function achAll() {
  const done = S.books.filter(b => b.status === 'done'),
    h = totalDone(S.books) / 60,
    nb = done.length,
    A = [];
  const add = (id, cat, t, x, ok, p, pt) =>
    A.push({id, cat, t, x, ok: !!ok, p: Math.max(0, Math.min(1, p || 0)), pt: pt || ''});
  for (const m of [25, 50, 100, 250, 500, 1000, 2000, 3000, 5000])
    add(
      'h' + m,
      'Ausdauer',
      `${fmtN(m)} Stunden`,
      `${fmtN(m)} Std. insgesamt gehört`,
      h >= m,
      h / m,
      `noch ${fmtN(Math.ceil(m - h))} Std.`
    );
  for (const m of [10, 25, 50, 100, 200])
    add('b' + m, 'Bücher', `${m} Bücher`, `${m} Bücher abgeschlossen`, nb >= m, nb / m, `noch ${m - nb}`);
  const SH = seriesHours(),
    fin = SH.filter(s => s.nd === s.n);
  for (const m of [3, 10, 25])
    add(
      'rs' + m,
      'Reihen',
      `Reihen-Sammler ${m}`,
      `${m} Reihen vollständig gehört`,
      fin.length >= m,
      fin.length / m,
      `noch ${m - fin.length}`
    );
  for (const s of SH.sort((a, b) => b.nd / b.n - a.nd / a.n || a.k.localeCompare(b.k, 'de')))
    add(
      'r:' + s.k,
      'Reihen',
      `${s.k} vollendet`,
      `Alle ${s.n} Bände gehört`,
      s.nd === s.n,
      s.nd / s.n,
      `${s.nd} / ${s.n} Bände`
    );
  for (const s of SH.filter(x => x.total >= MAMMUT_MIN))
    for (const q of [25, 50, 75, 100])
      add(
        `m:${s.k}:${q}`,
        'Mammut',
        `${s.k}: ${q} %`,
        `${q} % der ${Math.round(s.total / 60)} Std. gehört`,
        s.done >= (s.total * q) / 100,
        s.done / ((s.total * q) / 100),
        `${Math.round((s.done / s.total) * 100)} % von ${q} %`
      );
  /* Plan-Treue */
  const byK = {};
  for (const b of S.books) {
    if (b.reOf || isWish(b)) continue;
    const k = kOf(b);
    (byK[k] = byK[k] || []).push(b);
  }
  const fullK = Object.keys(byK)
    .map(Number)
    .filter(k => byK[k].every(b => b.status === 'done' || b.status === 'dnf') && byK[k].some(b => b.status === 'done'));
  for (const m of [1, 3, 6, 12])
    add(
      'pm' + m,
      'Plan-Treue',
      `${m === 1 ? 'Monat' : m + ' Monate'} geschafft`,
      `${m === 1 ? 'Ein Monat' : m + ' Monate'} komplett gehört`,
      fullK.length >= m,
      fullK.length / m,
      `noch ${m - fullK.length}`
    );
  const qs = {};
  for (const k of Object.keys(byK).map(Number)) {
    const q = k - (k % 3);
    (qs[q] = qs[q] || []).push(...byK[k]);
  }
  const fullQ = Object.values(qs).filter(
    a => a.every(b => b.status === 'done' || b.status === 'dnf') && a.some(b => b.status === 'done')
  ).length;
  for (const m of [1, 4])
    add(
      'pq' + m,
      'Plan-Treue',
      `${m === 1 ? 'Quartal' : m + ' Quartale'} geschafft`,
      `${m === 1 ? 'Ein Quartal' : m + ' Quartale'} komplett gehört`,
      fullQ >= m,
      fullQ / m,
      `noch ${m - fullQ}`
    );
  /* Wochen-Serie */
  const w = weekInfo(),
    wb = Math.max(w.best || 0, w.streak || 0);
  for (const m of [4, 8, 12, 26, 52])
    add(
      'w' + m,
      'Wochen-Serie',
      `${m} Wochen auf Kurs`,
      `${m} Wochen in Folge im Ziel`,
      wb >= m,
      wb / m,
      `Bestwert ${wb} von ${m}`
    );
  /* Vielfalt */
  const gq = {},
    kq = {};
  for (const b of done) {
    if (!b.done) continue;
    const q = qOfDone(b);
    if (b.genre) (gq[q] = gq[q] || new Set()).add(b.genre);
    if (b.genre === 'Klassiker') kq[q] = 1;
  }
  const gmax = Math.max(0, ...Object.values(gq).map(s => s.size)),
    kn = Object.keys(kq).length;
  add(
    'gw',
    'Vielfalt',
    'Genre-Wanderer',
    '4 verschiedene Genres in einem Quartal',
    gmax >= 4,
    gmax / 4,
    `bisher ${gmax} von 4`
  );
  for (const m of [1, 4, 8])
    add(
      'kq' + m,
      'Vielfalt',
      `Klassiker-Quartal${m > 1 ? ' ×' + m : ''}`,
      `In ${m === 1 ? 'einem Quartal' : m + ' Quartalen'} einen Klassiker gehört`,
      kn >= m,
      kn / m,
      `noch ${m - kn}`
    );
  const en = done.some(b => b.lang === 'en');
  add(
    'en',
    'Vielfalt',
    'Sprachwechsel',
    'Ein englisches Hörbuch abgeschlossen',
    en,
    en ? 1 : 0,
    'noch kein englisches Hörbuch'
  );
  /* Besondere */
  const mx = Math.max(0, ...done.map(b => b.min || 0));
  add(
    'mar',
    'Besondere',
    'Marathon',
    'Ein Buch über 40 Std. abgeschlossen',
    mx >= 2400,
    mx / 2400,
    `längstes bisher ${hm(mx)} Std.`
  );
  const re = done.some(b => b.reOf || b.round > 1);
  add(
    're',
    'Besondere',
    'Wiederhörer',
    'Ein Buch zum zweiten Mal gehört',
    re,
    re ? 1 : 0,
    'noch kein Buch erneut gehört'
  );
  const nc = {};
  for (const b of done) for (const n of splitNar(b.narrator)) nc[n] = (nc[n] || 0) + 1;
  const nTop = Object.entries(nc).sort((a, b) => b[1] - a[1])[0];
  add(
    'ls',
    'Besondere',
    'Lieblingsstimme',
    '5 Bücher mit derselben Stimme',
    nTop && nTop[1] >= 5,
    nTop ? nTop[1] / 5 : 0,
    nTop ? `${esc(nTop[0])}: ${nTop[1]} von 5` : 'noch keine Sprecher eingetragen'
  );
  /* Monats-Aufgaben */
  try {
    const H = qHist();
    for (const m of [1, 6, 12])
      add(
        'qm' + m,
        'Monats-Aufgaben',
        m === 1 ? 'Monat gemeistert' : `${m} Monate gemeistert`,
        `${m === 1 ? 'Einen Monat' : m + ' Monate'} alle Aufgaben geschafft`,
        H.gem >= m,
        H.gem / m,
        `bisher ${H.gem}`
      );
    for (const m of [3, 6, 12])
      add(
        'qs' + m,
        'Monats-Aufgaben',
        `${m} Monate in Folge`,
        `${m} Monate in Folge gemeistert`,
        H.best >= m,
        H.best / m,
        `Bestwert ${H.best} von ${m}`
      );
  } catch (e) {}
  return A;
}
/* Freischalten: beim ersten Mal still, danach mit Feier */
export function achSync(silent) {
  if (store.mode === 'loading' || !S.books.length) return [];
  const first = S.ach === null;
  if (first) S.ach = {};
  const td = today(),
    neu = [];
  for (const a of achAll())
    if (a.ok && !S.ach[a.id]) {
      S.ach[a.id] = first ? 'früher' : td;
      neu.push(a);
    }
  const lv = levelOf(totalDone(S.books) / 60),
    lk = 'lvl' + lv.n;
  if (!S.ach[lk]) {
    S.ach[lk] = td;
    if (lv.n > 1) neu.push({id: lk, cat: 'Stufe', t: `Stufe ${lv.n}: ${lv.name}`, x: 'Neue Hörer-Stufe erreicht.'});
  }
  if (neu.length) {
    V.setDirty = true;
    saveLocal();
    schedule();
  }
  return first || silent ? [] : neu;
}
/* Für das Feier-Fenster: nur, was die bestehenden Feiern nicht schon zeigen */
export function achEvents() {
  if (!S.gam || simple()) return [];
  let qe = [];
  try {
    qe = questEvents();
  } catch (e) {}
  const neu = achSync(false).filter(a => !/^h\d|^r:/.test(a.id));
  if (!neu.length) return qe;
  const lv = neu.find(a => a.cat === 'Stufe'),
    bd = neu.filter(a => a.cat !== 'Stufe'),
    ev = [];
  if (lv) ev.push({t: lv.t, x: lv.x});
  if (bd.length)
    ev.push({t: bd.length === 1 ? 'Neues Abzeichen' : `${bd.length} neue Abzeichen`, x: bd.map(a => a.t).join(' · ')});
  return qe.concat(ev);
}
/* Erfolge-Tab */
export const CATS = [
  'Ausdauer',
  'Bücher',
  'Reihen',
  'Monats-Aufgaben',
  'Plan-Treue',
  'Wochen-Serie',
  'Vielfalt',
  'Besondere'
];
export function badge(a) {
  return `<div class="bdg${a.ok ? ' on' : ''}" title="${esc(a.x)}"><b aria-hidden="true">${a.ok ? '★' : '☆'}</b><span class="bt">${esc(a.t)}</span><span class="bx">${a.ok ? (S.ach && /^\d{4}-/.test(S.ach[a.id] || '') ? 'seit ' + S.ach[a.id].split('-').reverse().join('.') : 'erreicht') : a.pt}</span>${a.ok ? '' : `<i class="bp"><i style="width:${Math.round(a.p * 100)}%"></i></i>`}</div>`;
}
export let achSub = 'ov';
export const stars = (n, t) => {
  const m = Math.min(t, 10);
  const f = Math.round((n / t) * m);
  return '★'.repeat(f) + '☆'.repeat(m - f);
};
export function renderAch() {
  if (S.ach === null) achSync(true);
  const h = totalDone(S.books) / 60,
    lv = levelOf(h),
    A = achAll(),
    got = A.filter(a => a.ok).length;
  const tabs = [
    ['ov', 'Übersicht'],
    ['bd', `Abzeichen ${got}/${A.length}`],
    ['mam', 'Mammut']
  ];
  let body = '';
  if (achSub === 'ov') {
    const near = A.filter(a => !a.ok && a.p > 0 && !/^qs|^qm/.test(a.id))
      .sort((a, b) => b.p - a.p)
      .slice(0, 3);
    body = `<div class="lvl"><div class="lvlh"><span class="lvln">Stufe ${lv.n}</span><b>${lv.name}</b></div>
    <div class="lvlt"><i style="width:${lv.p * 100}%"></i></div>
    <p class="meta">${Math.round(h)} Std. gehört${lv.to ? ` · noch ${fmtN(Math.ceil(lv.to - h))} Std. bis Stufe ${lv.n + 1}: ${lv.nextName}` : ' · höchste Stufe erreicht'}</p></div>
    ${questHTML()}
    ${near.length ? `<h3 class="bcat">Bald erreichbar</h3><div class="bgrid">${near.map(badge).join('')}</div><button class="lnk" data-asub="bd">Alle Abzeichen ansehen</button>` : ''}`;
  } else if (achSub === 'bd') {
    for (const c of CATS) {
      let L = A.filter(a => a.cat === c);
      let more = '';
      if (c === 'Reihen') {
        const hide = L.filter(a => a.id.startsWith('r:') && !a.ok && a.p === 0);
        L = L.filter(a => !hide.includes(a));
        if (hide.length)
          more = `<p class="meta">Dazu ${hide.length} weitere Reihen, die noch nicht angefangen sind.</p>`;
      }
      if (!L.length) continue;
      const n = L.filter(a => a.ok).length;
      body += `<details class="bcd"><summary><span class="bcn">${c}</span><span class="bcs" aria-hidden="true">${stars(n, L.length)}</span><span class="meta">${n} / ${L.length}</span></summary><div class="bgrid">${L.map(badge).join('')}</div>${more}</details>`;
    }
  } else {
    const SH = seriesHours()
      .filter(x => x.total >= MAMMUT_MIN)
      .sort((a, b) => b.done / b.total - a.done / a.total || b.total - a.total);
    const fin = SH.filter(s => s.nd === s.n),
      run = SH.filter(s => s.nd < s.n && s.done > 0),
      wait = SH.filter(s => s.done === 0);
    const bar = s => {
      const p = s.done / s.total;
      return `<div class="mam"><div class="mamh"><b>${esc(s.k)}</b><span class="meta">${s.nd} / ${s.n} Bände · ${Math.round(s.done / 60)} / ${Math.round(s.total / 60)} Std.</span></div>
      <div class="mamt"><i style="width:${p * 100}%"></i>${[25, 50, 75].map(q => `<u style="left:${q}%" class="${p * 100 >= q ? 'ok' : ''}"></u>`).join('')}</div>
      <div class="mamq">${[25, 50, 75, 100].map(q => `<span class="${p * 100 >= q ? 'ok' : ''}">${p * 100 >= q ? '★' : '☆'} ${q} %</span>`).join('')}</div></div>`;
    };
    body = `<p class="meta">Reihen mit mehr als 100 Std. – mit Zwischenzielen bei 25, 50 und 75 %.</p>
    ${fin.length ? `<p class="mfin"><b>Geschafft:</b> ${fin.map(s => esc(s.k)).join(', ')}</p>` : ''}
    ${run.length ? run.map(bar).join('') : '<p class="meta">Gerade läuft keine Mammut-Reihe.</p>'}
    ${wait.length ? `<details class="bcd"><summary><span class="bcn">Noch nicht begonnen</span><span class="meta">${wait.length}</span></summary>${wait.map(bar).join('')}</details>` : ''}`;
  }
  $('#vach').innerHTML = `<h2>Erfolge</h2>
  <div class="asub" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${achSub === k}" class="${achSub === k ? 'on' : ''}" data-asub="${k}">${t}</button>`).join('')}</div>
  ${body}
  ${S.gam ? '' : '<p class="meta">Feier-Fenster und Hinweise sind in ⚙ ausgeschaltet.</p>'}`;
}

/* Anreißer im Kopfbereich */
export function renderAchTeaser() {
  const el = $('#achb');
  if (!el) return;
  try {
    questPopup();
  } catch (e) {}
  if (S.ach === null)
    try {
      achSync(true);
    } catch (e) {}
  if (!S.gam || store.mode === 'loading' || !S.books.length) {
    el.classList.add('hide');
    return;
  }
  const h = totalDone(S.books) / 60,
    lv = levelOf(h);
  el.classList.remove('hide');
  el.innerHTML = `<span>Stufe ${lv.n} · <b>${lv.name}</b>${questTeaser()}<span class="sr"> – Erfolge öffnen</span></span><span class="achbt" aria-hidden="true"><i style="width:${lv.p * 100}%"></i></span>`;
}

export function init() {
  $('#vach').addEventListener('click', e => {
    const b = e.target.closest('[data-asub]');
    if (!b) return;
    achSub = b.dataset.asub;
    renderAch();
    const v = $('#vach');
    if (v.getBoundingClientRect().top < 0) window.scrollTo({top: document.querySelector('nav.tabs').offsetTop});
  });
  $('#achb').addEventListener('click', () => {
    V.tab = 'ach';
    setTab();
    render();
    window.scrollTo({top: document.querySelector('nav.tabs').offsetTop, behavior: 'smooth'});
  });
  $('#gamon').addEventListener('change', e => {
    try {
      setPause(!e.target.checked);
    } catch (x) {
      S.gam = e.target.checked;
    }
    persist();
    render();
  });
}

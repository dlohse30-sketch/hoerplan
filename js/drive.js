/* Hörplan – drive: Abgleich über Google Drive (versteckter App-Ordner).
   Die Daten liegen als eine Datei „hoerplan.json“ im App-Ordner des eigenen Drive.
   Jedes Gerät liest die Datei, führt sie mit seinen eigenen Änderungen zusammen und schreibt sie zurück. */
import {logFixMerge} from './grundlagen.js';
import {logFixApply} from './grundlagen.js';
import {covClean, covCount, covDirty, covMerge, covOut} from './cover.js';
import {V} from './zustand.js';
import {loadScript} from './ocr.js';
import {$, DEMO, S, esc, extraOut, loadExtra, loadPace, mk, paceOut, pending, pf, undoStack} from './grundlagen.js';
import {ask, toast} from './fenster.js';
import {logMax, saveLocal} from './speichern.js';
import {render, renderSet} from './ansichten.js';
import {qMerge} from './aufgaben.js';
export const GCID = '535487701591-t4bm2dkoacmr5o3a8kpo2ur1td3tcq6c.apps.googleusercontent.com';
export const DSCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const DFILE = 'hoerplan.json',
  CFILE = 'hoerplan-cover.json'; /* Cover: eigene Datei, damit der Abgleich des Plans klein und schnell bleibt */
export const dget = k => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
export const dset = (k, v) => {
  try {
    v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch (e) {}
};
export let DRV;

/* ---------- Anmeldung (Google Identity Services) ---------- */
export let gisP = null;
export function gisLoad() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  if (!gisP)
    gisP = loadScript('https://accounts.google.com/gsi/client').catch(e => {
      gisP = null;
      throw e;
    });
  return gisP;
}
export function driveToken(interactive) {
  if (DRV.tok && Date.now() < DRV.exp - 60000) return Promise.resolve(DRV.tok);
  /* Ohne Tippen nie ein Google-Fenster öffnen: Als installierte App springt das sonst zwischen App und Anmeldung hin und her */
  if (!interactive) return Promise.reject({code: 'auth'});
  DRV.authing = true;
  return gisLoad()
    .then(
      () =>
        new Promise((ok, no) => {
          const c = google.accounts.oauth2.initTokenClient({
            client_id: GCID,
            scope: DSCOPE,
            callback: r => {
              if (!r || r.error) {
                no({code: 'auth', detail: r && r.error});
                return;
              }
              DRV.tok = r.access_token;
              DRV.exp = Date.now() + (+r.expires_in || 3600) * 1000;
              dset('hpDriveTok', JSON.stringify({t: DRV.tok, e: DRV.exp}));
              ok(DRV.tok);
            },
            error_callback: e => no({code: 'auth', detail: e && e.type})
          });
          c.requestAccessToken({prompt: ''});
        })
    )
    .finally(() => {
      DRV.authing = false;
    });
}
export function dropToken() {
  DRV.tok = null;
  DRV.exp = 0;
  dset('hpDriveTok', null);
}

/* ---------- Drive-Schnittstelle ---------- */
export async function dfetch(url, opt = {}) {
  const r = await fetch(url, {...opt, headers: {...(opt.headers || {}), Authorization: 'Bearer ' + DRV.tok}});
  if (r.status === 401) {
    dropToken();
    throw {code: 'auth'};
  }
  if (r.status === 404) throw {code: 'missing'};
  if (!r.ok) {
    /* Google drosselt: 429 oder 403 mit „rateLimitExceeded“ – später erneut versuchen */
    const t = r.status === 403 ? await r.text().catch(() => '') : '';
    if (r.status === 429 || /rate ?limit/i.test(t)) throw {code: 'busy', status: r.status};
    throw {code: 'http', status: r.status};
  }
  return r;
}
export async function dFind(name = DFILE) {
  const q = encodeURIComponent(`name='${name}' and trashed=false`);
  const r = await dfetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,version,modifiedTime)&orderBy=modifiedTime desc`
  );
  const j = await r.json();
  return (j.files && j.files[0]) || null;
}
export async function dMeta(id) {
  const r = await dfetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,version`);
  return r.json();
}
export async function dRead(id) {
  const r = await dfetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
  const t = await r.text();
  let d;
  try {
    d = JSON.parse(t);
  } catch (e) {
    throw {code: 'bad'};
  }
  if (!d || typeof d !== 'object' || Array.isArray(d) || (d.books != null && !Array.isArray(d.books)))
    throw {code: 'bad'};
  return d;
}
export async function dCreate(body, name = DFILE) {
  const b = 'hp' + Math.random().toString(36).slice(2);
  const data = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name, parents: ['appDataFolder']})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  const r = await dfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,version', {
    method: 'POST',
    headers: {'Content-Type': 'multipart/related; boundary=' + b},
    body: data
  });
  return r.json();
}
export async function dWrite(id, body) {
  const r = await dfetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&fields=id,version`, {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json'},
    body
  });
  return r.json();
}

/* ---------- Cover abgleichen (eigene Datei) ---------- */
export async function covSync() {
  let id = dget('hpCovId'),
    ver = dget('hpCovVer') || '',
    meta = null,
    changed = false;
  if (id)
    try {
      meta = await dMeta(id);
    } catch (e) {
      if (e.code !== 'missing') throw e;
      id = null;
    }
  if (!meta) {
    meta = await dFind(CFILE);
    if (meta) id = meta.id;
  }
  if (meta && String(meta.version) !== ver) {
    const r = await dfetch(`https://www.googleapis.com/drive/v3/files/${meta.id}?alt=media`);
    let d = null;
    try {
      d = JSON.parse(await r.text());
    } catch (e) {}
    if (d && d.c && typeof d.c === 'object') changed = await covMerge(d.c);
    ver = String(meta.version);
  }
  if (covDirty || (!meta && covCount())) {
    const body = JSON.stringify({app: 'hoerplan-cover', v: 1, c: covOut()}),
      r = id ? await dWrite(id, body) : await dCreate(body, CFILE);
    id = r.id;
    ver = String(r.version);
    covClean();
  }
  if (id) dset('hpCovId', id);
  dset('hpCovVer', ver);
  if (changed) render();
}

/* ---------- Zusammenführen ---------- */
export function driveState() {
  return {
    app: 'hoerplan',
    v: 3,
    ts: Date.now(),
    rst: DRV.rst || 0,
    books: S.books,
    settings: {speed: S.speed, col: S.col, ...paceOut(), ...extraOut(), dismissed: S.dismissed}
  };
}
export function driveMerge(rem) {
  const local = new Map(S.books.map(b => [b.id, b]));
  const rb = Array.isArray(rem.books) ? rem.books.filter(b => b && typeof b.id === 'string').map(mk) : [];
  const out = [],
    seen = new Set();
  for (const r of rb) {
    seen.add(r.id);
    const p = pending.get(r.id),
      l = local.get(r.id);
    if (p === 'del') continue;
    if (p === 'set' && l) {
      out.push(l);
      continue;
    }
    if (p === 'upd' && l) {
      const o = {...r};
      for (const f of pf.get(r.id) || []) o[f] = l[f];
      out.push(mk(o));
      continue;
    }
    out.push(r);
  }
  for (const l of S.books) {
    if (seen.has(l.id)) continue;
    /* nur lokal vorhanden: neu angelegt (behalten) oder auf einem anderen Gerät gelöscht (entfernen) */
    if (pending.get(l.id) === 'set' || !DRV.init) out.push(l);
  }
  S.books = out;
  const st = rem.settings && typeof rem.settings === 'object' ? rem.settings : {};
  const L = S.log;
  if (!V.setDirty || !DRV.init) {
    const sp = +st.speed;
    if (sp >= 0.5 && sp <= 4) S.speed = sp;
    loadPace(st);
    loadExtra(st);
    if (st.col && typeof st.col === 'object') S.col = st.col;
    if (Number.isFinite(+st.dismissed)) S.dismissed = +st.dismissed;
  } else {
    if (st.qst && typeof qMerge === 'function')
      try {
        qMerge(st.qst);
      } catch (e) {}
    if (st.ach && typeof st.ach === 'object') S.ach = {...st.ach, ...(S.ach || {})};
  }
  const R = S.log;
  S.log = logMax(R, L)[0];
  if (st.log && typeof st.log === 'object') S.log = logMax(S.log, st.log)[0];
  /* Korrekturen immer zusammenführen (auch wenn hier gerade Einstellungen ungespeichert sind) */
  logFixMerge(st.logFix);
}

/* Ein anderes Gerät hat zurückgesetzt: dessen Stand vollständig übernehmen, nichts zusammenführen */
export function driveAdopt(rem) {
  S.books = Array.isArray(rem.books) ? rem.books.filter(b => b && typeof b.id === 'string').map(mk) : [];
  const st = rem.settings && typeof rem.settings === 'object' ? rem.settings : {};
  S.log = {};
  S.ach = null;
  S.qst = {};
  S.recap = -1;
  S.col = {};
  S.dismissed = -1;
  const sp = +st.speed;
  if (sp >= 0.5 && sp <= 4) S.speed = sp;
  loadPace(st);
  loadExtra(st);
  if (st.col && typeof st.col === 'object') S.col = st.col;
  if (Number.isFinite(+st.dismissed)) S.dismissed = +st.dismissed;
  pending.clear();
  pf.clear();
  V.setDirty = false;
  undoStack.length = 0;
}

/* ---------- Abgleich ---------- */
export function driveSchedule(ms) {
  if (!DRV.on) return;
  clearTimeout(DRV.timer);
  DRV.timer = setTimeout(() => driveSync(false), ms ?? 1500);
}
export async function driveSync(interactive) {
  if (!DRV.on) return;
  if (DRV.busy) {
    DRV.again = true;
    return;
  }
  DRV.busy = true;
  DRV.st = 'sync';
  renderDrive();
  const g0 = DRV.gen || 0;
  try {
    await driveToken(interactive);
    let meta = null;
    if (DRV.fid) {
      try {
        meta = await dMeta(DRV.fid);
      } catch (e) {
        if (e.code === 'missing') {
          DRV.fid = null;
        } else throw e;
      }
    }
    if (!meta) {
      meta = await dFind();
      if (meta) {
        DRV.fid = meta.id;
        dset('hpDriveId', meta.id);
      }
    }
    const localDirty = pending.size > 0 || V.setDirty;
    let changed = false,
      write = localDirty;
    let adopted = false;
    if (!meta || DRV.force) {
      write = true;
    } else if (String(meta.version) !== String(DRV.ver) || !DRV.init) {
      const rem = await dRead(meta.id);
      const before = JSON.stringify([S.books, S.log, extraOut(), paceOut(), S.speed]);
      const rr = +rem.rst || 0;
      if (rr > (DRV.rst || 0) && DRV.init) {
        driveAdopt(rem);
        adopted = true;
      } else driveMerge(rem);
      if (rr > (DRV.rst || 0)) {
        DRV.rst = rr;
        dset('hpRst', String(rr));
      }
      changed = JSON.stringify([S.books, S.log, extraOut(), paceOut(), S.speed]) !== before;
      DRV.ver = String(meta.version);
      /* zurückschreiben, wenn dieses Gerät etwas beigesteuert hat */
      const mine =
        JSON.stringify(driveState().books) !== JSON.stringify((rem.books || []).map(mk)) || localDirty || !DRV.init;
      write = adopted ? false : mine;
    }
    if (write) {
      const body = JSON.stringify(driveState());
      const r = DRV.fid ? await dWrite(DRV.fid, body) : await dCreate(body);
      DRV.fid = r.id;
      DRV.ver = String(r.version);
      dset('hpDriveId', r.id);
      DRV.force = false;
    }
    dset('hpDriveVer', DRV.ver);
    if ((DRV.gen || 0) === g0) {
      pending.clear();
      pf.clear();
      V.setDirty = false;
    } else DRV.again = true;
    if (!DRV.init) {
      DRV.init = true;
      dset('hpDriveInit', '1');
    }
    DRV.last = Date.now();
    dset('hpDriveLast', String(DRV.last));
    try {
      await covSync();
    } catch (e) {
      if (e && e.code === 'auth') throw e;
    }
    DRV.st = 'ok';
    DRV.msg = '';
    DRV.fails = 0;
    DRV.slow = false;
    saveLocal();
    if (changed) render();
  } catch (e) {
    const c = e && e.code;
    if (c === 'auth') {
      DRV.st = 'auth';
      DRV.msg =
        'Die Google-Anmeldung ist abgelaufen. Tippe auf „Bei Google anmelden“ – deine Änderungen bleiben bis dahin auf dem Gerät.';
    } else if (c === 'http' && e.status === 403) {
      DRV.st = 'err';
      DRV.msg = 'Google hat den Zugriff abgelehnt.';
    } else if (c === 'bad') {
      /* nichts überschreiben – die Person entscheidet */
      DRV.st = 'bad';
      DRV.msg =
        'Die Datei in Google Drive ist beschädigt und lässt sich nicht lesen. Deine Daten auf diesem Gerät sind sicher. Du kannst sie mit „Diesen Stand hochladen“ ersetzen.';
    } else {
      /* keine Verbindung, Serverfehler oder Drosselung: mit wachsendem Abstand erneut versuchen (bis 15 Minuten) */
      DRV.fails = (DRV.fails || 0) + 1;
      DRV.slow = c === 'busy';
      DRV.st = 'off';
      DRV.msg =
        c === 'busy'
          ? 'Google Drive ist gerade ausgelastet – neuer Versuch in Kürze. Deine Änderungen bleiben auf dem Gerät.'
          : 'Keine Verbindung zu Google Drive – Änderungen bleiben auf dem Gerät und werden später abgeglichen.';
      driveSchedule(Math.min(15 * 60000, (c === 'busy' ? 30000 : 60000) * 2 ** (DRV.fails - 1)));
    }
  } finally {
    DRV.busy = false;
    renderDrive();
    try {
      renderSet();
    } catch (e) {}
    if (DRV.again) {
      DRV.again = false;
      driveSchedule(300);
    }
  }
}
export function driveOn() {
  if (DEMO) {
    toast('Im Probemodus nicht möglich');
    return;
  }
  DRV.on = true;
  dset('hpDrive', '1');
  driveSync(true);
}
export function driveOff() {
  DRV.on = false;
  dset('hpDrive', null);
  dset('hpDriveId', null);
  dset('hpDriveVer', null);
  dset('hpDriveInit', null);
  DRV.fid = null;
  DRV.ver = null;
  DRV.init = false;
  DRV.st = 'idle';
  try {
    if (DRV.tok && window.google && google.accounts) google.accounts.oauth2.revoke(DRV.tok, () => {});
  } catch (e) {}
  dropToken();
  renderDrive();
  try {
    renderSet();
  } catch (e) {}
  toast('Google Drive getrennt – die Daten bleiben auf diesem Gerät');
}

/* ---------- Anzeige ---------- */
export const hhmm = t => {
  const d = new Date(t);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
export function driveLine() {
  if (!DRV.on) return 'nur auf diesem Gerät';
  return (
    {
      sync: 'gleicht ab …',
      ok: 'Google Drive · ' + (DRV.last ? hhmm(DRV.last) : 'verbunden'),
      auth: 'Google Drive · Anmeldung nötig',
      off: 'Google Drive · offline',
      err: 'Google Drive · Fehler',
      idle: 'Google Drive'
    }[DRV.st] || 'Google Drive'
  );
}
export function renderDrive() {
  const box = $('#drvbox');
  if (box) {
    if (DEMO)
      box.innerHTML = `<div class="box"><b>Google Drive</b><p class="meta">Im Probemodus ist der Abgleich aus – die Beispieldaten landen nicht in deinem Drive.</p></div>`;
    else if (!DRV.on)
      box.innerHTML = `<div class="box"><b>Google Drive</b><p class="meta">Deine Daten als Datei im versteckten App-Ordner deines Google Drive – so sind Handy, Tablet und PC auf demselben Stand. Die App sieht nur diesen Ordner, nichts sonst in deinem Drive.</p><div class="acts"><button class="btn pri" id="drvon">Mit Google Drive verbinden</button></div></div>`;
    else
      box.innerHTML = `<div class="box"><b>Google Drive verbunden</b><p class="meta">${esc(DRV.msg || (DRV.st === 'sync' ? 'Gleiche gerade ab …' : DRV.last ? 'Zuletzt abgeglichen um ' + hhmm(DRV.last) + ' Uhr.' : ''))}</p><div class="acts"><button class="btn${DRV.st === 'auth' ? ' pri' : ''}" id="drvsync">${DRV.st === 'auth' ? 'Bei Google anmelden' : 'Jetzt abgleichen'}</button>${DRV.st === 'bad' ? '<button class="btn" id="drvup">Diesen Stand hochladen</button>' : ''}<button class="btn" id="drvoff">Trennen</button></div></div>`;
  }
  let bar = $('#drvbar');
  if (DRV.on && DRV.st === 'auth') {
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'drvbar';
      bar.className = 'upd';
      bar.innerHTML = '<span>Google Drive: zum Abgleichen kurz anmelden</span><button id="drvbarb">Anmelden</button>';
      document.body.appendChild(bar);
    }
  } else if (bar) bar.remove();
}

export function init() {
  DRV = {
    on: !DEMO && dget('hpDrive') === '1',
    rst: +dget('hpRst') || 0,
    force: false,
    st: 'idle',
    msg: '',
    last: +dget('hpDriveLast') || 0,
    tok: null,
    exp: 0,
    fid: dget('hpDriveId'),
    ver: dget('hpDriveVer'),
    init: dget('hpDriveInit') === '1',
    busy: false,
    again: false,
    timer: 0
  };
  try {
    const t = JSON.parse(dget('hpDriveTok') || 'null');
    if (t && t.t && t.e > Date.now() + 60000) {
      DRV.tok = t.t;
      DRV.exp = t.e;
    }
  } catch (e) {}
  document.addEventListener('click', e => {
    const id = e.target && e.target.id;
    if (id === 'drvon') driveOn();
    else if (id === 'drvsync' || id === 'drvbarb') driveSync(true);
    else if (id === 'drvup')
      ask(
        'Drive-Datei ersetzen?',
        'Die beschädigte Datei in Google Drive wird durch den Stand dieses Geräts ersetzt.',
        'Ersetzen'
      ).then(ok => {
        if (!ok) return;
        DRV.force = true;
        driveSync(true);
      });
    else if (id === 'drvoff') {
      if (confirm('Google Drive trennen? Deine Daten bleiben auf diesem Gerät und in deinem Drive erhalten.'))
        driveOff();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && DRV.on && !DRV.authing && DRV.st !== 'auth' && DRV.st !== 'bad' && !DRV.slow)
      driveSchedule(200);
  });
  window.addEventListener('online', () => {
    if (DRV.on) driveSchedule(500);
  });
  setInterval(
    () => {
      if (DRV.on && !document.hidden && !DRV.authing && DRV.st !== 'auth' && DRV.st !== 'bad' && !DRV.fails)
        driveSync(false);
    },
    3 * 60 * 1000
  );
  window.addEventListener('load', () => {
    renderDrive();
    if (DRV.on) driveSync(false);
  });
}

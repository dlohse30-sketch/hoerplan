/* Hörplan – sammelband: ein Hörbuch, das mehrere Bücher enthält.
   Jedes enthaltene Buch ist ein eigenes Buch im Plan (zählt in Statistik und Erfolgen),
   verbunden über cid (Sammelband), ct (Titel des Sammelbands), ci (Nummer), cn (Anzahl).
   Audible kennt nur den ganzen Band – Restzeit und Kauf werden deshalb über alle Teile gerechnet. */
import {V} from './zustand.js';
import {parseColText} from './text.js';
import {ocrImage} from './ocr.js';
import {$, MN, MS, S, curK, endOrder, esc, find, hm, isOpen, kOf, mk, serNum, today, uid} from './grundlagen.js';
import {ask, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {norm} from './import.js';

/* Bekannte Aufteilungen (Längen im Sammelband, Minuten) */
export const COL_KNOWN = [
  {
    m: /sherlock holmes.*definitive/i,
    short: 'Sherlock Holmes (Fry)',
    items: [
      ['A Study in Scarlet', 294],
      ['The Sign of Four', 281],
      ['The Adventures of Sherlock Holmes', 665],
      ['The Memoirs of Sherlock Holmes', 600],
      ['The Hound of the Baskervilles', 389],
      ['The Return of Sherlock Holmes', 704],
      ['The Valley of Fear', 391],
      ['His Last Bow', 451],
      ['The Case-Book of Sherlock Holmes', 542]
    ]
  },
  {
    m: /chronicles of narnia.*(complete|collection)/i,
    short: 'Narnia',
    items: [
      ["The Magician's Nephew", 236, 'Kenneth Branagh'],
      ['The Lion, the Witch and the Wardrobe', 262, 'Michael York'],
      ['The Horse and His Boy', 280, 'Alex Jennings'],
      ['Prince Caspian', 281, 'Lynn Redgrave'],
      ['The Voyage of the Dawn Treader', 351, 'Derek Jacobi'],
      ['The Silver Chair', 325, 'Jeremy Northam'],
      ['The Last Battle', 290, 'Patrick Stewart']
    ]
  }
];
/* Ersetzt der Sammelband vorhandene Einzelbücher derselben Reihe (z. B. gekürzte Ausgaben)? Zuordnung über die Bandnummer */
export const COL_STOP =
  /^(complete|collection|chronicles|audio|edition|books?|bücher|sammelband|gesamtausgabe|definitive|unabridged|ungekürzt|box|set)$/i;
export function colRepl(b, n) {
  const w = norm(b.title)
    .split(' ')
    .filter(x => x.length >= 5 && !COL_STOP.test(x));
  if (!w.length) return [];
  const c = S.books.filter(
    x =>
      x.id !== b.id &&
      !x.cid &&
      !x.reOf &&
      Number.isFinite(serNum(x)) &&
      w.some(y => norm((x.series || '') + ' ' + x.title).includes(y))
  );
  const by = new Map();
  for (const x of c) {
    const i = Math.round(serNum(x));
    if (i >= 1 && i <= n && !by.has(i)) by.set(i, x);
  }
  return by.size >= 2 ? [...by.entries()].sort((a, z) => a[0] - z[0]) : [];
}
export const colKnown = t => COL_KNOWN.find(k => k.m.test(t || '')) || null;
export const colKids = cid => S.books.filter(b => b.cid === cid).sort((a, b) => a.ci - b.ci);
export const colTot = cid => colKids(cid).reduce((s, b) => s + b.min, 0);
export const colStart = b =>
  colKids(b.cid)
    .filter(x => x.ci < b.ci)
    .reduce((s, x) => s + x.min, 0);
export const colPos = cid => {
  let p = 0;
  for (const b of colKids(cid)) {
    if (b.status === 'done') p += b.min;
    else {
      p += b.heard;
      break;
    }
  }
  return p;
};
export function colBuyer(cid) {
  const k = colKids(cid);
  if (k.some(b => b.owned)) return null;
  return k.filter(isOpen).sort((a, b) => kOf(a) - kOf(b) || a.ci - b.ci)[0] || null;
}
/* für Texterkennung und Import: jeder Sammelband als ein „Buch“ mit seinem Titel */
export function colPseudo(openOnly) {
  const m = new Map(),
    kids = [];
  for (const b of S.books)
    if (b.cid && (!openOnly || colKids(b.cid).some(isOpen))) {
      if (!m.has(b.cid))
        m.set(b.cid, {
          id: 'col:' + b.cid,
          title: b.ct,
          author: b.author,
          narrator: b.narrator,
          series: '',
          min: colTot(b.cid),
          heard: 0,
          status: 'open'
        });
      /* Für den Hörstand: Im Player steht oft nur das Kapitel mit dem Titel des enthaltenen Buchs („The Magicians Nephew - Chapter 2“) */
      if (openOnly)
        kids.push({
          id: 'col:' + b.cid,
          title: b.title,
          author: b.author,
          narrator: b.narrator,
          series: '',
          min: b.min,
          heard: b.heard,
          status: b.status === 'run' ? 'run' : 'open'
        });
    }
  return [...m.values(), ...kids];
}
export function colByTitle(t) {
  const n = norm(t || '');
  if (n.length < 6) return null;
  const b = S.books.find(x => x.cid && (norm(x.ct) === n || norm(x.ct).startsWith(n) || n.startsWith(norm(x.ct))));
  return b ? b.cid : null;
}
export const colIdOf = id => (/^col:/.test(id || '') ? String(id).slice(4) : null);
/* Gesamtposition im Band → Teile abhaken, laufenden Teil setzen (innerhalb von change() aufrufen) */
export function colApply(cid, pos, dy) {
  let a = 0,
    n = 0,
    cur = null;
  for (const b of colKids(cid)) {
    const e = a + b.min;
    if (pos >= e - 1) {
      if (b.status !== 'done') {
        b.status = 'done';
        b.heard = b.min;
        b.done = dy;
        b.upd = dy;
        n++;
      }
    } else if (pos > a) {
      b.heard = Math.min(b.min, Math.round(pos - a));
      b.status = 'run';
      b.upd = dy;
      cur = b;
    }
    a = e;
  }
  return {n, cur};
}
/* Wo steht man bei einer Restzeit des ganzen Bands? */
export function colWhere(cid, R) {
  const tot = colTot(cid),
    pos = Math.max(0, tot - R);
  let a = 0;
  for (const b of colKids(cid)) {
    if (pos < a + b.min - 1) return {b, pos, h: pos - a};
    a += b.min;
  }
  const k = colKids(cid);
  return {b: k[k.length - 1], pos, h: k.length ? k[k.length - 1].min : 0};
}

/* ---------- Aufteilen ---------- */
export let colEd = null;
export function openSplit(b) {
  const kn = colKnown(b.title);
  colEd = {
    id: b.id,
    rows: kn
      ? kn.items.map(([t, m, na]) => ({t, m, na}))
      : [
          {t: '', m: 0},
          {t: '', m: 0}
        ],
    per: true,
    note: '',
    paste: false,
    rp: true,
    rpd: true
  };
  sheetOnly('col');
  renderSplit(kn);
}
export function renderSplit(kn) {
  const b = find(colEd.id);
  if (!b) return;
  const tot = colEd.rows.reduce((s, r) => s + (+r.m || 0), 0);
  openSheet2(`<h3>Sammelband aufteilen</h3>
  <p class="meta">„${esc(b.title)}“ enthält mehrere Bücher. Trage sie in der Reihenfolge ein, in der sie im Hörbuch kommen. Jedes wird ein eigenes Buch im Plan; die Restzeit aus Audible wird automatisch auf die Bücher verteilt.</p>
  ${kn ? `<p class="meta"><b>Bekannte Aufteilung übernommen</b> (${kn.items.length} Bücher). Die Längen sind gut geschätzt (± ca. 15 Min.) – du kannst sie hier oder später beim Buch ändern.</p>` : ''}
  <ol class="colr">${colEd.rows.map((r, i) => `<li><input type="text" class="sel" data-ct="${i}" value="${esc(r.t)}" placeholder="Titel" aria-label="Titel Buch ${i + 1}">${r.na ? `<span class="meta">gelesen von ${esc(r.na)}</span>` : ''}<div><span class="hm"><input type="number" min="0" inputmode="numeric" data-ch="${i}" value="${Math.floor((+r.m || 0) / 60)}" aria-label="Stunden"> Std. <input type="number" min="0" max="59" inputmode="numeric" data-cm="${i}" value="${(+r.m || 0) % 60}" aria-label="Minuten"> Min.</span>${colEd.rows.length > 2 ? `<button type="button" class="lnk" data-cx="${i}" aria-label="Buch ${i + 1} entfernen">✕</button>` : ''}</div></li>`).join('')}</ol>
  ${colEd.note ? `<p class="meta" role="status">${colEd.note}</p>` : ''}
  <div class="acts"><span class="btn filebtn">Inhalt per Screenshot<input type="file" id="colf" accept="image/*" multiple aria-label="Screenshots mit der Liste der Bücher auswählen"></span><button type="button" class="btn" id="colpaste" aria-expanded="${!!colEd.paste}">Inhalt als Text einfügen</button></div>
  ${colEd.paste ? `<label class="f" for="coltx">Liste der Bücher mit Längen einfügen, z. B. aus einer Webseite oder einer KI-Antwort</label><textarea id="coltx" rows="6" placeholder="1  A Study in Scarlet  4 Std. 59 Min.&#10;2  The Sign of Four  4 Std. 46 Min."></textarea><div class="acts"><button type="button" class="btn pri" id="coltxgo">Übernehmen</button></div>` : ''}
  <div class="acts"><button type="button" class="btn" id="coladd">+ Buch</button><button type="button" class="btn" id="coleq">Gleichmäßig aufteilen</button></div>
  <p class="meta" id="colsum" aria-live="polite">${colSumText(tot, b.min)}</p>
  ${(() => {
    const R = colRepl(b, colEd.rows.length);
    if (!R.length) return '';
    const dn = R.filter(([i, x]) => x.status === 'done').length;
    return `<div class="box colrp"><label class="chk"><input type="checkbox" id="colrp" ${colEd.rp ? 'checked' : ''}> <b>Ersetzt ${R.length} vorhandene Bücher</b></label>
    <p class="meta">Die neuen Bücher übernehmen deren Monate; die bisherigen Einträge werden entfernt. Zuordnung nach Bandnummer – bitte prüfen:</p>
    <ul class="rpl">${R.map(([i, x]) => `<li>${i}. ${esc((colEd.rows[i - 1] || {}).t || '?')} ← ${esc(x.title)} <span class="meta">(${x.status === 'done' ? 'gehört' : MS[x.month - 1] + ' ' + x.year})</span></li>`).join('')}</ul>
    ${dn ? `<label class="chk"><input type="checkbox" id="colrpd" ${colEd.rpd ? 'checked' : ''}> ${dn === 1 ? 'Das schon gehörte Buch' : `Die ${dn} schon gehörten Bücher`} als gehört übernehmen</label>` : ''}</div>`;
  })()}
  <span class="lbl"${colEd.rp && colRepl(b, colEd.rows.length).length ? ' style="display:none"' : ''}>Einplanen</span>
  <div class="seg" id="colper"${colEd.rp && colRepl(b, colEd.rows.length).length ? ' style="display:none"' : ''}><button type="button" class="chip" data-cp="1" aria-pressed="${colEd.per}">${(() => {
    const q = S.qst && S.qst[curK()],
      c = q && q.rp ? (q.ids || []).filter(x => q.rp[x] === b.id && !find(x)).length : 0;
    return c > 1
      ? `Die ersten ${c} im ${MN[b.month - 1]}, dann eins pro Monat`
      : `Ein Buch pro Monat ab ${MN[b.month - 1]}`;
  })()}</button><button type="button" class="chip" data-cp="0" aria-pressed="${!colEd.per}">Alle im ${MN[b.month - 1]}</button></div>
  <div class="acts"><button class="btn pri" id="colgo">Aufteilen</button><button class="btn" data-close>Abbrechen</button></div>`);
}
export function colSumText(tot, min) {
  const d = tot - min;
  return `Summe ${hm(tot)} Std.${min ? ` · Hörbuch ${hm(min)} Std.${Math.abs(d) > 1 ? ` · <b>${d > 0 ? '+' : '−'}${hm(Math.abs(d))}</b> – „Gleichmäßig aufteilen“ oder Längen anpassen` : ' ✓'}` : ''}`;
}
export function colRead() {
  for (const x of document.querySelectorAll('#sh2 [data-ct]')) {
    const i = +x.dataset.ct;
    colEd.rows[i].t = x.value.trim();
    colEd.rows[i].m =
      (Math.floor(+$(`#sh2 [data-ch="${i}"]`).value) || 0) * 60 + (Math.floor(+$(`#sh2 [data-cm="${i}"]`).value) || 0);
  }
}

/* gelesene Liste übernehmen und an die Gesamtlänge anpassen */
export function colFill(r, src) {
  const b = find(colEd.id);
  if (!b) return;
  colEd.paste = false;
  if (!r.length) {
    colEd.note = `Im ${src} wurde keine Liste mit Büchern erkannt. Am besten klappt eine nummerierte Liste mit Titel und Länge.${src === 'Screenshot' && window.lastOcrText ? `<details class="bcd"><summary><span class="bcn">Erkannter Text anzeigen</span></summary><pre class="ocrt">${esc(window.lastOcrText.trim().slice(0, 2000))}</pre></details>` : ''}`;
    renderSplit(null);
    return;
  }
  const T = b.min,
    known = r.filter(x => x.m > 0),
    ks = known.reduce((s, x) => s + x.m, 0),
    miss = r.length - known.length;
  let info = '';
  if (T && miss && T > ks) {
    const per = Math.floor((T - ks) / miss);
    r.forEach(x => {
      if (!x.m) x.m = per;
    });
    info = ` · ${miss} fehlende ${miss === 1 ? 'Länge' : 'Längen'} gleichmäßig ergänzt`;
  } else if (T && !miss && Math.abs(ks - T) > 1) {
    r.forEach(x => (x.m = Math.round((x.m * T) / ks)));
    info = ` · an die Gesamtlänge angepasst (${hm(ks)} → ${hm(T)} Std.)`;
  } else if (miss && T) {
    const per = Math.floor(T / r.length);
    r.forEach(x => (x.m = per));
    info = ' · Längen gleichmäßig verteilt';
  }
  if (T) {
    const d = T - r.reduce((s, x) => s + x.m, 0);
    if (d && Math.abs(d) <= r.length) {
      r[r.length - 1].m += d;
    }
  }
  const kn = colKnown(b.title);
  colEd.rows = r.map((x, i) => ({
    t: x.t,
    m: x.m,
    na: kn && kn.items[i] && norm(kn.items[i][0]) === norm(x.t) ? kn.items[i][2] : ''
  }));
  colEd.note = `Aus ${src === 'Text' ? 'dem Text' : 'dem Screenshot'}: ${r.length} Bücher${info}. Bitte kurz prüfen.`;
  renderSplit(null);
}
/* Nach dem Import: angehakte Bücher nacheinander aufteilen */

export function colNext() {
  const id = V.colQueue.shift();
  const b = id && find(id);
  if (b) setTimeout(() => openSplit(b), 250);
}

export function doSplit(b) {
  const rows = colEd.rows.filter(r => r.t);
  if (rows.length < 2) {
    toast('Bitte mindestens zwei Bücher mit Titel eintragen');
    return;
  }
  if (rows.some(r => !r.m)) {
    toast('Bitte bei jedem Buch eine Länge eintragen');
    return;
  }
  const tot = rows.reduce((s, r) => s + r.m, 0),
    kn = colKnown(b.title),
    cid = uid(),
    n = rows.length,
    short = (kn && kn.short) || b.title.split(/[:–]/)[0].trim();
  const pos = b.status === 'done' ? tot : Math.round(b.min ? (b.heard / b.min) * tot : 0),
    dy = b.upd || today(),
    per = colEd.per;
  const R = colEd.rp ? new Map(colRepl(b, n)) : new Map(),
    rpd = colEd.rpd;
  /* Ersetzt der Band in der laufenden Monatsaufgabe mehrere gelöschte Bücher, kommen entsprechend viele Bücher in seinen Monat */
  const qq = S.qst && S.qst[curK()],
    n0 = qq && qq.rp ? Math.max(1, (qq.ids || []).filter(x => qq.rp[x] === b.id && !find(x)).length) : 1;
  change(
    () => {
      S.books = S.books.filter(x => x.id !== b.id);
      rows.forEach((r, i) => {
        const k = kOf(b) + (per ? Math.max(0, i - n0 + 1) : 0),
          y = Math.floor(k / 12),
          m = (k % 12) + 1;
        const c = mk({
          ...b,
          id: uid(),
          title: r.t,
          min: r.m,
          ...(r.na ? {narrator: r.na} : {}),
          heard: 0,
          status: 'open',
          done: '',
          upd: '',
          start: '',
          pinned: false,
          series: `${short} ${i + 1}`,
          cid,
          cof: b.id,
          ct: b.title,
          ci: i + 1,
          cn: n,
          year: y,
          month: m,
          order: i === 0 ? b.order : per && i >= n0 ? endOrder(y, m) : b.order + i * 0.01
        });
        const o = R.get(i + 1);
        if (o) {
          c.year = o.year;
          c.month = o.month;
          c.order = o.order;
          c.pinned = o.pinned;
          c.rpl = o.id;
          if (o.status === 'done' && rpd) {
            c.status = 'done';
            c.heard = c.min;
            c.done = o.done;
            c.upd = o.done;
            c.rating = o.rating || c.rating;
          } else if (o.status === 'done') {
            const t = new Date(),
              k = t.getFullYear() * 12 + t.getMonth();
            c.year = Math.floor(k / 12);
            c.month = (k % 12) + 1;
            c.order = endOrder(c.year, c.month);
          }
          S.books = S.books.filter(x => x.id !== o.id);
        }
        S.books.push(c);
      });
      if (pos > 0) colApply(cid, pos, b.done || dy);
      if (b.status === 'done' || b.status === 'dnf')
        for (const c of colKids(cid))
          if (c.status !== 'done') {
            c.status = b.status;
            c.done = b.done;
          }
    },
    R.size ? `In ${n} Bücher aufgeteilt · ${R.size} ersetzt` : `In ${n} Bücher aufgeteilt`
  );
  colEd = null;
  closeSheet2();
  if (V.colQueue.length) colNext();
}
/* ---------- Zusammenfügen ---------- */
export async function colJoin(b) {
  const k = colKids(b.cid);
  if (!k.length) return;
  if (
    !(await ask(
      'Zusammenfügen?',
      `Die ${k.length} Bücher aus „${b.ct}“ werden wieder ein einziges Hörbuch. Der Hörstand bleibt erhalten.`,
      'Zusammenfügen'
    ))
  )
    return;
  const f = k[0],
    tot = k.reduce((s, x) => s + x.min, 0),
    pos = colPos(b.cid),
    done = k.every(x => x.status === 'done');
  change(() => {
    S.books = S.books.filter(x => x.cid !== b.cid);
    const o = {
      ...f,
      id: f.cof && !find(f.cof) ? f.cof : uid(),
      title: f.ct,
      min: tot,
      heard: done ? tot : pos,
      status: done ? 'done' : pos > 0 ? 'run' : 'open',
      done: done
        ? k
            .map(x => x.done)
            .sort()
            .pop()
        : '',
      upd:
        k
          .map(x => x.upd)
          .sort()
          .pop() || '',
      series: '',
      owned: k.some(x => x.owned)
    };
    delete o.cid;
    delete o.ct;
    delete o.ci;
    delete o.cn;
    delete o.cof;
    S.books.push(mk(o));
  }, `„${f.ct}“ wieder zusammengefügt`);
}
/* Kauf gilt für alle Teile */
export function colOwned(b) {
  if (b && b.cid) for (const x of S.books) if (x.cid === b.cid) x.owned = b.owned;
}

/* Sprecher je Buch nachtragen bei schon aufgeteilten bekannten Sammelbänden (alle Teile hatten den Sprecher des ganzen Bands) */
export function colFixNarrators() {
  const fix = [];
  const seen = new Set();
  for (const b of S.books) {
    if (!b.cid || seen.has(b.cid)) continue;
    seen.add(b.cid);
    const kn = colKnown(b.ct);
    if (!kn || !kn.items.some(x => x[2])) continue;
    const k = colKids(b.cid);
    if (new Set(k.map(x => x.narrator)).size !== 1) continue;
    for (const x of k) {
      const it = kn.items[x.ci - 1];
      if (it && it[2] && norm(it[0]) === norm(x.title) && x.narrator !== it[2]) fix.push([x, it[2]]);
    }
  }
  if (fix.length)
    change(() => {
      for (const [x, n] of fix) x.narrator = n;
    }, '');
}

export function init() {
  $('#sh2').addEventListener('input', e => {
    if (!colEd || !e.target.closest('.colr')) return;
    colRead();
    const b = find(colEd.id);
    if (b)
      $('#colsum').innerHTML = colSumText(
        colEd.rows.reduce((s, r) => s + r.m, 0),
        b.min
      );
  });
  $('#sh2').addEventListener('click', e => {
    if (!colEd) return;
    const b = find(colEd.id);
    if (!b) return;
    if (e.target.id === 'coladd') {
      colRead();
      colEd.rows.push({t: '', m: 0});
      renderSplit(null);
      const l = document.querySelectorAll('#sh2 [data-ct]');
      l[l.length - 1].focus();
      return;
    }
    if (e.target.id === 'coleq') {
      colRead();
      const n = colEd.rows.length,
        base = Math.floor(b.min / n);
      colEd.rows.forEach((r, i) => (r.m = base + (i < b.min - base * n ? 1 : 0)));
      renderSplit(null);
      return;
    }
    const x = e.target.closest('[data-cx]');
    if (x) {
      colRead();
      colEd.rows.splice(+x.dataset.cx, 1);
      renderSplit(null);
      return;
    }
    const p = e.target.closest('[data-cp]');
    if (p) {
      colRead();
      colEd.per = p.dataset.cp === '1';
      renderSplit(null);
      return;
    }
    if (e.target.id === 'colgo') {
      colRead();
      doSplit(b);
    }
    if (e.target.id === 'colpaste') {
      colRead();
      colEd.paste = !colEd.paste;
      renderSplit(null);
      if (colEd.paste) $('#coltx').focus();
      return;
    }
    if (e.target.id === 'coltxgo') {
      colRead();
      colFill(parseColText($('#coltx').value), 'Text');
      return;
    }
  });
  $('#sh2').addEventListener('change', async e => {
    if (colEd && (e.target.id === 'colrp' || e.target.id === 'colrpd')) {
      colRead();
      colEd[e.target.id === 'colrp' ? 'rp' : 'rpd'] = e.target.checked;
      renderSplit(null);
      return;
    }
    if (e.target.id !== 'colf' || !colEd) return;
    const fs = [...e.target.files].slice(0, 8);
    e.target.value = '';
    if (!fs.length) return;
    colRead();
    colEd.note = '<span class="spin"></span>Screenshot wird gelesen … (beim ersten Mal etwas länger)';
    renderSplit(null);
    let tx = '';
    try {
      for (const f of fs) tx += '\n' + (await ocrImage(f));
    } catch (err) {
      colEd.note = 'Der Screenshot konnte nicht gelesen werden.';
      renderSplit(null);
      return;
    }
    window.lastOcrText = tx;
    if (!colEd) return;
    colFill(parseColText(tx), 'Screenshot');
  });
  $('#sh2').addEventListener(
    'click',
    e => {
      if (colEd && e.target.closest('[data-close]')) {
        colEd = null;
        if (V.colQueue.length) colNext();
      }
    },
    true
  );
  setTimeout(() => {
    try {
      colFixNarrators();
    } catch (e) {}
  }, 1500);
}

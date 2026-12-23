/* Hörplan – fenster: Zusatzfenster öffnen/schließen, Meldungen (toast) und Rückfragen (ask) */
import {V} from './zustand.js';
import {$} from './grundlagen.js';
import {renderHero} from './ansichten.js';
export function openSheet2(html) {
  $('#sh2').innerHTML =
    '<div class="shxw"><button type="button" class="shx" data-close aria-label="Fenster schließen">✕</button></div>' +
    html;
  $('#ov2').classList.remove('hide');
  document.body.style.overflow = 'hidden';
}
/* Nur ein Zusatzfenster-Zustand ist aktiv: sheetOnly(k) setzt alle anderen zurück */
export function sheetOnly(k) {
  if (k !== 'cal' && typeof V.calOpen !== 'undefined') V.calOpen = false;
  if (k !== 'imp') V.imp = null;
  if (k !== 'again') V.again = null;
  if (k !== 'ob') V.ob = null;
  if (k !== 'card') {
    if (V.card && V.card.url) URL.revokeObjectURL(V.card.url);
    V.card = null;
  }
  if (k !== 'stand') V.stand = null;
  if (k !== 'gsh') V.gsh = false;
  if (k !== 'tsh' && V.tsh) {
    if (V.tsh.url) URL.revokeObjectURL(V.tsh.url);
    V.tsh = null;
  }
  if (k !== 'rp' && V.rp) {
    V.rp = false;
    V.rpD = null;
    V.pdCache = null;
    try {
      renderHero();
    } catch (e) {}
  }
}
export const close2Hooks = [];
export function closeSheet2() {
  $('#ov2').classList.add('hide');
  document.body.style.overflow = '';
  sheetOnly('');
  for (const f of close2Hooks)
    try {
      f();
    } catch (e) {}
}
export function toast(msg, canUndo) {
  $('#tmsg').textContent = msg;
  $('#tundo').classList.toggle('hide', !canUndo);
  $('#toast').classList.remove('hide');
  clearTimeout(V.tt);
  V.tt = setTimeout(() => $('#toast').classList.add('hide'), 5000);
}
export function ask(t, m, ok, no) {
  return new Promise(r => {
    $('#cft').textContent = t;
    $('#cfm').textContent = m;
    $('#cfok').textContent = ok;
    $('#cfno').textContent = no || 'Abbrechen';
    $('#cf').classList.remove('hide');
    const done = v => {
      $('#cf').classList.add('hide');
      $('#cfok').onclick = $('#cfno').onclick = null;
      r(v);
    };
    $('#cfok').onclick = () => done(true);
    $('#cfno').onclick = () => done(false);
    $('#cfok').focus();
  });
}

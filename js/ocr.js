/* Hörplan – ocr: Texterkennung auf dem Gerät (Tesseract) für Import und Hörstand */
import {parseBooksParts} from './text.js';
import {covFromFile} from './cover.js';
import {isOpenW} from './grundlagen.js';
import {parseBooksText, parseStandText} from './text.js';
import {S, isOpen} from './grundlagen.js';
import {colPseudo} from './sammelband.js';
export const OCR_LIB = 'vendor/ocr/tesseract.min.js';
export let ocrWorkerP = null;
export function loadScript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error('load'));
    document.head.appendChild(s);
  });
}
export function ocrWorker() {
  if (!ocrWorkerP)
    ocrWorkerP = (async () => {
      if (!window.Tesseract) await loadScript(OCR_LIB);
      const base = new URL('vendor/ocr/', location.href).href;
      return Tesseract.createWorker(['deu', 'eng'], 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base + 'lang',
        workerBlobURL: false
      });
    })().catch(e => {
      ocrWorkerP = null;
      throw e;
    });
  return ocrWorkerP;
}
export async function ocrImage(file, onStep) {
  /* Tests: vorgegebener Text statt Texterkennung */ if (
    typeof window !== 'undefined' &&
    Array.isArray(window.__ocrStub) &&
    window.__ocrStub.length
  )
    return window.__ocrStub.shift();
  const w = await ocrWorker();
  if (onStep) onStep();
  const r = await w.recognize(file);
  return r.data.text || '';
}

/* ---------- Texterkennung auf dem Gerät: Bücher (Import) und Hörstand (Player) ---------- */
export const OCR_MAX = 8;
export let ocrParts = []; /* Text je Bild (für Cover von Detailseiten) */
export async function ocrFiles(files, signal) {
  let text = '';
  ocrParts = [];
  for (const f of files) {
    if (signal && signal.aborted) throw {code: 'cancelled'};
    const t = await ocrImage(f);
    ocrParts.push({f, t});
    text += '\n' + t;
  }
  if (signal && signal.aborted) throw {code: 'cancelled'};
  window.lastOcrText = text;
  return text;
}
/* Sammelbände: deren Bücher stehen nicht einzeln in Audible, dafür der Band (und im Player die Kapitelnamen) */
export const ocrPlan = stand =>
  S.books
    .filter(b => (!stand || isOpenW(b)) && !b.cid)
    .concat(typeof colPseudo === 'function' ? colPseudo(!!stand) : []);
export async function ocrBooks(files, signal) {
  await ocrFiles(files, signal);
  const items = parseBooksParts(
    ocrParts.map(p => p.t),
    ocrPlan(false)
  );
  /* Detailseite = ein Bild mit genau einem Buch samt Länge: Cover dazu ausschneiden */
  for (const {f, t} of ocrParts) {
    const one = parseBooksText(t, ocrPlan(false));
    if (one.length !== 1 || !one[0].lengthMin) continue;
    const it = items.find(x => x.title === one[0].title);
    if (!it || it.cov) continue;
    try {
      it.cov = await covFromFile(f);
    } catch (e) {}
  }
  return items;
}
export const ocrStand = async file => parseStandText(await ocrFiles([file]), ocrPlan(true));

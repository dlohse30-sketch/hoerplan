/* Hörplan – ocr: Texterkennung auf dem Gerät (Tesseract) für Import und Hörstand */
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
export async function ocrFiles(files, signal) {
  let text = '';
  for (const f of files) {
    if (signal && signal.aborted) throw {code: 'cancelled'};
    text += '\n' + (await ocrImage(f));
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
export const ocrBooks = async (files, signal) => parseBooksText(await ocrFiles(files, signal), ocrPlan(false));
export const ocrStand = async file => parseStandText(await ocrFiles([file]), ocrPlan(true));

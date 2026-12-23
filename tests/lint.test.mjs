// Code-Prüfung ohne Browser: node tests/lint.test.mjs
// Findet Namen, die in einem Modul benutzt, aber nirgends deklariert oder importiert sind.
// Besonders tückisch: Namen wie „open“, „name“ oder „status“ gibt es im Browser schon (window.open …) –
// ein vergessenes „const open=…“ fällt dann erst zur Laufzeit auf.
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js');
const BROWSER = new Set([
  'window',
  'document',
  'console',
  'JSON',
  'Math',
  'Date',
  'Object',
  'Array',
  'String',
  'Number',
  'Boolean',
  'Promise',
  'Set',
  'Map',
  'WeakMap',
  'RegExp',
  'Error',
  'Symbol',
  'Intl',
  'Infinity',
  'NaN',
  'undefined',
  'parseInt',
  'parseFloat',
  'isNaN',
  'encodeURIComponent',
  'decodeURIComponent',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'requestAnimationFrame',
  'localStorage',
  'indexedDB',
  'MessageChannel',
  'sessionStorage',
  'navigator',
  'location',
  'history',
  'fetch',
  'URL',
  'URLSearchParams',
  'Blob',
  'File',
  'FileReader',
  'Image',
  'AbortController',
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
  'getComputedStyle',
  'structuredClone',
  'queueMicrotask',
  'globalThis',
  'self',
  'caches',
  'performance',
  'crypto',
  'btoa',
  'atob',
  'TextEncoder',
  'TextDecoder',
  'Event',
  'CustomEvent',
  'HTMLElement',
  'FormData',
  'Headers',
  'Request',
  'Response',
  'scrollBy',
  'scrollTo',
  'matchMedia',
  'devicePixelRatio',
  'innerWidth',
  'innerHeight',
  'Tesseract',
  'google',
  'arguments',
  'DOMException',
  'Uint8Array',
  'ArrayBuffer',
  'FontFace',
  'OffscreenCanvas',
  'createImageBitmap',
  'CSS',
  'confirm'
]);
const files = fs
  .readdirSync(dir)
  .filter(f => f.endsWith('.js'))
  .sort();
const exported = {};
let fail = 0;
const parsed = {};
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const ast = acorn.parse(src, {ecmaVersion: 'latest', sourceType: 'module', ranges: true, locations: true});
  parsed[f] = {ast, src};
  for (const n of ast.body)
    if (n.type === 'ExportNamedDeclaration' && n.declaration) {
      const d = n.declaration;
      if (d.id) exported[d.id.name] = f;
      else for (const x of d.declarations) exported[x.id.name] = f;
    }
}
for (const f of files) {
  const {ast} = parsed[f];
  const sm = eslintScope.analyze(ast, {ecmaVersion: 2022, sourceType: 'module'});
  const imported = new Map();
  for (const n of ast.body)
    if (n.type === 'ImportDeclaration')
      for (const s of n.specifiers) if (s.type === 'ImportSpecifier') imported.set(s.imported.name, n.source.value);
  for (const r of sm.globalScope.through) {
    const nm = r.identifier.name;
    if (BROWSER.has(nm)) continue;
    fail++;
    console.log(
      `FAIL  ${f}:${r.identifier.loc.start.line}  „${nm}“ ist weder deklariert noch importiert${exported[nm] ? ` (gibt es in ${exported[nm]})` : ''}`
    );
  }
  for (const [nm, src] of imported) {
    const want = exported[nm];
    if (src.startsWith('./') && want && './' + want !== src) {
      fail++;
      console.log(`FAIL  ${f}: „${nm}“ wird aus ${src} importiert, steht aber in ${want}`);
    }
    if (src.startsWith('./') && !want) {
      fail++;
      console.log(`FAIL  ${f}: „${nm}“ aus ${src} gibt es nicht`);
    }
  }
}
console.log(fail ? `${fail} Probleme im Code` : `ok    ${files.length} Module: alle Namen deklariert oder importiert`);
process.exit(fail ? 1 : 0);

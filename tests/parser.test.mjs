// Tests der Screenshot-Auswertung ohne Browser: node tests/parser.test.mjs  (--update schreibt die Erwartungen neu)
// Die Texte in fixtures/ocr sind die Ausgabe der Texterkennung für echte Screenshots.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const P = await import(path.join(here, '..', 'js', 'text.js'));

// Ein typischer Plan: laufendes Buch, Sammelbände (als „col:“-Einträge wie in der App)
const PLAN = [
  {
    id: 'h',
    title: 'Held aller Zeiten',
    author: 'Brandon Sanderson',
    series: 'Die Nebelgeborenen 3',
    min: 1800,
    heard: 400,
    status: 'run'
  },
  {
    id: 'rr1',
    title: 'Red Rising (Band 1)',
    author: 'Pierce Brown',
    narrator: 'Marco Sven Reinbold',
    min: 1005,
    heard: 100,
    status: 'run'
  },
  {id: 'rr2', title: 'Red Rising 2: Im Haus der Feinde', author: 'Pierce Brown', min: 1100, heard: 0, status: 'open'},
  {id: 'w1', title: 'Winnetou I', author: 'Karl May', series: 'Winnetou 1', min: 928, heard: 0, status: 'open'},
  {
    id: 'col:N',
    title: 'The Chronicles of Narnia Complete Audio Collection',
    author: 'C. S. Lewis',
    series: '',
    min: 2025,
    heard: 0,
    status: 'open'
  },
  {
    id: 'col:N',
    title: "The Magician's Nephew",
    author: 'C. S. Lewis',
    series: '',
    min: 236,
    heard: 236,
    status: 'open'
  },
  {
    id: 'col:N',
    title: 'The Lion, the Witch and the Wardrobe',
    author: 'C. S. Lewis',
    series: '',
    min: 262,
    heard: 0,
    status: 'run'
  }
];
const dir = path.join(here, 'fixtures', 'ocr'),
  expFile = path.join(here, 'fixtures', 'expected.json');
const got = {};
for (const f of fs
  .readdirSync(dir)
  .filter(f => f.endsWith('.txt'))
  .sort()) {
  const t = fs.readFileSync(path.join(dir, f), 'utf8');
  got[f] = f.startsWith('player-')
    ? P.parseStandText(t, PLAN)
    : f.startsWith('col-')
      ? P.parseColText(t)
      : P.parseBooksText(
          t,
          PLAN.filter(b => !/^col:/.test(b.id) || b.title.length > 30)
        );
}
// Feste Einzelfälle, die früher Fehler hatten
const must = [
  [
    'Player Narnia: Kapitel mit einem Titelwort',
    'player-narnia-3.txt',
    r => r.matchId === 'col:N' && r.remainingMin === 1744
  ],
  ['Player Narnia: abgeschnittenes Wort', 'player-narnia-2.txt', r => r.matchId === 'col:N' && r.remainingMin === 1983],
  ['Player Held aller Zeiten', 'player-held.txt', r => r.matchId === 'h'],
  [
    'Neuer Player ohne Buchtitel: über den Autor das laufende Buch',
    'player-redrising-neu.txt',
    r => r.matchId === 'rr1' && r.remainingMin === 848
  ],
  [
    'Detailseite Sherlock: zweizeiliger Titel, Autor ohne Einleitung',
    'detail-sherlock.txt',
    r =>
      r[0] &&
      /Definitive Collection$/.test(r[0].title) &&
      r[0].author === 'Arthur Conan Doyle' &&
      r[0].narrator === 'Stephen Fry'
  ],
  [
    'Gemini-Liste Sherlock: 9 Bücher mit Längen',
    'col-gemini-sherlock.txt',
    r => r.length === 9 && r.every(x => x.m > 200)
  ]
];
let fail = 0;
for (const [name, f, ok] of must) {
  let r = got[f];
  let pass = false;
  try {
    pass = !!ok(r);
  } catch (e) {}
  console.log((pass ? 'ok  ' : 'FAIL') + '  ' + name);
  if (!pass) {
    fail++;
    console.log('      ' + JSON.stringify(r).slice(0, 300));
  }
}
// Zusätzliche einfache Fälle
const cases = [
  [
    'Liste mit Uhrzeiten',
    P.parseColText('Winnetou I – 15:20\nWinnetou II – 14:05\nWinnetou III: 12h 30m')
      .map(x => x.t + '=' + x.m)
      .join('|'),
    'Winnetou I=920|Winnetou II=845|Winnetou III=750'
  ],
  ['Dauer 71h 57m', P.hpDur('Hörbuch · 71h 57m'), 4317],
  [
    'Spotify: Album und Hörbuch unterscheiden',
    P.parseBooksText(
      'Der Process\nAlbum • Franz Kafka\n6h 12m\nDie Verwandlung des Gregor\nHörbuch • Franz Kafka\n2h 40m\nSpotify',
      []
    ).map(x => [x.title, x.album === true ? 'Album' : x.album === false ? 'Hörbuch' : '?', x.author, x.app].join(':')),
    ['Der Process:Album:Franz Kafka:spotify', 'Die Verwandlung des Gregor:Hörbuch:Franz Kafka:spotify']
  ]
];
/* Detailseite mit Player-Leiste: die Restzeit gehört zum Buch in der Leiste, nie einfach zum Buch der Detailseite */
{
  const B = [
    {id: 'r', title: 'Der Rhythmus des Krieges', status: 'open', min: 1935, heard: 0},
    {id: 's', title: 'Die Splitter der Macht', status: 'run', min: 1900, heard: 100}
  ];
  const D = m =>
    `Der Rhythmus des Krieges\nHörbuch · 32h 15m\nVON GESPROCHEN VON\nBrandon Sanderson Detlef Bierstedt\nAbspielen\n${m}\nStart Bibliothek Stöbern Profil`;
  const f = m => P.parseBooksText(D(m), B).map(x => [x.matchId, x.remainingMin ?? null]);
  cases.push(
    [
      'Detailseite + Player-Leiste anderes Buch',
      f('Die Splitter der Macht | Kapitel 1\n28 St. 39 M. verbleibend'),
      [
        ['r', null],
        ['s', 1719]
      ]
    ],
    [
      'Detailseite + Player-Leiste unlesbar: keine Zuordnung',
      f('iS | Kapitel 1\n28 St. 39 M. verbleibend'),
      [['r', null]]
    ],
    [
      'Detailseite + Player-Leiste gleiches Buch',
      f('Der Rhythmus des Krieges | Kapitel 3\n28 St. 39 M. verbleibend'),
      [['r', 1719]]
    ]
  );
}
/* Mehrere Screenshots auf einmal: keiner darf die anderen verdrängen (eine Detailseite war dabei) */
{
  const libs = fs
    .readdirSync(dir)
    .filter(f => f.startsWith('lib-'))
    .sort()
    .map(f => fs.readFileSync(path.join(dir, f), 'utf8'));
  const einzeln = new Set(libs.flatMap(t => P.parseBooksText(t, []).map(x => P.hpNorm(x.title))));
  const zusammen = P.parseBooksParts(libs, []).map(x => P.hpNorm(x.title));
  cases.push([
    `${libs.length} Screenshots zusammen: alle Bücher, keins doppelt`,
    [zusammen.length, new Set(zusammen).size, [...einzeln].every(t => zusammen.includes(t))],
    [einzeln.size, einzeln.size, true]
  ]);
}
for (const [name, a, b] of cases) {
  const pass = JSON.stringify(a) === JSON.stringify(b);
  console.log((pass ? 'ok  ' : 'FAIL') + '  ' + name);
  if (!pass) {
    fail++;
    console.log('      ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
  }
}
// Alle übrigen Screenshots dürfen sich nicht unbemerkt ändern
if (process.argv.includes('--update')) {
  fs.writeFileSync(expFile, JSON.stringify(got, null, 1));
  console.log('Erwartungen neu geschrieben');
} else {
  const exp = JSON.parse(fs.readFileSync(expFile, 'utf8'));
  for (const f of Object.keys(got)) {
    const pass = JSON.stringify(got[f]) === JSON.stringify(exp[f]);
    if (!pass) {
      fail++;
      console.log(
        'FAIL  unverändert: ' +
          f +
          '\n      erwartet ' +
          JSON.stringify(exp[f]).slice(0, 200) +
          '\n      erhalten ' +
          JSON.stringify(got[f]).slice(0, 200)
      );
    }
  }
  console.log(`ok    ${Object.keys(got).length} Screenshots unverändert ausgewertet`);
}
process.exit(fail ? 1 : 0);

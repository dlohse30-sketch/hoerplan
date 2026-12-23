/* Hörplan – anleitung: alle Erklärtexte an einer Stelle.
   Die Anleitung (⚙ → Anleitung) und die Spielregeln (Erfolge, Aufgabenwahl) lesen beide von hier.
   Zahlen stehen nicht im Text, sondern als {Platzhalter}: Die App setzt die Werte ein, mit denen sie auch rechnet. */
import {setStatSub} from './ansichten.js';
import {V} from './zustand.js';
import {$} from './grundlagen.js';
import {closeSheet2} from './fenster.js';
import {render} from './ansichten.js';
import {setTab} from './bearbeiten.js';
import {JCAP, JODDS, QC} from './aufgaben.js';

/* Werte für die Platzhalter – kommen aus den Regeln in 14-aufgaben */
export function guideVars() {
  const p = x => '+' + Math.round((x - 1) * 100) + ' %';
  return {
    wahl: QC.wahl,
    f1: p(QC.F[0]),
    f2: p(QC.F[1]),
    f3: p(QC.F[2]),
    gar: QC.gar,
    rr: QC.rr,
    capb: JCAP.b,
    caps: JCAP.s,
    capg: JCAP.g,
    leicht: `3–${QC.mid - 1}`,
    mittel: `${QC.mid}–${QC.hard - 1}`,
    schwer: `${QC.hard}–9`,
    odds: guideOdds()
  };
}
export function guideOdds() {
  const pc = x => Math.round(x * 100) + ' %',
    t = v => {
      const o = JODDS[v];
      return `<tr><td>${v}</td><td>${pc(o.b)}</td><td>${pc(o.s)}</td><td>${pc(o.g)}</td><td>${pc(1 - Math.pow(1 - o.g, QC.rr + 1))}</td></tr>`;
    };
  return `<table class="qtab"><tr><th></th><th>Bronze</th><th>Silber</th><th>Gold</th><th>Gold mit ${QC.rr}× neu</th></tr>${['leicht', 'mittel', 'schwer'].map(t).join('')}</table>`;
}
export function gfill(s, V) {
  return String(s).replace(/\{(\w+)\}/g, (m, k) => (k in V ? V[k] : m));
}

/* ---------- Spielregeln ---------- */
export const RULES = [
  {
    t: 'Monats-Aufgaben',
    p: [
      'Drei Aufgaben pro Monat: zwei legt die App fest, die dritte wählst du aus drei Karten (normal, schwer, extrem). Du hast {wahl} Tage Zeit, sonst nimmt die App „normal“. Erledigte Aufgaben bleiben erledigt. Zum Monatsende wird das Ergebnis eingefroren: Spätere Änderungen an Büchern wirken sich nicht mehr auf Aufgaben, Ziehung und Joker aus. Bücher auf der Merkliste zählen nicht – auch nicht, wenn du eins mitten im Monat einplanst: Die Aufgabe „Monatsplan schaffen“ bleibt bei den Büchern, die zu Monatsbeginn geplant waren.'
    ]
  },
  {
    t: 'Stufen und Monatswert',
    p: [
      'Ziele richten sich nach deinem Schnitt der letzten 90 Tage: normal {f1}, schwer {f2}, extrem {f3}. Punkte: normal 1, schwer 2, extrem 3. Die Summe der drei Aufgaben ergibt den Monatswert: {leicht} leicht, {mittel} mittel, {schwer} schwer.'
    ]
  },
  {
    t: 'Joker-Ziehung',
    p: [
      'Jeder Monat, den du ohne Joker meisterst, bringt eine Ziehung. Die Chancen hängen vom Monatswert ab:',
      '{odds}',
      'Jede Ziehung steht für den Monat fest – Neuladen ändert nichts.'
    ]
  },
  {
    t: 'Lager und Aufwertung',
    p: [
      'Du kannst höchstens {capb} Bronze, {caps} Silber und {capg} Gold besitzen. Ist die gezogene Art voll, wird sie zur nächsthöheren. Ist auch Gold voll, verfällt die Ziehung.',
      '<span class="meta">Beispiel: {capb} Bronze im Lager, du ziehst Bronze → du bekommst Silber.</span>'
    ]
  },
  {
    t: 'Neu ziehen',
    p: [
      'Solange das Ziehungsfenster offen ist, kannst du mit einem Bronze-Joker neu ziehen, bis zu {rr}-mal. Das letzte Ergebnis gilt, auch wenn es schlechter ist. Schließt du das Fenster, steht das Ergebnis fest.'
    ]
  },
  {
    t: 'Gold-Garantie',
    p: [
      'Zählt schwere Monate, die du ohne Joker geschafft hast und deren erste Ziehung kein Gold war. Nach {gar} solchen Monaten ist im nächsten schweren Monat Gold garantiert. Sobald du Gold ziehst – auch per Neu-Ziehen –, beginnt der Zähler von vorn.'
    ]
  },
  {
    t: 'Joker einsetzen',
    p: [
      '<b>Bronze</b> tauscht eine offene Aufgabe (nicht den Monatsplan) gegen eine gleich schwere oder schwerere – oder wiederholt eine Ziehung. <b>Silber</b> rettet einen Monat, in dem genau eine Aufgabe fehlt. <b>Gold</b> rettet einen ganzen Monat. Über Rettungen entscheidest du bis Ende des Folgemonats. Ein geretteter Monat hält die Serie, bringt aber keine Ziehung.'
    ]
  },
  {
    t: 'Pause',
    p: [
      'In ⚙ → Erfolge kannst du die Erfolge pausieren. Pausierte Monate zählen nicht: keine Aufgaben, keine Ziehung, die Serie wächst nicht und reißt nicht, Joker und Gold-Garantie bleiben erhalten. Pause und Fortsetzen gelten ab dem nächsten Monat, in den ersten {wahl} Tagen eines Monats auch für den laufenden.'
    ]
  }
];
export function rulesBody() {
  const V = guideVars();
  return RULES.map(
    r =>
      `<details><summary>${r.t}</summary>${r.p
        .map(x => {
          const h = gfill(x, V);
          return h.startsWith('<table') ? h : `<p>${h}</p>`;
        })
        .join('')}</details>`
  ).join('');
}

/* ---------- Anleitung ---------- */
export const GUIDE = [
  {
    t: 'Erste Schritte',
    k: 'Einrichten oder erst mit Beispieldaten umsehen.',
    go: {tab: 'set', open: 'Ausprobieren'},
    s: [
      'Auf der leeren Startseite „Jetzt einrichten“ tippen. Die Einrichtung fragt Schritt für Schritt: wo du hörst (bei Audible auch das Guthaben, bei Spotify die Stunden), wie viel pro Tag, deine ersten Bücher und ob du mit Google Drive sichern willst.',
      'Bücher per Screenshot holen oder direkt in der Einrichtung eintippen. Eine Vorschau zeigt, wie „Umplanen“ sie auf die Monate verteilt.',
      'Jeder Schritt lässt sich überspringen, die Sicherung auch auf „Später“ legen. Oben auf der Startseite zeigt „Erste Schritte“, was noch fehlt.'
    ],
    tip: [
      'Schon auf einem anderen Gerät? In der Einrichtung „Mit Google Drive verbinden“ tippen – dein Plan kommt dann von dort.',
      'Zum Umsehen ohne eigene Daten: ⚙ → Ausprobieren. Dein Plan bleibt dabei unberührt.',
      'Nach jedem Update zeigt die App, was neu ist. Nachlesen: ⚙ → Anleitung → „Was ist neu?“.',
      'Als App auf dem Startbildschirm startet der Hörplan schneller und läuft auch offline: ⚙ → Als App auf den Startbildschirm.'
    ]
  },
  {
    t: 'Einfach oder alle Funktionen',
    k: 'Mit dem Wichtigsten starten, mehr jederzeit zuschalten.',
    go: {tab: 'set', el: '#uibox'},
    s: [
      'Neu eingerichtet startet der Hörplan „Einfach“: Plan, Merkliste 🔖 und Statistik. Wer schon Bücher hatte, sieht weiter alle Funktionen.',
      'Umschalten: ⚙ → Ansicht → „Einfach“ oder „Alle Funktionen“.',
      'Einfach heißt: Im Buch stehen Titel, Autor, Länge, Monat, Status und Bewertung; der Rest liegt unter „Mehr“. Die Statistik zeigt Überblick und Highlights, „Mehr Auswertungen“ den Rest. Seltene Einstellungen liegen unter „Weitere Einstellungen“.'
    ],
    tip: [
      'Der Reiter „Reihen“ erscheint von selbst, sobald zwei Bücher einer Reihe im Plan stehen. Erfolge und Feiern gibt es nur bei „Alle Funktionen“.',
      'Nach 10 Büchern oder einem Monat fragt die App einmal, ob du mehr sehen möchtest.',
      'Ausprobieren mit Beispieldaten zeigt immer alle Funktionen. Danach ist deine Ansicht wieder wie vorher.'
    ]
  },
  {
    t: 'Bücher erfassen',
    k: 'Per Screenshot, als eingefügter Text, getippt oder aus Excel.',
    go: {tab: 'plan', el: '#impb'},
    s: [
      'In Audible oder Spotify Screenshots der Bibliothek, des Merkzettels oder einer Detailseite machen.',
      '„Screenshot importieren“ tippen und die Bilder wählen – die Texterkennung läuft auf deinem Gerät.',
      'In der Vorschau prüfen, was übernommen wird, und bestätigen.',
      'Mit ＋ unten rechts geht alles an einer Stelle: Bücher per Screenshot, Hörstand per Screenshot oder ein Buch eintippen.'
    ],
    tip: [
      'Mehrere Screenshots auf einmal sind kein Problem: Jeder wird einzeln ausgewertet, auch wenn Listen und Detailseiten gemischt sind.',
      'Klappt die Erkennung nicht: in ⚙ → Import per Screenshot „Text einfügen“ nutzen, etwa mit Text aus Google Lens.',
      'Cover: Beim Screenshot einer Detailseite schneidet die App das Cover aus (in der Vorschau „Ausschnitt anpassen“). Im Buch geht es auch nachträglich mit „Cover aus Screenshot“. Cover werden über Google Drive abgeglichen; in die Sicherung nur mit „Mit Covern“. Eine reine Cover-Datei lädst du über „Sicherung laden“ – sie ergänzt nur fehlende Cover.',
      'Bücher bearbeiten: auf ein Buch tippen. Dort gibt es auch Reihe, Genre, Sprecher, Bewertung, Gedanken, Notiz und „Englische Ausgabe“.',
      'Spotify-Bücher: im Buch „Hörbuch+“, „Album“ oder „Gekauft“ wählen. Nur Hörbuch+ zählt ins monatliche Kontingent. Steht auf dem Screenshot „Album“, wählt der Import das schon vor.',
      'Viele Bücher auf einmal ändern: ⚙ → Ausgeben → als Tabelle, in Excel bearbeiten und mit „Tabelle laden“ zurückholen.'
    ]
  },
  {
    t: 'Hörstand aktualisieren',
    k: 'Wie weit du bist – per Screenshot vom Player oder von Hand.',
    go: {tab: 'plan', el: '#standb'},
    s: [
      'Oben „Hörstand“ tippen.',
      'Einen Screenshot vom Player oder der Detailseite wählen: Die App liest die Restzeit und ordnet das Buch zu.',
      'Oder den Fortschritt im Buch selbst eintragen.'
    ],
    tip: [
      'Aus dem Hörstand entsteht dein Hörkalender. Einen Tag vergessen? Im Hörstand-Fenster bei „Gehört am“ den Tag wählen, bis zu 60 Tage zurück.',
      'Auf einer Detailseite gehört die Restzeit in der Player-Leiste unten nur zu dem Buch, das in der Leiste steht. Ist der Titel dort nicht lesbar, fragt die Vorschau, zu welchem laufenden Buch sie gehört – oder zu keinem.',
      'Ein fertiges Buch wird automatisch abgehakt. Steht auf einem Screenshot nur „Fertig“, ändert das den Hörkalender nicht. Über „Nochmal hören“ im Buch hörst du es ein zweites Mal.'
    ]
  },
  {
    t: 'Planen und Umplanen',
    k: 'Monate, Tempo, Pensum pro Tag und Vorsprung oder Rückstand.',
    go: {tab: 'plan', el: '#replanb'},
    s: [
      'Oben siehst du, wie viel in diesem Monat noch zu hören ist und wie viel das pro Tag bedeutet.',
      '„Umplanen“ verteilt offene Bücher ab heute neu – nach gemessenem Tempo, einem eigenen Wert pro Tag oder einem Zieldatum.',
      'Erst die Vorschau ansehen, dann übernehmen.'
    ],
    tip: [
      'Bücher mit „Fest in diesem Monat“ bleiben beim Umplanen, wo sie sind.',
      'In der Vorschau kannst du einen Abstand zwischen Bänden einer Reihe verlangen (1 oder 2 andere Bücher dazwischen) und Lücken aus der Merkliste füllen lassen.',
      'Mit ⋮⋮ ziehst du ein Buch an eine andere Stelle; mit ‹ › blätterst du durch die Monate.',
      '„AUD ✓“ bzw. „SPO ✓“ heißt: Das Buch ist schon vorhanden. Links steht das Cover (ausschaltbar unter ⚙ → Darstellung).',
      'Ein Sammelband mit mehreren Büchern? Beim Import „Sammelband – aufteilen“ anhaken oder im Buch „Aufteilen“ tippen. Die Liste der Bücher mit Längen kannst du per Screenshot oder als Text übernehmen (z. B. von einer Webseite). Jedes Buch wird einzeln geplant, die Restzeit aus Audible verteilt die App automatisch.',
      'Hörgeschwindigkeit, Audible-Guthaben (auch eine Abo-Pause), Spotify-Stunden und den Tag, an dem sie sich erneuern, stellst du in ⚙ ein.',
      '↶ oben macht die letzte Änderung rückgängig.'
    ]
  },
  {
    t: 'Merkliste',
    k: 'Bücher für irgendwann – ohne festen Monat.',
    go: {tab: 'wish'},
    s: [
      'Im Reiter 🔖 sammelst du Bücher, die du irgendwann hören möchtest.',
      'Die Reihenfolge änderst du mit ⋮⋮: Oben steht, was du am liebsten als Nächstes hörst.',
      '„Einplanen …“ holt ein Buch in einen Monat; im Buch selbst gibt es „Auf die Merkliste“.'
    ],
    tip: [
      'Suchen: Das Feld über der Liste findet Titel, Autor, Sprecher, Reihe und Genre – unter 🔖 in Merkliste, Wünschen und Bekommen (dort auch, von wem). Der Suchbegriff bleibt beim Wechseln stehen.',
      'Filter der Merkliste: Alle, 🎁 Wunsch, Gekauft, Noch nicht gekauft. Beim Suchen oder Filtern zeigt die Nummer weiter den echten Platz; Verschieben geht dann nicht.',
      'Findet die Suche im Plan nur etwas auf der Merkliste, steht oben „… Treffer auf der Merkliste ›“ – antippen springt dorthin.',
      'Merkliste-Bücher zählen nicht im Plan, in der Statistik, bei Guthaben und Kontingent und nicht bei den Erfolgen. In den Reihen zählen sie mit.',
      'Beim Import: unter „Neue Bücher einplanen“ „🔖 auf die Merkliste“ wählen.',
      'Viele Bücher auf einmal: unten in der Merkliste „Bücher aus dem Plan hierher verschieben“ – etwa alles ab einem bestimmten Monat.',
      'Beim Umplanen füllt „Lücken aus der Merkliste füllen“ freie Zeit ab 3 Stunden mit dem obersten passenden Buch.',
      'Zum Ausdrucken oder für Excel: ⚙ → Ausgeben → „Merkliste“. Die Liste ist nach Reihen geordnet.'
    ]
  },
  {
    t: 'Wunschliste und Geschenke',
    k: 'Hörbuch-Wünsche sammeln, an die Familie schicken und sehen, wer dir was geschenkt hat.',
    go: {tab: 'wish', wm: 'gift'},
    s: [
      'Im Buch „🎁 Auf meiner Wunschliste“ anhaken – das geht bei jedem Buch, das du noch nicht hast, im Plan oder auf der Merkliste.',
      'Unter 🔖 → „🎁 Wünsche“ siehst du alle Wünsche.',
      '„Wunschliste teilen“: Beim ersten Mal fragt die App „Für wen ist die Liste?“. Jede Liste ist für eine Person oder Runde – auf ihr steht nur, was du einhakst. Die Reihenfolge änderst du mit ↑ ↓, „Teilen“ öffnet z. B. WhatsApp.',
      'Nach dem Teilen fragt die App „Liste verschickt?“. Mit „Ja“ merkt sie sich das Datum. Steht ein Buch schon auf einer verschickten Liste, zeigt sie ⚠ und fragt vor dem Teilen „Herausnehmen“ oder „Trotzdem teilen“ – so wird nichts doppelt geschenkt.',
      'Bekommen? Im Buch „🎁 Geschenkt bekommen“ tippen und auf Wunsch eintragen, von wem und wann. Das Buch gilt dann als vorhanden.',
      'Unter 🔖 → „💝 Bekommen“ siehst du alle Geschenke nach Personen – auf Wunsch nur ein Jahr – und mit „💝 Danke“ ein Dankeschön als Bild und Text zum Teilen.'
    ],
    tip: [
      'Im Danke-Fenster wählst du, wofür du dich bedankst: „Noch ohne Danke“, ein bestimmter Geschenktag oder einzelne Bücher per Häkchen. Die Anrede merkt sich die App je Person.',
      'Nach dem Teilen fragt die App „Danke gesagt?“ – mit „Ja“ merkt sie sich die Bücher, und beim nächsten Danke sind sie nicht mehr vorgewählt. Im Buch lässt sich „bedankt“ auch von Hand setzen oder zurücknehmen.',
      'Beim Eintragen schlägt die App schon verwendete Namen vor; „christina“ wird so automatisch zu „Christina“. Name oder Datum später ändern: im Buch auf „ändern“ neben dem Geschenk tippen.',
      'Im Plan findet die Suche auch, wer dir ein Buch geschenkt hat. In der Tabelle (⚙ → Ausgeben) stehen die Spalten „Geschenk von“ und „Geschenkt am“.',
      '„Deine Listen“ zeigt alle Wunschlisten mit der Zahl der Wünsche, wann sie verschickt wurden und ob Bücher doppelt sind – antippen öffnet die Liste zum Ansehen und Teilen.',
      'Fehlen bei einem Wunsch Sprecher·in oder Länge, zeigt die App das beim Teilen an; antippen öffnet das Buch zum Ergänzen.',
      'Im Text stehen Sprecher·in, Länge und ein Suchlink zu Audible bzw. Spotify – so findet man genau deine Ausgabe. Der Hinweis „Bitte genau diese Ausgabe“ lässt sich abschalten.',
      'Die Reihenfolge fürs Teilen merkt sich die App; „Automatisch ordnen“ stellt die Grundordnung wieder her (erst Merkliste, dann nach Monat).',
      'Weitere Listen: beim Teilen oben „＋ Neue Liste …“ wählen. Neue Wünsche kommen auf keine Liste – im Teilen-Fenster stehen sie unter „Neu – noch auf keiner Liste“, „alle einhaken“ übernimmt sie auf einen Schlag.',
      'Zum Ausdrucken oder als Tabelle: ⚙ → Ausgeben → „🎁 Wünsche“ und „Alle Wünsche“ oder eine Liste wählen – in ihrer Reihenfolge, auf Wunsch mit Covern.'
    ]
  },
  {
    t: 'Statistik und Hörkalender',
    k: 'Überblick, Verlauf, Verteilung und deine Hörtage.',
    go: {tab: 'stats'},
    s: [
      'Im Tab Statistik zwischen Überblick, Verlauf und Verteilung wechseln.',
      'Den Zeitraum wählen: Monat, Quartal, Jahr, Gesamt oder eigener Zeitraum.',
      'Im Hörkalender auf einen Tag tippen, um zu sehen, wie viel du gehört hast. Stimmt der Wert nicht, tippe auf „Korrigieren“ (letzte 60 Tage).',
      'Unter Verlauf auf eine Säule tippen: Dann stehen geplante und gehörte Stunden darunter, mit „Im Plan zeigen“ springst du zum Monat.',
      'Unter Verlauf zeigt „Hörtempo“ deine Buchstunden pro Tag über die letzten 12 Monate; unter Verteilung siehst du, an welchen Wochentagen du am meisten hörst.',
      'Unter Highlights stehen deine Bücher mit 4 und 5 Sternen samt deinen Gedanken – für ein Jahr auch als Bestenliste zum Teilen.'
    ],
    tip: [
      'Zum Monatsanfang gibt es einen Rückblick auf den Vormonat – auch als Bild zum Teilen.',
      '„Mit vorherigem Zeitraum vergleichen“ zeigt, ob du mehr oder weniger gehört hast.'
    ]
  },
  {
    t: 'Reihen',
    k: 'Fortschritt jeder Reihe, gefiltert nach laufend, geplant, pausiert oder abgeschlossen.',
    go: {tab: 'series'},
    s: [
      'Beim Buch die Reihe mit Band eintragen, etwa „Tintenwelt 3“.',
      'Im Tab Reihen siehst du, wie weit du in jeder Reihe bist.',
      'Mit den Filtern Laufend, Geplant, Pausiert und Abgeschlossen behältst du den Überblick.'
    ],
    tip: [
      'Fehlt ein Band in deinem Plan, steht bei der Reihe „fehlt im Plan“. Bände auf der Merkliste gelten nicht als fehlend.',
      'Keine Lust mehr auf eine Reihe? In der Reihe „Pausieren“ oder „Beenden“ tippen – dann gibt es keine Hinweise mehr. Noch eingeplante Bände kannst du dabei auf die Merkliste schieben.'
    ]
  },
  {
    t: 'Erfolge',
    k: 'Monats-Aufgaben, Joker, Abzeichen und Stufen.',
    go: {tab: 'ach'},
    rules: true,
    s: [
      'Zu Monatsbeginn wählst du deine dritte Aufgabe – je schwerer, desto bessere Joker-Chancen.',
      'Schaffst du alle drei Aufgaben, ziehst du einen Joker.',
      'Abzeichen und Stufen kommen mit jedem gehörten Buch von selbst.'
    ],
    tip: [
      'ⓘ an den Monats-Aufgaben zeigt die Spielregeln mit deinem persönlichen Stand.',
      'Keine Lust auf Aufgaben? In ⚙ → Erfolge pausieren oder ganz ausschalten.'
    ]
  },
  {
    t: 'Ausgeben, Drucken und Excel',
    k: 'Plan, Merkliste und Wünsche als Liste oder Tabelle.',
    go: {tab: 'set', open: 'Ausgeben'},
    s: [
      '⚙ → Ausgeben: oben wählen, was ausgegeben wird – Plan, Merkliste, 🎁 Wünsche (bei mehreren Listen darunter die Liste) oder Alles.',
      '„Als Liste (Druck)“ speichert eine Seite zum Ausdrucken: im Browser öffnen, dann drucken oder als PDF speichern. Mit „Mit Covern“ stehen kleine Cover dabei.',
      '„Als Tabelle (Excel)“ speichert eine CSV-Datei. Die Spalte „Bereich“ sagt, ob ein Buch im Plan, auf der Merkliste oder auf einer Wunschliste steht; „Liste“ nennt die Wunschliste.',
      'In Excel bearbeiten, als CSV speichern und mit „Tabelle laden“ zurückholen.'
    ],
    tip: [
      'Beim Laden zählt die Spalte „Bereich“: „Merkliste“ legt ein Buch auf die Merkliste, „Plan“ mit Jahr und Monat plant es ein.',
      'Bei „Wunsch“-Zeilen übernimmt die App Reihenfolge und Auswahl der genannten Wunschliste. Wünsche ohne Zeile sind in dieser Liste danach nicht mehr dabei; ein neuer Listenname legt eine neue Liste an, ein neuer Titel einen neuen Wunsch auf der Merkliste.',
      'Bei „Alles“ steht ein Buch, das auch ein Wunsch ist, zweimal in der Tabelle: einmal bei Plan bzw. Merkliste, einmal bei Wunsch.',
      'Ältere Tabellen ohne Spalte „Bereich“ lassen sich weiter laden.'
    ]
  },
  {
    t: 'Daten und Geräte',
    k: 'Auf dem Gerät, in deinem Google Drive, als Sicherung.',
    go: {tab: 'set', open: 'Speichern'},
    s: [
      'Ohne alles Weitere bleiben deine Daten nur auf diesem Gerät.',
      'Für Handy und Computer: ⚙ → Speichern → „Mit Google Drive verbinden“, auf jedem Gerät einmal.',
      'Ab und zu ⚙ → Sicherung → „Sicherung speichern“.'
    ],
    tip: [
      'Die App sieht in deinem Drive nur ihren eigenen, versteckten Ordner. Ist Drive kurz gestört, versucht sie es später selbst noch einmal.',
      'Cover werden über Google Drive mit abgeglichen. In die Sicherung kommen sie nur mit dem Häkchen „Mit Covern“; eine reine Cover-Datei lädst du über „Sicherung laden“.',
      'Neu anfangen: ⚙ → Sicherung → Zurücksetzen (Erfolge, Plan oder alles).',
      'Plan, Merkliste oder Wünsche zum Ausdrucken oder für Excel: ⚙ → Ausgeben.'
    ]
  }
];
export function guideHTML() {
  const V = guideVars();
  return GUIDE.map(
    (g, i) => `<details class="gd"><summary><b>${g.t}</b><span class="meta">${g.k}</span></summary>
    <span class="lbl">So geht's</span><ol class="howto">${g.s.map(x => `<li>${gfill(x, V)}</li>`).join('')}</ol>
    ${g.tip && g.tip.length ? `<span class="lbl">Tipps</span><ul class="gtip">${g.tip.map(x => `<li>${gfill(x, V)}</li>`).join('')}</ul>` : ''}
    ${g.rules ? `<details class="qrules"><summary>Spielregeln im Detail</summary>${rulesBody()}</details>` : ''}
    <div class="acts"><button class="btn" data-ggo="${i}">Zeigen</button></div></details>`
  ).join('');
}
export function renderGuide() {
  const b = $('#guide');
  if (b && !b.dataset.ok) {
    b.innerHTML = guideHTML();
    b.dataset.ok = '1';
  }
}
/* „Zeigen“: an die passende Stelle springen und sie kurz hervorheben */
export function guideGo(go) {
  V.tab = go.tab;
  if (go.wm) V.wmode = go.wm;
  if (go.ssub) setStatSub(go.ssub);
  setTab();
  render();
  setTimeout(() => {
    let el = null;
    if (go.open) {
      el = [...document.querySelectorAll('#vset details.setd')].find(
        d => d.querySelector('.st') && d.querySelector('.st').textContent.trim() === go.open
      );
      if (el) el.open = true;
    } else if (go.el) el = $(go.el);
    if (!el || el.classList.contains('hide')) {
      window.scrollTo({
        top: go.el && /standb|replanb/.test(go.el) ? 0 : document.querySelector('nav.tabs').offsetTop,
        behavior: 'smooth'
      });
      if (!el) return;
    }
    el.scrollIntoView({block: 'center', behavior: 'smooth'});
    el.classList.remove('gflash');
    void el.offsetWidth;
    el.classList.add('gflash');
    setTimeout(() => el.classList.remove('gflash'), 2200);
  }, 60);
}

export function init() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-ggo]');
    if (t) {
      const g = GUIDE[+t.dataset.ggo];
      if (g) {
        closeSheet2();
        guideGo(g.go);
      }
      return;
    }
    if (e.target.closest('[data-guide]')) {
      e.preventDefault();
      closeSheet2();
      guideGo({tab: 'set', open: 'Anleitung'});
    }
  });
  document.addEventListener(
    'toggle',
    e => {
      if (e.target.id === 'setguide' && e.target.open) renderGuide();
    },
    true
  );
}

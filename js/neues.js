/* Hörplan – neues: „Neu in dieser Version“ nach einem Update und „Was ist neu“ zum Nachlesen.
   Bei jedem Update oben einen Eintrag ergänzen (v = HP_VERSION). Ohne Punkte (p: []) erscheint kein Fenster. */
import {$, DEMO, S, esc} from './grundlagen.js';
import {closeSheet2, openSheet2} from './fenster.js';
import {guideGo} from './anleitung.js';

export const NEWS = [
  {
    v: '2026-12-26-34',
    d: '2026-12-26',
    p: [
      {
        t: 'Hörstand per Screenshot klappt wieder mit dem neuen Audible-Player: Er zeigt nur das Kapitel, nicht den Buchtitel. Die App erkennt das Buch jetzt am Autor bzw. Sprecher oder nimmt das oben gewählte Buch.'
      }
    ]
  },
  {
    v: '2026-12-23-33',
    d: '2026-12-23',
    p: [
      {
        t: 'Suche unter 🔖: ein Feld für Merkliste, Wünsche und Bekommen. Dazu Filter für die Merkliste: 🎁 Wunsch, Gekauft, Noch nicht gekauft.',
        go: {tab: 'wish', wm: 'list'}
      },
      {t: 'Findet die Suche im Plan etwas auf der Merkliste, zeigt sie „Treffer auf der Merkliste ›“.'}
    ]
  },
  {
    v: '2026-12-23-32',
    d: '2026-12-23',
    p: [
      {
        t: 'Wunschlisten ohne „Standard“: Jede Liste ist für eine Person, auf ihr steht nur, was du einhakst. Neue Wünsche kommen auf keine Liste.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Nichts doppelt schenken: Nach dem Teilen fragt die App „Liste verschickt?“. Steht ein Buch schon auf einer verschickten Liste, zeigt sie ⚠ und fragt vor dem Teilen nach.'
      }
    ]
  },
  {
    v: '2026-12-23-31',
    d: '2026-12-23',
    p: [
      {
        t: 'Neu: „Einfach“ oder „Alle Funktionen“ (⚙ → Ansicht). Neue Nutzer·innen starten mit dem Wichtigsten, Reihen erscheinen von selbst. Bei dir bleibt alles, wie es ist.',
        go: {tab: 'set', el: '#uibox'}
      },
      {
        t: 'Die Einrichtung führt jetzt Schritt für Schritt: Quelle samt Guthaben bzw. Spotify-Stunden, Hörzeit, erste Bücher mit Vorschau und Sicherung mit Google Drive.'
      },
      {t: 'Neues Video (1:45) mit Einrichtung, Geschenken und Danke.', go: {tab: 'set', open: 'Was kann der Hörplan?'}}
    ]
  },
  {
    v: '2026-12-23-30',
    d: '2026-12-23',
    p: [
      {
        t: '💝 Danke wie bei der Wunschliste: Bücher abwählen, nur einen Geschenktag nehmen oder „Noch ohne Danke“ – mit Bild und Text samt eigener Anrede.',
        go: {tab: 'wish', wm: 'got'}
      },
      {
        t: 'Die App merkt sich, wofür du dich schon bedankt hast („Danke gesagt?“ nach dem Teilen). Diese Bücher sind beim nächsten Danke nicht mehr vorgewählt; unter „Bekommen“ steht „💝 bedankt“ und in der Tabelle „Bedankt am“.'
      }
    ]
  },
  {
    v: '2026-12-23-29',
    d: '2026-12-23',
    p: [
      {
        t: '💝 Bekommen: Unter 🔖 siehst du jetzt, wer dir welche Hörbücher geschenkt hat – nach Personen, auf Wunsch nur ein Jahr, mit Stand „gehört“ oder „läuft“.',
        go: {tab: 'wish', wm: 'got'}
      },
      {
        t: '„💝 Danke-Bild“ schickt ein Dankeschön mit allen Geschenken einer Person, z. B. per WhatsApp.'
      },
      {
        t: 'Beim „Geschenkt bekommen“ schlägt die App bekannte Namen vor und fragt nach dem Datum; im Buch lässt sich beides mit „ändern“ korrigieren. Die Suche im Plan findet auch den Namen, die Tabelle hat die Spalten „Geschenk von“ und „Geschenkt am“.'
      }
    ]
  },
  {
    v: '2026-12-23-28',
    d: '2026-12-23',
    p: [
      {
        t: 'Behoben: Eine beim Teilen neu angelegte, umbenannte oder gelöschte Wunschliste erschien unter „Deine Listen“ erst später. Jetzt stimmen die Listen und ihre Zahlen sofort.'
      }
    ]
  },
  {
    v: '2026-12-23-27',
    d: '2026-12-23',
    p: [
      {
        t: 'Ausprobieren zeigt jetzt alles: Die Beispieldaten haben Cover, eine Merkliste, Wünsche mit eigener Liste „Für Oma“, Gedanken bei den Highlights, Sprecher·innen und eine pausierte Reihe.',
        go: {tab: 'set', open: 'Ausprobieren'}
      },
      {
        t: 'Die Beispiel-Cover liegen in einem eigenen Speicher und kommen nie zu deinen echten Covern.'
      }
    ]
  },
  {
    v: '2026-12-23-26',
    d: '2026-12-23',
    p: [
      {
        t: 'Behoben: Nach „Aktualisieren“ erschien manchmal gleich noch einmal „Neue Version verfügbar“. Ist die wartende Version dieselbe, übernimmt die App sie jetzt still – es gibt nur noch einen Knopf.'
      }
    ]
  },
  {
    v: '2026-12-23-25',
    d: '2026-12-23',
    p: [
      {
        t: 'Neues Video „Was kann der Hörplan?“ (1:45): jetzt mit Covern, Merkliste, Wunschliste, Highlights und Ausgeben.',
        go: {tab: 'set', open: 'Was kann der Hörplan?'}
      },
      {
        t: 'Anleitung ergänzt: mehrere Screenshots, Player-Leiste, „Deine Listen“, fehlende Angaben beim Teilen und Cover über Google Drive.'
      },
      {
        t: 'Behoben: Bei „Meine Highlights“ wurde die Jahreszahl im Bild abgeschnitten.'
      }
    ]
  },
  {
    v: '2026-12-23-24',
    d: '2026-12-23',
    p: [
      {
        t: 'Ausgeben: Unter ⚙ → Ausgeben wählst du jetzt Plan, Merkliste, 🎁 Wünsche oder Alles – als Liste zum Drucken (auf Wunsch mit Covern) oder als Tabelle für Excel.',
        go: {tab: 'set', open: 'Ausgeben'}
      },
      {
        t: '„Tabelle laden“ versteht die neue Spalte „Bereich“: Bücher können so auf die Merkliste wandern, und Wunschlisten übernehmen Reihenfolge und Auswahl aus der Tabelle.'
      }
    ]
  },
  {
    v: '2026-12-23-23',
    d: '2026-12-23',
    p: [
      {
        t: 'Cover-Dateien: Unter ⚙ → Sicherung → „Sicherung laden“ kannst du jetzt auch eine Datei laden, die nur Cover enthält. Sie ergänzt fehlende Cover und ändert sonst nichts an deinem Plan.'
      }
    ]
  },
  {
    v: '2026-12-23-22',
    d: '2026-12-23',
    p: [
      {
        t: 'Hörkalender: Einen Tag antippen und „Korrigieren“ – dort trägst du ein, wie viel du wirklich gehört hast (letzte 60 Tage). Die Korrektur gilt auch auf deinen anderen Geräten.',
        go: {tab: 'stats', ssub: 'ov'}
      },
      {
        t: 'Behoben: Steht in einem Screenshot „Fertig“, zählte die App das ganze Buch als heute gehört. Jetzt wird es nur abgehakt, ohne den Hörkalender zu verändern.'
      }
    ]
  },
  {
    v: '2026-12-23-21',
    d: '2026-12-23',
    p: [
      {
        t: 'Cover jetzt auch im Plan – bei Büchern ohne Cover steht ein Platzhalter. Antippen öffnet das Buch. Ausschalten: ⚙ → Darstellung.',
        go: {tab: 'set', open: 'Darstellung'}
      },
      {t: 'Platz gespart: Statt „vorhanden“ steht jetzt ein Häkchen an der Quelle, z. B. „AUD ✓“.'}
    ]
  },
  {
    v: '2026-12-23-20',
    d: '2026-12-23',
    p: [
      {
        t: 'Ist der Titel in der Player-Leiste nicht lesbar, fragt die Vorschau, zu welchem laufenden Buch die Restzeit gehört – oder zu keinem.',
        go: {tab: 'plan', el: '#impb'}
      }
    ]
  },
  {
    v: '2026-12-23-19',
    d: '2026-12-23',
    p: [
      {
        t: 'Behoben: Auf dem Screenshot einer Detailseite wurde die Restzeit aus der Player-Leiste unten manchmal dem Buch der Detailseite zugeordnet. Jetzt bekommt sie nur das Buch, das in der Leiste steht.'
      }
    ]
  },
  {
    v: '2026-12-23-18',
    d: '2026-12-23',
    p: [
      {
        t: 'Unter 🔖 → „🎁 Wünsche“ zeigt „Deine Listen“, welche Wunschlisten es gibt und wie viele Wünsche jeweils dabei sind – antippen öffnet die Liste zum Ansehen und Teilen.',
        go: {tab: 'wish', wm: 'gift'}
      }
    ]
  },
  {
    v: '2026-12-23-17',
    d: '2026-12-23',
    p: [
      {
        t: 'Import: Neue Bücher lassen sich jetzt direkt „auf die Merkliste“ legen (Auswahl unter „Neue Bücher einplanen“). Begonnene oder gehörte Bücher kommen trotzdem in den Plan.',
        go: {tab: 'plan', el: '#impb'}
      }
    ]
  },
  {
    v: '2026-12-23-16',
    d: '2026-12-23',
    p: [
      {
        t: 'Mehrere Screenshots auf einmal: Jetzt wird jeder einzeln ausgewertet. Eine Detailseite darunter verdrängt die Bücher der anderen nicht mehr.',
        go: {tab: 'plan', el: '#impb'}
      },
      {
        t: 'Eigene Wunschlisten, z. B. „Für Christina“: Beim Teilen eine Liste wählen oder anlegen, Bücher abwählen und die Reihenfolge ändern – jede Liste merkt sich das. Neue Wünsche sind in allen Listen dabei.',
        go: {tab: 'wish', wm: 'gift'}
      }
    ]
  },
  {
    v: '2026-12-23-15',
    d: '2026-12-23',
    p: [
      {
        t: 'Cover: Beim Import einer Detailseite schneidet die App das Cover aus – du siehst es in der Vorschau und kannst den Ausschnitt anpassen.',
        go: {tab: 'plan', el: '#impb'}
      },
      {
        t: 'Cover erscheinen in Merkliste, Wunschliste (auch im Bild für WhatsApp) und bei den Highlights. Im Buch: „Cover aus Screenshot“ zum Nachholen.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Cover werden über Google Drive auf allen Geräten abgeglichen. In die Sicherung kommen sie nur mit dem Häkchen „Mit Covern“.',
        go: {tab: 'set', open: 'Sicherung'}
      }
    ]
  },
  {
    v: '2026-12-23-14',
    d: '2026-12-23',
    p: [
      {
        t: 'Wunschliste: Lange Titel werden im Bild umbrochen statt abgeschnitten, Autor·in, Sprecher·in und Länge stehen immer vollständig da. Bis zu etwa 8 Bücher passen auf ein Bild.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Beim Teilen zeigt die App, welchen Wünschen Sprecher·in oder Länge fehlt – antippen öffnet das Buch zum Ergänzen.'
      }
    ]
  },
  {
    v: '2026-12-23-13',
    d: '2026-12-23',
    p: [
      {
        t: '🎁 Wunschliste: Im Buch „Auf meiner Wunschliste“ anhaken – bei jedem Buch, das du noch nicht hast. Unter 🔖 → „🎁 Wünsche“ siehst du alle.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: '„Wunschliste teilen“ schickt Bild und Text z. B. per WhatsApp – mit Sprecher, Länge, Links und dem Hinweis „bitte genau diese Ausgabe“. Die Reihenfolge kannst du vorher ändern.',
        go: {tab: 'wish', wm: 'gift'}
      },
      {
        t: 'Geschenk bekommen? Im Buch „🎁 Geschenkt bekommen“ tippen – das Buch gilt dann als vorhanden, auf Wunsch mit „von wem“.'
      }
    ]
  },
  {
    v: '2026-12-23-12',
    d: '2026-12-23',
    p: [
      {
        t: 'Nach jedem Update zeigt dieses Fenster, was neu ist. Nachlesen: ⚙ → Anleitung → „Was ist neu“.',
        go: {tab: 'set', open: 'Anleitung'}
      }
    ]
  },
  {
    v: '2026-12-23-11',
    d: '2026-12-23',
    p: [
      {
        t: '🔖 Merkliste: Bücher für irgendwann, ohne festen Monat. Sie zählen nicht im Plan, in der Statistik und bei den Erfolgen.',
        go: {tab: 'wish'}
      },
      {
        t: 'Umplanen kann Lücken aus der Merkliste füllen und einen Abstand zwischen Bänden einer Reihe einhalten.',
        go: {tab: 'plan', el: '#replanb'}
      },
      {t: 'Reihen lassen sich pausieren oder beenden – dann gibt es keine Hinweise mehr.', go: {tab: 'series'}},
      {
        t: 'Spotify: im Buch Hörbuch+, Album oder Gekauft wählen; nur Hörbuch+ zählt ins Kontingent. Dazu der Tag, an dem es sich erneuert, und eine Audible-Abo-Pause.',
        go: {tab: 'set', open: 'Audible und Spotify'}
      },
      {
        t: 'Statistik: Hörtempo über 12 Monate, Wochentage und Highlights mit Bestenliste als Bild. Im Buch gibt es dafür das Feld „Gedanken / Lieblingsstelle“.',
        go: {tab: 'stats', ssub: 'hl'}
      }
    ]
  },
  {
    v: '2026-12-23-10',
    d: '2026-12-23',
    p: [
      {
        t: 'Säulen im Verlauf antippen zeigt geplante und gehörte Stunden; „Im Plan zeigen“ springt zum Monat.',
        go: {tab: 'stats', ssub: 'ver'}
      },
      {
        t: 'Google Drive: Bei Störungen versucht die App es später selbst noch einmal; eine beschädigte Drive-Datei wird erkannt und nicht überschrieben.',
        go: {tab: 'set', open: 'Speichern'}
      },
      {
        t: 'Warnung, wenn der Gerätespeicher voll ist; Escape schließt Fenster; beim Verschieben sagt die App an, wo das Buch jetzt steht.'
      }
    ]
  }
];
/* „2026-12-23-11“ → vergleichbar (Datum, dann laufende Nummer) */
export const vKey = v => {
  const m = String(v || '').match(/^(\d{4}-\d\d-\d\d)-(\d+)$/);
  return m ? m[1] + '-' + m[2].padStart(4, '0') : '';
};
export const SEEN = 'hoerplan.seen',
  BASE = '2026-12-23-9'; /* wer vor dem Hinweisfenster schon Daten hatte, sieht alles danach */
export const seenGet = () => {
  try {
    return localStorage.getItem(SEEN);
  } catch (e) {
    return null;
  }
};
export const seenSet = v => {
  try {
    localStorage.setItem(SEEN, v);
  } catch (e) {}
};
/* Einträge zum Nachlesen: die letzten 3 Monate, höchstens 10 */
export function newsRecent() {
  const t = new Date();
  t.setMonth(t.getMonth() - 3);
  const lim = t.toISOString().slice(0, 10);
  return NEWS.filter(n => n.p.length && n.d >= lim).slice(0, 10);
}
export function newsHTML(L) {
  let gi = 0;
  return L.map(
    n => `${L.length > 1 ? `<h4 class="nv">Version ${vName(n.v)}</h4>` : `<p class="meta">Version ${vName(n.v)}</p>`}
    <ul class="news">${n.p
      .map(x => {
        const k = gi++;
        NEWS_GO[k] = x.go;
        return `<li><span>${esc(x.t)}</span>${x.go ? ` <button type="button" class="lnk" data-ngo="${k}">Zeigen ›</button>` : ''}</li>`;
      })
      .join('')}</ul>`
  ).join('');
}
export const NEWS_GO = [];
/* wie in den Einstellungen: 23.12.2026-11 */
export const vName = v => {
  const m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)-(\d+)$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}-${m[4]}` : v;
};
export function openNews(L, title) {
  NEWS_GO.length = 0;
  openSheet2(
    `<h3>${title}</h3>${newsHTML(L)}<div class="acts"><button class="btn pri" data-close>Weiter</button></div>`
  );
}
/* Nach einem Update einmal zeigen (nicht beim ersten Start, nicht im Probemodus) */
export function newsCheck() {
  const cur = self.HP_VERSION || '';
  if (DEMO || !cur) return;
  let seen = seenGet();
  if (!seen) {
    if (!S.books.length) {
      seenSet(cur);
      return;
    }
    seen = BASE;
  }
  if (vKey(seen) >= vKey(cur)) return;
  const L = NEWS.filter(n => n.p.length && vKey(n.v) > vKey(seen) && vKey(n.v) <= vKey(cur)).slice(0, 10);
  if (!L.length) {
    seenSet(cur);
    return;
  }
  setTimeout(() => newsTry(L, cur)(0), 1500);
}
/* öffnen, sobald kein anderes Fenster offen ist */
export const newsTry = (L, cur) => {
  const tryOpen = n => {
    if (['#ov', '#ov2', '#cf'].some(x => !$(x).classList.contains('hide'))) {
      if (n < 120) setTimeout(() => tryOpen(n + 1), 1000);
      return;
    }
    seenSet(cur);
    openNews(L, 'Neu in dieser Version');
  };
  return tryOpen;
};

export function init() {
  document.addEventListener('click', e => {
    if (e.target.closest('#newsb')) {
      const L = newsRecent();
      openNews(L, 'Was ist neu');
      return;
    }
    const g = e.target.closest('[data-ngo]');
    if (!g) return;
    const go = NEWS_GO[+g.dataset.ngo];
    if (!go) return;
    closeSheet2();
    guideGo(go);
  });
  /* sofort beim Laden entscheiden (erster Start = noch keine Bücher), geöffnet wird etwas später */
  window.addEventListener('load', newsCheck);
}

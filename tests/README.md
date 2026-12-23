# Tests

`sh tests/run.sh` prüft alles (dauert etwa eine Minute):

- **lint.test.mjs** – prüft, dass jedes Modul nur Namen benutzt, die es deklariert oder importiert (findet z. B. vergessene Variablen, die zufällig wie Browser-Funktionen heißen).
- **parser.test.mjs** – Auswertung echter Screenshots (Texte in `fixtures/ocr`). Ändert sich ein Ergebnis, schlägt der Test fehl. Ist die Änderung gewollt: `node tests/parser.test.mjs --update`.
- **e2e/** – Abläufe im Browser (pytest + Playwright): Rundgang, Probemodus, Zurücksetzen, Google-Drive-Abgleich (mit Attrappe), Sammelband, Monatsaufgabe, Klickrunde.

Im Browser ist für Tests und Fehlersuche alles Nötige unter `hp` erreichbar (js/testzugang.js).
Neue Screenshot-Fehler: Text der Texterkennung als neue Datei in `fixtures/ocr` ablegen und einen Fall in parser.test.mjs ergänzen.

Formatierung: Der Code wird einheitlich mit Prettier formatiert (`.prettierrc.json`). Nach Änderungen: `cd tests && npm run format`.

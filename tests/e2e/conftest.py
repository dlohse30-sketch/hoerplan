"""Gemeinsame Hilfen für die Browser-Tests (pytest + Playwright).
Startet einen lokalen Webserver für das Projekt, ersetzt Google (Anmeldung, Drive) durch eine Attrappe
und stellt `app()` bereit: eine frische App-Seite mit leerem Speicher. Im Browser ist alles Nötige unter `hp` erreichbar."""
import json, os, re, socket, subprocess, sys, time, urllib.parse
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FIX = ROOT / 'tests' / 'fixtures'

GIS = ("window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>setTimeout(()=>"
       "o.callback({access_token:'T',expires_in:3600}),10)}),revoke:()=>{}}}};")


class DriveMock:
    """Dateien im versteckten App-Ordner, wie Google Drive sie liefern würde (Plan und Cover getrennt)."""
    NAMES = {'F1': 'hoerplan.json', 'F2': 'hoerplan-cover.json'}

    def __init__(self):
        self.files = {}     # id → Inhalt
        self.vers = {}      # id → Version
        self.fail = []      # Fehler für die nächsten Drive-Aufrufe, z. B. [500, 429, (403, 'rateLimitExceeded')]
        self.calls = 0

    # Kompatibilität: .file / .ver meinen die Plan-Datei
    @property
    def file(self):
        return self.files.get('F1')

    @file.setter
    def file(self, v):
        self.files['F1'] = v

    @property
    def ver(self):
        return self.vers.get('F1', 0)

    @ver.setter
    def ver(self, v):
        self.vers['F1'] = v

    def data(self, fid='F1'):
        return json.loads(self.files[fid]) if self.files.get(fid) else None

    def _id(self, name):
        return next(k for k, v in self.NAMES.items() if v == name)

    def handle(self, route, req):
        u, m = req.url, req.method
        if 'gsi/client' in u:
            return route.fulfill(status=200, content_type='application/javascript', body=GIS)
        if 'googleapis.com' in u:
            self.calls += 1
            if self.fail:
                f = self.fail.pop(0)
                st, body = f if isinstance(f, tuple) else (f, '{}')
                return route.fulfill(status=st, content_type='application/json', body=body)
        ok = lambda d: route.fulfill(status=200, content_type='application/json', body=json.dumps(d))
        if 'upload/drive/v3/files' in u:
            body = req.post_data or ''
            if m == 'POST':
                meta = json.loads(body.split('\r\n\r\n')[1].split('\r\n--')[0])
                fid = self._id(meta['name'])
                self.files[fid] = body.split('\r\n\r\n')[2].rsplit('\r\n--', 1)[0]
            else:
                fid = re.search(r'/files/(F\d)', u).group(1)
                self.files[fid] = body
            self.vers[fid] = self.vers.get(fid, 0) + 1
            return ok({'id': fid, 'version': str(self.vers[fid])})
        if 'drive/v3/files' in u:
            mm = re.search(r'/files/(F\d)', u)
            if mm:
                fid = mm.group(1)
                if self.files.get(fid) is None:
                    return route.fulfill(status=404, body='{}')
                if 'alt=media' in u:
                    return route.fulfill(status=200, content_type='application/json', body=self.files[fid])
                return ok({'id': fid, 'version': str(self.vers.get(fid, 0))})
            q = urllib.parse.unquote(u)
            name = re.search(r"name='([^']+)'", q).group(1)
            fid = self._id(name)
            if self.files.get(fid) is None:
                return ok({'files': []})
            return ok({'files': [{'id': fid, 'version': str(self.vers.get(fid, 0))}]})
        return route.fulfill(status=200, body='')  # alle anderen fremden Adressen (z. B. Schriften): leer


def _free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


@pytest.fixture(scope='session')
def base_url():
    port = _free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        try:
            socket.create_connection(('127.0.0.1', port), 0.2).close(); break
        except OSError:
            time.sleep(0.1)
    yield f'http://127.0.0.1:{port}/'
    srv.terminate()


@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def drive():
    return DriveMock()


@pytest.fixture
def app(browser, base_url, drive):
    """app() öffnet eine neue App-Seite (eigener Speicher je Aufruf, gemeinsames Drive)."""
    opened = []

    def make(width=390, height=844, time=None):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, timezone_id='Europe/Moscow', locale='de-DE')
        ctx.route(re.compile(r'https://.*'), drive.handle)
        pg = ctx.new_page()
        if time:                       # vorgestellte Uhr: Datum der App steuern (pg.clock.set_system_time …)
            pg.clock.install(time=time)
        pg.errors = []
        pg.on('pageerror', lambda e: pg.errors.append(str(e)))
        pg.goto(base_url)
        pg.wait_for_function('window.hp && window.hp.S')
        pg.wait_for_timeout(300)
        pg.evaluate('hp.closeSheet2()')
        pg.ev = lambda js, *a: pg.evaluate(js, *a)
        opened.append(pg)
        return pg

    yield make
    for pg in opened:
        assert pg.errors == [], pg.errors
        pg.context.close()


def ocr_text(name):
    return (FIX / 'ocr' / name).read_text(encoding='utf8')


def add_books(pg, books):
    """Bücher anlegen: Liste von dicts (Felder wie im Datenmodell)."""
    pg.evaluate("bs=>hp.change(()=>{for(const b of bs)hp.S.books.push(hp.mk(b))},'')", books)
    pg.evaluate('hp.closeSheet2()')

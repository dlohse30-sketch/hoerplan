"""Offline-Start und Update-Hinweis über den Service Worker (eigene Kopie der App, damit die Version geändert werden kann)."""
import re, shutil, socket, subprocess, sys, time
import pytest
from conftest import ROOT, _free_port

SKIP = shutil.ignore_patterns('.git', 'tests', 'node_modules', '*.mp4', 'media')


@pytest.fixture
def copy_url(tmp_path):
    d = tmp_path / 'app'
    shutil.copytree(ROOT, d, ignore=SKIP)
    (d / 'media').mkdir(); shutil.copy(ROOT / 'media' / 'teaser.jpg', d / 'media')
    port = _free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=d,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        try:
            socket.create_connection(('127.0.0.1', port), 0.2).close(); break
        except OSError:
            time.sleep(0.1)
    yield f'http://127.0.0.1:{port}/', d
    srv.terminate()


def test_offline_und_update(browser, copy_url):
    url, d = copy_url
    ctx = browser.new_context(viewport={'width': 390, 'height': 844})
    ctx.add_init_script('window.__hpSW = true')
    ctx.route(re.compile(r'https://.*'), lambda r: r.fulfill(status=200, body=''))
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url)
    pg.wait_for_function('navigator.serviceWorker.controller', timeout=15000)
    files = pg.evaluate('self.HP_FILES')
    cached = pg.evaluate("caches.open('hp-'+self.HP_VERSION).then(c=>c.keys()).then(k=>k.map(r=>new URL(r.url).pathname.slice(1)))")
    files = [f.removeprefix('./') for f in files]
    assert sorted(set(files) - set(cached)) == []                       # alle App-Dateien liegen im Speicher
    pg.evaluate("hp.change(()=>{hp.S.books.push(hp.mk({id:'o1',title:'Offline-Buch',min:300,year:2027,month:1}))},'')")
    # ohne Netz: App startet trotzdem mit Daten
    ctx.set_offline(True)
    pg.reload(); pg.wait_for_function('window.hp && hp.S', timeout=10000)
    assert pg.evaluate("hp.S.books.some(b=>b.id==='o1')")
    assert pg.evaluate("document.querySelector('#vno').textContent")
    ctx.set_offline(False)
    # neue Version veröffentlichen → Hinweis „Neue Version verfügbar“ → Aktualisieren lädt sie
    v = (d / 'version.js').read_text()
    (d / 'version.js').write_text(re.sub(r"HP_VERSION = '[^']+'", "HP_VERSION = '2099-01-01-1'", v))
    pg.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())')
    pg.wait_for_selector('.upd', timeout=15000)
    pg.click('.upd button')
    pg.wait_for_function("document.querySelector('#vno') && document.querySelector('#vno').textContent.includes('2099')", timeout=15000)
    assert pg.evaluate("hp.S.books.some(b=>b.id==='o1')")              # Daten bleiben beim Update erhalten
    # derselbe Stand kommt noch einmal als wartender Service Worker an → kein zweiter „Aktualisieren“-Knopf
    pg.wait_for_timeout(500); pg.evaluate('window.__mark = 1')
    pg.evaluate("navigator.serviceWorker.register('sw.js?v=nochmal',{updateViaCache:'none'})")
    pg.wait_for_timeout(4000)
    assert not pg.evaluate("!!document.querySelector('#swupd')")
    assert pg.evaluate('window.__mark') == 1                            # nicht neu geladen
    assert errs == []
    ctx.close()

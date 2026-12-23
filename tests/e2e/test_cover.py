"""Cover: aus Screenshot der Detailseite erkennen, beim Import übernehmen, im Buch setzen/entfernen,
in Merkliste/Wunschliste zeigen, über Drive abgleichen, in die Sicherung (mit Häkchen)."""
import random
import pytest
from PIL import Image, ImageDraw
from conftest import add_books
from test_merkliste import ym

DETAIL = 'Die Brücke\nHörbuch · 12h 30m\nVON\nAnna Autor\nGESPROCHEN VON\nBen Sprecher\nAbspielen'


@pytest.fixture(scope='module')
def shot(tmp_path_factory):
    """Künstlicher Screenshot einer Detailseite: ruhiger Hintergrund, buntes Cover, Textzeilen darunter."""
    random.seed(3)
    W, H = 1080, 2340
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        d.line([(0, y), (W, y)], fill=(240 - y // 30, 225 - y // 40, 200 - y // 50))
    x0, y0, s = 280, 320, 520
    for _ in range(4000):
        x, y = random.randint(x0, x0 + s - 12), random.randint(y0, y0 + s - 12)
        d.rectangle([x, y, x + 12, y + 12], fill=(random.randint(0, 255), random.randint(0, 255), random.randint(0, 255)))
    for i in range(6):                                            # Textzeilen
        y = 1050 + i * 90
        for k in range(14):
            d.rectangle([150 + k * 55, y, 150 + k * 55 + 35, y + 30], fill=(20, 20, 20))
    p = tmp_path_factory.mktemp('cov') / 'detail.png'
    im.save(p)
    return str(p), (x0, y0, s)


def test_erkennen(app, shot):
    pg = app()
    f, (x0, y0, s) = shot
    r = pg.evaluate("async b=>{const bl=await (await fetch(b)).blob();const o=await hp.covFromFile(bl);return {r:o.r,a:o.auto}}",
                    'data:image/png;base64,' + __import__('base64').b64encode(open(f, 'rb').read()).decode())
    assert r['a']
    assert abs(r['r']['x'] - x0) < 40 and abs(r['r']['y'] - y0) < 40 and abs(r['r']['s'] - s) < 60


def test_import_mit_cover_und_anzeige(app, shot):
    pg = app(); pg.ev('hp.S.gam=false')
    pg.ev(f"window.__ocrStub=[{DETAIL!r}]")
    pg.set_input_files('#impf', shot[0]); pg.wait_for_selector('#sh2 .covp', timeout=10000)
    assert pg.ev("document.querySelector('#sh2 [data-cov]').checked")
    pg.click('#impgo'); pg.wait_for_timeout(400)
    b = pg.ev("hp.S.books.find(x=>x.title==='Die Brücke')")
    assert b and pg.ev(f"hp.covOf('{b['id']}').startsWith('data:image/jpeg')")
    # Merkliste und Wunschliste zeigen das Cover
    pg.ev(f"hp.change(()=>{{const x=hp.find('{b['id']}');hp.toWish(x);x.owned=false;x.gift=true}},'')")
    pg.ev("hp.showTab('wish')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#vwish img.cv')")
    pg.ev(f"hp.S.gl.a={{n:'A',o:[],i:['{b['id']}'],x:[],sh:'',t:1}};hp.giftShare('a')"); pg.wait_for_timeout(1000)
    assert pg.ev("document.querySelectorAll('#gimgs img').length") == 1
    pg.ev('hp.closeSheet2()')
    # bleibt nach Neuladen (eigener Bildspeicher)
    # Service Worker erst fertig werden lassen, sonst bricht sein erstes Neuladen das Neuladen hier ab
    pg.ev("Promise.race([navigator.serviceWorker ? navigator.serviceWorker.ready.then(()=>1) : 1, new Promise(r=>setTimeout(r,1500))])"); pg.wait_for_timeout(300)
    try:
        pg.reload()
    except Exception:
        pg.wait_for_load_state('load')
    pg.wait_for_function('window.hp && hp.S'); pg.wait_for_timeout(600)
    assert pg.ev(f"!!hp.covOf('{b['id']}')")
    # vorhandenes Buch ohne Cover: Detail-Screenshot ergänzt nur das Cover
    pg.ev(f"hp.covSet('{b['id']}','')"); pg.wait_for_timeout(100)
    pg.ev(f"window.__ocrStub=[{DETAIL!r}];hp.closeSheet2()")
    pg.set_input_files('#impf', shot[0]); pg.wait_for_selector('#sh2 .covp', timeout=10000)
    assert 'Cover' in pg.ev("document.querySelector('#sh2 .chg').textContent")
    pg.click('#impgo'); pg.wait_for_timeout(300)
    assert pg.ev(f"!!hp.covOf('{b['id']}')") and pg.ev("hp.S.books.filter(x=>x.title==='Die Brücke').length") == 1
    assert pg.errors == []


def test_cover_im_buch(app, shot):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'c1', 'title': 'Ohne Bild', 'min': 300, **ym(pg, 1)}])
    pg.ev("hp.openSheet('c1')"); pg.wait_for_timeout(100)
    pg.set_input_files('#f_covf', shot[0]); pg.wait_for_selector('img[data-covimg="f"]', timeout=5000)
    pg.click('#f_covadj')
    pg.ev("(()=>{const r=document.querySelector('[data-covk=s]');r.value=String(+r.value-100);r.dispatchEvent(new Event('input',{bubbles:true}))})()")
    pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("hp.covOf('c1').length") > 1000
    pg.ev("hp.openSheet('c1')"); pg.wait_for_timeout(100)
    pg.click('#f_covdel'); pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("hp.covOf('c1')") == ''


def test_drive_und_sicherung(app, drive, shot):
    A = app(); A.ev('hp.S.gam=false')
    add_books(A, [{'id': 'd1', 'title': 'Geteilt', 'min': 300, **ym(A, 1)}])
    A.ev('hp.driveOn()'); A.wait_for_timeout(1200)
    A.ev("hp.covSet('d1','data:image/jpeg;base64,AAAA')"); A.wait_for_timeout(200)
    A.ev('hp.driveSync(false)'); A.wait_for_timeout(1000)
    assert drive.data('F2')['c']['d1']['d'].startswith('data:image/jpeg')
    assert 'data:image' not in drive.file                              # Plan-Datei bleibt ohne Bilder
    B = app(); B.ev('hp.driveOn()'); B.wait_for_timeout(1500)
    assert B.ev("hp.covOf('d1')") == 'data:image/jpeg;base64,AAAA'
    # Sicherung: nur mit Häkchen
    assert 'covers' not in A.ev('hp.exportText()')
    t = A.ev('hp.exportTextCov()')
    assert '"covers"' in t
    C = app(); C.ev('hp.S.gam=false')
    C.ev('t=>{hp.importText(t)}', t); C.wait_for_timeout(200); C.click('#cfok'); C.wait_for_timeout(400)
    assert C.ev("hp.covOf('d1')") == 'data:image/jpeg;base64,AAAA'


def test_mehrere_screenshots_mit_detailseite(app, shot):
    """Eine Detailseite unter mehreren Screenshots verdrängt die Bücher der anderen nicht."""
    pg = app(); pg.ev('hp.S.gam=false')
    lst = 'Bibliothek\nErster Titel aus Liste\nVon Autor Eins\n10h 5m\nZweiter Titel aus Liste\nVon Autor Zwei\n8h 1m'
    pg.ev(f"window.__ocrStub=[{lst!r},{DETAIL!r}]")
    pg.set_input_files('#impf', [shot[0], shot[0]]); pg.wait_for_selector('#impgo', timeout=10000)
    t = pg.ev("document.querySelector('#sh2 .chg').textContent")
    assert 'Erster Titel' in t and 'Zweiter Titel' in t and 'Die Brücke' in t


def test_cover_im_plan(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'p1', 'title': 'Mit Bild', 'min': 300, 'src': 'aud', 'owned': True, **ym(pg, 0)},
                   {'id': 'p2', 'title': 'Ohne Bild', 'min': 300, 'src': 'spo', **ym(pg, 0)}])
    pg.ev("hp.covSet('p1','data:image/jpeg;base64,AAAA')"); pg.wait_for_timeout(100)
    pg.ev("hp.render()")
    assert pg.ev("!!document.querySelector('.row[data-id=p1] img.cvp')")
    assert pg.ev("!!document.querySelector('.row[data-id=p2] .cvp.cvn')")              # Platzhalter
    assert 'AUD ✓' in pg.ev("document.querySelector('.row[data-id=p1]').textContent")
    assert 'vorhanden' not in pg.ev("document.querySelector('.row[data-id=p1] .meta').textContent")
    pg.ev("document.querySelector('.row[data-id=p1] .cvw').click()"); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#f_t').value") == 'Mit Bild'                  # Cover antippen öffnet das Buch
    pg.click('#f_cancel')
    pg.ev("hp.showTab('set');document.querySelectorAll('details').forEach(d=>d.open=true)"); pg.uncheck('#pcov'); pg.ev("hp.showTab('plan')"); pg.wait_for_timeout(100)
    assert not pg.ev("!!document.querySelector('#list .cvp')")


def test_cover_datei_laden(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'k1', 'title': 'Eins', 'min': 300, **ym(pg, 1)},
                   {'id': 'k2', 'title': 'Zwei', 'min': 300, **ym(pg, 1)}])
    pg.ev("hp.covSet('k2','data:image/jpeg;base64,BBBB')"); pg.wait_for_timeout(100)
    n0 = pg.ev('hp.S.books.length')
    f = '{"app":"hoerplan","covers":{"k1":{"d":"data:image/jpeg;base64,AAAA"},"k2":{"d":"data:image/jpeg;base64,CCCC"},"xx":{"d":"data:image/jpeg;base64,DDDD"}}}'
    pg.ev('t=>{hp.importText(t)}', f); pg.wait_for_timeout(150)
    assert '1 Cover wird ergänzt, 1 vorhandene bleiben' in pg.ev("document.querySelector('#cfm').textContent")
    pg.click('#cfok'); pg.wait_for_timeout(200)
    assert pg.ev("hp.covOf('k1')") == 'data:image/jpeg;base64,AAAA'
    assert pg.ev("hp.covOf('k2')") == 'data:image/jpeg;base64,BBBB'               # vorhandenes bleibt
    assert pg.ev('hp.S.books.length') == n0                                        # Plan unverändert

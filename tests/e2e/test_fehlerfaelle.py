"""Fehlerfälle: Google Drive gestört, beschädigte Sicherungen, voller Gerätespeicher."""
from conftest import add_books

BOOK = {'id': 'x1', 'title': 'Sicheres Buch', 'min': 600, 'year': 2027, 'month': 1}


def drv(pg):
    return pg.ev('({st:hp.DRV.st,msg:hp.DRV.msg,fails:hp.DRV.fails||0})')


def test_drive_serverfehler_und_drosselung(app, drive):
    pg = app()
    add_books(pg, [BOOK])
    drive.fail = [500]
    pg.ev('hp.driveOn()'); pg.wait_for_timeout(1000)
    d = drv(pg)
    assert d['st'] == 'off' and d['fails'] == 1 and 'Keine Verbindung' in d['msg']
    assert drive.file is None and pg.ev('hp.S.books.length') == 1        # nichts verloren
    drive.fail = [(403, '{"error":{"errors":[{"reason":"rateLimitExceeded"}]}}')]
    pg.ev('hp.driveSync(false)'); pg.wait_for_timeout(600)
    d = drv(pg)
    assert d['st'] == 'off' and 'ausgelastet' in d['msg'] and d['fails'] == 2
    drive.fail = [429]
    pg.ev('hp.driveSync(false)'); pg.wait_for_timeout(600)
    assert 'ausgelastet' in drv(pg)['msg']
    pg.ev('hp.driveSync(false)'); pg.wait_for_timeout(800)              # Störung vorbei
    d = drv(pg)
    assert d['st'] == 'ok' and d['fails'] == 0
    assert [b['title'] for b in drive.data()['books']] == ['Sicheres Buch']


def test_echte_ablehnung_bleibt_fehler(app, drive):
    pg = app(); add_books(pg, [BOOK])
    drive.fail = [(403, '{"error":{"errors":[{"reason":"insufficientPermissions"}]}}')]
    pg.ev('hp.driveOn()'); pg.wait_for_timeout(1000)
    assert drv(pg)['st'] == 'err'


def test_beschaedigte_drive_datei_wird_nicht_ueberschrieben(app, drive):
    A = app(); add_books(A, [BOOK])
    A.ev('hp.driveOn()'); A.wait_for_timeout(1000)
    drive.file = '{"books": [ {"id": "x1", "tit'                          # abgebrochene Datei
    drive.ver += 1
    B = app(); add_books(B, [{'id': 'b1', 'title': 'Anderes Gerät', 'min': 300, 'year': 2027, 'month': 2}])
    B.ev('hp.driveOn()'); B.wait_for_timeout(1000)
    assert drv(B)['st'] == 'bad'
    assert drive.file.startswith('{"books": [ {"id": "x1", "tit')        # unverändert
    assert B.ev('hp.S.books.length') == 1
    B.ev("hp.showTab('set')"); B.wait_for_timeout(200)
    B.ev("document.querySelector('#drvup').click()"); B.wait_for_timeout(100); B.click('#cfok'); B.wait_for_timeout(1000)        # bewusst ersetzen
    assert drv(B)['st'] == 'ok'
    assert [b['title'] for b in drive.data()['books']] == ['Anderes Gerät']


def test_kaputte_sicherungsdateien(app):
    pg = app(); add_books(pg, [BOOK])
    for bad in ['', 'kein json', '{"books": 5}', '[1,2', 'null']:
        pg.ev('t=>{hp.importText(t)}', bad); pg.wait_for_timeout(100)
        assert pg.ev('hp.S.books.length') == 1, bad
    # merkwürdige Einträge werden zu gültigen Büchern, nichts stürzt ab
    pg.ev("""void hp.importText(JSON.stringify({books:[null,5,'x',{title:123,min:'abc'},{title:'Gut',min:300,year:2027,month:3}]}))""")
    pg.wait_for_timeout(200); pg.click('#cfok'); pg.wait_for_timeout(300)
    bs = pg.ev('hp.S.books.map(b=>[typeof b.title,typeof b.min,b.min>=0])')
    assert len(bs) == 5 and all(t == ['string', 'number', True] for t in bs)
    pg.ev("hp.showTab('plan')"); pg.wait_for_timeout(200)
    assert pg.errors == []


def test_voller_speicher_warnt(app):
    pg = app(); add_books(pg, [BOOK])
    pg.ev("""(()=>{const o=Storage.prototype.setItem;window.__full=true;
      Storage.prototype.setItem=function(k,v){if(window.__full&&k===hp.LS)throw new DOMException('voll','QuotaExceededError');return o.call(this,k,v)}})()""")
    pg.ev("hp.change(()=>{hp.find('x1').heard=100},'')"); pg.wait_for_timeout(300)
    assert 'Speicher' in pg.ev("document.querySelector('#cft').textContent")
    assert not pg.ev("document.querySelector('#cf').classList.contains('hide')")
    pg.click('#cfok')
    pg.ev("hp.change(()=>{hp.find('x1').heard=120},'')"); pg.wait_for_timeout(300)
    assert pg.ev("document.querySelector('#cf').classList.contains('hide')")   # nur einmal warnen
    pg.ev('window.__full=false')
    pg.ev("hp.change(()=>{hp.find('x1').heard=150},'')"); pg.wait_for_timeout(300)
    assert 'wieder' in pg.ev("document.querySelector('#tmsg').textContent")
    assert '"heard":150' in pg.ev('localStorage.getItem(hp.LS)')

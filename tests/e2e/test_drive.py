"""Google-Drive-Abgleich zwischen zwei Geräten (mit Attrappe statt Google)."""
from conftest import add_books


def test_zwei_geraete_gleichen_ab(app, drive):
    A = app()
    add_books(A, [{'id': 'a1', 'title': 'Buch A1', 'min': 600, 'year': 2027, 'month': 1},
                  {'id': 'a2', 'title': 'Buch A2', 'min': 600, 'year': 2027, 'month': 2}])
    A.ev('hp.driveOn()'); A.wait_for_timeout(1200)
    assert len(drive.data()['books']) == 2
    B = app()
    add_books(B, [{'id': 'b1', 'title': 'Buch B1', 'min': 300, 'year': 2027, 'month': 3}])
    B.ev('hp.driveOn()'); B.wait_for_timeout(1200)
    assert sorted(B.ev('hp.S.books.map(x=>x.title)')) == ['Buch A1', 'Buch A2', 'Buch B1']
    A.ev('hp.driveSync(false)'); A.wait_for_timeout(800)
    assert len(A.ev('hp.S.books')) == 3
    # A ändert, B löscht – beides kommt überall an
    A.ev("hp.change(()=>{const x=hp.find('a1');x.heard=200;x.status='run';x.upd=hp.today()},'')"); A.wait_for_timeout(2200)
    B.ev("hp.change(()=>{hp.S.books=hp.S.books.filter(x=>x.id!=='a2')},'')"); B.wait_for_timeout(2200)
    for p in (A, B, A):
        p.ev('hp.driveSync(false)'); p.wait_for_timeout(700)
    for p in (A, B):
        assert sorted(p.ev("hp.S.books.map(x=>x.title+':'+x.heard)")) == ['Buch A1:200', 'Buch B1:0']


def test_zuruecksetzen_mit_drive_gilt_fuer_alle_geraete(app, drive):
    A = app()
    add_books(A, [{'id': f'a{i}', 'title': f'A{i}', 'min': 600, 'year': 2027, 'month': 1} for i in range(3)])
    A.ev('hp.driveOn()'); A.wait_for_timeout(1200)
    B = app(); B.ev('hp.driveOn()'); B.wait_for_timeout(1200)
    assert B.ev('hp.S.books.length') == 3
    A.ev("hp.openReset('p')"); A.wait_for_timeout(100)
    assert A.ev("document.querySelector('#rsdrv').checked")
    A.fill('#rsin', 'LÖSCHEN')
    with A.expect_download():
        A.click('#rsok')
    A.wait_for_timeout(1200)
    assert len(drive.data()['books']) == 0
    B.ev('hp.driveSync(false)'); B.wait_for_timeout(800)
    assert B.ev('hp.S.books.length') == 0


def test_abgelaufene_anmeldung_oeffnet_kein_fenster(app, drive):
    pg = app(); pg.ev('hp.driveOn()'); pg.wait_for_timeout(1000)
    pg.ev("localStorage.setItem('hpDriveTok',JSON.stringify({t:'x',e:Date.now()-1000}))")
    pg.reload(); pg.wait_for_function('window.hp && hp.DRV'); pg.wait_for_timeout(1200)
    assert pg.ev('hp.DRV.st') == 'auth'
    assert len(pg.context.pages) == 1
    pg.click('#drvbarb'); pg.wait_for_timeout(1000)
    assert pg.ev('hp.DRV.st') != 'auth'

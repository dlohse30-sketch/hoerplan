"""Hörkalender: Import von „Fertig“ zählt nicht als heute gehört; Tag korrigieren, auch über Drive."""
from conftest import add_books
from test_merkliste import ym


def test_fertig_aus_screenshot_zaehlt_nicht_heute(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'f', 'title': 'Held aller Zeiten', 'min': 1806, **ym(pg, 0)},
                   {'id': 'g', 'title': 'Krieger des Feuers', 'min': 1924, 'heard': 600, 'status': 'run', **ym(pg, 0)}])
    t0 = pg.ev('hp.S.log[hp.today()]||0')
    pg.ev("hp.buildImport([{title:'Held aller Zeiten',finished:true,matchId:'f'},{title:'Krieger des Feuers',remainingMin:1224,matchId:'g'}])")
    pg.wait_for_timeout(100); pg.click('#impgo'); pg.wait_for_timeout(200)
    assert pg.ev("hp.find('f').status") == 'done'
    assert pg.ev('hp.S.log[hp.today()]||0') - t0 == 100              # nur der echte Hörstand (700 → 100 dazu)


def test_tag_korrigieren(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'n', 'title': 'Narnia 2', 'min': 262, **ym(pg, 0)}])
    pg.ev("hp.S.log[hp.today()]=3088;hp.change(()=>{},'')")
    pg.ev("hp.showTab('stats');document.querySelector('[data-ssub=ov]').click()"); pg.wait_for_timeout(150)
    pg.ev("[...document.querySelectorAll('[data-hd]')].pop().click()"); pg.wait_for_timeout(100)
    assert '51:28' in pg.ev("document.querySelector('#hmsel').textContent")
    pg.click('#hmsel [data-dayfix]'); pg.wait_for_timeout(100)
    pg.fill('#dfh', '4'); pg.fill('#dfm', '22'); pg.click('#dfok'); pg.wait_for_timeout(150)
    assert pg.ev('hp.S.log[hp.today()]') == 262
    # später weitergehört: kommt dazu
    pg.ev("hp.change(()=>{const b=hp.find('n');b.heard=30;b.status='run';b.upd=hp.today()},'')")
    assert pg.ev('hp.S.log[hp.today()]') == 292
    pg.reload(); pg.wait_for_function('window.hp && hp.S')
    assert pg.ev('hp.S.log[hp.today()]') == 292


def test_korrektur_gewinnt_beim_abgleich(app, drive):
    A = app(); A.ev('hp.S.gam=false')
    add_books(A, [{'id': 'n', 'title': 'Narnia 2', 'min': 262, **ym(A, 0)}])
    A.ev("hp.S.log[hp.today()]=3088;hp.change(()=>{},'')")
    A.ev('hp.driveOn()'); A.wait_for_timeout(1200)
    B = app(); B.ev('hp.driveOn()'); B.wait_for_timeout(1200)
    assert B.ev('hp.S.log[hp.today()]') == 3088
    A.ev("hp.showTab('stats');document.querySelector('[data-ssub=ov]').click()"); A.wait_for_timeout(150)
    A.ev("[...document.querySelectorAll('[data-hd]')].pop().click()"); A.click('#hmsel [data-dayfix]'); A.wait_for_timeout(100)
    A.fill('#dfh', '4'); A.fill('#dfm', '22'); A.click('#dfok'); A.wait_for_timeout(200)
    A.ev('hp.driveSync(false)'); A.wait_for_timeout(1000)
    B.ev('hp.driveSync(false)'); B.wait_for_timeout(1000)
    A.ev('hp.driveSync(false)'); A.wait_for_timeout(800)
    assert B.ev('hp.S.log[hp.today()]') == 262 and A.ev('hp.S.log[hp.today()]') == 262

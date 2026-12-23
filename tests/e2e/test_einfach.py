"""Einfacher Modus und geführte Einrichtung."""
from conftest import add_books

VIS = "(s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'})"


def step(pg):
    return pg.ev("document.querySelector('#sh2 h3').textContent")


def dots(pg):
    return pg.ev("document.querySelectorAll('#sh2 .obdots i').length")


def test_neu_einfach_mit_einrichtung(app):
    pg = app()
    assert pg.ev("document.body.classList.contains('simple')")
    assert not pg.ev(f"{VIS}('#tab-ach')") and not pg.ev(f"{VIS}('#tab-series')") and pg.ev(f"{VIS}('#tab-stats')")
    pg.click('#obopen'); pg.wait_for_timeout(200)
    assert step(pg) == 'Willkommen beim Hörplan' and dots(pg) == 4      # ohne Bücher keine Vorschau
    pg.click('[data-obs="both"]'); pg.wait_for_timeout(100)
    pg.fill('#obcp', '2'); pg.fill('#obcn', '3'); pg.fill('#obspq', '20')
    pg.click('#obnext'); pg.wait_for_timeout(100)
    assert step(pg) == 'Wie viel hörst du?'
    pg.ev("(()=>{const r=document.querySelector('#obt');r.value=120;r.dispatchEvent(new Event('input',{bubbles:true}))})()")
    assert '2:00' in pg.ev("document.querySelector('#obv').textContent")
    pg.click('#obnext'); pg.wait_for_timeout(100)
    assert step(pg) == 'Deine ersten Bücher'
    assert pg.ev("document.querySelector('#obnext').textContent") == 'Später'
    pg.click('#obadd'); pg.wait_for_timeout(100)
    for t, h in [('Elantris', '28'), ('Der Hobbit', '10.5')]:
        pg.fill('#obtt', t); pg.fill('#obth', h); pg.press('#obth', 'Enter'); pg.wait_for_timeout(150)
    assert pg.ev('hp.S.books.length') == 2 and pg.ev("hp.S.books[1].min") == 630
    assert dots(pg) == 5 and pg.ev("document.querySelector('#obnext').textContent") == 'Weiter'
    pg.click('#obnext'); pg.wait_for_timeout(100)
    assert step(pg) == 'So sieht dein Plan aus' and 'Std. pro Tag' in pg.ev("document.querySelector('#sh2').textContent")
    pg.click('#obplan'); pg.wait_for_timeout(150)
    assert step(pg) == 'Plan sichern' and 'nicht überprüft' in pg.ev("document.querySelector('#sh2').textContent")
    pg.click('#oblater'); pg.wait_for_timeout(200)
    s = pg.ev('({ui:hp.S.ui,onb:hp.S.onb,src:hp.S.defSrc,q:hp.S.spoQ,d:hp.S.perDay,c:hp.S.cred,h:hp.S.hint.drv})')
    assert s['ui'] == 'simple' and s['onb'] and s['src'] == 'aud' and s['q'] == 20 and s['d'] == 120 and s['h'] == 'later'
    assert s['c']['per'] == 2 and s['c']['n'] == 3
    assert pg.ev(f"{VIS}('#fsb')") and '1 von 3' in pg.ev("document.querySelector('#fsb').textContent")
    assert not pg.ev(f"{VIS}('#achb')")


def test_spaeter_ueberspringt_vorschau_und_zurueck(app):
    pg = app()
    pg.ev('hp.openOnboard()'); pg.wait_for_timeout(100)
    pg.click('#obnext'); pg.click('#obnext'); pg.wait_for_timeout(100)
    pg.click('#obnext'); pg.wait_for_timeout(100)            # „Später“
    assert step(pg) == 'Plan sichern' and dots(pg) == 4
    pg.click('#obback'); pg.wait_for_timeout(100)
    assert step(pg) == 'Deine ersten Bücher'


def test_nach_import_zurueck_in_die_einrichtung(app):
    pg = app()
    pg.ev('hp.openOnboard()'); pg.click('#obnext'); pg.click('#obnext'); pg.wait_for_timeout(100)
    pg.ev("hp.V.obRes={...hp.V.ob,st:'books'};hp.V.ob=null;hp.openStand()"); pg.wait_for_timeout(100)
    pg.ev("hp.change(()=>hp.S.books.push(hp.mk({title:'Mistborn',min:900})),'')")
    pg.ev('hp.closeSheet2()'); pg.wait_for_timeout(600)
    assert step(pg) == 'Deine ersten Bücher' and 'Mistborn' in pg.ev("document.querySelector('#sh2').textContent")


def test_bestehender_nutzer_alle_funktionen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'A', 'min': 600, 'year': 2027, 'month': 1}])
    assert not pg.ev("document.body.classList.contains('simple')")
    assert pg.ev(f"{VIS}('#tab-ach')") and pg.ev(f"{VIS}('#tab-series')")
    pg.ev("hp.openSheet('a')"); pg.wait_for_timeout(100)
    assert not pg.ev("!!document.querySelector('#shc .fmore')")


def test_reihen_erscheinen_von_selbst(app):
    pg = app()
    pg.ev("hp.setMode('simple')")
    add_books(pg, [{'id': 'a', 'title': 'Mistborn 1', 'series': 'Mistborn 1', 'min': 600, 'year': 2027, 'month': 1}])
    assert not pg.ev(f"{VIS}('#tab-series')")
    add_books(pg, [{'id': 'b', 'title': 'Mistborn 2', 'series': 'Mistborn 2', 'min': 600, 'year': 2027, 'month': 2}])
    assert pg.ev(f"{VIS}('#tab-series')") and pg.ev('hp.S.hint.ser') == 1
    pg.wait_for_timeout(500)
    assert 'Reihen' in pg.ev("document.querySelector('#tmsg').textContent")


def test_buchfenster_statistik_einstellungen_einfach(app):
    pg = app()
    pg.ev("hp.setMode('simple')")
    add_books(pg, [{'id': 'a', 'title': 'A', 'min': 600, 'year': 2027, 'month': 1, 'status': 'done', 'heard': 600, 'done': '2026-12-01'}])
    pg.ev("hp.openSheet('a')"); pg.wait_for_timeout(100)
    assert pg.ev("!!document.querySelector('#shc .fmore #f_n')") and pg.ev("!!document.querySelector('#shc #f_r')")
    assert not pg.ev("!!document.querySelector('#shc .fmore #f_t')")
    pg.ev("document.querySelector('#shc .fmore').open=true"); pg.fill('#f_n', 'Stefan Kaminski')
    pg.click('#f_save'); pg.wait_for_timeout(100)
    assert pg.ev("hp.find('a').narrator") == 'Stefan Kaminski'
    pg.ev("hp.showTab('stats')")
    assert pg.ev("document.querySelectorAll('#vstats [data-ssub]').length") == 2
    pg.click('[data-sall]'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelectorAll('#vstats [data-ssub]').length") == 4
    pg.ev("hp.showTab('set')")
    assert not pg.ev(f"{VIS}('#outd')") and pg.ev(f"{VIS}('.advw')")
    pg.click('#advb'); assert pg.ev(f"{VIS}('#outd')")
    pg.click('[data-ui="all"]'); pg.wait_for_timeout(100)
    assert pg.ev('hp.S.ui') == 'all' and not pg.ev(f"{VIS}('.advw')") and pg.ev(f"{VIS}('#tab-ach')")


def test_probemodus_zeigt_alle_funktionen(app):
    pg = app()
    pg.ev("hp.setMode('simple')")
    pg.ev('hp.demoStart()'); pg.wait_for_function('window.hp && hp.S.books.length>20'); pg.ev('hp.closeSheet2()')
    assert pg.ev('hp.S.ui') == 'all' and not pg.ev("document.body.classList.contains('simple')")
    assert 'alle Funktionen' in pg.ev("document.querySelector('.demob').textContent")
    pg.ev('hp.demoEnd()'); pg.wait_for_function("window.hp && !document.querySelector('.demob')"); pg.wait_for_timeout(300)
    assert pg.ev('hp.S.ui') == 'simple'


def test_hinweis_plan_sichern(app):
    pg = app()
    pg.ev("hp.setMode('simple');hp.S.hint.drv='later'")
    add_books(pg, [{'title': f'B{i}', 'min': 300, 'year': 2027, 'month': 1} for i in range(5)])
    pg.wait_for_function("document.querySelector('#cft')&&document.querySelector('#cft').textContent==='Plan sichern?'", timeout=6000)
    pg.click('#cfno'); assert pg.ev('hp.S.hint.drv') == 'done'


def test_hinweis_mehr_entdecken(app):
    pg = app()
    pg.ev("hp.setMode('simple')")
    add_books(pg, [{'title': f'B{i}', 'min': 300, 'year': 2027, 'month': 1} for i in range(10)])
    pg.wait_for_function("document.querySelector('#cft')&&document.querySelector('#cft').textContent==='Mehr entdecken?'", timeout=6000)
    pg.click('#cfok'); pg.wait_for_timeout(100)
    assert pg.ev('hp.S.ui') == 'all' and pg.ev('hp.S.hint.more') == 1


def test_nach_einrichtung_nicht_hinter_dem_plan(app):
    pg = app()
    pg.ev("hp.openOnboard()"); pg.click('#obnext'); pg.click('#obnext'); pg.wait_for_timeout(100)
    k = pg.ev('hp.curK()')
    pg.ev(f"hp.change(()=>hp.S.books.push(hp.mk({{title:'A',min:300,year:{k}//12|0,month:{k}%12+1}})),'')".replace('//12|0', '/12|0'))
    pg.ev("hp.closeSheet2()"); pg.ev("hp.render()")
    assert pg.ev('hp.S.onbAt') == pg.ev('hp.today()')
    assert 'hinter dem' not in pg.ev("document.querySelector('#hero').textContent")

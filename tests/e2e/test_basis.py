"""Rundgang, ＋-Knopf, Rückgängig, Probemodus, Zurücksetzen, Anleitung."""
from conftest import add_books


def test_rundgang_alle_tabs_mit_beispieldaten(app):
    pg = app()
    assert pg.ev("!!document.querySelector('#obopen')")          # leerer Plan: „Jetzt einrichten“
    pg.ev('hp.demoStart()'); pg.wait_for_function('window.hp && hp.S.books.length>20'); pg.ev('hp.closeSheet2()')
    for t in ['plan', 'stats', 'series', 'ach', 'set']:
        pg.ev(f"hp.showTab('{t}');document.querySelectorAll('details').forEach(d=>d.open=true)")
        pg.wait_for_timeout(150)
        assert len(pg.ev('document.body.innerText')) > 800, t
    for js in ['hp.openStand()', "hp.openSheet(hp.S.books[3].id)"]:
        pg.ev(js); pg.wait_for_timeout(150); pg.ev('hp.closeSheet2()')
    assert pg.ev("document.querySelector('.demob')!==null")


def test_aendern_und_rueckgaengig(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch A', 'min': 600, 'year': 2027, 'month': 1}])
    pg.ev("hp.change(()=>{hp.find('a').heard=120;hp.find('a').status='run'},'')")
    assert pg.ev("hp.find('a').heard") == 120
    pg.ev('hp.undo()')
    assert pg.ev("hp.find('a').heard") == 0


def test_plus_knopf_menue(app):
    pg = app()
    pg.click('#fab'); pg.wait_for_timeout(150)
    assert pg.ev("['#fabimp','#fabst','#fabnew'].every(s=>document.querySelector(s))")
    pg.click('#fabnew'); pg.wait_for_timeout(150)
    assert not pg.ev("document.querySelector('#ov').classList.contains('hide')")


def test_hoerstand_ueber_plus_mit_screenshot(app):
    from conftest import ocr_text
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'author': 'Brandon Sanderson', 'min': 1800, 'heard': 400, 'status': 'run', 'year': 2026, 'month': 12}])
    pg.ev('t=>{window.__ocrStub=[t]}', ocr_text('player-held.txt'))
    pg.click('#fab'); pg.set_input_files('#fabst', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/Erkannt/.test(document.querySelector('#hsmsg').textContent)")
    assert 'Held aller Zeiten' in pg.ev("document.querySelector('#hsmsg').textContent")


def test_hoerstand_neuer_player_ohne_titel(app):
    from conftest import ocr_text
    pg = app()
    add_books(pg, [{'id': 'rr', 'title': 'Red Rising (Band 1)', 'author': 'Pierce Brown', 'min': 1005, 'heard': 100, 'status': 'run', 'year': 2026, 'month': 12},
                   {'id': 'rr2', 'title': 'Red Rising 2', 'author': 'Pierce Brown', 'min': 1100, 'year': 2027, 'month': 1}])
    pg.ev('t=>{window.__ocrStub=[t]}', ocr_text('player-redrising-neu.txt'))
    pg.click('#fab'); pg.set_input_files('#fabst', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/Erkannt/.test(document.querySelector('#hsmsg').textContent)")
    assert 'Red Rising (Band 1)' in pg.ev("document.querySelector('#hsmsg').textContent")
    # ohne Autor im Bild: Restzeit wird für das gewählte Buch übernommen
    pg.ev('hp.closeSheet2()')
    pg.ev('t=>{window.__ocrStub=[t]}', 'Kapitel 12\n12:57 14 St. 8 M. verbleibend -12:21')
    pg.click('#fab'); pg.set_input_files('#fabst', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/Restzeit gelesen/.test(document.querySelector('#hsmsg').textContent)")
    assert '14:08' in pg.ev("document.querySelector('#hsmsg').textContent")


def test_probemodus_laesst_eigenen_plan_unberuehrt(app):
    pg = app()
    add_books(pg, [{'id': 'mein', 'title': 'Mein Buch', 'min': 600, 'year': 2027, 'month': 1}])
    pg.ev('hp.demoStart()'); pg.wait_for_function('window.hp && hp.S.books.length>20'); pg.ev('hp.closeSheet2()')
    pg.ev("hp.change(()=>{hp.S.books.pop()},'')")
    pg.click('#demoend'); pg.wait_for_function('window.hp && hp.S.books.length===1')
    assert pg.ev('hp.S.books[0].title') == 'Mein Buch'
    assert pg.ev("!document.querySelector('.demob')")


def test_zuruecksetzen_drei_stufen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch A', 'min': 600, 'year': 2027, 'month': 1}])
    pg.ev("hp.logDelta(60)")
    for lv, word in [('a', 'löschen'), ('p', 'LÖSCHEN'), ('x', 'LOESCHEN')]:
        pg.ev('hp.closeSheet2()'); pg.ev(f"hp.openReset('{lv}')"); pg.wait_for_timeout(100)
        assert pg.ev("document.querySelector('#rsok').disabled")
        pg.fill('#rsin', word)
        with pg.expect_download():
            pg.click('#rsok')
        pg.wait_for_timeout(400)
        if lv == 'a':
            assert pg.ev('hp.S.books.length') == 1
        if lv == 'p':
            assert pg.ev('hp.S.books.length') == 0 and pg.ev('Object.keys(hp.S.log).length') == 0
    pg.wait_for_function('window.hp && hp.S && hp.S.onb===false')


def test_anleitung_zeigen_springt_an_die_stelle(app):
    pg = app()
    pg.ev("hp.showTab('set');document.querySelector('#setguide').open=true"); pg.wait_for_timeout(100)
    assert not pg.ev(r"/\{\w+\}/.test(document.querySelector('#guide').innerText)")   # alle Platzhalter ersetzt
    for i, tab in [(1, 'set'), (2, 'set'), (3, 'plan'), (6, 'wish'), (7, 'wish'), (8, 'stats'), (9, 'series'), (10, 'ach')]:
        pg.ev("hp.showTab('set');document.querySelector('#setguide').open=true")
        pg.ev(f"document.querySelectorAll('#guide [data-ggo]')[{i-1}].click()"); pg.wait_for_timeout(150)
        assert pg.ev('hp.tab') == tab


def test_beispieldaten_vollstaendig(app):
    """Die Beispieldatei zeigt alle Bereiche: Merkliste, Wünsche mit eigener Liste, Cover, Gedanken, Sprecher."""
    pg = app()
    pg.ev("hp.covSet('echt','data:image/jpeg;base64,AAAA')"); pg.wait_for_timeout(100)
    pg.ev('hp.demoStart()'); pg.wait_for_function('window.hp && hp.S.books.length>20'); pg.ev('hp.closeSheet2()')
    pg.wait_for_timeout(500)
    assert pg.ev('hp.wishList().length') == 5                            # Merkliste bleibt Merkliste (kein Datumsversatz)
    assert pg.ev('hp.giftList().length') >= 5
    assert any(l['n'] == 'Für Oma' for l in pg.ev('Object.values(hp.S.gl)'))
    assert pg.ev("hp.S.books.filter(b=>b.thought).length") >= 3
    assert pg.ev("hp.S.books.filter(b=>!b.narrator).length") == 0
    assert pg.ev("hp.S.books.every(b=>!!hp.covOf(b.id))")                 # Beispiel-Cover …
    assert not pg.ev("hp.covOf('echt')")                                   # … im eigenen Speicher, getrennt von deinen
    pg.click('#demoend'); pg.wait_for_timeout(1200); pg.wait_for_function('window.hp && hp.S')
    pg.wait_for_timeout(400)
    assert pg.ev("hp.covOf('echt')") and not pg.ev("hp.covOf('h0')")

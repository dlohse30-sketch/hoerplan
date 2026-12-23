"""Einzelfälle aus Code-Prüfungen: unbekanntes Buch im Player, Tabelle mit kleinen Korrekturen, lange Wochen-Serie, Umplanen mit festen Büchern."""
from conftest import add_books


def stand_shot(pg, text):
    pg.ev('t=>{window.__ocrStub=[t]}', text)
    pg.ev('hp.closeSheet2();hp.openStand()')
    pg.set_input_files('#hsf', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("(()=>{const m=document.querySelector('#hsmsg');return m&&!m.querySelector('.spin')&&m.textContent.length>3})()")
    return pg.ev("document.querySelector('#hsmsg').textContent")


def test_player_mit_unbekanntem_buch(app):
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'author': 'Brandon Sanderson', 'min': 1800, 'heard': 400, 'status': 'run', 'year': 2026, 'month': 12}])
    msg = stand_shot(pg, 'Ein ganz neues Hörbuch\n5 St. 2 M. verbleibend')
    assert 'nicht gelesen' not in msg
    assert 'neues Hörbuch' in pg.ev("document.querySelector('#sh2').innerText")


def test_player_titel_nur_aehnlich(app):
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'author': 'Brandon Sanderson', 'min': 1800, 'heard': 400, 'status': 'run', 'year': 2026, 'month': 12},
                   {'id': 'n', 'title': 'Der Name des Windes', 'author': 'Patrick Rothfuss', 'min': 1700, 'year': 2027, 'month': 1}])
    stand_shot(pg, 'Der Name des\n12 St. 3 M. verbleibend')
    assert pg.ev("document.querySelector('#hsb').value") == 'n'


def test_tabelle_kleine_korrektur_wird_uebernommen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch A', 'author': 'X', 'min': 600, 'year': 2027, 'month': 1}])
    csv = pg.ev('hp.outCsv()')
    assert '10,00' in csv
    pg.ev("t=>{hp.importCsv(t.replace('10,00','10,08'))}", csv)          # +5 Minuten
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("hp.find('a').min") == 605
    pg.ev("t=>{hp.importCsv(t.replace('10,00','10,1'))}", csv)           # alte Tabelle mit einer Nachkommastelle: Rundung toleriert
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("hp.find('a').min") == 605


def test_wochenserie_ueber_viele_jahre(app):
    pg = app()
    pg.ev("""(()=>{const d=new Date();d.setFullYear(d.getFullYear()-6);for(let i=0;i<6*366;i++){const x=new Date(d);x.setDate(d.getDate()+i);
      hp.S.log[x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')]=240}})()""")
    w = pg.ev('hp.weekInfo()')
    assert w['streak'] > 250, w


def test_umplanen_laesst_feste_buecher_stehen(app):
    pg = app()
    add_books(pg, [{'id': f'b{i}', 'title': f'Buch {i}', 'min': 900, 'year': 2027, 'month': 1} for i in range(4)]
              + [{'id': 'fest', 'title': 'Festes Buch', 'min': 900, 'year': 2027, 'month': 1, 'pinned': True}])
    pg.ev("hp.S.pace&&(hp.S.pace.pm='own');hp.previewReplan()"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('#rpo')&&(document.querySelector('#rpo').value=30,document.querySelector('#rpo').dispatchEvent(new Event('input',{bubbles:true})))")
    pg.wait_for_timeout(100)
    pg.click('#rpgo'); pg.wait_for_timeout(300)
    assert pg.ev("[hp.find('fest').year,hp.find('fest').month]") == [2027, 1]

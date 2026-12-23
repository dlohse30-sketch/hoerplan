"""Bekommen: geschenkte Bücher nach Personen, Jahresfilter, Danke-Bild, Namensvorschläge, Ändern, Suche, Tabelle."""
from conftest import add_books
from test_merkliste import ym


def setup(pg):
    pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'author': 'Brandon Sanderson', 'min': 1638, 'owned': True, 'giftFrom': 'Christina', 'giftAt': '2026-12-23', **ym(pg, 1)},
                   {'id': 'b', 'title': 'Sturmklänge', 'author': 'Brandon Sanderson', 'min': 1540, 'owned': True, 'giftFrom': 'Christina', 'giftAt': '2025-12-24', 'status': 'done', 'heard': 1540, 'rating': 5, 'done': '2026-02-01', 'year': 2026, 'month': 2},
                   {'id': 'c', 'title': 'Momo', 'min': 500, 'owned': True, 'giftFrom': 'Oma', 'giftAt': '2026-05-01', **ym(pg, 2)},
                   {'id': 'w', 'title': 'Ein Wunsch', 'min': 300, 'gift': True, **ym(pg, 3)}])


def test_bekommen_ansicht_und_danke(app):
    pg = app(); setup(pg)
    pg.ev("hp.showTab('wish')"); pg.wait_for_timeout(100)
    pg.click('[data-wm=got]'); pg.wait_for_timeout(150)
    txt = pg.ev("document.querySelector('#vwish').textContent")
    assert 'Bekommen (3)' in txt and 'Christina' in txt and '2 Bücher' in txt and 'Oma' in txt
    assert txt.index('Christina') < txt.index('Oma')                       # meiste Geschenke zuerst
    pg.click('[data-gy="2026"]'); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelectorAll('#vwish .gotg .wrow').length") == 2   # Sturmklänge war 2025
    pg.click('[data-gthank="Christina"]'); pg.wait_for_timeout(1200)
    assert 'Danke, Christina!' in pg.ev("document.querySelector('#sh2').textContent")
    assert pg.ev("!!document.querySelector('#sh2 .cardimg')")


def test_schenken_mit_vorschlag_und_aendern(app):
    pg = app(); setup(pg)
    pg.ev("hp.giftedSheet(hp.find('w'))"); pg.wait_for_timeout(150)
    assert pg.ev("[...document.querySelectorAll('#sh2 [data-gname]')].map(x=>x.textContent)")[0] == 'Christina'
    pg.fill('#gfrom', 'christina'); pg.click('#gok'); pg.wait_for_timeout(200)
    b = pg.ev("hp.find('w')")
    assert b['giftFrom'] == 'Christina' and b['owned'] and not b['gift']     # gleiche Schreibweise übernommen
    pg.ev("hp.giftedSheet(hp.find('c'))"); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelector('#gfrom').value") == 'Oma'
    pg.fill('#gfrom', 'Opa'); pg.fill('#gat', '2026-06-02'); pg.click('#gok'); pg.wait_for_timeout(200)
    assert pg.ev("[hp.find('c').giftFrom,hp.find('c').giftAt]") == ['Opa', '2026-06-02']
    pg.ev("hp.giftedSheet(hp.find('c'))"); pg.wait_for_timeout(150); pg.click('#gdel'); pg.wait_for_timeout(200)
    assert pg.ev("hp.find('c').giftFrom") == ''


def test_suche_und_tabelle(app):
    pg = app(); setup(pg)
    pg.fill('#q', 'christina'); pg.wait_for_timeout(300)
    assert pg.ev("[...document.querySelectorAll('#list .row')].some(r=>r.textContent.includes('Elantris'))")
    csv = pg.ev("hp.outCsv({w:'plan'})")
    assert 'Geschenk von;Geschenkt am' in csv and 'Christina;23.12.2026' in csv
    pg.ev("t=>{hp.importCsv(t)}", csv.replace('Christina;23.12.2026', 'Mama;24.12.2026')); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("[hp.find('a').giftFrom,hp.find('a').giftAt]") == ['Mama', '2026-12-24']


def test_danke_auswahl_und_merken(app):
    pg = app(); setup(pg)
    pg.ev("hp.thankShare('Christina')"); pg.wait_for_timeout(600)
    # vorgewählt: alle noch ohne Danke (beide)
    assert pg.ev("[...document.querySelectorAll('#tsel [data-tx]')].filter(x=>x.checked).length") == 2
    pg.click('[data-tq="2026-12-23"]'); pg.wait_for_timeout(300)                 # nur ein Geschenktag
    assert pg.ev("[...document.querySelectorAll('#tsel [data-tx]')].filter(x=>x.checked).map(x=>x.dataset.tx)") == ['a']
    assert '„Elantris“' in pg.ev("document.querySelector('#ttext').textContent")
    pg.fill('#tgreet', 'Liebe Christina,'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#ttext').textContent").startswith('Liebe Christina,')
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.click('#tcopy'); pg.wait_for_timeout(300)
    assert 'Danke gesagt?' in pg.ev("document.querySelector('#cft').textContent")
    assert pg.ev("document.querySelector('#cfno').textContent") == 'Später'
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("hp.find('a').thankAt") == pg.ev('hp.today()') and not pg.ev("hp.find('b').thankAt")
    # beim nächsten Mal nur noch Sturmklänge vorgewählt, Anrede gemerkt
    pg.ev("hp.thankShare('Christina')"); pg.wait_for_timeout(400)
    assert pg.ev("[...document.querySelectorAll('#tsel [data-tx]')].filter(x=>x.checked).map(x=>x.dataset.tx)") == ['b']
    assert pg.ev("document.querySelector('#tgreet').value") == 'Liebe Christina,'
    pg.ev('hp.closeSheet2()')
    assert 'Bedankt am' in pg.ev("hp.outCsv({w:'plan'})")
    pg.ev("hp.openSheet('a')"); pg.wait_for_timeout(150)
    assert 'bedankt am' in pg.ev("document.querySelector('#shc').textContent")

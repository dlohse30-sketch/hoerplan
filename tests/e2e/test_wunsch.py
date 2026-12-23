"""Wunschliste: markieren, Ansicht, Teilen (Bild, Text, Optionen, Reihenfolge), Geschenkt bekommen."""
from conftest import add_books
from test_merkliste import ym


def setup(pg):
    pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'w1', 'title': 'Der Name des Windes', 'author': 'Patrick Rothfuss', 'narrator': 'Stefan Kaminski', 'min': 1625, 'src': 'aud', **ym(pg, 2)},
                   {'id': 'w2', 'title': 'Der Process', 'author': 'Franz Kafka', 'min': 372, 'src': 'spo', **ym(pg, 1)},
                   {'id': 'w3', 'title': 'Irgendwann', 'author': 'A. Autor', 'min': 300, 'src': 'aud', **ym(pg, 3)},
                   {'id': 'h', 'title': 'Schon da', 'min': 300, 'owned': True, **ym(pg, 1)}])
    pg.ev("hp.change(()=>{hp.toWish(hp.find('w3'))},'')")


def test_markieren_ansicht_teilen(app):
    pg = app(); setup(pg)
    # vorhandene Bücher bieten kein 🎁
    pg.ev("hp.openSheet('h')"); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#f_gw').classList.contains('hide')")
    pg.click('#f_cancel')
    for i in ('w1', 'w2', 'w3'):
        pg.ev(f"hp.openSheet('{i}')"); pg.wait_for_timeout(80)
        pg.check('#f_gift'); pg.click('#f_save'); pg.wait_for_timeout(100)
    # Grundordnung: Merkliste zuerst, dann nach Monat
    assert pg.ev('hp.giftList().map(b=>b.id)') == ['w3', 'w2', 'w1']
    assert pg.ev("document.querySelectorAll('#list .row .tag[title=\"auf der Wunschliste\"]').length") == 2
    pg.ev("hp.showTab('wish')"); pg.wait_for_timeout(100)
    pg.click('[data-wm=gift]'); pg.wait_for_timeout(100)
    assert 'Wünsche (3)' in pg.ev("document.querySelector('#wmode').textContent")
    pg.click('#gopen'); pg.wait_for_timeout(900)
    assert pg.ev("document.querySelectorAll('#gimgs img').length") == 1
    t = pg.ev('hp.giftText(hp.giftList(),hp.S.gopt)')
    assert 'gelesen von Stefan Kaminski' in t and '27 Std. 5 Min.' in t and 'audible.de/search?keywords=Der+Name+des+Windes+Patrick+Rothfuss' in t
    assert 'open.spotify.com/search/' in t and 'genau diese Ausgabe' in t
    # Optionen
    pg.uncheck('#go_link'); pg.uncheck('#go_ed'); pg.uncheck('#go_len'); pg.wait_for_timeout(100)
    t = pg.ev('hp.giftText(hp.giftList(),hp.S.gopt)')
    assert 'http' not in t and 'genau diese Ausgabe' not in t and 'Std.' not in t
    # Reihenfolge ändern und merken
    pg.click('[data-gid="w1"] [data-gup]'); pg.wait_for_timeout(100)
    assert pg.ev('hp.giftList().map(b=>b.id)') == ['w3', 'w1', 'w2']
    add_books(pg, [{'id': 'w4', 'title': 'Neuer Wunsch', 'min': 300, 'gift': True, **ym(pg, 0)}])
    assert pg.ev('hp.giftList().map(b=>b.id)') == ['w3', 'w1', 'w2', 'w4']          # Neues ans Ende
    pg.ev('hp.giftShare()'); pg.wait_for_timeout(200); pg.click('#gauto'); pg.wait_for_timeout(100)
    assert pg.ev('hp.giftList().map(b=>b.id)') == ['w3', 'w4', 'w2', 'w1']
    # Merkliste und Plan bleiben unberührt
    assert pg.ev("hp.find('w1').month") == ym(pg, 2)['month']
    assert pg.errors == []


def test_mehrere_bilder(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': f'g{i}', 'title': f'Wunsch {i}', 'min': 300, 'gift': True, **ym(pg, 1)} for i in range(14)])
    pg.ev('hp.giftShare()'); pg.wait_for_timeout(1200)
    assert pg.ev("document.querySelectorAll('#gimgs img').length") == 2


def test_geschenkt_bekommen(app):
    pg = app(); setup(pg)
    pg.ev("hp.change(()=>{hp.find('w3').gift=true;hp.find('w2').gift=true},'')")
    pg.ev("hp.openSheet('w3')"); pg.wait_for_timeout(100)
    pg.click('[data-a=gifted]'); pg.wait_for_timeout(100)
    pg.fill('#gfrom', 'Christina'); pg.click('#gok'); pg.wait_for_timeout(600)
    b = pg.ev("hp.find('w3')")
    assert b['owned'] and not b['gift'] and b['giftFrom'] == 'Christina' and b['giftAt']
    assert 'einplanen' in pg.ev("document.querySelector('#sh2 h3').textContent")    # Merkliste → Einplanen anbieten
    pg.ev('hp.closeSheet2()')
    assert pg.ev('hp.giftList().map(b=>b.id)') == ['w2']
    pg.ev("hp.openSheet('w3')"); pg.wait_for_timeout(100)
    assert 'Geschenk von Christina' in pg.ev("document.querySelector('#shc').textContent")


def test_lange_titel_und_fehlende_angaben(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'l1', 'title': 'Die Worte des Lichts (Sturmlicht-Chroniken 2)', 'author': 'Brandon Sanderson', 'narrator': 'Detlef Bierstedt', 'min': 1560, 'src': 'aud', 'gift': True, **ym(pg, 1)},
                   {'id': 'l2', 'title': 'Elantris', 'author': 'Brandon Sanderson', 'min': 1680, 'src': 'aud', 'gift': True, **ym(pg, 1)}])
    t = pg.ev('hp.giftText(hp.giftList(),hp.S.gopt)')
    assert 'keywords=Die+Worte+des+Lichts+Brandon+Sanderson' in t            # Suchlink ohne Klammerzusatz
    pg.ev('hp.giftShare()'); pg.wait_for_timeout(800)
    m = pg.ev("document.querySelector('#gmiss').textContent")
    assert 'ohne Sprecher' in m and 'Elantris' in m and 'Worte' not in m
    pg.click('#gmiss [data-gfix="l2"]'); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelector('#f_t').value") == 'Elantris'

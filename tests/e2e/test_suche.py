"""Suche in Merkliste, Wünschen und Bekommen; Filter der Merkliste; Merkliste-Treffer im Plan."""
from conftest import add_books
from test_merkliste import ym


def setup(pg):
    pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'm1', 'title': 'Elantris', 'author': 'Brandon Sanderson', 'min': 1600, 'owned': True, **ym(pg, 2)},
                   {'id': 'm2', 'title': 'Momo', 'author': 'Michael Ende', 'min': 500, 'gift': True, **ym(pg, 2)},
                   {'id': 'm3', 'title': 'Dune', 'author': 'Frank Herbert', 'narrator': 'Detlef Bierstedt', 'min': 1300, **ym(pg, 2)},
                   {'id': 'p1', 'title': 'Kinder der Zeit', 'author': 'Adrian Tchaikovsky', 'min': 1000, **ym(pg, 1)},
                   {'id': 'g1', 'title': 'Der Hobbit', 'author': 'J.R.R. Tolkien', 'min': 650, 'owned': True, 'giftFrom': 'Oma', 'giftAt': '2026-12-24', **ym(pg, 1)}])
    pg.ev("hp.change(()=>{['m1','m2','m3'].forEach(i=>hp.toWish(hp.find(i)))},'')")
    pg.ev("hp.showTab('wish')"); pg.wait_for_timeout(100)


IDS = "[...document.querySelectorAll('#wres [data-wid]')].map(x=>x.dataset.wid)"


def test_merkliste_suchen_und_filtern(app):
    pg = app(); setup(pg)
    pg.click('#wq'); pg.keyboard.type('bierst'); pg.wait_for_timeout(100)
    assert pg.ev(IDS) == ['m3']
    assert pg.ev("document.activeElement.id") == 'wq'                                # Tippen geht ohne Unterbrechung weiter
    assert '1 von 3' in pg.ev("document.querySelector('#wres').textContent")
    assert pg.ev("document.querySelector('#wres .wn').textContent") == '3'          # echter Platz
    assert not pg.ev("!!document.querySelector('#wres [data-wgrip]')")               # Ziehen aus beim Suchen
    pg.click('[data-wqclr]'); pg.wait_for_timeout(100)
    assert pg.ev(IDS) == ['m1', 'm2', 'm3'] and pg.ev("!!document.querySelector('#wres [data-wgrip]')")
    for f, ids in [('own', ['m1']), ('nown', ['m2', 'm3']), ('gift', ['m2']), ('all', ['m1', 'm2', 'm3'])]:
        pg.click(f'[data-wf="{f}"]'); pg.wait_for_timeout(80)
        assert pg.ev(IDS) == ids, f


def test_suche_bleibt_beim_wechsel(app):
    pg = app(); setup(pg)
    pg.fill('#wq', 'momo'); pg.wait_for_timeout(100)
    pg.click('[data-wm=gift]'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#wq').value") == 'momo' and pg.ev(IDS) == ['m2']
    pg.fill('#wq', 'oma'); pg.click('[data-wm=got]'); pg.wait_for_timeout(100)
    assert pg.ev(IDS) == ['g1']                                                       # „Geschenk von“ wird gefunden
    pg.fill('#wq', 'xyz'); pg.wait_for_timeout(100)
    assert pg.ev(IDS) == []


def test_plan_zeigt_treffer_auf_der_merkliste(app):
    pg = app(); setup(pg)
    pg.ev("hp.showTab('plan')"); pg.fill('#q', 'sanderson'); pg.wait_for_timeout(150)
    assert '1 Treffer auf der Merkliste' in pg.ev("document.querySelector('#qwish').textContent")
    pg.click('#qwish'); pg.wait_for_timeout(200)
    assert pg.ev('hp.tab') == 'wish' and pg.ev("document.querySelector('#wq').value") == 'sanderson'
    assert pg.ev(IDS) == ['m1']

"""„Neu in dieser Version“ nach einem Update und „Was ist neu“ zum Nachlesen."""
from conftest import add_books


def popup(pg):
    pg.wait_for_timeout(2600)
    return pg.ev("document.querySelector('#ov2').classList.contains('hide')?null:document.querySelector('#sh2').innerText")


def test_neu_nach_update(app):
    pg = app()
    assert popup(pg) is None                                   # erster Start ohne Bücher: nichts
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'min': 300, 'year': 2027, 'month': 1}])
    pg.ev("hp.S.gam=false;hp.change(()=>{},'');localStorage.removeItem('hoerplan.seen')")
    pg.reload(); pg.wait_for_function('window.hp && hp.S')
    t = popup(pg)
    assert t and 'Neu in dieser Version' in t
    assert t.count('Version 23.12.') == min(10, pg.ev("hp.NEWS_N"))          # höchstens 10 Versionen
    assert pg.ev("'Version '+hp.vName(self.HP_VERSION)") in t                 # die neueste ist dabei
    pg.ev("document.querySelector('#sh2 [data-ngo]').click()"); pg.wait_for_timeout(300)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")
    pg.reload(); pg.wait_for_function('window.hp && hp.S')
    assert popup(pg) is None                                   # nur einmal
    # nur, was seit der zuletzt gesehenen Version neu ist
    pg.ev("localStorage.setItem('hoerplan.seen','2026-12-23-11')")
    pg.reload(); pg.wait_for_function('window.hp && hp.S')
    t = popup(pg)
    assert t and 'Merkliste: Bücher für irgendwann' not in t and 'Version 23.12.2026-11' not in t
    pg.ev('hp.closeSheet2()')
    # Nachlesen in der Anleitung
    pg.ev("hp.showTab('set');document.querySelector('#setguide').open=true;document.querySelector('#newsb').click()"); pg.wait_for_timeout(200)
    t = pg.ev("document.querySelector('#sh2').innerText")
    assert 'Was ist neu' in t and 'Merkliste' in t
    pg.ev("[...document.querySelectorAll('#sh2 [data-ngo]')].find(b=>b.closest('li').textContent.includes('Danke wie bei der Wunschliste')).click()"); pg.wait_for_timeout(300)
    assert pg.ev('hp.tab') == 'wish' and pg.ev("document.querySelector('#ov2').classList.contains('hide')")

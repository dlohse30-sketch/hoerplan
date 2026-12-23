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
    pg.click('#gopen'); pg.wait_for_timeout(300)
    assert 'Für wen' in pg.ev("document.querySelector('#glbox').textContent")      # noch keine Liste: erst anlegen
    pg.fill('#glin', 'Für Christina'); pg.click('#glok'); pg.wait_for_timeout(900)
    lid = pg.ev('hp.S.glCur')
    assert pg.ev(f"hp.giftList('{lid}').map(b=>b.id)") == ['w3', 'w2', 'w1']           # erste Liste: alle Wünsche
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
    assert pg.ev(f"hp.giftList('{lid}').map(b=>b.id)") == ['w3', 'w1', 'w2']
    add_books(pg, [{'id': 'w4', 'title': 'Neuer Wunsch', 'min': 300, 'gift': True, **ym(pg, 0)}])
    assert pg.ev(f"hp.giftList('{lid}').map(b=>b.id)") == ['w3', 'w1', 'w2']         # Neues kommt auf keine Liste
    assert pg.ev('hp.glNone().map(b=>b.id)') == ['w4']
    pg.ev('hp.giftShare()'); pg.wait_for_timeout(200)
    assert 'Neu – noch auf keiner Liste (1)' in pg.ev("document.querySelector('#gord').textContent")
    pg.click('#gauto'); pg.wait_for_timeout(100)
    assert pg.ev(f"hp.giftList('{lid}').map(b=>b.id)") == ['w3', 'w2', 'w1']
    pg.click('#gall'); pg.wait_for_timeout(100)
    assert pg.ev(f"hp.giftList('{lid}').map(b=>b.id)") == ['w3', 'w4', 'w2', 'w1']
    # Merkliste und Plan bleiben unberührt
    assert pg.ev("hp.find('w1').month") == ym(pg, 2)['month']
    assert pg.errors == []


def test_mehrere_bilder(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': f'g{i}', 'title': f'Wunsch {i}', 'min': 300, 'gift': True, **ym(pg, 1)} for i in range(14)])
    pg.ev("hp.S.gl.a={n:'A',o:[],i:hp.S.books.map(b=>b.id),x:[],sh:'',t:1};hp.giftShare('a')"); pg.wait_for_timeout(1200)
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
    pg.ev("hp.S.gl.a={n:'A',o:[],i:['l1','l2'],x:[],sh:'',t:1};hp.giftShare('a')"); pg.wait_for_timeout(800)
    m = pg.ev("document.querySelector('#gmiss').textContent")
    assert 'ohne Sprecher' in m and 'Elantris' in m and 'Worte' not in m
    pg.click('#gmiss [data-gfix="l2"]'); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelector('#f_t').value") == 'Elantris'


def test_benannte_listen(app):
    pg = app(); setup(pg)
    pg.ev("hp.change(()=>{for(const i of ['w1','w2','w3'])hp.find(i).gift=true},'')")
    pg.ev('hp.giftShare()'); pg.wait_for_timeout(300)
    pg.fill('#glin', 'Für Christina'); pg.click('#glok'); pg.wait_for_timeout(150)
    a = pg.ev('hp.S.glCur')
    assert a != 'std' and pg.ev(f"hp.S.gl['{a}'].n") == 'Für Christina'
    # zweite Liste startet leer, Bücher stehen unter „Auf anderen Listen“
    pg.select_option('#glsel', '__new'); pg.wait_for_timeout(100)
    pg.fill('#glin', 'Für Oma'); pg.click('#glok'); pg.wait_for_timeout(150)
    b = pg.ev('hp.S.glCur')
    assert pg.ev(f"hp.giftList('{b}').length") == 0
    assert 'Auf anderen Listen (3)' in pg.ev("document.querySelector('#gord').textContent")
    pg.check('[data-gid="w2"] [data-gx]'); pg.wait_for_timeout(150)
    assert pg.ev(f"hp.giftList('{b}').map(x=>x.id)") == ['w2']
    assert 'Der Process' not in pg.ev(f"hp.giftText(hp.giftList('{a}').filter(x=>x.id!=='w2'),hp.S.gopt)")
    # abwählen in der ersten Liste
    pg.select_option('#glsel', a); pg.wait_for_timeout(150)
    pg.uncheck('[data-gid="w2"] [data-gx]'); pg.wait_for_timeout(150)
    assert pg.ev(f"hp.giftList('{a}').map(x=>x.id)") == ['w3', 'w1']
    pg.click('[data-gid="w1"] [data-gup]'); pg.wait_for_timeout(100)
    assert pg.ev(f"hp.giftList('{a}').map(x=>x.id)") == ['w1', 'w3']
    # bleibt nach Neuladen, Umbenennen und Löschen
    pg.reload(); pg.wait_for_function('window.hp && hp.S'); pg.ev('hp.closeSheet2();hp.S.gam=false')
    assert pg.ev(f"hp.giftList('{a}').map(x=>x.id)") == ['w1', 'w3']
    pg.ev(f"hp.giftShare('{a}')"); pg.wait_for_timeout(200)
    assert pg.ev("document.querySelector('#glsel').value") == a
    pg.click('#glren'); pg.fill('#glin', 'Für Schatz'); pg.click('#glok'); pg.wait_for_timeout(100)
    assert pg.ev(f"hp.S.gl['{a}'].n") == 'Für Schatz'
    pg.click('#gldel'); pg.click('#cfok'); pg.wait_for_timeout(150)
    assert pg.ev(f"hp.S.gl['{a}'].del") is True and pg.ev("document.querySelector('#glsel').value") == b
    assert pg.errors == []


def test_doppelt_warnung_und_verschickt(app):
    pg = app(); setup(pg)
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.ev("hp.change(()=>{for(const i of ['w1','w2','w3'])hp.find(i).gift=true},'');"
          "hp.S.gl.a={n:'Für Oma',o:[],i:['w1'],x:[],sh:'2026-12-01',t:1};hp.S.gl.b={n:'Für Christina',o:[],i:['w1','w2'],x:[],sh:'',t:1}")
    pg.ev("hp.giftShare('b')"); pg.wait_for_timeout(300)
    li = "document.querySelector('[data-gid=\"w1\"]')"
    assert pg.ev(f"{li}.classList.contains('gdup')") and 'auch auf „Für Oma“' in pg.ev(f"{li}.textContent")
    pg.click('#gcopy'); pg.wait_for_timeout(200)
    assert pg.ev("document.querySelector('#cft').textContent") == 'Schon auf einer anderen Liste'
    pg.click('#cfno'); pg.wait_for_timeout(200)                                   # „Herausnehmen“
    assert pg.ev("hp.S.gl.b.i") == ['w2']
    pg.click('#gcopy'); pg.wait_for_timeout(300)                                  # jetzt ohne Doppelte
    assert pg.ev("document.querySelector('#cft').textContent") == 'Liste verschickt?'
    pg.click('#cfok'); pg.wait_for_timeout(200)
    assert pg.ev("hp.S.gl.b.sh") == pg.ev('hp.today()')
    # nicht verschickte Listen warnen nicht: w3 steht auf c (nie verschickt) und kommt auf a
    pg.ev("hp.S.gl.c={n:'Runde',o:[],i:['w3'],x:[],sh:'',t:1};hp.S.gl.a.i.push('w3')")
    assert pg.ev("hp.glDup('a').map(b=>b.id)") == []
    pg.ev('hp.closeSheet2()')
    pg.ev("hp.showTab('wish');document.querySelector('[data-wm=gift]').click()"); pg.wait_for_timeout(150)
    t = pg.ev("document.querySelector('.glov').textContent")
    assert 'verschickt am' in t and 'noch nicht verschickt' in t


def test_standard_faellt_weg(app):
    pg = app(); setup(pg)
    pg.ev("hp.change(()=>{for(const i of ['w1','w2','w3'])hp.find(i).gift=true},'');"
          "hp.S.gl={std:{n:'Standard',o:['w1'],x:[],t:1},lb:{n:'Eltern',o:[],x:['w2'],t:1}};hp.render()")
    assert [l[1]['n'] for l in pg.ev('hp.glLists()')] == ['Eltern']
    assert pg.ev("hp.S.gl.std.del") is True
    assert pg.ev("hp.giftList('lb').map(b=>b.id)") == ['w3', 'w1']              # bisherige Auswahl bleibt
    assert pg.ev("hp.giftList().length") == 3                                       # ohne Liste: alle Wünsche


def test_listen_ueber_drive(app, drive):
    A = app(); setup(A)
    A.ev("hp.change(()=>{for(const i of ['w1','w2'])hp.find(i).gift=true},'');hp.S.gl.lx={n:'Eltern',o:['w2'],i:['w2'],x:[],sh:'',t:Date.now()};hp.change(()=>{},'')")
    A.ev('hp.driveOn()'); A.wait_for_timeout(1200)
    B = app(); B.ev('hp.driveOn()'); B.wait_for_timeout(1500)
    assert B.ev("hp.S.gl.lx && hp.S.gl.lx.n") == 'Eltern'
    assert B.ev("hp.giftList('lx').map(b=>b.id)") == ['w2']


def test_listen_uebersicht(app):
    pg = app(); setup(pg)
    pg.ev("hp.change(()=>{for(const i of ['w1','w2','w3'])hp.find(i).gift=true},'');hp.S.gl.lb={n:'Eltern',o:[],i:['w1','w3'],x:[],sh:'',t:1}")
    pg.ev("hp.showTab('wish');document.querySelector('[data-wm=gift]').click()"); pg.wait_for_timeout(150)
    t = pg.ev("document.querySelector('.glov').textContent")
    assert 'Standard' not in t and 'Eltern' in t and '2 von 3' in t and 'noch auf keiner Liste' in t
    pg.click('[data-glopen="lb"]'); pg.wait_for_timeout(200)
    assert pg.ev("document.querySelector('#glsel').value") == 'lb'
    pg.ev('hp.closeSheet2()')
    pg.click('[data-glopen="__new"]'); pg.wait_for_timeout(200)
    assert pg.ev("!!document.querySelector('#glin')")


def test_deine_listen_aktualisiert_sich_sofort(app):
    pg = app(); setup(pg)
    pg.ev("hp.change(()=>{['w1','w2','w3'].forEach(i=>hp.find(i).gift=true)},'')")
    pg.ev("hp.showTab('wish')"); pg.wait_for_timeout(100)
    pg.click('[data-wm=gift]'); pg.wait_for_timeout(100)
    pg.click('#gopen'); pg.wait_for_timeout(800)
    pg.fill('#glin', 'Josua'); pg.click('#glok'); pg.wait_for_timeout(600)
    assert 'Josua' in pg.ev("document.querySelector('.glov').textContent")   # ohne Schließen schon sichtbar

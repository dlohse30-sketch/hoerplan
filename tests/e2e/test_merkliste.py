"""Merkliste, Lücken füllen, Reihen pausieren/beenden, Reihen-Abstand, Spotify-Art, Audible-Pause."""
from conftest import add_books

K = 'hp.curK()'


def ym(pg, d):
    """Monat relativ zu heute (0 = laufender Monat) als {year, month}"""
    k = pg.ev(K) + d
    return {'year': k // 12, 'month': k % 12 + 1}


def test_merkliste_grundlagen(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'p1', 'title': 'Geplant', 'min': 600, 'owned': True, **ym(pg, 1)},
                   {'id': 'w1', 'title': 'Irgendwann', 'min': 900, 'src': 'aud', **ym(pg, 2)},
                   {'id': 'w2', 'title': 'Auch irgendwann', 'min': 300, 'src': 'spo', **ym(pg, 3)}])
    pg.ev("hp.change(()=>{hp.toWish(hp.find('w1'));hp.toWish(hp.find('w2'))},'')")
    assert pg.ev('hp.wishList().map(b=>b.id)') == ['w1', 'w2']
    # zählt nirgends: Audible-Kaufbedarf, Spotify, Statistik, Planliste
    assert sum(r['need'] for r in pg.ev('hp.credPlan(6)')) == 0
    assert pg.ev(f'hp.spoNeed({K}+3)') == 0
    assert pg.ev("document.querySelectorAll('#list .row').length") == 1
    pg.ev("hp.showTab('stats')"); pg.wait_for_timeout(100)
    assert '2199' not in pg.ev("document.querySelector('#vstats').textContent")
    # Reiter Merkliste
    pg.ev("hp.showTab('wish')"); pg.wait_for_timeout(100)
    t = pg.ev("document.querySelector('#vwish').textContent")
    assert 'Irgendwann' in t and '2 Bücher' in t
    # Reihenfolge per Pfeiltaste
    pg.focus('[data-wid="w2"] [data-wgrip]'); pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(150)
    assert pg.ev('hp.wishList().map(b=>b.id)') == ['w2', 'w1']
    assert 'Platz 1 von 2' in pg.ev("document.querySelector('#tmsg').textContent")
    # Einplanen
    pg.click('[data-wid="w1"] [data-wplan]'); pg.wait_for_timeout(150)
    k = pg.ev(K) + 4
    pg.select_option('#wpk', str(k)); pg.click('#wpok'); pg.wait_for_timeout(150)
    b = pg.ev("hp.find('w1')")
    assert b['year'] * 12 + b['month'] - 1 == k and not b['pinned']
    # begonnenes Merkliste-Buch wandert in den laufenden Monat
    pg.ev("hp.change(()=>{const b=hp.find('w2');b.heard=30;b.status='run'},'')")
    b = pg.ev("hp.find('w2')")
    assert b['year'] * 12 + b['month'] - 1 == pg.ev(K)
    assert pg.errors == []


def test_bearbeiten_und_verschieben_ab_monat(app):
    pg = app(); pg.ev('hp.S.gam=false')
    bs = [{'id': f'b{i}', 'title': f'Buch {i}', 'min': 300, **ym(pg, i)} for i in range(5)]
    bs[3]['status'] = 'run'; bs[3]['heard'] = 20
    add_books(pg, bs)
    pg.ev("hp.showTab('wish');document.querySelector('#vwish details').open=true"); pg.wait_for_timeout(100)
    k = pg.ev(K) + 2
    pg.select_option('#wfrom', str(k)); pg.click('#wmove'); pg.wait_for_timeout(150); pg.click('#cfok'); pg.wait_for_timeout(200)
    assert pg.ev('hp.wishList().map(b=>b.id)') == ['b2', 'b4']                # laufendes b3 bleibt
    pg.ev('hp.undo()'); pg.wait_for_timeout(100)
    assert pg.ev('hp.wishList().length') == 0
    # im Buch: Merkliste als Ziel
    pg.ev("hp.openSheet('b1')"); pg.wait_for_timeout(100)
    pg.select_option('#f_y', str(pg.ev('hp.WK') // 12)); pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("hp.isWish(hp.find('b1'))")
    pg.ev("hp.openSheet('b1')"); pg.wait_for_timeout(100)
    assert pg.ev("!!document.querySelector('[data-a=plan]')") and not pg.ev("!!document.querySelector('[data-a=up]')")


def test_luecken_fuellen(app):
    pg = app(); pg.ev('hp.S.gam=false')
    pg.ev("hp.S.pm='own';hp.S.perDay=60;hp.S.cred={n:1,per:0,k:hp.curK()}")
    add_books(pg, [{'id': 'p1', 'title': 'Monat 1', 'min': 600, 'pinned': True, 'owned': True, **ym(pg, 1)},
                   {'id': 'p2', 'title': 'Monat 3', 'min': 1500, 'pinned': True, 'owned': True, **ym(pg, 3)},
                   {'id': 'r2', 'title': 'Reihe Band 2', 'series': 'Saga 2', 'min': 300, 'owned': True, **ym(pg, 9)},
                   {'id': 'r1', 'title': 'Reihe Band 1', 'series': 'Saga 1', 'min': 300, 'owned': True, **ym(pg, 9)},
                   {'id': 'big', 'title': 'Riesig', 'min': 5000, 'owned': True, **ym(pg, 9)},
                   {'id': 'a1', 'title': 'Audible A', 'min': 400, 'src': 'aud', **ym(pg, 9)},
                   {'id': 'a2', 'title': 'Audible B', 'min': 400, 'src': 'aud', **ym(pg, 9)}])
    pg.ev("hp.change(()=>{for(const id of ['r2','r1','big','a1','a2'])hp.toWish(hp.find(id))},'')")
    p = pg.ev('(()=>{const p=hp.computePlan(60,{fill:true,skip:new Set()});return p.fill.map(f=>[f.b.id,f.k-hp.curK()])})()')
    ids = [x[0] for x in p]
    assert 'big' not in ids                                  # passt nirgends
    assert ids.index('r1') < ids.index('r2') if 'r2' in ids else True   # Band 2 nie vor Band 1
    assert not ('r2' in ids and 'r1' not in ids)
    assert ids.count('a1') + ids.count('a2') == 1            # nur ein Guthaben
    assert all(1 <= k <= 3 for _, k in p)                    # ab nächstem Monat bis Planende
    # Vorschau: abwählen
    pg.ev('hp.previewReplan()'); pg.wait_for_timeout(150)
    pg.check('#rpfill'); pg.wait_for_timeout(150)
    n = pg.ev("document.querySelectorAll('[data-rpx]:checked').length")
    assert n == len(p)
    pg.uncheck(f'[data-rpx="{ids[0]}"]'); pg.wait_for_timeout(150)
    pg.click('#rpgo'); pg.wait_for_timeout(200)
    assert pg.ev(f"hp.isWish(hp.find('{ids[0]}'))")
    assert pg.ev('hp.S.fill') is True
    assert pg.errors == []


def test_reihe_pausieren_und_beenden(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 's1', 'title': 'Band 1', 'series': 'Weg 1', 'min': 300, 'status': 'done', 'heard': 300, 'done': '2026-01-05', **ym(pg, -2)},
                   {'id': 's2', 'title': 'Band 2', 'series': 'Weg 2', 'min': 300, **ym(pg, 1)},
                   {'id': 's4', 'title': 'Band 4', 'series': 'Weg 4', 'min': 300, **ym(pg, 2)}])
    L = pg.ev("hp.seriesList().find(s=>s.k==='Weg')")
    assert L['gaps'] == [3] and L['grp'] == 0
    pg.ev("hp.showTab('series')"); pg.wait_for_timeout(100)
    pg.ev("document.querySelector('[data-sst=pause]').click()"); pg.wait_for_timeout(150)
    pg.click('[data-ssa=wish]'); pg.wait_for_timeout(150)
    L = pg.ev("hp.seriesList().find(s=>s.k==='Weg')")
    assert L['st'] == 'pause' and L['gaps'] == [] and L['grp'] == 2 and L['wish'] == 2
    assert pg.ev('hp.wishList().length') == 2
    pg.ev('hp.undo()'); pg.wait_for_timeout(100)
    L = pg.ev("hp.seriesList().find(s=>s.k==='Weg')")
    assert L['st'] == '' and pg.ev('hp.wishList().length') == 0
    pg.ev("hp.serSet('Weg','end','keep')")
    L = pg.ev("hp.seriesList().find(s=>s.k==='Weg')")
    assert L['grp'] == 3 and L['nextB'] is None
    # bleibt nach Neuladen erhalten
    pg.reload(); pg.wait_for_function('window.hp && hp.S'); pg.ev('hp.closeSheet2()')
    assert pg.ev("hp.S.serSt['Weg'].st") == 'end'


def test_reihen_abstand(app):
    pg = app(); pg.ev('hp.S.gam=false')
    pg.ev("hp.S.pm='own';hp.S.perDay=600")
    add_books(pg, [{'id': 'a1', 'title': 'A1', 'series': 'A 1', 'min': 300, **ym(pg, 1)},
                   {'id': 'a2', 'title': 'A2', 'series': 'A 2', 'min': 300, **ym(pg, 1)},
                   {'id': 'a3', 'title': 'A3', 'series': 'A 3', 'min': 300, **ym(pg, 1)},
                   {'id': 'x1', 'title': 'X', 'min': 300, **ym(pg, 2)}])
    pg.ev('hp.S.gap=1')
    p = pg.ev('(()=>{const p=hp.computePlan(600);return {o:p.res.map(x=>x.b.id),m:p.gapMiss}})()')
    assert p['o'] == ['a1', 'x1', 'a2', 'a3'] and p['m'] == 1


def test_spotify_art_und_audible_pause(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'p', 'title': 'Plus', 'min': 600, 'src': 'spo', **ym(pg, 1)},
                   {'id': 'a', 'title': 'Album', 'min': 600, 'src': 'spo', 'spoT': 'album', **ym(pg, 1)},
                   {'id': 'g', 'title': 'Gekauft', 'min': 600, 'src': 'spo', 'owned': True, **ym(pg, 1)}])
    assert pg.ev(f'hp.spoNeed({K}+1)') == 600
    pg.ev("hp.openSheet('p')"); pg.wait_for_timeout(100)
    assert pg.ev("!document.querySelector('#f_spw').classList.contains('hide')")
    pg.click('[data-spt=album]'); pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("hp.find('p').spoT") == 'album' and pg.ev(f'hp.spoNeed({K}+1)') == 0
    pg.ev("hp.S.cred={n:0,per:1,k:hp.curK()};hp.S.cpz={a:hp.curK()+1,b:hp.curK()+2}")
    bal = [r['bal'] for r in pg.ev('hp.credPlan(5)')]
    assert bal == [0, 0, 0, 1, 2]


def test_monatsaufgabe_ignoriert_merkliste(app):
    pg = app()
    add_books(pg, [{'id': 'm1', 'title': 'Diesen Monat', 'min': 300, **ym(pg, 0)},
                   {'id': 'm2', 'title': 'Doch irgendwann', 'min': 300, **ym(pg, 0)}])
    pg.ev('hp.S.qst={};hp.questEnsure();hp.closeSheet2()')
    k = pg.ev(K)
    assert len(pg.ev(f'hp.qPlanBooks(hp.S.qst[{k}],{k}).filter(y=>y.b)')) == 2
    pg.ev("hp.change(()=>hp.toWish(hp.find('m2')),'')")
    L = pg.ev(f'hp.qPlanBooks(hp.S.qst[{k}],{k})')
    assert [x['id'] for x in L if x.get('b')] == ['m1'] and any(x.get('wish') for x in L)
    # ein Merkliste-Buch, das mitten im Monat eingeplant wird, kommt nicht dazu
    add_books(pg, [{'id': 'w9', 'title': 'Neu dazu', 'min': 300, **ym(pg, 4)}])
    pg.ev("hp.change(()=>{hp.toWish(hp.find('w9'))},'');hp.change(()=>hp.fromWish(hp.find('w9'),hp.curK()),'')")
    assert 'w9' not in [x['id'] for x in pg.ev(f'hp.qPlanBooks(hp.S.qst[{k}],{k})')]


def test_import_auf_die_merkliste(app):
    pg = app(); pg.ev('hp.S.gam=false')
    pg.ev("hp.buildImport([{title:'Neu für später',author:'X',lengthMin:300},{title:'Schon begonnen',lengthMin:300,remainingMin:100}])"); pg.wait_for_timeout(150)
    pg.select_option('#impwhere', 'wish'); pg.wait_for_timeout(50)
    assert not pg.ev("document.querySelector('#impwn').classList.contains('hide')")
    pg.click('#impgo'); pg.wait_for_timeout(200)
    assert pg.ev("hp.isWish(hp.S.books.find(b=>b.title==='Neu für später'))")
    assert not pg.ev("hp.isWish(hp.S.books.find(b=>b.title==='Schon begonnen'))")


def test_player_leiste_unlesbar_fragt(app):
    pg = app(); pg.ev('hp.S.gam=false')
    add_books(pg, [{'id': 'r', 'title': 'Der Rhythmus des Krieges', 'min': 1935, **ym(pg, 1)},
                   {'id': 's', 'title': 'Die Splitter der Macht', 'min': 1900, 'heard': 100, 'status': 'run', **ym(pg, 0)}])
    txt = 'Der Rhythmus des Krieges\nHörbuch · 32h 15m\nVON GESPROCHEN VON\nBrandon Sanderson Detlef Bierstedt\nAbspielen\niS | Kapitel 1\n28 St. 39 M. verbleibend'
    pg.ev('t=>hp.buildImport(hp.parseBooksText(t,hp.S.books))', txt); pg.wait_for_timeout(150)
    opts = pg.ev("[...document.querySelectorAll('[data-pr] option')].map(o=>o.value)")
    assert opts == ['', 's']                                   # keinem oder einem laufenden Buch
    pg.select_option('[data-pr]', 's'); pg.click('#impgo'); pg.wait_for_timeout(200)
    assert pg.ev("hp.find('s').heard") == 1900 - 1719
    assert pg.ev("hp.find('r').heard") == 0
    # „keinem“ ändert nichts
    pg.ev('t=>hp.buildImport(hp.parseBooksText(t,hp.S.books))', txt.replace('28 St. 39 M.', '20 St. 0 M.')); pg.wait_for_timeout(150)
    pg.click('#impgo'); pg.wait_for_timeout(200)
    assert pg.ev("hp.find('s').heard") == 1900 - 1719

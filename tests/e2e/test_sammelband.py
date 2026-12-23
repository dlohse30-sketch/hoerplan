"""Sammelband: aufteilen, Hörstand, Import, Ersetzen gekürzter Ausgaben, Monatsaufgabe."""
from conftest import add_books, ocr_text

NARNIA = 'The Chronicles of Narnia Complete Audio Collection'


def split(pg, bid, click_per=None):
    pg.ev(f"hp.closeSheet2();hp.openSheet('{bid}');document.querySelector('#shc [data-a=split]').click()")
    pg.wait_for_timeout(150)
    if click_per is not None:
        pg.ev(f"document.querySelector('#colper [data-cp=\"{click_per}\"]').click()")
    pg.ev("document.querySelector('#colgo').click()"); pg.wait_for_timeout(250)


def kids(pg):
    return pg.ev("hp.S.books.filter(b=>b.cid).sort((a,b)=>a.ci-b.ci).map(b=>({t:b.title,s:b.status,h:b.heard,m:b.min,n:b.narrator,ym:b.year+'-'+b.month,own:b.owned}))")


def test_sherlock_aufteilen_guthaben_hoerstand_zusammenfuegen(app):
    pg = app()
    add_books(pg, [{'id': 'sh', 'title': 'Sherlock Holmes: The Definitive', 'author': 'Arthur Conan Doyle', 'narrator': 'Stephen Fry',
                    'min': 4317, 'src': 'aud', 'year': 2026, 'month': 12},
                   {'id': 'x', 'title': 'Anderes', 'min': 600, 'src': 'aud', 'year': 2026, 'month': 12}])
    pg.ev("hp.S.cred={n:2,per:1,k:-1}")
    need = pg.ev("hp.credPlan(12).map(r=>r.need).join(',')")
    split(pg, 'sh')
    k = kids(pg)
    assert len(k) == 9 and sum(x['m'] for x in k) == 4317 and k[0]['t'] == 'A Study in Scarlet'
    assert pg.ev("hp.credPlan(12).map(r=>r.need).join(',')") == need          # Band wird nur einmal gekauft
    # Hörstand „Rest im Sammelband“: 60 Std. übrig → Buch 1 und 2 fertig
    pg.ev("hp.openStand(hp.S.books.find(b=>b.ci===1).id)"); pg.click('#hsmode [data-hm=crem]')
    pg.fill('#hsh', '60'); pg.fill('#hsm', '0'); pg.click('#hssave'); pg.wait_for_timeout(200)
    k = kids(pg)
    assert [x['s'] for x in k[:3]] == ['done', 'done', 'run']
    # Import erkennt den Band wieder
    pg.ev(f"hp.buildImport([{{title:'Sherlock Holmes: The Definitive Collection',remainingMin:3000,owned:true}}])"); pg.wait_for_timeout(150)
    pg.click('#impgo'); pg.wait_for_timeout(200)
    assert all(x['own'] for x in kids(pg))
    # zusammenfügen
    pg.ev("hp.closeSheet2();hp.openSheet(hp.S.books.find(b=>b.ci===3).id)"); pg.ev('hp.closeSheet2()')
    pg.click('#shc [data-a=join]'); pg.click('#cfok'); pg.wait_for_timeout(200)
    assert pg.ev("hp.S.books.filter(b=>/Sherlock/.test(b.title)).map(b=>b.min)") == [4317]


def test_narnia_sprecher_und_ersetzen_gekuerzter_ausgaben(app):
    pg = app()
    T = ['Das Wunder von Narnia', 'Der König von Narnia', 'Der Ritt nach Narnia', 'Prinz Kaspian von Narnia',
         'Die Reise auf der Morgenröte', 'Der silberne Sessel', 'Der letzte Kampf']
    books = []
    for i, t in enumerate(T):
        k = 2026 * 12 + 10 + i
        books.append({'id': f'n{i+1}', 'title': t, 'series': f'Die Chroniken von Narnia {i+1}', 'min': 150,
                      'year': k // 12, 'month': k % 12 + 1, 'src': 'aud'})
    books[0].update(status='done', heard=150, done='2026-11-20')
    books.append({'id': 'col', 'title': NARNIA, 'author': 'C. S. Lewis', 'narrator': 'Kenneth Branagh, Alex Jennings und mehr',
                  'min': 2025, 'year': 2026, 'month': 12, 'src': 'aud', 'owned': True})
    add_books(pg, books)
    split(pg, 'col')
    k = kids(pg)
    assert len(k) == 7 and sum(x['m'] for x in k) == 2025
    assert [x['n'] for x in k][:2] == ['Kenneth Branagh', 'Michael York']
    assert k[0]['s'] == 'done' and k[1]['ym'] == '2026-12' and k[2]['ym'] == '2027-1'  # Monate der alten Bücher
    assert pg.ev("hp.S.books.filter(b=>!b.cid).length") == 0


def test_hoerstand_screenshot_narnia(app):
    pg = app()
    add_books(pg, [{'id': 'col', 'title': NARNIA, 'author': 'C. S. Lewis', 'min': 2025, 'year': 2026, 'month': 12}])
    split(pg, 'col')
    for name, done, heard in [('player-narnia-2.txt', 0, 42), ('player-narnia-3.txt', 1, 45)]:
        pg.ev('t=>{window.__ocrStub=[t]}', ocr_text(name))
        pg.ev('hp.closeSheet2();hp.openStand()')
        pg.set_input_files('#hsf', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
        pg.wait_for_function("/Sammelband/.test((document.querySelector('#hsmsg')||{}).textContent||'')")
        pg.click('#hssave'); pg.wait_for_timeout(200)
        k = kids(pg)
        assert sum(1 for x in k if x['s'] == 'done') == done and k[done]['h'] == heard, (name, k[:2])


def test_import_checkbox_und_liste_als_text(app):
    pg = app()
    pg.ev("hp.buildImport([{title:'Sherlock Komplett',author:'Doyle',lengthMin:4317},{title:'Normales Buch',lengthMin:600}])")
    pg.wait_for_timeout(150)
    pg.ev("document.querySelector('#sh2 [data-col=\"0\"]').click()"); pg.click('#impgo'); pg.wait_for_timeout(500)
    assert pg.ev("!!document.querySelector('#colgo')")
    pg.click('#colpaste'); pg.fill('#coltx', ocr_text('col-gemini-sherlock.txt')); pg.click('#coltxgo'); pg.wait_for_timeout(150)
    assert '9 Bücher' in pg.ev("document.querySelector('#sh2 [role=status]').innerText")
    assert '✓' in pg.ev("document.querySelector('#colsum').innerText")


def test_monatsaufgabe_liste_ersetzen_und_haken(app):
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'min': 1800, 'year': 2026, 'month': 12, 'status': 'done', 'heard': 1800, 'done': '2026-12-10'},
                   {'id': 'col', 'title': NARNIA, 'min': 2025, 'year': 2026, 'month': 12, 'owned': True, 'src': 'aud'}])
    pg.ev("""(()=>{hp.S.qst={};hp.questEnsure();hp.closeSheet2();const q=hp.S.qst[hp.curK()];q.ids=['h','x1','x2','x3'];
      q.nm={h:'Held aller Zeiten',x1:'Das Wunder von Narnia',x2:'Der König von Narnia',x3:'Der Ritt nach Narnia'};
      q.a[0]={t:'plan',l:1};q.st[q.v?hp.qKey(q.a[0]):'plan']='2026-12-20';hp.qSave();hp.render()})()""")
    plan = "(()=>{const q=hp.questEnsure(),x=hp.qTasks(q).find(t=>t.t==='plan');return hp.qEval(q,hp.curK(),x).ok})()"
    assert pg.ev(plan) is True                                  # alter Haken
    pg.ev("hp.showTab('ach');document.querySelector('.qpl').open=true")
    pg.click('[data-qrep="x1"]'); pg.click('#qrepok'); pg.wait_for_timeout(200)
    assert pg.ev(plan) is False                                 # nach dem Ersetzen neu bewertet
    split(pg, 'col')
    titles = pg.ev("hp.qPlanBooks(hp.S.qst[hp.curK()],hp.curK()).map(y=>y.b?y.b.title:'-')")
    assert titles == ['Held aller Zeiten', "The Magician's Nephew", 'The Lion, the Witch and the Wardrobe', 'The Horse and His Boy']
    assert pg.ev("hp.S.books.filter(b=>b.cid&&b.ci<=3).every(b=>b.year===2026&&b.month===12)")

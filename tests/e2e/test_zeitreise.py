"""Zeitreise: Monats- und Jahreswechsel mit vorgestellter Uhr (Dezember 2026 → Januar 2027)."""
from conftest import add_books


def goto(pg, when):
    """Uhr verstellen und die App neu öffnen – wie am nächsten Morgen."""
    pg.clock.set_system_time(when)
    pg.reload(); pg.wait_for_function('window.hp && hp.S'); pg.wait_for_timeout(1500)


def sheets(pg, n=4):
    """Nacheinander aufgehende Zusatzfenster einsammeln (Überschriften) und schließen."""
    seen = []
    for _ in range(n):
        h = pg.ev("(()=>{const o=document.querySelector('#ov2');if(o.classList.contains('hide'))return null;const h=document.querySelector('#sh2 h3');return h?h.textContent:'?'})()")
        if h:
            seen.append(h); pg.ev('hp.closeSheet2()')
        pg.wait_for_timeout(900)
    return seen


def dezember_gemeistert(pg):
    add_books(pg, [{'id': 'd1', 'title': 'Dezember fertig', 'min': 600, 'year': 2026, 'month': 12},
                   {'id': 'j1', 'title': 'Januar-Buch', 'min': 600, 'year': 2027, 'month': 1},
                   {'id': 'j2', 'title': 'Noch ein Januar-Buch', 'min': 400, 'year': 2027, 'month': 1}])
    pg.ev("hp.S.qst={};hp.questEnsure();hp.closeSheet2()")


def test_monats_und_jahreswechsel(app):
    pg = app(time='2026-12-01T09:00:00+03:00')
    dezember_gemeistert(pg)
    dez = 2026 * 12 + 11
    assert pg.ev('hp.curK()') == dez
    # 20. Dezember: Wahlfrist (7 Tage) ist vorbei → dritte Aufgabe automatisch „normal“
    goto(pg, '2026-12-20T09:00:00+03:00')
    assert pg.ev(f'hp.qTasks(hp.S.qst[{dez}]).length') == 3
    # alle drei Aufgaben erledigen → Ziehung
    pg.ev(f"""(()=>{{const q=hp.S.qst[{dez}];for(const x of hp.qTasks(q))q.st[q.v?hp.qKey(x):x.t]=hp.today();hp.qSave()}})()""")
    ev = pg.ev('hp.questEvents().map(e=>e.t)')
    assert any('gemeistert' in t for t in ev), ev
    # Neujahr: Dezember eingefroren, Januar neu, Rückblick und Aufgabenwahl
    goto(pg, '2027-01-01T09:00:00+03:00')
    jan = 2027 * 12
    assert pg.ev('hp.curK()') == jan
    seen = sheets(pg)
    assert any('Dezember' in h for h in seen), seen                    # Monatsrückblick
    assert any('dritte Aufgabe für Januar' in h for h in seen), seen   # Aufgabenwahl
    assert pg.ev(f'hp.S.qst[{dez}].fz.n') == 3
    assert pg.ev(f'hp.S.qst[{jan}].c') == '2027-01-01'
    assert pg.ev(f"hp.qState().L.find(m=>m.k==={dez}).st") == 'gem'
    assert 'Januar 2027' in pg.ev("document.querySelector('#mname').textContent")
    assert pg.ev(f'hp.S.qst[{jan}].ids.sort()') == ['j1', 'j2']
    # Änderungen an Dezember-Büchern ändern das eingefrorene Ergebnis nicht mehr
    pg.ev("hp.change(()=>{hp.S.books=hp.S.books.filter(b=>b.id!=='d1')},'')")
    assert pg.ev(f"hp.qState().L.find(m=>m.k==={dez}).st") == 'gem'
    # 9. Januar: Frist abgelaufen, keine Aufgabenwahl mehr, dritte Aufgabe automatisch
    goto(pg, '2027-01-09T09:00:00+03:00')
    assert not any('dritte Aufgabe' in h for h in sheets(pg, 2))
    assert pg.ev(f'hp.qTasks(hp.S.qst[{jan}]).length') == 3


def test_pause_im_wahlfenster_und_danach(app):
    pg = app(time='2027-01-03T09:00:00+03:00')
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'min': 600, 'year': 2027, 'month': 1}])
    jan = 2027 * 12
    pg.ev('hp.S.qst={};hp.questEnsure();hp.closeSheet2()')
    pg.ev('hp.setPause(true)')                       # in den ersten 7 Tagen: gilt sofort
    assert pg.ev(f'hp.S.qst[{jan}].pz') is True
    goto(pg, '2027-01-20T09:00:00+03:00')
    pg.ev('hp.setPause(false)')                      # danach: gilt ab Februar
    assert pg.ev(f'hp.S.qst[{jan}].pz') is True
    assert 'Feb 2027' in pg.ev('hp.pauseText()')
    goto(pg, '2027-02-02T09:00:00+03:00')
    assert not pg.ev(f'hp.S.qst[{jan}+1].pz')

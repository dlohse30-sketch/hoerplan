/* Hörplan – fenster: Zusatzfenster öffnen/schließen, Meldungen (toast) und Rückfragen (ask) */
function openSheet2(html){$('#sh2').innerHTML='<div class="shxw"><button type="button" class="shx" data-close aria-label="Fenster schließen">✕</button></div>'+html;$('#ov2').classList.remove('hide');document.body.style.overflow='hidden'}
/* Nur ein Zusatzfenster-Zustand ist aktiv: sheetOnly(k) setzt alle anderen zurück */
function sheetOnly(k){if(k!=='cal'&&typeof calOpen!=='undefined')calOpen=false;if(k!=='imp')imp=null;if(k!=='again')again=null;if(k!=='ob')ob=null;if(k!=='card'){if(card&&card.url)URL.revokeObjectURL(card.url);card=null}if(k!=='stand')stand=null;if(k!=='rp'&&rp){rp=false;rpD=null;pdCache=null;try{renderHero()}catch(e){}}}
function closeSheet2(){$('#ov2').classList.add('hide');document.body.style.overflow='';sheetOnly('')}
function toast(msg,canUndo){$('#tmsg').textContent=msg;$('#tundo').classList.toggle('hide',!canUndo);$('#toast').classList.remove('hide');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.add('hide'),5000)}
function ask(t,m,ok){return new Promise(r=>{$('#cft').textContent=t;$('#cfm').textContent=m;$('#cfok').textContent=ok;$('#cf').classList.remove('hide');const done=v=>{$('#cf').classList.add('hide');$('#cfok').onclick=$('#cfno').onclick=null;r(v)};$('#cfok').onclick=()=>done(true);$('#cfno').onclick=()=>done(false);$('#cfok').focus()})}

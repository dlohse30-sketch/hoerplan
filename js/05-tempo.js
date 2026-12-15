/* Hörplan – 05-tempo (Teil der App, wird in dieser Reihenfolge geladen) */
/* ---------- Tempo und Umplanen ---------- */
function measurePace(){
  const cur=curK(),w=C().paceWin||6;let s=0,den=0;
  for(let k=cur-w;k<cur;k++)den+=dimK(k)*facK(k);
  {const bm=doneByMonth(S.books);for(let k=cur-w;k<cur;k++)s+=(bm[k]||{min:0}).min}
  return s>0?{d:s/den,measured:true}:{d:2400/30.44,measured:false};
}
function requiredD(G){
  const top=computePlan(1440);if(top.endNew>G)return null;
  let lo=1,hi=1440;for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(computePlan(mid).endNew<=G)hi=mid;else lo=mid}
  return hi;
}
function paceDay(){
  if(!rpD&&pdCache)return pdCache;const r=paceDay0();if(!rpD)pdCache=r;return r}
function paceDay0(){
  const mp=measurePace();
  if(C().pm==='own')return{d:C().perDay*S.speed,label:`eigener Wert: ${hm(C().perDay)} Std. pro Tag`};
  if(C().pm==='goal'){const G=C().goal>=0?C().goal:computePlan(mp.d).endOld,r=requiredD(G);
    if(r)return{d:r,label:`Zieldatum ${mLabel(G)}: ${hm(r/S.speed)} Std. pro Tag nötig`,goal:G};
    return{d:mp.d,label:`Zieldatum ${mLabel(G)} nicht erreichbar – gemessenes Tempo`,goal:G,fail:true}}
  const d=mp.d*(1+C().corr/100);
  return{d,label:mp.measured?`gemessen über ${C().paceWin} Monat${C().paceWin>1?'e':''}${C().corr?` ${C().corr>0?'+':'−'}${Math.abs(C().corr)} %`:''}`:'noch zu wenig Daten – 40 Std. pro Monat angenommen',measured:mp.measured};
}
function computePlan(dIn){
  const t=new Date(),cur=curK(),dim=dimK(cur),left=dim-t.getDate()+1;
  const d=dIn??paceDay().d,pinRem={},queue=[];
  for(const b of S.books){if(!isOpen(b))continue;const k=kOf(b);if(b.pinned&&k>=cur)pinRem[k]=(pinRem[k]||0)+rem(b);else queue.push(b)}
    queue.sort((a,b)=>{const ra=a.status==='run'&&kOf(a)<=cur,rb=b.status==='run'&&kOf(b)<=cur;return (rb-ra)||kOf(a)-kOf(b)||a.order-b.order});
  {const sn=serNum,g={};
   queue.forEach((b,i)=>{if(b.status==='run'||b.reOf)return;const n=sn(b);if(!(n>=1))return;const s=serKey(b);(g[s]=g[s]||[]).push(i)});
   for(const s in g){const ix=g[s];if(ix.length<2)continue;const bs=ix.map(i=>queue[i]).sort((a,b)=>sn(a)-sn(b)||a.order-b.order);ix.forEach((i,j)=>queue[i]=bs[j])}}
  const cap=k=>d*facK(k)*(k===cur?left:dimK(k))-(pinRem[k]||0);
  const res=[];let k=cur,used=0;
  for(const b of queue){
    const r=Math.max(rem(b),1);let guard=0;
    while(guard++<1200){const c=cap(k);if(used>0?used+r/2<=c:(c>0&&!(k===cur&&r/2>c)))break;k++;used=0}
    res.push({b,k});used+=r;
  }
  let endOld=-1,endNew=-1,moved=[];
  for(const b of S.books)if(isOpen(b))endOld=Math.max(endOld,kOf(b));
  for(const k2 in pinRem)endNew=Math.max(endNew,+k2);
  let seqE=0,seqL=0;
  for(const x of res){endNew=Math.max(endNew,x.k);const old=kOf(x.b);if(x.k!==old)moved.push({b:x.b,from:old,to:x.k,o:x.k>old?-1e6+(++seqL)*10:1e6+(++seqE)*10})}
  const backlog=sum(S.books.filter(b=>isOpen(b)&&kOf(b)<cur),rem);
  return{P:d*30.44,d,moved,endOld,endNew,backlog,cur,res};
}
function renderHint(){try{renderHint0()}catch(e){}}
function renderHint0(){
  const el=$('#hint');el.classList.add('hide');
  if(!S.books.length||store.mode==='loading')return;
  const p=computePlan();if(!p.moved.length||S.dismissed===p.cur)return;
  const t=new Date(),dim=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();
  const bs=S.books.filter(b=>kOf(b)===p.cur),P0=sum(bs,planOf),H0=sum(bs,heardOf),behind=P0*t.getDate()/dim-H0;
  let msg='';
  if(p.backlog>600)msg=`Aus früheren Monaten sind noch ${fmt(p.backlog/S.speed)} offen.`;
  else if(behind>600)msg=`Du liegst in diesem Monat ${fmt(behind/S.speed)} hinter dem Plan.`;
  else{const left=dim-t.getDate()+1,R0=sum(bs,rem),pd=p.d*facK(p.cur);if(R0&&R0/left>1.3*pd)msg=`Das Pensum (${hm(R0/left/S.speed)} Std./Tag) liegt deutlich über deinem Tempo (${hm(pd/S.speed)} Std./Tag).`}
  if(!msg&&Math.abs(p.endNew-p.endOld)>=2)msg=`Dein Plan passt nicht zu deinem Tempo (${hm(p.d/S.speed)} Std. pro Tag): Planende wäre ${mLabel(p.endNew)} statt ${mLabel(p.endOld)}.`;
  if(!msg)return;
  $('#hintx').textContent=msg+' Plan anpassen?';el.classList.remove('hide');
}
function openSheet2(html){$('#sh2').innerHTML='<div class="shxw"><button type="button" class="shx" data-close aria-label="Fenster schließen">✕</button></div>'+html;$('#ov2').classList.remove('hide');document.body.style.overflow='hidden'}
/* Nur ein Zusatzfenster-Zustand ist aktiv: sheetOnly(k) setzt alle anderen zurück */
function sheetOnly(k){if(k!=='cal'&&typeof calOpen!=='undefined')calOpen=false;if(k!=='imp')imp=null;if(k!=='again')again=null;if(k!=='ob')ob=null;if(k!=='gen'){if(gen&&gen.ctl)gen.ctl.abort();gen=null}if(k!=='card'){if(card&&card.url)URL.revokeObjectURL(card.url);card=null}if(k!=='stand')stand=null;if(k!=='rp'&&rp){rp=false;rpD=null;pdCache=null;try{renderHero()}catch(e){}}}
function closeSheet2(){$('#ov2').classList.add('hide');document.body.style.overflow='';sheetOnly('')}
const rpChanged=()=>rp&&rpD&&JSON.stringify(rpD)!==rp0;
$('#ov2').addEventListener('click',async e=>{if(e.target.id==='ov2'||e.target.closest('[data-close]')){if(rpChanged()&&!(await ask('Änderungen verwerfen?','Deine Tempo-Einstellungen wurden noch nicht übernommen.','Verwerfen')))return;closeSheet2()}});
let rp=false;
const FACS=[0.5,0.75,1,1.25,1.5,2],fx=v=>'×'+String(v).replace('.',',');
function previewReplan(){
  sheetOnly('rp');const cur=curK();
  rpD=JSON.parse(JSON.stringify(paceOut()));rp0=JSON.stringify(rpD);rp=true;
  if(!(rpD.goal>cur)){rpD.goal=Math.max(cur+1,computePlan(measurePace().d).endOld);rp0=JSON.stringify(rpD)}
  const gv=`${Math.floor(C().goal/12)}-${String(C().goal%12+1).padStart(2,'0')}`,gmin=`${Math.floor((cur+1)/12)}-${String((cur+1)%12+1).padStart(2,'0')}`;
  const seas=MS.map((n,i)=>`<label class="sf"><span>${n}</span><select data-seas="${i+1}">${FACS.map(v=>`<option value="${v}"${(+C().seas[i+1]||1)===v?' selected':''}>${fx(v)}</option>`).join('')}</select></label>`).join('');
  openSheet2(`<h3>Plan an dein Tempo anpassen</h3>
  <div class="seg" id="rpmode"><button type="button" class="chip" data-pm="meas">Gemessen</button><button type="button" class="chip" data-pm="own">Eigener Wert</button><button type="button" class="chip" data-pm="goal">Zieldatum</button></div>
  <div data-pane="meas">
    <label class="f" for="rpw">Tempo messen über</label>
    <select id="rpw" class="sel">${Array.from({length:12},(_,i)=>`<option value="${i+1}">die letzten ${i+1} Monat${i?'e':''}</option>`).join('')}</select>
    <label class="f" for="rpc">Korrektur: <span id="rpcv"></span></label>
    <input type="range" id="rpc" min="-20" max="20" step="5" class="rng" aria-label="Korrektur in Prozent">
  </div>
  <div data-pane="own">
    <label class="f" for="rpo">Hörzeit pro Tag: <span id="rpov"></span></label>
    <input type="range" id="rpo" min="15" max="300" step="15" class="rng" aria-label="Hörzeit pro Tag">
  </div>
  <div data-pane="goal">
    <label class="f" for="rpg">Plan fertig bis</label>
    <input type="month" id="rpg" class="sel" min="${gmin}" value="${gv}">
  </div>
  <details class="box sd"><summary>Monatsfaktoren (z. B. Ferien) <span id="rpsn" class="meta"></span></summary>
    <p class="meta">In Monaten mit ×1,5 planst du anderthalbmal so viel, mit ×0,5 halb so viel.</p>
    <div class="sg">${seas}</div></details>
  <div id="rpout"></div>
  <div class="acts"><button class="btn pri" id="rpgo">Übernehmen</button><button class="btn" data-close>Abbrechen</button></div>`);
  $('#rpw').value=String(C().paceWin);$('#rpc').value=C().corr;$('#rpo').value=C().perDay;
  rpUpdate();
}
function rpUpdate(){
  if(!rp)return;
  for(const x of document.querySelectorAll('#rpmode [data-pm]'))x.setAttribute('aria-pressed',x.dataset.pm===C().pm);
  for(const x of document.querySelectorAll('[data-pane]'))x.classList.toggle('hide',x.dataset.pane!==C().pm);
  const mp=measurePace();
  $('#rpcv').textContent=(C().corr>0?'+':C().corr<0?'−':'±')+Math.abs(C().corr)+' %';
  $('#rpov').textContent=`${hm(C().perDay)} Std. ≈ ${hrs(C().perDay*30.44)} pro Monat`;
  const ns=Object.values(C().seas).filter(v=>+v!==1).length;$('#rpsn').textContent=ns?`(${ns} gesetzt)`:'';
  const pd=paceDay(),p=computePlan(pd.d);
  let head=`<p class="meta">Tempo: <b>${hm(pd.d/S.speed)} Std. pro Tag</b> ≈ ${hrs(pd.d*30.44)} pro Monat · ${esc(pd.label)}</p>`;
  if(C().pm==='meas'&&mp.measured&&C().corr)head+=`<p class="meta">Ohne Korrektur: ${hm(mp.d/S.speed)} Std. pro Tag</p>`;
  if(C().pm==='goal'&&!pd.fail&&pd.d/S.speed>300)head+=`<p class="meta w1">Das sind mehr als 5 Std. pro Tag.</p>`;
  if(C().pm==='goal'&&pd.fail)head+=`<p class="meta w1">Das Ziel ist nicht erreichbar, weil feste Bücher später liegen. Gezeigt wird dein gemessenes Tempo.</p>`;
  const ch=rpChanged(),go=$('#rpgo');
  const ro=p.res.some((x,i)=>x.b.order!==(i+1)*10);
  if(!p.moved.length){$('#rpout').innerHTML=head+`<div class="big2">Dein Plan passt schon</div><p>Planende: <b>${mLabel(p.endOld)}</b></p>`;go.disabled=!ch&&!ro;go.textContent=ch?'Nur Tempo speichern':'Übernehmen';return}
  go.disabled=false;go.textContent='Übernehmen';
  const list=p.moved.slice(0,12).map(x=>`<li><span><b>${esc(x.b.title)}</b><span class="meta">${mShort(x.from)} → ${mShort(x.to)}</span></span></li>`).join('');
  $('#rpout').innerHTML=head+`<div class="big2">${p.moved.length} Bücher verschieben sich</div>
  <p>Planende: <b>${mLabel(p.endOld)}</b> → <b>${mLabel(p.endNew)}</b></p>
  <ul class="chg">${list}</ul>${p.moved.length>12?`<p class="meta">… und ${p.moved.length-12} weitere.</p>`:''}
  <p class="meta">Gehörte und als „fest“ markierte Bücher bleiben. Mit ↶ kannst du alles rückgängig machen.</p>`;
}
function rpSave(){rpUpdate()}
$('#sh2').addEventListener('click',e=>{
  if(!rp)return;
  const m=e.target.closest('[data-pm]');if(m){C().pm=m.dataset.pm;rpSave();return}
  if(e.target.id==='rpgo'){const q=computePlan(),nd=JSON.parse(JSON.stringify(rpD));if(!q.moved.length&&!rpChanged()&&!q.res.some((x,i)=>x.b.order!==(i+1)*10))return;rp=false;rpD=null;
    change(()=>{Object.assign(S,nd);q.res.forEach((x,i)=>{const y=Math.floor(x.k/12),m=x.k%12+1,o=(i+1)*10;if(x.b.year!==y)x.b.year=y;if(x.b.month!==m)x.b.month=m;if(x.b.order!==o)x.b.order=o})},q.moved.length?`Plan angepasst: ${q.moved.length} Bücher verschoben`:'Tempo gespeichert');
    S.dismissed=-1;persist();closeSheet2();render()}
});
$('#sh2').addEventListener('input',e=>{
  if(!rp)return;const id=e.target.id;
  if(id==='rpc'){C().corr=+e.target.value;rpSave()}
  if(id==='rpo'){C().perDay=+e.target.value;rpSave()}
});
$('#sh2').addEventListener('change',e=>{
  if(!rp)return;const id=e.target.id;
  if(id==='rpw'){C().paceWin=+e.target.value;rpSave()}
  if(id==='rpg'&&/^\d{4}-\d\d$/.test(e.target.value)){const [y,m]=e.target.value.split('-').map(Number);C().goal=ymi(y,m);rpSave()}
  if(e.target.dataset.seas){const i=e.target.dataset.seas,v=+e.target.value;if(v===1)delete C().seas[i];else C().seas[i]=v;rpSave()}
});
function renderSetPace(){
  const pd=paceDay();
  $('#pacev').textContent=`${hm(pd.d/S.speed)} Std. pro Tag ≈ ${hrs(pd.d*30.44)} pro Monat`;
  const ns=Object.values(S.seas).filter(v=>+v!==1).length;
  $('#pacex').textContent=pd.label.charAt(0).toUpperCase()+pd.label.slice(1)+(ns?` · ${ns} Monatsfaktor${ns>1?'en':''}`:'');
}
$('#hintgo').addEventListener('click',previewReplan);
$('#hintno').addEventListener('click',()=>{S.dismissed=computePlan().cur;persist();renderHint()});
$('#replan').addEventListener('click',previewReplan);

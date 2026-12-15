/* Hörplan – 02-speichern (Teil der App, wird in dieser Reihenfolge geladen) */
/* ---------- Speichern ---------- */
const S_DEF=JSON.parse(JSON.stringify(S));let cacheUid=null,isOwner=null;
const mine=()=>isOwner!==false;
try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(d&&Array.isArray(d.books)){S.books=d.books.map(mk);S.speed=+d.speed||1;loadPace(d);loadExtra(d);S.dismissed=Number.isFinite(+d.dismissed)?+d.dismissed:-1;S.col=d.col&&typeof d.col==='object'?d.col:{};
  if(Array.isArray(d.pend))for(const [id,op,fs] of d.pend){if(typeof id!=='string')continue;if(op==='set')markSet(id);else if(op==='del')markDel(id);else if(op==='upd'&&Array.isArray(fs))markUpd(id,fs.filter(f=>typeof f==='string'))}
  if(d.dirty===true)setDirty=true;cacheUid=typeof d.uid==='string'?d.uid:null}}catch(e){}
function migrateSrc(){if(S.srcMig||!S.books.length||store.mode==='loading')return;for(const b of S.books)if(!b.src){b.src='aud';markUpd(b.id,['src'])}S.srcMig=true;setDirty=true;saveLocal();schedule()}
/* Hörprotokoll geräteübergreifend zusammenführen: pro Tag gilt der höhere Wert, damit kein Gerät Einträge eines anderen überschreibt */
function logMax(a,b){const o={...(a||{})};let up=false;for(const k in (b||{})){const v=+b[k];if(Number.isFinite(v)&&v>(o[k]||0)){o[k]=v;up=true}}return [o,up]}
function mergeRemoteLog(bd){if(!bd||!bd.log||typeof bd.log!=='object')return;const L=S.log;const tmp={...S};loadExtra.call(null,{log:bd.log});const R=S.log;S.log=L;
  const [m1]=logMax(L,R);const [,localHigher]=logMax(R,L);S.log=m1;if(localHigher)setDirty=true}
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify({books:S.books,speed:S.speed,col:S.col,...paceOut(),...extraOut(),dismissed:S.dismissed,pend:pendOut(),dirty:setDirty,uid:store.uid||cacheUid}))}catch(e){}}
function change(fn,msg){undoStack.push(JSON.stringify({b:S.books,p:paceOut(),l:S.log}));if(undoStack.length>40)undoStack.shift();const before=new Map(S.books.map(b=>[b.id,JSON.stringify(b)]));fn();
  const td=today(),newIds=[];let dl=0;const dlx={};
  for(const b of S.books){const o=before.get(b.id),ob=o?JSON.parse(o):null;if(!ob||o===JSON.stringify(b))continue;
    if(!b.start&&b.status!=='done'&&heardOf(b)>0)b.start=heardOf(ob)>0?(ob.upd||td):td;
    if(b.status==='pause'&&ob.status!=='pause')b.pausedAt=td;
    if(ob.status==='pause'&&b.status!=='pause'){if(b.pausedAt)b.pauseDays=(b.pauseDays||0)+Math.max(0,dayNum(td)-dayNum(b.pausedAt));b.pausedAt=''}
    {const dh=heardOf(b)-heardOf(ob);if(dh){let k=null;if(b.status==='done'&&b.done&&(ob.status!=='done'||b.done!==ob.done))k=b.done;else if(b.upd)k=b.upd;else k=td;
      if(k&&okLogDay(k)){if(k===td)dl+=dh;else dlx[k]=(dlx[k]||0)+dh}}}if(b.status==='done'&&ob.status!=='done')newIds.push(b.id)}
  if(dl)logDelta(dl);for(const k in dlx)logDelta(dlx[k],k);
  diffWrite(before);render();let extra='';
  if(newIds.length){try{extra=afterDone([...before.values()].map(x=>JSON.parse(x)),newIds)}catch(e){}}
  else{try{const q=achEvents();if(q.length)extra=q.map(e=>e.q?'Aufgabe geschafft: '+e.x:e.draw!=null?e.t:e.t+': '+e.x).join(' · ');const d=q.find(e=>e.draw!=null);if(d)setTimeout(()=>{if($('#ov2').classList.contains('hide'))drawSheet(d.draw)},500)}catch(e){}}
  if(msg)toast(msg+(extra?' · '+extra:''),true)}
function diffWrite(before){const seen=new Set();
  for(const b of S.books){seen.add(b.id);const o=before.get(b.id);if(!o){markSet(b.id);continue}if(o===JSON.stringify(b))continue;
    const ob=JSON.parse(o);markUpd(b.id,Object.keys(b).filter(k=>JSON.stringify(b[k])!==JSON.stringify(ob[k])))}
  for(const id of before.keys())if(!seen.has(id))markDel(id);saveLocal();schedule()}
function undo(){const s=undoStack.pop();if(!s)return;const before=new Map(S.books.map(b=>[b.id,JSON.stringify(b)]));const h0=sum(S.books,heardOf);const o=JSON.parse(s);
  if(Array.isArray(o))S.books=o.map(mk);else{S.books=o.b.map(mk);const p0=JSON.stringify(paceOut());loadPace(o.p);if(JSON.stringify(paceOut())!==p0)setDirty=true}
  if(o&&o.l&&typeof o.l==='object'&&!Array.isArray(o)){if(JSON.stringify(o.l)!==JSON.stringify(S.log)){S.log=o.l;setDirty=true}}else{const dl=sum(S.books,heardOf)-h0;if(dl<0)logDelta(dl)}diffWrite(before);render();toast('Rückgängig gemacht')}
function schedule(){clearTimeout(ftimer);ftimer=setTimeout(flush,600)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function retry(f){try{return await f()}catch(e){if(e&&e.code==='unavailable'){await sleep(500+Math.random()*700);return f()}throw e}}
async function flush(){
  if(typeof DRV!=='undefined'&&DRV.on){DRV.gen=(DRV.gen||0)+1;driveSchedule();return}
  if(store.mode!=='cloud'||flushing)return;flushing=true;let cur=null;
  try{
    if(setDirty){setDirty=false;cur=['__s'];await retry(()=>store.base.set({speed:S.speed,...paceOut(),...extraOut(),dismissed:S.dismissed,v:1}))}
    while(pending.size){const [id,op]=pending.entries().next().value;const fs=[...(pf.get(id)||[])];pending.delete(id);pf.delete(id);cur=[id,op,fs];const b=find(id);const ref=store.col.doc(id);
      if(op==='del'||!b)await retry(()=>ref.delete());
      else if(op==='upd'&&fs.length){const p={};for(const f of fs)p[f]=JSON.parse(JSON.stringify(b[f]??null));
        try{await retry(()=>ref.update(p))}catch(e){if(e&&e.code==='invalid_argument')await retry(()=>ref.set(JSON.parse(JSON.stringify(b))));else throw e}}
      else await retry(()=>ref.set(JSON.parse(JSON.stringify(b))))}
    cur=null;
  }catch(e){
    if(cur){if(cur[0]==='__s')setDirty=true;else if(cur[1]==='upd')markUpd(cur[0],cur[2]);else if(!pending.has(cur[0]))pending.set(cur[0],cur[1])}saveLocal();
    const c=e&&e.code;
    if(c==='quota_exceeded'){toast('Speicher im Konto voll – bitte Sicherung speichern')}
    if(['revoked','not_granted','capability_disabled','capability_removed','invalid_argument'].includes(c))store.mode='local';
    else{store.mode='offline';setTimeout(()=>{if(store.mode==='offline'){store.mode='cloud';flush()}},20000)}
  }finally{flushing=false;saveLocal();renderSet();if(store.mode==='cloud'&&(pending.size||setDirty))schedule()}
}
/* Live-Abgleich: Änderungen von anderen Geräten oder von Claude übernehmen */
function withLocal(r,l){const p=pending.get(r.id);if(!l||!p)return r;if(p==='set')return l;if(p==='upd'){const o={...r};for(const f of pf.get(r.id)||[])o[f]=l[f];return mk(o)}return r}
let rtimer=0;
function rerender(){clearTimeout(rtimer);rtimer=setTimeout(()=>{if(document.querySelector('.row.dragging')){rerender();return}render()},250)}
function liveSync(){
  if(store.unsub)return;
  try{store.unsub=store.col.onSnapshot(snap=>{
    let ch=false;
    for(const c of snap.docChanges()){
      const d=c.doc,id=d.id;if(d.metadata&&d.metadata.hasPendingWrites)continue;
      const p=pending.get(id),i=S.books.findIndex(b=>b.id===id);
      if(c.type==='removed'){if(p!=='set'&&i>=0){S.books.splice(i,1);ch=true}continue}
      if(p==='del'||!d.exists)continue;
      const r=withLocal(mk({...d.data(),id}),i>=0?S.books[i]:null);
      if(i<0){S.books.push(r);ch=true}else if(JSON.stringify(r)!==JSON.stringify(S.books[i])){S.books[i]=r;ch=true}
    }
    if(ch){saveLocal();rerender()}
  },()=>{store.unsub=null})}catch(e){}
  try{store.unsubB=store.base.onSnapshot(s=>{
    if(!s.exists||(s.metadata&&s.metadata.hasPendingWrites))return;
    if(setDirty){const L0=JSON.stringify(S.log);mergeRemoteLog(s.data()||{});if(JSON.stringify(S.log)!==L0){saveLocal();rerender()}return}
    const before=JSON.stringify([S.speed,paceOut(),extraOut(),S.dismissed]);
    const bd=s.data()||{},sp=+bd.speed;if(sp>=0.5&&sp<=4)S.speed=sp;loadPace(bd);{const L=S.log;loadExtra(bd);const R=S.log;S.log=logMax(R,L)[0];if(logMax(R,L)[1]){setDirty=true;schedule()}}if(Number.isFinite(+bd.dismissed))S.dismissed=+bd.dismissed;
    if(JSON.stringify([S.speed,paceOut(),extraOut(),S.dismissed])!==before){saveLocal();rerender()}
  },()=>{store.unsubB=null})}catch(e){}
}
function start(){(async()=>{
  const C=window.claude;
  if(!C||typeof C.use!=='function'){store.mode='local';render();return}
  const tm=setTimeout(()=>{if(store.mode==='loading'){store.mode='local';render()}},10000);
  try{
    const db=await C.use('db');const u=await C.use('user');const id=u&&await u.id();
    try{if(u&&typeof u.isOwner==='function'){const o=await u.isOwner();isOwner=o===true?true:o===false?false:null}}catch(e){}
    if(id&&((cacheUid&&cacheUid!==id)||(!cacheUid&&isOwner===false))){
      /* Zwischenspeicher gehört zu einem anderen Konto: nicht übernehmen */
      Object.assign(S,JSON.parse(JSON.stringify(S_DEF)));pending.clear();pf.clear();setDirty=false;undoStack.length=0}
    store.uid=id||null;
    if(!db||!id){clearTimeout(tm);store.mode='local';render();return}
    const base=db.doc('data/users/'+id+'/hoerplan');const col=base.collection('books');
    const [cs,bs]=await Promise.all([retry(()=>col.get()),retry(()=>base.get())]);
    clearTimeout(tm);store.base=base;store.col=col;
    const remote=cs.docs.filter(d=>d.exists).map(d=>mk({...d.data(),id:d.id}));
    if(remote.length){
      const loc=new Map(S.books.map(b=>[b.id,b]));
      const merged=remote.filter(b=>pending.get(b.id)!=='del').map(b=>withLocal(b,loc.get(b.id)));
      for(const [k,op] of pending)if(op==='set'&&loc.get(k)&&!merged.some(b=>b.id===k))merged.push(loc.get(k));
      S.books=merged;
    }else if(S.books.length&&!cs.metadata.fromCache){for(const b of S.books)markSet(b.id)}
    if(bs.exists&&!setDirty){const bd=bs.data()||{},sp=+bd.speed;if(sp>=0.5&&sp<=4)S.speed=sp;loadPace(bd);{const L=S.log;loadExtra(bd);const R=S.log;S.log=logMax(R,L)[0];if(logMax(R,L)[1])setDirty=true}if(Number.isFinite(+bd.dismissed))S.dismissed=+bd.dismissed}else if(bs.exists&&setDirty)mergeRemoteLog(bs.data()||{});else if(!bs.exists&&S.speed!==1)setDirty=true;
    store.mode='cloud';migrateSrc();saveLocal();render();flush();liveSync();
  }catch(e){clearTimeout(tm);store.mode='local';render()}
})()}
const dlP=Promise.resolve(LOCAL_DL);

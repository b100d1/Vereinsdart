/* DartPro 0.50 – Admin: einzelne Aufnahmen nachträglich bearbeiten (Server: dart_correct_match 'visits'/'edit').
   Der Server rechnet den Spielverlauf ab der Aufnahme neu; Leg-Gewinner und Endergebnis bleiben gleich. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const panel=$('matchCorrection');if(!panel)return;
let ctx=null,busy=false,picked=null,seq=0;
panel.querySelector('p').textContent='Fehler im Spiel? Als Admin kannst du eine einzelne Aufnahme ändern (der Rest wird automatisch neu berechnet) oder ab einer Aufnahme zurücksetzen und weiterzählen.';
const open=document.createElement('button');open.id='matchEditOpen';open.type='button';open.className='btn-sm btn-primary';open.textContent='✏️ Aufnahme bearbeiten';
$('matchCorrectionOpen').before(open);$('matchCorrectionOpen').textContent='↩ Zurücksetzen & weiterzählen';
const dialog=document.createElement('dialog');dialog.id='matchEditDialog';
dialog.innerHTML=`<form id="matchEditForm" method="dialog"><h3>Aufnahme bearbeiten</h3><p id="matchEditPlayers"></p>
<div id="matchEditList" class="me-list" role="listbox" aria-label="Aufnahmen"></div>
<div id="matchEditFields" hidden>
 <p id="matchEditWhat" class="me-what"></p>
 <div id="matchEditScoreWrap"><label for="matchEditScore">Richtige Punktzahl dieser Aufnahme</label><input id="matchEditScore" type="number" inputmode="numeric" min="0" max="180" step="1">
 <label class="me-check"><input id="matchEditBust" type="checkbox"> Überworfen (zählt 0)</label></div>
 <div id="matchEditDartsWrap" hidden><label for="matchEditDarts">Checkout mit wie vielen Darts?</label><select id="matchEditDarts"><option value="1">1 Dart</option><option value="2">2 Darts</option><option value="3">3 Darts</option></select></div>
 <label for="matchEditReason">Grund</label><input id="matchEditReason" minlength="3" maxlength="300" placeholder="Zum Beispiel: 60 statt 100 eingetippt">
</div>
<p id="matchEditStatus" role="status"></p>
<div class="correction-actions"><button id="matchEditCancel" type="button" class="btn-sm btn-secondary">Schließen</button><button id="matchEditSave" type="button" class="btn-sm btn-primary" disabled>Speichern</button></div></form>`;
document.body.append(dialog);
const css=document.createElement('style');css.textContent=`#matchEditDialog{box-sizing:border-box;width:min(560px,calc(100% - 20px));max-height:92dvh;overflow:auto;background:#17212b;color:#f4f6f8;border:1px solid #827f7b;border-radius:16px;padding:18px}
#matchEditDialog::backdrop{background:#000b}#matchEditDialog h3{color:#62d35b;margin-top:0}#matchEditDialog label{display:block;margin:12px 0 6px}
#matchEditDialog input:not([type=checkbox]),#matchEditDialog select{box-sizing:border-box;width:100%;min-height:46px;background:#101820;color:#fff;border:1px solid #647584;padding:10px;border-radius:8px;font:inherit}
#matchEditDialog .me-check{display:flex;gap:8px;align-items:center}#matchEditDialog .me-check input{width:22px;height:22px}
.me-list{display:grid;gap:4px;max-height:44dvh;overflow:auto;padding:2px;border:1px solid #2c3a47;border-radius:10px}
.me-leg{position:sticky;top:0;background:#1f2b36;padding:5px 8px;font-size:12px;color:#62d35b;font-weight:700;letter-spacing:.04em;z-index:1}
.me-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;min-height:44px;padding:6px 10px;border-radius:8px;border:1px solid transparent;background:#121b23;color:#f4f6f8;font:inherit;text-align:left;cursor:pointer}
.me-row b{font-size:17px}.me-row small{color:#a3afbd}.me-row[aria-selected=true]{border-color:#62d35b;background:#27282f}.me-row.me-co b{color:#ffd085}
.me-what{color:#62d35b;font-weight:700}#matchEditStatus{color:#ffd085}#matchEdit-row-hint{font-size:12px;color:#a3afbd}`;
document.head.append(css);
async function call(action,p){const {data,error}=await supabaseClient.rpc('dart_correct_match',{action,p});if(error||!data||data.error)throw Error(error?.message||data?.error||'Keine Serverbestätigung.');return data;}
function controls(){open.hidden=!isAdmin||!activeMatch;open.disabled=busy||!!window.dartSubmitting;}
function name(who){return ctx?.names[who-1]||('Spieler '+who);}
function renderList(){
 const list=$('matchEditList');let leg=0,html='';
 ctx.rows.forEach((r,i)=>{if(r.leg!==leg){leg=r.leg;html+=`<div class="me-leg">LEG ${leg}</div>`;}
  const txt=r.checkout?`Checkout ${r.points} · ${r.darts} Dart${r.darts>1?'s':''}`:r.points===0?'0 / überworfen':String(r.points);
  html+=`<button type="button" class="me-row${r.checkout?' me-co':''}" role="option" data-i="${i}" aria-selected="${picked===i}"><span>${esc(name(r.who))}<br><small>Rest vorher ${r.rest}</small></span><b>${esc(txt)}</b><small>→ ${r.rest-r.points}</small></button>`;});
 list.innerHTML=html||'<p>Noch keine gespeicherten Aufnahmen.</p>';
}
function renderFields(){
 const r=ctx&&picked!==null?ctx.rows[picked]:null;$('matchEditFields').hidden=!r;$('matchEditSave').disabled=busy||!r;
 if(!r)return;
 $('matchEditWhat').textContent=`Leg ${r.leg} · ${name(r.who)} · Rest vorher ${r.rest} · gespeichert: ${r.checkout?'Checkout '+r.points+' mit '+r.darts+' Darts':r.points+' Punkte'}`;
 $('matchEditScoreWrap').hidden=r.checkout;$('matchEditDartsWrap').hidden=!r.checkout;
 if(r.checkout)$('matchEditDarts').value=String(r.darts);else{$('matchEditScore').value=String(r.points);$('matchEditBust').checked=false;}
}
$('matchEditList').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b||busy)return;picked=Number(b.dataset.i);renderList();renderFields();$('matchEditStatus').textContent='';$('matchEditFields').scrollIntoView({block:'nearest'});});
$('matchEditBust').onchange=()=>{$('matchEditScore').disabled=$('matchEditBust').checked;};
async function load(){
 const m=activeMatch,id=m.id,epoch=window.dartAuth?.epoch,ticket=++seq;
 const r=await call('visits',{match_id:id});
 if(ticket!==seq||activeMatch?.id!==id||window.dartAuth?.epoch!==epoch)return false;
 ctx={id,epoch,revision:r.revision,rows:r.rows||[],names:[m.p1.name,m.p2.name]};return true;
}
open.onclick=async()=>{
 if(!isAdmin||!activeMatch||busy||window.dartSubmitting)return;
 busy=true;controls();
 try{picked=null;if(!await load())return;$('matchEditPlayers').textContent=ctx.names.join(' gegen ')+' · Aufnahme antippen';$('matchEditReason').value='';$('matchEditStatus').textContent='';renderList();renderFields();dialog.showModal();
  const last=$('matchEditList').lastElementChild;last?.scrollIntoView({block:'end'});}
 catch(e){alert('Aufnahmen konnten nicht geladen werden: '+e.message);}
 finally{busy=false;controls();renderFields();}
};
function close(){if(busy)return;ctx=null;picked=null;seq++;dialog.close();}
$('matchEditCancel').onclick=close;dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else{ctx=null;seq++;}});
$('matchEditSave').onclick=async()=>{
 if(busy||!ctx||picked===null||!isAdmin)return;
 const r=ctx.rows[picked],reason=$('matchEditReason').value.trim();
 if(reason.length<3){$('matchEditStatus').textContent='Bitte kurz den Grund eingeben (mind. 3 Zeichen).';$('matchEditReason').focus();return;}
 const p={match_id:ctx.id,revision:ctx.revision,audit_id:r.id,reason};let summary;
 if(r.checkout){p.darts=Number($('matchEditDarts').value);summary=`Checkout ${r.points} mit ${p.darts} Darts`;}
 else if($('matchEditBust').checked){p.bust=true;p.score=0;summary='überworfen (0)';}
 else{const v=Number($('matchEditScore').value);if(!Number.isInteger(v)||v<0||v>180||(window.dartRules?.possible&&!window.dartRules.possible(v,3))){$('matchEditStatus').textContent='Diese Punktzahl ist mit drei Darts nicht möglich.';return;}p.score=v;summary=v+' Punkte';}
 if(!confirm(`${name(r.who)}, Leg ${r.leg}: ${r.checkout?'Checkout '+r.darts+' Darts':r.points+' Punkte'} → ${summary}\n\nAlle späteren Aufnahmen werden automatisch neu berechnet. Speichern?`))return;
 const c=ctx;busy=true;window.dartSubmitting=true;controls();renderFields();$('matchEditStatus').textContent='Wird gespeichert …';
 try{
  const res=await call('edit',p);
  ctx=null;dialog.close();
  await fetchPlayersFromDb();await fetchMatchesFromDb();
  if(activeMatch?.id===c.id){matchUndoStack=[];await openLiveScorer(c.id);}
  alert(`Gespeichert. ${res.recalculated} Aufnahme(n) neu berechnet.`);
 }catch(err){if(dialog.open){$('matchEditStatus').textContent=err.message;try{if(/geändert|neu öffnen/i.test(err.message)&&await load()){picked=null;renderList();renderFields();}}catch(_){}}else alert(err.message);}
 finally{busy=false;window.dartSubmitting=false;controls();renderFields();}
};
for(const n of ['updateScorerUI','updateAdminUI']){const old=window[n];window[n]=function(...a){const r=old.apply(this,a);controls();if(dialog.open&&!isAdmin&&!busy)close();return r;};}
const oldClose=window.closeLiveScorer;window.closeLiveScorer=function(...a){seq++;if(!busy&&dialog.open)close();return oldClose.apply(this,a);};
controls();

// Bull-Taste auch im Korrekturmodus (3 Pfeile bereits eingegeben) zulassen.
const oldBull=window.pressBull;
if(typeof oldBull==='function')window.pressBull=function(multiplier){
 if(window.dartDartEdit?.editing()||window.dartDartEdit?.pending()){if(!window.dartCanScore()||!activeMatch||activeMatch.isFinished||window.dartSubmitting)return;setMultiplier(multiplier);return pressSingleDartKey(25);}
 return oldBull(multiplier);
};
})();

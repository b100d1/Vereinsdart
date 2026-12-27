/* Admin correction uses persisted history, revision checks and atomic ledger reversal. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
let context=null,busy=false,loading=false,request=0;
const panel=document.createElement('section');panel.id='matchCorrection';panel.className='board-section';panel.hidden=true;
panel.innerHTML='<strong>Spiel nachträglich korrigieren</strong><p>Fehler im Ergebnis? Als Admin kannst du eine gespeicherte Aufnahme zurücknehmen und ab dort weiterzählen.</p><button id="matchCorrectionOpen" class="btn-sm btn-secondary">↩ Spiel korrigieren</button>';
$('liveScorerOverlay').append(panel);
const dialog=document.createElement('dialog');dialog.id='matchCorrectionDialog';
dialog.innerHTML='<form id="matchCorrectionForm"><h3>Spiel korrigieren</h3><p id="matchCorrectionPlayers"></p><label for="matchCorrectionVisit">Ab welcher Aufnahme korrigieren?</label><select id="matchCorrectionVisit" required></select><p id="matchCorrectionPreview"></p><p>Die gewählte und alle späteren Aufnahmen dieses Spiels werden zurückgenommen. Anschließend die richtigen Würfe neu eingeben. Die Ergebnisbuchung wird dabei zurückgenommen.</p><label for="matchCorrectionReason">Grund der Korrektur</label><input id="matchCorrectionReason" required minlength="3" maxlength="300" placeholder="Zum Beispiel: falschen Gewinner bestätigt"><p id="matchCorrectionStatus" role="status"></p><div class="correction-actions"><button id="matchCorrectionCancel" type="button" class="btn-sm btn-secondary">Abbrechen</button><button id="matchCorrectionSave" type="submit" class="btn-sm btn-primary">Zurücksetzen & weiterzählen</button></div></form>';
document.body.append(dialog);
const css=document.createElement('style');css.textContent='#matchCorrection{order:3;margin:0 0 14px;padding:16px;border:1px solid #74716d;border-radius:12px}#matchCorrection[hidden]{display:none!important}#matchCorrection p{font-size:13px;line-height:1.5}#matchCorrectionDialog{box-sizing:border-box;width:min(540px,calc(100% - 24px));max-height:90dvh;overflow:auto;background:#17212b;color:#f4f6f8;border:1px solid #827f7b;border-radius:16px;padding:20px}#matchCorrectionDialog::backdrop{background:#000b}#matchCorrectionDialog h3{color:#62d35b}#matchCorrectionDialog p{line-height:1.5;font-size:14px}#matchCorrectionDialog label{display:block;margin:15px 0 7px}#matchCorrectionDialog input,#matchCorrectionDialog select{box-sizing:border-box;width:100%;max-width:100%;min-height:46px;background:#101820;color:#fff;border:1px solid #647584;padding:10px;border-radius:8px;font:inherit}#matchCorrectionDialog select{font-size:13px}#matchCorrectionPreview{color:#62d35b;font-weight:bold}.correction-actions{display:flex;gap:10px;flex-wrap:wrap}.correction-actions button{min-height:46px;flex:1}#matchCorrectionStatus{color:#ffd085}';document.head.append(css);
function controls(){panel.hidden=!isAdmin||!activeMatch;$('matchCorrectionOpen').disabled=busy||loading||!!window.dartSubmitting;}
async function call(action,p){const {data,error}=await supabaseClient.rpc('dart_correct_match',{action,p});if(error||!data||data.error)throw Error(error?.message||data?.error||'Keine Serverbestätigung.');return data;}
function preview(){const rows=context?.rows||[],index=rows.findIndex(r=>r.id===$('matchCorrectionVisit').value),row=rows[index];$('matchCorrectionSave').disabled=busy||!row;if(row){const s=row.before;$('matchCorrectionPreview').textContent=`${index+1} Aufnahme(n) zurücknehmen → Rest ${s.p1Score} : ${s.p2Score} · Legs ${s.p1Legs} : ${s.p2Legs}`;}else $('matchCorrectionPreview').textContent='Keine gespeicherte Aufnahme vorhanden.';}
$('matchCorrectionVisit').onchange=preview;
$('matchCorrectionOpen').onclick=async()=>{
 if(!isAdmin||!activeMatch||busy||loading||window.dartSubmitting)return;
 const m=activeMatch,id=m.id,epoch=window.dartAuth?.epoch,seq=++request;loading=true;controls();
 try{const r=await call('history',{match_id:id});if(seq!==request||!isAdmin||activeMatch?.id!==id||window.dartAuth?.epoch!==epoch)return;
 context={id,epoch,revision:r.revision,rows:r.rows};$('matchCorrectionPlayers').textContent=m.p1.name+' gegen '+m.p2.name;
 $('matchCorrectionVisit').replaceChildren(...r.rows.map((row,i)=>{const o=document.createElement('option');o.value=row.id;const s=row.before,t=row.after;o.textContent=`${i===0?'Letzte':i+1+'. letzte'} Aufnahme · Rest ${s.p1Score}:${s.p2Score} → ${t.p1Score}:${t.p2Score} · Legs ${t.p1Legs}:${t.p2Legs}`;return o;}));
 $('matchCorrectionReason').value='';$('matchCorrectionStatus').textContent='';preview();dialog.showModal();
 }catch(e){alert('Korrektur konnte nicht geladen werden: '+e.message);}finally{loading=false;controls();}
};
function close(){if(busy)return;context=null;request++;dialog.close();}
$('matchCorrectionCancel').onclick=close;dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else{context=null;request++;}});
$('matchCorrectionForm').onsubmit=async e=>{
 e.preventDefault();if(busy||!context||!isAdmin||window.dartSubmitting||!e.target.reportValidity())return;
 const c=context;if(window.dartAuth?.epoch!==c.epoch||activeMatch?.id!==c.id){$('matchCorrectionStatus').textContent='Spiel oder Anmeldung geändert. Bitte Korrektur neu öffnen.';return;}
 const audit_id=$('matchCorrectionVisit').value,reason=$('matchCorrectionReason').value.trim();
 if(!confirm($('matchCorrectionPreview').textContent+'\n\nDiese Änderung speichern?'))return;
 busy=true;window.dartSubmitting=true;controls();preview();$('matchCorrectionCancel').disabled=true;$('matchCorrectionStatus').textContent='Korrektur wird gespeichert …';
 try{
 await call('restore',{match_id:c.id,revision:c.revision,audit_id,reason});
 context=null;dialog.close();window.dartCameraUI?.pauseForCorrection();singleDartsThrown=[];manualInputBuffer='';matchUndoStack=[];
 await fetchPlayersFromDb();await fetchMatchesFromDb();
 if(window.dartTVSyncError)throw Error('Korrektur gespeichert, Spielstände konnten aber nicht geladen werden. Bitte neu laden.');
 if(activeMatch?.id===c.id){await openLiveScorer(c.id);$('liveScorerOverlay').scrollTop=0;}
 }catch(err){if(dialog.open)$('matchCorrectionStatus').textContent=err.message;else alert(err.message);}
 finally{busy=false;window.dartSubmitting=false;$('matchCorrectionCancel').disabled=false;controls();preview();}
};
for(const name of ['updateScorerUI','updateAdminUI']){const old=window[name];window[name]=function(...args){const r=old.apply(this,args);controls();if(dialog.open&&!isAdmin&&!busy)close();return r;};}
const oldClose=window.closeLiveScorer;window.closeLiveScorer=function(...args){request++;if(!busy)close();return oldClose.apply(this,args);};
controls();
})();

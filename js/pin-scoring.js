/* PIN-authorized match scoring. Tokens are memory-only and tied to the server login session. */
(function(){
'use strict';
const $=id=>document.getElementById(id),grants=new Map();let unlocking=false,profileBusy=false;
window.dartMemberCall=async function(action,p={}){
 const {data,error}=await supabaseClient.rpc('dart_member',{action,p});
 if(error)throw Error(error.message);if(!data||data.error){const e=Error(data?.error||'Keine Antwort vom Server.');e.locked=!!data?.locked;e.conflict=!!data?.conflict;throw e;}return data;
};
window.dartCameraCall=async function(action,p={}){
 const m=activeMatch;if(!m)throw Error('Zuerst ein Spiel öffnen.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const {data,error}=await supabaseClient.rpc('dart_camera',{action,p:{match_id:m.id,revision:m.revision,token:grants.get(m.id)?.token||'',...p}}).abortSignal(controller.signal);
  if(controller.signal.aborted)throw Error('Keine rechtzeitige Antwort. Verbindung und letzten Spielstand prüfen.');
  if(error||!data||data.error)throw Error(error?.message||data?.error||'Keine Antwort vom Server.');return data;
 }finally{clearTimeout(timer);}
};
window.dartPinClear=function(){grants.clear();$('dartOwnPin').value='';$('dartOwnPinConfirm').value='';if($('dartMatchPin'))$('dartMatchPin').value='';};
window.dartCanScore=function(){const g=activeMatch&&grants.get(activeMatch.id);return isAdmin||!!(isMember&&g&&g.user===window.dartAuth?.userId&&g.expires>Date.now());};
const panel=document.createElement('section');panel.id='dartPinPanel';panel.className='board-section';panel.style.margin='12px';panel.innerHTML=`
<form id="dartUnlockForm"><strong>Dieses Handy zum Zählen freigeben</strong>
<p style="font-size:13px;color:#a3afbd">Einer der beiden Spieler gibt seine vierstellige PIN ein. Danach erfasst dieses Handy die Punkte für beide.</p>
<label for="dartPinPlayer">Spieler</label><select id="dartPinPlayer" required></select>
<label for="dartMatchPin">Spiel-PIN</label><input id="dartMatchPin" type="password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" required autocomplete="off" placeholder="••••">
<button id="dartUnlockButton" class="btn-block btn-primary" type="submit">Handy freigeben</button></form>
<p id="dartPinMessage" role="status"></p><button id="dartRelockButton" class="btn-sm btn-secondary" type="button" hidden>Freigabe beenden</button>`;
$('liveScorerOverlay').insertBefore(panel,$('liveScorerOverlay').querySelector('.scorer-grid'));
window.dartPinControls=function(){
 const m=activeMatch,allowed=window.dartCanScore();
 panel.hidden=!m||isAdmin||!!m.isFinished;
 $('dartUnlockForm').hidden=allowed||!isMember;
 $('dartRelockButton').hidden=!allowed||isAdmin;
 document.querySelectorAll('.scorer-input-section,#starterBox,.undo-bar').forEach(el=>el.hidden=!allowed||!!m?.isFinished);
 if($('dartReadOnly'))$('dartReadOnly').hidden=allowed||!!m?.isFinished;
 if(!m)return;
 if($('dartPinPlayer').dataset.match!==m.id){
  $('dartPinPlayer').replaceChildren(...[m.p1,m.p2].map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name;return o;}));$('dartPinPlayer').dataset.match=m.id;$('dartMatchPin').value='';$('dartPinMessage').textContent='';
 }
 if(!isMember)$('dartPinMessage').textContent='Bitte zuerst auf diesem Handy mit einem Mitgliedskonto anmelden.';
 else if(allowed)$('dartPinMessage').textContent='Handy freigegeben · Eingabe für beide Spieler. Ende nach dem Spiel oder spätestens nach 12 Stunden.';
 $('dartUnlockButton').disabled=unlocking;
};
$('dartUnlockForm').addEventListener('submit',async e=>{
 e.preventDefault();if(unlocking||!activeMatch||!isMember||!e.target.reportValidity())return;
 const id=activeMatch.id,user=window.dartAuth.userId,pin=$('dartMatchPin').value,player_id=$('dartPinPlayer').value;unlocking=true;$('dartMatchPin').value='';$('dartPinMessage').textContent='PIN wird geprüft …';window.dartPinControls();
 try{const r=await window.dartMemberCall('unlock',{match_id:id,player_id,pin});if(activeMatch?.id!==id||window.dartAuth.userId!==user)return;grants.set(id,{token:r.token,user,expires:new Date(r.expires_at).getTime()});
  await fetchMatchesFromDb();const fresh=tournamentMatches.find(m=>m.id===id);if(fresh&&activeMatch?.id===id){activeMatch={...fresh,startScore:activeMatch.startScore};updateScorerUI(activeMatch);}
 }catch(err){$('dartPinMessage').textContent=err.message;}finally{unlocking=false;window.dartPinControls();}
});
$('dartRelockButton').addEventListener('click',async()=>{
 const id=activeMatch?.id,g=grants.get(id);if(!g)return;
 try{await window.dartMemberCall('release',{match_id:id,token:g.token});grants.delete(id);$('dartPinMessage').textContent='Freigabe beendet.';}
 catch(e){$('dartPinMessage').textContent=e.message;}window.dartPinControls();
});
$('dartPinProfile').addEventListener('submit',async e=>{
 e.preventDefault();if(profileBusy||!isMember||!e.target.reportValidity())return;
 const pin=$('dartOwnPin').value;if(pin!==$('dartOwnPinConfirm').value){$('dartPinProfileStatus').textContent='Die PINs stimmen nicht überein.';return;}
 profileBusy=true;$('dartPinProfileSave').disabled=true;const user=window.dartAuth.userId;
 try{const r=await window.dartMemberCall('enroll',{name:$('dartPinName').value.trim(),pin});if(user!==window.dartAuth.userId)return;window.dartAuth.playerId=r.player_id;window.dartPinClear();$('dartPinProfileStatus').textContent='Spielerprofil und PIN gespeichert. Du kannst jetzt spielen und Getränke buchen.';await fetchPlayersFromDb();updateAdminUI();}
 catch(err){$('dartPinProfileStatus').textContent=err.message;}finally{profileBusy=false;$('dartPinProfileSave').disabled=false;$('dartOwnPin').value='';$('dartOwnPinConfirm').value='';}
});
const oldOpen=window.openLiveScorer;window.openLiveScorer=async function(id){await oldOpen(id);window.dartPinControls();};
const oldUI=window.updateScorerUI;window.updateScorerUI=function(m){oldUI(m);window.dartPinControls();updateStarterInfo();};
function payload(id,revision){return {match_id:id,revision,token:grants.get(id)?.token||''};}
window.dartPinPreview=async function(ref,visit){
 try{await window.dartMemberCall('preview',{...payload(ref.id,ref.revision),visit});return null;}
 catch(e){if(e.locked){grants.delete(ref.id);window.dartPinControls();}return e;}
};
// Ranking is credited inside the successful score transaction, never before it.
window.commitMatchStatsToDatabase=async function(){};
window.syncMatchToSupabase=async function(){
 const m=activeMatch;if(!m||!window.dartCanScore())throw Error('Dieses Handy ist nicht zum Zählen freigegeben.');
 const score={};for(const key of ['p1Score','p2Score','p1Legs','p2Legs','p1Darts','p2Darts','p1TotalScore','p2TotalScore','turn','isFinished'])score[key]=m[key];
 try{const r=await window.dartMemberCall('score',{...payload(m.id,m.revision),score,visit:window.dartCorrection?null:window.dartVisit,reason:window.dartCorrection?'correction':'score'});m.revision=r.revision;window.dartMatchSaved(m);
  if(m.isFinished){grants.delete(m.id);await fetchPlayersFromDb();}window.dartPinControls();
 }catch(e){if(e.locked)grants.delete(m.id);await fetchMatchesFromDb();const fresh=tournamentMatches.find(x=>x.id===m.id);if(fresh&&activeMatch?.id===m.id){activeMatch={...fresh,startScore:m.startScore};singleDartsThrown=[];manualInputBuffer='';matchUndoStack=[];updateScorerUI(activeMatch);}window.dartPinControls();alert('Spielstand nicht gespeichert: '+e.message);throw e;}
};
const oldDrink=window.addDrink;window.addDrink=async function(playerId,type){
 if(isAdmin)return oldDrink(playerId,type);if(!isMember){triggerAdminLogin();return;}
 if(!window.dartAuth.playerId){alert('Bitte zuerst unter Mein Konto / PIN dein Spielerprofil einrichten.');return;}
 const player=findPlayerById(playerId);if(!player){alert('Spieler wurde nicht gefunden.');return;}
 if(!confirm(`1x ${type==='bier'?'Bier':'Anti-Alk'} für ${player.name} auf den Deckel schreiben?`))return;
 try{await window.dartMemberCall('book',{type,player_id:player.id});await fetchBarTransactionsFromDb();alert('Getränk für '+player.name+' gebucht.');}catch(e){alert(e.message);}
};
async function ownSchedule(){
 if(!isMember){triggerAdminLogin();return false;}if(!isAdmin&&!window.dartAuth.playerId){triggerAdminLogin();alert('Bitte zuerst Spielername und PIN im Konto einrichten.');return false;}
 const {data,error}=await supabaseClient.from('matches').select('id,created_by');if(error){alert(error.message);return false;}
 if(!isAdmin&&(data||[]).some(m=>m.created_by!==window.dartAuth.userId)){alert('Der bestehende Spielplan gehört einem anderen Ersteller. Du kannst daran teilnehmen und mit Spieler-PIN zählen. Nur der Ersteller oder ein Admin darf ihn ersetzen.');return false;}return true;
}
const oldBuild=window.buildDynamicTournament;window.buildDynamicTournament=async function(){if(!await ownSchedule())return;if(tournamentMatches.length&&!confirm('Deinen bisherigen Spielplan durch ein neues Turnier ersetzen?'))return;return oldBuild();};
const oldFinals=window.startPlacementRound;window.startPlacementRound=async function(){if(await ownSchedule())return oldFinals();};
// Fallback refresh for personal drinks and rankings when a realtime connection drops.
setInterval(()=>{if(isMember&&!document.hidden&&navigator.onLine&&!window.dartSubmitting){fetchBarTransactionsFromDb();fetchMatchesFromDb();}window.dartPinControls();},10000);
})();

/* DartPro live alerts: no claim of background Web Push without a push service. */
(function(){
'use strict';
const $=id=>document.getElementById(id),storageKey='dartpro-live-alerts-v1';
let prefs={enabled:false,sound:true,games:true,drinks:true,system:false};
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');for(const key of Object.keys(prefs))if(typeof saved[key]==='boolean')prefs[key]=saved[key];}catch(_){}
let context=null,owner=null,barReady=false,seenBar=new Set(),notified=new Set(),seenGames=new Set();
const panel=document.createElement('section');panel.className='board-section';panel.id='dartNotifications';
panel.innerHTML=`<h3>🔔 Benachrichtigungen & Klingelton</h3><p>Ein Spielaufruf pro Begegnung. Im geöffneten Spiel und bei Wurf- oder Legwechseln bleiben Spielhinweise stumm. Getränkemeldungen kannst du separat einstellen.</p><div class="club-actions"><button type="button" class="btn-sm btn-primary" id="dartNotifyEnable">Aktivieren & Ton testen</button><button type="button" class="btn-sm btn-secondary" id="dartNotifyDisable">Ausschalten</button><button type="button" class="btn-sm btn-secondary" id="dartNotifySystem">Browser-Mitteilungen erlauben</button></div><div class="dart-notify-options"><label><input type="checkbox" data-notify="games"> Einmaliger Aufruf zu Spielbeginn</label><label><input type="checkbox" data-notify="drinks"> Getränke erhalten / selbst buchen</label><label><input type="checkbox" data-notify="sound"> Klingelton</label></div><p id="dartNotifyStatus" role="status"></p><small>Push bei geschlossener App ist in dieser Dateiversion noch nicht eingerichtet. Im Hintergrund kann dein Handy die Verbindung und den Ton unterbrechen.</small>`;
$('view-club').prepend(panel);
const toastBox=document.createElement('div');toastBox.id='dartNotifyToasts';toastBox.setAttribute('aria-live','polite');toastBox.setAttribute('aria-atomic','false');document.body.append(toastBox);
function save(){try{localStorage.setItem(storageKey,JSON.stringify(prefs));}catch(_){}renderSettings();}
function identity(){const next=isMember&&window.dartAuth?.userId?String(window.dartAuth.userId):null;if(next!==owner){owner=next;barReady=false;seenBar=new Set();notified=new Set();seenGames=new Set();try{const saved=JSON.parse(localStorage.getItem(gameStorageKey())||'[]');if(Array.isArray(saved))seenGames=new Set(saved.filter(x=>typeof x==='string'));}catch(_){}toastBox.replaceChildren();}return owner;}
function gameStorageKey(){return 'dartpro-match-calls-v2:'+owner;}
function rememberGame(id){seenGames.add(String(id));while(seenGames.size>1500)seenGames.delete(seenGames.values().next().value);try{localStorage.setItem(gameStorageKey(),JSON.stringify([...seenGames]));}catch(_){} }
function renderSettings(message){identity();panel.hidden=!isMember;panel.querySelectorAll('[data-notify]').forEach(el=>el.checked=prefs[el.dataset.notify]);$('dartNotifyDisable').disabled=!prefs.enabled;$('dartNotifyStatus').textContent=message||(!prefs.enabled?'Meldungen ausgeschaltet.':`Meldungen eingeschaltet · ${prefs.sound?(context?.state==='running'?'Ton bereit.':'Für Ton einmal „Aktivieren & Ton testen“ antippen.'):'Ton aus.'}${!window.dartAuth?.playerId?' Bitte dein Spielerprofil unter Mein Konto / PIN einrichten.':''}`);}
async function unlockAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;if(!context)context=new AC();if(context.state==='suspended')await context.resume();return context.state==='running';}catch(_){return false;}}
function ring(kind){if(!prefs.sound||context?.state!=='running')return;try{const notes=kind==='drink'?[660,880]:[784,988,1175];notes.forEach((hz,i)=>{const at=context.currentTime+i*.19,osc=context.createOscillator(),gain=context.createGain();osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.15,at+.015);gain.gain.exponentialRampToValueAtTime(.001,at+.3);osc.connect(gain);gain.connect(context.destination);osc.start(at);osc.stop(at+.32);osc.onended=()=>{osc.disconnect();gain.disconnect();};});}catch(_){}}
async function systemMessage(title,body,key){if(!prefs.system||!('Notification'in window)||Notification.permission!=='granted')return;try{const registration='serviceWorker'in navigator?await navigator.serviceWorker.getRegistration():null;if(registration){await registration.showNotification(title,{body,tag:key});}else{const n=new Notification(title,{body,tag:key});n.onclick=()=>{window.focus();n.close();};setTimeout(()=>n.close(),15000);}}catch(_){renderSettings('Meldung in der App angezeigt. Dieser Browser unterstützt hier keine Systemmitteilungen.');}}
function emit(key,title,body,kind,matchId){if(!identity()||!prefs.enabled||notified.has(key))return;if(kind==='game'&&activeMatch){if(matchId)rememberGame(matchId);return;}notified.add(key);if(notified.size>1500)notified.delete(notified.values().next().value);ring(kind);const toast=document.createElement('article');toast.className='dart-notify-toast';const heading=document.createElement('strong');heading.textContent=title;const text=document.createElement('p');text.textContent=body;const close=document.createElement('button');close.type='button';close.className='btn-sm btn-secondary';close.textContent='Schließen';close.onclick=()=>toast.remove();toast.append(heading,text,close);if(matchId){const go=document.createElement('button');go.type='button';go.className='btn-sm btn-primary';go.textContent='Zum Spiel';go.onclick=()=>{openLiveScorer(matchId);toast.remove();};toast.append(go);}toastBox.prepend(toast);while(toastBox.children.length>3)toastBox.lastElementChild.remove();setTimeout(()=>toast.remove(),15000);void systemMessage(title,body,key);}
function bookingText(row){const label=row.drink_label||(row.type==='bier'?'Bier':'Alkoholfrei');return `${label} · ${Number(row.amount||0).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}`;}
function inspectBar(rows){if(!identity())return;const ids=new Set(rows.map(t=>String(t.id)));if(barReady&&prefs.enabled&&prefs.drinks){const mine=rows.filter(t=>!seenBar.has(String(t.id))&&String(t.player_id)===String(window.dartAuth?.playerId)&&t.status==='open');for(const t of mine)emit('drink:'+t.id,'🍺 Getränk für dich gebucht',bookingText(t),'drink');}seenBar=ids;barReady=true;}
function ownBooking(receipt,row){if(!identity()||!prefs.enabled||!prefs.drinks||!receipt?.booking_id)return;emit('drink:'+receipt.booking_id,'🍺 Getränk gebucht',`${bookingText(row)} für ${row.player_name}`,'drink');}
function inspectGames(){
 if(!identity())return;
 const pid=String(window.dartAuth?.playerId||'');if(!pid)return;
 const boards=new Map();for(const m of tournamentMatches){
  const key=String(m.board);if(!m.isFinished&&(!boards.has(key)||dartTournamentCore.active(m)))boards.set(key,m);
 }
 for(const m of boards.values()){
  if(![m.p1,m.p2].some(p=>String(p.id)===pid))continue;
  const id=String(m.id);if(seenGames.has(id))continue;
  const started=[m.p1Darts,m.p2Darts,m.p1Legs,m.p2Legs,m.p1TotalScore,m.p2TotalScore].some(n=>Number(n)>0)||Number(m.live_visit?.darts)>0;
  // Opening/scoring a match counts as having received its call, even with alerts disabled.
  if(activeMatch||started){rememberGame(id);continue;}
  if(prefs.enabled&&prefs.games){rememberGame(id);emit('match:'+id,'🎯 Dein Spiel beginnt',`Board ${m.board}: ${m.p1.name} gegen ${m.p2.name}`,'game',m.id);}
 }
}
$('dartNotifyEnable').onclick=async()=>{prefs.enabled=true;const ready=await unlockAudio();save();inspectBar(barTransactions);inspectGames();ring('game');renderSettings(ready?'Aktiviert. Spielaufrufe und Getränke haben unterschiedliche Signaltöne.':'Meldungen aktiviert. Ton ist auf diesem Gerät momentan nicht verfügbar.');};
$('dartNotifyDisable').onclick=()=>{prefs.enabled=false;toastBox.replaceChildren();save();};
panel.querySelectorAll('[data-notify]').forEach(el=>el.onchange=async()=>{prefs[el.dataset.notify]=el.checked;if(el.dataset.notify==='sound'&&el.checked){await unlockAudio();ring('drink');}save();});
$('dartNotifySystem').onclick=async()=>{if(!window.isSecureContext||!('Notification'in window)){renderSettings('Browser-Mitteilungen brauchen eine unterstützte HTTPS-Web-App. In-App-Meldungen und Ton kannst du oben aktivieren.');return;}try{const permission=await Notification.requestPermission();prefs.system=permission==='granted';save();renderSettings(prefs.system?'Browser-Erlaubnis erteilt. Bitte zusätzlich Meldungen aktivieren; Hintergrund-Push ist noch nicht eingerichtet.':'Browser-Mitteilungen nicht erlaubt. In-App-Meldungen bleiben verfügbar.');}catch(_){renderSettings('Dieser Browser erlaubt hier keine Systemmitteilungen.');}};
const oldUI=window.updateAdminUI;window.updateAdminUI=function(...args){const result=oldUI.apply(this,args);renderSettings();return result;};
const oldOpenForAlerts=window.openLiveScorer;
window.openLiveScorer=async function(...args){const result=await oldOpenForAlerts.apply(this,args);if(identity()&&activeMatch)rememberGame(activeMatch.id);return result;};
window.dartNotify={inspectBar,inspectGames,ownBooking};
document.addEventListener('pointerdown',()=>{if(prefs.enabled&&prefs.sound)void unlockAudio();},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&isMember){fetchBarTransactionsFromDb();fetchMatchesFromDb();}});
renderSettings();
})();

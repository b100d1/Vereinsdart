/* DartPro Push: Meldungen auch bei geschlossener App. Ohne VAPID-Schlüssel bleibt alles ausgeblendet und unverändert. */
(function(){
'use strict';
const VAPID_PUBLIC_KEY='BM1b584WjmiuqN_OQLSMBktMhVTFApeSOcgzY050BSgt_ISosJdI1WVu7nsZBC2UEZJmlJ_Bl6mT4QIK3_78Uac';
const FUNCTION_URL=()=>String(window.supabaseClient?.supabaseUrl||'').replace(/\/$/,'')+'/functions/v1/dartpro-push';
const optoutKey='dartpro-push-optout-v1',laterKey='dartpro-push-later-v1',eventsKey='dartpro-push-events-v1',alertsKey='dartpro-live-alerts-v1',calledKey='dartpro-push-called-v1';
const panel=document.getElementById('dartNotifications');
if(!VAPID_PUBLIC_KEY||!panel)return;
const supported='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window&&window.isSecureContext;
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const box=document.createElement('div');box.className='dart-push-box';
const status=document.createElement('p');status.setAttribute('role','status');
const enable=document.createElement('button');enable.type='button';enable.className='btn-sm btn-primary';enable.textContent='Push bei geschlossener App aktivieren';
const disable=document.createElement('button');disable.type='button';disable.className='btn-sm btn-secondary';disable.textContent='Push ausschalten';
const actions=document.createElement('div');actions.className='club-actions';actions.append(enable,disable);
const heading=document.createElement('h4');heading.textContent='📲 Push-Meldungen';
const evLabel=document.createElement('label');evLabel.className='dart-push-events';const evBox=document.createElement('input');evBox.type='checkbox';evBox.checked=eventsOn();evLabel.append(evBox,' Vereinsabend-Meldungen (neuer Termin, Absage, Erinnerung am Tag)');
evBox.onchange=async()=>{localStorage.setItem(eventsKey,evBox.checked?'1':'0');try{const sub=await current();if(sub&&Notification.permission==='granted')await store(sub);}catch(_){}};
box.append(heading,actions,evLabel,status);panel.append(box);
function say(text){status.textContent=text;}
function keyBytes(b64){const pad='='.repeat((4-b64.length%4)%4),raw=atob((b64+pad).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
function prefs(){try{const p=JSON.parse(localStorage.getItem(alertsKey)||'{}');return{games:p.games!==false,drinks:p.drinks!==false};}catch(_){return{games:true,drinks:true};}}
function eventsOn(){return localStorage.getItem(eventsKey)!=='0';}
async function current(){try{const reg=await navigator.serviceWorker.ready;return await reg.pushManager.getSubscription();}catch(_){return null;}}
async function store(sub){
  const json=sub.toJSON(),p=prefs();
  const {error}=await supabaseClient.from('dartpro_push_subscriptions').upsert({endpoint:json.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth,games:p.games,drinks:p.drinks,events:eventsOn()},{onConflict:'endpoint'});
  if(error)throw Error(error.message);
}
async function refresh(){
  const member=typeof isMember!=='undefined'&&isMember;
  box.hidden=!member;if(!member)return;
  if(!supported){enable.hidden=disable.hidden=true;say(ios&&!standalone?'Auf dem iPhone zuerst die App über „Teilen → Zum Home-Bildschirm“ installieren und von dort öffnen. Dann steht Push hier zur Verfügung.':'Dieser Browser unterstützt keine Push-Meldungen.');return;}
  const sub=await current(),on=!!sub&&Notification.permission==='granted';
  enable.hidden=on;disable.hidden=!on;
  say(on?'Push ist auf diesem Gerät aktiv. Spielaufrufe und Getränke erreichen dich auch bei geschlossener App (nach deinen Einstellungen oben).':(Notification.permission==='denied'?'Mitteilungen sind für diese App im Browser blockiert. Bitte in den Geräteeinstellungen wieder erlauben.':'Noch nicht aktiviert.'));
}
enable.onclick=async()=>{
  enable.disabled=true;
  try{
    if(await Notification.requestPermission()!=='granted'){say('Ohne Erlaubnis sind keine Push-Meldungen möglich.');return;}
    const reg=await navigator.serviceWorker.ready;
    const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(VAPID_PUBLIC_KEY)});
    await store(sub);try{localStorage.removeItem(optoutKey);}catch(_){}
  }catch(e){say('Push konnte nicht aktiviert werden: '+(e&&e.message||e));return;}
  finally{enable.disabled=false;}
  refresh();
};
disable.onclick=async()=>{
  disable.disabled=true;try{localStorage.setItem(optoutKey,'1');}catch(_){}
  try{const sub=await current();if(sub){const endpoint=sub.endpoint;await sub.unsubscribe();await supabaseClient.from('dartpro_push_subscriptions').delete().eq('endpoint',endpoint);}}catch(_){}
  finally{disable.disabled=false;}
  refresh();
};
panel.addEventListener('change',async event=>{
  if(!event.target?.matches?.('[data-notify="games"],[data-notify="drinks"]'))return;
  try{const sub=await current();if(sub&&Notification.permission==='granted')await store(sub);}catch(_){}
});
/* Spielaufruf: Dieses Gerät meldet dem Server, welche Partie als Nächstes am Board dran ist. Der Server sendet pro Partie nur einmal. */
let called=new Set();try{called=new Set(JSON.parse(localStorage.getItem(calledKey)||'[]'));}catch(_){}
let sending=false;
async function announceNext(){
  if(sending||!supported||typeof isMember==='undefined'||!isMember||Notification.permission!=='granted'||typeof tournamentMatches==='undefined')return;
  const boards=new Map();
  for(const m of tournamentMatches){if(m.isFinished)continue;const key=String(m.board);if(!boards.has(key)||dartTournamentCore.active(m))boards.set(key,m);}
  const todo=[];
  for(const m of boards.values()){
    const id=String(m.id),started=dartTournamentCore.active(m)||[m.p1Darts,m.p2Darts,m.p1Legs,m.p2Legs,m.p1TotalScore,m.p2TotalScore].some(n=>Number(n)>0);
    if(!started&&!called.has(id))todo.push(id);
  }
  if(!todo.length)return;
  sending=true;
  try{
    const {data}=await supabaseClient.auth.getSession(),token=data?.session?.access_token;if(!token)return;
    for(const id of todo){
      const res=await fetch(FUNCTION_URL(),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({kind:'game',match_id:id})});
      if(res.ok||res.status===404||res.status===409){called.add(id);}
    }
    while(called.size>500)called.delete(called.values().next().value);
    try{localStorage.setItem(calledKey,JSON.stringify([...called]));}catch(_){}
  }catch(_){}finally{sending=false;}
}
if(window.dartNotify){const original=window.dartNotify.inspectGames;window.dartNotify.inspectGames=function(...args){const result=original.apply(this,args);announceNext();return result;};}
const oldUI=window.updateAdminUI;
window.updateAdminUI=function(...args){const result=typeof oldUI==='function'?oldUI.apply(this,args):undefined;refresh();return result;};
/* Automatisch an: Wer Mitteilungen schon erlaubt hat, wird still angemeldet. Sonst fragt ein Hinweis einmal nach (die Erlaubnis kann der Browser nur nach einem Tippen anfordern). Wer Push ausschaltet, wird nicht wieder angemeldet. */
const banner=document.createElement('div');banner.className='dart-push-banner';banner.hidden=true;
const bText=document.createElement('span');bText.textContent='📲 Push-Meldungen einschalten? Du erfährst sofort, wenn dein Spiel startet oder ein Getränk gebucht wird.';
const bYes=document.createElement('button');bYes.type='button';bYes.className='btn-sm btn-primary';bYes.textContent='Einschalten';
const bLater=document.createElement('button');bLater.type='button';bLater.className='btn-sm btn-secondary';bLater.textContent='Später';
banner.append(bText,bYes,bLater);document.body.prepend(banner);
bYes.onclick=()=>{banner.hidden=true;enable.click();};
bLater.onclick=()=>{banner.hidden=true;try{localStorage.setItem(laterKey,String(Date.now()));}catch(_){}};
const flag=k=>{try{return localStorage.getItem(k);}catch(_){return null;}};
let autoBusy=false,synced=false;
async function auto(){
  if(autoBusy||!supported||typeof isMember==='undefined'||!isMember){banner.hidden=true;return;}
  if(flag(optoutKey)==='1'){banner.hidden=true;return;}
  autoBusy=true;
  try{
    const perm=Notification.permission;
    if(perm==='granted'){
      banner.hidden=true;let sub=await current();
      if(!sub){const reg=await navigator.serviceWorker.ready;sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(VAPID_PUBLIC_KEY)});await store(sub);refresh();}
      else if(!synced){await store(sub);}
      synced=true;
    }else if(perm==='default'){
      const later=Number(flag(laterKey)||0);banner.hidden=Date.now()-later<3*24*3600e3&&later>0;
    }else banner.hidden=true;
  }catch(_){}finally{autoBusy=false;}
}
setInterval(auto,4000);setTimeout(auto,1500);
refresh();
})();

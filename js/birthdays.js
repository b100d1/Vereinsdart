/* Geburtstage: freiwillig, nur Tag und Monat. Jedes Mitglied trägt seinen eigenen ein; alle Mitglieder sehen die nächsten Geburtstage; am Tag selbst gibt es eine Push-Meldung. */
(function(){
'use strict';
const host=document.getElementById('view-stats');if(!host)return;
const card=document.createElement('section');card.id='birthdays';card.className='dg-card';card.hidden=true;
const h=document.createElement('h3');h.textContent='🎂 Geburtstage';
const list=document.createElement('div'),form=document.createElement('div');form.className='club-row';
const day=document.createElement('select'),mon=document.createElement('select');
day.setAttribute('aria-label','Tag');mon.setAttribute('aria-label','Monat');
for(let d=1;d<=31;d++)day.add(new Option(String(d),String(d)));
['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'].forEach((m,i)=>mon.add(new Option(m,String(i+1))));
const save=document.createElement('button');save.type='button';save.className='btn-sm btn-primary';save.textContent='Meinen Geburtstag speichern';
const del=document.createElement('button');del.type='button';del.className='btn-sm btn-secondary';del.textContent='Entfernen';
const msg=document.createElement('p');msg.setAttribute('role','status');
const note=document.createElement('p');note.className='club-note';note.textContent='Freiwillig und nur Tag und Monat, kein Jahr. Alle Mitglieder sehen den Eintrag und bekommen am Tag eine Push-Meldung.';
const own=document.createElement('div');own.append(day,mon,save,del);
card.append(h,list,own,msg,note);host.append(card);
const nm=id=>clubDatabase.find(p=>Number(p.id)===Number(id))?.name||'Spieler';
let rows=[],loading=false,at=0;
function nextDate(m,d){const now=new Date(),y=now.getFullYear();let t=new Date(y,m-1,d);const today=new Date(y,now.getMonth(),now.getDate());if(t<today)t=new Date(y+1,m-1,d);return t;}
function draw(){
  list.replaceChildren();
  const up=rows.map(r=>({...r,next:nextDate(r.month,r.day)})).sort((a,b)=>a.next-b.next).slice(0,6);
  if(!up.length){const p=document.createElement('p');p.textContent='Noch keine Geburtstage eingetragen.';list.append(p);}
  const today=new Date();
  for(const r of up){const p=document.createElement('p');const isToday=r.next.getDate()===today.getDate()&&r.next.getMonth()===today.getMonth();p.textContent=`${isToday?'🎉 Heute: ':''}${nm(r.player_id)} · ${String(r.day).padStart(2,'0')}.${String(r.month).padStart(2,'0')}.`;list.append(p);}
  const pid=typeof dartAuth!=='undefined'?dartAuth?.playerId:null;own.hidden=!pid;
  const mine=rows.find(r=>Number(r.player_id)===Number(pid));if(mine){day.value=String(mine.day);mon.value=String(mine.month);}
  del.hidden=!mine;
}
async function load(force){
  const member=typeof isMember!=='undefined'&&isMember;card.hidden=!member;if(!member||loading||(!force&&Date.now()-at<60000))return;
  loading=true;try{const {data,error}=await supabaseClient.from('dartpro_birthdays').select('player_id,month,day');if(error)throw error;rows=data||[];at=Date.now();draw();}
  catch(_){list.textContent='Geburtstage konnten nicht geladen werden.';}finally{loading=false;}
}
save.onclick=async()=>{
  const pid=dartAuth?.playerId;if(!pid)return;save.disabled=true;
  try{const {error}=await supabaseClient.from('dartpro_birthdays').upsert({player_id:Number(pid),month:Number(mon.value),day:Number(day.value)},{onConflict:'player_id'});if(error)throw error;msg.textContent='Gespeichert.';await load(true);}
  catch(e){msg.textContent='Das Datum ist ungültig oder konnte nicht gespeichert werden.';}finally{save.disabled=false;}
};
del.onclick=async()=>{const pid=dartAuth?.playerId;if(!pid)return;del.disabled=true;try{const {error}=await supabaseClient.from('dartpro_birthdays').delete().eq('player_id',Number(pid));if(error)throw error;msg.textContent='Entfernt.';await load(true);}catch(_){msg.textContent='Entfernen fehlgeschlagen.';}finally{del.disabled=false;}};
const old=window.switchView;if(typeof old==='function')window.switchView=function(v){const r=old.apply(this,arguments);if(v==='stats')setTimeout(()=>load(true),50);return r;};
setInterval(()=>{if(host.style.display!=='none')load(false);},15000);setTimeout(()=>load(false),2000);
})();

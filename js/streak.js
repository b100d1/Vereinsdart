/* 0.77: Trainings-Serie auf der Startseite (Daten: dartpro_streak(), nur Mitglieder).
   Gezählt werden Tage mit Darts in der App (Training, Turnier, Arcade); bis zu 3 Ruhetage am Stück sind erlaubt.
   Dazu die Push-Links: /#serie öffnet das Training, /#rekorde die Hall of Fame. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const member=()=>typeof isMember!=='undefined'&&isMember&&window.dartAuth?.playerId!=null;
const card=document.createElement('section');card.id='st-card';card.className='st-card';card.hidden=true;
let at=0,busy=false,last=null;
function mount(){if(card.isConnected)return;const links=document.querySelector('#view-home .home-links');if(links)links.before(card);}
function render(d){
 const me=d&&d.me;if(!me||(!me.days&&!me.best)){card.hidden=true;return;}
 const days=me.days|0,left=me.left|0,today=!!me.today;
 const state=!days?'off':today?'ok':left===0?'danger':'wait';
 const line=!days?`Deine beste Serie: <b>${me.best} Tage</b>. Wirf heute ein paar Darts und starte eine neue!`
  :today?`Heute schon dabei ✓ · Rekord: ${me.best} Tage`
  :left===0?`<b>Heute ist der letzte Tag!</b> Wirf ein paar Darts, sonst ist die Serie weg.`
  :`Noch ${left} ${left===1?'Ruhetag':'Ruhetage'} übrig · Rekord: ${me.best} Tage`;
 const top=(d.top||[]).filter(t=>t.days>=2).slice(0,3);
 card.className='st-card st-'+state;
 card.innerHTML=`<div class="st-main"><span class="st-flame" aria-hidden="true">${days?'🔥':'🪵'}</span><div class="st-txt"><strong>${days?days+' '+(days===1?'Tag':'Tage')+' Trainings-Serie':'Keine laufende Serie'}</strong><span>${line}</span></div>
 ${state==='danger'||state==='off'?'<button type="button" class="st-go" data-st-go>Jetzt werfen</button>':''}</div>
 ${top.length?`<p class="st-top">Vereins-Serien: ${top.map((t,i)=>`${['🥇','🥈','🥉'][i]} ${esc(t.name)} ${t.days}`).join(' · ')}</p>`:''}`;
 card.hidden=false;
}
async function load(force){
 mount();if(!member()){card.hidden=true;return;}
 if(busy||(!force&&Date.now()-at<10*60*1000&&last)){render(last);return;}
 busy=true;try{const sb=window.supabaseClient||(typeof supabaseClient!=='undefined'?supabaseClient:null);if(!sb)return;
  const {data,error}=await sb.rpc('dartpro_streak');if(error)throw error;last=data;at=Date.now();render(data);}
 catch(_){card.hidden=true;}finally{busy=false;}
}
card.addEventListener('click',e=>{if(e.target.closest('[data-st-go]')){try{switchView('bot');}catch(_){}}});
setTimeout(()=>load(true),4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(false);});
/* Links aus den Push-Meldungen */
function fromLink(){const h=location.hash;if(h!=='#serie'&&h!=='#rekorde')return;history.replaceState(null,'',location.pathname+location.search);
 const go=()=>{if(typeof switchView!=='function'){setTimeout(go,600);return;}
  if(h==='#serie')switchView('bot');else{switchView('stats');setTimeout(()=>{const hof=$('hall-of-fame');if(hof&&!hof.hidden)hof.scrollIntoView({behavior:'smooth',block:'start'});},1200);}};
 setTimeout(go,1000);}
fromLink();window.addEventListener('hashchange',fromLink);
window.dpStreak={load,render};
})();

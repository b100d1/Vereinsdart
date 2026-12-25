/* Abzeichen-Sammlung (0.71): Bronze, Silber, Gold mit Fortschritt.
   Quellen: Turnierspiele (dartResultsData), eigenes Training (dart_stats read), Arcade-Bestenliste, Level (Spind).
   Neu freigeschaltete Stufen werden mit einer kleinen Feier angezeigt (gemerkt je Spieler auf dem Gerät).
   Nur angemeldete Mitglieder. Alles wird im Browser berechnet; es wird nichts gespeichert. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D=window.dartResultsData;
const member=()=>{try{return !!isMember&&!!window.dartAuth?.playerId;}catch(_){return false;}};
const TIERS=['Bronze','Silber','Gold'];
// [key, Gruppe, Symbol, Titel, Beschreibung mit {n}, Stufen, Einheit]
const BADGES=[
 ['wins','Turnier','🎯','Sieger','{n} Turnierspiele gewonnen',[1,10,50]],
 ['games','Turnier','🎽','Stammspieler','{n} Turnierspiele gespielt',[10,50,150]],
 ['streak','Turnier','🔥','Siegesserie','{n} Siege in Folge',[3,5,8]],
 ['checkout','Turnier','💥','Finisher','Checkout ab {n} im Turnier',[60,100,150]],
 ['avg','Turnier','📈','Scoring-Maschine','Match-Average ab {n}',[40,60,80]],
 ['clean','Turnier','🧹','Weiße Weste','{n}× ohne Legverlust gewonnen (ab 2 Legs)',[1,5,15]],
 ['nights','Turnier','⭐','Abendsieger','{n}× Tagessieger eines Spielabends',[1,5,15]],
 ['rivals','Turnier','🤝','Vereinsmensch','gegen {n} verschiedene Gegner gespielt',[5,10,20]],
 ['tdarts','Training','🏋️','Trainingsfleiß','{n} Trainingsdarts',[1000,10000,50000]],
 ['tdays','Training','📅','Dranbleiber','an {n} Tagen trainiert',[5,25,100]],
 ['coRate','Training','✅','Checkout-Profi','Checkout-Trainer mit {n} % Quote',[30,50,70]],
 ['bermuda','Training','🔺','Bermuda-Kapitän','Bermuda mit {n} Punkten',[300,500,800]],
 ['tavg','Training','🎯','Trainings-Ass','X01-Training mit Average ab {n}',[45,60,75]],
 ['arcade','Arcade','🕹️','Arcade-Held','in {n} Arcade-Bestenlisten (Top 10)',[1,4,9]],
 ['arcadeTop','Arcade','👾','Highscore-Jäger','{n}× Platz 1 einer Arcade-Bestenliste',[1,3,6]],
 ['level','Verein','🧥','Spind-Legende','Level {n} erreicht',[5,10,20]]
];
let stats=null,loadedAt=0,busy=null,owner=null;

async function training(){try{const {data,error}=await supabaseClient.rpc('dart_stats',{action:'read'});if(error||data?.error)return [];const me=Number(data.me);return (data.training||[]).filter(r=>Number(r[0])===me);}catch(_){return [];}}
async function arcade(){try{return await window.dartArcadeBoard?.load?.();}catch(_){return null;}}
function compute(me,games,tr,ar,level){
 const mine=games.filter(g=>g.a.id===me||g.b.id===me).map(g=>{const s=g.a.id===me?g.a:g.b,o=g.a.id===me?g.b:g.a;return {s,o,win:g.winner===me,at:g.at,day:new Date(g.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'})};});
 let streak=0,best=0;for(const g of mine){streak=g.win?streak+1:0;best=Math.max(best,streak);}
 // Tagessiege über alle Spiele
 const byDay=new Map();for(const g of games){const d=new Date(g.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});if(!byDay.has(d))byDay.set(d,new Map());const m=byDay.get(d);
  for(const [x,y] of [[g.a,g.b],[g.b,g.a]]){if(!m.has(x.id))m.set(x.id,{id:x.id,w:0,diff:0});const r=m.get(x.id);r.w+=x.won>y.won?1:0;r.diff+=x.won-x.lost;}}
 let nights=0;for(const m of byDay.values()){const top=[...m.values()].sort((a,b)=>b.w-a.w||b.diff-a.diff)[0];if(top&&top.id===me&&top.w>0)nights++;}
 const v={
  wins:mine.filter(g=>g.win).length,games:mine.length,streak:best,
  checkout:Math.max(0,...mine.map(g=>g.s.checkout||0)),
  avg:Math.floor(Math.max(0,...mine.filter(g=>g.s.darts>=9).map(g=>D.avg(g.s)))),
  clean:mine.filter(g=>g.win&&g.s.won>=2&&g.s.lost===0).length,nights,
  rivals:new Set(mine.map(g=>g.o.id)).size,
  tdarts:tr.reduce((n,r)=>n+Number(r[2]||0),0),
  tdays:new Set(tr.map(r=>String(r[5]).slice(0,10))).size,
  coRate:Math.floor(Math.max(0,...tr.filter(r=>r[1]==='checkout').map(r=>Number(r[3])))),
  bermuda:Math.max(0,...tr.filter(r=>r[1]==='bermuda').map(r=>Number(r[3]))),
  tavg:Math.floor(Math.max(0,...tr.filter(r=>r[1]==='x01'&&Number(r[2])>=15).map(r=>Number(r[3])))),
  arcade:ar?Object.values(ar.games||{}).filter(rows=>rows.some(x=>Number(x[0])===me)).length:0,
  arcadeTop:ar?Object.values(ar.games||{}).filter(rows=>rows[0]&&Number(rows[0][0])===me).length:0,
  level:Number(level)||0
 };
 return BADGES.map(([key,group,icon,title,text,steps])=>{const val=v[key]||0,tier=steps.filter(s=>val>=s).length,next=steps[tier];
  return {key,group,icon,title,text,steps,val,tier,next,pct:next?Math.min(100,Math.round(100*val/next)):100};});
}
async function load(force){
 if(!member()||!D)return null;if(busy)return busy;if(stats&&!force&&Date.now()-loadedAt<90000)return stats;
 busy=(async()=>{try{const me=Number(window.dartAuth.playerId);const [games,tr,ar]=await Promise.all([D.load(),training(),arcade()]);
  stats=compute(me,games,tr,ar,window.dartRewards?.level?.(me));loadedAt=Date.now();celebrate(me);return stats;}finally{busy=null;}})();return busy;
}
const count=()=>stats?stats.reduce((n,b)=>n+b.tier,0):0;
const total=BADGES.length*3;
const medal=b=>`<span class="bd-medal t${b.tier}" aria-hidden="true">${b.icon}</span>`;

// Neu freigeschaltete Stufen feiern
function celebrate(me){
 const k='dartpro.badges.'+me;let seen=null;try{seen=JSON.parse(localStorage.getItem(k)||'null');}catch(_){}
 const now=Object.fromEntries(stats.map(b=>[b.key,b.tier]));
 try{localStorage.setItem(k,JSON.stringify(now));}catch(_){}
 if(!seen)return; // erstes Mal: nichts feiern, nur merken
 const fresh=stats.filter(b=>b.tier>(seen[b.key]||0));if(!fresh.length)return;
 const b=fresh.sort((x,y)=>y.tier-x.tier)[0];
 const t=document.createElement('div');t.className='bd-toast';t.setAttribute('role','status');
 t.innerHTML=`<div class="bd-burst" aria-hidden="true">${'<i></i>'.repeat(14)}</div>${medal(b)}<div><small>Neues Abzeichen${fresh.length>1?' (+'+(fresh.length-1)+' weitere)':''}</small><b>${esc(b.title)} · ${TIERS[b.tier-1]}</b><span>${esc(b.text.replace('{n}',b.steps[b.tier-1].toLocaleString('de-DE')))}</span></div>`;
 t.onclick=()=>{t.remove();open();};document.body.append(t);setTimeout(()=>t.classList.add('out'),6500);setTimeout(()=>t.remove(),7200);
}

// ---------- Startseite: Leiste ----------
const home=document.createElement('button');home.type='button';home.className='home-badges';home.hidden=true;home.dataset.bd='open';
($('homeMatch')?.parentElement?.querySelector('.home-links')||null)?.before(home);
let homeKey='';
function renderHome(){
 if(!home.isConnected)return;if(!member()){home.hidden=true;homeKey='';return;}
 if(!stats){load().then(renderHome).catch(()=>{});return;}
 const got=stats.filter(b=>b.tier).sort((a,b)=>b.tier-a.tier),near=stats.filter(b=>b.next).sort((a,b)=>b.pct-a.pct)[0];
 const key=JSON.stringify([count(),near?.key,near?.pct]);if(key===homeKey)return;homeKey=key;home.hidden=false;
 home.innerHTML=`<span class="hb-medals">${got.slice(0,5).map(medal).join('')||'<span class="bd-medal t0">🎖️</span>'}</span><span class="hb-text"><b>🎖️ Abzeichen ${count()}/${total}</b>${near?`<small>Fast geschafft: ${esc(near.title)} ${TIERS[near.tier]} · ${near.pct} %</small>`:'<small>Alles gesammelt – Legende!</small>'}</span><span class="hb-go">›</span>`;
}

// ---------- Sammlung (Vollbild) ----------
const box=document.createElement('div');box.id='bd-box';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Abzeichen');document.body.append(box);
function renderBox(){
 if(box.hidden)return;if(!stats){box.innerHTML='<div class="bd-card"><p>Lade …</p></div>';return;}
 const groups=[...new Set(stats.map(b=>b.group))];
 box.innerHTML=`<div class="bd-card"><div class="bd-top"><div><small>Meine Sammlung</small><h2>🎖️ Abzeichen</h2><span>${count()} von ${total} Stufen · ${stats.filter(b=>b.tier===3).length}× Gold</span></div><button type="button" data-bd="close" aria-label="Schließen">✕</button></div>
  <div class="bd-progress"><i style="width:${Math.round(100*count()/total)}%"></i></div>
  ${groups.map(g=>`<h3>${esc(g)}</h3><div class="bd-grid">${stats.filter(b=>b.group===g).map((b,i)=>`<div class="bd-item t${b.tier}" style="--i:${i}">${medal(b)}<b>${esc(b.title)}</b><small class="bd-tier">${b.tier?TIERS[b.tier-1]:'Noch gesperrt'}</small>
   <span>${esc(b.text.replace('{n}',(b.next||b.steps[2]).toLocaleString('de-DE')))}</span>${b.next?`<div class="bd-bar"><i style="width:${b.pct}%"></i></div><small>${Number(b.val).toLocaleString('de-DE')} / ${b.next.toLocaleString('de-DE')}</small>`:'<small class="bd-done">✔ Alle Stufen</small>'}</div>`).join('')}</div>`).join('')}
  <p class="bd-note">Abzeichen zählen Turnierspiele, dein Training (mit Anmeldung gespeichert), die Arcade-Bestenlisten und dein Spind-Level.</p></div>`;
}
function open(){box.hidden=false;document.body.classList.add('bd-open');renderBox();load(true).then(()=>{renderBox();renderHome();}).catch(()=>{});}
function close(){box.hidden=true;document.body.classList.remove('bd-open');}
document.addEventListener('click',e=>{const b=e.target.closest('[data-bd]');if(!b)return;if(b.dataset.bd==='open')open();else close();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});
setInterval(()=>{const id=member()?window.dartAuth.playerId:null;if(id!==owner){owner=id;stats=null;homeKey='';}if(!document.hidden){if(id&&Date.now()-loadedAt>180000)load(true).then(renderHome).catch(()=>{});else renderHome();}},3000);
renderHome();
window.dartBadges={load,compute,BADGES,open};
})();

/* DartPro 0.76i – "Vom Thron gestoßen!": Meldung, wenn dich jemand bei einem Arcade-Spiel vom 1. Platz
   (oder vom Podest) verdrängt – ewige Bestenlisten und Wochen-Challenge.
   Die App merkt sich auf diesem Gerät deine Plätze und vergleicht sie beim Öffnen und alle 5 Minuten mit der
   Bestenliste (dart_arcade 'board', wie die Bestenliste selbst). Meldung als Banner mit "Revanche!"; läuft die
   App im Hintergrund und sind Mitteilungen erlaubt, zusätzlich als System-Mitteilung. Keine Datenbank-Änderung. */
(function(){
'use strict';
const KEY='dartpro.arcade.ranks.v1',SEEN='dartpro.arcade.dethrone.seen';
const SOLO=['meteor','safe','invasion','fireworks','fishing','bomb','tower','dragon','race'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const better=(game,a,b)=>game==='race'?(a.darts-b.darts)||(b.score-a.score):(b.score-a.score)||(a.darts-b.darts);
const member=()=>{try{return !!(isMember||isAdmin);}catch(_){return false;}};
const myId=()=>window.dartAuth?.playerId??null;
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(_){return null;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}};
const G=()=>window.dartArcadeCore?.GAMES||{};
const fmt=(game,x)=>game==='race'?x.darts+' Darts':Number(x.score).toLocaleString('de-DE')+' Punkte';

/* Bestenliste → {key:{rank,top:{name,score,darts},mine}} für mich */
function ranks(d){const me=Number(d?.me??myId());if(!Number.isFinite(me))return null;const out={};
 const add=(key,game,list)=>{list=list.slice().sort((a,b)=>better(game,a,b));const i=list.findIndex(x=>Number(x.player)===me);if(i<0)return;
  out[key]={rank:i+1,game,top:list[0]&&{name:list[0].name,player:list[0].player,score:list[0].score,darts:list[0].darts},mine:{score:list[i].score,darts:list[i].darts},size:list.length};};
 for(const g of SOLO)add(g,g,(d.games?.[g]||[]).map(x=>({player:x[0],name:x[1],score:x[2],darts:x[3]})));
 if(d.week?.game)add('week:'+(d.week.seed??d.week.ends??''),d.week.game,(d.challenge||[]).map(x=>({player:x[0],name:x[1],score:x[2],darts:x[3]})));
 return out;}

function compare(prev,now){const alerts=[];if(!prev)return alerts;
 for(const [k,n] of Object.entries(now)){const p=prev[k];if(!p)continue;
  const title=(G()[n.game]?.icon||'🕹️')+' '+(G()[n.game]?.title||n.game)+(k.startsWith('week:')?' (Wochen-Challenge)':'');
  if(p.rank===1&&n.rank>1&&n.top&&Number(n.top.player)!==Number(myId()))alerts.push({k,game:n.game,week:k.startsWith('week:'),lvl:'throne',title,text:`${n.top.name} hat dich vom 1. Platz gestoßen! ${fmt(n.game,n.top)} – du bist jetzt ${n.rank}.`});
  else if(p.rank<=3&&n.rank>3)alerts.push({k,game:n.game,week:k.startsWith('week:'),lvl:'podium',title,text:`Du bist vom Podest gefallen – jetzt Platz ${n.rank}. Spitze: ${n.top?.name||'?'} mit ${n.top?fmt(n.game,n.top):'?'}.`});}
 return alerts;}

async function check(){
 if(!member()||document.hidden&&!navigator.serviceWorker)return;
 let d=null;try{const {data,error}=await supabaseClient.rpc('dart_arcade',{action:'board',p:{}});if(error||data?.error)return;d=data;}catch(_){return;}
 const now=ranks(d);if(!now)return;const owner=String(myId());const store=read(KEY)||{};const prev=store.owner===owner?store.ranks:null;
 write(KEY,{owner,ranks:now,at:Date.now()});
 const seen=read(SEEN)||{};const fresh=compare(prev,now).filter(a=>{const id=a.k+'#'+a.lvl+'#'+(now[a.k].top?.player)+'#'+now[a.k].top?.score;if(seen[id])return false;seen[id]=Date.now();return true;});
 write(SEEN,Object.fromEntries(Object.entries(seen).filter(([,t])=>Date.now()-t<30*864e5)));
 if(!fresh.length)return;
 fresh.sort((a,b)=>(a.lvl==='throne'?0:1)-(b.lvl==='throne'?0:1));
 show(fresh);if(document.hidden)systemNote(fresh[0]);}

function show(list){document.getElementById('dp-dethrone')?.remove();const a=list[0],more=list.length-1;
 const el=document.createElement('div');el.id='dp-dethrone';el.className='dp-dethrone '+a.lvl;el.setAttribute('role','alert');
 el.innerHTML=`<div class="dp-dt-ic">${a.lvl==='throne'?'👑💥':'📉'}</div><div class="dp-dt-tx"><b>${a.lvl==='throne'?'Vom Thron gestoßen!':'Vom Podest gefallen!'}</b><small>${esc(a.title)}</small><p>${esc(a.text)}</p>${more>0?`<small>+ ${more} weitere Bestenliste${more>1?'n':''}</small>`:''}</div>
 <div class="dp-dt-act"><button type="button" class="go" data-dt="play">⚔️ Revanche!</button><button type="button" data-dt="close">Später</button></div>`;
 el.onclick=e=>{const b=e.target.closest('[data-dt]');if(!b)return;el.remove();if(b.dataset.dt==='play')revanche(a);};
 document.body.append(el);try{navigator.vibrate?.([120,60,120]);}catch(_){}
 try{window.dartCaller?.active?.()&&!document.hidden&&window.dartCaller.say(['w_letsplay']);}catch(_){}}
function revanche(a){const A=window.dartArcade;if(!A)return;
 const name=(()=>{try{const p=(clubDatabase||[]).find(x=>Number(x.id)===Number(myId()));return p?.name?String(p.name).slice(0,24):'Du';}catch(_){return 'Du';}})();
 if(a.week){A.open();setTimeout(()=>{const t=document.createElement('button');t.type='button';t.dataset.lb='board';t.hidden=true;A.root.append(t);t.click();t.remove();},250);return;}
 A.show();A.start(a.game,[name]);}
async function systemNote(a){try{if(Notification.permission!=='granted')return;const reg=await navigator.serviceWorker?.getRegistration();
 const opts={body:a.title+' · '+a.text,icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',tag:'arcade-'+a.k,data:{url:'/'}};
 if(reg)reg.showNotification(a.lvl==='throne'?'👑 Vom Thron gestoßen!':'📉 Vom Podest gefallen!',opts);else new Notification('👑 Vom Thron gestoßen!',opts);}catch(_){}}

/* nach eigenem Arcade-Spiel neue Plätze sofort merken (sonst würde ein eigener neuer Rekord als "Verlust" der alten Liste gelten) */
window.dartArcade?.hooks?.done?.push?.(()=>setTimeout(check,4000));
let started=false;function boot(){if(started||!member())return;started=true;setTimeout(check,5000);setInterval(()=>{if(!document.hidden)check();},5*60*1000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(check,1500);});}
const bt=setInterval(()=>{if(member()&&myId()!=null){boot();clearInterval(bt);}},2000);
/* Tipp auf die Push-Meldung (auch bei geschlossener App): /#arcade-revanche=<spiel|week> */
function fromLink(){const m=/^#arcade-revanche=([a-z]+)$/.exec(location.hash);if(!m)return;history.replaceState(null,'',location.pathname+location.search);
 const go=()=>{if(!window.dartArcade||!member()){setTimeout(go,800);return;}const g=m[1];revanche({week:g==='week',game:g});};setTimeout(go,1200);}
fromLink();window.addEventListener('hashchange',fromLink);
window.dpDethrone={check,ranks,compare,show};
})();

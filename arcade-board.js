/* Arcade-Bestenliste und Wochen-Challenge (0.69).
   Solo-Spiele angemeldeter Mitglieder gehen mit Startwert und allen Würfen an dart_arcade('add').
   Beim Anzeigen rechnet jede App jedes Ergebnis mit denselben Regeln nach (replay):
   Einträge, deren Punktestand nicht stimmt, werden nicht gezeigt.
   Wochen-Challenge: Spiel und Startwert kommen vom Server, für alle gleich, 5 Versuche pro Woche. */
(function(){
'use strict';
const A=window.dartArcadeCore,G=window.dartArcade;if(!A||!G)return;
const SOLO=['meteor','safe','invasion','fireworks','fishing','bomb','tower','dragon','race'];
const QKEY='dartpro.arcade.lbqueue';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const db=()=>{try{return supabaseClient;}catch(_){return null;}};
const member=()=>{try{return !!(isMember||isAdmin);}catch(_){return false;}};
const myId=()=>window.dartAuth?.playerId??null;
const myName=()=>{const id=myId();let list=[];try{list=clubDatabase||[];}catch(_){}const p=list.find(x=>Number(x.id)===Number(id));return p?.name?String(p.name).slice(0,24):'Du';};
const queue=()=>{try{return JSON.parse(localStorage.getItem(QKEY)||'[]');}catch(_){return [];}};
const saveQueue=q=>{try{localStorage.setItem(QKEY,JSON.stringify(q.slice(-50)));}catch(_){}};
// Rennspiel: weniger Darts sind besser; sonst mehr Punkte, bei Gleichstand weniger Darts
const better=(game,a,b)=>game==='race'?(a.darts-b.darts)||(b.score-a.score):(b.score-a.score)||(a.darts-b.darts);
let board=null,loadedAt=0,busy=null;

async function rpc(action,p){const c=db();if(!c)throw Error('Keine Verbindung');const {data,error}=await c.rpc('dart_arcade',{action,p:p||{}});
 if(error)throw Error(/function|schema/i.test(error.message||'')?'Die Bestenliste ist auf dem Server noch nicht eingerichtet.':error.message);if(data?.error)throw Error(data.error);return data;}
async function load(force){
 if(!member())return null;if(busy)return busy;if(board&&!force&&Date.now()-loadedAt<30000)return board;
 busy=rpc('board').then(d=>{board=d;loadedAt=Date.now();return d;}).finally(()=>{busy=null;});return busy;
}
async function flush(){
 const q=queue();if(!q.length||!member()||!navigator.onLine)return;const left=[];let last=null;
 for(const item of q){try{last=await rpc('add',item);}catch(e){last={error:e.message};if(!/Versuche|gewechselt|Ungültig|Tageslimit|eingerichtet/.test(e.message))left.push(item);}}
 saveQueue(left);loadedAt=0;return last;
}
// Ergebnis nachrechnen: liefert {ok, text} für die Anzeige
function verify(game,seed,inputs,score){
 try{const r=A.replay(game,['X'],seed,inputs),p=r.state.players[0];
  return {ok:p.score===score&&r.state.done,text:G.resultText(game,p,r.state)};}catch(_){return {ok:false,text:''};}
}
const daysLeft=w=>{const ms=new Date(w.ends)-Date.now();if(ms<=0)return 'endet gleich';const d=Math.floor(ms/864e5),h=Math.floor(ms/36e5)%24;return d?'noch '+d+(d===1?' Tag':' Tage')+(h?' '+h+' Std.':''):'noch '+h+' Std.';};
const kw=w=>'KW '+Number(String(w.week).slice(-2));
const DEFAULT_PRIZES={join:[30,10],podium:[[150,60],[100,40],[60,25]]};
const prizes=()=>board?.prizes||DEFAULT_PRIZES;
const xpc=(r,short)=>short?`+${r[0]} XP · +${r[1]} 🪙`:`+${r[0]} XP · +${r[1]} Coins`;
const prizeChips=()=>{const p=prizes();return `<div class="ar-prizes">${p.podium.map((r,i)=>`<span class="ar-prize p${i+1}"><b>${['🥇','🥈','🥉'][i]}</b>${xpc(r,true)}</span>`).join('')}<span class="ar-prize pj"><b>🎟️ Mitmachen</b>${xpc(p.join,true)}</span></div>`;};
// Eigener Platz in der Vorwoche (für die Gewinn-Meldung)
const lastWin=d=>{const top=d?.last?.top||[],i=top.findIndex(t=>Number(t[3])===Number(d.me));return i>=0&&i<3?{rank:i+1,prize:(d.prizes||DEFAULT_PRIZES).podium[i],game:d.last.game}:null;};
const myRank=d=>{if(!d)return 0;const w=d.week;return (d.challenge||[]).filter(x=>verify(w.game,w.seed,x[4],x[2]).ok).findIndex(x=>Number(x[0])===Number(d.me))+1;};

// ---------- Spielende: Ergebnis einreichen ----------
G.hooks.done.push(e=>{
 if(G.state.tv||e.names.length!==1||!SOLO.includes(e.game))return;
 if(!member()){G.note('Tipp: Angemeldet kommen deine Solo-Spiele in die Vereins-Bestenliste.');return;}
 const p=e.state.players[0];
 saveQueue([...queue(),{id:crypto.randomUUID(),game:e.game,seed:e.seed>>>0,inputs:e.inputs,score:p.score,challenge:e.challenge}]);
 if(!G.state.versus)G.note(e.challenge?'⏳ Wertung für die Wochen-Challenge wird gespeichert …':'⏳ Wird in der Vereins-Bestenliste gespeichert …');
 flush().then(async r=>{
  if(G.state.versus){renderHome();return;} // im Duell zeigt arcade-versus.js das Ergebnis
  if(r&&r.error){G.note('⚠️ '+r.error);return;}
  if(!r){G.note('📶 Offline – wird gespeichert, sobald du wieder online bist.');return;}
  const d=await load(true).catch(()=>null);
  const vrank=(list,seedOf)=>list.filter(x=>verify(e.game,seedOf(x),x.inputs,x.score).ok).findIndex(x=>Number(x.player)===Number(d.me))+1;
  if(r.reward){window.dartRewards?.refresh?.();}
  if(e.challenge&&d){const rank=vrank((d.challenge||[]).map(x=>({player:x[0],score:x[2],inputs:x[4]})),()=>d.week.seed);
   G.note('🏆 Challenge-Versuch '+d.attempts+'/5 gewertet'+(rank?' · du bist Platz '+rank:'')+'.'+(r.reward?' 🎁 '+xpc(r.reward)+' fürs Mitmachen!':'')+(rank&&rank<=3?' Halte den Platz bis Sonntag: '+xpc(prizes().podium[rank-1])+'.':''));}
  else if(d){const rank=vrank((d.games?.[e.game]||[]).map(x=>({player:x[0],score:x[2],seed:x[4],inputs:x[5]})),x=>x.seed);
   G.note('📈 In der Vereins-Bestenliste gespeichert'+(rank?' · Platz '+rank+' in '+A.GAMES[e.game].title:'')+'.');}
  else G.note('📈 In der Vereins-Bestenliste gespeichert.');
  renderHome();
 });
});
addEventListener('online',()=>flush());setTimeout(flush,4000);

// ---------- Auswahl-Bildschirm: Challenge-Karte ----------
G.hooks.pick.push(slot=>{
 if(!slot)return;
 if(!member()){slot.innerHTML=`<div class="ar-lb-card"><b>🏆 Wochen-Challenge &amp; Bestenliste</b><small>Melde dich in der App an, dann spielst du jede Woche gegen den ganzen Verein.</small></div>`;return;}
 slot.innerHTML=`<div class="ar-lb-card"><b>🏆 Wochen-Challenge</b><small>Lade …</small></div>`;
 load().then(d=>{if(!d||!slot.isConnected)return;const w=d.week,info=A.GAMES[w.game],lead=(d.challenge||[]).find(x=>verify(w.game,w.seed,x[4],x[2]).ok);
  const left=5-Number(d.attempts||0);
  slot.innerHTML=`<div class="ar-lb-card ar-g-${w.game}">
   <div class="ar-lb-head"><span class="ar-lb-icon">${info.icon}</span><div><b>Wochen-Challenge ${kw(w)}: ${esc(info.title)}</b>
   <small>Alle spielen dieselbe Partie · ${daysLeft(w)} · ${left>0?'noch '+left+' von 5 Versuchen':'alle Versuche gespielt'}</small>
   <small>${lead?'Führend: <b>'+esc(lead[1])+'</b> – '+esc(verify(w.game,w.seed,lead[4],lead[2]).text):'Noch niemand – sei der Erste!'}</small></div></div>
   ${prizeChips()}
   <div class="ar-row"><button type="button" class="ar-primary" data-lb="play" ${left>0?'':'disabled'}>${left>0?'▶️ Challenge spielen':'✔️ Fertig für diese Woche'}</button><button type="button" class="ar-secondary" data-lb="board">🏆 Bestenliste</button></div></div>`;
 }).catch(err=>{if(slot.isConnected)slot.innerHTML=`<div class="ar-lb-card"><b>🏆 Wochen-Challenge</b><small>${esc(err.message)}</small></div>`;});
});

// ---------- Bestenliste ----------
function rowsHtml(list,game,seedOf){
 const ok=list.map(x=>({x,v:verify(game,seedOf(x),x.inputs,x.score)})).filter(r=>r.v.ok);
 if(!ok.length)return '<p class="ar-lb-empty">Noch keine Ergebnisse.</p>';
 const me=Number(board?.me);
 return `<ol class="ar-lb-list">${ok.map((r,i)=>`<li class="${Number(r.x.player)===me?'me':''}"><span>${i<3?['🥇','🥈','🥉'][i]:i+1+'.'}</span><b>${esc(r.x.name)}</b><strong>${esc(r.v.text)}</strong><small>${r.x.darts} Darts${r.x.tries?' · '+r.x.tries+'/5':''}</small></li>`).join('')}</ol>`;
}
function boardScreen(tab){
 const d=board;if(!d){G.showScreen('<div class="ar-card"><h2>🏆 Bestenliste</h2><p>Lade …</p></div>');load(true).then(()=>boardScreen(tab)).catch(e=>G.showScreen(`<div class="ar-card"><h2>🏆 Bestenliste</h2><p>${esc(e.message)}</p><button type="button" class="ar-secondary" data-ar="pick">Zurück</button></div>`));return;}
 tab=tab||'week';const w=d.week;
 const tabs=`<div class="ar-lb-tabs"><button type="button" data-lb-tab="week" aria-pressed="${tab==='week'}">${A.GAMES[w.game].icon} ${kw(w)}</button>${SOLO.map(g=>`<button type="button" data-lb-tab="${g}" aria-pressed="${tab===g}" title="${esc(A.GAMES[g].title)}">${A.GAMES[g].icon}</button>`).join('')}</div>`;
 let body;
 if(tab==='week'){
  const list=(d.challenge||[]).map(x=>({player:x[0],name:x[1],score:x[2],darts:x[3],inputs:x[4],tries:x[5]}));
  const last=d.last||{},lt=(last.top||[]);
  body=`<h3>Wochen-Challenge: ${esc(A.GAMES[w.game].title)}</h3><p class="ar-lb-sub">Alle spielen dieselbe Partie · ${daysLeft(w)} · bester von 5 Versuchen zählt</p>${prizeChips()}
   ${rowsHtml(list,w.game,()=>w.seed)}
   ${lt.length&&A.GAMES[last.game]?`<p class="ar-lb-last">Letzte Woche (${A.GAMES[last.game].icon} ${esc(A.GAMES[last.game].title)}): ${lt.map((t,i)=>['🥇','🥈','🥉'][i]+' '+esc(t[0])).join(' · ')}</p>`:''}`;
 }else{
  const list=(d.games?.[tab]||[]).map(x=>({player:x[0],name:x[1],score:x[2],darts:x[3],seed:x[4],inputs:x[5]}));
  body=`<h3>${A.GAMES[tab].icon} ${esc(A.GAMES[tab].title)} – ewige Bestenliste</h3><p class="ar-lb-sub">Bestes Solo-Spiel je Spieler${tab==='race'?' · weniger Darts sind besser':''}</p>${rowsHtml(list,tab,x=>x.seed)}`;
 }
 G.showScreen(`<div class="ar-card ar-lb">${tabs}${body}<div class="ar-row"><button type="button" class="ar-secondary" data-ar="pick">Zurück</button>${tab==='week'&&5-Number(d.attempts||0)>0?'<button type="button" class="ar-primary" data-lb="play">▶️ Challenge spielen</button>':tab!=='week'?`<button type="button" class="ar-primary" data-lb="solo" data-game="${tab}">▶️ Spielen</button>`:''}</div></div>`);
}
document.addEventListener('click',onClick);
function onClick(e){
 const b=e.target.closest('[data-lb],[data-lb-tab]');if(!b)return;
 if(b.dataset.lbTab){boardScreen(b.dataset.lbTab);return;}
 const a=b.dataset.lb;
 if(a==='board'){boardScreen('week');load(true).then(()=>{if(document.querySelector('.ar-lb'))boardScreen(document.querySelector('.ar-lb-tabs [aria-pressed=true]')?.dataset.lbTab);}).catch(()=>{});}
 if(a==='play'){const w=board?.week;if(!w)return;G.start(w.game,[myName()],w.seed>>>0,{challenge:true});}
 if(a==='solo'){G.start(b.dataset.game,[myName()]);}
}

// ---------- Startseite: Challenge-Karte ----------
const homeCard=document.createElement('section');homeCard.className='home-arcade';homeCard.setAttribute('aria-label','Arcade-Wochen-Challenge');
document.getElementById('homeMatch')?.after(homeCard);
let homeKey='',errAt=0;
function renderHome(){
 if(!homeCard.isConnected)return;
 if(!member()){
  const key='guest';if(homeKey===key)return;homeKey=key;
  homeCard.innerHTML=`<div class="ha-bg" aria-hidden="true"></div><div class="ha-icon" aria-hidden="true">🕹️</div><div class="ha-body"><small class="ha-kicker">Arcade · Wochen-Challenge</small><strong class="ha-title">Jede Woche ein Spiel für den ganzen Verein</strong>
   <span class="ha-line">Melde dich an, spiel mit und hol dir XP und Dart-Coins – bis zu <b>+150 XP · +60 Coins</b> für Platz 1.</span>
   <div class="ha-buttons"><button type="button" class="btn-sm btn-secondary" data-ha="open">🕹️ Arcade öffnen</button></div></div>`;
  return;
 }
 const d=board;
 if(!d){if(homeKey==='err'&&Date.now()-errAt<60000)return;if(homeKey!=='load'){homeKey='load';homeCard.innerHTML=`<div class="ha-bg" aria-hidden="true"></div><div class="ha-icon" aria-hidden="true">🕹️</div><div class="ha-body"><small class="ha-kicker">Arcade · Wochen-Challenge</small><strong class="ha-title">Lade …</strong></div>`;}load().then(renderHome).catch(e=>{homeKey='err';errAt=Date.now();homeCard.innerHTML=`<div class="ha-bg" aria-hidden="true"></div><div class="ha-icon" aria-hidden="true">🕹️</div><div class="ha-body"><small class="ha-kicker">Arcade · Wochen-Challenge</small><span class="ha-line">${esc(e.message)}</span><div class="ha-buttons"><button type="button" class="btn-sm btn-secondary" data-ha="open">🕹️ Arcade öffnen</button></div></div>`;});return;}
 const w=d.week,info=A.GAMES[w.game],list=(d.challenge||[]).filter(x=>verify(w.game,w.seed,x[4],x[2]).ok),lead=list[0],rank=myRank(d),left=5-Number(d.attempts||0),win=lastWin(d);
 const key=JSON.stringify([w.week,d.attempts,list.map(x=>[x[0],x[2]]),win,daysLeft(w)]);if(homeKey===key)return;homeKey=key;
 const me=rank?`Du: <b>Platz ${rank}</b>${rank<=3?' → '+xpc(prizes().podium[rank-1],true):''}`:(Number(d.attempts)?'Noch nicht unter den Gewerteten':'Du bist noch nicht dabei');
 homeCard.innerHTML=`<div class="ha-bg ar-g-${w.game}" aria-hidden="true"></div><div class="ha-icon" aria-hidden="true">${info.icon}</div>
  <div class="ha-body"><small class="ha-kicker">🏆 Arcade-Wochen-Challenge · ${kw(w)} · ${daysLeft(w)}</small>
  <strong class="ha-title">${esc(info.title)}</strong>
  ${win?`<span class="ha-win">🎉 Letzte Woche Platz ${win.rank} in ${esc(A.GAMES[win.game]?.title||'')}: ${xpc(win.prize)} gutgeschrieben!</span>`:''}
  <span class="ha-line">${lead?'👑 <b>'+esc(lead[1])+'</b> führt mit '+esc(verify(w.game,w.seed,lead[4],lead[2]).text):'Noch niemand dabei – sei der Erste!'}${list.length?' · '+list.length+' Teilnehmer':''}</span>
  <span class="ha-line">${me} · ${left>0?left+' von 5 Versuchen übrig':'alle Versuche gespielt'}</span>
  ${prizeChips()}
  <div class="ha-buttons"><button type="button" class="btn-sm btn-primary" data-ha="play" ${left>0?'':'disabled'}>${left>0?'▶️ Challenge spielen':'✔️ Fertig für diese Woche'}</button><button type="button" class="btn-sm btn-secondary" data-ha="board">🏆 Bestenliste</button></div></div>`;
}
homeCard.addEventListener('click',e=>{const b=e.target.closest('[data-ha]');if(!b)return;const a=b.dataset.ha;
 if(a==='open'){G.open();return;}
 if(a==='play'&&board?.week){G.show();G.start(board.week.game,[myName()],board.week.seed>>>0,{challenge:true});return;}
 if(a==='board'){G.show();boardScreen('week');}
});
let wasMember=null;
setInterval(()=>{const m=member();if(m!==wasMember){wasMember=m;board=null;homeKey='';}
 if(document.hidden)return;if(m&&Date.now()-loadedAt>60000)load(true).then(renderHome).catch(()=>{});else renderHome();},3000);
renderHome();
window.dartArcadeBoard={load,flush,verify,renderHome};
})();

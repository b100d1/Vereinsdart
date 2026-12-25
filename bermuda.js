/* Bermuda-Turnier (0.61): anlegen, Aufnahmen am Board eintragen (Tasten oder Handykamera),
   Live-Rangliste im Turnier-Reiter und eine eigene TV-Ansicht. Regeln: bermuda-core.js.
   Daten: dart_bermuda_games / dart_bermuda_visits, schreiben nur über rpc dart_bermuda. */
(function(){
'use strict';
const B=window.dartBermudaCore,$=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=$('view-groups'),tvView=$('view-tv');
if(!B||!groups)return;
const member=()=>{try{return !!(isMember||isAdmin);}catch(_){return false;}};
const admin=()=>{try{return !!isAdmin;}catch(_){return false;}};
const club=()=>{try{return Array.isArray(clubDatabase)?clubDatabase:[];}catch(_){return [];}};

// ---------- state ----------
const S={games:[],game:null,visits:[],board:1,pad:[],mult:1,busy:false,error:'',loaded:false,
 tv:{show:null,seen:0,banner:null,bannerUntil:0},chosen:new Set(),guests:[]};
let lastLoad=0,loading=null;

async function load(force){
 if(loading)return loading;
 if(!force&&Date.now()-lastLoad<1500)return;
 loading=(async()=>{try{
  const {data:games,error}=await supabaseClient.from('dart_bermuda_games').select('*').order('created_at',{ascending:false}).limit(12);
  if(error)throw error;
  S.games=games||[];
  const keep=S.games.find(g=>g.id===S.game?.id);
  // A game finished within the last 12 hours stays on (final ranking on the TV).
  const recent=S.games.find(g=>g.state==='finished'&&Date.now()-new Date(g.finished_at||g.created_at).getTime()<12*3600e3);
  S.game=keep||S.games.find(g=>g.state==='running')||recent||null;
  if(S.game){
   const {data:visits,error:e2}=await supabaseClient.from('dart_bermuda_visits').select('id,player,round,hits,gained,halved,score_after,created_at').eq('game_id',S.game.id).order('id');
   if(e2)throw e2;
   S.visits=(visits||[]).map(v=>({...v,hits:(v.hits||[]).map(([base,mult])=>({base,mult}))}));
  }else S.visits=[];
  S.loaded=true;S.error='';lastLoad=Date.now();
 }catch(e){S.error=/relation|does not exist|schema cache/i.test(e.message||'')?'Bermuda-Turnier ist auf dem Server noch nicht eingerichtet.':'Bermuda-Stand konnte nicht geladen werden.';}
 finally{loading=null;}
 render();renderTV();})();
 return loading;
}
async function call(action,p){
 const {data,error}=await supabaseClient.rpc('dart_bermuda',{action,p});
 if(error)throw Error(/function|schema cache/i.test(error.message)?'Bermuda-Turnier ist auf dem Server noch nicht eingerichtet.':error.message);
 if(data?.error){const e=Error(data.error);e.conflict=!!data.conflict;throw e;}
 return data;
}
const players=()=>S.game?.players||[];
const table=()=>B.standings(players(),S.visits);
const turnOf=board=>B.turn(players(),S.visits,board);
const boardsOf=()=>Array.from({length:S.game?.boards||0},(_,i)=>i+1);
const finishedAll=()=>!!S.game&&boardsOf().every(b=>turnOf(b)?.finished!==false);

// ---------- Turnier-Reiter ----------
const section=document.createElement('section');
section.id='bm-section';section.className='board-section bm-section';
groups.querySelector('.tournament-heading').after(section);

function chip(r,cur,done){const x=B.ROUNDS[r-1];return `<span class="bm-chip${r===cur&&!done?' on':''}${r<cur||done?' past':''}${typeof x.key!=='number'?' special':''}" title="Runde ${r}: ${esc(B.rule(r))}"><small>R${r}</small>${esc(x.short)}</span>`;}
const strip=(cur,done)=>`<div class="bm-strip" aria-label="Runde ${cur} von 13">${B.ROUNDS.map((_,i)=>chip(i+1,cur,done)).join('')}</div>`;
const dartLabel=h=>B.label(h);

function render(){
 const g=S.game;
 if(!S.loaded&&!S.error){section.innerHTML='<h4>🔺 Bermuda-Turnier</h4><p>Wird geladen …</p>';return;}
 let html=`<div class="bm-head"><h4>🔺 Bermuda-Turnier</h4>${g?`<button type="button" class="btn-sm btn-secondary" data-bm="tv">📺 Auf TV zeigen</button>`:''}</div>`;
 if(S.error)html+=`<p class="bm-error" role="alert">${esc(S.error)}</p>`;
 if(!g||g.state==='finished'&&!S.showFinished){
  html+=`<p>13 Runden auf 12 bis 20, Doppel, Triple, Bull und Bullseye. Wer in einer Aufnahme das Ziel verfehlt, halbiert seinen Punktestand. Ideal für den Dartabend – mit Live-Rangliste auf dem TV.</p>`;
  if(g?.state==='finished')html+=`<p><button type="button" class="btn-sm btn-secondary" data-bm="last">Letztes Ergebnis: ${esc(g.title)}</button></p>`;
  html+=member()?createForm():'<p class="bm-note">Zum Anlegen bitte anmelden.</p>';
  section.innerHTML=html;return;
 }
 const rows=table(),boards=boardsOf();
 if(!boards.includes(S.board))S.board=1;
 const t=turnOf(S.board),done=g.state==='finished'||finishedAll();
 html+=`<p class="bm-title"><strong>${esc(g.title)}</strong> · ${players().length} Spieler · ${boards.length} Board${boards.length>1?'s':''} · ${g.state==='finished'?'beendet':done?'alle Runden gespielt':'läuft'}</p>`;
 if(boards.length>1)html+=`<div class="bm-tabs" role="tablist">${boards.map(b=>{const tb=turnOf(b);return `<button type="button" role="tab" aria-selected="${b===S.board}" data-bm="board" data-board="${b}">Board ${b}<small>${tb?.finished?'fertig':'R'+tb?.round}</small></button>`;}).join('')}</div>`;
 if(g.state==='running'&&t&&!t.finished){
  const p=t.player,score=rows.find(r=>r.key===p.key)?.score??0;
  html+=`<div class="bm-board" id="bm-board">${strip(t.round,false)}
   <div class="bm-turn"><div><small>Am Wurf · Board ${S.board}</small><strong>${esc(p.name)}</strong><span>${score} Punkte</span></div>
   <div class="bm-target"><small>Runde ${t.round}/13</small><b>${esc(B.target(t.round))}</b><span>${esc(B.rule(t.round))}</span></div></div>
   <div id="bm-pad">${member()?pad(t.round):'<p class="bm-note">Zum Eintragen bitte anmelden.</p>'}</div></div>`;
 }else if(g.state==='running'){
  html+=`<div class="bm-board bm-done">${strip(13,true)}<p>Board ${S.board}: alle 13 Runden gespielt.${done?' Alle Boards sind fertig – jetzt kann das Turnier beendet werden.':' Warte auf die anderen Boards.'}</p></div>`;
 }
 html+=`<div class="bm-rank"><table><thead><tr><th>Platz</th><th>Spieler</th><th>Punkte</th><th>Runde</th>${boards.length>1?'<th>Board</th>':''}<th>Letzte Aufnahme</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.place<=3?'top'+r.place:''}"><td>${r.place}.</td><td>${esc(r.name)}</td><td><b>${r.score}</b></td><td>${r.rounds}/13</td>${boards.length>1?`<td>${r.board}</td>`:''}<td>${r.last?(r.last.halved?'<span class="bm-bad">halbiert −'+r.last.lost+'</span>':r.last.valid?'<span class="bm-good">+'+r.last.gained+'</span>':'0')+' · '+r.last.hits.map(dartLabel).join(' '):'–'}</td></tr>`).join('')}</tbody></table></div>`;
 const uid=window.dartAuth?.userId,owner=member()&&(admin()||!!uid&&g.created_by===uid);
 html+=`<div class="bm-actions">${g.state==='running'&&member()?`<button type="button" class="btn-sm btn-secondary" data-bm="undo">Letzte Aufnahme an Board ${S.board} zurücknehmen</button>`:''}${owner&&g.state==='running'?`<button type="button" class="btn-sm btn-primary" data-bm="finish">Turnier beenden</button>`:''}${owner&&g.state==='finished'?`<button type="button" class="btn-sm btn-secondary" data-bm="reopen">Wieder öffnen</button>`:''}${owner?`<button type="button" class="btn-sm btn-secondary" data-bm="delete">Löschen</button>`:''}${g.state==='finished'?`<button type="button" class="btn-sm btn-secondary" data-bm="new">Neues Bermuda-Turnier</button>`:''}</div>`;
 const keepCamera=section.querySelector('.local-phone-camera');
 section.innerHTML=html;
 // Keep the running phone camera where it was (it lives inside the board panel).
 const cameraOn=!!keepCamera&&!keepCamera.hidden;
 if(keepCamera&&$('bm-board')){$('bm-pad').before(keepCamera);}
 if(cameraOn&&$('bm-board')){$('bm-board').classList.add('local-camera-on');$('bm-pad').classList.add('local-camera-manual');section.querySelectorAll('[data-bm="board"]').forEach(x=>x.disabled=true);}
 if(camera.button&&$('bm-board')){$('bm-pad').before(camera.button);camera.mount=$('bm-board');camera.before=$('bm-pad');camera.manual=[$('bm-pad')];}
 camera.button&&(camera.button.hidden=!(g.state==='running'&&t&&!t.finished&&member()));
}
function createForm(){
 const list=club().slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de'));
 return `<details class="bm-create"${S.chosen.size||S.guests.length?' open':''}><summary class="btn-sm btn-primary">Bermuda-Turnier anlegen</summary>
  <label>Name<input id="bm-title" maxlength="80" value="Bermuda · ${new Date().toLocaleDateString('de-DE')}"></label>
  <fieldset><legend>Mitspieler (${S.chosen.size+S.guests.length})</legend><div class="bm-picks">${list.map(p=>`<label><input type="checkbox" data-bm-pick="${esc(p.id)}"${S.chosen.has(String(p.id))?' checked':''}> ${esc(p.name)}</label>`).join('')||'<p>Spielerliste wird geladen …</p>'}</div>
  <div class="bm-guest"><input id="bm-guest" maxlength="40" placeholder="Gast hinzufügen"><button type="button" class="btn-sm btn-secondary" data-bm="guest">Hinzufügen</button></div>
  ${S.guests.length?`<p>Gäste: ${S.guests.map((g,i)=>`${esc(g.name)} <button type="button" class="bm-x" data-bm="unguest" data-i="${i}" aria-label="${esc(g.name)} entfernen">×</button>`).join(' · ')}</p>`:''}</fieldset>
  <div class="bm-row"><label>Boards<select id="bm-boards">${[1,2,3,4,5,6,7,8].map(n=>`<option${n===1?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="bm-check"><input type="checkbox" id="bm-shuffle" checked> Reihenfolge auslosen</label></div>
  <button type="button" class="btn-block btn-primary" data-bm="create">Bermuda starten</button></details>`;
}
function pad(round){
 const k=B.ROUNDS[round-1].key,thrown=S.pad;
 const quick=typeof k==='number'?[[k,1],[k,2],[k,3]]:k==='B25'?[[25,1],[25,2]]:k==='B50'?[[25,2]]:[];
 return `<div class="bm-darts">${[0,1,2].map(i=>{const h=thrown[i],pts=h?B.points(round,h):0;return `<div class="bm-dart${h?(pts?' good':' miss'):''}"><small>Dart ${i+1}</small><b>${h?esc(dartLabel(h)):'–'}</b><span>${h?(pts?'+'+pts:'zählt nicht'):''}</span></div>`;}).join('')}</div>
  ${quick.length?`<div class="bm-quick">${quick.map(([b,m])=>`<button type="button" data-bm="hit" data-b="${b}" data-m="${m}">${esc(dartLabel({base:b,mult:m}))}</button>`).join('')}<button type="button" data-bm="hit" data-b="0" data-m="1">Miss</button></div>`:''}
  <div class="bm-mults">${[1,2,3].map(m=>`<button type="button" data-bm="mult" data-m="${m}" aria-pressed="${S.mult===m}">${['Single','Doppel','Triple'][m-1]}</button>`).join('')}</div>
  <div class="bm-keys">${Array.from({length:20},(_,i)=>i+1).map(n=>`<button type="button" data-bm="hit" data-b="${n}">${n}</button>`).join('')}<button type="button" data-bm="hit" data-b="25"${S.mult===3?' disabled':''}>Bull</button><button type="button" data-bm="hit" data-b="0">Miss</button></div>
  <div class="bm-actions"><button type="button" class="btn-sm btn-secondary" data-bm="back"${thrown.length?'':' disabled'}>Dart zurück</button><button type="button" class="btn-sm btn-primary" data-bm="book"${thrown.length&&!S.busy?'':' disabled'}>${thrown.length<3?'Rest als Miss buchen':'Aufnahme buchen'}</button></div>`;
}
// Announce on this device only when the caller is switched on here (same setting as the game).
function say(text){try{if(localStorage.getItem('dartpro-speak-v1')!=='1'||!('speechSynthesis'in window))return;const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';speechSynthesis.speak(u);}catch(_){}}
async function book(hits,fromCamera){
 const g=S.game,t=turnOf(S.board);if(!g||!t||t.finished||S.busy)return false;
 while(hits.length<3)hits.push({base:0,mult:1});
 const before=table().find(r=>r.key===t.player.key)?.score||0,res=B.visit(before,t.round,hits);
 // Optimistic: the next player is up immediately (keeps the camera in step); undone on failure.
 const temp={id:-Date.now(),player:t.player.key,round:t.round,hits,gained:res.gained,halved:res.halved,score_after:res.score};
 S.visits.push(temp);S.pad=[];S.mult=1;S.busy=true;render();renderTV();
 try{await call('visit',{game:g.id,player:t.player.key,round:t.round,hits:hits.map(h=>[h.base,h.mult])});S.busy=false;await load(true);return true;}
 catch(e){S.visits=S.visits.filter(v=>v!==temp);S.busy=false;if(!fromCamera)S.pad=hits.slice(0,3);render();renderTV();alert('Aufnahme nicht gespeichert: '+e.message);if(e.conflict)load(true);return false;}
}
section.addEventListener('change',e=>{const id=e.target.dataset.bmPick;if(id){e.target.checked?S.chosen.add(id):S.chosen.delete(id);const legend=section.querySelector('.bm-create legend');if(legend)legend.textContent='Mitspieler ('+(S.chosen.size+S.guests.length)+')';}});
section.addEventListener('click',async e=>{
 const b=e.target.closest('[data-bm]');if(!b||b.disabled)return;const a=b.dataset.bm,g=S.game;
 if(a==='hit'){const t=turnOf(S.board);if(!t||S.pad.length>=3)return;const base=+b.dataset.b,mult=b.dataset.m?+b.dataset.m:base===0?1:base===25?Math.min(S.mult,2):S.mult;S.pad.push({base,mult});S.mult=1;render();return;}
 if(a==='mult'){S.mult=+b.dataset.m;render();return;}
 if(a==='back'){S.pad.pop();render();return;}
 if(a==='book'){if(S.pad.length<3&&!confirm('Die restlichen '+(3-S.pad.length)+' Darts als Miss buchen?'))return;book(S.pad.slice());return;}
 if(a==='board'){S.board=+b.dataset.board;S.pad=[];render();return;}
 if(a==='tv'){S.tv.show=true;switchView('tv');renderTV();return;}
 if(a==='last'){S.showFinished=true;render();return;}
 if(a==='new'){S.showFinished=false;S.game=null;render();return;}
 if(a==='guest'){const name=$('bm-guest').value.trim();if(!name)return;S.guests.push({key:'g'+Math.random().toString(36).slice(2,10),name:name.slice(0,40)});render();section.querySelector('.bm-create').open=true;return;}
 if(a==='unguest'){S.guests.splice(+b.dataset.i,1);render();section.querySelector('.bm-create').open=true;return;}
 try{
  if(a==='create'){
   const picked=club().filter(p=>S.chosen.has(String(p.id))).map(p=>({key:'p'+p.id,name:String(p.name).slice(0,80)})).concat(S.guests);
   const boards=Math.min(+$('bm-boards').value||1,Math.max(1,picked.length));
   if(!picked.length){alert('Bitte Mitspieler auswählen.');return;}
   if($('bm-shuffle').checked)for(let i=picked.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[picked[i],picked[j]]=[picked[j],picked[i]];}
   const list=picked.map((p,i)=>({...p,board:i%boards+1}));
   const res=await call('create',{title:$('bm-title').value.trim(),boards,players:list});
   S.chosen.clear();S.guests=[];S.showFinished=false;S.game={id:res.id};S.board=1;S.tv.seen=0;await load(true);return;
  }
  if(!g)return;
  if(a==='undo'){if(!confirm('Letzte Aufnahme an Board '+S.board+' zurücknehmen?'))return;await call('undo',{game:g.id,board:S.board});S.pad=[];await load(true);}
  if(a==='finish'){if(!confirm(finishedAll()?'Turnier beenden und Endstand festhalten?':'Noch nicht alle Runden gespielt. Trotzdem beenden?'))return;await call('finish',{game:g.id});S.showFinished=true;S.tv.show=true;await load(true);}
  if(a==='reopen'){await call('reopen',{game:g.id});await load(true);}
  if(a==='delete'){if(!confirm('Bermuda-Turnier „'+g.title+'“ mit allen Aufnahmen löschen?'))return;await call('delete',{game:g.id});S.game=null;await load(true);}
 }catch(err){alert(err.message);}
});

// ---------- Handykamera am Board ----------
const camera={
 mount:section,before:null,manual:[],controls:[],
 game:()=>S.game?.state==='running'&&groups.style.display!=='none'?S.game.id+':'+S.board:null,
 ready:()=>!S.busy&&!!turnOf(S.board)&&!turnOf(S.board).finished,
 revision:()=>S.game?S.game.id+':'+S.board+':'+S.visits.filter(v=>players().some(p=>p.key===v.player&&p.board===S.board)).length:'',
 hasDraft:()=>S.pad.length>0,
 complete:hits=>hits.length===3,
 scoreboard(){const t=turnOf(S.board),rows=table().filter(r=>r.board===S.board);
  return {turn:Math.max(0,rows.findIndex(r=>r.key===t?.player?.key)),players:rows.map(r=>({name:r.name,score:r.score})),
   caption:'Bermuda · Punkte',detail:t&&!t.finished?'Runde '+t.round+': '+B.target(t.round)+' · '+B.rule(t.round):'Board fertig'};},
 nextTarget:()=>{const t=turnOf(S.board);return t&&!t.finished&&t.round<13?'Bermuda R'+(t.round+1)+': '+B.target(t.round+1):'';},
 submit(hits){book(hits.map(h=>({base:h.base,mult:h.base===25?Math.min(h.mult,2):h.mult})),true);}
};
window.dartBermuda={camera,load,core:B,state:S};

// ---------- TV ----------
let tvBox=null,tvToggle=null;
function tvSetup(){
 if(tvBox||!tvView||!$('club-tv-boards'))return;
 tvBox=document.createElement('section');tvBox.id='bm-tv';tvBox.hidden=true;$('club-tv-boards').before(tvBox);
 tvToggle=document.createElement('button');tvToggle.type='button';tvToggle.className='btn-sm btn-secondary';tvToggle.hidden=true;
 tvToggle.onclick=()=>{S.tv.show=!showing();renderTV();};
 tvView.querySelector('.tv-controls')?.prepend(tvToggle);
}
// Show Bermuda by default while a game runs and no X01 board is live.
function showing(){
 if(!S.game)return false;
 if(S.tv.show!==null)return S.tv.show;
 let x01=false;try{x01=(tournamentMatches||[]).some(m=>window.dartTournamentCore?.active(m));}catch(_){}
 return S.game.state==='running'&&!x01;
}
function spark(history){
 if(history.length<2)return '';const max=Math.max(1,...history),w=90,h=26;
 const pts=history.map((v,i)=>`${(i/(12))*w},${h-2-(v/max)*(h-4)}`).join(' ');
 return `<svg class="bm-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
function initials(n){return String(n).trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();}
function renderTV(){
 tvSetup();if(!tvBox)return;
 const g=S.game,on=showing();
 tvToggle.hidden=!g;tvToggle.textContent=on?'Spielstände anzeigen':'🔺 Bermuda-Rangliste';
 tvBox.hidden=!on;$('club-tv-boards').hidden=on||!!$('dx-podium')&&!$('dx-podium').hidden;
 if(!on||!g)return;
 const rows=table(),boards=boardsOf(),done=g.state==='finished'||finishedAll();
 // New visits since the last look: big banner for halvings and strong visits.
 const newest=S.visits.reduce((m,v)=>Math.max(m,v.id),0);
 if(S.tv.seen&&newest>S.tv.seen){
  const v=S.visits.filter(x=>x.id>S.tv.seen).at(-1),p=players().find(x=>x.key===v.player);
  if(v&&p){
   if(v.halved)S.tv.banner={kind:'bad',text:'HALBIERT!',sub:esc(p.name)+' · jetzt '+v.score_after};
   else if(v.gained>=60||v.gained>=40&&v.round>=12)S.tv.banner={kind:'good',text:'+'+v.gained,sub:esc(p.name)+' · '+v.hits.map(dartLabel).join(' · ')};
   else S.tv.banner=null;
   if(S.tv.banner){S.tv.bannerUntil=Date.now()+4500;say(v.halved?'Halbiert! '+p.name:p.name+', '+v.gained+' Punkte');}
  }
 }
 if(newest>S.tv.seen||!S.tv.seen)S.tv.seen=newest||1;
 const banner=S.tv.banner&&Date.now()<S.tv.bannerUntil?S.tv.banner:null;
 const round=Math.min(13,...boards.map(b=>turnOf(b)?.round||13));
 const podium=done?rows.slice(0,3):[];
 const before=new Map([...tvBox.querySelectorAll('[data-bm-row]')].map(el=>[el.dataset.bmRow,el.getBoundingClientRect().top]));
 tvBox.innerHTML=`<header class="bm-tv-head"><div><small>BERMUDA DARTS</small><h2>${esc(g.title)}</h2></div><div class="bm-tv-round"><small>${done?'ENDSTAND':'RUNDE'}</small><b>${done?'🏆':round+'<i>/13</i>'}</b></div></header>
 ${strip(round,done)}
 ${banner?`<div class="bm-banner ${banner.kind}"><b>${banner.text}</b><span>${banner.sub}</span></div>`:''}
 ${podium.length?`<div class="bm-podium">${[1,0,2].filter(i=>podium[i]).map(i=>`<div class="bm-pod p${i+1}"><span class="bm-avatar">${esc(initials(podium[i].name))}</span><strong>${esc(podium[i].name)}</strong><b>${podium[i].score}</b><div class="bm-step">${i+1}</div></div>`).join('')}</div>`:''}
 <div class="bm-tv-grid">
  <ol class="bm-tv-rank">${rows.map(r=>{const l=r.last;return `<li data-bm-row="${esc(r.key)}" class="${r.place<=3?'top'+r.place:''}${l?.halved?' was-halved':''}"><span class="bm-place">${r.place}</span><span class="bm-avatar">${esc(initials(r.name))}</span><span class="bm-name"><strong>${esc(r.name)}</strong><small>${boards.length>1?'Board '+r.board+' · ':''}Runde ${r.rounds}/13${r.halvings?' · '+r.halvings+'× halbiert':''}</small></span>${spark([0,...r.history])}<span class="bm-last">${l?(l.halved?'<em class="bad">÷2</em>':l.valid?'<em class="good">+'+l.gained+'</em>':'<em>0</em>'):''}</span><b class="bm-score">${r.score}</b></li>`;}).join('')}</ol>
  <div class="bm-tv-boards">${done?`<div class="bm-tv-card"><h3>Turnier beendet</h3><p>Sieger: <strong>${esc(rows.filter(r=>r.place===1).map(r=>r.name).join(' & '))}</strong> mit ${rows[0]?.score??0} Punkten</p><p>Höchste Aufnahme: ${(()=>{let best=null;for(const v of S.visits)if(!best||v.gained>best.gained)best=v;const p=best&&players().find(x=>x.key===best.player);return best?esc(p?.name)+' · +'+best.gained+' in Runde '+best.round:'–';})()}</p></div>`:boards.map(b=>{const t=turnOf(b);if(!t||t.finished)return `<div class="bm-tv-card"><h3>Board ${b}</h3><p>Alle 13 Runden gespielt.</p></div>`;const sc=rows.find(r=>r.key===t.player.key)?.score??0;const nextP=players().filter(p=>p.board===b);const i=nextP.findIndex(p=>p.key===t.player.key);const after=nextP.slice(i+1).concat(nextP.slice(0,i)).find(p=>p.key!==t.player.key);return `<div class="bm-tv-card live"><h3>Board ${b} <small>● LIVE</small></h3><div class="bm-tv-thrower"><span class="bm-avatar">${esc(initials(t.player.name))}</span><div><small>AM WURF</small><strong>${esc(t.player.name)}</strong><span>${sc} Punkte</span></div></div><div class="bm-tv-target"><small>ZIEL · RUNDE ${t.round}</small><b>${esc(B.target(t.round))}</b><span>${esc(B.rule(t.round))}</span></div>${after?`<p class="bm-tv-next">Danach: ${esc(after.name)}</p>`:''}</div>`;}).join('')}
  <div class="bm-tv-card rules"><h3>Regeln</h3><p>Treffer auf das Ziel zählen ihren Wert. Kein Treffer in der Aufnahme: <strong>Punktestand halbiert.</strong></p></div></div>
 </div>`;
 // Smooth rank changes (FLIP).
 for(const el of tvBox.querySelectorAll('[data-bm-row]')){const top=before.get(el.dataset.bmRow);if(top===undefined)continue;const dy=top-el.getBoundingClientRect().top;if(Math.abs(dy)>2){el.animate([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:700,easing:'cubic-bezier(.2,.8,.2,1)'});}}
}

// ---------- Sync ----------
function visible(){return groups.style.display!=='none'||tvView?.style.display==='block';}
try{
 supabaseClient.channel('dartpro-bermuda')
  .on('postgres_changes',{event:'*',schema:'public',table:'dart_bermuda_visits'},()=>load(true))
  .on('postgres_changes',{event:'*',schema:'public',table:'dart_bermuda_games'},()=>load(true))
  .subscribe();
}catch(_){}
setInterval(()=>{if(!document.hidden&&visible())load(false);},6000);
setInterval(()=>{if(S.tv.banner&&Date.now()>S.tv.bannerUntil){S.tv.banner=null;renderTV();}},1000);
const sv=window.switchView;
window.switchView=function(view){const r=sv.apply(this,arguments);if(view==='groups'||view==='tv'){load(true);}return r;};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&visible())load(true);});
render();load(true);
})();

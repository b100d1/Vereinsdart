/* Arcade-Online-Duell (0.71): Zwei Spieler, zwei Boards, dieselbe Partie (gleicher Startwert).
   Ablauf: „Duell erstellen“ → Spiel wählen → Code/Link teilen → Gegner tritt bei → Countdown → beide spielen.
   Unterwegs sieht jeder live Punkte und Darts des Gegners. Am Ende entscheidet die Wertung der Bestenliste
   (Dart-Rallye: weniger Darts; sonst mehr Punkte, bei Gleichstand weniger Darts).
   Übertragung: Supabase-Broadcast (wie die TV-Kopplung), nichts wird gespeichert. Ein Duell-Spiel zählt
   als normales Solo-Spiel auch für die Bestenliste, wenn man angemeldet ist. */
(function(){
'use strict';
const A=window.dartArcadeCore,G=window.dartArcade;if(!A||!G)return;
const SOLO=['meteor','safe','invasion','fireworks','fishing','bomb','tower','dragon','race'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const myName=()=>{const id=window.dartAuth?.playerId;let list=[];try{list=clubDatabase||[];}catch(_){}const p=list.find(x=>Number(x.id)===Number(id));
 if(p?.name)return String(p.name).slice(0,24);try{const n=JSON.parse(localStorage.getItem('dartpro.arcade.names')||'[]')[0];if(n&&n!=='Du')return String(n).slice(0,24);}catch(_){}return 'Spieler';};
const better=(game,a,b)=>game==='race'?(a.darts-b.darts)||(b.score-a.score):(b.score-a.score)||(a.darts-b.darts); // <0: a vorne
let V=null; // {code,ch,host,game,seed,me,op:{name,score,darts,done,text},phase}
const bar=document.createElement('div');bar.className='vs-bar';bar.hidden=true;G.root.append(bar);

function send(event,payload){V?.ch?.send({type:'broadcast',event,payload}).catch(()=>{});}
function leave(){if(!V)return;send('bye',{});try{G.client()?.removeChannel(V.ch);}catch(_){}clearInterval(V.iv);V=null;bar.hidden=true;}
function connect(code,host,game,seed){
 const c=G.client();if(!c){alert('Online-Duell ist gerade nicht verfügbar (keine Verbindung).');return false;}
 leave();const ch=c.channel('dartpro-duel-'+code,{config:{broadcast:{ack:false,self:false}}});
 V={code,ch,host,game,seed,me:myName(),op:null,phase:'wait',iv:0};
 ch.on('broadcast',{event:'hello'},({payload})=>{if(!V||V.host||V.phase!=='wait')return;V.game=payload.game;V.seed=payload.seed;V.hostName=payload.name;send('join',{name:V.me});waitScreen();})
   .on('broadcast',{event:'join'},({payload})=>{if(!V||!V.host||V.phase!=='wait')return;V.op={name:String(payload.name||'Gegner').slice(0,24),score:0,darts:0,done:false,text:''};const at=Date.now()+4000;send('start',{game:V.game,seed:V.seed,name:V.me,at});begin(at);})
   .on('broadcast',{event:'start'},({payload})=>{if(!V||V.host||V.phase!=='wait')return;V.game=payload.game;V.seed=payload.seed;V.op={name:String(payload.name||'Gegner').slice(0,24),score:0,darts:0,done:false,text:''};begin(payload.at);})
   .on('broadcast',{event:'prog'},({payload})=>{if(!V?.op)return;Object.assign(V.op,{score:+payload.score||0,darts:+payload.darts||0,done:!!payload.done,text:String(payload.text||'').slice(0,40)});renderBar();result();})
   .on('broadcast',{event:'ask'},()=>{if(V?.host&&V.phase==='wait')send('hello',{game:V.game,seed:V.seed,name:V.me});})
   .on('broadcast',{event:'bye'},()=>{if(V?.op&&!V.op.done){V.op.left=true;renderBar();G.note?.('⚠️ Dein Gegner hat das Duell verlassen.');}})
   .subscribe(st=>{if(st!=='SUBSCRIBED'||!V)return;if(V.host)send('hello',{game:V.game,seed:V.seed,name:V.me});else send('ask',{});});
 V.iv=setInterval(()=>{if(!V)return;if(V.host&&V.phase==='wait')send('hello',{game:V.game,seed:V.seed,name:V.me});if(V.phase==='play')progress();},3000);
 return true;
}
function begin(at){
 V.phase='count';
 const tick=()=>{if(!V)return;const s=Math.ceil((at-Date.now())/1000);
  if(s>0){G.showScreen(`<div class="ar-card vs-count"><h2>⚔️ Duell</h2><p><b>${esc(V.me)}</b> gegen <b>${esc(V.op.name)}</b></p><p>${A.GAMES[V.game].icon} ${esc(A.GAMES[V.game].title)} · gleiche Partie für beide</p><div class="vs-num">${s}</div></div>`);setTimeout(tick,250);return;}
  V.phase='play';G.start(V.game,[V.me],V.seed>>>0,{versus:{code:V.code}});renderBar();progress();};
 tick();
}
function mine(){const s=G.state.state;if(!s||!V||G.state.game!==V.game||G.state.seed!==(V.seed>>>0))return null;const p=s.players[0];return {score:p.score,darts:G.state.inputs.length,done:s.done,text:G.resultText(V.game,p,s)};}
function progress(){const m=mine();if(m)send('prog',m);}
function renderBar(){
 if(!V?.op||V.phase!=='play'&&V.phase!=='end'){bar.hidden=true;return;}
 const m=mine()||{score:0,darts:0,text:''},o=V.op,lead=better(V.game,{score:m.score,darts:m.darts},{score:o.score,darts:o.darts});
 bar.hidden=false;
 bar.innerHTML=`<span class="vs-me ${lead<0?'lead':''}"><small>Du</small><b>${esc(m.text||m.score)}</b><i>${m.darts} D</i></span><span class="vs-x">⚔️</span><span class="vs-op ${lead>0?'lead':''}"><small>${esc(o.name)}${o.done?' ✔':o.left?' (weg)':''}</small><b>${esc(o.text||o.score)}</b><i>${o.darts} D</i></span>`;
}
function result(){
 if(!V||V.phase==='wait'||V.phase==='count')return;const m=mine();if(!m?.done)return;
 V.phase='end';renderBar();
 if(!V.op.done&&!V.op.left){G.note(`⏳ Fertig! Warte auf ${V.op.name} …`);return;}
 const d=better(V.game,{score:m.score,darts:m.darts},{score:V.op.score,darts:V.op.darts});
 G.note(d<0?`🏆 Du gewinnst das Duell gegen ${V.op.name}! ${m.text} : ${V.op.text||V.op.score}`:d>0?`😤 ${V.op.name} gewinnt das Duell. ${m.text} : ${V.op.text||V.op.score} – Revanche?`:`🤝 Unentschieden gegen ${V.op.name}! ${m.text}`);
 if(d<0&&window.dartSilvester?.fireworks)window.dartSilvester.fireworks(4,.12);
}
G.hooks.dart.push(()=>{if(V?.phase==='play'||V?.phase==='end'){progress();renderBar();result();}});
G.hooks.start.push(S=>{if(V&&!S.versus){leave();}});
G.hooks.done.push(()=>setTimeout(()=>{progress();result();},50));

// ---------- Bildschirme ----------
function createScreen(){
 G.showScreen(`<div class="ar-card"><h2>⚔️ Online-Duell erstellen</h2><p>Wähle ein Spiel. Ihr spielt beide exakt dieselbe Partie – jeder an seinem Board zuhause.</p>
  <div class="vs-games">${SOLO.map(k=>`<button type="button" data-vs-game="${k}"><span>${A.GAMES[k].icon}</span>${esc(A.GAMES[k].title)}</button>`).join('')}</div>
  <div class="ar-row"><button type="button" class="ar-secondary" data-ar="pick">Zurück</button></div></div>`);
}
function link(){return location.origin+location.pathname+'#duel='+V.code;}
function waitScreen(){
 if(!V)return;const g=A.GAMES[V.game];
 if(V.host)G.showScreen(`<div class="ar-card"><h2>⚔️ Warte auf Gegner</h2><p>${g.icon} <b>${esc(g.title)}</b></p><p>Schick deinem Gegner den Link oder den Code. Er tippt in der Arcade auf <b>„Duell beitreten“</b>.</p>
  <div class="vs-code">${V.code.slice(0,3)} ${V.code.slice(3)}</div><div class="vs-wait" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="ar-row"><button type="button" class="ar-primary" data-vs="share">📲 Link senden</button><button type="button" class="ar-secondary" data-vs="cancel">Abbrechen</button></div></div>`);
 else G.showScreen(`<div class="ar-card"><h2>⚔️ Duell beitreten</h2><p>${V.hostName?`Verbunden mit <b>${esc(V.hostName)}</b> · ${g?g.icon+' '+esc(g.title):''}`:'Verbinde …'}</p><div class="vs-wait" aria-hidden="true"><i></i><i></i><i></i></div><div class="ar-row"><button type="button" class="ar-secondary" data-vs="cancel">Abbrechen</button></div></div>`);
}
function join(code){
 code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==6)return false;
 G.show();if(!connect(code,false,null,null))return false;waitScreen();return true;
}
async function share(){
 const url=link(),text=`⚔️ ${V.me} fordert dich zum Arcade-Duell heraus: ${A.GAMES[V.game].title}! Code ${V.code}`;
 try{if(navigator.share){await navigator.share({title:'Arcade-Duell',text,url});return;}}catch(_){return;}
 open('https://wa.me/?text='+encodeURIComponent(text+' '+url),'_blank');
}
G.hooks.pick.push(slot=>{
 if(!slot)return;const d=document.createElement('div');d.className='ar-lb-card vs-card';
 d.innerHTML=`<div class="ar-lb-head"><span class="ar-lb-icon">⚔️</span><div><b>Online-Duell</b><small>Gegen einen Vereinskollegen – jeder an seinem Board zuhause, gleiche Partie, live Punktestand.</small></div></div><div class="ar-row"><button type="button" class="ar-primary" data-vs="create">Duell erstellen</button><button type="button" class="ar-secondary" data-vs="join">Duell beitreten</button></div>`;
 slot.after(d);
});
G.root.addEventListener('click',e=>{const b=e.target.closest('[data-vs],[data-vs-game]');if(!b)return;
 if(b.dataset.vsGame){const code=G.makeCode();if(connect(code,true,b.dataset.vsGame,(Math.random()*2**32)>>>0))waitScreen();return;}
 const a=b.dataset.vs;
 if(a==='create')createScreen();
 else if(a==='join'){const c=prompt('Duell-Code (6 Zeichen):');if(c&&!join(c))alert('Der Code hat 6 Zeichen, z. B. „K7P 2QD“.');}
 else if(a==='share')share();
 else if(a==='cancel'){leave();G.pick();}
});
const fromHash=()=>{const m=/^#duel=([A-Za-z0-9]{6})$/.exec(location.hash);if(m){history.replaceState(null,'',location.pathname+location.search);setTimeout(()=>join(m[1]),900);}};
fromHash();addEventListener('hashchange',fromHash);
window.dartArcadeVersus={join,leave,state:()=>V};
})();

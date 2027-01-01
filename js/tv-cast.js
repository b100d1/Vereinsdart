/* DartPro 0.76g – Jedes Spiel auf den TV streamen. Handy: "📡 Spiel streamen" zeigt einen Code, TV: "📺 Spiel hier ansehen" + Code eingeben.
   TV: "📱 Spiel koppeln" zeigt einen 4-stelligen Code. Handy: in jedem laufenden Spiel "📺 Auf TV" antippen und
   den Code eingeben. Danach zeigt der TV Spielstand, wer dran ist und die letzte Ansage; der Caller spricht dann am
   TV (das Handy bleibt still, solange der TV Ton hat). Arcade-Spiele werden an die vorhandene Arcade-TV-Grafik
   übergeben. Übertragung über Supabase Realtime Broadcast – keine Datenbank-Änderung, nichts wird gespeichert. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const client=()=>{try{return window.dartArcade?.client?.()||(typeof publicClient!=='undefined'?publicClient:supabaseClient);}catch(_){return null;}};
const chan=code=>'dartpro-cast-'+code;
const OPT={config:{broadcast:{ack:false,self:false}}};

/* ---------- Ansage → kurzer Anzeigetext ---------- */
function dartText(h){if(!h)return'';const b=+h.base||0,m=+h.mult||0;if(!b||!m)return'Miss';if(b===25)return m===2?'Bull':'25';return (m===3?'T':m===2?'D':'')+b;}
function callText(e){if(!e)return'';if(e.type==='score')return String(Math.round(e.value||0))+(e.rest>0?' · Rest '+e.rest:'');if(e.type==='bust')return'No Score';if(e.type==='leg')return'Game Shot! '+(e.name||'');if(e.type==='match')return'Game Shot & Match! '+(e.name||'');if(e.type==='gameon')return'Game on! '+(e.name||'');return'';}
function keysText(k){const out=[];let pre='';for(const x of k||[]){if(x==='~'){out.push('·');continue;}if(x==='w_treble'){pre='T';continue;}if(x==='w_double'){pre='D';continue;}if(x==='w_single'){pre='';continue;}
 if(x==='w_miss'){out.push('Miss');continue;}if(x==='w_bull'){out.push('Bull');continue;}if(x==='w_letsplay'){out.push("Let's play darts!");continue;}if(/^game_shot/.test(x)){out.push('Game Shot!');continue;}
 const n=/^n(\d+)$/.exec(x);if(n){out.push(pre+n[1]);pre='';continue;}const r=/^r(\d+)$/.exec(x);if(r){out.push('Rest '+r[1]);continue;}}
 return out.join(' ').replace(/^· | ·$/g,'');}

/* ============================== HANDY ============================== */
const SOURCES=[
 ['Team-Duell',()=>window.dpTeamDuel?.camera],
 ['Fernduell',()=>window.dpRemoteDuel?.camera],
 ['Training',()=>window.dartTrainingUI?.camera],
 ['Bot-Spiel',()=>window.dartClassicBotCamera],
 ['Einzeltraining',()=>window.dartGrowth?.camera],
 ['Bermuda',()=>window.dartBermuda?.camera]
];
const P={code:'',ch:null,ready:false,tvSound:0,last:'',lastSent:0,src:null,srcName:'',call:null,callAt:0,arcade:''};
function arcadeOn(){const A=window.dartArcade;return !!(A&&A.state&&A.state.state&&!A.state.tv&&A.root&&!A.root.hidden);}
function tourOn(){try{return typeof tournamentMatches!=='undefined'&&Array.isArray(tournamentMatches)&&tournamentMatches.length>0;}catch(_){return false;}}
const TOUR={tour:true};
function activeSource(){
 if(arcadeOn())return ['Arcade',null];
 for(const [n,f] of SOURCES){const m=f();try{if(m&&m.game&&m.game())return [n,m];}catch(_){}}
 const g=$('view-groups');if(tourOn()&&g&&g.style.display!=='none'&&g.offsetParent!==null)return ['Turnier',TOUR];
 return null;}
function payload(){
 if(arcadeOn()){const A=window.dartArcade;if(!P.arcade)P.arcade=A.castSilent()||'';return P.arcade?{kind:'arcade',code:P.arcade}:null;}
 const a=activeSource();if(a){P.srcName=a[0];P.src=a[1];}
 if(!P.src)return {kind:'idle'};
 if(P.src===TOUR){if(!tourOn())return {kind:'idle'};const k=['id','revision','live_visit','startScore','firstStarter','bestOf','board','board_started','p1Score','p2Score','p1Legs','p2Legs','p1Darts','p2Darts','p1TotalScore','p2TotalScore','turn','isFinished'];
  return {kind:'tour',boards:dartTournamentCore.boardCount(tournamentMatches),matches:tournamentMatches.map(m=>{const o={};for(const x of k)o[x]=m[x];o.p1={id:m.p1?.id,name:m.p1?.name};o.p2={id:m.p2?.id,name:m.p2?.name};return o;})};}
 let sb=null;try{sb=P.src.scoreboard();}catch(_){}
 if(!sb||!Array.isArray(sb.players))return {kind:'idle'};
 return {kind:'board',title:P.srcName,caption:sb.caption||'',detail:sb.detail||'',turn:sb.turn|0,players:sb.players.slice(0,8).map(p=>({name:String(p.name||'').slice(0,30),score:String(p.score??'')})),call:P.call,callAt:P.callAt};}
function send(ev,data){if(P.ch&&P.ready)P.ch.send({type:'broadcast',event:ev,payload:data}).catch(()=>{});}
function tick(){if(!P.ch)return;const d=payload();if(!d)return;const j=JSON.stringify(d),now=Date.now();if(j!==P.last||now-P.lastSent>3000){P.last=j;P.lastSent=now;send('state',d);}btn();}
setInterval(tick,600);
function tvHasSound(){return P.ch&&P.ready&&Date.now()-P.tvSound<9000;}
function connect(code){
 const c=client();if(!c){alert('TV-Verbindung ist gerade nicht verfügbar (keine Internetverbindung?).');return;}
 disconnect(true);P.code=code;P.ready=false;
 const ch=c.channel(chan(code),OPT);P.ch=ch;
 ch.on('broadcast',{event:'tv'},({payload:x})=>{P.seen=Date.now();if(x?.sound)P.tvSound=Date.now();else P.tvSound=0;if(!P.ok){P.ok=true;P.last='';tick();toast('📺 Der TV schaut jetzt zu');if($('dp-cast-sheet'))sheet(true);}btn();})
   .subscribe(st=>{P.ready=st==='SUBSCRIBED';if(P.ready){send('hello',{});P.last='';tick();}btn();});
 P.ok=false;
 btn();}
function disconnect(silent){if(P.ch){send('bye',{});const c=client();try{c?.removeChannel(P.ch);}catch(_){}}P.ch=null;P.ready=false;P.ok=false;P.tvSound=0;P.code='';btn();if(!silent)toast('TV getrennt');}

/* Ansagen mitschicken; hat der TV Ton, bleibt das Handy still */
function hookCaller(){const C=window.dartCaller;if(!C||C.__cast)return;C.__cast=true;
 for(const m of ['call','dart','say']){const orig=C[m].bind(C);C[m]=function(...a){
   if(P.ch&&P.src===TOUR){if(tvHasSound()&&this.active())return true;return orig(...a);}
   if(P.ch){const text=m==='call'?callText(a[0]):m==='dart'?dartText(a[0]):keysText(a[0]);if(text){P.call=text;P.callAt=Date.now();}send('say',{m,a});P.last='';tick();
     if(tvHasSound()&&this.active())return true;}
   return orig(...a);};}
 const ss=window.speechSynthesis;if(ss&&!ss.__cast){const o=ss.speak.bind(ss);ss.__cast=true;ss.speak=function(u){
   if(P.ch&&P.src===TOUR&&tvHasSound()&&window.dartCaller?.active?.())return;
   if(P.ch&&P.src!==TOUR&&u&&u.text){P.call=String(u.text).slice(0,80);P.callAt=Date.now();send('say',{m:'speak',a:[u.text]});P.last='';tick();if(tvHasSound()&&window.dartCaller?.active?.())return;}
   return o(u);};}}
setTimeout(hookCaller,0);

/* Knopf + Kopplungsdialog */
const fab=document.createElement('button');fab.type='button';fab.id='dp-cast-btn';fab.className='dp-cast-btn';fab.hidden=true;document.body.append(fab);
function btn(){const on=!!P.ch,src=activeSource();fab.hidden=!(on||src)||document.body.classList.contains('dp-cast-tv');
 if(document.body.classList.contains('ar-open'))fab.hidden=true;
 fab.classList.toggle('on',on&&P.ok);fab.textContent=on?(P.ok?'📺 TV verbunden':'📡 Code '+P.code):(src&&src[1]===TOUR?'📡 Turnier streamen':'📡 Spiel streamen');}
setInterval(btn,700);
function stream(){if(!P.ch)connect(newCode());sheet();}
fab.onclick=stream;
function sheet(){$('dp-cast-sheet')?.remove();if(!P.ch)return;const d=document.createElement('div');d.id='dp-cast-sheet';d.className='dp-cast-sheet';d.setAttribute('role','dialog');
 d.innerHTML=P.ok?`<div class="dp-cast-card"><h3>📺 Der TV schaut zu</h3><p>Code <b>${esc(P.code)}</b> · ${P.srcName?esc(P.srcName)+' wird gezeigt':'wartet auf ein Spiel'}.<br>${tvHasSound()?'🔊 Der Caller spricht am TV.':'🔇 Der TV hat noch keinen Ton – einmal auf den TV tippen oder dort „🔊 Caller an“ drücken.'}</p><div class="dp-cast-row"><button type="button" data-c="close">Schließen</button><button type="button" class="danger" data-c="off">Stream beenden</button></div></div>`
 :`<div class="dp-cast-card"><h3>${P.src===TOUR?'📡 Turnier streamen':'📡 Spiel streamen'}</h3><p class="dp-cast-k">Dein Code</p><p class="dp-cast-big">${esc(P.code).split('').map(c=>'<span>'+c+'</span>').join('')}</p><ol><li>Am TV die App öffnen: <b>vereinsdartpro.netlify.app/?tv=1</b></li><li><b>„📺 Spiel hier ansehen“</b> drücken</li><li>Diesen Code am TV eingeben – fertig</li></ol><p class="dp-cast-wait">○ Warte auf den TV …</p><div class="dp-cast-row"><button type="button" data-c="close">Weiterspielen</button><button type="button" class="danger" data-c="off">Abbrechen</button></div><p class="dp-cast-note">${P.src===TOUR||activeSource()?.[1]===TOUR?'Das ganze Turnier mit allen Boards wird gezeigt.':'Geht mit jedem Spiel: Training, Bot, Cricket, Bermuda, Arcade – und im Turnier-Bereich mit allen Boards.'}</p></div>`;
 document.body.append(d);
 d.onclick=e=>{const c=e.target.closest('[data-c]')?.dataset.c;if(e.target===d||c==='close')d.remove();if(c==='off'){disconnect();d.remove();}};}
function toast(t){const el=document.createElement('div');el.className='dp-cast-toast';el.textContent=t;document.body.append(el);setTimeout(()=>el.remove(),3200);}

/* ============================== TV ============================== */
const T={code:'',ch:null,seen:0,data:null,arcade:''};
function tvView(){return $('view-tv');}
function tvVisible(){const v=tvView();return !!v&&v.style.display!=='none'&&v.offsetParent!==null;}
function tvSoundOn(){const C=window.dartCaller;return !!(C&&C.active()&&(window.dpTvCaller?window.dpTvCaller.on():true));}
function mountTv(){const bar=document.querySelector('#view-tv .tv-controls');if(!bar||$('tv-cast-btn'))return;
 const b=document.createElement('button');b.type='button';b.id='tv-cast-btn';b.className='btn-sm btn-primary';b.textContent='📺 Spiel hier ansehen';b.onclick=()=>T.ch||T.asking?tvStop():tvAsk();bar.prepend(b);
 const o=document.createElement('section');o.id='tv-cast';o.className='tv-cast';o.hidden=true;o.onclick=e=>{if(e.target.closest('[data-cast-stop]'))tvStop();};tvView().querySelector('.club-tv-head')?.after(o);}
function newCode(){return String(1000+(crypto.getRandomValues(new Uint16Array(1))[0]%9000));}
function tvAsk(){tvStop(true);T.asking=true;const o=$('tv-cast');o.hidden=false;tvView().classList.add('tv-casting');document.body.classList.add('dp-cast-tv');$('tv-cast-btn').textContent='✕ Zurück';
 o.innerHTML=`<button type="button" class="tv-cast-x" data-cast-stop>✕ Zurück</button><form class="tv-cast-pair" id="tv-cast-form"><p class="tv-cast-k">Spiel hier ansehen</p><p class="tv-cast-how">Am Handy <b>„📡 Spiel streamen“</b> bzw. im Turnier <b>„📡 Turnier streamen“</b> drücken und den Code hier eingeben:</p>
 <input id="tv-cast-in" class="tv-cast-in" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="····" aria-label="Code vom Handy">
 <div class="tv-cast-pad">${[1,2,3,4,5,6,7,8,9,'⌫',0,'OK'].map(k=>`<button type="button" data-k="${k}">${k}</button>`).join('')}</div><p class="tv-cast-st" id="tv-cast-msg"></p></form>`;
 const i=$('tv-cast-in'),f=$('tv-cast-form');setTimeout(()=>i.focus(),60);
 const go=()=>{const v=i.value.replace(/\D/g,'');if(v.length!==4){$('tv-cast-msg').textContent='Der Code hat 4 Ziffern.';i.focus();return;}tvStart(v);};
 i.oninput=()=>{i.value=i.value.replace(/\D/g,'').slice(0,4);if(i.value.length===4)go();};
 f.onsubmit=e=>{e.preventDefault();go();};
 f.querySelector('.tv-cast-pad').onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;if(k==='⌫')i.value=i.value.slice(0,-1);else if(k==='OK')go();else if(i.value.length<4){i.value+=k;if(i.value.length===4)go();}};}
function tvStart(code){const c=client();if(!c){alert('Keine Verbindung zum Server.');return;}tvStop(true);T.code=code;T.data=null;T.seen=0;
 const ch=c.channel(chan(T.code),OPT);T.ch=ch;
 ch.on('broadcast',{event:'hello'},()=>{T.seen=Date.now();status();})
   .on('broadcast',{event:'state'},({payload:d})=>{T.seen=Date.now();T.data=d;render();})
   .on('broadcast',{event:'say'},({payload:x})=>{T.seen=Date.now();play(x);})
   .on('broadcast',{event:'drawshow'},()=>{T.seen=Date.now();setTimeout(()=>window.dpDrawShow?.play(),300);})
   .on('broadcast',{event:'bye'},()=>{T.seen=0;T.data=null;leaveArcade();render();})
   .subscribe(st=>{if(st==='SUBSCRIBED')status();});
 $('tv-cast-btn').textContent='✕ Beenden';document.body.classList.add('dp-cast-tv');render();}
function tvStop(silent){T.asking=false;setTour(null);if(T.ch){try{client()?.removeChannel(T.ch);}catch(_){}}T.ch=null;T.code='';T.data=null;leaveArcade();const o=$('tv-cast');if(o){o.hidden=true;o.innerHTML='';}
 tvView()?.classList.remove('tv-casting');document.body.classList.remove('dp-cast-tv');if($('tv-cast-btn'))$('tv-cast-btn').textContent='📺 Spiel hier ansehen';}
function status(){if(T.ch)T.ch.send({type:'broadcast',event:'tv',payload:{sound:tvSoundOn()}}).catch(()=>{});}
setInterval(()=>{if(T.ch){status();if(T.seen&&Date.now()-T.seen>12000){T.seen=0;T.data=null;leaveArcade();render();}}},3000);
function play(x){const C=window.dartCaller;if(!x||!C||!tvSoundOn())return;try{
 if(x.m==='speak'){window.speechSynthesis?.speak(new SpeechSynthesisUtterance(String(x.a?.[0]||'')));return;}
 if(['call','dart','say'].includes(x.m))C[x.m](...(Array.isArray(x.a)?x.a:[]));}catch(_){}}
function leaveArcade(){if(T.arcade){T.arcade='';try{window.dartArcade?.close();}catch(_){}}}
function tourChip(on){let c=$('tv-cast-chip');if(!on){c?.remove();return;}if(!c){c=document.createElement('button');c.type='button';c.id='tv-cast-chip';c.className='tv-cast-chip';c.onclick=()=>tvStop();document.body.append(c);}c.textContent='📡 Turnier vom Handy · Code '+T.code+' · ✕';}
function setTour(d){const was=!!window.dpCastTour;window.dpCastTour=d?{matches:d.matches,boards:d.boards|0,at:Date.now()}:null;if(d||was){try{window.dpRenderTV?.();}catch(_){}}tourChip(!!d);}
function render(){const o=$('tv-cast');if(!o||!T.ch)return;const d=T.data,live=T.seen&&Date.now()-T.seen<12000;
 if(d&&d.kind==='tour'&&live&&Array.isArray(d.matches)){leaveArcade();setTour(d);o.hidden=true;tvView().classList.remove('tv-casting');return;}
 setTour(null);o.hidden=false;tvView().classList.add('tv-casting');const X='<button type="button" class="tv-cast-x" data-cast-stop>✕ Beenden</button>';
 if(d&&d.kind==='arcade'&&live){if(T.arcade!==d.code){T.arcade=d.code;window.dartArcade?.joinTv(d.code);}return;}
 leaveArcade();
 if(!live||!d||d.kind!=='board'){o.innerHTML=X+`<div class="tv-cast-pair"><p class="tv-cast-k">${live?'Handy verbunden':'Verbinde …'}</p><p class="tv-cast-code">${T.code.split('').map(c=>'<span>'+c+'</span>').join('')}</p><p class="tv-cast-how">${live?'Warte auf ein Spiel – am Handy einfach ein Spiel starten.':'Warte auf das Handy mit diesem Code. Streamt das Handy gerade? Sonst <b>✕</b> und Code neu eingeben.'}</p><p class="tv-cast-st">${live?'● verbunden':'○ noch kein Handy gefunden'}</p><p class="tv-cast-note">${tvSoundOn()?'🔊 Caller am TV ist an':'🔇 Für den Caller am TV einmal auf den Bildschirm tippen'}</p></div>`;return;}
 const fresh=d.call&&Date.now()-(d.callAt||0)<8000;
 o.innerHTML=X+`<div class="tv-cast-game"><header><span class="tv-cast-title">${esc(d.title)}</span><span class="tv-cast-cap">${esc(d.caption)}</span><span class="tv-cast-codechip">Code ${esc(T.code)}</span></header>
 <div class="tv-cast-players n${Math.min(d.players.length,8)}">${d.players.map((p,i)=>`<div class="tv-cast-p${i===d.turn?' on':''}"><span class="nm">${i===d.turn?'▶ ':''}${esc(p.name)}</span><span class="sc">${esc(p.score)}</span></div>`).join('')}</div>
 <footer><span class="tv-cast-detail">${esc(d.detail)}</span>${fresh?`<span class="tv-cast-call">${esc(d.call)}</span>`:''}</footer></div>`;}
setInterval(()=>{if(T.ch&&T.data&&T.data.kind==='board')render();},2000);
document.addEventListener('pointerdown',()=>{if(T.ch)setTimeout(status,300);},{passive:true});
const mt=setInterval(()=>{if(document.querySelector('#view-tv .tv-controls')){mountTv();clearInterval(mt);}},500);
const o0=window.switchView;if(typeof o0==='function'&&!o0.__cast){window.switchView=function(v){const r=o0.apply(this,arguments);if(v!=='tv'&&T.ch)tvStop();return r;};window.switchView.__cast=true;}
window.dpCast={open:stream,connect,disconnect,state:P,tv:T,tvStart,tvStop};
})();

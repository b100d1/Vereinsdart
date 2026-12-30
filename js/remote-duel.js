/* 0.77: Fernduell – X01 gegen jemanden an einem anderen Board.
   Einladen: Gegner aus dem Verein wählen → er bekommt eine Push-Meldung (oder Link/Code per WhatsApp) und tritt bei.
   Jeder trägt seine eigenen Aufnahmen ein (Tippen oder Spracheingabe), beide sehen live Rest, Average und wer dran ist.
   Sprachchat (freiwillig, Knopf 🎙️): direkte Verbindung Handy ↔ Handy (WebRTC), Ton geht nicht über unseren Server.
   Übertragung des Spielstands über Supabase-Broadcast wie die TV-Kopplung – nichts wird gespeichert. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const auth=()=>{try{return typeof supabaseClient!=='undefined'?supabaseClient:window.supabaseClient||null;}catch(_){return null;}};
const client=()=>{try{return window.dartArcadeClient||window.dartArcade?.client?.()||(typeof publicClient!=='undefined'?publicClient:null)||auth();}catch(_){return null;}};
const IMPOSSIBLE=new Set([163,166,169,172,173,175,176,178,179]);
const BOGEY=new Set([159,162,163,165,166,168,169]); // mit Double Out nicht auszuchecken
const ICE=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}];
let D=null; // aktuelles Duell
const myName=()=>{try{const id=window.dartAuth?.playerId;const p=typeof clubDatabase!=='undefined'?clubDatabase.find(x=>String(x.id)===String(id)):null;return p?.name||localStorage.getItem('dartpro.duel.name')||'Gast';}catch(_){return 'Gast';}};
const myId=()=>window.dartAuth?.playerId??null;
function toast(t){let el=document.getElementById('rd-toast');if(!el){el=document.createElement('div');el.id='rd-toast';el.className='ls-toast rd-toast';document.body.append(el);}el.textContent=t;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>el.hidden=true,2600);}

/* ---------- Spielregeln (beide Geräte rechnen gleich) ---------- */
function fresh(cfg,names){return {rev:0,cfg,names,legs:[0,0],rest:[cfg.start,cfg.start],darts:[0,0],sum:[0,0],legDarts:[0,0],turn:0,starter:0,log:[],last:['',''],winner:null,s180:[0,0],hf:[0,0]};}
function need(cfg){return Math.floor(cfg.bo/2)+1;}
function visit(s,who,total,dartsUsed){
 const n=JSON.parse(JSON.stringify(s));const r=n.rest[who];
 n.hist=null;
 const bust=total>r||(n.cfg.dbl&&r-total===1)||(total===r&&n.cfg.dbl&&(total>170||BOGEY.has(total)));
 const used=total===r&&!bust?Math.max(1,Math.min(3,dartsUsed||3)):3;
 n.darts[who]+=used;n.legDarts[who]+=used;
 n.log.push({who,total:bust?0:total,bust,rest:bust?r:r-total,leg:n.legs[0]+n.legs[1]});
 if(n.log.length>60)n.log.shift();
 n.last[who]=bust?'No Score':String(total);
 if(!bust){n.sum[who]+=total;n.rest[who]=r-total;if(total===180)n.s180[who]++;}
 if(!bust&&n.rest[who]===0){
  if(total>=100)n.hf[who]=Math.max(n.hf[who],total);
  n.legs[who]++;n.lastLeg={who,darts:n.legDarts[who],co:total};
  if(n.legs[who]>=need(n.cfg)){n.winner=who;}
  else{n.starter=1-n.starter;n.turn=n.starter;n.rest=[n.cfg.start,n.cfg.start];n.legDarts=[0,0];n.last=['',''];}
 }else n.turn=1-who;
 n.rev=s.rev+1;return n;
}
const avg=(s,i)=>s.darts[i]?(s.sum[i]/s.darts[i]*3):0;
const fmt=v=>v.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});

/* ---------- Verbindung ---------- */
function code4(){return String(1000+Math.floor(Math.random()*9000));}
function send(ev,p){D?.ch?.send({type:'broadcast',event:ev,payload:p}).catch(()=>{});}
function join(code,host,cfg){
 const c=client();if(!c){alert('Fernduell braucht eine Internetverbindung.');return false;}
 leave(true);
 D={code,host,me:host?0:1,cfg,s:null,ch:null,ok:false,input:'',vc:null,seen:0};
 const ch=c.channel('dartpro-fernduell-'+code,{config:{broadcast:{ack:false,self:false}}});D.ch=ch;
 ch.on('broadcast',{event:'hello'},({payload:p})=>{if(!D||D.host)return;D.cfg=p.cfg;if(p.s&&(!D.s||p.s.rev>D.s.rev))D.s=p.s;if(!D.s)send('join',{name:myName(),pid:myId()});D.seen=Date.now();render();})
  .on('broadcast',{event:'join'},({payload:p})=>{if(!D||!D.host)return;D.seen=Date.now();if(!D.s){D.s=fresh(D.cfg,[myName(),String(p.name||'Gegner').slice(0,24)]);D.s.pids=[myId(),p.pid??null];D.s.rev=1;if(D.vc)setTimeout(()=>send('vc',{t:'on'}),300);call({type:'gameon',name:D.s.names[0],id:D.s.pids[0]});}send('state',{s:D.s});render();})
  .on('broadcast',{event:'state'},({payload:p})=>{if(!D||!p?.s)return;D.seen=Date.now();const old=D.s;if(!old||p.s.rev>old.rev){D.s=p.s;if(!old&&D.vc)setTimeout(()=>send('vc',{t:'on'}),300);if(old)announce(old,p.s);else call({type:'gameon',name:p.s.names[p.s.turn],id:p.s.pids?.[p.s.turn]});render();}})
  .on('broadcast',{event:'ask'},()=>{D.seen=Date.now();if(D.host)send('hello',{cfg:D.cfg,s:D.s});else if(D.s)send('state',{s:D.s});})
  .on('broadcast',{event:'ping'},()=>{if(D)D.seen=Date.now();})
  .on('broadcast',{event:'rematch'},({payload:p})=>{if(!D)return;D.s=p.s;D.input='';render();toast('🔁 Revanche!');})
  .on('broadcast',{event:'bye'},()=>{if(D){D.left=true;render();}})
  .on('broadcast',{event:'vc'},({payload:p})=>vcSignal(p))
  .subscribe(st=>{if(st!=='SUBSCRIBED'||!D)return;D.ok=true;if(D.host)send('hello',{cfg:D.cfg,s:D.s});else send('ask',{});render();});
 try{localStorage.setItem('dartpro.duel.last',JSON.stringify({code,host,cfg,at:Date.now()}));}catch(_){}
 return true;
}
function leave(silent){if(!D)return;vcStop(true);send('bye',{});const c=client();try{c?.removeChannel(D.ch);}catch(_){}D=null;try{localStorage.removeItem('dartpro.duel.last');}catch(_){}if(!silent)render();}
setInterval(()=>{if(D?.ok)send('ping',{});if(D&&D.ok&&!D.s&&!D.host)send('ask',{});if(D&&app&&!app.hidden)renderLive();},4000);

/* ---------- Caller (TV-Caller-Paket, wenn eingeschaltet) ---------- */
function call(e){try{const C=window.dartCaller;if(C?.active?.())C.call(e);}catch(_){}}
function callFor(n,who){
 const e=n.log[n.log.length-1];if(!e)return;const name=n.names[who],id=n.pids?.[who];
 if(n.winner!=null)return call({type:'match',name,id});
 if(n.lastLeg&&n.lastLeg.who===who&&n.rest[0]===n.cfg.start&&n.rest[1]===n.cfg.start&&e.rest===0)return call({type:'leg',name,id});
 if(e.bust)return call({type:'bust'});
 call({type:'score',value:e.total,rest:e.rest,name,id});
}
function announce(o,n){const e=n.log[n.log.length-1];if(!e||e.who===D.me)return;callFor(n,e.who);}

/* ---------- Eingabe ---------- */
function myTurn(){return !!(D?.s&&D.s.winner==null&&D.s.turn===D.me);}
function enter(total,dartsUsed){
 if(!myTurn())return {err:'Du bist gerade nicht dran.'};
 total=Math.round(+total);if(!(total>=0&&total<=180))return {err:'Bitte 0 bis 180 eingeben.'};
 if(IMPOSSIBLE.has(total))return {err:`${total} kann man mit 3 Pfeilen nicht werfen.`};
 const r=D.s.rest[D.me];
 if(total===r&&dartsUsed==null&&r<=110&&!(D.cfg.dbl&&r>170)){askDarts(total);return {ok:'Checkout?'};}
 const old=D.s;D.s=visit(D.s,D.me,total,dartsUsed);D.input='';send('state',{s:D.s});
 callFor(D.s,D.me);
 render();return {ok:total+' eingetragen'};
}
function undo(){
 // eigene letzte Aufnahme zurück, solange der Gegner noch nicht geworfen hat (wird neu durchgerechnet)
 const s=D?.s;if(!s||!s.hist)return;const prev=s.hist;
 if(prev.turn!==D.me)return;D.s={...prev,rev:s.rev+1,hist:null};send('state',{s:D.s});render();toast('↶ Letzte Aufnahme zurückgenommen');
}
const enter0=enter;
function enterKeep(total,d){const before=D?.s?JSON.parse(JSON.stringify({...D.s,hist:null})):null;const r=enter0(total,d);if(r.ok&&D?.s&&before&&D.s.rev>before.rev&&D.s.winner==null&&D.s.legs[0]+D.s.legs[1]===before.legs[0]+before.legs[1]){D.s.hist=before;send('state',{s:D.s});render();}return r;}
function askDarts(total){const box=$('rd-co');if(!box)return;box.hidden=false;box.dataset.total=total;box.querySelector('b').textContent=`Checkout ${total}! Mit wie vielen Darts?`;}

/* Spracheingabe: dpVoiceScore behandelt das Fernduell wie ein Trainingsspiel */
const camera={
 game(){return D?.s&&app&&!app.hidden&&D.s.winner==null?{mode:'x01',finish:D.cfg.dbl?'double':'straight',players:[{score:D.s.rest[0]},{score:D.s.rest[1]}],turn:D.me}:null;},
 ready(){return myTurn();},
 complete(h){const r=D.s.rest[D.me];const t=h.reduce((a,x)=>a+(+x.value||+x.score||0),0);return t>=r;},
 submit(h){const t=h.reduce((a,x)=>a+(+x.value||+x.score||0),0);const r=D.s.rest[D.me];const res=enterKeep(t,t===r?h.length:undefined);if(res.err)toast(res.err);},
 get before(){return $('rd-voice');},
 scoreboard(){const s=D?.s;if(!s)return null;return {caption:`⚔️ Fernduell · ${s.cfg.start} · Best of ${s.cfg.bo}`,detail:`Legs ${s.legs[0]}:${s.legs[1]}`,turn:s.turn,players:s.names.map((n,i)=>({name:n+(i===s.turn?' 🎯':''),score:s.rest[i]}))};}
};

/* ---------- Sprachchat (WebRTC, Signale über den Duell-Kanal) ---------- */
async function vcStart(){
 if(!D?.ok){toast('Verbinde noch mit dem Duell …');return;}
 if(D.vc){vcStop();return;}
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection){alert('Sprachchat geht in diesem Browser nicht.');return;}
 let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});}catch(_){alert('Ohne Mikrofon-Erlaubnis geht der Sprachchat nicht.');return;}
 D.vc={stream,pc:null,state:'wartet',muted:false,peerOn:false};
 send('vc',{t:'on'});vcRender();
 if(D.vcPeerOn)vcConnect();
}
function audioEl(){let a=document.getElementById('rd-audio');if(!a){a=document.createElement('audio');a.id='rd-audio';a.autoplay=true;a.setAttribute('playsinline','');document.body.append(a);}return a;}
function vcPc(){
 const v=D.vc;const pc=new RTCPeerConnection({iceServers:ICE});v.pc=pc;
 v.stream.getTracks().forEach(t=>pc.addTrack(t,v.stream));
 pc.onicecandidate=e=>{if(e.candidate)send('vc',{t:'ice',c:e.candidate.toJSON()});};
 pc.ontrack=e=>{const a=audioEl();a.srcObject=e.streams[0];a.play().catch(()=>{});};
 pc.onconnectionstatechange=()=>{const s=pc.connectionState;v.state=s==='connected'?'verbunden':s==='failed'?'keine Verbindung':s==='disconnected'?'unterbrochen':'verbindet …';vcRender();};
 clearTimeout(v.to);v.to=setTimeout(()=>{if(D?.vc===v&&pc.connectionState!=='connected'){v.state='keine Verbindung';vcRender();}},20000);
 return pc;
}
async function vcConnect(){const v=D?.vc;if(!v||v.pc)return;v.state='verbindet …';vcRender();if(!D.host)return; // der Gastgeber ruft an
 const pc=vcPc();const o=await pc.createOffer();await pc.setLocalDescription(o);send('vc',{t:'offer',sdp:pc.localDescription.toJSON()});}
async function vcSignal(p){
 if(!D||!p)return;
 if(p.t==='on'){D.vcPeerOn=true;if(D.vc){send('vc',{t:'on2'});vcConnect();}else{vcRender();toast('🎙️ Dein Gegner möchte sprechen – tippe auf „Sprachchat“.');}return;}
 if(p.t==='on2'){D.vcPeerOn=true;if(D.vc)vcConnect();return;}
 if(p.t==='off'){D.vcPeerOn=false;if(D.vc){try{D.vc.pc?.close();}catch(_){}D.vc.pc=null;D.vc.state='wartet';}vcRender();return;}
 const v=D.vc;if(!v)return;
 try{
  if(p.t==='offer'){const pc=v.pc||vcPc();await pc.setRemoteDescription(p.sdp);const a=await pc.createAnswer();await pc.setLocalDescription(a);send('vc',{t:'answer',sdp:pc.localDescription.toJSON()});(v.q||[]).forEach(c=>pc.addIceCandidate(c).catch(()=>{}));v.q=[];}
  else if(p.t==='answer'&&v.pc){await v.pc.setRemoteDescription(p.sdp);(v.q||[]).forEach(c=>v.pc.addIceCandidate(c).catch(()=>{}));v.q=[];}
  else if(p.t==='ice'){if(v.pc?.remoteDescription)await v.pc.addIceCandidate(p.c);else (v.q=v.q||[]).push(p.c);}
 }catch(_){}
}
function vcStop(silent){const v=D?.vc;if(!v)return;try{v.pc?.close();}catch(_){}v.stream.getTracks().forEach(t=>t.stop());clearTimeout(v.to);D.vc=null;if(!silent)send('vc',{t:'off'});const a=document.getElementById('rd-audio');if(a)a.srcObject=null;vcRender();}
function vcMute(){const v=D?.vc;if(!v)return;v.muted=!v.muted;v.stream.getAudioTracks().forEach(t=>t.enabled=!v.muted);vcRender();}
function vcRender(){const b=$('rd-vc');if(!b)return;const v=D?.vc;
 b.innerHTML=v?`<button type="button" class="rd-vcb on" data-rd="vc">🎙️ ${esc(v.state)} · Auflegen</button><button type="button" class="rd-vcb" data-rd="mute">${v.muted?'🔇 Stumm':'🔊 Mikro an'}</button>`
  :`<button type="button" class="rd-vcb${D?.vcPeerOn?' ring':''}" data-rd="vc">🎙️ Sprachchat${D?.vcPeerOn?' – Gegner wartet':''}</button>`;}

/* ---------- Einladung per Push ---------- */
async function invite(pid){
 const c=auth();const {data}=await c.auth.getSession();const token=data?.session?.access_token;if(!token)return {err:'Bitte anmelden.'};
 try{const res=await fetch(String(c.supabaseUrl).replace(/\/$/,'')+'/functions/v1/dartpro-push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({kind:'duel_invite',to:Number(pid),code:D.code,start:D.cfg.start,bo:D.cfg.bo})});
  const j=await res.json().catch(()=>({}));if(!res.ok)return {err:j.error||'Einladung ging nicht raus.'};return {sent:j.sent|0};}catch(_){return {err:'Keine Verbindung.'};}
}
function link(){return location.origin+'/#fernduell='+D.code;}
async function share(){const t=`⚔️ Fernduell ${D.cfg.start} (Best of ${D.cfg.bo}) gegen ${myName()} – tritt bei: ${link()} (Code ${D.code})`;
 try{if(navigator.share){await navigator.share({text:t});return;}}catch(_){return;}
 try{await navigator.clipboard.writeText(t);toast('Link kopiert');}catch(_){prompt('Link kopieren:',t);}}

/* ---------- Oberfläche ---------- */
let app=null;
function ensure(){if(app)return app;app=document.createElement('div');app.id='rd-app';app.className='rd-app';app.hidden=true;app.setAttribute('role','dialog');app.setAttribute('aria-label','Fernduell');document.body.append(app);
 app.addEventListener('click',onClick);return app;}
function open(){ensure();app.hidden=false;document.documentElement.classList.add('rd-open');render();}
function close(){if(app){app.hidden=true;document.documentElement.classList.remove('rd-open');}}
function others(){try{const me=String(myId());return (typeof clubDatabase!=='undefined'?clubDatabase:[]).filter(p=>p&&String(p.id)!==me&&!p.is_guest&&!/^test\b/i.test(p.name||'')).sort((a,b)=>String(a.name).localeCompare(b.name,'de'));}catch(_){return [];}}
function render(){
 if(!app||app.hidden)return;
 if(!D){scoringLook(false);app.innerHTML=`<div class="rd-wrap"><header class="rd-head"><h2>⚔️ Fernduell</h2><button type="button" class="rd-x" data-rd="close" aria-label="Schließen">✕</button></header>
  <p class="rd-sub">Spiel gegen jemanden an einem anderen Board – jeder wirft bei sich und trägt seine Aufnahmen ein.</p>
  <section class="rd-card"><h3>Neues Duell</h3><div class="rd-form">
   <label>Spiel<select id="rd-start"><option>301</option><option selected>501</option><option>701</option></select></label>
   <label>Best of<select id="rd-bo"><option value="1">1 Leg</option><option value="3" selected>3 Legs</option><option value="5">5 Legs</option><option value="7">7 Legs</option></select></label>
   <label class="rd-chk"><input type="checkbox" id="rd-dbl" checked> Double Out</label></div>
   <button type="button" class="rd-btn" data-rd="create">Duell erstellen</button></section>
  <section class="rd-card"><h3>Beitreten</h3><div class="rd-join"><input id="rd-code" inputmode="numeric" maxlength="4" placeholder="Code (4 Ziffern)" aria-label="Code"><button type="button" class="rd-btn" data-rd="join">Beitreten</button></div></section></div>`;return;}
 const s=D.s;
 if(!s){scoringLook(false);const opts=others().map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');
  app.innerHTML=`<div class="rd-wrap"><header class="rd-head"><h2>⚔️ Fernduell</h2><button type="button" class="rd-x" data-rd="leave" aria-label="Verlassen">✕</button></header>
  ${D.host?`<section class="rd-card rd-code-card"><span>Code</span><strong>${D.code}</strong><small>${D.cfg.start} · Best of ${D.cfg.bo} · ${D.cfg.dbl?'Double Out':'Single Out'}</small></section>
  <section class="rd-card"><h3>Gegner einladen</h3>${opts?`<div class="rd-join"><select id="rd-op" aria-label="Gegner">${opts}</select><button type="button" class="rd-btn" data-rd="invite">📲 Einladen</button></div>`:''}
   <p class="rd-hint" id="rd-inv">Er bekommt eine Push-Meldung und tritt mit einem Tipp bei.</p>
   <button type="button" class="rd-btn ghost" data-rd="share">🔗 Link per WhatsApp schicken</button></section>
  <p class="rd-wait">⏳ Warte auf deinen Gegner …</p>`:`<p class="rd-wait">⏳ Verbinde mit Duell ${esc(D.code)} …</p>`}
  <div id="rd-vc" class="rd-vc"></div><p class="rd-hint">🎙️ Den Sprachchat kannst du schon jetzt einschalten – er verbindet sich, sobald dein Gegner auch auf „Sprachchat“ tippt.</p></div>`;vcRender();return;}
 const op=1-D.me,mine=myTurn(),done=s.winner!=null;
 scoringLook(true);
 const cur=mine?(D.cur||[]):[],sum=cur.reduce((a,d)=>a+dv(d),0);
 const card=(i)=>{const pid=s.pids?.[i],act=s.turn===i&&!done,live=i===D.me&&act?Math.max(0,s.rest[i]-sum):s.rest[i];
  const left=i===D.me&&act?3-cur.length:3;let co='–';try{co=done?'–':(window.dartCheckout?.(live,left,s.cfg.dbl?'double':'straight')||'–');}catch(_){}
  let frame='default';try{frame=pid!=null&&window.dartRewards?.frame?window.dartRewards.frame(pid):'default';}catch(_){}
  let fig='';try{const look=pid!=null&&window.dartRewards?.avatar?.(pid);if(look&&window.dartAvatar?.svg)fig=`<div class="scard-avatar" aria-hidden="true">${window.dartAvatar.svg(look,{})}</div>`;}catch(_){}
  return `<div class="scorer-card${act?' active':''}${s.winner===i?' rd-won':''}" data-frame="${esc(frame)}"><div class="scorer-player"><span class="rd-nm">${esc(s.names[i])}${i===D.me?' <small>(du)</small>':''}</span><span class="scorer-turn">Am Wurf</span></div>
   <div class="scorer-legs">${s.legs[i]} Legs</div><div class="scorer-points">${live}</div><div class="scorer-checkout">${esc(String(co||'–'))}</div>
   <div class="scorer-stat-row"><span>Darts: <strong>${s.darts[i]}</strong></span><span>Avg: <strong>${avg(s,i).toFixed(1)}</strong></span></div>${fig}</div>`;};
 const tile=k=>{const d=cur[k];const v=d?lab(d):'–';const c=!d?'':d.mult===3?' sd-t':d.mult===2||d.base===50?' sd-d':dv(d)===0?' sd-m':' sd-s';return `<span class="sd-tile${c}" data-undo-dart="${k}">Dart ${k+1} <strong>${v}</strong></span>`;};
 const mode=D.mode||(D.mode=localStorage.getItem('dartpro.duel.mode')||'single'),m=D.mult||1;
 const keys=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20].map(n=>`<button type="button" class="${RING.indexOf(n)%2?'k-light':'k-dark'}" data-sd="${n}">${n}</button>`).join('')
  +`<button type="button" class="special-key bull-outer k-25" data-sd="25">25</button><button type="button" class="special-key bull-inner k-bull" data-sd="50">Bull · 50</button><button type="button" class="special-key k-miss" data-sd="0">Fehlwurf</button>`;
 const status=done?'':mine?`<b>${Math.max(0,s.rest[D.me]-sum)} REST</b><span>Du bist am Wurf · Dart ${Math.min(3,cur.length+1)}/3</span>`:`<b>${s.rest[op]} REST</b><span>${esc(s.names[op])} ist am Wurf …</span>`;
 app.innerHTML=`<div class="scorer-header"><div><span class="rd-title">⚔️ Fernduell · ${s.cfg.start} · Best of ${s.cfg.bo}</span> <span class="rd-live" id="rd-live"></span></div>
  <button type="button" class="btn-sm btn-secondary scorer-back" data-rd="leave">Verlassen</button></div>
 <div class="scorer-grid">${card(D.me)}${card(op)}</div>
 <div id="rd-vc" class="rd-vc"></div>
 ${done?`<section class="rd-card rd-end"><h3>${s.winner===D.me?'🏆 Gewonnen!':'Verloren – '+esc(s.names[s.winner])+' gewinnt'}</h3><p>${s.legs[D.me]}:${s.legs[op]} Legs · dein Ø ${fmt(avg(s,D.me))} · Gegner Ø ${fmt(avg(s,op))}${s.s180[D.me]?` · ${s.s180[D.me]}× 180`:''}</p>
   <button type="button" class="rd-btn" data-rd="rematch">🔁 Revanche</button><button type="button" class="rd-btn ghost" data-rd="leave">Beenden</button></section>`
 :`<div id="rd-voice" class="rd-voice"></div>
 <div class="s076-status">${status}</div>
 <div class="rd-isec${mine?'':' rd-off'}">
  <div class="input-mode-tabs"><button class="mode-tab-btn rd-tab-s${mode==='single'?' active':''}" type="button" data-mode="single" aria-pressed="${mode==='single'}">Einzelpfeile</button><button class="mode-tab-btn rd-tab-m${mode==='manual'?' active':''}" type="button" data-mode="manual" aria-pressed="${mode==='manual'}">Aufnahme gesamt</button></div>
  ${mode==='single'?`<div class="single-dart-box rd-ibs" style="display:flex">
   <div class="dart-history-line">${tile(0)}${tile(1)}${tile(2)}<span>Summe <strong class="rd-sdt">${sum}</strong></span></div>
   <div class="multiplier-row"><button type="button" class="mult-btn${m===1?' active-single':''}" data-mult="1">Single</button><button type="button" class="mult-btn${m===2?' active-double':''}" data-mult="2">Double</button><button type="button" class="mult-btn${m===3?' active-triple':''}" data-mult="3">Triple</button><button type="button" class="mult-btn" data-rd="reset" aria-label="Aktuelle Aufnahme zurücksetzen">Zurücksetzen</button></div>
   <div class="dartboard-keypad" data-s076="1">${keys}</div></div>`
  :`<div class="single-dart-box rd-ibm" style="display:flex"><div class="touch-score-preview" id="rd-disp">${esc(D.input||'-')}</div>
   <div class="keypad-grid">${[1,2,3,4,5,6,7,8,9].map(n=>`<button type="button" class="keypad-btn" data-k="${n}">${n}</button>`).join('')}<button type="button" class="keypad-btn action-back" data-k="back" aria-label="Löschen">⌫</button><button type="button" class="keypad-btn" data-k="0">0</button><button type="button" class="keypad-btn action-submit" data-k="ok" aria-label="Aufnahme bestätigen">OK</button></div></div>`}
 </div>
 <div class="rd-row"><button type="button" class="btn-sm btn-secondary" data-rd="undo"${s.hist&&s.hist.turn===D.me&&!mine?'':' disabled'}>↩ Letzte Aufnahme zurück</button>${window.dpCast?'<button type="button" class="btn-sm btn-secondary" data-rd="tv">📺 Auf TV</button>':''}</div>
 <div class="rd-co" id="rd-co" hidden><b></b><div>${[1,2,3].map(n=>`<button type="button" class="rd-btn" data-co="${n}">${n}</button>`).join('')}<button type="button" class="rd-btn ghost" data-co="x">Abbrechen</button></div></div>`}
 ${D.left?'<p class="rd-hint">⚠️ Dein Gegner hat das Duell verlassen.</p>':''}`;
 vcRender();renderLive();
 try{window.dpVoiceScore?.place?.();}catch(_){}
}
/* gleiches Aussehen wie der Turnier-Scorer: dessen auf #liveScorerOverlay begrenzte Regeln einmal für das Fernduell übernehmen */
const RING=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
let looked=false;
function scoringLook(on){
 if(!app)return;app.classList.toggle('rd-scoring',on);
 if(!on||looked)return;looked=true;
 const out=[];const IDS=/\[id\^="?s-name|#liveScorerOverlay|#liveMatchTitle|#inputBoxSingle|#inputBoxManual|#sd-total|#touchScoreDisplay|#s076-status|#tabMode(Single|Manual)/;
 const map=sel=>sel.split(',').map(x=>x.trim())
  .map(x=>!x.includes('#liveScorerOverlay')&&(IDS.test(x)||/^\.scorer-input-section\b/.test(x))?'#liveScorerOverlay '+x:x)
  .filter(x=>x.includes('#liveScorerOverlay')&&!/#dartPinPanel|#cameraBoard1|#scorerOptions|#phone-camera|\[hidden\]|camera-on|#dartReadOnly/.test(x))
  .map(x=>x.replace(/#liveScorerOverlay/g,'#rd-app.rd-scoring').replace(/#liveMatchTitle/g,'.rd-title').replace(/#inputBoxManual/g,'.rd-ibm').replace(/#inputBoxSingle/g,'.rd-ibs')
   .replace(/#sd-total/g,'.rd-sdt').replace(/#touchScoreDisplay/g,'#rd-disp').replace(/#s076-status/g,'.s076-status').replace(/#tabModeSingle/g,'.rd-tab-s').replace(/#tabModeManual/g,'.rd-tab-m').replace(/\.scorer-input-section/g,'.rd-isec').replace(/\[id\^="?s-name"?\]/g,'.rd-nm')).join(',');
 const walk=(rules,wrap)=>{for(const r of rules){
  if(r.selectorText){const m=map(r.selectorText);if(m)out.push(wrap(m+'{'+r.style.cssText+'}'));}
  else if(r.cssRules&&r.media){walk(r.cssRules,t=>wrap('@media '+r.media.mediaText+'{'+t+'}'));}
  else if(r.cssRules&&r.conditionText!=null&&/^@supports/i.test(r.cssText)){walk(r.cssRules,t=>wrap('@supports '+r.conditionText+'{'+t+'}'));}}};
 for(const sh of document.styleSheets){let rs;try{rs=sh.cssRules;}catch(_){continue;}if(rs)walk(rs,t=>t);}
 let bg='';try{const ov=document.getElementById('liveScorerOverlay');if(ov){const cs=getComputedStyle(ov);bg=`background:${cs.backgroundImage!=='none'?cs.backgroundImage+',':''}${cs.backgroundColor}!important;`;}}catch(_){}
 const st=document.createElement('style');st.id='rd-scoring-look';document.head.append(st);
 const extra=`
html body #rd-app.rd-scoring{position:fixed!important;inset:0!important;display:flex!important;flex-direction:column!important;overflow-y:auto!important;overflow-x:hidden!important;height:100dvh!important;z-index:9000!important;box-sizing:border-box;${bg}}
html body #rd-app.rd-scoring[hidden]{display:none!important}
html body #rd-app.rd-scoring .rd-isec{order:2!important;margin-bottom:10px!important;display:flex!important;flex-direction:column!important;flex:0 0 auto!important;height:auto!important;max-height:none!important;overflow:visible!important}
html body #rd-app.rd-scoring .single-dart-box{flex:0 0 auto!important;height:auto!important;overflow:visible!important}
html body #rd-app.rd-scoring .dartboard-keypad,html body #rd-app.rd-scoring .keypad-grid{flex:0 0 auto!important;height:auto!important;min-height:max-content!important}
html body #rd-app.rd-scoring>*{flex-shrink:0!important}
html body #rd-app.rd-scoring .rd-nm small{font-weight:500;opacity:.7;font-size:.8em}`;
 for(const r of out.concat(extra.trim().split('\n'))){try{st.sheet.insertRule(r,st.sheet.cssRules.length);}catch(_){}}
}
const dv=d=>d.base===50?50:d.base===25?25:d.base*d.mult;
const lab=d=>d.base===0?'Miss':d.base===50?'Bull':d.base===25?'25':(d.mult===3?'T':d.mult===2?'D':'')+d.base;
function dart(base){
 if(!myTurn())return;D.cur=D.cur||[];if(D.cur.length>=3)return;
 const mult=base===0?0:base>=25?(base===50?2:1):(D.mult||1);
 D.cur.push({base,mult});D.mult=1;
 const r=D.s.rest[D.me],sum=D.cur.reduce((a,d)=>a+dv(d),0),last=D.cur[D.cur.length-1];
 const fin=sum===r&&(!D.cfg.dbl||last.mult===2);
 const bust=sum>r||(D.cfg.dbl&&r-sum===1)||(sum===r&&!fin);
 render();
 if(fin||bust||D.cur.length===3){const n=D.cur.length,t=bust?0:sum;clearTimeout(D.sdT);D.sdT=setTimeout(()=>{D.cur=[];const res=enterKeep(t,fin?n:3);if(bust)toast('💥 Überworfen – No Score');if(res.err)toast(res.err);render();},bust||fin?450:250);}
}
function renderLive(){const l=$('rd-live');if(!l||!D)return;const on=Date.now()-D.seen<12000;l.textContent=on?'● live':'○ Gegner offline';l.className='rd-live'+(on?' on':'');}
function onClick(e){
 const t=e.target.closest('[data-undo-dart]');if(t&&D?.cur&&myTurn()){const k=+t.dataset.undoDart;if(k<D.cur.length){clearTimeout(D.sdT);D.cur=D.cur.slice(0,k);render();}return;}
 const b=e.target.closest('button');if(!b)return;const a=b.dataset.rd;
 if(a==='close')return close();
 if(a==='create'){const cfg={start:+$('rd-start').value,bo:+$('rd-bo').value,dbl:$('rd-dbl').checked};if(join(code4(),true,cfg))render();return;}
 if(a==='join'){const c=($('rd-code').value||'').replace(/\D/g,'');if(c.length!==4){alert('Bitte den 4-stelligen Code eingeben.');return;}if(join(c,false,null))render();return;}
 if(a==='leave'){if(D?.s&&D.s.winner==null&&!confirm('Fernduell wirklich verlassen?'))return;leave();return;}
 if(a==='share')return share();
 if(a==='invite'){const pid=$('rd-op').value,h=$('rd-inv');b.disabled=true;h.textContent='Sende Einladung …';invite(pid).then(r=>{b.disabled=false;h.textContent=r.err?'⚠️ '+r.err:r.sent?'✅ Einladung ist raus – warte, bis er beitritt.':'⚠️ Er hat keine Push-Meldungen an. Schick ihm lieber den Link.';});return;}
 if(a==='undo')return undo();
 if(a==='tv'){try{window.dpCast.open();}catch(_){}return;}
 if(a==='vc')return vcStart();
 if(a==='mute')return vcMute();
 if(a==='rematch'){const s=fresh(D.s.cfg,D.s.names);s.pids=D.s.pids;s.rev=D.s.rev+1;s.starter=1-D.s.starter;s.turn=s.starter;D.s=s;D.input='';send('rematch',{s});call({type:'gameon',name:s.names[s.turn],id:s.pids?.[s.turn]});render();return;}
 if(b.dataset.mode){D.mode=b.dataset.mode;try{localStorage.setItem('dartpro.duel.mode',D.mode);}catch(_){}D.input='';render();return;}
 if(b.dataset.mult){D.mult=+b.dataset.mult;render();return;}
 if(b.dataset.sd!=null){dart(+b.dataset.sd);return;}
 if(a==='reset'){D.cur=[];D.mult=1;render();return;}
 if(b.dataset.co){const box=$('rd-co');box.hidden=true;if(b.dataset.co==='x')return;const r=enterKeep(+box.dataset.total,+b.dataset.co);if(r.err)toast(r.err);return;}
 if(b.dataset.q!=null){const r=enterKeep(+b.dataset.q);if(r.err)toast(r.err);return;}
 if(b.dataset.k){if(!myTurn())return;const k=b.dataset.k;
  if(k==='back')D.input=D.input.slice(0,-1);else if(k==='ok'){const r=enterKeep(+(D.input||0));if(r.err){toast(r.err);D.input='';}}
  else if(D.input.length<3)D.input=(D.input+k).replace(/^0+(?=\d)/,'');
  const d=$('rd-disp');if(d)d.textContent=D.input||'-';}
}

/* ---------- Einstieg: Startseite, Link aus der Push-Meldung, Wiederaufnahme ---------- */
function homeLink(){const links=document.querySelector('#view-home .home-links');if(!links||$('rd-home'))return;const a=document.createElement('button');a.type='button';a.id='rd-home';
 a.innerHTML='<span class="club-icon" aria-hidden="true">⚔</span><strong>Fernduell</strong><span>Live gegen ein anderes Board</span>';a.onclick=open;links.append(a);}
function fromHash(){const m=/^#fernduell=(\d{4})$/.exec(location.hash);if(!m)return;history.replaceState(null,'',location.pathname+location.search);
 const go=()=>{if(!client()){setTimeout(go,700);return;}open();if(!D||D.code!==m[1]||D.host)join(m[1],false,null);render();};setTimeout(go,800);}
function resume(){if(/^#fernduell=/.test(location.hash))return;try{const l=JSON.parse(localStorage.getItem('dartpro.duel.last')||'null');if(l&&Date.now()-l.at<3*3600*1000&&!D){const go=()=>{if(!client()){setTimeout(go,800);return;}join(l.code,l.host,l.cfg);};go();}}catch(_){}}
setTimeout(homeLink,1500);setInterval(homeLink,5000);
fromHash();window.addEventListener('hashchange',fromHash);resume();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app&&!app.hidden&&!D)close();});
window.dpRemoteDuel={open,close,join,leave,enter:enterKeep,visit,fresh,state:()=>D,camera,invite};
})();

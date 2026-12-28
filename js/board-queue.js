/* DartPro 0.76 – Board-Warteschlange: wer spielt gerade, wer ist als Nächstes dran – pro Board.
   Dazu ein persönlicher Hinweis ("Du bist als Nächstes an Board 2") mit Vibration, sobald man auf Platz 1 rückt.
   Nur Anzeige, keine Datenänderung. Die Server-Push beim Aufruf (push.js) bleibt unverändert. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const core=()=>window.dartTournamentCore;
const list=()=>typeof tournamentMatches!=='undefined'&&Array.isArray(tournamentMatches)?tournamentMatches:[];
const me=()=>window.dartAuth?.playerId!=null?String(window.dartAuth.playerId):null;
const pname=p=>p?.name||'?';
let box=null,lastSig='',lastNear='';
function mount(){if(box?.isConnected)return box;const ov=$('tournamentBoardOverview');if(!ov)return null;box=document.createElement('section');box.id='bq-box';box.className='bq-box';box.hidden=true;ov.after(box);return box;}
function queue(){
 const C=core(),open=list().filter(m=>!m.isFinished&&m.p1&&m.p2);if(!C||!open.length)return [];
 const boards=new Map();
 for(const m of open){const b=Number(m.board)||0;if(!boards.has(b))boards.set(b,[]);boards.get(b).push(m);}
 return [...boards.entries()].sort((a,b)=>a[0]-b[0]).map(([board,ms])=>{
  const live=ms.find(C.active)||null;const rest=ms.filter(m=>m!==live);
  return {board,live,next:rest};});}
function involves(m,id){return id&&m&&(String(m.p1?.id)===id||String(m.p2?.id)===id);}
function mine(q,id){if(!id)return null;
 for(const b of q){if(involves(b.live,id))return {board:b.board,pos:0,match:b.live};const i=b.next.findIndex(m=>involves(m,id));if(i>=0)return {board:b.board,pos:i+(b.live?1:0),match:b.next[i],ahead:i+(b.live?1:0)};}
 return null;}
function opp(m,id){return String(m.p1?.id)===id?m.p2:m.p1;}
function render(){
 const el=mount();if(!el)return;const q=queue(),id=me();
 const sig=JSON.stringify(q.map(b=>[b.board,b.live?.id,b.live?.p1Legs,b.live?.p2Legs,b.next.map(m=>m.id)]))+'|'+id;
 if(sig===lastSig)return;lastSig=sig;
 if(!q.length){el.hidden=true;el.innerHTML='';return;}
 const my=mine(q,id);
 let head='';
 if(my){const o=opp(my.match,id);
  head=my.pos===0&&my.match!==q.find(b=>b.board===my.board)?.live?`<div class="bq-me now"><b>🎯 Jetzt bist du dran – ab ans Board ${my.board}!</b><span>Gegen ${esc(pname(o))}</span></div>`:my.pos===0?`<div class="bq-me now"><b>🎯 Du spielst jetzt</b><span>Board ${my.board} gegen ${esc(pname(o))}</span></div>`
   :my.pos===1?`<div class="bq-me next"><b>⏭️ Du bist als Nächstes dran</b><span>Board ${my.board} gegen ${esc(pname(o))} – schon mal einwerfen!</span></div>`
   :`<div class="bq-me wait"><b>⏳ Noch ${my.pos} ${my.pos===1?'Spiel':'Spiele'} vor dir</b><span>Board ${my.board} gegen ${esc(pname(o))}</span></div>`;}
 el.innerHTML=`<h4 class="bq-title">Warteschlange</h4>${head}<div class="bq-grid">${q.map(b=>`<article class="bq-board"><header>Board ${b.board||'?'}</header>
  ${b.live?`<div class="bq-row live${involves(b.live,id)?' me':''}"><i>läuft</i><span>${esc(pname(b.live.p1))} <em>${Number(b.live.p1Legs)||0}:${Number(b.live.p2Legs)||0}</em> ${esc(pname(b.live.p2))}</span></div>`:''}
  ${b.next.slice(0,3).map((m,i)=>`<div class="bq-row${involves(m,id)?' me':''}"><i>${i===0&&!b.live?'bereit':(i+(b.live?1:0))+'.'}</i><span>${esc(pname(m.p1))} – ${esc(pname(m.p2))}</span></div>`).join('')}
  ${b.next.length>3?`<div class="bq-more">+ ${b.next.length-3} weitere</div>`:''}</article>`).join('')}</div>`;
 el.hidden=false;
 // persönlicher Hinweis, einmal pro Partie
 const near=my&&my.pos===1?String(my.match.id):'';
 if(near&&near!==lastNear){try{navigator.vibrate?.([120,80,120]);}catch(_){}
  const t=`Gleich bist du dran: Board ${my.board} gegen ${pname(opp(my.match,id))}`;
  if(window.dpBarToast)window.dpBarToast(t,'🎯');}
 lastNear=near;}
window.dpBoardQueue={queue,mine,render};
setInterval(()=>{if(!document.hidden)render();},2500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
setTimeout(render,1500);
})();

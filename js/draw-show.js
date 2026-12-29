/* 0.77: Turnier-Auslosung als Show am TV.
   Sobald ein neues Turnier ausgelost ist, zieht der TV die Spieler wie aus einer Lostrommel
   und verteilt sie auf die Boards – mit Caller-Namen. Am Handy: „🎰 Auslosung am TV zeigen“. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SEEN='dartpro.drawshow.seen.v1';
const seen=()=>{try{return JSON.parse(localStorage.getItem(SEEN)||'[]');}catch(_){return [];}};
const mark=k=>{try{localStorage.setItem(SEEN,JSON.stringify([k,...seen().filter(x=>x!==k)].slice(0,20)));}catch(_){}};
function matches(){const CT=window.dpCastTour;if(CT&&Array.isArray(CT.matches))return CT.matches;try{return Array.isArray(tournamentMatches)?tournamentMatches:[];}catch(_){return [];}}
function runOf(id){id=String(id||'');let m=/^(gp_\d+|rr_\d+)/.exec(id);if(m)return m[1];m=/^m_b\d+_(\d+)_/.exec(id);if(m)return 'm_'+m[1];m=/^(t\d+)_r\d+_/.exec(id);return m?m[1]:'';}
function runKey(list){const ks=[...new Set(list.map(m=>runOf(m.id)).filter(Boolean))];return ks.length===1?ks[0]:'';}
function fresh(list){return list.length&&list.every(m=>!m.isFinished&&!m.board_started&&!(+m.p1Darts||+m.p2Darts||+m.p1Legs||+m.p2Legs));}
function firstPhase(list){
 const gp=list.filter(m=>/^gp_\d+_p1_/.test(m.id));if(gp.length)return gp;
 const r1=list.filter(m=>/^rr_\d+_r1_/.test(m.id));if(r1.length)return r1;return list;}
/* Bretter mit ihren Spielern in Auslosungs-Reihenfolge */
function plan(list){
 const ph=firstPhase(list);const boards=new Map();
 for(const m of ph){const b=Number(m.board)||1;if(!boards.has(b))boards.set(b,{board:b,players:[],first:null});const B=boards.get(b);
  for(const p of [m.p1,m.p2])if(p&&p.id!=null&&!B.players.some(x=>String(x.id)===String(p.id)))B.players.push({id:p.id,name:p.name||'Spieler'});
  if(!B.first)B.first=m;}
 return [...boards.values()].sort((a,b)=>a.board-b.board);
}
function tvVisible(){const v=$('view-tv');return !!(v&&v.style.display!=='none'&&v.offsetParent!==null);}
function caller(keys,crowd){try{const C=window.dartCaller;if(C&&C.active&&C.active())C.say(keys.filter(Boolean),crowd);}catch(_){}}
function nameKey(p){try{const C=window.dartCaller;const man=C&&C.manifest&&C.manifest();if(!man)return null;if(man.files['name_'+p.id])return 'name_'+p.id;const n=String(p.name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');const k=man.names&&man.names[n];return k&&man.files[k]?k:null;}catch(_){return null;}}

/* ---------- Show ---------- */
const box=document.createElement('div');box.id='ds-show';box.className='ds-show';box.hidden=true;document.body.append(box);
let run=null;
function stop(){if(run){run.cancel=true;clearInterval(run.spin);clearTimeout(run.t);run.wake&&run.wake();}run=null;box.hidden=true;box.innerHTML='';document.body.classList.remove('ds-on');}
async function play(list,opts={}){
 stop();const P=plan(list||matches());if(!P.length)return false;
 const key=runKey(list||matches());if(key)mark(key);
 const all=P.flatMap(b=>b.players);
 // Reihenfolge der Ziehung: Brett für Brett abwechselnd (1,2,3,1,2,3 …)
 const order=[];const max=Math.max(...P.map(b=>b.players.length));
 for(let i=0;i<max;i++)for(const b of P)if(b.players[i])order.push({b:b.board,p:b.players[i]});
 const per=Math.max(650,Math.min(1700,Math.round(26000/Math.max(1,order.length))));
 box.innerHTML=`<div class="ds-wrap"><div class="ds-top"><h2>🎰 Die Auslosung</h2><button type="button" class="ds-skip" data-ds="skip">⏩ Überspringen</button><button type="button" class="ds-close" data-ds="close">✕</button></div>
 <div class="ds-drum"><div class="ds-ball" id="ds-ball">?</div><div class="ds-sub" id="ds-sub">${all.length} Spieler · ${P.length} ${P.length===1?'Board':'Boards'}</div></div>
 <div class="ds-boards" style="--n:${P.length}">${P.map(b=>`<section class="ds-board" data-b="${b.board}"><h3>Board ${b.board}</h3><ol></ol></section>`).join('')}</div>
 <div class="ds-first" id="ds-first" hidden></div></div>`;
 box.hidden=false;document.body.classList.add('ds-on');
 const R=run={cancel:false,skip:false,spin:0,t:0};
 const wait=ms=>new Promise(r=>{R.wake=r;R.t=setTimeout(r,R.skip?0:ms);});
 caller(['w_letsplay']);await wait(1400);
 const ball=$('ds-ball'),sub=$('ds-sub');
 const left=all.slice();
 for(const [i,o] of order.entries()){
  if(R.cancel)return true;
  const n=box.querySelector(`.ds-board[data-b="${o.b}"]`);
  if(!R.skip){
   ball.classList.add('spin');sub.textContent=`Los ${i+1} von ${order.length} · für Board ${o.b}`;
   let k=0;R.spin=setInterval(()=>{ball.textContent=left[(k++*7+i)%left.length].name;},70);
   await wait(per*0.62);clearInterval(R.spin);
  }
  ball.classList.remove('spin');ball.textContent=o.p.name;ball.classList.remove('hit');void ball.offsetWidth;ball.classList.add('hit');
  left.splice(left.findIndex(x=>String(x.id)===String(o.p.id)),1);if(!left.length)left.push(o.p);
  const li=document.createElement('li');li.textContent=o.p.name;li.className='ds-in';n.querySelector('ol').append(li);n.classList.add('ds-flash');setTimeout(()=>n.classList.remove('ds-flash'),500);
  if(!R.skip)caller([nameKey(o.p)]);
  await wait(per*0.38);
 }
 if(R.cancel)return true;
 ball.textContent='🎯';sub.textContent='Die Auslosung ist komplett!';const sk=box.querySelector('.ds-skip');if(sk)sk.hidden=true;
 const f=$('ds-first');
 f.innerHTML=`<h3>Die ersten Partien</h3><div class="ds-pairs">${P.filter(b=>b.first).map(b=>`<div class="ds-pair"><span class="ds-bn">Board ${b.board}</span><b>${esc(b.first.p1?.name)}</b><i>gegen</i><b>${esc(b.first.p2?.name)}</b></div>`).join('')}</div><p class="ds-go">GAME ON!</p>`;
 f.hidden=false;caller(['game_on'],{key:'crowd_cheer',level:.5,delay:.6,sec:2.4});
 R.t=setTimeout(()=>{if(run===R&&!opts.keep)stop();},opts.hold||16000);
 return true;
}
box.addEventListener('click',e=>{const a=e.target.closest('[data-ds]')?.dataset.ds;if(a==='close')stop();if(a==='skip'&&run){run.skip=true;clearTimeout(run.t);clearInterval(run.spin);run.wake&&run.wake();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)stop();});

/* ---------- Automatisch am TV, wenn neu ausgelost wurde ---------- */
let lastKey=null;
function watch(){
 if(!tvVisible())return;
 const list=matches();const key=runKey(list);
 if(key&&key!==lastKey&&fresh(list)&&!seen().includes(key)&&box.hidden){lastKey=key;play(list);return;}
 if(key)lastKey=key;
}
setInterval(watch,1500);

/* ---------- Fernsteuerung: Handy → TV (Supabase-Realtime-Broadcast, keine Daten in der DB) ---------- */
let ch=null;
function channel(){if(ch)return ch;try{const sb=window.supabaseClient||(typeof supabaseClient!=='undefined'?supabaseClient:null);if(!sb||!sb.channel)return null;
 ch=sb.channel('dartpro-drawshow',{config:{broadcast:{self:false}}});
 ch.on('broadcast',{event:'play'},({payload})=>{if(!tvVisible())return;const list=matches();if(!payload||!payload.run||payload.run===runKey(list))play(list);});
 ch.subscribe();}catch(_){ch=null;}return ch;}
setTimeout(channel,2500);
async function remote(){const c=channel();const key=runKey(matches());
 if(!c){alert('Keine Verbindung zum Server.');return false;}
 try{await c.send({type:'broadcast',event:'play',payload:{run:key}});}catch(_){}
 try{window.dpCast?.state?.ch&&window.dpCast.state.ch.send({type:'broadcast',event:'drawshow',payload:{run:key}});}catch(_){}
 return true;}

/* ---------- Knöpfe ---------- */
function mount(){
 const bar=document.querySelector('#view-tv .tv-controls');
 if(bar&&!$('ds-tv-btn')){const b=document.createElement('button');b.type='button';b.id='ds-tv-btn';b.className='btn-sm btn-secondary';b.textContent='🎰 Auslosung';b.onclick=()=>{if(!play())alert('Es ist noch kein Turnier ausgelost.');};bar.append(b);}
 const g=$('view-groups');
 if(g&&!$('ds-phone')){const d=document.createElement('div');d.id='ds-phone';d.className='ds-phone';d.hidden=true;
  d.innerHTML=`<button type="button" class="ds-phone-tv">🎰 Auslosung am TV zeigen</button><button type="button" class="ds-phone-me">Hier ansehen</button>`;
  d.querySelector('.ds-phone-tv').onclick=async e=>{const b=e.currentTarget;if(await remote()){const t=b.textContent;b.textContent='✓ An den TV geschickt';setTimeout(()=>b.textContent=t,2500);}};
  d.querySelector('.ds-phone-me').onclick=()=>play();
  g.prepend(d);}
 const d=$('ds-phone');if(d){const on=matches().length>0&&!!runKey(matches());if(d.hidden===on)d.hidden=!on;}
}
setInterval(mount,1500);mount();
window.dpDrawShow={play,stop,plan,runKey,fresh,remote,watch};
})();

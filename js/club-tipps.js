/* DartPro 0.73 – Tippspiel, Coin-Wetten, Kopfgeld, Highlight-Reel und Bestmarken-Alarm.
   Handy: Startseiten-Karte „Tippspiel“ für Spiele, die noch nicht begonnen haben. Zuschauer tippen kostenlos
   (richtiger Tipp: +10 Coins, +10 XP); Spieler setzen 10–100 Coins auf sich selbst, der Sieger bekommt den
   gedeckten Einsatz des Gegners. Kein Echtgeld – nur Dart-Coins.
   TV: Tippquote und Einsätze an Boards vor dem ersten Dart, Kopfgeld-Banner, Bestmarken-Alarm mit Caller,
   Highlight-Reel am Abendende (automatisch, wenn alle Spiele fertig sind, oder per Knopf). */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const member=()=>typeof isMember!=='undefined'&&isMember&&window.dartAuth?.playerId!=null;
const me=()=>window.dartAuth?.playerId!=null?Number(window.dartAuth.playerId):null;
const all=()=>{try{return Array.isArray(tournamentMatches)?tournamentMatches:[];}catch(_){return [];}};
const fresh=m=>m&&!m.isFinished&&!m.board_started&&(Number(m.p1Darts)||0)+(Number(m.p2Darts)||0)+(Number(m.p1Legs)||0)+(Number(m.p2Legs)||0)===0&&m.p1?.id!=null&&m.p2?.id!=null;
const tvOn=()=>{const v=$('view-tv');return v&&v.style.display!=='none';};
const f1=v=>v==null?'–':Number(v).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});
async function rpc(fn,args){const {data,error}=await supabaseClient.rpc(fn,args);if(error)throw new Error(error.message);return data;}

// ---------- Daten ----------
let counts=new Map(),mine=new Map(),bounty=null,countsAt=0,mineAt=0,bountyAt=0;
async function refresh(force){
 const open=all().filter(m=>!m.isFinished).slice(0,40);
 if(open.length&&(force||Date.now()-countsAt>8000)){countsAt=Date.now();try{const c=await rpc('dart_tip',{action:'counts',payload:{ids:open.map(m=>m.id)}});counts=new Map((c||[]).map(x=>[x.id,x]));}catch(_){}}
 if(member()&&(force||Date.now()-mineAt>30000)){mineAt=Date.now();try{const t=await rpc('dart_tip',{action:'mine',payload:{}});mine=new Map((t||[]).map(x=>[x.id,x]));}catch(_){}}
 if(force||Date.now()-bountyAt>120000){bountyAt=Date.now();try{bounty=await rpc('dart_bounty',{});}catch(_){}}
}
function share(m){const c=counts.get(m.id);if(!c)return null;const t=c.n1+c.n2;return {...c,t,p1:t?Math.round(c.n1/t*100):50,p2:t?100-Math.round(c.n1/t*100):50};}

// ---------- Startseite: Tippspiel ----------
const card=document.createElement('section');card.className='home-tipps';card.hidden=true;card.setAttribute('aria-label','Tippspiel');
function mount(){if(card.isConnected)return;const r=document.querySelector('.home-live')||document.querySelector('.home-season');const links=$('homeMatch')?.parentElement?.querySelector('.home-links');if(r)r.after(card);else links?.before(card);}
let key='',msg='';
function renderCard(){
 mount();
 const open=all().filter(fresh).sort((a,b)=>Number(a.board)-Number(b.board)).slice(0,6);
 const b=bounty&&bounty.player?bounty:null;
 if(!open.length&&!b){card.hidden=true;key='';return;}
 const k=JSON.stringify([open.map(m=>[m.id,share(m),mine.get(m.id)]),b&&[b.player,b.coins],msg,member()]);if(k===key)return;key=k;
 card.hidden=false;
 const row=m=>{const s=share(m),t=mine.get(m.id),self=me()!=null&&(m.p1.id===me()||m.p2.id===me());
  const btn=(side)=>{const p=m['p'+side],on=t&&Number(t.pick)===Number(p.id);return `<button type="button" class="tt-pick${on?' on':''}" data-tt="pick" data-id="${esc(m.id)}" data-pick="${p.id}"${self||!member()?' disabled':''}><b>${esc(p.name)}</b>${s?`<small>${s['p'+side]} %</small>`:''}</button>`;};
  const bet=self?`<div class="tt-bet"><span>💰 Setz auf dich:</span>${[10,25,50,100].map(v=>`<button type="button" class="${t&&t.stake===v?'on':''}" data-tt="bet" data-id="${esc(m.id)}" data-v="${v}">${v}</button>`).join('')}${t?.stake?`<em>Gesetzt: ${t.stake} Coins</em>`:''}</div>`:'';
  return `<div class="tt-row"><div class="tt-h"><span>Board ${esc(m.board)}</span>${s&&s.t?`<small>${s.t} Tipp${s.t===1?'':'s'}</small>`:''}${s&&(s.bet1||s.bet2)?`<small>💰 Pott ${Math.min(s.bet1||0,s.bet2||0)*2||'offen'}</small>`:''}</div><div class="tt-picks">${btn(1)}<i>vs</i>${btn(2)}</div>${s&&s.t?`<div class="tt-bar"><i style="width:${s.p1}%"></i></div>`:''}${bet}</div>`;};
 card.innerHTML=`<div class="rv-head"><small>🔮 Tippspiel</small><span>${member()?'Richtiger Tipp: +10 Coins':'Zum Tippen anmelden'}</span></div>
 ${b?`<div class="tt-bounty"><span>🎯</span><div><b>Kopfgeld auf ${esc(b.name)}: ${b.coins} Coins</b><small>${b.wins} Siege aus ${b.games} Spielen in 30 Tagen${b.streak>=2?' · '+b.streak+' Siege in Serie':''}. Wer ihn schlägt, kassiert.</small></div></div>`:''}
 ${open.length?open.map(row).join(''):'<p class="vm-empty">Gerade keine offenen Spiele zum Tippen.</p>'}
 ${msg?`<p class="tt-msg">${esc(msg)}</p>`:''}
 <p class="vm-rules">Tipps und Einsätze gehen bis zum ersten Dart. Einsätze nur auf dich selbst; gewertet wird der kleinere der beiden Einsätze. Nur Dart-Coins, kein Echtgeld.</p>`;
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-tt]');if(!b)return;
 if(b.dataset.tt==='reel'){reel(true);return;}
 if(b.dataset.tt==='reelclose'){closeReel();return;}
 if(!member())return;
 const m=all().find(x=>String(x.id)===b.dataset.id);if(!m)return;
 b.disabled=true;
 try{
  const payload=b.dataset.tt==='bet'?{match_id:m.id,pick:me(),stake:Number(b.dataset.v)}:{match_id:m.id,pick:Number(b.dataset.pick)};
  const r=await rpc('dart_tip',{action:'place',payload});
  mine.set(m.id,{id:m.id,pick:r.pick,stake:r.stake});msg=r.stake?`💰 ${r.stake} Coins auf dich gesetzt. Viel Erfolg!`:`✅ Tipp gespeichert.`;
  window.dartRewards?.refresh?.();
 }catch(err){msg=err.message;}
 b.disabled=false;key='';await refresh(true);renderCard();
});

// ---------- TV: Tippquote, Einsätze, Kopfgeld ----------
function tvStrips(){
 if(!tvOn())return;
 for(const el of document.querySelectorAll('#club-tv-boards .club-tv-board[data-dg-board]')){
  const board=Number(el.dataset.dgBoard),list=all().filter(m=>Number(m.board)===board),m=window.dartTournamentCore?.next?.(list)||null;
  const old=el.querySelector('.tt-tv');const s=m&&!m.isFinished?share(m):null;
  const hunted=bounty&&m&&!m.isFinished&&(m.p1?.id===bounty.player||m.p2?.id===bounty.player);
  if(!s||(!s.t&&!s.bet1&&!s.bet2&&!hunted)){old?.remove();continue;}
  const lead=s.t?(s.p1>=s.p2?{n:m.p1.name,p:s.p1}:{n:m.p2.name,p:s.p2}):null;
  const html=`${lead?`<span class="tt-tv-q"><b>${lead.p} %</b> tippen auf ${esc(lead.n)}</span><span class="tt-tv-bar"><i style="width:${s.p1}%"></i></span>`:''}${s.bet1&&s.bet2?`<span>💰 Wette: ${Math.min(s.bet1,s.bet2)} Coins pro Spieler</span>`:s.bet1||s.bet2?`<span>💰 ${esc(s.bet1?m.p1.name:m.p2.name)} setzt ${s.bet1||s.bet2} Coins</span>`:''}${hunted?`<span class="tt-tv-hunt">🎯 Kopfgeld ${bounty.coins} Coins auf ${esc(bounty.name)}</span>`:''}`;
  if(old&&old.innerHTML===html)continue;
  const d=old||document.createElement('div');d.className='tt-tv';d.innerHTML=html;
  if(!old)(el.querySelector('.rv-tv')||el.querySelector('.club-tv-players')||el).after(d);
 }
}

// ---------- TV: Abend-Daten, Bestmarken-Alarm, Kopfgeld kassiert ----------
let evening=null,eveningAt=0;const seen=new Set(JSON.parse(sessionStorage.getItem('dp-tv-seen')||'[]'));let firstEvening=true;
async function loadEvening(force){if(!force&&Date.now()-eveningAt<40000)return evening;eveningAt=Date.now();try{evening=await rpc('dart_tv_evening',{});}catch(_){}return evening;}
const CL='caller/tyler/';
const fx=()=>window.dartFx;
function say(file){return fx()?.loadFile?new Promise(res=>{try{const a=new Audio(CL+file);a.volume=1;a.onended=res;a.onerror=res;a.play().catch(res);setTimeout(res,6000);}catch(_){res();}}):Promise.resolve();}
function nameClip(id){return id!=null?say('name_'+id+'.mp3'):Promise.resolve();}
const bannerQ=[];let bannerBusy=false;
function banner(html,cls,audio){bannerQ.push({html,cls,audio});if(!bannerBusy)nextBanner();}
async function nextBanner(){
 const b=bannerQ.shift();if(!b){bannerBusy=false;return;}bannerBusy=true;
 let el=$('tt-banner');if(!el){el=document.createElement('div');el.id='tt-banner';document.body.append(el);}
 el.className='show '+(b.cls||'');el.innerHTML=b.html;
 try{fx()?.effect?.('cheer_gold');}catch(_){}
 try{await b.audio?.();}catch(_){}
 await new Promise(r=>setTimeout(r,6500));
 el.className='';await new Promise(r=>setTimeout(r,600));nextBanner();
}
async function watchEvening(){
 if(!tvOn()||document.hidden)return;
 const ev=await loadEvening();if(!ev)return;
 const items=[...(ev.marks||[]).map(m=>({k:'m:'+m.match+':'+m.player+':'+m.kind,m})),...(ev.bounty||[]).map(b=>({k:'b:'+b.at+':'+b.hunter,b}))];
 for(const it of items){
  if(seen.has(it.k))continue;seen.add(it.k);
  if(firstEvening&&!sessionStorage.getItem('dp-tv-seen'))continue; // beim ersten Laden nur merken, nicht nachholen
  if(it.m){const m=it.m;banner(`<span class="tt-b-ic">🏅</span><div><small>Neue persönliche Bestmarke</small><b>${esc(m.name)}</b><em>${m.kind==='avg'?'Average '+f1(m.value)+' <s>bisher '+f1(m.prev)+'</s>':'Checkout '+m.value+' <s>bisher '+(m.prev||'–')+'</s>'}</em></div>`,'pb',async()=>{await say('hl_pb.mp3');await nameClip(m.player);});}
  else{const b=it.b;banner(`<span class="tt-b-ic">🎯</span><div><small>Kopfgeld kassiert</small><b>${esc(b.hunter)}</b><em>schlägt ${esc(b.target)} · +${b.coins} Coins</em></div>`,'bounty',()=>say('hl_bounty.mp3'));}
 }
 firstEvening=false;sessionStorage.setItem('dp-tv-seen',JSON.stringify([...seen].slice(-200)));
 autoReel(ev);
}

// ---------- Highlight-Reel ----------
const reelBox=document.createElement('div');reelBox.id='tt-reel';reelBox.hidden=true;document.body.append(reelBox);
let reelRun=0;
function closeReel(){reelRun++;reelBox.hidden=true;reelBox.innerHTML='';try{fx()?.stopMusic?.();}catch(_){}}
function autoReel(ev){
 const list=all();if(!list.length||list.some(m=>!m.isFinished)||list.filter(m=>m.isFinished).length<3||!ev?.games)return;
 const k='dp-reel-'+(ev.since||'').slice(0,10);if(localStorage.getItem(k))return;localStorage.setItem(k,'1');
 setTimeout(()=>reel(false),4000);
}
async function reel(force){
 const ev=await loadEvening(true);
 if(!ev||!ev.games){if(force)banner('<span class="tt-b-ic">🎬</span><div><small>Highlights</small><b>Heute noch keine fertigen Spiele</b></div>','');return;}
 const run=++reelRun,alive=()=>run===reelRun&&!reelBox.hidden;
 const fig=id=>window.dartRewards?.figure?.(id,'tt-fig')||'';
 const scenes=[{cls:'intro',html:`<img src="icons/club-logo.svg" alt="" class="tt-logo"><small>TV 1880 · Vereinsabend</small><h2>Highlights des Abends</h2><p>${ev.games} Spiele · ${ev.tons} Aufnahmen über 100</p>`,audio:()=>say('hl_intro.mp3')}];
 const m180=(ev.m180||[]);
 if(m180.length)scenes.push({cls:'max',html:`<small>Maximum!</small><h2>180</h2><div class="tt-list">${m180.map(x=>`<span>${fig(x.player)}<b>${esc(x.name)}</b><em>${x.n}×</em></span>`).join('')}</div>`,audio:()=>say('crowd_180.mp3')});
 const co=ev.top_checkout||ev.top_visit_checkout;
 if(co)scenes.push({cls:'co',html:`<small>Höchstes Checkout</small>${fig(co.player)}<h2>${co.value}</h2><p>${esc(co.name)}</p>`,audio:async()=>{await say('hl_checkout.mp3');await nameClip(co.player);}});
 if(ev.best_avg)scenes.push({cls:'avg',html:`<small>Bester Average</small>${fig(ev.best_avg.player)}<h2>${f1(ev.best_avg.value)}</h2><p>${esc(ev.best_avg.name)}</p>`,audio:()=>nameClip(ev.best_avg.player)});
 if(ev.closest)scenes.push({cls:'close',html:`<small>Knappstes Spiel</small><h2>${ev.closest.la}:${ev.closest.lb}</h2><p>${esc(ev.closest.a)} gegen ${esc(ev.closest.b)}</p>`,audio:()=>say('hl_closest.mp3')});
 if((ev.marks||[]).length)scenes.push({cls:'pb',html:`<small>Neue Bestmarken</small><div class="tt-list">${ev.marks.slice(0,6).map(x=>`<span>${fig(x.player)}<b>${esc(x.name)}</b><em>${x.kind==='avg'?'Ø '+f1(x.value):'Finish '+x.value}</em></span>`).join('')}</div>`,audio:()=>say('hl_pb.mp3')});
 if((ev.bounty||[]).length)scenes.push({cls:'bounty',html:`<small>Kopfgeld kassiert</small><div class="tt-list">${ev.bounty.map(x=>`<span><b>${esc(x.hunter)}</b><em>schlägt ${esc(x.target)} · +${x.coins}</em></span>`).join('')}</div>`,audio:()=>say('hl_bounty.mp3')});
 if(ev.potn)scenes.push({cls:'potn',html:`<small>Spieler des Abends</small>${fig(ev.potn.player)}<h2>${esc(ev.potn.name)}</h2><p>${ev.potn.wins} Siege aus ${ev.potn.games} Spielen · Ø ${f1(ev.potn.avg)}</p>`,audio:async()=>{await say('hl_potn.mp3');await nameClip(ev.potn.player);await say('crowd_match.mp3');}});
 reelBox.hidden=false;
 try{fx()?.playFile?.('wo_epic',{max:60,vol:.25});}catch(_){}
 for(let i=0;i<scenes.length&&alive();i++){
  const s=scenes[i];
  reelBox.innerHTML=`<div class="tt-scene ${s.cls}">${s.html}</div><div class="tt-reel-dots">${scenes.map((_,j)=>`<i class="${j===i?'on':j<i?'done':''}"></i>`).join('')}</div><button type="button" class="tt-reel-x" data-tt="reelclose" aria-label="Schließen">✕</button>`;
  if(s.cls==='max'||s.cls==='potn'){try{fx()?.effect?.('cheer_gold');}catch(_){}}
  const t0=Date.now();try{await s.audio?.();}catch(_){}
  await new Promise(r=>setTimeout(r,Math.max(2500,6500-(Date.now()-t0))));
 }
 if(alive())closeReel();
}
function addReelButton(){
 const tv=$('view-tv');if(tv&&!tv.querySelector('.tv-crest')){const c=document.createElement('img');c.className='tv-crest';c.src='/icons/club-logo.svg';c.alt='TV 1880';tv.prepend(c);}
 if(!tv||$('tvReelBtn'))return;
 const anchor=$('tvWalkonToggle');const b=document.createElement('button');b.id='tvReelBtn';b.type='button';b.className='btn-sm btn-secondary';b.dataset.tt='reel';b.textContent='🎬 Highlights';
 if(anchor)anchor.after(b);else (tv.querySelector('.club-tv-head,.tv-head,header')||tv).append(b);
}

// ---------- Takt ----------
const oldTV=window.dartRenderTV;if(typeof oldTV==='function')window.dartRenderTV=function(){oldTV.apply(this,arguments);try{tvStrips();}catch(_){}};
const tvBoards=$('club-tv-boards');if(tvBoards&&window.MutationObserver)new MutationObserver(()=>{try{tvStrips();}catch(_){}}).observe(tvBoards,{childList:true});
setInterval(async()=>{if(document.hidden)return;await refresh();try{renderCard();tvStrips();addReelButton();}catch(e){console.warn('Tippspiel:',e.message);}},5000);
setInterval(()=>{watchEvening().catch(()=>{});},20000);
setTimeout(()=>{refresh(true).then(()=>{renderCard();tvStrips();addReelButton();});},1500);
window.dartTipps={refresh,reel,counts:()=>counts,bounty:()=>bounty,evening:loadEvening};
})();

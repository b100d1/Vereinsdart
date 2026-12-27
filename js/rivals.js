/* DartPro 0.72 – Rivalen-Duell: direkter Vergleich zweier Spieler aus allen erfassten Turnierspielen.
   Startseite: „Dein Erzrivale“. Vollbild: Gegner wählen, Bilanz, Legs, Average, Serie, letzte Spiele.
   TV: „Das letzte Duell“ an Boards, deren Begegnung noch nicht begonnen hat. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const member=()=>typeof isMember!=='undefined'&&isMember&&window.dartAuth?.playerId!=null;
const nameOf=id=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(id))?.name)||'Spieler';
const fmtDay=t=>new Date(t).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'2-digit'});
let games=null,loadedAt=0,pending=null,failedAt=0;
function load(force){
 if(!window.dartResultsData)return Promise.resolve(null);
 if(!games&&!force&&!member()&&Date.now()-failedAt<300000)return Promise.resolve(null);
 if(!force&&games&&Date.now()-loadedAt<60000)return Promise.resolve(games);
 if(pending)return pending;
 pending=window.dartResultsData.load(force).then(g=>{games=g||[];loadedAt=Date.now();return games;},e=>{failedAt=Date.now();throw e;}).finally(()=>{pending=null;});
 return pending;
}
// Direktvergleich aus Sicht von a
function h2h(a,b,list=games||[]){
 a=Number(a);b=Number(b);
 const res={a,b,games:0,wins:0,losses:0,draws:0,legsFor:0,legsAgainst:0,scoreA:0,dartsA:0,scoreB:0,dartsB:0,coA:0,coB:0,last:[],streak:0,streakBy:null,lastGame:null};
 const mine=list.filter(g=>(g.a.id===a&&g.b.id===b)||(g.a.id===b&&g.b.id===a));
 for(const g of mine){
  const me=g.a.id===a?g.a:g.b,op=g.a.id===a?g.b:g.a;
  res.games++;res.legsFor+=me.won;res.legsAgainst+=op.won;
  res.scoreA+=me.score;res.dartsA+=me.darts;res.scoreB+=op.score;res.dartsB+=op.darts;
  res.coA=Math.max(res.coA,me.checkout||0);res.coB=Math.max(res.coB,op.checkout||0);
  const r=g.winner==null?'D':g.winner===a?'W':'L';
  if(r==='W')res.wins++;else if(r==='L')res.losses++;else res.draws++;
  res.last.push({r,at:g.at,legs:me.won+':'+op.won});
 }
 // Serie vom letzten Spiel rückwärts
 for(let i=res.last.length-1;i>=0;i--){const r=res.last[i].r;if(r==='D')break;if(res.streakBy==null)res.streakBy=r;if(r!==res.streakBy)break;res.streak++;}
 res.lastGame=res.last.at(-1)||null;res.last=res.last.slice(-5);
 return res;
}
const avg=(s,d)=>d?(3*s/d).toFixed(1):'–';
function opponents(id,list=games||[]){
 id=Number(id);const m=new Map();
 for(const g of list){if(g.a.id!==id&&g.b.id!==id)continue;const o=g.a.id===id?g.b.id:g.a.id;m.set(o,(m.get(o)||0)+1);}
 return [...m.entries()].sort((x,y)=>y[1]-x[1]).map(([o])=>h2h(id,o,list));
}
// Erzrivale: meiste Spiele, bei Gleichstand das knappste Duell
function nemesis(id,list){const all=opponents(id,list);all.sort((x,y)=>y.games-x.games||Math.abs(x.wins-x.losses)-Math.abs(y.wins-y.losses));return all[0]||null;}
function streakText(r,aName,bName){
 if(!r.streak)return r.games?'Letztes Spiel unentschieden':'';
 const who=r.streakBy==='W'?aName:bName;if(r.streak===1)return `${who} ${who==='Du'?'hast':'hat'} das letzte Duell gewonnen`;return `${who} ${who==='Du'?'hast':'hat'} die letzten ${r.streak} Partien gewonnen${r.streak>=3?' 🔥':''}`;
}
const chips=r=>r.last.map(x=>`<i class="rv-chip ${x.r}" title="${fmtDay(x.at)} · ${x.legs}">${x.r==='W'?'S':x.r==='L'?'N':'U'}</i>`).join('');

// ---------- Startseite ----------
const card=document.createElement('section');card.className='home-rival';card.hidden=true;card.setAttribute('aria-label','Dein Erzrivale');
function mountCard(){if(card.isConnected)return;const s=document.querySelector('.home-season');const links=$('homeMatch')?.parentElement?.querySelector('.home-links');if(s)s.after(card);else links?.before(card);}
let cardKey='';
function renderCard(){
 mountCard();if(!member()){card.hidden=true;cardKey='';return;}
 if(!games){load().then(g=>{if(g)renderCard();}).catch(()=>{});return;}
 const me=Number(window.dartAuth.playerId),r=nemesis(me);
 if(!r||r.games<2){card.hidden=true;return;}
 const key=JSON.stringify([r.b,r.games,r.wins,r.losses,r.streak,nameOf(me),nameOf(r.b)]);if(key===cardKey)return;cardKey=key;
 const myName=nameOf(me),op=nameOf(r.b),lead=r.wins>r.losses?'Du führst':r.wins<r.losses?op+' führt':'Ausgeglichen';
 card.hidden=false;
 card.innerHTML=`<div class="rv-head"><small>⚔️ Dein Erzrivale</small><span>${r.games} Duelle</span></div>
 <div class="rv-vs"><div class="rv-side me">${window.dartRewards?.figure?.(me,'rv-fig')||''}<b>${esc(myName)}</b></div>
 <div class="rv-score"><strong>${r.wins}<em>:</em>${r.losses}</strong><small>${esc(lead)}</small></div>
 <div class="rv-side">${window.dartRewards?.figure?.(r.b,'rv-fig')||''}<b>${esc(op)}</b></div></div>
 <p class="rv-line">${chips(r)} <span>${esc(streakText(r,'Du',op))}</span></p>
 <div class="vm-buttons"><button type="button" class="btn-sm btn-secondary" data-rv="open" data-op="${r.b}">⚔️ Alle Rivalen</button></div>`;
}

// ---------- Vollbild ----------
const box=document.createElement('div');box.id='rv-box';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Rivalen-Duell');document.body.append(box);
let pick={a:null,b:null};
function players(){return (typeof clubDatabase!=='undefined'?clubDatabase:[]).filter(p=>p&&p.id!=null).slice().sort((x,y)=>String(x.name).localeCompare(String(y.name),'de'));}
function sel(k,v){return `<select data-rv-pick="${k}" aria-label="${k==='a'?'Spieler':'Gegner'}">${players().map(p=>`<option value="${p.id}"${String(p.id)===String(v)?' selected':''}>${esc(p.name)}</option>`).join('')}</select>`;}
function bar(label,x,y,fmt=v=>v){const a=Number(x)||0,b=Number(y)||0,t=a+b||1;return `<div class="rv-bar"><span>${fmt(x)}</span><div><i style="width:${a/t*100}%"></i><i style="width:${b/t*100}%"></i></div><span>${fmt(y)}</span><small>${label}</small></div>`;}
function renderBox(){
 if(box.hidden)return;
 if(!games){box.innerHTML='<div class="rv-card"><p>Lade Spiele …</p></div>';return;}
 const a=pick.a,b=pick.b,r=a!=null&&b!=null&&String(a)!==String(b)?h2h(a,b):null,an=nameOf(a),bn=nameOf(b);
 const list=a!=null?opponents(a).slice(0,12):[];
 box.innerHTML=`<div class="rv-card"><div class="vm-top-bar"><div><small>⚔️ Rivalen-Duell</small><h2>Direkter Vergleich</h2><span>Alle erfassten Turnierspiele</span></div><button type="button" data-rv="close" aria-label="Schließen">✕</button></div>
 <div class="rv-picks">${sel('a',a)}<b>gegen</b>${sel('b',b)}</div>
 ${!r?'<p class="vm-empty">Wähle zwei verschiedene Spieler.</p>':!r.games?`<p class="vm-empty">${esc(an)} und ${esc(bn)} haben noch nie gegeneinander gespielt. Zeit für das erste Duell!</p>`:`
 <div class="rv-vs big"><div class="rv-side">${window.dartRewards?.figure?.(a,'rv-fig')||''}<b>${esc(an)}</b></div><div class="rv-score"><strong>${r.wins}<em>:</em>${r.losses}</strong><small>${r.games} Spiele${r.draws?' · '+r.draws+' Unentschieden':''}</small></div><div class="rv-side">${window.dartRewards?.figure?.(b,'rv-fig')||''}<b>${esc(bn)}</b></div></div>
 <p class="rv-line">${chips(r)} <span>${esc(streakText(r,an,bn))}</span></p>
 ${bar('Siege',r.wins,r.losses)}${bar('Legs',r.legsFor,r.legsAgainst)}${bar('Average im Duell',avg(r.scoreA,r.dartsA),avg(r.scoreB,r.dartsB))}${bar('Höchstes Checkout',r.coA||'–',r.coB||'–')}
 ${r.lastGame?`<p class="vm-rules">Letztes Duell am ${fmtDay(r.lastGame.at)}: ${esc(an)} ${r.lastGame.legs} ${esc(bn)}</p>`:''}`}
 ${list.length?`<h3 class="rv-sub">Alle Gegner von ${esc(an)}</h3><div class="rv-list">${list.map(o=>`<button type="button" class="rv-row${String(o.b)===String(b)?' on':''}" data-rv="op" data-op="${o.b}"><b>${esc(nameOf(o.b))}</b><span>${o.wins}:${o.losses}</span><small>${o.games} Sp.</small></button>`).join('')}</div>`:''}
 </div>`;
}
function open(op){pick.a=window.dartAuth?.playerId??players()[0]?.id??null;pick.b=op??(pick.a!=null&&games?nemesis(pick.a)?.b:null)??players().find(p=>String(p.id)!==String(pick.a))?.id??null;box.hidden=false;document.body.classList.add('vm-open');renderBox();load(true).then(()=>{if(op==null&&pick.a!=null)pick.b=nemesis(pick.a)?.b??pick.b;renderBox();}).catch(e=>{box.innerHTML=`<div class="rv-card"><p>${esc(e.message)}</p><button type="button" data-rv="close">Schließen</button></div>`;});}
function close(){box.hidden=true;document.body.classList.remove('vm-open');}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rv]');if(!b)return;const a=b.dataset.rv;
 if(a==='open')open(b.dataset.op!=null?Number(b.dataset.op):null);else if(a==='close')close();else if(a==='op'){pick.b=Number(b.dataset.op);renderBox();}});
box.addEventListener('change',e=>{const s=e.target.closest('[data-rv-pick]');if(!s)return;pick[s.dataset.rvPick]=Number(s.value);if(s.dataset.rvPick==='a')pick.b=nemesis(pick.a)?.b??pick.b;renderBox();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});

// ---------- TV: „Das letzte Duell“ ----------
function tvStrips(){
 const tv=$('view-tv');if(!tv||tv.style.display==='none'||typeof tournamentMatches==='undefined')return;
 if(!games){load().then(()=>{if(games)tvStrips();}).catch(()=>{});return;}
 for(const el of document.querySelectorAll('#club-tv-boards .club-tv-board[data-dg-board]')){
  const board=Number(el.dataset.dgBoard),list=tournamentMatches.filter(m=>Number(m.board)===board),m=window.dartTournamentCore?.next?.(list)||null;
  const old=el.querySelector('.rv-tv');
  const fresh=m&&!m.isFinished&&(Number(m.p1Darts)||0)+(Number(m.p2Darts)||0)===0;
  if(!fresh){old?.remove();continue;}
  const r=h2h(m.p1.id,m.p2.id),key=m.id+':'+r.games+':'+r.wins;
  if(old&&old.dataset.key===key)continue;
  const html=r.games?`<b>⚔️ Das letzte Duell</b> <span>Bilanz ${esc(m.p1.name)} <strong>${r.wins}:${r.losses}</strong> ${esc(m.p2.name)}</span>${r.lastGame?`<span>Zuletzt ${fmtDay(r.lastGame.at)}: ${r.lastGame.legs}</span>`:''}${r.streak>=2?`<span>${esc(streakText(r,m.p1.name,m.p2.name))}</span>`:''}`:'<b>⚔️ Premiere</b> <span>Das erste Duell dieser beiden!</span>';
  const s=old||document.createElement('div');s.className='rv-tv';s.dataset.key=key;s.innerHTML=html;
  if(!old)(el.querySelector('.club-tv-players')||el).after(s);
 }
}
const oldTV=window.dartRenderTV;if(typeof oldTV==='function')window.dartRenderTV=function(){oldTV.apply(this,arguments);try{tvStrips();}catch(_){}};
setInterval(()=>{if(document.hidden)return;try{renderCard();tvStrips();}catch(e){console.warn('Rivalen:',e.message);}},3000);
setTimeout(renderCard,800);
const boards=$('club-tv-boards');if(boards&&window.MutationObserver)new MutationObserver(()=>{try{tvStrips();}catch(_){}}).observe(boards,{childList:true});
window.dartRivals={load,h2h,nemesis,opponents,open,streakText,nameOf};
})();

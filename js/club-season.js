/* Vereinsmeisterschaft (0.71): Punktetabelle über die Saison, aus den erfassten Turnierspielen.
   Saison: die vom Admin angelegte Saison, in der heute liegt (sonst die zuletzt beendete, sonst das Kalenderjahr).
   Punkte je Spieltag (= Kalendertag mit Spielen, Berliner Zeit):
     Teilnahme +1 · je Sieg +3 · Unentschieden +1 · Tagessieger (meiste Siege, dann Legdifferenz, dann Average) +2.
   Tabelle: Punkte, Siege, Legdifferenz, Average. Pfeile zeigen die Veränderung seit dem letzten Spieltag.
   Anzeige: Startseite (Top 5 + eigener Platz), Vollbild-Tabelle (auch für den TV). Nur Mitglieder. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D=window.dartResultsData;if(!D)return;
const POINTS={play:1,win:3,draw:1,day:2};
const member=()=>{try{return !!(isMember||isAdmin);}catch(_){return false;}};
const nameOf=id=>{try{return (clubDatabase.find(p=>Number(p.id)===Number(id))||{}).name||'Ehemaliger Spieler';}catch(_){return 'Spieler';}};
const day=ms=>new Date(ms).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
const today=()=>day(Date.now());
const fmtDate=s=>{const [y,m,d]=s.split('-');return d+'.'+m+'.'+y;};
let seasons=[],data=null,loadedAt=0,busy=null;

async function loadSeasons(){try{const {data:rows,error}=await supabaseClient.from('dart_club_seasons').select('*');if(!error&&Array.isArray(rows))seasons=rows;}catch(_){}}
function pickSeason(){
 const t=today(),list=seasons.filter(s=>s.start_date&&s.end_date).sort((a,b)=>a.start_date<b.start_date?1:-1);
 const cur=list.find(s=>s.start_date<=t&&s.end_date>=t)||list.find(s=>s.end_date<t);
 if(cur)return {title:cur.title,start:cur.start_date,end:cur.end_date,running:cur.end_date>=t};
 const y=t.slice(0,4);return {title:'Saison '+y,start:y+'-01-01',end:y+'-12-31',running:true};
}
// Reine Rechnung: Spiele → Tabelle (auch für Tests nutzbar)
function table(games,until){
 const rows=new Map(),days=new Map();
 const row=id=>{if(!rows.has(id))rows.set(id,{id,pts:0,games:0,wins:0,draws:0,won:0,lost:0,darts:0,score:0,days:0,dayWins:0,best:0});return rows.get(id);};
 for(const g of games){if(until&&g.day>until)continue;if(!days.has(g.day))days.set(g.day,[]);days.get(g.day).push(g);}
 for(const [d,list] of [...days.entries()].sort()){
  const dayRows=new Map();
  for(const g of list)for(const [me,op] of [[g.a,g.b],[g.b,g.a]]){
   const r=row(me.id),win=me.won>op.won,draw=me.won===op.won;
   r.games++;r.won+=me.won;r.lost+=me.lost;r.darts+=me.darts;r.score+=me.score;r.best=Math.max(r.best,me.checkout||0);
   if(win){r.wins++;r.pts+=POINTS.win;}else if(draw){r.draws++;r.pts+=POINTS.draw;}
   if(!dayRows.has(me.id))dayRows.set(me.id,{id:me.id,wins:0,diff:0,darts:0,score:0});
   const dr=dayRows.get(me.id);dr.wins+=win?1:0;dr.diff+=me.won-me.lost;dr.darts+=me.darts;dr.score+=me.score;
  }
  for(const id of dayRows.keys()){const r=row(id);r.days++;r.pts+=POINTS.play;}
  const best=[...dayRows.values()].sort((a,b)=>b.wins-a.wins||b.diff-a.diff||(b.darts?b.score/b.darts:0)-(a.darts?a.score/a.darts:0))[0];
  if(best&&best.wins>0){const r=row(best.id);r.pts+=POINTS.day;r.dayWins++;}
 }
 const list=[...rows.values()].sort((a,b)=>b.pts-a.pts||b.wins-a.wins||(b.won-b.lost)-(a.won-a.lost)||(b.darts?b.score/b.darts:0)-(a.darts?a.score/a.darts:0));
 return {list,days:[...days.keys()].sort()};
}
async function load(force){
 if(!member())return null;if(busy)return busy;if(data&&!force&&Date.now()-loadedAt<60000)return data;
 busy=(async()=>{try{
  await loadSeasons();const s=pickSeason(),games=(await D.load(force)).map(g=>({...g,day:day(g.at)})).filter(g=>g.day>=s.start&&g.day<=s.end);
  const now=table(games),prevDay=now.days.length>1?now.days[now.days.length-2]:null,before=prevDay?table(games,prevDay):null;
  const prevRank=new Map((before?.list||[]).map((r,i)=>[r.id,i+1]));
  now.list.forEach((r,i)=>{r.rank=i+1;r.move=prevRank.has(r.id)?prevRank.get(r.id)-r.rank:null;r.name=nameOf(r.id);});
  data={season:s,...now,lastDay:now.days.at(-1)||null};loadedAt=Date.now();return data;
 }finally{busy=null;}})();return busy;
}
const mv=r=>r.move==null?'<i class="vm-mv new">neu</i>':r.move>0?`<i class="vm-mv up">▲${r.move}</i>`:r.move<0?`<i class="vm-mv down">▼${-r.move}</i>`:'<i class="vm-mv same">•</i>';
const avg=r=>r.darts?(3*r.score/r.darts).toFixed(1):'–';
const left=s=>{const ms=new Date(s.end+'T23:59:59').getTime()-Date.now();const d=Math.ceil(ms/864e5);return !s.running?'beendet':d<=1?'letzter Tag':'noch '+d+' Tage';};

// ---------- Startseite ----------
const home=document.createElement('section');home.className='home-season';home.hidden=true;home.setAttribute('aria-label','Vereinsmeisterschaft');
($('homeMatch')?.parentElement?.querySelector('.home-links')||null)?.before(home);
let homeKey='';
function renderHome(){
 if(!home.isConnected)return;if(!member()){home.hidden=true;homeKey='';return;}
 if(!data){load().then(renderHome).catch(()=>{});return;}
 const me=Number(window.dartAuth?.playerId),mine=data.list.find(r=>r.id===me),top=data.list.slice(0,5);
 const key=JSON.stringify([data.season,data.lastDay,top.map(r=>[r.id,r.pts,r.move]),mine?.rank,mine?.pts]);if(key===homeKey)return;homeKey=key;
 home.hidden=false;
 home.innerHTML=`<div class="vm-head"><div><small>🏆 Vereinsmeisterschaft</small><strong>${esc(data.season.title)}</strong></div><span>${data.days.length} Spieltag${data.days.length===1?'':'e'} · ${left(data.season)}</span></div>
  ${top.length?`<ol class="vm-top">${top.map(r=>`<li class="${r.id===me?'me':''}"><span class="vm-rk">${r.rank<=3?['🥇','🥈','🥉'][r.rank-1]:r.rank}</span><b>${esc(r.name)}</b>${mv(r)}<strong>${r.pts}<small> P</small></strong></li>`).join('')}</ol>`:'<p class="vm-empty">Noch keine Spiele in dieser Saison – der erste Spieltag entscheidet!</p>'}
  ${mine&&mine.rank>5?`<p class="vm-me">Du: <b>Platz ${mine.rank}</b> · ${mine.pts} Punkte ${mv(mine)} · Abstand zu Platz ${mine.rank-1}: ${data.list[mine.rank-2].pts-mine.pts} P</p>`:''}
  <div class="vm-buttons"><button type="button" class="btn-sm btn-secondary" data-vm="open">📊 Ganze Tabelle</button></div>`;
}

// ---------- Vollbild-Tabelle (Handy und TV) ----------
const box=document.createElement('div');box.id='vm-table';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Vereinsmeisterschaft Tabelle');document.body.append(box);
function renderBox(){
 if(box.hidden)return;if(!data){box.innerHTML='<div class="vm-card"><p>Lade …</p></div>';return;}
 const me=Number(window.dartAuth?.playerId);
 box.innerHTML=`<div class="vm-card"><div class="vm-top-bar"><div><small>🏆 Vereinsmeisterschaft</small><h2>${esc(data.season.title)}</h2><span>${fmtDate(data.season.start)} – ${fmtDate(data.season.end)} · ${data.days.length} Spieltage · ${left(data.season)}</span></div><button type="button" data-vm="tv" title="Vollbild">⛶</button><button type="button" data-vm="close" aria-label="Schließen">✕</button></div>
  ${data.list.length?`<div class="vm-scroll"><table class="vm-tbl"><thead><tr><th>#</th><th>Spieler</th><th>P</th><th>Sp</th><th>S</th><th>Legs</th><th>Ø</th><th title="Tagessiege">⭐</th></tr></thead><tbody>
  ${data.list.map((r,i)=>`<tr class="${r.id===me?'me':''} ${i<3?'pod p'+(i+1):''}" style="--i:${i}"><td>${r.rank<=3?['🥇','🥈','🥉'][r.rank-1]:r.rank} ${mv(r)}</td><td>${esc(r.name)}${window.dartRewards?.badge?.(r.id)||''}</td><td><b>${r.pts}</b></td><td>${r.games}</td><td>${r.wins}</td><td>${r.won}:${r.lost}</td><td>${avg(r)}</td><td>${r.dayWins||''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="vm-empty">Noch keine Spiele in dieser Saison.</p>'}
  <p class="vm-rules">Punkte je Spieltag: Teilnahme +${POINTS.play} · Sieg +${POINTS.win} · Unentschieden +${POINTS.draw} · Tagessieger +${POINTS.day}. Bei Gleichstand zählen Siege, Legdifferenz, Average.</p></div>`;
}
function open(){box.hidden=false;document.body.classList.add('vm-open');renderBox();load(true).then(()=>{renderBox();renderHome();}).catch(e=>{box.innerHTML=`<div class="vm-card"><p>${esc(e.message)}</p><button type="button" data-vm="close">Schließen</button></div>`;});}
function close(){box.hidden=true;document.body.classList.remove('vm-open');if(document.fullscreenElement===box)document.exitFullscreen().catch(()=>{});}
document.addEventListener('click',e=>{const b=e.target.closest('[data-vm]');if(!b)return;const a=b.dataset.vm;
 if(a==='open')open();else if(a==='close')close();else if(a==='tv'){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else box.requestFullscreen?.().catch(()=>{});}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});
// Knopf in der TV-Ansicht
function tvButton(){const c=$('view-tv')?.querySelector('.tv-controls');if(!c||$('vm-tv-btn'))return;const b=document.createElement('button');b.type='button';b.id='vm-tv-btn';b.className='btn-sm btn-secondary';b.textContent='🏆 Tabelle';b.dataset.vm='open';c.append(b);}
let was=null;
setInterval(()=>{tvButton();const m=member();if(m!==was){was=m;data=null;homeKey='';}if(!document.hidden){if(m&&Date.now()-loadedAt>120000)load(true).then(renderHome).catch(()=>{});else renderHome();}},3000);
tvButton();renderHome();
window.dartSeason={load,table,open,close,POINTS};
})();

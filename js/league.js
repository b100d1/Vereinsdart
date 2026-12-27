/* DartPro 0.73 – Vereinsliga mit Auf- und Abstieg.
   Zwei Ligen, Monatssaison. Gezählt werden alle Turnierspiele eines Spielers im Monat (Sieg 2, Remis 1 Punkt;
   dann Siegquote, Legdifferenz, Average). Am Monatsende steigen die letzten 2 der 1. Liga ab und die besten 2
   der 2. Liga (mit mindestens einem Spiel) auf. Start: Dezember 2026, Einteilung nach Elo-Wertung vor dem Start
   (für die 1. Liga mindestens 8 Spiele); neue Spieler beginnen in der 2. Liga. Testkonten zählen nicht.
   0.74c: Einteilung per Elo + Mindestspiele, Testkonten raus, Spieler ohne Monatsspiel grau markiert. Alles wird aus den Ergebnissen nachgerechnet – keine eigene Tabelle. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const member=()=>typeof isMember!=='undefined'&&isMember&&window.dartAuth?.playerId!=null;
const nameOf=id=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(id))?.name)||'Spieler';
const START='2026-12',MOVE=2,MAX1=8,MIN_SEED=8;
const isTest=id=>/^test\b/i.test(String(nameOf(id)).trim());
const namesKey=()=>typeof clubDatabase!=='undefined'&&clubDatabase?clubDatabase.length:0;
const mkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
const mname=k=>new Date(k+'-15').toLocaleDateString('de-DE',{month:'long',year:'numeric'});
const nextKey=k=>{const [y,m]=k.split('-').map(Number);return m===12?(y+1)+'-01':y+'-'+String(m+1).padStart(2,'0');};
let games=null,loadedAt=0,pending=null,failedAt=0,result=null,view=null;
function load(force){
 if(!window.dartResultsData)return Promise.resolve(null);
 if(!games&&!force&&!member()&&Date.now()-failedAt<300000)return Promise.resolve(null);
 if(!force&&games&&Date.now()-loadedAt<60000)return Promise.resolve(games);
 if(pending)return pending;
 pending=window.dartResultsData.load(force).then(g=>{games=g||[];loadedAt=Date.now();result=null;return games;},e=>{failedAt=Date.now();throw e;}).finally(()=>{pending=null;});
 return pending;
}
function table(ids,list){
 const row=new Map([...ids].map(id=>[id,{id,g:0,w:0,d:0,l:0,lf:0,la:0,s:0,dt:0}]));
 for(const g of list)for(const [me,op] of [[g.a,g.b],[g.b,g.a]]){const r=row.get(me.id);if(!r)continue;r.g++;r.lf+=me.won;r.la+=op.won;r.s+=me.score;r.dt+=me.darts;if(g.winner==null)r.d++;else if(g.winner===me.id)r.w++;else r.l++;}
 const rows=[...row.values()].map(r=>({...r,pts:r.w*2+r.d,q:r.g?r.w/r.g:0,avg:r.dt?3*r.s/r.dt:0}));
 rows.sort((a,b)=>(b.g>0)-(a.g>0)||b.pts-a.pts||b.q-a.q||(b.lf-b.la)-(a.lf-a.la)||b.avg-a.avg||String(nameOf(a.id)).localeCompare(nameOf(b.id),'de'));
 return rows;
}
function compute(){
 if(!games)return null;const nk=namesKey();if(result&&result.nk===nk)return result;
 const list=games.filter(g=>g.a&&g.b&&g.a.id!=null&&g.b.id!=null&&!isTest(g.a.id)&&!isTest(g.b.id)).slice().sort((x,y)=>new Date(x.at)-new Date(y.at));
 const before=list.filter(g=>mkey(g.at)<START);
 // Einteilung: Elo-Wertung vor dem Start (berücksichtigt die Gegnerstärke). In die 1. Liga nur mit mindestens
 // MIN_SEED Spielen in den 120 Tagen davor – sonst 2. Liga. Ohne Vorgeschichte: 2. Liga.
 const from=new Date(START+'-01')-120*864e5,recent=before.filter(g=>g.at>from);
 const cnt=new Map();for(const g of recent)for(const id of [g.a.id,g.b.id])cnt.set(id,(cnt.get(id)||0)+1);
 const el=window.dartResultsData.elo?window.dartResultsData.elo(before).rating:new Map();
 const all=[...new Set(before.flatMap(g=>[g.a.id,g.b.id]))];
 const ok=all.filter(id=>(cnt.get(id)||0)>=MIN_SEED).sort((a,b)=>(el.get(b)??1000)-(el.get(a)??1000));
 const n1=Math.min(MAX1,Math.ceil(all.length/2),ok.length);
 let L1=new Set(ok.slice(0,n1)),L2=new Set(all.filter(id=>!L1.has(id)));
 const now=mkey(Date.now()),months=[];
 for(let k=START;k<=now;k=nextKey(k)){
  const mg=list.filter(g=>mkey(g.at)===k);
  for(const g of mg)for(const id of [g.a.id,g.b.id])if(!L1.has(id)&&!L2.has(id))L2.add(id);
  const t1=table(L1,mg),t2=table(L2,mg),done=k<now;
  const cand=done?t2.filter(r=>r.g>0).slice(0,MOVE).map(r=>r.id):[],real=Math.min(cand.length,Math.max(0,t1.length-1),MOVE);
  const down=real?t1.slice(-real).map(r=>r.id):[],up=cand.slice(0,real);
  months.push({key:k,t1,t2,done,down,up,games:mg.length});
  for(const id of down){L1.delete(id);L2.add(id);}for(const id of up){L2.delete(id);L1.add(id);}
 }
 result={months,cur:months.at(-1),nk};return result;
}
function place(id){const r=compute();if(!r)return null;const c=r.cur;id=Number(id);let i=c.t1.findIndex(x=>x.id===id);if(i>=0)return {place:i+1,league:'1. Liga',of:c.t1.length,zone:i>=c.t1.length-MOVE?'down':null};i=c.t2.findIndex(x=>x.id===id);if(i>=0)return {place:i+1,league:'2. Liga',of:c.t2.length,zone:i<MOVE?'up':null};return null;}

// ---------- Startseite ----------
const card=document.createElement('section');card.className='home-league';card.hidden=true;card.setAttribute('aria-label','Vereinsliga');
function mount(){if(card.isConnected)return;const r=document.querySelector('.home-season');const links=$('homeMatch')?.parentElement?.querySelector('.home-links');if(r)r.before(card);else links?.before(card);}
let key='';
function renderCard(){
 mount();if(!member()){card.hidden=true;key='';return;}
 if(!games){load().then(g=>{if(g)renderCard();}).catch(()=>{});return;}
 const r=compute();if(!r||!r.cur){card.hidden=true;return;}
 const me=Number(window.dartAuth.playerId),p=place(me),c=r.cur,t=p?.league==='2. Liga'?c.t2:c.t1;
 const k=JSON.stringify([c.key,p,t.slice(0,4).map(x=>[x.id,x.pts,x.g,nameOf(x.id)])]);if(k===key)return;key=k;
 card.hidden=false;
 const end=new Date(new Date(nextKey(c.key)+'-01')-1),left=Math.max(0,Math.ceil((end-Date.now())/864e5));
 card.innerHTML=`<div class="rv-head"><small>🏆 Vereinsliga · ${esc(mname(c.key))}</small><span>noch ${left} ${left===1?'Tag':'Tage'}</span></div>
 ${p?`<div class="lg-me ${p.zone||''}"><b>${p.place}.</b><div><strong>${esc(p.league)}</strong><small>${p.zone==='up'?'⬆️ Aufstiegsplatz':p.zone==='down'?'⬇️ Abstiegsplatz':'Platz '+p.place+' von '+p.of}</small></div></div>`:'<p class="vm-empty">Dein erstes Spiel bringt dich in die 2. Liga.</p>'}
 <ol class="lg-mini">${t.slice(0,4).map((x,i)=>`<li class="${x.id===me?'me':''} ${x.g?'':'lg-idle'}"><span>${i+1}.</span><b>${esc(nameOf(x.id))}</b><em>${x.pts} P.</em><small>${x.g?x.w+'-'+x.d+'-'+x.l:'kein Spiel'}</small></li>`).join('')}</ol>
 <div class="vm-buttons"><button type="button" class="btn-sm btn-secondary" data-lg="open">🏆 Beide Ligen</button></div>`;
}

// ---------- Vollbild ----------
const box=document.createElement('div');box.id='lg-box';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Vereinsliga');document.body.append(box);
function tbl(rows,kind,m){
 const me=Number(window.dartAuth?.playerId);
 return `<table class="lg-tbl"><thead><tr><th>#</th><th>Spieler</th><th>Sp</th><th>S-U-N</th><th>Legs</th><th>Ø</th><th>P</th></tr></thead><tbody>${rows.map((r,i)=>{
  const zone=kind===1&&i>=rows.length-MOVE&&rows.length>MOVE?'down':kind===2&&i<MOVE?'up':'';const moved=m.done?(m.up.includes(r.id)?'⬆️':m.down.includes(r.id)?'⬇️':''):'';
  const idle=!r.g?`<small class="lg-idle-note">noch kein Spiel im ${esc(new Date(m.key+'-15').toLocaleDateString('de-DE',{month:'long'}))}</small>`:'';
  return `<tr class="${zone} ${r.id===me?'me':''} ${r.g?'':'lg-idle'}"><td>${i+1}</td><td>${window.dartRewards?.figure?.(r.id,'lg-fig')||''}<span class="lg-nm"><b>${esc(nameOf(r.id))}</b> ${moved}${idle}</span></td><td>${r.g}</td><td>${r.w}-${r.d}-${r.l}</td><td>${r.lf}:${r.la}</td><td>${r.avg?r.avg.toFixed(1).replace('.',','):'–'}</td><td><b>${r.pts}</b></td></tr>`;}).join('')}</tbody></table>`;
}
function renderBox(){
 if(box.hidden)return;
 const r=compute();if(!r){box.innerHTML='<div class="rv-card"><p>Lade Ergebnisse …</p></div>';return;}
 const m=r.months.find(x=>x.key===view)||r.cur;
 box.innerHTML=`<div class="rv-card lg-card"><div class="vm-top-bar"><div><small>🏆 Vereinsliga</small><h2>${esc(mname(m.key))}</h2><span>${m.done?'Abgeschlossen':'Läuft'} · ${m.games} Spiele</span></div><button type="button" data-lg="close" aria-label="Schließen">✕</button></div>
 <div class="lg-months">${r.months.map(x=>`<button type="button" data-lg="m" data-k="${x.key}" class="${x.key===m.key?'on':''}">${esc(new Date(x.key+'-15').toLocaleDateString('de-DE',{month:'short',year:'2-digit'}))}</button>`).join('')}</div>
 <h3 class="lg-h">1. Liga</h3>${tbl(m.t1,1,m)}<h3 class="lg-h">2. Liga</h3>${tbl(m.t2,2,m)}
 <p class="vm-rules">Monatssaison: Es zählen nur die Turnierspiele des laufenden Monats (Sieg 2, Remis 1 Punkt; danach Siegquote, Legdifferenz, Average) – jeden Monat startet die Tabelle bei 0. Wer im Monat noch nicht gespielt hat, steht grau mit 0 Punkten unten. Am Monatsende steigen die letzten ${MOVE} der 1. Liga ab und die besten ${MOVE} der 2. Liga (mit mindestens einem Spiel) auf. Start-Einteilung: Elo-Wertung vor Dezember 2026, für die 1. Liga mindestens ${MIN_SEED} Spiele. Neue Spieler starten in der 2. Liga.</p></div>`;
}
function open(){box.hidden=false;document.body.classList.add('vm-open');view=null;renderBox();load(true).then(renderBox).catch(()=>{});}
function close(){box.hidden=true;document.body.classList.remove('vm-open');}
document.addEventListener('click',e=>{const b=e.target.closest('[data-lg]');if(!b)return;const a=b.dataset.lg;if(a==='open')open();else if(a==='close')close();else if(a==='m'){view=b.dataset.k;renderBox();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});
setInterval(()=>{if(!document.hidden)try{renderCard();}catch(e){console.warn('Liga:',e.message);}},4000);setTimeout(renderCard,1000);
window.dartLeague={load,compute,place,open};
})();

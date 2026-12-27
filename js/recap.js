/* Monats- und Jahresrückblick (0.71): animierte Story mit Vereinszahlen, Auszeichnungen und persönlichem Teil,
   dazu ein Bild (1080×1350) zum Teilen, z. B. für WhatsApp. Daten: Turnierspiele (dartResultsData),
   Training (dart_stats read, ausgeblendetes Training anderer bleibt verborgen). Nur Mitglieder.
   Startseite: in den ersten 10 Tagen eines Monats der Vormonat, vom 26.12. bis 10.01. das Jahr. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D=window.dartResultsData;if(!D)return;
const member=()=>{try{return !!(isMember||isAdmin);}catch(_){return false;}};
const nameOf=id=>{try{return (clubDatabase.find(p=>Number(p.id)===Number(id))||{}).name||'Ehemaliger Spieler';}catch(_){return 'Spieler';}};
const club=()=>{try{return localStorage.getItem('dartpro-club-name-v1')||'unserem Verein';}catch(_){return 'unserem Verein';}};
const berlin=ms=>new Date(ms).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
const MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const num=n=>Number(n||0).toLocaleString('de-DE');
const f1=n=>Number(n||0).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});

function period(type,key){
 if(type==='year')return {type,key:String(key),label:String(key),title:'Jahresrückblick '+key,prevKey:String(Number(key)-1)};
 const [y,m]=key.split('-').map(Number),pm=m===1?[y-1,12]:[y,m-1];
 return {type,key,label:MONTHS[m-1]+' '+y,title:'Monatsrückblick '+MONTHS[m-1]+' '+y,prevKey:pm[0]+'-'+String(pm[1]).padStart(2,'0')};
}
const inP=(p,day,key=p.key)=>day.startsWith(key);
async function trainingRows(){try{const {data,error}=await supabaseClient.rpc('dart_stats',{action:'read'});if(error||data?.error)return [];return data.training||[];}catch(_){return [];}}

// Reine Rechnung (auch für Tests)
function compute(p,games,training,me){
 const list=games.map(g=>({...g,day:berlin(g.at)})),cur=list.filter(g=>inP(p,g.day)),prev=list.filter(g=>inP(p,g.day,p.prevKey));
 const per=gs=>{const m=new Map();for(const g of gs)for(const [s,o] of [[g.a,g.b],[g.b,g.a]]){if(!m.has(s.id))m.set(s.id,{id:s.id,games:0,wins:0,won:0,lost:0,darts:0,score:0,co:0});const r=m.get(s.id);r.games++;r.wins+=s.won>o.won?1:0;r.won+=s.won;r.lost+=s.lost;r.darts+=s.darts;r.score+=s.score;r.co=Math.max(r.co,s.checkout||0);}return m;};
 const P=per(cur),Q=per(prev),rows=[...P.values()],avg=r=>r.darts?3*r.score/r.darts:0;
 const tr=training.filter(r=>inP(p,String(r[5]).slice(0,10)));
 const tDarts=new Map();for(const r of tr)tDarts.set(Number(r[0]),(tDarts.get(Number(r[0]))||0)+Number(r[2]||0));
 const best=(arr,fn)=>arr.slice().sort((a,b)=>fn(b)-fn(a))[0];
 const regular=rows.filter(r=>r.games>=3);
 const improved=regular.map(r=>{const q=Q.get(r.id);return q&&q.games>=3?{...r,delta:avg(r)-avg(q)}:null;}).filter(Boolean);
 const mvp=rows.slice().sort((a,b)=>b.wins-a.wins||(b.won-b.lost)-(a.won-a.lost)||avg(b)-avg(a))[0];
 const king=[...tDarts.entries()].sort((a,b)=>b[1]-a[1])[0];
 const mine=me?P.get(me):null,myRank=mine?rows.slice().sort((a,b)=>b.wins-a.wins||avg(b)-avg(a)).findIndex(r=>r.id===me)+1:0;
 const myTr=me?tr.filter(r=>Number(r[0])===me):[];
 return {
  period:p,
  club:{evenings:new Set(cur.map(g=>g.day)).size,games:cur.length,legs:cur.reduce((n,g)=>n+g.a.won+g.b.won,0),darts:cur.reduce((n,g)=>n+g.a.darts+g.b.darts,0),players:rows.length,trainingDarts:tr.reduce((n,r)=>n+Number(r[2]||0),0)},
  mvp:mvp&&mvp.wins?{id:mvp.id,name:nameOf(mvp.id),wins:mvp.wins,games:mvp.games,avg:avg(mvp)}:null,
  bestAvg:(r=>r?{id:r.id,name:nameOf(r.id),v:avg(r)}:null)(best(regular,avg)),
  bestCo:(r=>r&&r.co?{id:r.id,name:nameOf(r.id),v:r.co}:null)(best(rows,r=>r.co)),
  most:(r=>r?{id:r.id,name:nameOf(r.id),v:r.games}:null)(best(rows,r=>r.games)),
  riser:(r=>r&&r.delta>0?{id:r.id,name:nameOf(r.id),v:r.delta}:null)(best(improved,r=>r.delta)),
  king:king?{id:king[0],name:nameOf(king[0]),v:king[1]}:null,
  me:mine?{name:nameOf(me),games:mine.games,wins:mine.wins,avg:avg(mine),co:mine.co,rank:myRank,of:rows.length,
   delta:Q.get(me)?.games?avg(mine)-avg(Q.get(me)):null,training:myTr.reduce((n,r)=>n+Number(r[2]||0),0)}:
   (me&&myTr.length?{name:nameOf(me),games:0,wins:0,avg:0,co:0,rank:0,of:rows.length,delta:null,training:myTr.reduce((n,r)=>n+Number(r[2]||0),0)}:null)
 };
}
async function build(type,key){
 const p=period(type,key),[games,tr]=await Promise.all([D.load(),trainingRows()]);
 return compute(p,games,tr,Number(window.dartAuth?.playerId)||null);
}

// ---------- Story ----------
const box=document.createElement('div');box.id='rc-story';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Rückblick');document.body.append(box);
let R=null,slide=0,timer=null,auto=true;
const fig=id=>window.dartRewards?.figure?.(id,'rc-fig')||'';
const count=(v,dec=0)=>`<b class="rc-count" data-to="${v}" data-dec="${dec}">0</b>`;
function slides(){
 const r=R,c=r.club,out=[];
 out.push(`<div class="rc-s rc-intro"><div class="rc-fw" aria-hidden="true">${'<i></i>'.repeat(18)}</div><small>${esc(r.period.type==='year'?'Das war':'Rückblick')}</small><h1>${esc(r.period.label)}</h1><p>bei ${esc(club())}</p><span class="rc-tap">Tippen zum Weiterblättern</span></div>`);
 out.push(`<div class="rc-s rc-nums"><h2>Der Verein in Zahlen</h2><div class="rc-grid">
  <div>${count(c.evenings)}<span>Spielabende</span></div><div>${count(c.games)}<span>Turnierspiele</span></div>
  <div>${count(c.legs)}<span>Legs</span></div><div>${count(c.darts)}<span>geworfene Darts</span></div>
  <div>${count(c.players)}<span>aktive Spieler</span></div><div>${count(c.trainingDarts)}<span>Trainingsdarts</span></div></div></div>`);
 if(r.mvp)out.push(`<div class="rc-s rc-mvp"><small>${r.period.type==='year'?'Spieler des Jahres':'Spieler des Monats'}</small>${fig(r.mvp.id)}<h1>${esc(r.mvp.name)}</h1><p>${count(r.mvp.wins)} Siege aus ${r.mvp.games} Spielen · Ø ${f1(r.mvp.avg)}</p><div class="rc-crown" aria-hidden="true">👑</div></div>`);
 const aw=[r.bestAvg&&['📈','Bester Average',r.bestAvg.name,f1(r.bestAvg.v)],r.bestCo&&['💥','Höchster Checkout',r.bestCo.name,r.bestCo.v],r.most&&['🎽','Dauerbrenner',r.most.name,r.most.v+' Spiele'],r.riser&&['🚀','Aufsteiger',r.riser.name,'+'+f1(r.riser.v)+' Ø'],r.king&&['🏋️','Trainingskönig',r.king.name,num(r.king.v)+' Darts']].filter(Boolean);
 if(aw.length)out.push(`<div class="rc-s rc-awards"><h2>Die Auszeichnungen</h2>${aw.map((a,i)=>`<div class="rc-aw" style="--i:${i}"><span>${a[0]}</span><div><small>${a[1]}</small><b>${esc(a[2])}</b></div><strong>${esc(a[3])}</strong></div>`).join('')}</div>`);
 if(r.me)out.push(`<div class="rc-s rc-me"><small>Und du, ${esc(r.me.name)}?</small><div class="rc-grid">
  <div>${count(r.me.games)}<span>Spiele</span></div><div>${count(r.me.wins)}<span>Siege</span></div>
  <div>${count(Math.round(r.me.avg*10)/10,1)}<span>Average</span></div><div>${count(r.me.co)}<span>bester Checkout</span></div>
  <div>${count(r.me.training)}<span>Trainingsdarts</span></div><div>${r.me.rank?count(r.me.rank):'<b>–</b>'}<span>Platz nach Siegen</span></div></div>
  ${r.me.delta!=null?`<p class="rc-delta ${r.me.delta>=0?'up':'down'}">${r.me.delta>=0?'▲':'▼'} ${f1(Math.abs(r.me.delta))} Average zum ${r.period.type==='year'?'Vorjahr':'Vormonat'}</p>`:''}</div>`);
 out.push(`<div class="rc-s rc-outro"><div class="rc-fw" aria-hidden="true">${'<i></i>'.repeat(18)}</div><h1>${r.period.type==='year'?'Auf ein starkes '+(Number(r.period.key)+1)+'!':'Wir sehen uns am Board!'}</h1><p>🎯 Gut Dart!</p><div class="rc-btns"><button type="button" data-rc="share">📤 Als Bild teilen</button><button type="button" data-rc="again">↺ Nochmal</button></div></div>`);
 return out;
}
function show(i){
 const all=slides();slide=Math.max(0,Math.min(all.length-1,i));clearTimeout(timer);
 box.innerHTML=`<div class="rc-frame"><div class="rc-bars">${all.map((_,k)=>`<i class="${k<slide?'done':k===slide?'now':''}" style="--dur:${auto?6:0}s"></i>`).join('')}</div><button type="button" class="rc-x" data-rc="close" aria-label="Schließen">✕</button>${all[slide]}<button type="button" class="rc-prev" data-rc="prev" aria-label="Zurück"></button><button type="button" class="rc-next" data-rc="next" aria-label="Weiter"></button></div>`;
 box.querySelectorAll('.rc-count').forEach(el=>{const to=Number(el.dataset.to),dec=Number(el.dataset.dec),t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/1200),e=1-Math.pow(1-k,3);el.textContent=(to*e).toLocaleString('de-DE',{minimumFractionDigits:dec,maximumFractionDigits:dec});if(k<1&&el.isConnected)requestAnimationFrame(step);};requestAnimationFrame(step);});
 if(auto&&slide<all.length-1)timer=setTimeout(()=>show(slide+1),6000);
}
async function open(type,key){
 box.hidden=false;document.body.classList.add('rc-open');box.innerHTML='<div class="rc-frame"><div class="rc-s"><p>Rückblick wird erstellt …</p></div></div>';
 try{R=await build(type,key);auto=true;show(0);}catch(e){box.innerHTML=`<div class="rc-frame"><div class="rc-s"><p>${esc(e.message)}</p><button type="button" data-rc="close">Schließen</button></div></div>`;}
}
function close(){clearTimeout(timer);box.hidden=true;document.body.classList.remove('rc-open');}

// ---------- Bild zum Teilen ----------
function image(){
 const r=R,W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 const bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#1b2440');bg.addColorStop(.55,'#0d1322');bg.addColorStop(1,'#2a1630');g.fillStyle=bg;g.fillRect(0,0,W,H);
 for(let i=0;i<70;i++){g.fillStyle=['#ffd23f','#62d35b','#6cc3ff','#ff7eb6'][i%4];g.globalAlpha=.25+.5*((i*37)%10)/10;g.beginPath();g.arc((i*197)%W,(i*131)%380+20,2+(i%4),0,7);g.fill();}g.globalAlpha=1;
 const T=(t,x,y,size,color='#fff',weight='800',align='center')=>{g.font=`${weight} ${size}px system-ui,-apple-system,Segoe UI,sans-serif`;g.fillStyle=color;g.textAlign=align;g.fillText(t,x,y);};
 T(r.period.type==='year'?'JAHRESRÜCKBLICK':'MONATSRÜCKBLICK',W/2,120,40,'#ffd23f');
 const tg=g.createLinearGradient(200,0,880,0);tg.addColorStop(0,'#62d35b');tg.addColorStop(.5,'#6cc3ff');tg.addColorStop(1,'#ff7eb6');T(r.period.label,W/2,230,110,tg,'900');
 T(club(),W/2,295,38,'#c8d4e8','600');
 const c=r.club,cells=[[c.evenings,'Spielabende'],[c.games,'Spiele'],[c.legs,'Legs'],[c.darts,'Darts']];
 cells.forEach(([v,l],i)=>{const x=150+i*260;g.fillStyle='rgba(255,255,255,.06)';g.beginPath();g.roundRect(x-115,345,230,170,26);g.fill();T(num(v),x,440,64,'#fff','900');T(l,x,485,28,'#8fa0b8','600');});
 let y=600;
 const line=(icon,label,name,val)=>{g.fillStyle='rgba(255,255,255,.07)';g.beginPath();g.roundRect(80,y,920,112,24);g.fill();T(icon,140,y+75,54,'#fff','400');T(label,200,y+45,28,'#8fa0b8','600','left');T(name,200,y+88,40,'#fff','800','left');T(String(val),960,y+72,42,'#62d35b','900','right');y+=128;};
 if(r.mvp)line('👑',r.period.type==='year'?'Spieler des Jahres':'Spieler des Monats',r.mvp.name,r.mvp.wins+' Siege');
 if(r.bestAvg)line('📈','Bester Average',r.bestAvg.name,f1(r.bestAvg.v));
 if(r.bestCo)line('💥','Höchster Checkout',r.bestCo.name,r.bestCo.v);
 if(r.riser)line('🚀','Aufsteiger',r.riser.name,'+'+f1(r.riser.v));
 else if(r.king)line('🏋️','Trainingskönig',r.king.name,num(r.king.v));
 T('🎯 VereinsDart Pro · Gut Dart!',W/2,H-60,34,'#8fa0b8','700');
 return cv;
}
async function share(){
 const cv=image(),blob=await new Promise(res=>cv.toBlob(res,'image/png')),file=new File([blob],(R.period.type==='year'?'Jahresrueckblick-':'Monatsrueckblick-')+R.period.key+'.png',{type:'image/png'});
 try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:R.period.title,text:'🎯 '+R.period.title+' – '+club()});return;}}catch(_){return;}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
box.addEventListener('click',e=>{const b=e.target.closest('[data-rc]');if(!b)return;const a=b.dataset.rc;
 if(a==='close')close();else if(a==='next')show(slide+1);else if(a==='prev')show(slide-1);else if(a==='again'){auto=true;show(0);}else if(a==='share')share();});
document.addEventListener('keydown',e=>{if(box.hidden)return;if(e.key==='Escape')close();if(e.key==='ArrowRight')show(slide+1);if(e.key==='ArrowLeft')show(slide-1);});

// ---------- Einstiege: Startseite und Rangliste ----------
function due(){
 const t=berlin(Date.now()),[y,m,d]=t.split('-').map(Number);
 if(m===12&&d>=26)return ['year',String(y)];if(m===1&&d<=10)return ['year',String(y-1)];
 if(d<=10){const pm=m===1?[y-1,12]:[y,m-1];return ['month',pm[0]+'-'+String(pm[1]).padStart(2,'0')];}
 return null;
}
const home=document.createElement('button');home.type='button';home.className='home-recap';home.hidden=true;
($('homeMatch')?.parentElement?.querySelector('.home-links')||null)?.before(home);
home.onclick=()=>{const d=due();if(d)open(...d);};
function renderHome(){const d=due();home.hidden=!member()||!d;if(home.hidden)return;const p=period(...d);
 home.innerHTML=`<span class="hr-icon" aria-hidden="true">${p.type==='year'?'🎆':'📅'}</span><span><b>${esc(p.title)}</b><small>Dein ${p.type==='year'?'Jahr':'Monat'} im Verein als Story · jetzt ansehen</small></span><span class="hb-go">▶</span>`;}
const stats=$('view-stats');
if(stats){const card=document.createElement('section');card.className='dg-card rc-card';card.id='rc-card';
 const now=berlin(Date.now());
 card.innerHTML=`<h3>🎬 Rückblicke</h3><p class="club-note">Monat oder Jahr als animierte Story – mit Bild zum Teilen.</p><div class="club-row"><label>Monat <input type="month" id="rc-month" value="${now.slice(0,7)}"></label><button type="button" class="btn-sm btn-primary" id="rc-go-month">Monatsrückblick</button><button type="button" class="btn-sm btn-secondary" id="rc-go-year">Jahresrückblick ${now.slice(0,4)}</button></div>`;
 stats.append(card);
 $('rc-go-month').onclick=()=>{const v=$('rc-month').value;if(v)open('month',v);};
 $('rc-go-year').onclick=()=>open('year',now.slice(0,4));
 setInterval(()=>{card.hidden=!member();},3000);card.hidden=!member();
}
setInterval(()=>{if(!document.hidden)renderHome();},5000);renderHome();
window.dartRecap={open,close,compute,period,build};
})();

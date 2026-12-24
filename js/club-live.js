/* Live-Ergebnisse auf dem Handy (0.71).
   Startseite: kompakte Live-Karte, sobald ein Spielplan läuft. „Alle Spiele live“ öffnet den Live-Ticker
   (auch per Link …/#live von zuhause). Daten: tournamentMatches, die die App ohnehin live lädt;
   Zwischenstände mitten in der Aufnahme über window.dartDisplay. Nur lesen, keine Schreibzugriffe. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T=window.dartTournamentCore;
const matches=()=>{try{return Array.isArray(tournamentMatches)?tournamentMatches:[];}catch(_){return [];}};
const isLive=m=>T?.active?T.active(m):!m.isFinished&&(m.board_started||m.p1Darts>0||m.p2Darts>0);
const show=m=>{try{return window.dartDisplay?window.dartDisplay(m):null;}catch(_){return null;}};
const avg=(m,i)=>m['p'+i+'Darts']?(3*m['p'+i+'TotalScore']/m['p'+i+'Darts']).toFixed(1):'0.0';
const lab=h=>!h?'':!h.base?'Miss':h.base===25?(h.mult===2?'Bull':'25'):['','','D','T'][h.mult]+h.base;
const winnerOf=m=>m.p1Legs>m.p2Legs?1:m.p2Legs>m.p1Legs?2:0;

function groups(){
 const all=matches(),live=all.filter(isLive),done=all.filter(m=>m.isFinished),next=all.filter(m=>!m.isFinished&&!isLive(m));
 live.sort((a,b)=>Number(a.board)-Number(b.board));return {all,live,done,next};
}
function card(m,big){
 const d=show(m)||{p1:m.p1Score,p2:m.p2Score,turn:m.turn,darts:0,hits:[]},who=d.turn||m.turn,fin=m.isFinished,w=winnerOf(m);
 const row=i=>`<div class="lv-p ${!fin&&who===i?'throw':''} ${fin&&w===i?'won':''}">
   <span class="lv-name">${!fin&&who===i?'<i class="lv-dot"></i>':''}${esc(m['p'+i]?.name||'?')}</span>
   <b class="lv-legs">${m['p'+i+'Legs']}</b>${fin?'':`<strong class="lv-rest" data-v="${d['p'+i]}">${d['p'+i]}</strong>`}
   ${big?`<small>Ø ${avg(m,i)}</small>`:''}</div>`;
 const hits=!fin&&d.preview&&d.hits?.length?`<div class="lv-hits">${d.hits.map(h=>`<span>${esc(lab(h))}</span>`).join('')}<em>${d.total}</em></div>`:'';
 const co=!fin&&big?(()=>{const r=d['p'+who];const w=r<=170?dartCheckout(r,3-(d.darts||0),'double'):'';return w&&!/kein/i.test(w)?`<div class="lv-co">🎯 ${esc(w)}</div>`:'';})():'';
 return `<article class="lv-card ${fin?'fin':isLive(m)?'live':'next'}" data-id="${esc(m.id)}"><header><span>Board ${esc(m.board)}</span>${fin?'<em>Endstand</em>':isLive(m)?'<em class="lv-on">● LIVE</em>':'<em>gleich</em>'}<span>${m.startScore||501}${m.bestOf?' · Bo'+m.bestOf:''}</span></header>${row(1)}${row(2)}${hits}${co}</article>`;
}

// ---------- Startseite ----------
const home=document.createElement('section');home.className='home-live';home.hidden=true;home.setAttribute('aria-label','Live-Ergebnisse');
const anchor=$('homeMatch');if(anchor)anchor.after(home);
let homeKey='';
function renderHome(){
 if(!home.isConnected)return;const g=groups();
 if(!g.all.length){home.hidden=true;return;}
 const key=JSON.stringify(g.live.concat(g.done.slice(-2)).map(m=>{const d=show(m)||{};return [m.id,m.p1Legs,m.p2Legs,d.p1,d.p2,d.turn,d.darts,m.isFinished];}))+g.next.length;
 if(key===homeKey)return;homeKey=key;home.hidden=false;
 const shown=g.live.length?g.live.slice(0,4):g.done.slice(-2).reverse();
 home.innerHTML=`<div class="hl-head"><strong>${g.live.length?'<i class="lv-dot"></i> Live vom Vereinsabend':'📋 Vereinsabend'}</strong><span>${g.live.length} live · ${g.done.length} fertig · ${g.next.length} offen</span></div>
  <div class="hl-grid">${shown.map(m=>card(m,false)).join('')}</div>
  <div class="hl-buttons"><button type="button" class="btn-sm btn-primary" data-live="open">📡 Alle Spiele live</button><button type="button" class="btn-sm btn-secondary" data-live="share">🔗 Link für zuhause</button></div>`;
 flash(home);
}

// ---------- Live-Ticker (Vollbild) ----------
const box=document.createElement('div');box.id='live-ticker';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Live-Ticker');
box.innerHTML=`<div class="lt-top"><strong>📡 Live-Ticker</strong><span id="lt-sync"></span><button type="button" data-live="share" aria-label="Link teilen">🔗</button><button type="button" data-live="close" aria-label="Schließen">✕</button></div>
 <div class="lt-tabs" role="tablist"><button type="button" data-tab="live" aria-pressed="true">● Live</button><button type="button" data-tab="done" aria-pressed="false">Ergebnisse</button><button type="button" data-tab="next" aria-pressed="false">Als Nächstes</button></div>
 <div id="lt-body"></div>`;
document.body.append(box);
let tab='live',tickerKey='';
function renderTicker(){
 if(box.hidden)return;const g=groups();
 box.querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.tab===tab));const n=g[b.dataset.tab].length;b.dataset.n=n;});
 const list=tab==='done'?g.done.slice().reverse():g[tab];
 const key=tab+JSON.stringify(list.map(m=>{const d=show(m)||{};return [m.id,m.p1Legs,m.p2Legs,d.p1,d.p2,d.turn,d.darts,d.total,m.isFinished];}));
 const age=window.dartTVSyncAt?Math.round((Date.now()-window.dartTVSyncAt)/1000):null;
 $('lt-sync').textContent=window.dartTVSyncError?'⚠ Verbindung wird wiederhergestellt …':age==null?'':age<5?'aktuell':'vor '+age+' s aktualisiert';
 if(key===tickerKey)return;tickerKey=key;
 $('lt-body').innerHTML=list.length?`<div class="lt-grid">${list.map(m=>card(m,true)).join('')}</div>`:`<p class="lt-empty">${tab==='live'?(g.all.length?'Gerade läuft kein Spiel. Gleich geht’s weiter!':'Heute ist noch kein Spielplan gestartet.'):tab==='done'?'Noch keine Ergebnisse.':'Alle Spiele sind gestartet oder fertig.'}</p>`;
 flash(box);
}
// Kurzes Aufleuchten, wenn sich ein Reststand ändert
const lastVals=new Map();
function flash(root){root.querySelectorAll('.lv-rest').forEach(el=>{const id=el.closest('[data-id]')?.dataset.id+':'+(el.closest('.lv-p')===el.closest('.lv-card').querySelector('.lv-p')?1:2);const v=el.dataset.v;if(lastVals.has(id)&&lastVals.get(id)!==v){el.classList.remove('lv-flash');void el.offsetWidth;el.classList.add('lv-flash');}lastVals.set(id,v);});}
function open(){box.hidden=false;document.body.classList.add('lt-open');tickerKey='';const g=groups();tab=g.live.length?'live':g.done.length?'done':'live';renderTicker();}
function close(){box.hidden=true;document.body.classList.remove('lt-open');if(location.hash==='#live')history.replaceState(null,'',location.pathname+location.search);}
async function share(){
 const url=location.origin+location.pathname+'#live',text='📡 Live vom Vereinsabend – hier siehst du alle Spiele in Echtzeit:';
 try{if(navigator.share){await navigator.share({title:'VereinsDart Live',text,url});return;}}catch(_){return;}
 try{await navigator.clipboard.writeText(text+' '+url);alert('Link kopiert:\n'+url);}catch(_){prompt('Link zum Kopieren:',url);}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-live],[data-tab]');if(!b||!(home.contains(b)||box.contains(b)))return;
 if(b.dataset.tab){tab=b.dataset.tab;tickerKey='';renderTicker();return;}
 const a=b.dataset.live;if(a==='open')open();else if(a==='close')close();else if(a==='share')share();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});
setInterval(()=>{if(document.hidden)return;renderHome();renderTicker();},1000);
if(location.hash==='#live')setTimeout(open,1200);
addEventListener('hashchange',()=>{if(location.hash==='#live')open();});
window.dartLive={open,close,share};
})();

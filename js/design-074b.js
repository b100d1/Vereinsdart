/* DartPro 0.74 – Design Teil 2: Lichtboard im Hintergrund, Zählanimationen, Navi-Leuchtpunkt, Radar, TV-Ticker,
   TV-Pausenschleife „Gleich geht's los“, Startanimation mit Wappen. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const nameOf=id=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(id))?.name)||'Spieler';
const tvOn=()=>$('view-tv')?.style.display==='block';

// ---------- 10: Startanimation (einmal pro Sitzung) ----------
if(!sessionStorage.getItem('dp-splash')&&!reduce){
 sessionStorage.setItem('dp-splash','1');
 const s=document.createElement('div');s.id='ds-splash';s.setAttribute('aria-hidden','true');
 s.innerHTML=`<div class="ds-sp-crest"><img src="/icons/club-logo.svg" alt=""><i class="ds-sp-ring"></i></div>
 <svg class="ds-sp-dart" viewBox="0 0 120 24"><path d="M0 12h38" stroke="#cfd6df" stroke-width="3"/><path d="M38 7h40l6 5-6 5H38z" fill="#2f9a3c"/><path d="M84 12h30" stroke="#e9edf2" stroke-width="2.4"/><path d="M114 9l6 3-6 3z" fill="#e9edf2"/><path d="M0 12l-14-10h12l10 10-10 10h-12z" fill="#fff" opacity=".9"/></svg>
 <p>TV 1880 <b>Dart</b></p>`;
 document.body.append(s);
 setTimeout(()=>s.classList.add('out'),1900);setTimeout(()=>s.remove(),2500);
}

// ---------- 2: Lichtboard im Hintergrund ----------
(function board(){
 const R=[[100,'#2a2f38','#1b1f26'],[64,'#1b1f26','#2a2f38']];const segs=[];
 const pol=(r,a)=>[100+r*Math.sin(a),100-r*Math.cos(a)];
 for(let i=0;i<20;i++){
  const a0=(i-.5)*Math.PI/10,a1=(i+.5)*Math.PI/10;
  const ring=(r0,r1,fill,cls='')=>{const [x0,y0]=pol(r0,a0),[x1,y1]=pol(r1,a0),[x2,y2]=pol(r1,a1),[x3,y3]=pol(r0,a1);segs.push(`<path class="${cls}" d="M${x0} ${y0}L${x1} ${y1}A${r1} ${r1} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r0} ${r0} 0 0 0 ${x0} ${y0}Z" fill="${fill}"/>`);};
  const odd=i%2;
  ring(8,58,odd?'#20242c':'#2c313b');ring(58,64,odd?'#7a1c22':'#1f6a2a','tr');ring(64,94,odd?'#20242c':'#2c313b');ring(94,100,odd?'#7a1c22':'#2f9a3c','db');
 }
 const bg=document.createElement('div');bg.id='ds-bg';bg.setAttribute('aria-hidden','true');
 bg.innerHTML=`<svg viewBox="-10 -10 220 220">${segs.join('')}<circle cx="100" cy="100" r="8" fill="#1f6a2a"/><circle cx="100" cy="100" r="3.6" fill="#7a1c22"/></svg>`;
 document.body.prepend(bg);
})();

// ---------- 4: Zählanimation + Rekord-Leuchten ----------
function countUp(el,dur=900){
 if(reduce||el.dataset.run||el.dataset.cu===el.textContent)return;
 const txt=el.textContent.trim(),m=txt.match(/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/);if(!m){el.dataset.cu=txt;return;}
 const dec=(m[2].split(/[.,]/)[1]||'').length,target=parseFloat(m[2].replace(',','.')),t0=performance.now();
 const fmt=v=>m[1]+(dec?v.toFixed(dec).replace('.',','):Math.round(v))+m[3];
 const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=fmt(target*e);if(k<1)requestAnimationFrame(step);else{el.textContent=txt;el.dataset.cu=txt;delete el.dataset.run;}};
 el.dataset.run='1';el.textContent=fmt(0);requestAnimationFrame(step);
}
function animateNumbers(root){for(const el of root.querySelectorAll('.hm-tile b,.pc-ovr b,.pc-stats b,.lg-me>b,.tp-ring b,.rd-val'))countUp(el);}
function record(){
 const t=document.querySelector('.hm-form');if(!t||!window.dartDesign||!window.dartAuth?.playerId)return;
 const p=window.dartDesign.profile(Number(window.dartAuth.playerId));if(!p?.last?.length)return;
 const last=p.last[p.last.length-1],best=Math.max(...p.last.slice(0,-1).map(x=>x.avg),0);
 const rec=p.last.length>=5&&last.avg>best&&Date.now()-last.at<3*864e5;
 t.classList.toggle('ds-record',rec);if(rec&&!t.querySelector('.ds-rec'))t.insertAdjacentHTML('beforeend','<span class="ds-rec">Neuer Bestwert!</span>');
}

// ---------- 5: Navi-Leuchtpunkt + Vibration ----------
const nav=document.querySelector('.nav-tabs');let pill=null;
function movePill(){
 if(!nav)return;if(!pill){pill=document.createElement('i');pill.className='ds-pill';pill.setAttribute('aria-hidden','true');nav.prepend(pill);}
 const a=nav.querySelector(':scope>button.active')||(nav.querySelector('.club-nav-more.is-current')?nav.querySelector('.club-nav-more summary'):null);
 if(!a){pill.style.opacity=0;return;}
 const r=a.getBoundingClientRect(),n=nav.getBoundingClientRect();
 pill.style.opacity=1;pill.style.transform=`translateX(${r.left-n.left+r.width/2-14}px)`;
}
nav?.addEventListener('click',e=>{const b=e.target.closest('button,summary');if(!b)return;b.classList.remove('ds-bounce');void b.offsetWidth;b.classList.add('ds-bounce');try{navigator.vibrate?.(8);}catch(_){}setTimeout(movePill,60);});
addEventListener('resize',movePill);

// ---------- 7: Radar-Diagramm unter der Spielerkarte ----------
const KEYS=['SCO','DOP','CHK','SIE','KON','FOR'],LBL={SCO:'Scoring',DOP:'Doppel',CHK:'Finish',SIE:'Siege',KON:'Konstanz',FOR:'Form'};
function radar(id){
 const D=window.dartDesign;if(!D)return '';const p=D.profile(id);if(!p?.r)return '';
 const others=(typeof clubDatabase!=='undefined'?clubDatabase:[]).map(x=>D.profile(Number(x.id))).filter(x=>x?.r&&x.games>=3);
 const club=Object.fromEntries(KEYS.map(k=>[k,others.reduce((n,x)=>n+x.r[k],0)/(others.length||1)]));
 const cx=130,cy=118,R=88,pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3,r=R*(Math.max(35,v)-30)/69;return [cx+r*Math.cos(a),cy+r*Math.sin(a)];};
 const poly=vals=>KEYS.map((k,i)=>pt(i,vals[k]).map(n=>n.toFixed(1)).join(',')).join(' ');
 const grid=[.25,.5,.75,1].map(f=>`<polygon points="${KEYS.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3;return (cx+R*f*Math.cos(a)).toFixed(1)+','+(cy+R*f*Math.sin(a)).toFixed(1);}).join(' ')}" class="rd-grid"/>`).join('');
 const labels=KEYS.map((k,i)=>{const a=-Math.PI/2+i*Math.PI/3,x=cx+(R+20)*Math.cos(a),y=cy+(R+16)*Math.sin(a);return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" class="rd-lbl">${LBL[k]}</text><text x="${x.toFixed(1)}" y="${(y+13).toFixed(1)}" text-anchor="middle" class="rd-num">${p.r[k]}</text>`;}).join('');
 return `<div class="rd-box"><svg viewBox="0 0 260 240" role="img" aria-label="Stärken im Vergleich zum Verein">${grid}<polygon points="${poly(club)}" class="rd-club"/><polygon points="${poly(p.r)}" class="rd-me"/>${labels}</svg>
 <p class="rd-legend"><i class="me"></i>${esc(nameOf(id))} <i class="club"></i>Vereinsschnitt</p></div>`;
}
function addRadar(){
 const box=$('pc-box');if(!box||box.hidden)return;const wrap=box.querySelector('.pc-wrap');if(!wrap||wrap.querySelector('.rd-box'))return;
 const id=Number(box.querySelector('select')?.value);const h=radar(id);if(h)wrap.querySelector('.pc-actions')?.insertAdjacentHTML('beforebegin',h);
}

// ---------- 8: TV-Ticker ----------
const ticker=document.createElement('div');ticker.className='ds-ticker';ticker.hidden=true;
ticker.innerHTML='<div class="ds-tk-tag"><img src="/icons/club-logo.svg" alt="">TV 1880</div><div class="ds-tk-run"><div class="ds-tk-track"></div></div>';
let tickKey='';
async function tickerItems(){
 const out=[];const ev=await window.dartTipps?.evening?.().catch(()=>null);const b=window.dartTipps?.bounty?.();
 if(b?.name)out.push(`🎯 Kopfgeld auf ${b.name}: ${b.coins} Coins`);
 if(ev){
  for(const x of ev.m180||[])out.push(`💥 ${x.n}× 180 von ${x.name}`);
  if(ev.top_checkout?.value)out.push(`🏁 Höchstes Finish heute: ${ev.top_checkout.value} von ${ev.top_checkout.name}`);
  if(ev.best_avg?.value)out.push(`📈 Bester Average heute: ${String(ev.best_avg.value).replace('.',',')} von ${ev.best_avg.name}`);
  for(const m of ev.marks||[])out.push(`⭐ Neue Bestmarke: ${m.name} · ${m.kind==='avg'?'Average '+String(m.value).replace('.',','):'Finish '+m.value}`);
  if(ev.games)out.push(`🎯 ${ev.games} Spiele · ${ev.tons} Aufnahmen über 100 heute`);
 }
 const L=window.dartLeague?.compute?.();const t1=L?.cur?.t1;if(t1?.length)out.push(`🏆 Vereinsliga: ${nameOf(t1[0].id)} führt mit ${t1[0].pts} Punkten`);
 const open=(typeof tournamentMatches!=='undefined'?tournamentMatches:[]).filter(m=>!m.isFinished&&m.p1&&m.p2&&!live(m)).slice(0,3);
 for(const m of open)out.push(`⏭ Board ${m.board}: ${m.p1.name} gegen ${m.p2.name}`);
 return out;
}
async function renderTicker(){
 const tv=$('view-tv');if(!tv)return;if(!ticker.isConnected)tv.append(ticker);
 if(!tvOn()){ticker.hidden=true;return;}
 const items=await tickerItems();if(!items.length){ticker.hidden=true;return;}
 ticker.hidden=false;const k=items.join('|');if(k===tickKey)return;tickKey=k;
 const html=items.map(x=>`<span>${esc(x)}</span>`).join('<b>+++</b>');
 const tr=ticker.querySelector('.ds-tk-track');tr.innerHTML=`<div>${html}<b>+++</b></div><div aria-hidden="true">${html}<b>+++</b></div>`;
 tr.style.animationDuration=Math.max(25,items.join(' ').length*.22)+'s';
}

// ---------- 9: TV-Pausenschleife ----------
const live=m=>!m.isFinished&&(m.board_started||Number(m.p1Darts||0)+Number(m.p2Darts||0)+Number(m.p1Legs||0)+Number(m.p2Legs||0)>0);
const idle=document.createElement('div');idle.id='ds-idle';idle.hidden=true;
let idleSince=0,idleSlide=0,idleSnooze=0,idleTimer=null,idleForce=false;
function slides(){
 const out=[];const all=typeof tournamentMatches!=='undefined'?tournamentMatches:[];
 const next=all.filter(m=>!m.isFinished&&m.p1&&m.p2).sort((a,b)=>(a.board||0)-(b.board||0)).slice(0,3);
 const fig=id=>window.dartRewards?.figure?.(id,'ds-idle-fig')||'';
 out.push(`<div class="ds-is ds-is-crest"><img src="/icons/club-logo.svg" alt=""><h2>Gleich geht's los</h2><p>TV 1880 Klein Ilsede · Dart</p></div>`);
 if(next.length)out.push(`<div class="ds-is"><small>Als Nächstes</small>${next.map(m=>`<div class="ds-is-pair">${fig(m.p1.id)}<b>${esc(m.p1.name)}</b><em>Board ${m.board}</em><b>${esc(m.p2.name)}</b>${fig(m.p2.id)}</div>`).join('')}</div>`);
 const L=window.dartLeague?.compute?.();const t1=L?.cur?.t1;
 if(t1?.length)out.push(`<div class="ds-is"><small>Vereinsliga · 1. Liga</small><ol class="ds-is-tab">${t1.slice(0,5).map((x,i)=>`<li><span>${i+1}</span><b>${esc(nameOf(x.id))}</b><em>${x.pts} P.</em></li>`).join('')}</ol></div>`);
 const D=window.dartDesign;if(D&&typeof clubDatabase!=='undefined'){
  const top=clubDatabase.map(p=>({p,f:D.profile(Number(p.id))})).filter(x=>x.f?.games>=5).sort((a,b)=>b.f.avg10-a.f.avg10)[0];
  if(top)out.push(`<div class="ds-is ds-is-star"><small>In Topform</small>${fig(top.p.id)}<h2>${esc(top.p.name)}</h2><p>Ø ${top.f.avg10.toFixed(1).replace('.',',')} in den letzten ${top.f.last.length} Spielen</p></div>`);
 }
 const b=window.dartTipps?.bounty?.();
 if(b?.name)out.push(`<div class="ds-is ds-is-wanted"><i>Gesucht</i>${fig(b.player)}<h2>${esc(b.name)}</h2><p>${b.coins} Coins Kopfgeld · ${b.wins} Siege in 30 Tagen</p></div>`);
 return out;
}
function showSlide(){const s=slides();idleSlide%=s.length;idle.innerHTML=`<button type="button" class="ds-idle-x" aria-label="Pausenschleife ausblenden">✕</button>${s[idleSlide]}<div class="ds-idle-dots">${s.map((_,i)=>`<i class="${i===idleSlide?'on':''}"></i>`).join('')}</div>`;idleSlide++;}
function checkIdle(){
 const tv=$('view-tv');if(!tv)return;if(!idle.isConnected)tv.append(idle);
 const all=typeof tournamentMatches!=='undefined'?tournamentMatches:[];
 const busy=all.some(live)||!!document.querySelector('#tt-reel:not([hidden])')||!!document.querySelector('#wo-show:not([hidden])');
 if(!$('tvIdleBtn')&&$('tvReelBtn')){const bt=document.createElement('button');bt.type='button';bt.id='tvIdleBtn';bt.className=$('tvReelBtn').className;bt.textContent='⏸ Pausenschleife';bt.onclick=()=>{idleForce=true;idleSnooze=0;idleSince=1;checkIdle();};$('tvReelBtn').after(bt);}
 if(idleForce&&tvOn()&&idle.hidden){idle.hidden=false;idleSlide=0;showSlide();idleTimer=setInterval(showSlide,9000);return;}
 if(idleForce&&tvOn())return;
 if(!tvOn()||busy||Date.now()<idleSnooze){idleSince=0;if(!idle.hidden){idle.hidden=true;clearInterval(idleTimer);idleTimer=null;}return;}
 if(!idleSince)idleSince=Date.now();
 if(idle.hidden&&Date.now()-idleSince>20000){idle.hidden=false;idleSlide=0;showSlide();idleTimer=setInterval(showSlide,9000);}
}
idle.addEventListener('click',e=>{if(e.target.closest('.ds-idle-x')){idleForce=false;idleSnooze=Date.now()+10*60000;idle.hidden=true;clearInterval(idleTimer);idleTimer=null;}});

// Hell-Modus entfernt (nicht gewünscht); alte Einstellung aufräumen
try{localStorage.removeItem('dp-light');}catch(_){}

// ---------- Takt ----------
let lastBox=false;
function pass(){
 try{
  movePill();record();
  const box=$('pc-box');const open=box&&!box.hidden;if(open)addRadar();
  animateNumbers(document.querySelector('.hm-strip')||document.createElement('i'));if(open&&!lastBox)setTimeout(()=>animateNumbers(box),120);lastBox=open;
  if(open)animateNumbers(box);
  checkIdle();
 }catch(e){console.warn('Design 2:',e.message);}
}
new MutationObserver(()=>requestAnimationFrame(pass)).observe(document.body,{childList:true,subtree:false});
const home=$('view-home');if(home)new MutationObserver(()=>requestAnimationFrame(pass)).observe(home,{childList:true,subtree:true});
document.addEventListener('click',e=>{if(e.target.closest?.('[data-ds="card"]')){setTimeout(pass,250);setTimeout(pass,1100);}});
document.addEventListener('change',e=>{if(e.target.matches?.('#pc-box select'))setTimeout(pass,30);});
setInterval(()=>{if(!document.hidden)pass();},1500);
setInterval(()=>{if(!document.hidden)renderTicker().catch(()=>{});},10000);
setTimeout(()=>{pass();renderTicker().catch(()=>{});},800);
const sv=window.switchView;if(typeof sv==='function')window.switchView=function(v){const r=sv.apply(this,arguments);setTimeout(()=>{pass();renderTicker().catch(()=>{});},50);return r;};
window.dartDesign2={countUp,radar,checkIdle,renderTicker};
})();

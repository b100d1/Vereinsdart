/* Silvester-Modus (0.71).
   Automatisch vom 31.12. 17 Uhr bis 1.1. 6 Uhr (Berliner Zeit) oder per Knopf in der TV-Ansicht.
   • Goldenes Festlicht-Design, Countdown bis Mitternacht oben auf dem TV
   • Letzte 60 Sekunden: großer Countdown, um 0 Uhr Feuerwerk und „Frohes neues Jahr“
   • Feuerwerk mit Siegername, wenn während des Modus ein Turnierspiel endet
   • „🎆 Silvester-Turnier“ in der Turnier-Einrichtung: schnelle Voreinstellung (Best of 3, alle gegen alle)
   • Nach Mitternacht: Jahresrückblick direkt auf dem TV starten */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const KEY='dartpro-silvester-v1'; // 'auto' | 'on' | 'off'
const get=()=>{try{return localStorage.getItem(KEY)||'auto';}catch(_){return 'auto';}};
const set=v=>{try{localStorage.setItem(KEY,v);}catch(_){}};
// Berliner Uhrzeit als Teile
function berlinParts(ms=Date.now()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return {y:+p.year,m:+p.month,d:+p.day,h:+p.hour,mi:+p.minute,s:+p.second};}
// Millisekunden bis Mitternacht in Berlin (für den Jahreswechsel)
// Dezember/Januar ist immer Winterzeit (MEZ, UTC+1): Neujahr 0 Uhr = 31.12. 23 Uhr UTC
function msToNewYear(ms=Date.now()){const b=berlinParts(ms);if(b.m===1)return -1;if(b.m!==12)return null;return Date.UTC(b.y,11,31,23)-ms;}
function autoWindow(ms=Date.now()){const b=berlinParts(ms);return b.m===12&&b.d===31&&b.h>=17||b.m===1&&b.d===1&&b.h<6;}
const active=()=>{const v=get();return v==='on'||v==='auto'&&autoWindow();};
const nextYear=()=>{const b=berlinParts();return b.m===12?b.y+1:b.y;};

// ---------- Feuerwerk (Canvas, ohne Mausereignisse) ----------
const cv=document.createElement('canvas');cv.id='sv-fireworks';cv.setAttribute('aria-hidden','true');document.body.append(cv);
const g=cv.getContext('2d');let parts=[],rockets=[],running=0,until=0,raf=0;
const COLORS=['#ffd23f','#ff7eb6','#6cc3ff','#62d35b','#ffffff','#ff9b42','#c99bff'];
function size(){const r=Math.min(2,devicePixelRatio||1);cv.width=innerWidth*r;cv.height=innerHeight*r;g.setTransform(r,0,0,r,0,0);}
addEventListener('resize',size);size();
function rocket(){const x=innerWidth*(.15+Math.random()*.7);rockets.push({x,y:innerHeight,vx:(Math.random()-.5)*1.5,vy:-(innerHeight/70)*(0.85+Math.random()*.3),c:COLORS[Math.floor(Math.random()*COLORS.length)],t:0});}
function burst(x,y,c){const n=80+Math.floor(Math.random()*50),ring=Math.random()<.25;for(let i=0;i<n;i++){const a=Math.PI*2*i/n,sp=ring?4.2:1+Math.random()*4.5;parts.push({x,y,px:x,py:y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,c:Math.random()<.2?'#fff':c,life:1,decay:.008+Math.random()*.012,size:1.6+Math.random()*1.8});}}
function frame(t){
 g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,0,innerWidth,innerHeight);g.globalCompositeOperation='lighter';
 if(Date.now()<until&&Math.random()<running)rocket();
 g.lineCap='round';
 rockets=rockets.filter(r=>{const ox=r.x,oy=r.y;r.x+=r.vx;r.y+=r.vy;r.vy+=.18;r.t++;g.strokeStyle=r.c;g.lineWidth=2.6;g.beginPath();g.moveTo(ox,oy);g.lineTo(r.x,r.y);g.stroke();if(r.vy>=-1.2){burst(r.x,r.y,r.c);return false;}return true;});
 parts=parts.filter(p=>{p.px=p.x;p.py=p.y;p.x+=p.vx;p.y+=p.vy;p.vy+=.045;p.vx*=.985;p.vy*=.985;p.life-=p.decay;if(p.life<=0)return false;g.globalAlpha=Math.max(0,p.life);g.strokeStyle=p.c;g.lineWidth=p.size*(.6+p.life*.6);g.beginPath();g.moveTo(p.px,p.py);g.lineTo(p.x,p.y);g.stroke();g.globalAlpha=1;return true;});
 if(Date.now()<until||parts.length||rockets.length)raf=requestAnimationFrame(frame);else{raf=0;g.clearRect(0,0,innerWidth,innerHeight);cv.classList.remove('on');}
}
function fireworks(seconds=6,intensity=.12){until=Math.max(until,Date.now()+seconds*1000);running=intensity;cv.classList.add('on');if(!raf)raf=requestAnimationFrame(frame);}

// ---------- Overlays ----------
const ov=document.createElement('div');ov.id='sv-overlay';ov.hidden=true;document.body.append(ov);
let ovMode='',ovUntil=0;
function overlay(html,mode,ms){ov.innerHTML=html;ov.hidden=false;ovMode=mode;ovUntil=ms?Date.now()+ms:0;}
function hideOverlay(){ov.hidden=true;ovMode='';}
ov.addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(b?.dataset.sv==='recap'){hideOverlay();window.dartRecap?.open('year',String(nextYear()-1));return;}if(b?.dataset.sv==='close'||ovMode==='win')hideOverlay();});

// ---------- Zustand je Sekunde ----------
const chip=document.createElement('span');chip.className='sv-chip';chip.hidden=true;
let celebrated=false,lastFinished=null;
function tvHead(){const h=$('view-tv')?.querySelector('.club-tv-head h2');if(h&&!chip.isConnected)h.after(chip);}
function tick(){
 const on=active();document.body.classList.toggle('silvester',on);tvHead();
 const btn=$('sv-toggle');if(btn){const v=get();btn.textContent=v==='on'?'🎆 Silvester: an':v==='off'?'🎆 Silvester: aus':'🎆 Silvester: auto';btn.setAttribute('aria-pressed',String(on));}
 if(!on){chip.hidden=true;if(ovMode==='count')hideOverlay();return;}
 const ms=msToNewYear();
 if(ms!=null&&ms>0){const s=Math.ceil(ms/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60,ss=s%60;
  chip.hidden=false;chip.textContent=h>=24?`🎆 noch ${Math.ceil(s/86400)} Tage bis ${nextYear()}`:`⏳ ${h?h+':':''}${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')} bis ${nextYear()}`;
  if(s<=60){overlay(`<div class="sv-count"><small>Noch</small><b class="sv-num" key="${s}">${s}</b><span>bis ${nextYear()}</span></div>`,'count');ov.querySelector('.sv-num')?.animate?.([{transform:'scale(1.5)',opacity:.2},{transform:'scale(1)',opacity:1}],{duration:500,easing:'cubic-bezier(.2,1.4,.4,1)'});if(s<=10)fireworks(1.2,.05);}
  celebrated=false;
 }else if(ms!=null){
  const b=berlinParts();chip.hidden=false;chip.textContent='🎆 Frohes neues Jahr '+b.y+'!';
  if(!celebrated&&b.m===1&&b.d===1&&b.h===0&&b.mi<2){celebrated=true;newYear(b.y);}
  else if(ovMode==='count')hideOverlay();
 }else{chip.hidden=false;chip.textContent='🎆 Silvester-Modus';}
 if(ovMode&&ovUntil&&Date.now()>ovUntil)hideOverlay();
 // Matchende feiern
 let ms2=[];try{ms2=Array.isArray(tournamentMatches)?tournamentMatches:[];}catch(_){}
 const fin=new Map(ms2.filter(m=>m.isFinished).map(m=>[m.id,m]));
 if(lastFinished)for(const [id,m] of fin)if(!lastFinished.has(id)&&ovMode!=='count'&&ovMode!=='ny'){const w=m.p1Legs>m.p2Legs?m.p1:m.p2Legs>m.p1Legs?m.p2:null;
  fireworks(5,.1);if($('view-tv')?.style.display==='block')overlay(`<div class="sv-win"><small>🎆 Sieg am Board ${m.board}</small><b>${String(w?.name||'Unentschieden').replace(/[<>&]/g,'')}</b><span>${m.p1Legs} : ${m.p2Legs}</span></div>`,'win',5000);}
 lastFinished=fin;
}
function newYear(y){fireworks(60,.2);overlay(`<div class="sv-ny"><small>🥂 Frohes neues Jahr</small><b>${y}</b><span>Gut Dart für das neue Jahr!</span><div class="sv-btns"><button type="button" data-sv="recap">🎬 Jahresrückblick ${y-1} zeigen</button><button type="button" data-sv="close">Schließen</button></div></div>`,'ny',120000);}

// ---------- Knöpfe ----------
function controls(){
 const c=$('view-tv')?.querySelector('.tv-controls');
 if(c&&!$('sv-toggle')){const b=document.createElement('button');b.type='button';b.id='sv-toggle';b.className='btn-sm btn-secondary';b.title='Silvester-Modus: auto (31.12. ab 17 Uhr) → an → aus';
  b.onclick=()=>{const v=get();set(v==='auto'?'on':v==='on'?'off':'auto');tick();if(active())fireworks(3,.12);};c.append(b);
  const t=document.createElement('button');t.type='button';t.id='sv-test';t.className='btn-sm btn-secondary';t.textContent='🎇 Feuerwerk';t.onclick=()=>fireworks(8,.15);c.append(t);}
 const setup=$('selectTournamentMode');
 if(setup&&!$('sv-preset')){const b=document.createElement('button');b.type='button';b.id='sv-preset';b.className='btn-sm btn-secondary';b.textContent='🎆 Silvester-Turnier';
  b.title='Voreinstellung: alle gegen alle, Best of 3, Silvester-Modus an';
  b.onclick=()=>{setup.value='roundRobin';setup.dispatchEvent(new Event('change'));const bo=$('selectBestOf');if(bo){bo.value='3';bo.dispatchEvent(new Event('input'));}set('on');tick();fireworks(3,.12);
   const hint=$('tournamentModeHint');if(hint)hint.insertAdjacentHTML('beforeend','<p class="sv-hint">🎆 Silvester-Turnier: alle gegen alle, Best of 3. Countdown, Feuerwerk und Jahresrückblick laufen auf dem TV.</p>');};
  setup.closest('.settings-row')?.append(b);}
}
setInterval(()=>{controls();tick();},1000);controls();tick();
window.dartSilvester={fireworks,newYear,active,msToNewYear,autoWindow};
})();

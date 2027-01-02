/* DartPro 0.79 – Checkout-Quiz: Wege zum Doppel lernen, ganz ohne Board.
   Ablauf: Übersicht → zehn Zahlen → auf die Scheibe tippen → sofort sehen, ob der Weg gut ist → Ergebnis.
   Runde des Tages (für alle gleich, zählt einmal), freies Üben in drei Stufen, Fehler wiederholen und die Checkout-Karte
   zum Nachschlagen. Alles bleibt auf diesem Gerät (localStorage). Rechenlogik: js/checkout-quiz-core.js. */
(function(){
'use strict';
const C=window.dartQuizCore;if(!C)return;
const $=id=>document.getElementById(id);
const KEY='dartpro.coquiz.v1',FACE=['🟥','🟨','🟩'];
const LEVEL={easy:['Leicht','2 bis 40'],mid:['Mittel','41 bis 80'],hard:['Schwer','81 bis 170']};
const std=r=>{try{return window.dartCheckout?.(r)||'';}catch(_){return '';}};
const today=()=>new Date().toLocaleDateString('sv-SE');
const nice=day=>day.split('-').reverse().join('.');

/* ---------- Gespeicherter Stand ---------- */
const S={seen:{},runs:{daily:null,practice:null},done:null,streak:null};
const okRun=r=>r&&Array.isArray(r.q)&&r.q.length>0&&r.q.every(n=>Number.isInteger(n)&&n>1&&n<171)&&Array.isArray(r.a)&&r.a.every(a=>a&&[0,1,2].includes(a.g))&&r.a.length<=r.q.length;
try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&typeof x==='object'){
 if(x.seen&&typeof x.seen==='object')for(const r of C.ALL_RESTS)if([0,1,2].includes(x.seen[r]))S.seen[r]=x.seen[r];
 for(const k of ['daily','practice'])if(okRun(x.runs?.[k])&&x.runs[k].a.length<x.runs[k].q.length)S.runs[k]=x.runs[k];
 if(okRun(x.done)&&typeof x.done.day==='string')S.done=x.done;
 if(x.streak&&typeof x.streak.last==='string'&&x.streak.n>0)S.streak=x.streak;}}catch(_){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(_){}}
const doneToday=()=>S.done?.day===today()?S.done:null;
const dailyRun=()=>S.runs.daily?.day===today()?S.runs.daily:null;
const streakNow=()=>S.streak&&(S.streak.last===today()||S.streak.last===C.dayBefore(today()))?S.streak.n:0;
const mastered=([a,b])=>C.ALL_RESTS.filter(r=>r>=a&&r<=b&&S.seen[r]===2).length;

let root=null,screen='hub',run=null,hits=[],fb=null,hint=false,t0=0,picked=0,result=null,live=null;

/* ---------- Dartscheibe ---------- */
const R=[11,24,47,65,82,100],pt=(r,deg)=>{const a=(deg-90)*Math.PI/180;return [(r*Math.cos(a)).toFixed(2),(r*Math.sin(a)).toFixed(2)];};
const sector=(i,a,b)=>{const s=i*18-9,e=s+18;return `M${pt(a,s)}L${pt(b,s)}A${b} ${b} 0 0 1 ${pt(b,e)}L${pt(a,e)}A${a} ${a} 0 0 0 ${pt(a,s)}Z`;};
const spoken=h=>h.base===25?(h.mult===2?'Bull, 50':'25'):['','','Doppel ','Triple '][h.mult]+h.base;
function center(h){if(h.base===25)return h.mult===2?[0,0]:pt(17.5,45);return pt(h.mult===3?56:h.mult===2?91:73.5,C.BOARD.indexOf(h.base)*18);}
function board(pins=[],cls='',act=false){
 const f=(n,m,c,d)=>`<path class="${c}" d="${d}" data-f="${n}:${m}"${act?` role="button" tabindex="0" aria-label="${spoken({base:n,mult:m})}"`:''}/>`;
 let s='<circle r="117" class="rim"/>';
 C.BOARD.forEach((n,i)=>{const o=i%2?'l':'d',q=i%2?'g':'r';s+=f(n,1,o,sector(i,R[1],R[2])+sector(i,R[3],R[4]))+f(n,3,q,sector(i,R[2],R[3]))+f(n,2,q,sector(i,R[4],R[5]));const [x,y]=pt(108.5,i*18);s+=`<text x="${x}" y="${y}" dy=".36em">${n}</text>`;});
 s+=(act?'<circle r="24" class="g" data-f="25:1" role="button" tabindex="0" aria-label="25"/><circle r="11" class="r" data-f="25:2" role="button" tabindex="0" aria-label="Bull, 50"/>':'<circle r="24" class="g"/><circle r="11" class="r"/>');
 const at={};s+=pins.map((h,i)=>{const k=C.label(h),n=at[k]=(at[k]||0)+1,[x,y]=center(h);return `<g class="pin" transform="translate(${+x+(n-1)*13} ${+y+(n-1)*4})"><circle r="8.5"/><text dy=".36em">${i+1}</text></g>`;}).join('');
 return `<svg class="cq-board ${cls}" viewBox="-119 -119 238 238" ${act?'role="group" aria-label="Dartscheibe: Feld antippen"':'role="img" aria-label="Dartscheibe'+(pins.length?' mit dem Weg '+C.text(pins):'')+'"'}>${s}</svg>`;}
function fieldAt(svg,e){const b=svg.getBoundingClientRect(),k=238/Math.min(b.width,b.height),x=(e.clientX-b.left-b.width/2)*k,y=(e.clientY-b.top-b.height/2)*k,r=Math.hypot(x,y);
 if(r>105)return null;if(r<=R[0])return {base:25,mult:2};if(r<=R[1])return {base:25,mult:1};
 const i=Math.round(((Math.atan2(y,x)*180/Math.PI+90+360)%360)/18)%20;return {base:C.BOARD[i],mult:r>R[2]&&r<=R[3]?3:r>R[4]?2:1};}

/* ---------- Ablauf ---------- */
function startDaily(){if(doneToday()){result={...S.done,kind:'daily'};go('end');return;}if(!dailyRun())S.runs.daily={day:today(),q:C.daily(today()),a:[]};play('daily');}
function startPractice(level){const q=level==='repeat'?C.repeat(S.seen):C.practice(level,S.seen);if(!q.length)return;S.runs.practice={level,q,a:[]};play('practice');}
function play(kind){run=S.runs[kind];if(!run)return;run.kind=kind;save();next();}
function next(){hits=[];fb=null;hint=false;live=null;if(run.a.length>=run.q.length){result=run;run=null;go('end');return;}t0=Date.now();go('play');}
function answer(list){
 const rest=run.q[run.a.length];fb=C.judge(rest,list,std(rest),hint);fb.q=rest;fb.hits=list;
 run.a.push({g:fb.grade,w:list===null?'geht nicht':C.text(list),t:Math.min(90,Math.round((Date.now()-t0)/1000))});
 S.seen[rest]=fb.grade;
 if(run.a.length>=run.q.length){S.runs[run.kind]=null;if(run.kind==='daily'){S.done={day:run.day,q:run.q,a:run.a};S.streak=C.streak(S.streak,run.day);}}
 save();try{navigator.vibrate?.(fb.grade===2?25:fb.grade?15:[30,50,30]);}catch(_){}
 render();$('cq-next')?.focus({preventScroll:true});}
function throwAt(h){if(!run||fb)return;hits.push(h);const s=C.state(run.q[run.a.length],hits).s;if(s==='open')render();else answer(hits.slice());}

/* ---------- Texte ---------- */
function explain(f){
 const b=C.text(f.best).replace(/ · /g,'\u00a0·\u00a0'),last=f.hits?.[f.hits.length-1];
 const T={best:['Perfekt!','Genau das ist der Weg.'],app:['Richtig!',`Mehr Sicherheit bringt ${b}.`],equal:['Stark!',`Genauso gut wie ${b}.`],trap:['Gut aufgepasst!',`${f.q} geht mit drei Pfeilen nicht.`],
  hint:['Mit Tipp geschafft',`Der übliche Weg: ${b}.`],longer:['Geht auf',`Einfacher mit weniger Pfeilen: ${b}.`],bull:['Geht auf',`Das Bull ist klein. Leichter: ${b}.`],
  odd:['Geht auf',`Triffst du nur die einfache ${last?.base}, ist der Rest ungerade. Besser: ${b}.`],chance:['Geht auf',`Mehr Chancen hast du mit ${b}.`],
  bust:['Überworfen',`${f.rest<0?-f.rest+' zu viel. ':''}Richtig: ${b}`],one:['Rest 1 geht nicht',`Richtig: ${b}`],nodouble:['Das Doppel fehlt',`Richtig: ${b}`],
  short:['Nicht aus',`${f.rest} übrig. Richtig: ${b}`],possible:['Doch, das geht!',`Mit ${b}`],trapmiss:['Das war eine Falle',`${f.q} geht mit drei Pfeilen gar nicht.`]}[f.why];
 return {head:T[0],line:T[1],more:f.grade===1&&f.why!=='hint'?'':fact(f.q,f.best)};}
function fact(rest,best){
 if(!best.length)return 'Diese sieben gehen nie: '+C.NOT.join(', ')+'.';
 const f=C.fallback(rest,best);if(f)return `Nur die einfache ${f.single} getroffen? ${f.can?f.rest+' geht noch mit zwei Pfeilen.':'Dann stell dir ein Doppel für die nächste Aufnahme.'}`;
 const l=best[best.length-1];if(l.base<25&&l.base%2===0&&l.base>2)return `Bleibt der Pfeil in der einfachen ${l.base} hängen, hast du als Nächstes D${l.base/2}.`;return '';}
const headline=p=>p>=28?'Checkout-König!':p>=24?'Richtig stark!':p>=17?'Gute Runde!':p>=9?'Das wird!':'Dranbleiben!';
const clock=a=>{const s=a.reduce((n,x)=>n+(+x.t||0),0);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' min';};
const squares=a=>a.map(x=>`<i class="g${x.g}"></i>`).join('');

/* ---------- Ansichten ---------- */
const head=(title,back)=>`<header class="cq-head">${back?'<button type="button" class="cq-ic" data-cq="hub" aria-label="Zurück">‹</button>':''}<h2>${title}</h2><button type="button" class="cq-ic" data-cq="close" aria-label="Schließen">✕</button></header>`;
function hubView(){
 const d=doneToday(),r=dailyRun(),p=S.runs.practice,bad=C.wrong(S.seen).length,all=C.ALL_RESTS.filter(x=>S.seen[x]===2).length,n=streakNow();
 return head('Checkout-Quiz')+`<div class="cq-body"><p class="cq-lead">Welcher Weg führt zum Doppel? Tipp auf die Scheibe und lern die Checkouts, ganz ohne Board.</p>
 <section class="cq-day"><div class="cq-row"><h3>Runde des Tages</h3><span>${n>1?'🔥 '+n+' Tage in Folge':nice(today()).slice(0,6)}</span></div>
 ${d?`<div class="cq-sum"><b>${C.points(d.a)}</b><span>von ${d.q.length*3} Punkten</span></div><div class="cq-sq">${squares(d.a)}</div><div class="cq-two"><button type="button" class="cq-sec" data-cq="daily">Auflösung</button><button type="button" class="cq-main" data-cq="share">Teilen</button></div><p class="cq-note">Morgen gibt es zehn neue Zahlen.</p>`
 :`<p>Zehn Zahlen, heute für alle im Verein dieselben. Du hast einen Versuch. Wer schafft 30 Punkte?</p><button type="button" class="cq-main" data-cq="daily">${r?`Weiter mit Zahl ${r.a.length+1}`:'Los geht’s'}</button>`}</section>
 <section class="cq-card"><div class="cq-row"><h3>Frei üben</h3><span>so oft du willst</span></div>
 ${p?`<button type="button" class="cq-wide" data-cq="resume"><b>Runde fortsetzen</b><small>${p.level==='repeat'?'Wiederholung':LEVEL[p.level]?.[0]||'Üben'} · Zahl ${p.a.length+1} von ${p.q.length}</small><i aria-hidden="true">›</i></button>`:''}
 <div class="cq-levels">${Object.entries(LEVEL).map(([k,[t,s]])=>{const [a,b]=C.LEVELS[k],m=mastered([a,b]),of=b-a+1;return `<button type="button" data-level="${k}"><b>${t}</b><small>${s}</small><u><em style="width:${Math.round(100*m/of)}%"></em></u><small>${m} von ${of} sitzen</small></button>`;}).join('')}</div>
 ${bad?`<button type="button" class="cq-wide" data-level="repeat"><b>Fehler wiederholen</b><small>${bad} ${bad===1?'Zahl sitzt':'Zahlen sitzen'} noch nicht</small><i aria-hidden="true">›</i></button>`:''}</section>
 <section class="cq-card"><button type="button" class="cq-wide cq-maplink" data-cq="map"><b>Checkout-Karte</b><small>${all} von ${C.ALL_RESTS.length} Zahlen sitzen · jeden Weg nachschlagen</small><i aria-hidden="true">›</i></button></section></div>`;}
function slots(list,rest,done){let r=rest;return [0,1,2].map(i=>{const h=list[i];if(h)r-=C.val(h);return `<span class="${h?(h.mult===3?'t':h.mult===2?'d':'s'):!done&&i===list.length?'now':''}"><b>${h?C.label(h):i+1}</b><small>${h?(r>0?'Rest '+r:r===0?'aus!':'zu viel'):'Pfeil'}</small></span>`;}).join('');}
function playView(){
 const i=fb?run.a.length-1:run.a.length,rest=run.q[i],s=C.state(rest,hits),t=run.kind==='daily'?'Runde des Tages':run.level==='repeat'?'Wiederholung':LEVEL[run.level]?.[0]||'Üben';
 const e=fb&&explain(fb),show=fb?(fb.grade===2&&fb.hits?fb.hits:fb.best):hits,tip=hint&&!fb?C.bestWay(rest,std(rest))[0]:null;
 return head(t,true)+`<div class="cq-play"><div class="cq-dots" role="img" aria-label="Zahl ${i+1} von ${run.q.length}">${run.q.map((_,n)=>`<i class="${run.a[n]?'g'+run.a[n].g:n===i?'cur':''}"></i>`).join('')}</div>
 <div class="cq-top"><div class="cq-rest"><small>${hits.length&&!fb?'Noch':'Rest'}</small><strong>${fb?rest:s.rest}</strong></div><div class="cq-slots" aria-live="polite">${slots(fb?fb.hits||[]:hits,rest,!!fb)}</div></div>
 <div class="cq-stage">${board(show,fb?(fb.grade===2?'won':'sol'):'',!fb)}</div>
 ${fb?`<div class="cq-foot cq-fb g${fb.grade}" role="status"><div><h3>${e.head}<em>${[0,2,3][fb.grade]?'+'+[0,2,3][fb.grade]:'0'}</em></h3><p>${e.line}</p>${e.more?`<p class="cq-note">${e.more}</p>`:''}</div><button type="button" class="cq-main" id="cq-next" data-cq="next">${run.a.length>=run.q.length?'Zum Ergebnis':'Weiter'}</button></div>`
 :`<div class="cq-foot"><p class="cq-help">${hint?(tip?`Tipp: Fang mit <b>${C.label(tip)}</b> an.`:'Tipp: Rechne genau nach. Nicht jede Zahl geht.'):hits.length?'Und der nächste Pfeil?':i?'Wohin geht dein erster Pfeil?':'Wie machst du das mit drei Pfeilen aus? Tipp auf die Felder. Du kannst den Finger schieben, bevor du loslässt.'}</p>
 <div class="cq-tools"><button type="button" data-cq="undo"${hits.length?'':' disabled'}>Zurück</button><button type="button" data-cq="hint"${hint||hits.length?' disabled':''}>Tipp</button><button type="button" data-cq="no"${hits.length?' disabled':''}>Geht nicht</button></div></div>`}</div>`;}
function endView(){
 const r=result,p=C.points(r.a),max=r.q.length*3,daily=r.kind==='daily',pct=p/max*30;
 return head('Ergebnis',true)+`<div class="cq-body"><section class="cq-win"><h3>${headline(pct)}</h3><div class="cq-sum"><b>${p}</b><span>von ${max} Punkten</span></div><div class="cq-sq">${squares(r.a)}</div><small>${daily?nice(r.day)+' · ':''}${clock(r.a)}${daily&&streakNow()>1?' · 🔥 '+streakNow()+' Tage in Folge':''}</small></section>
 <section class="cq-card"><h3>Alle Wege</h3><ol class="cq-list">${r.q.map((q,i)=>{const a=r.a[i],b=C.text(C.bestWay(q,std(q)))||'geht nicht';return `<li><button type="button" data-look="${q}"><i class="g${a.g}"></i><b>${q}</b><span>${a.g===2?safe(a.w):b}${a.g===2||a.w===b?'':`<small>du: ${safe(a.w)}</small>`}</span></button></li>`;}).join('')}</ol></section></div>
 <footer class="cq-bar">${daily?'<button type="button" class="cq-sec" data-cq="hub">Weiter üben</button><button type="button" class="cq-main" data-cq="share">Teilen</button>':`<button type="button" class="cq-sec" data-cq="hub">Übersicht</button><button type="button" class="cq-main" data-level="${r.level}"${r.level==='repeat'&&!C.wrong(S.seen).length?' disabled':''}>Neue Runde</button>`}</footer>`;}
const safe=s=>String(s??'').replace(/[^\wäöü ·]/gi,'');
function mapView(){
 const all=C.ALL_RESTS.filter(x=>S.seen[x]===2).length,w=picked?C.bestWay(picked,std(picked)):[];
 return head('Checkout-Karte',true)+`<div class="cq-body"><p class="cq-lead">${all?`<b>${all}</b> von ${C.ALL_RESTS.length} Zahlen sitzen schon.`:'Hier wird jede Zahl grün, die du im Quiz richtig löst.'} Tipp auf eine Zahl und du siehst den Weg.</p>
 <div class="cq-map">${C.ALL_RESTS.map(r=>`<button type="button" data-look="${r}" class="${S.seen[r]==null?'':'g'+S.seen[r]}"${r===picked?' aria-current="true"':''}>${r}</button>`).join('')}</div>
 <p class="cq-legend"><span><i class="g2"></i>sitzt</span><span><i class="g1"></i>fast</span><span><i class="g0"></i>noch üben</span></p></div>
 ${picked?`<footer class="cq-look" role="status">${board(w,'sol')}<div><strong>${picked}</strong><b>${C.text(w)||'Geht nicht'}</b><p class="cq-note">${fact(picked,w)}</p></div></footer>`:''}`;}
function render(){if(!root||root.hidden){tile();return;}
 const b=root.querySelector('.cq-body'),keep=b&&root.dataset.screen===screen?b.scrollTop:0;
 root.dataset.screen=screen;root.innerHTML={hub:hubView,play:playView,end:endView,map:mapView}[screen]();
 const n=root.querySelector('.cq-body');if(n)n.scrollTop=keep;tile();}
function go(s){screen=s;render();if(s==='end'&&C.points(result.a)>=result.q.length*2.4&&!result.party){result.party=true;confetti();}}
/* Einmal Konfetti, danach räumt es sich selbst weg */
function confetti(){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const c=document.createElement('div');c.className='cq-conf';c.setAttribute('aria-hidden','true');
 c.innerHTML=Array.from({length:36},(_,i)=>`<i style="left:${Math.random()*100}%;background:${['#62d35b','#f5c542','#fff','#ff7a7f'][i%4]};animation-delay:${(Math.random()*.7).toFixed(2)}s"></i>`).join('');root.append(c);setTimeout(()=>c.remove(),3400);}

/* ---------- Bedienung ---------- */
function onClick(e){const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(d.level){startPractice(d.level);return;}
 if(d.look){picked=+d.look;if(screen!=='map')go('map');else render();root.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});return;}
 switch(d.cq){
  case 'close':close();break;
  case 'hub':run=null;fb=null;hits=[];go('hub');break;
  case 'daily':startDaily();break;
  case 'resume':play('practice');break;
  case 'map':picked=0;go('map');break;
  case 'next':next();break;
  case 'undo':hits.pop();render();break;
  case 'hint':hint=true;render();break;
  case 'no':answer(null);break;
  case 'share':share();break;}}
/* Zielen wie auf einer Handytastatur: Finger auflegen, zurechtschieben, loslassen */
function aimAt(e,svg){const h=fieldAt(svg,e);live=h;svg.querySelector('.hot')?.classList.remove('hot');const s=root.querySelector('.cq-slots .now');
 if(h)svg.querySelector(`[data-f="${h.base}:${h.mult}"]`)?.classList.add('hot');
 if(s){s.classList.toggle('aim',!!h);s.querySelector('b').textContent=h?C.label(h):hits.length+1;s.querySelector('small').textContent=h?C.val(h)+(C.val(h)===1?' Punkt':' Punkte'):'Pfeil';}}
let held=null;
function onDown(e){const svg=e.target.closest('.cq-stage .cq-board');if(!svg||fb||screen!=='play'||held||e.button)return;held={id:e.pointerId,svg};e.preventDefault();try{svg.setPointerCapture(e.pointerId);}catch(_){}aimAt(e,svg);}
function onMove(e){if(held&&e.pointerId===held.id)aimAt(e,held.svg);}
function onUp(e){if(!held||e.pointerId!==held.id)return;const svg=held.svg;held=null;if(e.type==='pointerup'){aimAt(e,svg);if(live){const h=live;live=null;throwAt(h);return;}}live=null;render();}
function shareText(){const d=S.done,sq=d.a.map(x=>FACE[x.g]),n=streakNow();return `🎯 Checkout-Quiz ${nice(d.day)}\n${C.points(d.a)} von ${d.q.length*3} Punkten${n>1?' · 🔥 '+n+' Tage':''}\n${sq.slice(0,5).join('')}\n${sq.slice(5).join('')}\nSchaffst du mehr? ${location.origin}/#quiz`;}
async function share(){if(!S.done)return;const t=shareText();try{if(navigator.share){await navigator.share({text:t});return;}}catch(e){if(e?.name==='AbortError')return;}
 try{await navigator.clipboard.writeText(t);toast('Ergebnis kopiert');}catch(_){prompt('Ergebnis kopieren:',t);}}
let tt=null;function toast(t){let el=$('cq-toast');if(!el){el=document.createElement('div');el.id='cq-toast';el.setAttribute('role','status');document.body.append(el);}el.textContent=t;el.hidden=false;clearTimeout(tt);tt=setTimeout(()=>{el.hidden=true;},2600);}

function ensure(){if(root)return;root=document.createElement('div');root.id='cq-app';root.tabIndex=-1;root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Checkout-Quiz');document.body.append(root);
 root.addEventListener('click',onClick);root.addEventListener('pointerdown',onDown);root.addEventListener('pointermove',onMove);root.addEventListener('pointerup',onUp);root.addEventListener('pointercancel',onUp);
 root.addEventListener('keydown',e=>{const f=e.target.dataset?.f;if(f&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const [base,mult]=f.split(':').map(Number);throwAt({base,mult});}});}
function open(){ensure();root.hidden=false;document.documentElement.classList.add('cq-open');run=null;fb=null;hits=[];held=null;go('hub');root.focus({preventScroll:true});}
function close(){if(!root)return;root.hidden=true;root.innerHTML='';run=null;fb=null;hits=[];held=null;screen='hub';document.documentElement.classList.remove('cq-open');tile();}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root&&!root.hidden)close();});

/* ---------- Einstieg: Startseite und Link aus dem geteilten Ergebnis ---------- */
const ICON='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1.9-1.1 1.7M12 16.8v.1"/></svg>';
function tile(){const links=document.querySelector('#view-home .home-links');if(!links)return;let b=$('cq-home');
 if(!b){b=document.createElement('button');b.type='button';b.id='cq-home';b.innerHTML=`<span class="club-icon" aria-hidden="true">${ICON}</span><strong>Checkout-Quiz</strong><span></span>`;b.onclick=open;links.append(b);}
 const d=doneToday();b.lastElementChild.textContent=d?`Heute ${C.points(d.a)} von ${d.q.length*3} Punkten`:'Runde des Tages offen';}
function fromLink(){if(location.hash!=='#quiz')return;history.replaceState(null,'',location.pathname+location.search);open();}
tile();setTimeout(tile,1500);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tile();if(root&&!root.hidden&&screen==='hub')render();}});
setTimeout(fromLink,600);window.addEventListener('hashchange',fromLink);
window.dpCheckoutQuiz={open,close,state:()=>S,shareText};
})();

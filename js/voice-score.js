/* 0.77: Punkte per Sprache eingeben.
   „hundertvierzig“ → Aufnahme 140 · „Triple 20, Single 5, Double 16“ → drei Einzelpfeile.
   Funktioniert im Turnier-Scorer und in Training, Bot-Spiel, Einzeltraining und Bermuda. */
(function(){
'use strict';
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const $=id=>document.getElementById(id);
const LS='dartpro.voicescore.v1';
const conf=(()=>{try{return JSON.parse(localStorage.getItem(LS)||'{}')||{};}catch(_){return {};}})();
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(conf));}catch(_){}};

/* ---------- Zahlwörter ---------- */
const ONES={null:0,eins:1,ein:1,eine:1,einen:1,zwei:2,zwo:2,drei:3,vier:4,fünf:5,fuenf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,elf:11,zwölf:12,zwoelf:12,dreizehn:13,vierzehn:14,fünfzehn:15,fuenfzehn:15,sechzehn:16,siebzehn:17,achtzehn:18,neunzehn:19};
const TENS={zwanzig:20,dreißig:30,dreissig:30,vierzig:40,fünfzig:50,fuenfzig:50,sechzig:60,siebzig:70,achtzig:80,neunzig:90};
function word2num(w){
 if(/^\d+$/.test(w))return +w;
 let n=0,s=w;
 const h=/^(ein|eins|zwei)?hundert(und)?/.exec(s);
 if(h){n+=(h[1]==='zwei'?200:100);s=s.slice(h[0].length);if(!s)return n;}
 if(ONES[s]!=null)return n+ONES[s];
 if(TENS[s]!=null)return n+TENS[s];
 const m=/^(ein|zwei|drei|vier|fünf|fuenf|sechs|sieben|acht|neun)und(zwanzig|dreißig|dreissig|vierzig|fünfzig|fuenfzig|sechzig|siebzig|achtzig|neunzig)$/.exec(s);
 if(m)return n+(ONES[m[1]==='ein'?'eins':m[1]])+TENS[m[2]];
 return null;
}
const MULT={triple:3,treble:3,tripel:3,trippel:3,dreifach:3,dreifache:3,t:3,double:2,doppel:2,doppelt:2,doppelte:2,dabbel:2,d:2,single:1,einfach:1,einfache:1,s:1};
const MISS=new Set(['miss','fehlwurf','fehler','daneben','vorbei','nix','nichts','out','draußen','draussen']);
const FILL=new Set(['und','dann','die','der','das','punkte','punkt','pfeil','pfeile','ich','habe','hab','geworfen','also','ok','okay','bitte','mit','so','äh','ähm','eh']);
/* Gibt {total} oder {darts:[{base,mult}]} oder null zurück. */
function parse(text){
 let t=String(text||'').toLowerCase().replace(/[.,;:!?]/g,' ').replace(/(\d)\s*-\s*(\d)/g,'$1 $2');
 t=t.replace(/\bno\s*score\b/g,' 0 ').replace(/\bbull\s*'?s?\s*eye\b/g,' bull ').replace(/\bbullseye\b/g,' bull ');
 t=t.replace(/\bhundert\s+und\s+/g,'hundertund').replace(/\bhundert\s+(?=[a-zäöü])/g,'hundert').replace(/\b(ein|zwei)\s+hundert/g,'$1hundert');
 t=t.replace(/\b([tds])\s*(\d{1,2})\b/g,'$1 $2');
 const tok=t.split(/\s+/).filter(Boolean);
 const darts=[];let mult=null,sawMult=false,numbers=0,bad=0;
 for(let i=0;i<tok.length;i++){
  const w=tok[i];
  if(MULT[w]!=null){mult=MULT[w];sawMult=true;continue;}
  if(MISS.has(w)){darts.push({base:0,mult:1});mult=null;sawMult=true;continue;}
  if(w==='bull'||w==='bulls'){darts.push({base:25,mult:mult===1?1:2});mult=null;sawMult=true;continue;}
  if(w==='outer'||w==='halb'){mult=1;continue;}
  if(FILL.has(w))continue;
  const n=word2num(w);
  if(n==null){bad++;continue;}
  numbers++;
  if(n===25){darts.push({base:25,mult:mult===2?2:1});mult=null;continue;}
  if(n===50&&mult==null&&darts.length&&numbers>1){darts.push({base:25,mult:2});continue;}
  darts.push({base:n,mult:mult||1});mult=null;
 }
 if(bad>2&&!darts.length)return null;
 if(!darts.length)return null;
 // Eine einzelne Zahl ohne „Single/Double/Triple“ ist die ganze Aufnahme
 if(darts.length===1&&!sawMult&&darts[0].mult===1){const v=darts[0].base;if(v>=0&&v<=180)return {total:v};return null;}
 if(darts.length>3)return null;
 for(const d of darts){
  if(d.base===25){if(d.mult===3)return null;continue;}
  if(d.base<0||d.base>20)return null;
 }
 return {darts};
}
const value=d=>d.base===25?(d.mult===2?50:25):d.base*d.mult;
const label=d=>d.base===0?'Fehlwurf':d.base===25?(d.mult===2?'Bull':'25'):(d.mult===3?'T':d.mult===2?'D':'')+d.base;
const IMPOSSIBLE=new Set([163,166,169,172,173,175,176,178,179]);

/* Gesamtpunkte in plausible Einzelpfeile zerlegen (für Training/Bot, die Pfeile brauchen) */
const ALL=(()=>{const a=[];for(let b=20;b>=1;b--)a.push({base:b,mult:3});a.push({base:25,mult:2});for(let b=20;b>=1;b--)a.push({base:b,mult:2});a.push({base:25,mult:1});for(let b=20;b>=1;b--)a.push({base:b,mult:1});return a;})();
const PREF=['3:20','1:20','3:19','1:19','3:18','1:18','1:5','1:1'];
ALL.sort((x,y)=>{const a=PREF.indexOf(x.mult+':'+x.base),b=PREF.indexOf(y.mult+':'+y.base);return (a<0?99:a)-(b<0?99:b);});
function prefix(left,k){if(left===0)return [];if(k===0)return null;
 for(const x of ALL){const v=value(x);if(v<=left){const r=prefix(left-v,k-1);if(r)return [x,...r];}}return null;}
/* Checkout: so wenige Pfeile wie möglich. Sonst immer eine volle Aufnahme mit 3 Pfeilen, damit der Nächste dran ist.
   rest: aktueller Rest. Bei einem Überwurf darf der Rest unterwegs nicht genau auf 0 fallen (sonst zählte es als Leg). */
function split(total,finishDouble,rest){
 if(!finishDouble)return total===rest?prefix(total,3):visit(total,rest);
 const doubles=ALL.filter(x=>x.mult===2&&x.base!==25).concat([{base:25,mult:2}]);
 for(const n of [0,1,2])for(const d of doubles){const rem=total-value(d);if(rem<0)continue;const p=prefix(rem,n);if(p&&p.length===n)return [...p,d];}
 return null;
}
const MISSED={base:0,mult:1};
/* Checkout mit genau n Darts: kürzester Weg, davor Fehlwürfe (40 mit 3 Darts = Fehlwurf · Fehlwurf · D20). */
function checkout(total,finishDouble,n){
 let way=null;
 if(finishDouble)way=split(total,true,total);else for(let k=1;k<=3&&!way;k++)way=prefix(total,k);
 return !way||way.length>n?null:[...Array.from({length:n-way.length},()=>({...MISSED})),...way];
}
function visit(total,rest){
 // zuerst ohne Fehlwurf (60 = 20 · 20 · 20), erst danach mit (1 = 1 · Fehlwurf · Fehlwurf)
 for(const list of [ALL,[...ALL,MISSED]])for(const a of list)for(const b of list){
  const two=value(a)+value(b);if(two>total||value(a)===rest||two===rest)continue;
  const c=list.find(x=>value(x)===total-two);if(c)return [a,b,c];
 }
 return rest==null?null:visit(total); // nur 180 bei Rest 60/120: geht nicht anders
}

/* ---------- Ziele ---------- */
const SOURCES=[['Team-Duell',()=>window.dpTeamDuel?.camera],['Fernduell',()=>window.dpRemoteDuel?.camera],['Training',()=>window.dartTrainingUI?.camera],['Bot-Spiel',()=>window.dartClassicBotCamera],['Einzeltraining',()=>window.dartGrowth?.camera],['Bermuda',()=>window.dartBermuda?.camera]];
function tourOpen(){const o=$('liveScorerOverlay');try{return !!o&&getComputedStyle(o).display!=='none'&&typeof activeMatch!=='undefined'&&!!activeMatch&&!activeMatch.isFinished;}catch(_){return false;}}
function target(){
 if(tourOpen())return {kind:'tour'};
 for(const [name,f] of SOURCES){const m=f();try{const g=m&&m.game&&m.game();if(g)return {kind:'cam',name,m,g};}catch(_){}}
 return null;
}
function x01(g){return g.mode==='x01'||(g.mode==null&&typeof g.players?.[g.turn]?.score==='number');}

function applyTour(r){
 if(r.total!=null){
  if(IMPOSSIBLE.has(r.total))return {err:`${r.total} kann man mit 3 Pfeilen nicht werfen.`};
  for(let i=0;i<4;i++)window.pressManualKey('BACK');
  for(const c of String(r.total))window.pressManualKey(c);
  window.pressManualKey('ENTER');return {ok:`${r.total} eingetragen`};
 }
 const done=(typeof singleDartsThrown!=='undefined'?singleDartsThrown.length:0);
 if(done+r.darts.length>3)return {err:'In dieser Aufnahme sind schon Pfeile eingetragen.'};
 for(const d of r.darts){window.setMultiplier(d.base===25?(d.mult===2?2:1):d.mult);window.pressSingleDartKey(d.base===25?25:d.base);}
 return {ok:r.darts.map(label).join(' · ')+' = '+r.darts.reduce((n,d)=>n+value(d),0)};
}
const dartsText=n=>n===1?'1 Dart':n+' Darts';
function applyCam(t,r,used){
 const {m,g}=t;let out=false;
 if(m.ready&&!m.ready())return {err:'Gerade ist der Bot am Zug.'};
 let darts=r.darts;
 if(r.total!=null){
  if(!x01(g))return {err:'Bei diesem Spiel bitte die einzelnen Pfeile sagen, z. B. „Triple 20, 5, Double 16“.'};
  if(IMPOSSIBLE.has(r.total)||r.total>180)return {err:`${r.total} kann man mit 3 Pfeilen nicht werfen.`};
  if(m.hasDraft&&m.hasDraft())return {err:'In dieser Aufnahme sind schon Pfeile eingetragen. Bitte die restlichen Pfeile einzeln ansagen.'};
  const rest=Number(g.players[g.turn].score);const fin=g.finish==='double'||g.finish==null&&g.mode==='x01'&&g.finish!=='straight';
  out=r.total===rest;
  if(out){
   const can=[1,2,3].filter(n=>checkout(rest,fin,n));
   if(!can.length)return {err:`${rest} lässt sich so nicht auschecken.`};
   if(used==null&&can.length>1)return {ask:can,total:rest}; // erst fragen, damit Average und Statistik stimmen
   used=used??can[0];if(!can.includes(used))return {err:`${rest} geht nicht mit ${dartsText(used)}.`};
   darts=checkout(rest,fin,used);
  }else darts=split(r.total,false,rest);
  if(!darts)return {err:`${r.total} konnte nicht eingetragen werden.`};
 }
 const C=window.dartTrainingCore;const hits=darts.map(d=>{const h=C?C.hit(d.base,d.base===25?(d.mult===2?2:1):d.mult):{...d};if(h.value==null)h.value=value(d);return h;});
 // nur so viele Pfeile, wie die Aufnahme braucht (z. B. Checkout nach 2 Pfeilen)
 let use=hits;
 if(m.complete){for(let i=1;i<=hits.length;i++){if(m.complete(hits.slice(0,i))){use=hits.slice(0,i);break;}}}
 m.submit(use);
 return {ok:out?`Checkout ${r.total} mit ${dartsText(use.length)}`:r.total!=null?r.total+' eingetragen':darts.slice(0,use.length).map(label).join(' · ')};
}

/* ---------- Oberfläche ---------- */
let rec=null,listening=false,wantOn=false,timer=null,pending=null,asked=null;
const bar=document.createElement('div');bar.className='vs-bar';bar.id='vs-bar';
bar.innerHTML=`<button type="button" class="vs-mic" id="vs-mic" aria-label="Punkte ansagen"><span class="vs-ico">🎤</span><span class="vs-txt"><b>Ansagen</b><small>„hundertvierzig“ · „Triple 20, 5, Double 16“</small></span></button>
<label class="vs-keep" title="Mikrofon bleibt nach jeder Aufnahme an"><input type="checkbox" id="vs-keep"${conf.keep?' checked':''}><span>Mikro<br>bleibt an</span></label>`;
const chip=document.createElement('div');chip.className='vs-chip';chip.id='vs-chip';chip.hidden=true;document.body.append(chip);
function place(){
 if(asked&&!stillAsked())closeAsk();
 if(!SR){bar.remove();return;}
 const t=target();let anchor=null;
 if(t?.kind==='tour'){const o=$('liveScorerOverlay');anchor=o&&o.querySelector('.scorer-input-section');}
 else if(t?.kind==='cam'){anchor=t.m.before;}
 if(!anchor){if(bar.isConnected&&!listening)bar.remove();return;}
 if(t.kind==='tour'){if(bar.nextElementSibling!==anchor||!bar.isConnected)anchor.before(bar);}
 else if(bar.parentNode!==anchor||anchor.firstElementChild!==bar)anchor.prepend(bar);
}
function status(on,text){const b=$('vs-mic');if(!b)return;b.classList.toggle('on',on);b.querySelector('b').textContent=on?'Ich höre zu …':'Ansagen';if(text!=null)b.querySelector('small').textContent=text;}
function say(msg,kind){asked=null;chip.textContent=msg;chip.className='vs-chip '+(kind||'');chip.hidden=false;clearTimeout(chip._t);chip._t=setTimeout(()=>{chip.hidden=true;},kind==='err'?3800:2200);}
/* Checkout angesagt: „Mit wie vielen Darts?“ – Antwort per Knopf oder Stimme („zwei“). */
const stamp=t=>JSON.stringify([t.name,t.g.turn,t.g.leg,t.g.players.map(p=>[p.score,p.darts,p.legs]),t.m.hasDraft?!!t.m.hasDraft():false]);
function askDarts(t,r,can){
 clearTimeout(chip._t);asked={r,can,stamp:stamp(t)};
 chip.innerHTML=`<b>Checkout ${r.total}! Mit wie vielen Darts?</b><div>${can.map(n=>`<button type="button" data-vs-darts="${n}" aria-label="${dartsText(n)}">${n}</button>`).join('')}</div><button type="button" class="vs-no" data-vs="no">Abbrechen</button>`;
 chip.className='vs-chip ask darts';chip.hidden=false;
}
function stillAsked(){const t=target();return !!asked&&t?.kind==='cam'&&stamp(t)===asked.stamp;}
function closeAsk(){asked=null;chip.hidden=true;}
function answer(n){
 if(!asked)return;
 if(!stillAsked()){say('Der Spielstand hat sich geändert. Bitte noch einmal ansagen.','err');return;}
 const r=asked.r;let res;try{res=applyCam(target(),r,n);}catch(e){res={err:'Konnte nicht eintragen: '+(e.message||e)};}
 if(res.err)say(res.err,'err');else say('✓ '+res.ok,'ok');
}
function confirmThen(r,heard){
 const t=target();if(!t){say('Gerade läuft kein Spiel.','err');return;}
 if(asked&&r.total>=1&&r.total<=3){if(asked.can.includes(r.total)||!stillAsked())answer(r.total);return;} // unmögliche Anzahl: Frage bleibt stehen
 asked=null;
 const preview=r.total!=null?`${r.total}`:r.darts.map(label).join(' · ')+' = '+r.darts.reduce((n,d)=>n+value(d),0);
 pending={r,t};
 chip.innerHTML=`<span>🎤 „${String(heard).replace(/[<>&]/g,'')}“ → <b>${preview}</b></span><button type="button" data-vs="no">✕</button>`;
 chip.className='vs-chip ask';chip.hidden=false;clearTimeout(chip._t);
 clearTimeout(timer);timer=setTimeout(commit,1400);
}
function commit(){
 const p=pending;pending=null;if(!p)return;
 const t=target();if(!t){say('Gerade läuft kein Spiel.','err');return;}
 let res;try{res=t.kind==='tour'?applyTour(p.r):applyCam(t,p.r);}catch(e){res={err:'Konnte nicht eintragen: '+(e.message||e)};}
 if(res.ask)askDarts(t,p.r,res.ask);else if(res.err)say(res.err,'err');else say('✓ '+res.ok,'ok');
}
chip.addEventListener('click',e=>{const d=e.target.closest('[data-vs-darts]');if(d){answer(+d.dataset.vsDarts);return;}if(e.target.closest('[data-vs="no"]')){clearTimeout(timer);pending=null;say('Verworfen','');}});
function start(){
 if(!SR)return;
 if(listening){wantOn=false;try{rec.stop();}catch(_){}return;}
 wantOn=true;rec=new SR();rec.lang='de-DE';rec.interimResults=true;rec.maxAlternatives=4;rec.continuous=false;
 let got=false;
 rec.onstart=()=>{listening=true;status(true,'');};
 rec.onresult=e=>{
  const res=e.results[e.results.length-1];
  status(true,res[0].transcript);
  if(!res.isFinal)return;
  for(const alt of res){const r=parse(alt.transcript);if(r){got=true;confirmThen(r,alt.transcript);return;}}
  got=true;if(asked)return; // Nebengeräusche schließen die Checkout-Frage nicht
  say(`„${res[0].transcript}“ nicht verstanden. Sag z. B. „hundertvierzig“ oder „Triple 20, 5, Double 16“.`,'err');
 };
 rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){wantOn=false;say('Bitte das Mikrofon für die App erlauben.','err');}};
 rec.onend=()=>{listening=false;status(false,'„hundertvierzig“ · „Triple 20, 5, Double 16“');
  if(wantOn&&conf.keep&&target()){setTimeout(()=>{if(wantOn&&!listening)start();},got?1700:250);}else wantOn=false;};
 try{rec.start();}catch(_){}
}
bar.addEventListener('click',e=>{if(e.target.closest('#vs-mic'))start();});
bar.addEventListener('change',e=>{if(e.target.id==='vs-keep'){conf.keep=e.target.checked;save();if(!conf.keep)wantOn=listening;}});
setInterval(place,1200);document.addEventListener('visibilitychange',()=>{if(document.hidden&&listening){wantOn=false;try{rec.stop();}catch(_){}}});

window.dpVoiceScore={parse,split,label,value,checkout,apply:(r,darts)=>{const t=target();if(!t)return {err:'kein Spiel'};return t.kind==='tour'?applyTour(r):applyCam(t,r,darts);},target,place};
})();

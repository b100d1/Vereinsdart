/* DartPro 0.73 – Profi-Trainer.
   Analysiert jede erfasste Aufnahme aus Vereinsspielen (Server-RPC dart_trainer), vergleicht mit dem Vereinsschnitt,
   erkennt Schwächen (Doppel einzeln, Finish-Bereiche, Scoring, Streuung, Konstanz, Start, Stellen) und baut daraus
   einen Wochenplan mit 3 Einheiten. Übungen laufen direkt im Trainer (Zähler) oder im Trainingsmodus; Ergebnisse
   gehen in den Server-Log (Haken, XP und Coins, Zielwerte passen sich an).
   Dazu: Geister-Duell (bestes Vereinsleg / Bestschnitt-Bot) und Wochen-Report. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const member=()=>typeof isMember!=='undefined'&&isMember&&window.dartAuth?.playerId!=null;
const admin=()=>typeof isAdmin!=='undefined'&&!!isAdmin;
const nameOf=id=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(id))?.name)||'Spieler';
const num=v=>v==null||v===''?null:Number(v);
const f1=v=>v==null||!isFinite(v)?'–':Number(v).toLocaleString('de-DE',{minimumFractionDigits:Number.isInteger(+v)?0:1,maximumFractionDigits:1});
const f0=v=>v==null||!isFinite(v)?'–':Math.round(v).toLocaleString('de-DE');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const BOARD=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const XP_DRILL=20,COIN_DRILL=6;

let data=null,loadedAt=0,pending=null,viewPlayer=null,tab='plan',runner=null,lastErr='';

async function rpc(action,payload={}){
 const {data:v,error}=await supabaseClient.rpc('dart_trainer',{action,payload});
 if(error)throw new Error(error.message||'Trainer nicht erreichbar');
 return v;
}
function load(force,player){
 if(!member())return Promise.resolve(null);
 const p=player??viewPlayer??null;
 if(!force&&data&&String(data.player)===String(p??window.dartAuth.playerId)&&Date.now()-loadedAt<300000)return Promise.resolve(data);
 if(pending)return pending;
 pending=rpc('analyse',p!=null&&String(p)!==String(window.dartAuth.playerId)?{player:p}:{})
  .then(v=>{data=v;loadedAt=Date.now();lastErr='';return v;})
  .catch(e=>{lastErr=e.message;throw e;})
  .finally(()=>{pending=null;});
 return pending;
}

// ---------- Analyse ----------
const METRICS=[
 {k:'co40',label:'Doppelquote (Rest 2–40)',hint:'Checkout-Quote pro Aufnahme, wenn ein Doppel steht',unit:'%',better:1,w:1.45,n:'n40',min:25,area:'doppel'},
 {k:'visits_on_double',label:'Aufnahmen am Doppel pro Leg',hint:'Wie viele Aufnahmen du bis zum Checkout brauchst, wenn du unter 41 stehst',unit:'',better:-1,w:1.0,area:'doppel'},
 {k:'co80',label:'Kurze Finishes 41–80',hint:'Checkout-Quote pro Aufnahme bei Rest 41–80',unit:'%',better:1,w:1.0,n:'n80',min:20,area:'finish80'},
 {k:'co120',label:'Mittlere Finishes 81–120',hint:'Checkout-Quote pro Aufnahme bei Rest 81–120',unit:'%',better:1,w:.45,n:'n120',min:20,area:'finish120'},
 {k:'scoring',label:'Scoring-Schnitt',hint:'Punkte pro Aufnahme, solange mehr als 170 Rest stehen',unit:'',better:1,w:1.3,area:'scoring'},
 {k:'first9',label:'Start (erste 9 Darts)',hint:'Schnitt der ersten drei Aufnahmen eines Legs',unit:'',better:1,w:.8,area:'start'},
 {k:'ton',label:'100+-Aufnahmen',hint:'Anteil der Aufnahmen mit 100 oder mehr Punkten',unit:'%',better:1,w:.55,area:'scoring'},
 {k:'low',label:'Ausrutscher unter 26',hint:'Anteil schwacher Aufnahmen im Scoring',unit:'%',better:-1,w:1.0,area:'konstanz'},
 {k:'setup',label:'Finish stellen (aus 171–260)',hint:'Wie oft danach ein machbares Finish stehen bleibt',unit:'%',better:1,w:.8,n:'nsetup',min:20,area:'setup'},
 {k:'odd40',label:'Ungerade Reste unter 41',hint:'Je weniger, desto öfter steht direkt ein Doppel',unit:'%',better:-1,w:.6,area:'setup'},
 {k:'seg.triple',label:'Triple-Quote im Hauptfeld',hint:'Anteil der Scoring-Darts im Triple deines Hauptfelds',unit:'%',better:1,w:.9,area:'scoring',seg:true},
 {k:'seg.neighbour',label:'Streuung in Nachbarfelder',hint:'Anteil der Scoring-Darts in den Nachbarzahlen (bei 20: 1 und 5)',unit:'%',better:-1,w:.85,area:'streuung',seg:true}
];
const AREA={
 doppel:{icon:'🎯',name:'Doppel',tip:'Bleib auf einem Doppel „stehen“ (D16 → D8 → D4) und wirf das Doppel mit derselben Routine wie das Triple. Atmen, Stand halten, Wurfarm nachschwingen lassen.'},
 finish80:{icon:'✅',name:'Kurze Finishes',tip:'Lerne für jede Zahl 41–80 einen festen Weg mit Ausweichplan (z. B. 56: S16 → D20, bei S8 bleibt D24 → besser T16 → D4). Feste Wege sparen Denkzeit am Board.'},
 finish120:{icon:'🧮',name:'Mittlere Finishes',tip:'Ab 81 zählt der Weg über T19/T20 und Bull. Übe die Standardwege und plane die Aufnahme so, dass auch ein Fehlwurf noch ein Doppel stehen lässt.'},
 scoring:{icon:'💯',name:'Scoring',tip:'Ein fester Zielpunkt und ein gleicher Rhythmus bringen mehr als Kraft. Kleine Gruppen werfen; wenn zwei Darts in der 20 stecken, nicht wechseln.'},
 start:{icon:'🚀',name:'Start',tip:'Die ersten 9 Darts entscheiden viele Legs. Vor jedem Leg drei Probe-Darts im Kopf durchspielen, die erste Aufnahme mit voller Routine werfen.'},
 konstanz:{icon:'📉',name:'Konstanz',tip:'Schwache Aufnahmen kosten mehr als ein fehlendes 140er. Bei Streuung auf die T19 ausweichen oder auf die dicke 20 zielen – lieber sicher 45 als riskant 5.'},
 setup:{icon:'🧭',name:'Stellen',tip:'Ab 171 Rest nicht blind auf T20 werfen: Rechne vor, was nach jedem Dart stehen bleibt, und stelle auf eine gerade Zahl, am besten 32, 40 oder 36.'},
 streuung:{icon:'🌀',name:'Streuung',tip:'Viele Darts in 1 und 5 heißen meist: der Ellbogen wandert oder der Stand dreht. Stand fixieren, Blick auf einen Punkt, Wurfarm gerade nach vorn ausschwingen.'}
};
const get=(o,k)=>k.split('.').reduce((a,x)=>a==null?a:a[x],o);
function shrink(hits,n,rate,k=10){return (hits+k*rate)/(n+k);}
function doubleTable(d){
 const club=new Map((d.club_doubles||[]).map(x=>[x.rest,x.hits/Math.max(1,x.n)]));
 return (d.doubles||[]).map(x=>{const c=club.get(x.rest)??.16;const me=shrink(x.hits,x.n,c);return {rest:x.rest,dbl:x.rest===50?25:x.rest/2,n:x.n,hits:x.hits,raw:x.hits/Math.max(1,x.n),me,club:c,gap:me-c};});
}
const dblTip=d=>d===25?'Das Bullseye ist dein schwächstes Finish. Plane Wege so, dass du lieber auf ein Doppel als auf Bull stellst, und übe im Bull-Drill den geraden Wurf in die Mitte.':`${'D'+d} ist dein Problemfeld. Im Plan steht deshalb ein eigener D${d}-Drill. Tipp: Bei Rest ${d*2} nicht zu fein zielen, sondern auf die Mitte des Doppelfelds${d%2===0?` – ein Single ${d} lässt immer noch D${d/2} stehen.`:'. Weil ein Single '+d+' eine ungerade Zahl übrig lässt, lohnt es sich, lieber auf ein gerades Doppel wie D16 oder D20 zu stellen.'}`;
const dblName=d=>d===25?'Bullseye':'D'+d;
function analyse(d){
 if(!d||!d.stats)return null;
 const st=d.stats,club=d.club||{},seg=d.segments,cseg=d.club_segments,out=[];
 for(const m of METRICS){
  const me=num(m.seg?get(seg,m.k.slice(4)):get(st,m.k)),cv=num(m.seg?get(cseg,m.k.slice(4)):get(club,m.k));
  if(me==null||cv==null)continue;
  if(m.seg&&(!seg||seg.darts<120))continue;
  if(m.n&&(st[m.n]||0)<m.min)continue;
  const rel=m.better>0?(cv-me)/Math.max(Math.abs(cv),1):(me-cv)/Math.max(Math.abs(cv),1);
  out.push({...m,me,club:cv,top:m.k==='scoring'?num(club.top_scoring):m.k==='co40'?num(club.top_co40):null,rel,sev:rel*m.w});
 }
 const dt=doubleTable(d).filter(x=>x.n>=8);
 let weakDbl=null,strongDbl=null;
 if(dt.length){weakDbl=dt.slice().sort((a,b)=>a.gap-b.gap||b.n-a.n)[0];strongDbl=dt.slice().sort((a,b)=>b.gap-a.gap)[0];}
 if(weakDbl&&weakDbl.gap<-.015)out.push({k:'dbl',label:dblName(weakDbl.dbl)+' (Rest '+weakDbl.rest+')',hint:weakDbl.hits+' von '+weakDbl.n+' Aufnahmen gecheckt',unit:'%',better:1,me:weakDbl.raw*100,club:weakDbl.club*100,rel:-weakDbl.gap/Math.max(weakDbl.club,.05),sev:(-weakDbl.gap/Math.max(weakDbl.club,.05))*1.1,area:'doppel',dbl:weakDbl.dbl});
 // Form: letzte 30 Tage gegen Gesamtschnitt
 const b=d.best||{};let form=null;
 if(num(b.avg_30)!=null&&num(b.avg_all)!=null)form=b.avg_30-b.avg_all;
 const weak=out.filter(x=>x.sev>.03).sort((a,b)=>b.sev-a.sev);
 const strong=out.filter(x=>x.sev<-.03).sort((a,b)=>a.sev-b.sev);
 // Schwerpunkte: bis zu 3 verschiedene Bereiche
 const areas=[];for(const w of weak){if(!areas.includes(w.area))areas.push(w.area);if(areas.length===3)break;}
 for(const a of ['doppel','scoring','finish80'])if(areas.length<3&&!areas.includes(a))areas.push(a);
 return {metrics:out,weak,strong,areas,weakDbl,strongDbl,doubles:doubleTable(d),form,main:seg?.main||20};
}

// ---------- Übungen ----------
const logsFor=(id,d=data)=>(d?.log||[]).filter(l=>l.drill===id);
function adapt(id,base,better=1,step=1){
 const last=logsFor(id)[0];if(!last||last.target==null)return base;
 const t=Number(last.target);
 if(last.passed)return better>0?Math.round(Math.max(t+step,t*1.08)):Math.max(1,Math.round(Math.min(t-step,t*.94)));
 return t;
}
function drill(id,a){
 const st=data?.stats||{},club=data?.club||{},seg=data?.segments||{},b=data?.best||{};
 const main=a?.main||20,[kind,arg]=id.split(':');
 const co40=num(st.co40)??num(club.co40)??15;
 switch(kind){
  case 'dbl':{const d=Number(arg)||16,row=(a?.doubles||[]).find(x=>x.dbl===d),rate=clamp((row?row.me:co40/100)/2.2,.05,.45);
   return {id,icon:'🎯',area:'doppel',title:(d===25?'Bullseye':'Doppel '+d)+'-Drill',how:`30 Darts nur auf ${dblName(d)}. Jeden Treffer zählen, Rhythmus wie im Spiel: drei Darts, kurz durchatmen.`,type:'tally',n:30,hitLabel:'Treffer '+dblName(d),target:adapt(id,Math.max(2,Math.ceil(30*rate))),unit:'Treffer'};}
  case 'bobs27':return {id,icon:'27',area:'doppel',title:'Bob’s 27',how:'Der Profi-Klassiker für Doppel: D1 bis Bullseye, je drei Darts. Startet direkt im Trainingsmodus und übernimmt dein Ergebnis automatisch.',type:'mode',mode:{mode:'bobs'},target:adapt(id,0,1,10),unit:'Punkte',read:s=>s.players[0].score};
  case 'dblround':return {id,icon:'🔁',area:'doppel',title:'Doppel-Runde D1–Bull',how:'Jedes Doppel einmal treffen, von D1 bis Bullseye. Gezählt werden die benötigten Darts.',type:'mode',mode:{mode:'doubles'},better:-1,target:adapt(id,150,-1,5),unit:'Darts',read:s=>s.players[0].darts};
  case 'co':{const r=arg||'easy',cfg={easy:['Leicht 2–40','co40'],mid:['Mittel 41–80','co80'],hard:['Schwer 81–170','co120']}[r]||['Gemischt','co40'];
   const base=clamp(Math.round((num(st[cfg[1]])??5)/100*10*1.4)+1,1,8);
   return {id,icon:'✅',area:r==='hard'?'finish120':r==='mid'?'finish80':'doppel',title:'Checkout-Training '+cfg[0],how:'Zehn Checkouts, je eine Aufnahme. Der Weg-Vorschlag zeigt den Profi-Weg. Startet im Trainingsmodus, das Ergebnis wird übernommen.',type:'mode',mode:{mode:'checkout',range:r},target:adapt(id,base),unit:'von 10 gecheckt',read:s=>s.players[0].checks};}
  case 'tri':{const t=num(seg.triple)??3.5;return {id,icon:'💥',area:'scoring',title:'Triple-'+main+'-Drill',how:`30 Darts auf T${main}. Nur Treffer im Triple zählen. Gleicher Stand, gleicher Zielpunkt bei jedem Dart.`,type:'tally',n:30,hitLabel:'Triple '+main,target:adapt(id,Math.max(1,Math.ceil(30*t*1.25/100))),unit:'Triples'};}
  case 'seg':{const o=num(seg.on)??35;return {id,icon:'🌀',area:'streuung',title:'Gruppen-Drill '+main,how:`30 Darts auf die ${main}. Jeder Dart im Segment ${main} (Single, Double, Triple) zählt. Ziel: enge Gruppen, keine Ausreißer in die Nachbarzahlen.`,type:'tally',n:30,hitLabel:'In der '+main,target:adapt(id,clamp(Math.ceil(30*o*1.12/100),6,27)),unit:'Treffer'};}
  case 'scoring':return {id,icon:'💯',area:'scoring',title:'Scoring-Block',how:'Zehn Aufnahmen auf dein Hauptfeld. Trage jede Aufnahme ein; gezählt wird dein Schnitt.',type:'visits',n:10,target:adapt(id,Math.round((num(st.scoring)??40)+2)),unit:'Ø',value:v=>v.reduce((a,b)=>a+b,0)/v.length};
  case 'first9':return {id,icon:'🚀',area:'start',title:'Start-Drill: erste 9',how:'Drei Leg-Starts mit je drei Aufnahmen ab 501. Volle Routine vor jedem Start; gezählt wird der Schnitt.',type:'visits',n:9,target:adapt(id,Math.round((num(st.first9)??40)+3)),unit:'Ø',value:v=>v.reduce((a,b)=>a+b,0)/v.length};
  case 'nolow':{const low=num(st.low)??20;return {id,icon:'🧱',area:'konstanz',title:'Konstanz: keine unter 41',how:'15 Aufnahmen. Gezählt werden alle Aufnahmen mit 41 oder mehr Punkten. Bei Streuung lieber dick 20 oder T19.',type:'visits',n:15,target:adapt(id,clamp(Math.round(15*(1-low/100*.75)),8,14)),unit:'von 15 ≥ 41',value:v=>v.filter(x=>x>=41).length};}
  case 'setup':{const s=num(st.setup)??40;return {id,icon:'🧭',area:'setup',title:'Stellen aus 171–220',how:'Zehn Versuche mit einer Aufnahme von der angezeigten Zahl. Geschafft, wenn danach ein gerades Finish bis 100 stehen bleibt (kein Bogey wie 99, 169).',type:'attempts',n:10,task:()=>171+Math.floor(Math.random()*50),taskLabel:n=>'Rest '+n+' → stelle ein Finish ≤ 100',target:adapt(id,clamp(Math.round(10*s/100*1.25)+1,3,9)),unit:'von 10'};}
  case 'odd':return {id,icon:'⚖️',area:'setup',title:'Ungerade Reste auschecken',how:'Zwölf ungerade Reste von 21 bis 59. Erster Dart stellt auf dein Lieblingsdoppel, die anderen beiden aufs Doppel. Geschafft = gecheckt.',type:'attempts',n:12,task:()=>21+2*Math.floor(Math.random()*20),taskLabel:n=>{const s=n-32>0&&n-32<=20?n-32:n-40>0&&n-40<=20?n-40:n-16>0&&n-16<=20?n-16:n-8;return 'Rest '+n+' · Vorschlag: S'+s+' → D'+(n-s)/2;},target:adapt(id,clamp(Math.round(12*co40/100*1.3)+1,2,9)),unit:'von 12'};
  case 'match':{const av=Math.round((num(b.avg_30)??num(st.scoring)??45)+3);return {id,icon:'🤖',area:'match',title:'Match-Simulation gegen Bot Ø '+av,how:`Best of 3 über 501 gegen einen Bot mit Ø ${av} – drei Punkte über deiner Form. Spiel jede Aufnahme wie im Turnier.`,type:'mode',mode:{mode:'x01',bot:av,botName:'Bot Ø '+av,bestOf:3},target:1,unit:'Sieg',read:s=>s.winners?.includes(0)?1:0,bool:true};}
  case 'ghost':{const g=data?.best_leg;return {id,icon:'👻',area:'match',title:'Geister-Duell gegen dein Bestleg',how:g?`Dein bestes Vereinsleg: ${g.visits} Aufnahmen (≈ ${g.darts} Darts). Spiel 501 Aufnahme für Aufnahme gegen deinen Geist.`:'Spiel ein 501-Leg gegen deine gespeicherte Bestleistung auf diesem Gerät.',type:'mode',ghost:true,better:-1,target:g?g.darts:30,unit:'Darts',read:s=>s.players[0].darts};}
 }
 return null;
}
const AREA_DRILLS={doppel:a=>['dbl:'+(a.weakDbl?.dbl||16),'bobs27','dblround','co:easy'],finish80:()=>['co:mid','odd'],finish120:()=>['co:hard','setup'],scoring:a=>['tri:'+a.main,'scoring'],start:a=>['first9','tri:'+a.main],konstanz:()=>['nolow','scoring'],setup:()=>['setup','odd'],streuung:a=>['seg:'+a.main,'tri:'+a.main]};
function plan(a){
 if(!a)return [];
 const wk=data.week,seed=Math.round(new Date(wk).getTime()/6048e5)%2;
 const L=a.areas.map(x=>(AREA_DRILLS[x]||AREA_DRILLS.scoring)(a));
 const pickA=(l,i)=>l[(i+seed)%l.length];
 const S=[
  {name:'Einheit A',focus:AREA[a.areas[0]]?.name,items:[L[0][0],pickA(L[1],0),pickA(L[2],0)]},
  {name:'Einheit B',focus:AREA[a.areas[1]]?.name,items:[pickA(L[0],1),pickA(L[1],1),'match']},
  {name:'Einheit C',focus:AREA[a.areas[0]]?.name,items:[L[0][0],L[0][2]||pickA(L[2],1),'ghost']}
 ];
 // Haken: Log-Einträge dieser Woche der Reihe nach verbrauchen
 const pool=(data.log||[]).filter(l=>l.week===data.week).slice().reverse();
 for(const s of S){s.items=[...new Set(s.items)].map(id=>{const d=drill(id,a);const i=pool.findIndex(l=>l.drill===id);const done=i>=0?pool.splice(i,1)[0]:null;return {...d,done};}).filter(x=>x.title);}
 return S;
}

// ---------- Startseite ----------
const card=document.createElement('section');card.className='home-trainer';card.hidden=true;card.setAttribute('aria-label','Dein Trainer');
function mountCard(){if(card.isConnected)return;const r=document.querySelector('.home-rival')||document.querySelector('.home-season');const links=$('homeMatch')?.parentElement?.querySelector('.home-links');if(r)r.after(card);else links?.before(card);}
let cardKey='';
function ring(p){const r=22,c=2*Math.PI*r;return `<svg class="tp-ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}"/><circle cx="28" cy="28" r="${r}" style="stroke-dasharray:${c};stroke-dashoffset:${c*(1-p)}"/></svg>`;}
function renderCard(){
 mountCard();if(!member()){card.hidden=true;cardKey='';return;}
 if(!data||String(data.player)!==String(window.dartAuth.playerId)){if(!pending&&!lastErr)load().then(()=>renderCard()).catch(()=>{});return;}
 const a=analyse(data);if(!a){card.hidden=true;return;}
 const P=plan(a),all=P.flatMap(s=>s.items),done=all.filter(x=>x.done).length,w=a.weak[0];
 const wk=(data.weeks||[])[1],day=new Date().getDay(),showRep=wk&&wk.games>0&&(day===1||day===2);
 const key=JSON.stringify([done,all.length,w?.k,showRep,data.week]);if(key===cardKey&&!card.hidden)return;cardKey=key;
 card.hidden=false;
 card.innerHTML=`<div class="tp-hc"><div class="tp-hc-ring">${ring(all.length?done/all.length:0)}<b>${done}/${all.length}</b></div>
 <div class="tp-hc-copy"><small>🎓 Dein Trainingsplan · Woche ab ${new Date(data.week).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})}</small>
 <strong>${w?'Schwerpunkt: '+esc(AREA[w.area]?.name||w.label):'Starke Werte – weiter so!'}</strong>
 <span>${w?esc(w.label)+': '+fmtVal(w,w.me)+' · Verein '+fmtVal(w,w.club):'Plan hält dein Niveau und baut Stärken aus.'}</span></div></div>
 ${showRep?`<p class="tp-hc-rep">📊 Letzte Woche: ${wk.games} Spiele, ${wk.wins} Siege, Ø ${f1(wk.avg)}${wk.checkout?' · bestes Finish '+wk.checkout:''}</p>`:''}
 <div class="vm-buttons"><button type="button" class="btn-sm btn-primary" data-tp="open">Trainingsplan öffnen</button><button type="button" class="btn-sm btn-secondary" data-tp="open" data-tab="analyse">Meine Analyse</button></div>`;
}
const fmtVal=(m,v)=>m.unit==='%'?f1(v)+' %':f1(v);

// ---------- Vollbild ----------
const box=document.createElement('div');box.id='tp-box';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Profi-Trainer');document.body.append(box);
function open(t){if(!member()){alert('Der Trainer braucht ein Mitgliedskonto mit Spielerprofil.');return;}tab=t||tab;box.hidden=false;document.body.classList.add('tp-open');renderBox();load(true).then(renderBox).catch(()=>renderBox());}
function close(){box.hidden=true;runner=null;document.body.classList.remove('tp-open');if(location.hash==='#trainer')history.replaceState(null,'',location.pathname+location.search);}
function bars(m){
 const max=Math.max(m.me,m.club,m.top||0,m.unit==='%'?10:1)*1.15,cls=m.sev>.03?'bad':m.sev<-.03?'good':'mid';
 return `<div class="tp-met ${cls}"><div class="tp-met-h"><b>${esc(m.label)}</b><span>${fmtVal(m,m.me)}</span></div>
 <div class="tp-met-bar"><i style="width:${clamp(m.me/max*100,2,100)}%"></i><em style="left:${clamp(m.club/max*100,0,100)}%" title="Vereinsschnitt"></em>${m.top?`<u style="left:${clamp(m.top/max*100,0,100)}%" title="Top 20 %"></u>`:''}</div>
 <small>${esc(m.hint)} · Verein ${fmtVal(m,m.club)}${m.top?' · Top 20 % '+fmtVal(m,m.top):''}</small></div>`;
}
/* 0.76 Wurf-Heatmap: jedes Feld (Single/Double/Triple, Bull) eingefärbt nach Trefferanteil */
function heatSvg(h){
 const cells=h?.cells||{},total=Number(h?.darts)||0;if(total<30)return '';
 const get=(b,m)=>Number(cells[b+':'+m])||0,max=Math.max(1,...Object.entries(cells).filter(([k])=>k!=='0:1').map(([k,v])=>k.endsWith(':1')&&!k.startsWith('25:')?v/2:+v));
 const heat=v=>{if(!v)return '#161b22';const t=Math.sqrt(v/max);const st=[[22,40,60],[40,110,190],[70,190,120],[245,205,70],[230,70,50]];const x=t*(st.length-1),i=Math.min(st.length-2,Math.floor(x)),f=x-i,c=st[i].map((c0,k)=>Math.round(c0+(st[i+1][k]-c0)*f));return `rgb(${c})`;};
 const seg=Math.PI*2/20,cx=110,cy=110,pt=(r,ang)=>[cx+r*Math.sin(ang),cy-r*Math.cos(ang)];
 const arc=(i,r0,r1,fill,tip)=>{const a0=(i-.5)*seg,a1=(i+.5)*seg,[x0,y0]=pt(r1,a0),[x1,y1]=pt(r1,a1),[x2,y2]=pt(r0,a1),[x3,y3]=pt(r0,a0);return `<path d="M${x0},${y0}A${r1},${r1} 0 0 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 0 0 ${x3},${y3}Z" fill="${fill}" stroke="#0b0f14" stroke-width=".6"><title>${tip}</title></path>`;};
 const pc=v=>(100*v/total).toLocaleString('de-DE',{maximumFractionDigits:1})+' %';
 let s='';
 BOARD.forEach((n,i)=>{const S=get(n,1),D=get(n,2),T=get(n,3);
  s+=arc(i,13,58,heat(S/2),`${n}: ${S}× Single (${pc(S)})`)+arc(i,58,66,heat(T),`T${n}: ${T}× (${pc(T)})`)+arc(i,66,92,heat(S/2),`${n}: ${S}× Single (${pc(S)})`)+arc(i,92,100,heat(D),`D${n}: ${D}× (${pc(D)})`);
  const [tx,ty]=pt(110,i*seg);s+=`<text x="${tx}" y="${ty}" class="tp-bd-n">${n}</text>`;});
 const ob=get(25,1),bb=get(25,2);
 s+=`<circle cx="${cx}" cy="${cy}" r="13" fill="${heat(ob)}" stroke="#0b0f14" stroke-width=".6"><title>Single-Bull: ${ob}× (${pc(ob)})</title></circle><circle cx="${cx}" cy="${cy}" r="6" fill="${heat(bb)}" stroke="#0b0f14" stroke-width=".6"><title>Bullseye: ${bb}× (${pc(bb)})</title></circle>`;
 const top=Object.entries(cells).filter(([k])=>k!=='0:1').sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>{const [b,m]=k.split(':').map(Number);return `<b>${b===25?(m===2?'Bull':'25'):(m===3?'T':m===2?'D':'')+b}</b> ${pc(v)}`;});
 const miss=get(0,1);
 return `<h3 class="tp-h">Wurf-Heatmap</h3><div class="tp-dbl tp-heat"><svg class="tp-board" viewBox="-12 -12 244 244" role="img" aria-label="Wurf-Heatmap">${s}</svg><div class="tp-dbl-leg"><p>Wohin deine Darts gehen – aus ${f0(total)} einzeln erfassten Darts (180 Tage).</p><div class="tp-heat-scale"><span>selten</span><i></i><span>oft</span></div><p>🔥 Am häufigsten: ${top.join(' · ')}</p><p>❌ Daneben (0): ${pc(miss)}</p></div></div>`;
}
function boardSvg(a){
 const R=[100,94,62,56],seg=Math.PI*2/20,cx=110,cy=110,pt=(r,ang)=>[cx+r*Math.sin(ang),cy-r*Math.cos(ang)];
 const byD=new Map(a.doubles.map(x=>[x.dbl,x]));
 const col=x=>{if(!x||x.n<4)return '#2a3140';const g=x.gap;return g<-.06?'#d9363e':g<-.02?'#ef7d3c':g<.02?'#c9b458':g<.06?'#5fb36a':'#2e9d5b';};
 let s='';
 BOARD.forEach((n,i)=>{const a0=(i-.5)*seg,a1=(i+.5)*seg,arc=(r0,r1,fill,cls='')=>{const [x0,y0]=pt(r1,a0),[x1,y1]=pt(r1,a1),[x2,y2]=pt(r0,a1),[x3,y3]=pt(r0,a0);return `<path class="${cls}" d="M${x0},${y0}A${r1},${r1} 0 0 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 0 0 ${x3},${y3}Z" fill="${fill}"/>`;};
  const x=byD.get(n);
  s+=arc(22,R[0]-6,i%2?'#e9e2cf':'#1b1d22','tp-bd-s');
  s+=`<g class="tp-bd-d" data-d="${n}">${arc(R[0]-6,R[0]+4,col(x))}<title>${dblName(n)}: ${x?Math.round(x.raw*100)+' % ('+x.hits+'/'+x.n+') · Verein '+Math.round(x.club*100)+' %':'keine Daten'}</title></g>`;
  const [tx,ty]=pt(R[0]+14,i*seg);s+=`<text x="${tx}" y="${ty}" class="tp-bd-n">${n}</text>`;});
 const bull=byD.get(25);
 s+=`<circle cx="${cx}" cy="${cy}" r="12" fill="#515259"/><circle cx="${cx}" cy="${cy}" r="6" fill="${col(bull)}"><title>Bullseye: ${bull?Math.round(bull.raw*100)+' % ('+bull.hits+'/'+bull.n+')':'keine Daten'}</title></circle>`;
 return `<svg class="tp-board" viewBox="-12 -12 244 244" role="img" aria-label="Doppelquoten auf der Scheibe">${s}</svg>`;
}
function tabAnalyse(a){
 if(!a)return `<p class="vm-empty">Für eine Analyse fehlen noch Daten. Spiel ein paar Vereinsspiele mit Einzeldart- oder Aufnahme-Erfassung, dann erkennt der Trainer deine Schwächen.</p>`;
 const st=data.stats||{},b=data.best||{};
 const formTxt=a.form==null?'':a.form>1.5?`📈 In Form: Ø der letzten 30 Tage ${f1(b.avg_30)} (+${f1(a.form)} zum Gesamtschnitt).`:a.form<-1.5?`📉 Formtief: Ø der letzten 30 Tage ${f1(b.avg_30)} (${f1(a.form)} zum Gesamtschnitt). Der Plan setzt auf Konstanz.`:`➖ Stabile Form: Ø der letzten 30 Tage ${f1(b.avg_30)}.`;
 return `<div class="tp-kpis"><div><b>${f1(b.avg_all)}</b><small>Ø Vereinsspiele</small></div><div><b>${f1(b.avg)}</b><small>Bester Spiel-Ø</small></div><div><b>${f0(b.checkout)}</b><small>Höchstes Finish</small></div><div><b>${f0(st.visits)}</b><small>Aufnahmen analysiert</small></div></div>
 ${formTxt?`<p class="tp-form">${formTxt}</p>`:''}
 <h3 class="tp-h">Deine Baustellen</h3>
 ${a.weak.length?a.weak.slice(0,4).map((w,i)=>`<div class="tp-weak"><span class="tp-rank">${i+1}</span><div><b>${AREA[w.area]?.icon||'🎯'} ${esc(w.label)}</b><small>Du ${fmtVal(w,w.me)} · Verein ${fmtVal(w,w.club)} · ${Math.round(w.rel*100)} % ${w.better>0?'darunter':'darüber'}</small><p>${esc(w.k==='dbl'?dblTip(w.dbl):AREA[w.area]?.tip||'')}</p></div></div>`).join(''):'<p class="vm-empty">Keine klare Schwäche – du liegst überall auf oder über Vereinsschnitt.</p>'}
 ${a.strong.length?`<h3 class="tp-h">Deine Stärken</h3><div class="tp-strong">${a.strong.slice(0,4).map(s=>`<span>💪 ${esc(s.label)} <b>${fmtVal(s,s.me)}</b></span>`).join('')}</div>`:''}
 <h3 class="tp-h">Doppel-Karte</h3>
 <div class="tp-dbl">${boardSvg(a)}<div class="tp-dbl-leg"><p>Checkout-Quote pro Aufnahme je Doppel im Vergleich zum Verein.</p><span><i style="background:#d9363e"></i>deutlich schwächer</span><span><i style="background:#c9b458"></i>Vereinsniveau</span><span><i style="background:#2e9d5b"></i>stärker</span><span><i style="background:#2a3140"></i>zu wenig Daten</span>
 ${a.weakDbl?`<p>🔴 Schwächstes Doppel: <b>${dblName(a.weakDbl.dbl)}</b> (${Math.round(a.weakDbl.raw*100)} %, Verein ${Math.round(a.weakDbl.club*100)} %)</p>`:''}${a.strongDbl?`<p>🟢 Lieblingsdoppel: <b>${dblName(a.strongDbl.dbl)}</b> (${Math.round(a.strongDbl.raw*100)} %)</p>`:''}</div></div>
 ${heatSvg(data.heat)}
 <h3 class="tp-h">Alle Werte</h3>${a.metrics.filter(m=>m.k!=='dbl').map(bars).join('')}
 ${data.segments?`<p class="vm-rules">Treffer-Verteilung aus ${f0(data.segments.darts)} erfassten Scoring-Darts (Hauptfeld ${data.segments.main}): ${f1(data.segments.on)} % im Segment, ${f1(data.segments.triple)} % Triple, ${f1(data.segments.neighbour)} % Nachbarfelder.</p>`:''}
 <p class="vm-rules">Grundlage: alle erfassten Aufnahmen aus Vereinsspielen der letzten 180 Tage. Quoten gelten pro Aufnahme (bis zu drei Darts). Vereinsschnitt = Mittel aller Spieler mit mindestens 150 Aufnahmen.</p>`;
}
function itemHtml(it,si,ii){
 const done=it.done,res=done?`${done.passed?'✅':'☑️'} ${done.value!=null?f1(done.value):''} ${esc(it.unit)}${done.target!=null?' (Ziel '+f1(done.target)+')':''}`:`Ziel: ${it.bool?'gewinnen':(it.better<0?'≤ ':'≥ ')+f1(it.target)+' '+esc(it.unit)}`;
 return `<li class="tp-item${done?' done':''}"><button type="button" data-tp="run" data-s="${si}" data-i="${ii}"><span class="tp-ic">${esc(it.icon)}</span><span class="tp-it"><b>${esc(it.title)}</b><small>${res}</small></span><span class="tp-chk">${done?'✓':'›'}</span></button></li>`;
}
function tabPlan(a){
 if(!a)return tabAnalyse(a);
 const P=plan(a),all=P.flatMap(s=>s.items),done=all.filter(x=>x.done).length,days=new Set((data.log||[]).filter(l=>l.week===data.week).map(l=>new Date(l.at).toDateString())).size,drills=(data.log||[]).filter(l=>l.week===data.week).length;
 return `<div class="tp-prog"><div class="tp-hc-ring">${ring(all.length?done/all.length:0)}<b>${done}/${all.length}</b></div><div><b>Wochenplan · ${a.areas.map(x=>AREA[x]?.icon+' '+AREA[x]?.name).join(' · ')}</b>
 <small>Je Übung +${XP_DRILL} XP · +${COIN_DRILL} Coins (bis 6 am Tag). Wochenbonus +100 XP · +40 Coins ab 6 Übungen an 3 Tagen – Stand: ${drills} Übungen, ${days} ${days===1?'Tag':'Tage'}.</small></div></div>
 ${P.map((s,si)=>`<section class="tp-sess"><header><b>${esc(s.name)}</b><span>Schwerpunkt ${esc(s.focus||'')} · ca. 25 Min.</span></header><ol>${s.items.map((it,ii)=>itemHtml(it,si,ii)).join('')}</ol></section>`).join('')}
 <p class="vm-rules">Der Plan entsteht jede Woche neu aus deiner Analyse. Zielwerte passen sich an: geschafft = nächstes Mal etwas höher.</p>`;
}
function tabWeek(){
 const W=data.weeks||[],cur=W[0]||{},last=W[1]||{},d=(x,y)=>x!=null&&y!=null?(x-y>=0?'▲ +':'▼ ')+f1(x-y):'';
 const avs=W.map(w=>Number(w.avg)).filter(v=>v>0),maxAvg=avs.length?Math.max(...avs):1,minAvg=avs.length?Math.min(...avs)-4:0;
 const lg=window.dartLeague?.place?.(window.dartAuth.playerId);
 return `<div class="tp-week">${[['Diese Woche',cur],['Letzte Woche',last]].map(([t,w])=>`<div class="tp-wcol"><h4>${t}</h4><p><b>${w.games||0}</b> Spiele · <b>${w.wins||0}</b> Siege</p><p>Ø <b>${f1(w.avg)}</b></p><p>Bestes Finish <b>${w.checkout||'–'}</b></p><p>180er <b>${w.m180||0}</b></p><p>Trainingstage <b>${w.trainings||0}</b> · Übungen <b>${w.drills||0}</b></p></div>`).join('')}</div>
 ${cur.avg!=null&&last.avg!=null?`<p class="tp-form">Average zur Vorwoche: <b>${d(cur.avg,last.avg)}</b></p>`:''}
 ${lg?`<p class="tp-form">🏆 Liga: Platz ${lg.place} in der ${esc(lg.league)}</p>`:''}
 <h3 class="tp-h">Average der letzten 5 Wochen</h3>
 <div class="tp-spark">${W.slice().reverse().map(w=>`<div><i style="height:${w.avg?clamp((w.avg-minAvg)/Math.max(1,maxAvg-minAvg)*100,8,100):3}%"></i><b>${w.avg?f1(w.avg):'–'}</b><small>${new Date(w.week).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})}</small></div>`).join('')}</div>
 <p class="vm-rules">Den Wochen-Report gibt es jeden Montag auch als Push-Meldung (Push unter „Mein Konto“ einschalten, Bereich Vereinsinfos).</p>`;
}
function tabGhost(){
 const g=data.best_leg,b=data.best||{},av=b.avg?Math.round(b.avg):null;
 return `<div class="tp-ghost"><div class="tp-gcard"><span>👻</span><b>Gegen dein bestes Leg</b><p>${g?`Dein schnellstes Vereinsleg: <b>${g.visits} Aufnahmen</b> (≈ ${g.darts} Darts) vom ${new Date(g.at).toLocaleDateString('de-DE')}. Du spielst 501 und siehst nach jeder Aufnahme, ob du vor oder hinter deinem Geist liegst.`:'Noch kein komplettes 501-Leg erfasst. Es zählt deine gespeicherte Bestleistung auf diesem Gerät.'}</p><button type="button" class="btn-sm btn-primary" data-tp="ghost">Geister-Duell starten</button></div>
 <div class="tp-gcard"><span>🤖</span><b>Gegen deinen Bestschnitt</b><p>${av?`Ein Bot spielt mit <b>Ø ${av}</b> – deinem besten Spiel-Average. Best of 3 über 501.`:'Sobald ein Spiel mit Average erfasst ist, spielt hier ein Bot mit deinem Bestschnitt.'}</p><button type="button" class="btn-sm btn-secondary" data-tp="ghostbot"${av?'':' disabled'}>Duell starten</button></div>
 <div class="tp-gcard"><span>🏆</span><b>Gegen die Profis</b><p>Littler, van Gerwen, Humphries, Schindler & Co. – 15 Profi-Bots mit eigenem Average und eigener Doppelquote.</p><button type="button" class="btn-sm btn-secondary" data-tp="pros">Profi auswählen</button></div></div>`;
}
function renderBox(){
 if(box.hidden)return;
 if(runner){renderRunner();return;}
 const me=window.dartAuth?.playerId,a=data&&data.stats?analyse(data):null;
 const pickSel=admin()?`<select data-tp-player aria-label="Spieler wählen">${(typeof clubDatabase!=='undefined'?clubDatabase:[]).slice().sort((x,y)=>String(x.name).localeCompare(String(y.name),'de')).map(p=>`<option value="${p.id}"${String(p.id)===String(viewPlayer??me)?' selected':''}>${esc(p.name)}</option>`).join('')}</select>`:'';
 const body=!data?(lastErr?`<p class="vm-empty">${esc(lastErr)}</p>`:'<p class="vm-empty">Analysiere deine Aufnahmen …</p>'):tab==='analyse'?tabAnalyse(a):tab==='week'?tabWeek():tab==='ghost'?tabGhost():tabPlan(a);
 box.innerHTML=`<div class="tp-card"><div class="vm-top-bar"><div><small>🎓 Profi-Trainer</small><h2>${esc(nameOf(data?.player??me))}</h2><span>Schwächen erkennen · gezielt trainieren</span></div><button type="button" data-tp="close" aria-label="Schließen">✕</button></div>
 ${pickSel?`<div class="tp-admin">Admin-Ansicht: ${pickSel}</div>`:''}
 <nav class="tp-tabs">${[['plan','📋 Plan'],['analyse','🔬 Analyse'],['week','📊 Woche'],['ghost','👻 Geist']].map(([k,l])=>`<button type="button" data-tp-tab="${k}" class="${tab===k?'on':''}">${l}</button>`).join('')}</nav>
 <div class="tp-body">${body}</div></div>`;
}

// ---------- Übungs-Runner ----------
function startRunner(it){
 if(data&&String(data.player)!==String(window.dartAuth.playerId)){alert('Übungen können nur im eigenen Plan eingetragen werden.');return;}
 if(it.type==='mode'){launchMode(it);return;}
 runner={it,hits:0,darts:0,list:[],tasks:[],cur:it.task?it.task():null,ok:0,step:'run'};renderBox();
}
function renderRunner(){
 const r=runner,it=r.it;let mid='';
 if(r.step==='result'){
  const v=r.value,pass=it.better<0?v<=it.target:v>=it.target;r.passed=pass;
  mid=`<div class="tp-res ${pass?'ok':'no'}"><span>${pass?'🏆':'💪'}</span><b>${f1(v)} ${esc(it.unit)}</b><small>Ziel ${it.better<0?'≤':'≥'} ${f1(it.target)} · ${pass?'Ziel geschafft! Nächstes Mal wird es etwas schwerer.':'Knapp daneben – das Ziel bleibt für den nächsten Versuch.'}</small></div>
  <div class="vm-buttons"><button type="button" class="btn-block btn-primary" data-tp="save">Eintragen (+${XP_DRILL} XP · +${COIN_DRILL} Coins)</button><button type="button" class="btn-sm btn-secondary" data-tp="rcancel">Verwerfen</button></div><p class="tp-err" id="tp-err"></p>`;
 }else if(it.type==='tally'){
  mid=`<div class="tp-tally"><div><b>${r.hits}</b><small>${esc(it.hitLabel)}</small></div><div><b>${r.darts}/${it.n}</b><small>Darts</small></div><div><b>${f0(it.target)}</b><small>Ziel</small></div></div>
  <div class="tp-dots">${Array.from({length:it.n},(_,i)=>`<i class="${i<r.list.length?(r.list[i]?'h':'m'):''}"></i>`).join('')}</div>
  <div class="tp-btns"><button type="button" class="tp-hit" data-tp="hit">✅ Treffer</button><button type="button" class="tp-miss" data-tp="miss">❌ Daneben</button></div>
  <div class="vm-buttons"><button type="button" class="btn-sm btn-secondary" data-tp="undo"${r.list.length?'':' disabled'}>↶ Zurück</button><button type="button" class="btn-sm btn-secondary" data-tp="visitmiss"${r.darts+3>it.n?' disabled':''}>3× daneben</button></div>`;
 }else if(it.type==='visits'){
  const q=[0,26,41,45,60,81,85,100,140,180];
  mid=`<div class="tp-tally"><div><b>${r.list.length}/${it.n}</b><small>Aufnahmen</small></div><div><b>${r.list.length?f1(it.value(r.list)):'–'}</b><small>${esc(it.unit)}</small></div><div><b>${f1(it.target)}</b><small>Ziel</small></div></div>
  <div class="tp-vlist">${r.list.map(v=>`<i>${v}</i>`).join('')}</div>
  <div class="tp-keys">${q.map(v=>`<button type="button" data-tp="v" data-v="${v}">${v}</button>`).join('')}</div>
  <div class="tp-vin"><input id="tp-vin" type="number" min="0" max="180" inputmode="numeric" placeholder="Punkte"><button type="button" class="btn-sm btn-primary" data-tp="vok">OK</button><button type="button" class="btn-sm btn-secondary" data-tp="undo"${r.list.length?'':' disabled'}>↶</button></div>`;
 }else if(it.type==='attempts'){
  mid=`<div class="tp-tally"><div><b>${r.ok}</b><small>geschafft</small></div><div><b>${r.list.length}/${it.n}</b><small>Versuche</small></div><div><b>${f0(it.target)}</b><small>Ziel</small></div></div>
  <div class="tp-task">${esc(it.taskLabel(r.cur))}</div>
  <div class="tp-btns"><button type="button" class="tp-hit" data-tp="aok">✅ Geschafft</button><button type="button" class="tp-miss" data-tp="ano">❌ Nicht geschafft</button></div>
  <div class="vm-buttons"><button type="button" class="btn-sm btn-secondary" data-tp="undo"${r.list.length?'':' disabled'}>↶ Zurück</button></div>`;
 }
 box.innerHTML=`<div class="tp-card tp-run"><div class="vm-top-bar"><div><small>${esc(it.icon)} Übung</small><h2>${esc(it.title)}</h2><span>${esc(AREA[it.area]?.name||'Match')}</span></div><button type="button" data-tp="rcancel" aria-label="Abbrechen">✕</button></div>
 <p class="tp-how">${esc(it.how)}</p>${mid}</div>`;
}
function finishRunner(){
 const r=runner,it=r.it;
 r.value=it.type==='tally'?r.hits:it.type==='attempts'?r.ok:it.value(r.list);
 r.step='result';renderBox();
}
async function saveRunner(){
 const r=runner,it=r.it,btn=box.querySelector('[data-tp="save"]');if(btn)btn.disabled=true;
 try{
  await rpc('log',{drill:it.id,darts:it.type==='tally'?r.darts:it.type==='visits'?r.list.length*3:it.type==='attempts'?r.list.length*3:null,hits:it.type==='tally'?r.hits:it.type==='attempts'?r.ok:null,value:Math.round(r.value*100)/100,target:it.target,passed:!!r.passed});
  runner=null;await load(true);toast(`✅ ${it.title} eingetragen · +${XP_DRILL} XP · +${COIN_DRILL} Coins`);
  window.dartRewards?.refresh?.();
  tab='plan';renderBox();renderCard();
 }catch(e){const el=$('tp-err');if(el)el.textContent=e.message;if(btn)btn.disabled=false;}
}
function toast(t){let el=$('tp-toast');if(!el){el=document.createElement('div');el.id='tp-toast';document.body.append(el);}el.textContent=t;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),3600);}

// Übungen im Trainingsmodus: starten, Ende erkennen, Ergebnis übernehmen
const PEND='dp-trainer-pending';
function launchMode(it){
 const ui=window.dartTrainingUI;if(!ui){alert('Trainingsmodus nicht verfügbar.');return;}
 close();
 try{if(typeof switchView==='function')switchView('bot');}catch(_){}
 const ok=it.ghost?(ui.ghost(data?.best_leg?{darts:data.best_leg.darts,visits:data.best_leg.rests}:null),true):ui.prepare(it.mode);
 if(ok===false)return;
 sessionStorage.setItem(PEND,JSON.stringify({id:it.id,at:Date.now(),player:String(window.dartAuth.playerId)}));
 toast(`${it.icon} ${it.title} läuft – das Ergebnis wird am Ende übernommen.`);
}
setInterval(()=>{
 let p;try{p=JSON.parse(sessionStorage.getItem(PEND)||'null');}catch(_){p=null;}
 if(!p||!member()||String(p.player)!==String(window.dartAuth.playerId))return;
 if(Date.now()-p.at>3*3600e3){sessionStorage.removeItem(PEND);return;}
 const s=window.dartTrainingUI?.getState?.();if(!s||!s.done)return;
 sessionStorage.removeItem(PEND);
 load().then(()=>{const a=analyse(data),it=drill(p.id,a);if(!it?.read)return;
  let v;try{v=Number(it.read(s));}catch(_){return;}if(!isFinite(v))return;
  tab='plan';box.hidden=false;document.body.classList.add('tp-open');runner={it,step:'result',value:v,list:[]};renderBox();}).catch(()=>{});
},1500);

// ---------- Ereignisse ----------
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-tp],[data-tp-tab]');if(!b)return;
 if(b.dataset.tpTab){tab=b.dataset.tpTab;runner=null;renderBox();return;}
 const k=b.dataset.tp,r=runner;
 if(k==='open'){open(b.dataset.tab||'plan');return;}
 if(k==='close'){close();return;}
 if(k==='run'){const a=analyse(data),P=plan(a),it=P[+b.dataset.s]?.items[+b.dataset.i];if(it)startRunner(it);return;}
 if(k==='ghost'){launchMode(drill('ghost',analyse(data)));return;}
 if(k==='ghostbot'){const av=Math.round(data?.best?.avg||0);if(!av)return;const ui=window.dartTrainingUI;close();try{switchView('bot');}catch(_){}ui?.prepare({mode:'x01',bot:av,botName:'Geist Ø '+av,bestOf:3});return;}
 if(!r)return;
 if(k==='rcancel'){if(r.step==='result'||!r.list.length||confirm('Übung abbrechen?')){runner=null;renderBox();}return;}
 if(k==='save'){saveRunner();return;}
 const it=r.it;
 if(k==='hit'||k==='miss'){r.list.push(k==='hit');r.darts++;if(k==='hit')r.hits++;if(r.darts>=it.n)return finishRunner();renderBox();return;}
 if(k==='visitmiss'){for(let i=0;i<3&&r.darts<it.n;i++){r.list.push(false);r.darts++;}if(r.darts>=it.n)return finishRunner();renderBox();return;}
 if(k==='undo'){const x=r.list.pop();if(it.type==='tally'){r.darts--;if(x)r.hits--;}if(it.type==='attempts'){if(x)r.ok--;r.cur=r.tasks.pop()??r.cur;}renderBox();return;}
 if(k==='v'||k==='vok'){const v=k==='v'?+b.dataset.v:+($('tp-vin')?.value||NaN);if(!Number.isInteger(v)||v<0||v>180||[163,166,169,172,173,175,176,178,179].includes(v)){if($('tp-vin'))$('tp-vin').classList.add('bad');return;}r.list.push(v);if(r.list.length>=it.n)return finishRunner();renderBox();setTimeout(()=>$('tp-vin')?.focus(),0);return;}
 if(k==='aok'||k==='ano'){r.list.push(k==='aok');if(k==='aok')r.ok++;r.tasks.push(r.cur);r.cur=it.task();if(r.list.length>=it.n)return finishRunner();renderBox();return;}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.id==='tp-vin'){e.preventDefault();box.querySelector('[data-tp="vok"]')?.click();}if(e.key==='Escape'&&!box.hidden&&!runner)close();});
document.addEventListener('change',e=>{if(e.target.matches('[data-tp-player]')){viewPlayer=e.target.value;data=null;renderBox();load(true,viewPlayer).then(renderBox).catch(()=>renderBox());}});
function hashOpen(){if(location.hash==='#trainer'&&member())open('plan');}
window.addEventListener('hashchange',hashOpen);
let tries=0;const boot=setInterval(()=>{tries++;if(member()){if(location.hash==='#trainer')open('week');clearInterval(boot);}else if(tries>40)clearInterval(boot);},500);
setInterval(renderCard,4000);setTimeout(renderCard,1200);
window.dartTrainer={load,analyse,plan,drill,open,close,data:()=>data};
})();

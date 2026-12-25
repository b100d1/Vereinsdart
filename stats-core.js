/* Statistik & Entwicklung (0.64): reine Rechenfunktionen, ohne DOM und ohne Server.
   Average = 3-Dart-Average (Punkte je drei Darts). Quellen: Turnierspiele (dart_club_results)
   und Training im Modus X01 und Highscore. Alle Mittelwerte sind nach Darts gewichtet. */
(function(root){
'use strict';
const DAY=86400000;
const MODES={x01:['301 / 501 / 701','Ø Average',1],high:['Highscore','Ø Average',1],bermuda:['Bermuda','Punkte',1],
 bobs:['Bob’s 27','Punkte',1],shanghai:['Shanghai','Punkte',1],balloons:['Ballon-Challenge','Punkte',1],
 clock:['Around the Clock','Trefferquote %',1],doubles:['Doppel-Runde','Trefferquote %',1],cricket:['Cricket','Marks je Runde',1],checkout:['Checkout-Trainer','Checkout-Quote %',1]};
const MIN_DARTS=45; // für eine Aussage je Zeitraum: mindestens 15 Aufnahmen

// Einheiten mit Average: {t, darts, points, src:'turnier'|'training'}
function avgEntries(player,games,training){
 const out=[];const id=Number(player);
 for(const g of games||[]){const side=g.a?.id===id?g.a:g.b?.id===id?g.b:null;
  if(side&&side.darts>0)out.push({t:g.at,darts:side.darts,points:side.score,src:'turnier'});}
 for(const s of training||[])if(Number(s.player)===id&&(s.mode==='x01'||s.mode==='high')&&s.darts>0)
  out.push({t:s.t,darts:s.darts,points:s.value*s.darts/3,src:'training'});
 return out.sort((a,b)=>a.t-b.t);
}
function sum(list){let darts=0,points=0;for(const e of list){darts+=e.darts;points+=e.points;}return {darts,points,avg:darts?3*points/darts:null};}
const between=(list,from,to)=>list.filter(e=>e.t>=from&&e.t<to);
// Letzte 30 Tage gegen die 30 Tage davor. verdict: up | down | steady | few
function trend(entries,now=Date.now(),days=30,threshold=1){
 const recent=sum(between(entries,now-days*DAY,now+DAY)),previous=sum(between(entries,now-2*days*DAY,now-days*DAY));
 const enough=recent.darts>=MIN_DARTS&&previous.darts>=MIN_DARTS;
 const delta=enough?Math.round((recent.avg-previous.avg)*10)/10:null;
 return {recent,previous,delta,verdict:!enough?'few':delta>=threshold?'up':delta<=-threshold?'down':'steady'};
}
// Wochenbeginn (Montag 00:00, Ortszeit des Geräts)
function weekStart(t){const d=new Date(t);const day=(d.getDay()+6)%7;d.setHours(0,0,0,0);return d.getTime()-day*DAY;}
// Wochenwerte der letzten n Wochen (älteste zuerst): avg je Quelle und gesamt
function weekly(entries,weeks=16,now=Date.now()){
 const first=weekStart(now)-(weeks-1)*7*DAY,out=[];
 for(let i=0;i<weeks;i++){const from=first+i*7*DAY,to=from+7*DAY,list=between(entries,from,to);
  out.push({from,all:sum(list),turnier:sum(list.filter(e=>e.src==='turnier')),training:sum(list.filter(e=>e.src==='training'))});}
 return out;
}
// Trainingsmenge je Woche: Darts aus der Statistik; vor deren Start aus den Gutschriften.
function volumeWeekly(player,training,volume,since,weeks=16,now=Date.now()){
 const id=Number(player),first=weekStart(now)-(weeks-1)*7*DAY,cut=since??Infinity,out=Array.from({length:weeks},(_,i)=>({from:first+i*7*DAY,darts:0,sessions:0}));
 const add=(t,darts)=>{const i=Math.floor((weekStart(t)-first)/(7*DAY));if(i>=0&&i<weeks){out[i].darts+=darts;out[i].sessions++;}};
 for(const s of training||[])if(Number(s.player)===id)add(s.t,s.darts);
 for(const v of volume||[])if(Number(v.player)===id&&v.t<cut)add(v.t,v.darts);
 return out;
}
// Trainingsdarts in einem Zeitraum (gleiche Regel wie oben)
function trainingDarts(player,training,volume,since,from,to){
 const id=Number(player),cut=since??Infinity;let n=0;
 for(const s of training||[])if(Number(s.player)===id&&s.t>=from&&s.t<to)n+=s.darts;
 for(const v of volume||[])if(Number(v.player)===id&&v.t<cut&&v.t>=from&&v.t<to)n+=v.darts;
 return n;
}
// Bestwerte und Verlauf je Trainingsmodus (Cricket/Quoten: höher ist besser)
function modeSummary(player,training){
 const id=Number(player),by=new Map();
 for(const s of training||[])if(Number(s.player)===id){if(!by.has(s.mode))by.set(s.mode,[]);by.get(s.mode).push(s);}
 return [...by.entries()].map(([mode,list])=>{list.sort((a,b)=>a.t-b.t);
  const values=list.map(s=>s.value),half=Math.floor(list.length/2);
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  const early=mean(values.slice(0,half)),late=mean(values.slice(half));
  return {mode,label:MODES[mode]?.[0]||mode,unit:MODES[mode]?.[1]||'',sessions:list.length,best:Math.max(...values),last:values.at(-1),
   change:list.length>=4?Math.round((late-early)*10)/10:null,values};}).sort((a,b)=>b.sessions-a.sessions);
}
// Rangliste „Verbesserung“: alle Spieler mit genug Darts in beiden Zeiträumen, nach Δ.
function ranking(players,games,training,volume,since,now=Date.now()){
 const rows=players.map(p=>{const e=avgEntries(p.id,games,training),tr=trend(e,now);
  const wk=weekly(e,12,now).map(w=>w.all.avg);
  return {id:Number(p.id),name:p.name,...tr,weeks:wk,training30:trainingDarts(p.id,training,volume,since,now-30*DAY,now+DAY)};});
 const ranked=rows.filter(r=>r.verdict!=='few').sort((a,b)=>b.delta-a.delta||b.recent.avg-a.recent.avg);
 ranked.forEach((r,i)=>{r.place=i&&ranked[i-1].delta===r.delta?ranked[i-1].place:i+1;});
 const rest=rows.filter(r=>r.verdict==='few').sort((a,b)=>(b.recent.darts+b.previous.darts)-(a.recent.darts+a.previous.darts));
 return {ranked,rest};
}
// Ergebnis einer fertigen Trainingseinheit (training-core-Zustand) für einen Spieler.
function summarize(state,index){
 const p=state?.players?.[index];if(!p||p.bot||!state.done||!(p.darts>=9))return null;
 const m=state.mode,r=v=>Math.round(v*100)/100;let value,extra={};
 if(m==='x01'){value=p.darts?3*p.total/p.darts:0;extra={start:state.start,legs:p.legs,att:p.attempts||0,made:p.made||0};}
 else if(m==='high')value=3*p.score/p.darts;
 else if(m==='clock'||m==='doubles'){const hits=Math.min(21,p.target-1);value=100*hits/p.darts;extra={targets:hits};}
 else if(m==='cricket'){const marks=Object.values(p.marks||{}).reduce((a,b)=>a+b,0);value=marks/(p.darts/3);extra={marks};}
 else if(['bermuda','bobs','shanghai','balloons'].includes(m))value=p.score;
 else if(m==='checkout'){value=p.tries?100*p.checks/p.tries:0;extra={checks:p.checks,tries:p.tries,points:p.score,best:p.best||0,range:state.range};}
 else return null;
 const won=state.winners?.includes(index);
 return {mode:m,darts:p.darts,value:r(value),extra:{...extra,won:!!won,players:state.players.length}};
}
root.dartStatsCore={DAY,MODES,MIN_DARTS,avgEntries,sum,trend,weekStart,weekly,volumeWeekly,trainingDarts,modeSummary,ranking,summarize};
if(typeof module!=='undefined')module.exports=root.dartStatsCore;
})(typeof window!=='undefined'?window:globalThis);

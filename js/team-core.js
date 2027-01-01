/* 0.78 Team-Duell: reine Spiel- und Auslosungslogik, ohne Oberfläche und ohne Server (auch mit node prüfbar).
   Zwei Teams spielen X01 mit gemeinsamem Punktestand. Nach jeder Aufnahme ist das andere Team dran,
   im Team wirft immer der Nächste in der Reihe. Wer wirft, bekommt seine eigenen Werte (Average, 180er, Checkout). */
(function(root){
'use strict';
const STARTS=[301,501,701],BEST=[1,3,5,7],MIN=3,MAX=12;
const IMPOSSIBLE=new Set([163,166,169,172,173,175,176,178,179]);
const val=h=>h.base*h.mult;
const label=h=>!h.base?'Miss':h.base===25?(h.mult===2?'Bull':'25'):(h.mult===3?'T':h.mult===2?'D':'')+h.base;
const ALL=[{base:0,mult:1}];for(let b=1;b<=20;b++)for(let m=1;m<=3;m++)ALL.push({base:b,mult:m});ALL.push({base:25,mult:1},{base:25,mult:2});

/* ---------- Auslosung ---------- */
function shuffle(a,rng){const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
const known=p=>Number(p.avg)>0;
function strength(team,all){const k=(all||team).filter(known);const mid=k.length?k.reduce((n,p)=>n+Number(p.avg),0)/k.length:0;
 return team.length?team.reduce((n,p)=>n+(known(p)?Number(p.avg):mid),0)/team.length:0;}
/* fair: viele zufällige Aufteilungen, daraus eine der ausgeglichensten. Unbekannter Average zählt wie der Durchschnitt.
   prev: letzte Auslosung – „Neu auslosen“ soll möglichst nicht dieselben Teams bringen. */
function sideKey(a,b){return [a,b].map(t=>t.map(p=>String(p.id)).sort().join('|')).sort().join(' # ');}
function draw(players,fair,rng=Math.random,prev=''){
 const half=Math.ceil(players.length/2),seen=new Map();
 const split=()=>{const s=shuffle(players,rng);const t=[s.slice(0,half),s.slice(half)];return rng()<.5?t:[t[1],t[0]];};
 const use=fair&&players.filter(known).length>=2;
 for(let i=0;i<(use?600:12);i++){const t=split(),k=sideKey(t[0],t[1]);if(!seen.has(k))seen.set(k,{k,t,d:Math.abs(strength(t[0],players)-strength(t[1],players))});}
 let list=[...seen.values()];if(list.length>1)list=list.filter(x=>x.k!==prev);
 if(use){list.sort((a,b)=>a.d-b.d);const limit=Math.max(list[0].d+1,1.5);list=list.filter(x=>x.d<=limit);}
 return list[Math.floor(rng()*list.length)].t;
}

/* ---------- Spiel ---------- */
function create(teams,o={}){
 if(!Array.isArray(teams)||teams.length!==2||teams.some(t=>!t.length))throw Error('Jedes Team braucht mindestens einen Spieler.');
 const start=STARTS.includes(o.start)?o.start:501,starter=o.starter===1?1:0;
 return {version:1,id:o.id||'td'+Date.now().toString(36),start,bestOf:BEST.includes(o.bestOf)?o.bestOf:3,finish:o.finish==='straight'?'straight':'double',
  starter,turn:starter,leg:1,visit:[],done:false,winner:null,last:null,
  teams:teams.map(t=>({idx:0,rest:start,legs:0,darts:0,total:0,
   players:t.map(p=>({id:String(p.id),name:String(p.name||'Spieler').slice(0,40),avg:known(p)?Number(p.avg):null,darts:0,total:0,visits:0,best:0,s180:0,co:0}))}))};
}
const thrower=(s,t=s.turn)=>s.teams[t].players[s.teams[t].idx];
const drawn=s=>s.visit.reduce((n,h)=>n+val(h),0);
const need=s=>Math.floor(s.bestOf/2)+1;
function isBust(s,total,lastDouble){const r=s.teams[s.turn].rest-total;return r<0||s.finish==='double'&&(r===1||r===0&&!lastDouble);}
/* Aufnahme abschließen: total 0–180, darts 1–3 */
function commit(s,total,darts,bust,hits){
 const ti=s.turn,T=s.teams[ti],p=thrower(s);if(bust){total=0;darts=3;}
 T.rest-=total;T.total+=total;T.darts+=darts;p.total+=total;p.darts+=darts;p.visits++;p.best=Math.max(p.best,total);if(total===180)p.s180++;
 s.last={team:ti,id:p.id,name:p.name,total,bust:!!bust,rest:T.rest,hits:(hits||[]).map(label),leg:false};
 s.visit=[];T.idx=(T.idx+1)%T.players.length;
 if(T.rest===0){p.co=Math.max(p.co,total);T.legs++;s.last.leg=true;
  if(T.legs>=need(s)){s.done=true;s.winner=ti;return s;}
  s.leg++;s.teams.forEach(t=>{t.rest=s.start;});s.turn=(s.starter+s.leg-1)%2;return s;}
 s.turn=1-ti;return s;
}
function dart(s,h){
 if(s.done)throw Error('Das Spiel ist schon vorbei.');
 if(!ALL.some(x=>x.base===h.base&&(x.mult===h.mult||!h.base)))throw Error('Ungültiger Dart');
 s.visit.push({base:h.base,mult:h.base?h.mult:1});const sum=drawn(s),left=s.teams[s.turn].rest-sum;
 if(isBust(s,sum,h.mult===2&&h.base>0))return commit(s,0,3,true,s.visit);
 if(left===0||s.visit.length===3)return commit(s,sum,s.visit.length,false,s.visit);
 return s;
}
/* kleinste Dartzahl, mit der dieser Rest checkbar ist (0 = gar nicht) */
const coMemo=new Map();
function minDarts(rest,finish){const k=finish+rest;if(coMemo.has(k))return coMemo.get(k);
 const end=ALL.filter(h=>h.base&&(finish==='straight'||h.mult===2)).map(val);const all=[...new Set(ALL.map(val))];let r=0;
 if(end.includes(rest))r=1;else if(all.some(a=>end.includes(rest-a)))r=2;else if(all.some(a=>all.some(b=>end.includes(rest-a-b))))r=3;
 coMemo.set(k,r);return r;}
/* Gesamteingabe prüfen: {err} | {ask:[2,3]} (Checkout: mit wie vielen Darts?) | {ok} */
function check(s,total){
 if(!Number.isInteger(total)||total<0||total>180)return {err:'Bitte 0 bis 180 eingeben.'};
 if(IMPOSSIBLE.has(total))return {err:total+' kann man mit 3 Darts nicht werfen.'};
 if(s.visit.length)return {err:'In dieser Aufnahme sind schon einzelne Darts eingetragen.'};
 if(total===s.teams[s.turn].rest){const m=minDarts(total,s.finish);if(!m)return {err:total+' lässt sich nicht auschecken.'};const ask=[1,2,3].filter(n=>n>=m);return ask.length>1?{ask}:{ok:true,darts:3};}
 return {ok:true,darts:3};
}
function total(s,n,darts){const c=check(s,n);if(c.err)throw Error(c.err);return commit(s,n,darts||c.darts||3,isBust(s,n,n===s.teams[s.turn].rest),null);}
const avg=p=>p.darts?3*p.total/p.darts:0;

/* ---------- Abendtabelle ---------- */
function table(games){const m=new Map();for(const g of games||[])for(const [list,w] of [[g.w,1],[g.l,0]])for(const p of list){const r=m.get(p.id)||{id:p.id,name:p.name,games:0,wins:0};r.games++;r.wins+=w;r.name=p.name;m.set(p.id,r);}
 return [...m.values()].sort((a,b)=>b.wins-a.wins||a.games-b.games||a.name.localeCompare(b.name,'de'));}
root.dartTeamCore={STARTS,BEST,MIN,MAX,IMPOSSIBLE,draw,strength,sideKey,create,thrower,drawn,need,dart,total,check,minDarts,avg,table,label};
if(typeof module!=='undefined')module.exports=root.dartTeamCore;
})(typeof window!=='undefined'?window:globalThis);

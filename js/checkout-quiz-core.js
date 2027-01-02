/* 0.79 Checkout-Quiz: reine Rechenlogik, ohne Oberfläche und ohne Server (auch mit node prüfbar).
   Kern ist eine kleine Wurf-Rechnung: Wie oft trifft ein Hobbyspieler Single, Triple, Doppel oder Bull, und was liegt
   nach einem Fehlwurf noch drin? Daraus ergibt sich für jeden Weg, wie viel Chance er gegenüber dem besten Weg hat.
   So zählt nicht nur der eine Lehrbuch-Weg, sondern jeder, der am Board genauso gut ist. */
(function(root){
'use strict';
const BOARD=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const LEVELS={easy:[2,40],mid:[41,80],hard:[81,170]};
const ROUND=10,GOOD=.88,POOR=.6,DAY_SALT='coquiz-1';
const val=h=>h.base*h.mult;
const label=h=>!h.base?'0':h.base===25?(h.mult===2?'BULL':'25'):(h.mult===3?'T':h.mult===2?'D':'')+h.base;
const same=(a,b)=>!!a&&!!b&&a.base===b.base&&a.mult===b.mult;
const ALL=[];for(let b=20;b>=1;b--)for(const m of [1,2,3])ALL.push({base:b,mult:m});ALL.push({base:25,mult:1},{base:25,mult:2});
/* 'T20 · 19 · D10' → Würfe. Versteht die Schreibweise von js/checkout.js. */
function parse(way){return String(way||'').split('·').map(s=>s.trim()).filter(Boolean).map(s=>{
 if(/^bull(seye)?$/i.test(s))return {base:25,mult:2};const m=/^([TD]?)(\d+)$/.exec(s);return m?{base:+m[2],mult:m[1]==='T'?3:m[1]==='D'?2:1}:null;}).filter(Boolean);}
const text=way=>way.map(label).join(' · ');

/* ---------- Was geht überhaupt? ---------- */
const canMemo=new Map();
function can(rest,n=3){if(rest<2||n<1||rest>60*(n-1)+50)return false;const k=rest*4+n;if(canMemo.has(k))return canMemo.get(k);
 const ok=ALL.some(h=>{const r=rest-val(h);return r===0?h.mult===2:r>1&&can(r,n-1);});canMemo.set(k,ok);return ok;}
const ALL_RESTS=Array.from({length:169},(_,i)=>i+2);
const NOT=ALL_RESTS.filter(r=>!can(r)),YES=ALL_RESTS.filter(r=>can(r));

/* ---------- Wurf-Rechnung ---------- */
function spread(h){const o=[],add=(base,mult,p)=>o.push({v:base*mult,d:mult===2,p});
 if(h.base===25){add(25,2,h.mult===2?.12:.08);add(25,1,.3);const p=(h.mult===2?.58:.62)/20;for(const b of BOARD)add(b,1,p);return o;}
 const i=BOARD.indexOf(h.base),side=[BOARD[(i+1)%20],BOARD[(i+19)%20]];
 if(h.mult===1){add(h.base,1,.8);for(const s of side)add(s,1,.1);}
 else if(h.mult===3){add(h.base,3,.24);add(h.base,1,.46);for(const s of side){add(s,1,.12);add(s,3,.03);}}
 else{add(h.base,2,.22);add(h.base,1,.26);add(0,1,.32);for(const s of side){add(s,1,.06);add(s,2,.04);}}
 return o;}
const SPREAD=ALL.map(spread),at=h=>ALL.findIndex(x=>same(x,h));
const memo=new Map();
/* Chance, mit n Pfeilen auszumachen, wenn man zuerst auf ALL[i] zielt und danach bestmöglich weiterspielt */
function aim(rest,n,i){let s=0;for(const o of SPREAD[i]){const r=rest-o.v;if(r===0){if(o.d)s+=o.p;}else if(r>1&&n>1)s+=o.p*chance(r,n-1).v;}return s;}
function chance(rest,n){const k=rest*4+n;let m=memo.get(k);if(m)return m;m={v:0,i:-1};
 if(can(rest,n))for(let i=0;i<ALL.length;i++){const r=rest-val(ALL[i]);if(r===0?ALL[i].mult!==2:!can(r,n-1))continue;const v=aim(rest,n,i);if(v>m.v+1e-9)m={v,i};}
 memo.set(k,m);return m;}
/* Wie gut ist ein fertiger Weg? 1 = bestmöglich. Es zählt der schwächste Pfeil. */
function quality(rest,way){let r=rest,n=3,q=1;for(const h of way){const b=chance(r,n).v;if(!b)return 0;q=Math.min(q,aim(r,n,at(h))/b);r-=val(h);n--;}return q;}
function modelWay(rest){const w=[];let r=rest,n=3;while(r>0&&n>0){const m=chance(r,n);if(m.i<0)return [];w.push(ALL[m.i]);r-=val(ALL[m.i]);n--;}return w;}
/* Empfohlener Weg: der gewohnte aus der App, außer er verschenkt viel (das sind nur ein paar Zahlen ab 122) */
function bestWay(rest,standard){const s=parse(standard);return valid(rest,s)&&quality(rest,s)>=POOR?s:modelWay(rest);}

/* ---------- Antwort prüfen ---------- */
/* open = noch nicht fertig, ok = ausgemacht, sonst der Grund, warum es nicht passt */
function state(rest,hits){let r=rest;for(const [i,h] of hits.entries()){r-=val(h);
  if(r===0)return {rest:0,s:h.mult===2?(i===hits.length-1?'ok':'bust'):'nodouble'};
  if(r===1)return {rest:1,s:'one'};if(r<0)return {rest:r,s:'bust'};}
 return {rest:r,s:hits.length>=3?'short':'open'};}
function valid(rest,way){return way.length>0&&way.length<=3&&state(rest,way).s==='ok';}
/* hits = geworfene Felder oder null für „Geht nicht“. grade: 2 grün, 1 gelb, 0 rot */
function judge(rest,hits,standard,hint=false){
 const no=!can(rest),std=parse(standard),best=no?[]:bestWay(rest,standard);
 if(hits===null)return {grade:no?(hint?1:2):0,why:no?'trap':'possible',best};
 const s=state(rest,hits);if(s.s!=='ok')return {grade:0,why:no?'trapmiss':s.s,rest:s.rest,best};
 if(hint)return {grade:1,why:'hint',best};
 if(text(hits)===text(best))return {grade:2,why:'best',best};
 if(text(hits)===text(std))return {grade:2,why:'app',best};
 if(quality(rest,hits)>=GOOD)return {grade:2,why:'equal',best};
 const last=hits[hits.length-1];
 return {grade:1,why:hits.length>best.length?'longer':last.base===25&&best[best.length-1].base!==25?'bull':last.base%2&&!(best[best.length-1].base%2)?'odd':'chance',best};
}
/* Was bleibt, wenn der erste Triple-Versuch nur die Single trifft? */
function fallback(rest,way){const h=way[0];if(!h||h.mult!==3||way.length<2)return null;const r=rest-h.base;return {single:h.base,rest:r,can:can(r,2)};}

/* ---------- Runden ---------- */
function seed(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}h>>>=0;
 return ()=>{h=(h+0x6D2B79F5)>>>0;let t=Math.imul(h^h>>>15,1|h);t=(t+Math.imul(t^t>>>7,61|t))^t;return ((t^t>>>14)>>>0)/4294967296;};}
function pick(list,n,rng,weight=()=>1){const pool=list.slice(),out=[];while(out.length<n&&pool.length){const w=pool.map(weight),sum=w.reduce((a,b)=>a+b,0);let x=rng()*sum,i=0;while(i<pool.length-1&&(x-=w[i])>0)i++;out.push(pool.splice(i,1)[0]);}return out;}
const within=([a,b],list)=>list.filter(r=>r>=a&&r<=b);
/* Runde des Tages: überall dieselben zehn Zahlen, von leicht nach schwer. Jeden zweiten Tag ist eine Falle dabei. */
function daily(day){const rng=seed(DAY_SALT+day),trap=rng()<.5;
 const a=pick(within(LEVELS.easy,YES),3,rng),b=pick(within(LEVELS.mid,YES),3,rng),c=pick(within(LEVELS.hard,YES),trap?3:4,rng);
 if(trap)c.push(pick(NOT,1,rng)[0]);return [...a,...b,...c].sort((x,y)=>x-y);}
/* Übungsrunde: Was noch nicht sitzt, kommt öfter dran. seen = {rest: grade} */
function practice(level,seen={},rng=Math.random){const range=LEVELS[level]||LEVELS.easy,w=r=>({0:5,1:3,2:1})[seen[r]]||3;
 const out=pick(within(range,YES),ROUND,rng,w);if(level==='hard'&&rng()<.6)out[Math.floor(rng()*ROUND)]=pick(NOT,1,rng,w)[0];return out;}
const wrong=seen=>ALL_RESTS.filter(r=>seen[r]===0||seen[r]===1);
function repeat(seen,rng=Math.random){return pick(wrong(seen),ROUND,rng,r=>seen[r]===0?3:1);}
const points=list=>list.reduce((s,a)=>s+[0,2,3][a.g],0);
function dayBefore(day){const [y,m,d]=day.split('-').map(Number),t=new Date(Date.UTC(y,m-1,d-1));return t.toISOString().slice(0,10);}
function streak(old,day){if(old?.last===day)return old;const n=old?.last===dayBefore(day)?(old.n||0)+1:1;return {n,last:day,best:Math.max(n,old?.best||0)};}

root.dartQuizCore={BOARD,LEVELS,ROUND,GOOD,ALL,ALL_RESTS,NOT,YES,val,label,same,parse,text,can,chance,quality,modelWay,bestWay,state,valid,judge,fallback,daily,practice,repeat,wrong,points,dayBefore,streak,seed};
if(typeof module!=='undefined')module.exports=root.dartQuizCore;
})(typeof window!=='undefined'?window:globalThis);

/* DartPro 0.76c – TV-Caller auf dem Vereins-TV: Jede am Handy eingetragene Aufnahme wird auf dem TV
   mit der Arena-Stimme angesagt (Punkte, Rest, Bust, Game shot). Einmal antippen schaltet den Ton frei. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const KEY='dartpro-tv-caller';
const on=()=>{try{return localStorage.getItem(KEY)!=='0';}catch(_){return true;}};
const seen=new Set();let seeded=false,btn=null;
const visible=()=>{const v=$('view-tv');return !!v&&v.offsetParent!==null&&!document.hidden;};
function label(){if(!btn)return;btn.textContent=on()?'🔊 Caller an':'🔇 Caller aus';btn.setAttribute('aria-pressed',String(on()));}
function mount(){const bar=$('view-tv')?.querySelector('.tv-controls');if(!bar||btn?.isConnected)return;btn=document.createElement('button');btn.type='button';btn.className='btn-sm btn-secondary';btn.id='tv-caller-btn';
 btn.onclick=()=>{try{localStorage.setItem(KEY,on()?'0':'1');}catch(_){}label();if(on())window.dartCaller?.say(['w_letsplay']);};bar.append(btn);label();}
function scan(){
 mount();const C=window.dartCaller;const TM=window.dpCastTour?window.dpCastTour.matches:(typeof tournamentMatches!=='undefined'?tournamentMatches:null);if(!Array.isArray(TM))return;const src=window.dpCastTour?'cast':'db';if(src!==window.__dpCallerSrc){window.__dpCallerSrc=src;seeded=false;}
 const fresh=[];
 for(const m of TM){const v=m.live_visit;if(!v||v.kind!=='completed')continue;const k=m.id+'#'+v.revision+'#'+v.at;if(seen.has(k))continue;seen.add(k);if(seeded)fresh.push([m,v]);}
 seeded=true;if(seen.size>2000){const keep=[...seen].slice(-500);seen.clear();keep.forEach(k=>seen.add(k));}
 if(!fresh.length||!visible()||!on()||!C?.available)return;
 /* bei mehreren Boards gleichzeitig: nur die neueste Aufnahme ansagen, damit nichts durcheinander spricht */
 const [m,v]=fresh.sort((a,b)=>(a[1].at||0)-(b[1].at||0)).at(-1);const p=v.turn===2?m.p2:m.p1;
 if(!C.active())return;
 if(v.outcome==='bust')C.call({type:'bust'});
 else if(v.outcome==='checkout'){if(m.isFinished)C.call({type:'match',name:p?.name,id:p?.id});else C.call({type:'leg',name:p?.name,id:p?.id});}
 else C.call({type:'score',value:v.score,rest:Number(v.turn===2?m.p2Score:m.p1Score),name:p?.name,id:p?.id});
}
setInterval(scan,1000);
window.dpTvCaller={scan,on};
})();

/* Spielerprofil: Elo-Wertung, Formkurve, Abzeichen und Head-to-Head. Rechnet aus den erfassten Turnierspielen (nur Mitglieder). */
(function(){
'use strict';
const host=document.getElementById('view-stats');if(!host||!window.dartResultsData)return;
const D=window.dartResultsData;
const card=document.createElement('section');card.id='player-insights';card.className='dg-card insights-card';card.hidden=true;
const h=document.createElement('h3');h.textContent='📈 Spielerprofil & Vergleich';card.append(h);
const selA=document.createElement('select'),selB=document.createElement('select');
selA.setAttribute('aria-label','Spieler');selB.setAttribute('aria-label','Gegner');
const rowSel=document.createElement('div');rowSel.className='club-row';
const la=document.createElement('label');la.append('Spieler ',selA);const lb=document.createElement('label');lb.append('Gegner (Vergleich) ',selB);rowSel.append(la,lb);
const profile=document.createElement('div'),h2h=document.createElement('div'),eloBox=document.createElement('div');
card.append(rowSel,profile,h2h,eloBox);host.append(card);
const nm=id=>clubDatabase.find(p=>Number(p.id)===Number(id))?.name||'Spieler #'+id;
const day=iso=>new Date(iso).toLocaleDateString('de-DE',{timeZone:'Europe/Berlin'});
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
function fillSelect(sel,ids,keep,first){const v=keep||sel.value;sel.replaceChildren();if(first){const o=document.createElement('option');o.value='';o.textContent=first;sel.append(o);}for(const id of ids){const o=document.createElement('option');o.value=String(id);o.textContent=nm(id);sel.append(o);}if([...sel.options].some(o=>o.value===v))sel.value=v;}
function spark(values){
  const ns='http://www.w3.org/2000/svg',w=300,hgt=70,pad=6,svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${w} ${hgt}`);svg.setAttribute('class','insights-spark');svg.setAttribute('role','img');
  if(values.length<2){return null;}
  const min=Math.min(...values),max=Math.max(...values),span=max-min||1,step=(w-2*pad)/(values.length-1);
  const pts=values.map((v,i)=>[pad+i*step,hgt-pad-(v-min)/span*(hgt-2*pad)]);
  const line=document.createElementNS(ns,'polyline');line.setAttribute('points',pts.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','#b4ef63');line.setAttribute('stroke-width','2.5');svg.append(line);
  const last=pts[pts.length-1],dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',last[0]);dot.setAttribute('cy',last[1]);dot.setAttribute('r','4');dot.setAttribute('fill','#b4ef63');svg.append(dot);
  return svg;
}
function badges(id,games,elo){
  const mine=games.filter(g=>g.a.id===id||g.b.id===id).map(g=>{const me=g.a.id===id?g.a:g.b,op=g.a.id===id?g.b:g.a;return{me,op,win:g.winner===id};});
  const out=[];let streak=0,best=0;for(const g of mine){streak=g.win?streak+1:0;best=Math.max(best,streak);}
  const wins=mine.filter(g=>g.win).length;
  if(wins>=1)out.push(['🎯','Erster Sieg']);
  if(mine.length>=25)out.push(['🎽','25 Spiele']);if(mine.length>=50)out.push(['🏟️','50 Spiele']);if(mine.length>=100)out.push(['👑','100 Spiele']);
  if(wins>=10)out.push(['🥉','10 Siege']);if(wins>=25)out.push(['🥈','25 Siege']);if(wins>=50)out.push(['🥇','50 Siege']);
  if(best>=3)out.push(['🔥','3 Siege in Folge']);if(best>=5)out.push(['🔥🔥','5 Siege in Folge']);
  if(mine.some(g=>g.me.checkout>=100))out.push(['💥','Checkout ab 100']);
  if(mine.some(g=>g.me.checkout>=150))out.push(['🚀','Checkout ab 150']);
  if(mine.some(g=>g.win&&g.me.won>=2&&g.me.lost===0))out.push(['🧹','Glatter Sieg (ohne Legverlust)']);
  if(mine.some(g=>D.avg(g.me)>=60))out.push(['📈','Average ab 60 in einem Spiel']);
  const ranked=[...elo.rating.entries()].filter(([pid])=>(elo.count.get(pid)||0)>=3).sort((x,y)=>y[1]-x[1]);
  if(ranked[0]&&ranked[0][0]===id)out.push(['⭐','Elo-Spitzenreiter']);
  return out;
}
async function render(){
  const member=typeof isMember!=='undefined'&&isMember;card.hidden=!member;if(!member)return;
  let games;try{games=await D.load();}catch(_){profile.textContent='Statistik konnte nicht geladen werden.';return;}
  const ids=[...new Set(games.flatMap(g=>[g.a.id,g.b.id]))].sort((x,y)=>nm(x).localeCompare(nm(y),'de'));
  if(!ids.length){profile.textContent='Noch keine erfassten Spiele.';h2h.replaceChildren();eloBox.replaceChildren();return;}
  const me=typeof dartAuth!=='undefined'&&dartAuth?.playerId?String(dartAuth.playerId):'';
  fillSelect(selA,ids,selA.value||(ids.map(String).includes(me)?me:String(ids[0])));
  fillSelect(selB,ids.filter(i=>String(i)!==selA.value),selB.value,'– kein Vergleich –');
  const id=Number(selA.value),elo=D.elo(games);
  const mine=games.filter(g=>g.a.id===id||g.b.id===id).map(g=>({g,me:g.a.id===id?g.a:g.b,op:g.a.id===id?g.b:g.a,win:g.winner===id}));
  const wins=mine.filter(x=>x.win).length,sc=mine.reduce((n,x)=>n+x.me.score,0),dr=mine.reduce((n,x)=>n+x.me.darts,0);
  const p=document.createElement('div');p.className='insights-profile';
  p.append(el('p',`${nm(id)} · Elo ${Math.round(elo.rating.get(id)??1000)} · ${mine.length} Spiele, ${wins} Siege · Average ${dr?(3*sc/dr).toFixed(1):'–'}`,'insights-line'));
  const form=mine.slice(-20).map(x=>D.avg(x.me)).filter(v=>v>0);
  const sp=spark(form);
  if(sp){p.append(el('h4','Formkurve (Average der letzten Spiele)'),sp);}else p.append(el('p','Für eine Formkurve fehlen noch Spiele.','club-note'));
  const bd=badges(id,games,elo);
  p.append(el('h4','Abzeichen'));
  if(bd.length){const wrap=el('div',null,'insights-badges');bd.forEach(([i,t])=>{const b=el('span',i+' '+t,'insights-badge');wrap.append(b);});p.append(wrap);}else p.append(el('p','Noch keine Abzeichen – weiterspielen!','club-note'));
  profile.replaceChildren(p);
  /* Head-to-Head */
  h2h.replaceChildren();
  const opp=Number(selB.value);
  if(opp){
    const duel=games.filter(g=>(g.a.id===id&&g.b.id===opp)||(g.a.id===opp&&g.b.id===id));
    const box=el('div',null,'insights-h2h');box.append(el('h4',`${nm(id)} gegen ${nm(opp)}`));
    if(!duel.length)box.append(el('p','Noch kein direktes Duell erfasst.','club-note'));
    else{
      const w1=duel.filter(g=>g.winner===id).length,w2=duel.filter(g=>g.winner===opp).length,dr1=duel.filter(g=>g.winner==null).length;
      const side=(pid)=>{let s=0,d=0,lw=0;for(const g of duel){const x=g.a.id===pid?g.a:g.b;s+=x.score;d+=x.darts;lw+=x.won;}return{avg:d?3*s/d:0,legs:lw};};
      const s1=side(id),s2=side(opp);
      box.append(el('p',`Bilanz ${w1} : ${w2}${dr1?` (${dr1} unentschieden)`:''} · Legs ${s1.legs} : ${s2.legs} · Average ${s1.avg.toFixed(1)} : ${s2.avg.toFixed(1)}`,'insights-line'));
      const list=el('ul',null,'insights-duels');
      duel.slice(-5).reverse().forEach(g=>{const x=g.a.id===id?g.a:g.b,y=g.a.id===id?g.b:g.a;list.append(el('li',`${day(g.iso)}: ${x.won}:${y.won} ${g.winner===id?'(Sieg)':g.winner==null?'(unentschieden)':'(Niederlage)'}`));});
      box.append(el('p','Letzte Duelle:'),list);
    }
    h2h.append(box);
  }
  /* Elo-Rangliste */
  const ranked=[...elo.rating.entries()].sort((x,y)=>y[1]-x[1]);
  const t=document.createElement('table');t.className='mini-table';const hd=t.createTHead().insertRow();['#','Spieler','Elo','Spiele'].forEach(x=>hd.append(Object.assign(document.createElement('th'),{textContent:x})));
  const tb=t.createTBody();ranked.forEach(([pid,v],i)=>{const r=tb.insertRow();[i+1,nm(pid),Math.round(v),elo.count.get(pid)||0].forEach(c=>{r.insertCell().textContent=c;});});
  eloBox.replaceChildren(el('h4','Elo-Rangliste'),el('p','Stärkezahl nach jedem Spiel (Start 1000). Siege gegen starke Gegner zählen mehr.','club-note'),t);
}
selA.onchange=()=>{selB.value='';render();};selB.onchange=render;
let timer=0;function schedule(){clearTimeout(timer);timer=setTimeout(render,150);}
const old=window.switchView;if(typeof old==='function')window.switchView=function(v){const r=old.apply(this,arguments);if(v==='stats')schedule();return r;};
setTimeout(render,1500);setInterval(()=>{if(host.style.display!=='none')render();},20000);
})();

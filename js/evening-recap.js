/* Abend-Rückblick: Bild mit Sieger, Platzierungen und Highlights eines Spielabends zum Teilen. */
(function(){
'use strict';
const D=window.dartResultsData,anchor=document.getElementById('club-ranking');if(!D||!anchor)return;
const card=document.createElement('section');card.className='dg-card recap-card';card.hidden=true;
const h=document.createElement('h3');h.textContent='🌙 Abend-Rückblick';
const date=document.createElement('input');date.type='date';date.setAttribute('aria-label','Spielabend');
const btn=document.createElement('button');btn.type='button';btn.className='btn-sm btn-primary';btn.textContent='Rückblick als Bild';
const row=document.createElement('div');row.className='club-actions';row.append(date,btn);
const msg=document.createElement('p');msg.setAttribute('role','status');
card.append(h,row,msg);(document.getElementById('hall-of-fame')||anchor).after(card);
const berlin=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
const nm=id=>clubDatabase.find(p=>Number(p.id)===Number(id))?.name||'Spieler';
let games=[];
async function init(){
  const member=typeof isMember!=='undefined'&&isMember;card.hidden=!member;if(!member)return;
  try{games=await D.load();if(!date.value&&games.length)date.value=berlin(games[games.length-1].at);}catch(_){}
}
setInterval(init,10000);setTimeout(init,2500);
function summary(day){
  const g=games.filter(x=>berlin(x.at)===day);if(!g.length)return null;
  const t=new Map(),get=id=>{if(!t.has(id))t.set(id,{id,games:0,wins:0,won:0,lost:0,score:0,darts:0,best:0});return t.get(id);};
  let bestChk=null,bestAvg=null;
  for(const m of g){for(const s of [m.a,m.b]){const r=get(s.id);r.games++;r.wins+=m.winner===s.id?1:0;r.won+=s.won;r.lost+=s.lost;r.score+=s.score;r.darts+=s.darts;
    if(s.checkout&&(!bestChk||s.checkout>bestChk.v))bestChk={id:s.id,v:s.checkout};
    const a=D.avg(s);if(a>0&&(!bestAvg||a>bestAvg.v))bestAvg={id:s.id,v:a};}}
  const rows=[...t.values()].sort((x,y)=>y.wins-x.wins||(y.won-y.lost)-(x.won-x.lost)||(y.darts?y.score/y.darts:0)-(x.darts?x.score/x.darts:0));
  return{rows,bestChk,bestAvg,games:g.length};
}
btn.onclick=async()=>{
  await init();const day=date.value;if(!day){msg.textContent='Kein Spielabend vorhanden.';return;}
  const s=summary(day);if(!s){msg.textContent='An diesem Tag gibt es keine erfassten Spiele.';return;}
  const w=1080,rows=s.rows.slice(0,5),hgt=1000+rows.length*96,c=document.createElement('canvas');c.width=w;c.height=hgt;const g=c.getContext('2d');
  g.fillStyle='#101820';g.fillRect(0,0,w,hgt);g.fillStyle='#f5c542';g.fillRect(0,0,w,14);g.textAlign='center';g.textBaseline='middle';
  const fit=(t,max,size,wt)=>{let z=size;do{g.font=`${wt||'bold'} ${z}px sans-serif`;z-=2;}while(g.measureText(t).width>max&&z>16);};
  const dt=new Date(day+'T12:00:00').toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  g.fillStyle='#f5c542';fit('🎯 Spielabend',w-120,84);g.fillText('🎯 Spielabend',w/2,110);
  g.fillStyle='#fff';fit(dt,w-120,40,'normal');g.fillText(dt,w/2,190);
  g.fillStyle='#9fb3c4';g.font='30px sans-serif';g.fillText(`${s.games} Spiele`,w/2,245);
  g.font='140px sans-serif';g.fillText('🏆',w/2,400);
  g.fillStyle='#f5c542';fit(nm(s.rows[0].id),w-140,100);g.fillText(nm(s.rows[0].id),w/2,540);
  g.fillStyle='#fff';g.font='34px sans-serif';g.fillText(`Abendsieger · ${s.rows[0].wins} Siege aus ${s.rows[0].games} Spielen`,w/2,610);
  const medal=['🥇','🥈','🥉'];
  rows.forEach((r,i)=>{const y=720+i*96;g.fillStyle='#1c2a37';g.fillRect(60,y-40,w-120,84);g.textAlign='left';g.fillStyle=i<3?'#f5c542':'#fff';g.font='bold 42px sans-serif';g.fillText(medal[i]||`${i+1}.`,84,y+2);
    g.fillStyle='#fff';fit(nm(r.id),520,42);g.fillText(nm(r.id),170,y+2);g.fillStyle='#9fb3c4';g.font='30px sans-serif';g.textAlign='right';g.fillText(`${r.wins} Siege · Legs ${r.won}:${r.lost}`,w-84,y+2);g.textAlign='center';});
  let y=720+rows.length*96+50;g.fillStyle='#f5c542';g.font='bold 36px sans-serif';g.fillText('Highlights',w/2,y);g.fillStyle='#fff';g.font='32px sans-serif';
  if(s.bestAvg){y+=60;g.fillText(`Bester Average: ${nm(s.bestAvg.id)} (${s.bestAvg.v.toFixed(1)})`,w/2,y);}
  if(s.bestChk){y+=56;g.fillText(`Höchstes Checkout: ${nm(s.bestChk.id)} (${s.bestChk.v})`,w/2,y);}
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob){msg.textContent='Bild konnte nicht erstellt werden.';return;}
  const f=new File([blob],`Spielabend-${day}.png`,{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'Spielabend '+day});msg.textContent='Zum Teilen geöffnet.';return;}catch(e){if(e&&e.name==='AbortError'){msg.textContent='Abgebrochen.';return;}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);msg.textContent='Bild heruntergeladen.';
};
})();

/* DartPro 0.76 – Saison-Rückblick als Kurzvideo (9:16, ca. 16 s) pro Spieler.
   Wird komplett im Gerät gezeichnet (Canvas) und aufgenommen (MediaRecorder) – keine Daten verlassen das Handy,
   bis man selbst teilt. Daten: Vereinsspiele des gewählten Jahres. Ohne Musik. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const W=720,H=1280,FPS=30;
const GREEN='#2f9a3c',LIGHT='#9be894',GOLD='#f5c542';
const fmt1=v=>Number(v).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});
function stats(games,id,year){
 id=Number(id);const mine=games.filter(g=>new Date(g.at).getFullYear()===year&&(g.a.id===id||g.b.id===id));
 if(!mine.length)return null;
 let wins=0,legsW=0,legsL=0,darts=0,score=0,bestAvg=0,bestCo=0,streak=0,bestStreak=0;const opp=new Map();
 for(const g of mine){const me=g.a.id===id?g.a:g.b,o=g.a.id===id?g.b:g.a;
  legsW+=me.won;legsL+=me.lost;darts+=me.darts;score+=me.score;if(me.darts>=15)bestAvg=Math.max(bestAvg,3*me.score/me.darts);bestCo=Math.max(bestCo,me.checkout||0);
  const won=g.winner===id;if(won){wins++;streak++;bestStreak=Math.max(bestStreak,streak);}else streak=0;
  const x=opp.get(o.id)||{id:o.id,n:0,w:0};x.n++;if(won)x.w++;opp.set(o.id,x);}
 const rival=[...opp.values()].sort((a,b)=>b.n-a.n)[0];
 const E=window.dartResultsData.elo(games.filter(g=>new Date(g.at).getFullYear()===year));
 const ranked=[...E.rating.entries()].filter(([pid])=>(E.count.get(pid)||0)>=3).sort((a,b)=>b[1]-a[1]);
 const rank=ranked.findIndex(([pid])=>pid===id)+1;
 const nm=pid=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>Number(p.id)===Number(pid))?.name)||'Gegner';
 return {year,games:mine.length,wins,legsW,legsL,avg:darts?3*score/darts:0,bestAvg,bestCo,bestStreak,rank,of:ranked.length,
  rival:rival?{name:nm(rival.id),n:rival.n,w:rival.w}:null};}
/* ---------- Zeichnen ---------- */
const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
function bg(c,t){const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#0c1a10');g.addColorStop(.55,'#0b0f14');g.addColorStop(1,'#13301a');c.fillStyle=g;c.fillRect(0,0,W,H);
 c.save();c.globalAlpha=.08;c.strokeStyle=LIGHT;c.lineWidth=2;const cx=W/2,cy=H*.52,r0=420+20*Math.sin(t*.8);
 for(let k=0;k<6;k++){c.beginPath();c.arc(cx,cy,r0-k*70,0,Math.PI*2);c.stroke();}
 for(let k=0;k<20;k++){const a=k/20*Math.PI*2+t*.05;c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.sin(a)*r0,cy-Math.cos(a)*r0);c.stroke();}c.restore();}
function text(c,s,x,y,size,color='#fff',weight=800,align='center',alpha=1){c.save();c.globalAlpha=alpha;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=`${weight} ${size}px "Barlow Condensed","Oswald",system-ui,sans-serif`;c.fillText(s,x,y);c.restore();}
function big(c,label,value,sub,p,color=LIGHT){const a=ease(p*2.2),y=H*.5+(1-a)*60;
 text(c,label.toUpperCase(),W/2,y-210,44,'#cfd6dd',700,'center',a);text(c,value,W/2,y,220,color,900,'center',a);if(sub)text(c,sub,W/2,y+170,40,'#cfd6dd',600,'center',ease(p*2.2-.4));}
function header(c,name,year){text(c,'TV 1880 KLEIN ILSEDE · DART',W/2,90,32,LIGHT,800);text(c,`${name} · Saison ${year}`,W/2,140,34,'#cfd6dd',600);}
function scenes(s,name,logo){
 const L=[];
 L.push({d:3,draw:(c,p)=>{const a=ease(p*1.8);if(logo){c.save();c.globalAlpha=a;const sz=300;c.drawImage(logo,W/2-sz/2,H*.27-sz/2+(1-a)*40,sz,sz);c.restore();}
  text(c,'MEIN DART-JAHR',W/2,H*.52,78,'#fff',900,'center',a);text(c,String(s.year),W/2,H*.62,170,GOLD,900,'center',ease(p*1.8-.3));text(c,name.toUpperCase(),W/2,H*.75,70,LIGHT,800,'center',ease(p*1.8-.6));}});
 L.push({d:2.6,draw:(c,p)=>{header(c,name,s.year);big(c,'Vereinsspiele',String(Math.round(s.games*ease(p*1.6))),`${s.wins} Siege · ${s.legsW}:${s.legsL} Legs`,p);}});
 L.push({d:2.6,draw:(c,p)=>{header(c,name,s.year);big(c,'Mein Average',fmt1(s.avg*ease(p*1.6)),s.bestAvg?`Bestes Spiel: Ø ${fmt1(s.bestAvg)}`:'',p,GOLD);}});
 if(s.bestCo)L.push({d:2.4,draw:(c,p)=>{header(c,name,s.year);big(c,'Höchstes Finish',String(Math.round(s.bestCo*ease(p*1.6))),s.bestCo>=100?'Ton-Plus-Checkout! 💥':'Sauber gecheckt',p);}});
 if(s.bestStreak>=2)L.push({d:2.2,draw:(c,p)=>{header(c,name,s.year);big(c,'Siegesserie',String(s.bestStreak),'Spiele in Folge gewonnen 🔥',p,GOLD);}});
 if(s.rival)L.push({d:2.4,draw:(c,p)=>{header(c,name,s.year);const a=ease(p*2.2);text(c,'MEIN DAUERGEGNER',W/2,H*.36,44,'#cfd6dd',700,'center',a);text(c,s.rival.name.toUpperCase(),W/2,H*.47,110,'#fff',900,'center',a);
  text(c,`${s.rival.w} : ${s.rival.n-s.rival.w}`,W/2,H*.6,150,s.rival.w*2>=s.rival.n?LIGHT:'#ff8a8a',900,'center',ease(p*2.2-.3));text(c,`aus ${s.rival.n} Duellen`,W/2,H*.7,40,'#cfd6dd',600,'center',ease(p*2.2-.5));}});
 if(s.rank)L.push({d:2.4,draw:(c,p)=>{header(c,name,s.year);big(c,'Platz in der Elo-Wertung',`#${s.rank}`,`von ${s.of} Spielern`,p,s.rank<=3?GOLD:LIGHT);}});
 L.push({d:2.6,draw:(c,p)=>{const a=ease(p*1.8);if(logo){c.save();c.globalAlpha=a;c.drawImage(logo,W/2-110,H*.3-110,220,220);c.restore();}
  text(c,`DANKE FÜR ${s.year}!`,W/2,H*.5,92,'#fff',900,'center',a);text(c,`Auf ein starkes ${s.year+1} 🎯`,W/2,H*.58,54,LIGHT,700,'center',ease(p*1.8-.3));text(c,'VereinsDart Pro',W/2,H*.9,36,'#9aa5ae',600,'center',ease(p*1.8-.5));}});
 return L;}
function frameAt(c,L,t){let acc=0;for(const sc of L){if(t<acc+sc.d){bg(c,t);sc.draw(c,(t-acc)/sc.d);
   const f=Math.min((t-acc)/.25,(acc+sc.d-t)/.25,1);if(f<1){c.fillStyle=`rgba(11,15,20,${1-f})`;c.fillRect(0,0,W,H);}return true;}acc+=sc.d;}return false;}
const duration=L=>L.reduce((n,s)=>n+s.d,0);
function loadLogo(){return new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src='/icons/club-logo-original.png';});}
function mime(){const list=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];return list.find(m=>window.MediaRecorder?.isTypeSupported?.(m))||'';}
/* ---------- Oberfläche ---------- */
const dlg=document.createElement('dialog');dlg.id='sv-dialog';dlg.className='svid-dialog';
dlg.innerHTML=`<h2>🎬 Saison-Rückblick</h2><div class="svid-row"><select id="svid-year" aria-label="Saison"></select><select id="svid-player" aria-label="Spieler" hidden></select></div>
<div class="svid-stage"><canvas id="svid-canvas" width="${W}" height="${H}"></canvas><video id="svid-video" playsinline controls hidden></video></div>
<p id="svid-status" class="svid-status" role="status"></p>
<div class="svid-actions"><button type="button" class="btn-primary" id="svid-make">🎬 Video erstellen</button><button type="button" class="btn-primary" id="svid-share" hidden>📤 Teilen</button><button type="button" class="btn-secondary" id="svid-close">Schließen</button></div>`;
document.body.append(dlg);
let blob=null,busy=false,cache=null;
const meId=()=>window.dartAuth?.playerId;
async function prepare(){const games=await window.dartResultsData.load();cache=games;const years=[...new Set(games.map(g=>new Date(g.at).getFullYear()))].sort((a,b)=>b-a);
 const ys=$('svid-year');ys.innerHTML=(years.length?years:[new Date().getFullYear()]).map(y=>`<option>${y}</option>`).join('');
 const ps=$('svid-player'),admin=typeof isAdmin!=='undefined'&&isAdmin;ps.hidden=!admin;
 if(admin)ps.innerHTML=(typeof clubDatabase!=='undefined'?clubDatabase:[]).map(p=>`<option value="${p.id}"${String(p.id)===String(meId())?' selected':''}>${String(p.name).replace(/</g,'&lt;')}</option>`).join('');
 preview();}
function current(){const id=$('svid-player').hidden?meId():$('svid-player').value;const name=(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(id))?.name)||'Spieler';return {id,name,s:cache?stats(cache,id,+$('svid-year').value):null};}
let logoImg=null;
async function preview(){logoImg=logoImg||await loadLogo();const {name,s}=current();const c=$('svid-canvas').getContext('2d');$('svid-video').hidden=true;$('svid-canvas').hidden=false;$('svid-share').hidden=true;blob=null;
 if(!s){bg(c,0);text(c,'Keine Vereinsspiele',W/2,H/2-40,70);text(c,'in dieser Saison',W/2,H/2+40,50,'#cfd6dd',600);$('svid-make').disabled=true;$('svid-status').textContent='';return;}
 $('svid-make').disabled=false;const L=scenes(s,name,logoImg);frameAt(c,L,1.6);$('svid-status').textContent=`${s.games} Spiele · ca. ${Math.round(duration(L))} Sekunden Video`;}
async function record(){if(busy)return;const {name,s}=current();if(!s)return;const m=mime();const cv=$('svid-canvas'),c=cv.getContext('2d');
 if(!m||!cv.captureStream){$('svid-status').textContent='Dieses Gerät kann kein Video aufnehmen – du kannst die Vorschau als Bild speichern (lange drücken).';return;}
 busy=true;$('svid-make').disabled=true;const L=scenes(s,name,logoImg),dur=duration(L);
 const stream=cv.captureStream(FPS),rec=new MediaRecorder(stream,{mimeType:m,videoBitsPerSecond:4e6}),chunks=[];
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 const done=new Promise(r=>rec.onstop=r);rec.start(250);const t0=performance.now();
 await new Promise(res=>{const step=()=>{const t=(performance.now()-t0)/1000;$('svid-status').textContent=`Video wird erstellt … ${Math.min(100,Math.round(100*t/dur))} %`;if(!frameAt(c,L,t)){res();return;}requestAnimationFrame(step);};requestAnimationFrame(step);});
 rec.stop();await done;stream.getTracks().forEach(t=>t.stop());
 blob=new Blob(chunks,{type:m.split(';')[0]});const v=$('svid-video');v.src=URL.createObjectURL(blob);v.hidden=false;cv.hidden=true;
 $('svid-share').hidden=false;$('svid-make').disabled=false;$('svid-make').textContent='↻ Neu erstellen';$('svid-status').textContent=`Fertig! ${(blob.size/1048576).toFixed(1)} MB`;busy=false;}
async function share(){if(!blob)return;const ext=blob.type.includes('mp4')?'mp4':'webm',{name}=current(),file=new File([blob],`Saison-${$('svid-year').value}-${name.replace(/[^\wäöüÄÖÜß-]+/g,'_')}.${ext}`,{type:blob.type});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],text:`Mein Dart-Jahr ${$('svid-year').value} beim TV 1880 🎯`});return;}catch(e){if(e.name==='AbortError')return;}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.append(a);a.click();setTimeout(()=>a.remove(),500);}
dlg.addEventListener('change',e=>{if(e.target.id==='svid-year'||e.target.id==='svid-player')preview();});
dlg.addEventListener('click',e=>{if(e.target.id==='svid-close'||e.target===dlg){if(!busy)dlg.close();}if(e.target.id==='svid-make')record();if(e.target.id==='svid-share')share();});
async function open(){if(meId()==null){window.dartOpenAccount?.();return;}$('svid-make').textContent='🎬 Video erstellen';dlg.showModal();$('svid-status').textContent='Lade Saison …';try{await prepare();}catch(_){$('svid-status').textContent='Spiele konnten nicht geladen werden.';}}
window.dpSeasonVideo={open,stats};
function addButton(){const st=$('view-stats');if(!st||$('svid-btn'))return;const b=document.createElement('button');b.id='svid-btn';b.type='button';b.className='svid-btn';b.innerHTML='<span>🎬</span><b>Mein Saison-Rückblick</b><small>Kurzvideo zum Teilen</small>';b.onclick=open;st.prepend(b);}
setTimeout(addButton,1500);
})();

/* Saison-/Monatsabschluss: Siegerliste und Urkunden als Bild (PNG) zum Teilen, z. B. für WhatsApp. Liest die angezeigte Rangliste. */
(function(){
'use strict';
const ranking=document.getElementById('club-ranking');if(!ranking)return;
const clubKey='dartpro-club-name-v1';
const box=document.createElement('section');box.className='dg-card cert-card';box.hidden=true;
box.innerHTML='<h3>🏅 Siegerliste &amp; Urkunden</h3><p class="club-note">Erstellt aus der oben angezeigten Rangliste ein Bild mit der Siegerehrung.</p>';
const nameLabel=document.createElement('label');nameLabel.textContent='Vereinsname auf der Urkunde ';
const nameInput=document.createElement('input');nameInput.maxLength=40;nameInput.placeholder='z. B. Dartclub';try{nameInput.value=localStorage.getItem(clubKey)||'';}catch(_){}
nameInput.onchange=()=>{try{localStorage.setItem(clubKey,nameInput.value.trim());}catch(_){}};nameLabel.append(nameInput);
const row=document.createElement('div');row.className='club-actions';
const list=document.createElement('button');list.type='button';list.className='btn-sm btn-primary';list.textContent='Siegerliste als Bild';
const cert=document.createElement('button');cert.type='button';cert.className='btn-sm btn-secondary';cert.textContent='Urkunden Platz 1–3';
const msg=document.createElement('p');msg.setAttribute('role','status');
row.append(list,cert);box.append(nameLabel,row,msg);
ranking.closest('section,.dg-card')?ranking.closest('section,.dg-card').after(box):ranking.after(box);
function rows(){return[...ranking.querySelectorAll('tbody tr')].map(tr=>{const c=[...tr.cells].map(x=>x.textContent.trim());const m=/^(\d+)\.\s*(.*)$/.exec(c[0]||'');return m?{place:+m[1],name:m[2],games:c[1],legs:c[2],avg:c[3],checkout:c[4]}:null;}).filter(Boolean);}
function period(){const t=document.getElementById('club-period-type')?.value;if(t==='season'){const s=document.getElementById('club-season');return s?.selectedOptions?.[0]?.textContent?.trim()||'Saison';}
  const m=document.getElementById('club-month')?.value;if(!m)return'Monat';const [y,mo]=m.split('-');return new Date(+y,+mo-1,1).toLocaleDateString('de-DE',{month:'long',year:'numeric'});}
function sync(){const member=typeof isMember!=='undefined'&&isMember;box.hidden=!member||!rows().length;}
new MutationObserver(sync).observe(ranking,{childList:true,subtree:true});sync();
const BG='#101820',GOLD='#f5c542',TXT='#ffffff';
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=BG;g.fillRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';return[c,g];}
function fit(g,text,max,size,weight){let s=size;do{g.font=`${weight||'bold'} ${s}px sans-serif`;s-=2;}while(g.measureText(text).width>max&&s>16);}
function toBlob(c){return new Promise(r=>c.toBlob(r,'image/png'));}
async function out(c,file){
  const blob=await toBlob(c);if(!blob){msg.textContent='Bild konnte nicht erstellt werden.';return;}
  const f=new File([blob],file,{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:file});msg.textContent='Zum Teilen geöffnet.';return;}catch(e){if(e&&e.name==='AbortError'){msg.textContent='Abgebrochen.';return;}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);msg.textContent='Bild heruntergeladen.';
}
const club=()=>nameInput.value.trim()||'DartPro';
const medal=['🥇','🥈','🥉'];
list.onclick=async()=>{
  const r=rows().slice(0,10);if(!r.length)return;msg.textContent='';
  const w=1080,h=260+r.length*110+80,[c,g]=canvas(w,h);
  g.fillStyle=GOLD;g.fillRect(0,0,w,14);g.fillStyle=GOLD;fit(g,'🏆 Siegerliste',w-120,92);g.fillText('🏆 Siegerliste',w/2,110);
  g.fillStyle=TXT;fit(g,period()+' · '+club(),w-120,44,'normal');g.fillText(period()+' · '+club(),w/2,190);
  r.forEach((x,i)=>{const y=270+i*110;g.fillStyle=i<3?'#1f2d3a':'#18232d';g.fillRect(50,y-45,w-100,96);
    g.textAlign='left';g.fillStyle=i<3?GOLD:TXT;g.font='bold 54px sans-serif';g.fillText(medal[i]||x.place+'.',80,y+3);
    g.fillStyle=TXT;fit(g,x.name,540,50);g.fillText(x.name,190,y-8);g.fillStyle='#9fb3c4';g.font='28px sans-serif';g.fillText(`${x.games} Sp./Siege · AVG ${x.avg}`,190,y+30);
    g.textAlign='right';g.fillStyle=GOLD;g.font='bold 40px sans-serif';g.fillText('Legs '+x.legs,w-80,y+3);g.textAlign='center';});
  await out(c,'Siegerliste-'+period().replace(/\s+/g,'-')+'.png');
};
cert.onclick=async()=>{
  const r=rows().slice(0,3);if(!r.length)return;msg.textContent='';
  for(const x of r){
    const w=1080,h=1440,[c,g]=canvas(w,h);
    g.strokeStyle=GOLD;g.lineWidth=14;g.strokeRect(40,40,w-80,h-80);g.lineWidth=3;g.strokeRect(70,70,w-140,h-140);
    g.fillStyle=GOLD;fit(g,'URKUNDE',w-200,130);g.fillText('URKUNDE',w/2,230);
    g.font='200px sans-serif';g.fillText(medal[x.place-1]||'🎯',w/2,470);
    g.fillStyle=TXT;fit(g,`${x.place}. Platz`,w-200,90);g.fillText(`${x.place}. Platz`,w/2,660);
    g.fillStyle='#9fb3c4';g.font='36px sans-serif';g.fillText('verliehen an',w/2,760);
    g.fillStyle=GOLD;fit(g,x.name,w-200,120);g.fillText(x.name,w/2,880);
    g.fillStyle=TXT;fit(g,period(),w-200,56,'normal');g.fillText(period(),w/2,1020);
    g.fillStyle='#9fb3c4';g.font='34px sans-serif';g.fillText(`Spiele/Siege ${x.games} · Legs ${x.legs} · AVG ${x.avg}`,w/2,1110);
    g.fillStyle=TXT;fit(g,club(),w-200,48);g.fillText(club(),w/2,1260);
    await out(c,`Urkunde-${x.place}-${x.name.replace(/[^\wäöüÄÖÜß-]+/g,'_')}.png`);
  }
};
})();

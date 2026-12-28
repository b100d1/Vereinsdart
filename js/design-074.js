/* DartPro 0.74 – Design: Spielerbereich im Hero, Spielerkarte (Sammelkarten-Stil), einheitliche Linien-Symbole statt Emojis, Steckbrief beim Kopfgeld. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:1,minimumFractionDigits:Number(n)%1?1:0});
const member=()=>!!window.dartAuth?.playerId;
const me=()=>Number(window.dartAuth?.playerId);
const nameOf=id=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(id))?.name)||'';

// ---------- Symbole (einheitliche Linien-Icons) ----------
const P={
 home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
 groups:'<path d="M3 5h5v4H3zM3 15h5v4H3z"/><path d="M8 7h3v10H8M11 12h4"/><path d="M15 10h6v4h-6z"/>',
 bot:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
 bar:'<path d="M5 8h11v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/>',
 more:'<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
 trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8 20h8M9.5 17h5"/>',
 swords:'<path d="M4 4l9 9M4 4h4M4 4v4"/><path d="M20 4l-9 9M20 4h-4M20 4v4"/><path d="M7 15l2 2-3 3-2-2zM17 15l-2 2 3 3 2-2z"/>',
 cap:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 9v5"/>',
 ticket:'<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 star:'<path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z"/>',
 gift:'<path d="M3 9h18v4H3zM5 13v8h14v-8M12 9v12"/><path d="M12 9c-2-4-6-3-5-1s5 1 5 1zM12 9c2-4 6-3 5-1s-5 1-5 1z"/>',
 joystick:'<rect x="3" y="14" width="18" height="6" rx="2"/><path d="M12 14V8"/><circle cx="12" cy="6" r="2.5"/><circle cx="7" cy="17" r=".8" fill="currentColor"/>',
 fire:'<path d="M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 4 4 1-3 0-5 0-8z"/>',
 bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
 card:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 7h6M9 16l3-4 3 4"/>',
 share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 live:'<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>',
 medal:'<circle cx="12" cy="15" r="6"/><path d="M8 3l2 6M16 3l-2 6M12 12.5l.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/>'
};
const icon=(k,cls='ic')=>P[k]?`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`:'';
const EMOJI=[['🏆','trophy'],['⚔️','swords'],['🎓','cap'],['🔮','ticket'],['🎯','target'],['📊','chart'],['⭐','star'],['🎁','gift'],['🕹️','joystick'],['🔥','fire'],['⚡','bolt'],['📅','calendar'],['🏅','medal'],['🥇','medal']];

function iconize(root){
 for(const el of root.querySelectorAll('.rv-head small,.vm-head small,.tp-hc-copy small,.vm-top-bar small,.home-section-title,.btn-sm,.ar-week-head,.qs-head small,.bd-head small,.rc-head small')){
  if(el.dataset.ic)continue;
  const t=el.firstChild;if(!t||t.nodeType!==3)continue;
  const s=t.textContent.trimStart();const hit=EMOJI.find(([e])=>s.startsWith(e));if(!hit)continue;
  t.textContent=s.slice(hit[0].length).replace(/^\uFE0F?\s*/,'');
  el.insertAdjacentHTML('afterbegin',icon(hit[1]));el.dataset.ic='1';
 }
}
function navIcons(){
 const map={'tab-home':'home','tab-groups':'groups','tab-bot':'bot','tab-bar':'bar'};
 for(const [id,k] of Object.entries(map)){const i=$(id)?.querySelector('.club-icon');if(i&&!i.dataset.svg){i.innerHTML=icon(k);i.dataset.svg='1';}}
 const m=document.querySelector('.club-nav-more summary .club-icon');if(m&&!m.dataset.svg){m.innerHTML=icon('more');m.dataset.svg='1';}
}

// ---------- Kennzahlen aus den Turnierspielen ----------
let games=null,loading=null,trainer=null;
async function data(){
 if(!games&&!loading&&window.dartResultsData)loading=window.dartResultsData.load().then(g=>{games=g||[];}).catch(()=>{}).finally(()=>{loading=null;});
 if(!trainer&&member()&&window.dartTrainer?.data)trainer=window.dartTrainer.data()||null;
 return games;
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function profile(id){
 if(!games)return null;
 const mine=games.filter(g=>g.a.id===id||g.b.id===id).map(g=>{const s=g.a.id===id?g.a:g.b,o=g.a.id===id?g.b:g.a;return {at:g.at,avg:s.darts?3*s.score/s.darts:0,win:g.winner===id,draw:g.winner==null,co:s.checkout,legs:s.won,olegs:o.won};});
 if(!mine.length)return {games:0,last:[]};
 const since=Date.now()-90*864e5,recent=mine.filter(x=>x.at>=since),base=recent.length>=5?recent:mine;
 const mean=a=>a.reduce((n,x)=>n+x,0)/(a.length||1);
 const avgs=base.map(x=>x.avg).filter(Boolean),avg=mean(avgs),all=mean(mine.map(x=>x.avg).filter(Boolean));
 const sd=Math.sqrt(mean(avgs.map(a=>(a-avg)**2)));
 const last=mine.slice(-10),avg10=mean(last.map(x=>x.avg).filter(Boolean));
 const wins=base.filter(x=>x.win).length,wr=100*wins/base.length;
 const hi=Math.max(0,...mine.map(x=>x.co||0)),cos=mine.map(x=>x.co).filter(c=>c>0),coAvg=mean(cos);
 const st=trainer&&Number(trainer.player)===id?trainer.stats:null;
 const r={
  SCO:Math.round(clamp(22+0.9*avg,35,99)),
  DOP:Math.round(clamp(st?.co40!=null?32+1.7*Number(st.co40):38+0.75*(coAvg||0),35,99)),
  CHK:Math.round(clamp(40+0.33*hi,35,99)),
  SIE:Math.round(clamp(40+0.55*wr,35,99)),
  KON:Math.round(clamp(99-1.6*sd,35,99)),
  FOR:Math.round(clamp(72+1.6*(avg10-all),35,99))
 };
 const ovr=Math.round(clamp(.32*r.SCO+.2*r.DOP+.13*r.CHK+.15*r.SIE+.1*r.KON+.1*r.FOR,35,99));
 const tier=ovr>=82?'holo':ovr>=72?'gold':ovr>=62?'silver':'bronze';
 return {games:mine.length,avg,all,avg10,sd,wr,hi,coAvg,co40:st?.co40,last,r,ovr,tier,base:base.length};
}
const LABEL={SCO:'Scoring',DOP:'Doppel',CHK:'Finish',SIE:'Siege',KON:'Konstanz',FOR:'Form'};

// ---------- Hero: Spielerbereich ----------
const strip=document.createElement('div');strip.className='hm-strip';strip.hidden=true;
function spark(last){
 if(last.length<2)return '';
 const v=last.map(x=>x.avg),mn=Math.min(...v)-3,mx=Math.max(...v)+3,w=120,h=34;
 const pts=v.map((a,i)=>[i*(w/(v.length-1)),h-(a-mn)/(mx-mn||1)*h]);
 const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
 return `<svg class="hm-spark" viewBox="-3 -3 ${w+6} ${h+6}" aria-hidden="true"><defs><linearGradient id="hmg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#hmg)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>${pts.map((p,i)=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i===pts.length-1?3.4:2}" fill="${last[i].win?'#9be894':last[i].draw?'#fff':'#ff8a8a'}"/>`).join('')}</svg>`;
}
let stripKey='';
function renderStrip(){
 const hero=$('homeMatch');if(!hero)return;
 const copy=hero.querySelector('.home-match-copy');if(!strip.isConnected&&copy)copy.after(strip);
 if(!member()){strip.hidden=true;stripKey='';return;}
 const id=me(),p=profile(id);if(!p){data();return;}
 const pr=window.dartRewards?.progress?.(),lv=pr?.level||window.dartRewards?.level?.(id)||0,pl=window.dartLeague?.place?.(id);
 const k=JSON.stringify([lv,pl,p.games,p.ovr,pr?.xp]);if(k===stripKey)return;stripKey=k;
 strip.hidden=false;
 strip.innerHTML=`<button type="button" class="hm-tile hm-ovr ${p.tier||'bronze'}" data-ds="card" aria-label="Meine Spielerkarte öffnen"><b>${p.ovr||'–'}</b><small>Karte</small></button>
 ${pr?`<button type="button" class="hm-tile hm-lv" data-ds="spind" aria-label="Level ${pr.level}: ${pr.into} von ${pr.need} XP, noch ${pr.left} XP bis Level ${pr.next}"><span class="hm-ring" style="--p:${Math.min(100,Math.round(pr.into/Math.max(1,pr.need)*100))}"><b>${pr.level}</b></span><em>noch <strong>${pr.left}</strong> XP</em></button>`:`<div class="hm-tile"><small>Level</small><b>${lv||'–'}</b></div>`}
 <div class="hm-tile hm-form"><small>Form</small>${spark(p.last)||'<b>–</b>'}<em>${p.avg10?'Ø '+f1(p.avg10.toFixed(1)):''}</em></div>
 <div class="hm-tile"><small>Liga</small><b>${pl?pl.place+'.':'–'}</b><em>${pl?esc(pl.league):''}</em></div>`;
}

// ---------- Spielerkarte ----------
const box=document.createElement('div');box.id='pc-box';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Spielerkarte');document.body.append(box);
let viewId=null;
function cardHtml(id){
 const p=profile(id),name=nameOf(id)||'Spieler';
 if(!p||!p.games)return `<div class="pc-empty">Noch keine Turnierspiele – die Karte entsteht mit dem ersten Spiel.</div>`;
 const fig=window.dartRewards?.figure?.(id,'pc-fig')||`<div class="pc-fig pc-fig-txt">${esc(name.slice(0,2).toUpperCase())}</div>`;
 const tierName={holo:'Holo · Spitzenklasse',gold:'Gold',silver:'Silber',bronze:'Bronze'}[p.tier];
 return `<div class="pc-card ${p.tier}" data-ds="flip" tabindex="0" aria-label="Karte umdrehen">
  <div class="pc-face pc-front">
   <div class="pc-shine"></div>
   <div class="pc-top"><div class="pc-ovr"><b>${p.ovr}</b><small>${tierName}</small></div><img class="pc-crest" src="/icons/club-logo.svg" alt="TV 1880"></div>
   ${fig}
   <h3 class="pc-name">${esc(name)}</h3>
   <div class="pc-stats">${Object.keys(LABEL).map(k=>`<div><b>${p.r[k]}</b><small>${LABEL[k]}</small></div>`).join('')}</div>
   <div class="pc-foot">TV 1880 Klein Ilsede · Dart</div>
  </div>
  <div class="pc-face pc-back">
   <img class="pc-crest big" src="/icons/club-logo.svg" alt="">
   <h3>${esc(name)}</h3>
   <dl>
    <div><dt>Average (90 Tage)</dt><dd>${f1(p.avg.toFixed(1))}</dd></div>
    <div><dt>Average letzte 10</dt><dd>${f1(p.avg10.toFixed(1))}</dd></div>
    <div><dt>Siegquote</dt><dd>${Math.round(p.wr)} %</dd></div>
    <div><dt>Höchstes Finish</dt><dd>${p.hi||'–'}</dd></div>
    ${p.co40!=null?`<div><dt>Doppelquote</dt><dd>${f1(Number(p.co40).toFixed(1))} %</dd></div>`:`<div><dt>Ø Finish</dt><dd>${p.coAvg?Math.round(p.coAvg):'–'}</dd></div>`}
    <div><dt>Turnierspiele</dt><dd>${p.games}</dd></div>
   </dl>
   <p>Werte 35–99 aus den echten Turnierspielen. Scoring = Average, Konstanz = wie gleichmäßig, Form = letzte 10 Spiele gegen den eigenen Schnitt.</p>
  </div>
 </div>`;
}
function players(){return (typeof clubDatabase!=='undefined'?clubDatabase:[]).filter(p=>games?.some(g=>g.a.id===Number(p.id)||g.b.id===Number(p.id))).sort((a,b)=>String(a.name).localeCompare(String(b.name),'de'));}
function renderBox(){
 const id=viewId??me();
 box.innerHTML=`<div class="pc-wrap"><div class="pc-bar"><select data-ds="pick" aria-label="Spieler wählen">${players().map(p=>`<option value="${p.id}"${Number(p.id)===id?' selected':''}>${esc(p.name)}</option>`).join('')}</select><button type="button" data-ds="close" aria-label="Schließen">✕</button></div>
 ${cardHtml(id)}
 <p class="pc-hint">Tippen zum Umdrehen</p>
 <div class="pc-actions"><button type="button" class="btn-primary" data-ds="share">${icon('share')} Als Bild teilen</button></div></div>`;
}
async function openCard(id){await data();if(!games){await new Promise(r=>setTimeout(r,800));}viewId=id??(member()?me():Number(players()[0]?.id));box.hidden=false;document.body.classList.add('vm-open');renderBox();}
function closeCard(){box.hidden=true;document.body.classList.remove('vm-open');}

// Karte als Bild (Canvas) – zum Teilen in WhatsApp
async function makeImage(){
 const id=viewId??me(),p=profile(id),name=nameOf(id)||'Spieler';if(!p?.games)return null;
 const W=720,H=1040,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const col={holo:['#2a7d54','#0d2b1d','#b9ffe0'],gold:['#b88a1e','#3d2b06','#ffe08a'],silver:['#8d969e','#2b3036','#f1f4f6'],bronze:['#9a5b2e','#2e1a0c','#f3c39c']}[p.tier];
 const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,col[0]);gr.addColorStop(1,col[1]);
 g.fillStyle='#0b0d12';g.fillRect(0,0,W,H);
 g.save();g.beginPath();g.roundRect(40,40,W-80,H-80,48);g.clip();g.fillStyle=gr;g.fillRect(0,0,W,H);
 g.globalAlpha=.12;for(let i=-H;i<W;i+=46){g.fillStyle='#fff';g.beginPath();g.moveTo(i,0);g.lineTo(i+18,0);g.lineTo(i+18+H,H);g.lineTo(i+H,H);g.fill();}g.globalAlpha=1;g.restore();
 g.strokeStyle=col[2];g.lineWidth=6;g.beginPath();g.roundRect(40,40,W-80,H-80,48);g.stroke();
 const font=(w,s,f='"Barlow Condensed",sans-serif')=>`${w} ${s}px ${f}`;
 g.fillStyle=col[2];g.font=font(800,150);g.fillText(String(p.ovr),90,210);g.font=font(700,30);g.fillText({holo:'HOLO',gold:'GOLD',silver:'SILBER',bronze:'BRONZE'}[p.tier],96,252);
 try{const img=new Image();img.src='/icons/club-logo.svg';await img.decode();g.drawImage(img,W-230,80,140,140);}catch(_){}
 const figSvg=document.querySelector('#pc-box .pc-fig svg');
 if(figSvg){try{const s=new XMLSerializer().serializeToString(figSvg);const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s.includes('xmlns=')?s:s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"'));await img.decode();const ih=380,iw=ih*(img.width/img.height||.6);g.drawImage(img,W/2-iw/2,240,iw,ih);}catch(_){}}
 g.fillStyle='#fff';g.font=font(800,78);g.textAlign='center';g.fillText(name.toUpperCase().slice(0,16),W/2,700);
 g.fillStyle=col[2];g.fillRect(140,724,W-280,3);
 const ks=Object.keys(LABEL);ks.forEach((k,i)=>{const x=150+(i%3)*210,y=775+Math.floor(i/3)*105;g.fillStyle='#fff';g.font=font(800,64);g.fillText(String(p.r[k]),x,y);g.fillStyle=col[2];g.font=font(700,26);g.fillText(LABEL[k].toUpperCase(),x,y+34);});
 g.fillStyle='rgba(255,255,255,.75)';g.font=font(600,24);g.fillText('TV 1880 KLEIN ILSEDE · DART',W/2,H-62);
 const blob=await new Promise(r=>c.toBlob(r,'image/png'));return {blob,name};
}
async function shareImage(){
 const m=await makeImage();if(!m)return;const {blob,name}=m;const file=new File([blob],`Spielerkarte-${name.replace(/[^a-z0-9äöüß]+/gi,'-')}.png`,{type:'image/png'});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'Meine Spielerkarte · TV 1880 Dart'});return;}catch(e){if(e.name==='AbortError')return;}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}

// ---------- Kopfgeld als Steckbrief ----------
function wanted(){
 const b=document.querySelector('.home-tipps .tt-bounty');if(!b||b.dataset.ws)return;
 const nm=(b.querySelector('b')?.textContent.match(/Kopfgeld auf (.+?):/)||[])[1];
 const p=(typeof clubDatabase!=='undefined'?clubDatabase:[]).find(x=>x.name===nm);
 const fig=p&&window.dartRewards?.figure?.(p.id,'tt-wanted-fig');
 b.dataset.ws='1';b.classList.add('tt-wanted');
 const sp=b.querySelector(':scope>span');if(sp)sp.outerHTML=`<div class="tt-wanted-pic">${fig||icon('target')}</div>`;
 b.insertAdjacentHTML('afterbegin','<i class="tt-wanted-title">Gesucht</i>');
}

// ---------- Ereignisse ----------
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-ds]');if(!t)return;const a=t.dataset.ds;
 if(a==='card')openCard();else if(a==='spind')document.getElementById('homeAvatar')?.click();else if(a==='close')closeCard();else if(a==='flip')t.classList.toggle('flipped');else if(a==='share')shareImage().catch(err=>console.warn('Karte:',err.message));
});
box.addEventListener('change',e=>{if(e.target.matches('[data-ds="pick"]')){viewId=Number(e.target.value);renderBox();}});
box.addEventListener('click',e=>{if(e.target===box)closeCard();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)closeCard();if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('.pc-card')){e.preventDefault();e.target.classList.toggle('flipped');}});

const home=$('view-home');
let busy=false;
function pass(){if(busy)return;busy=true;try{navIcons();iconize(document.body);wanted();renderStrip();}catch(e){console.warn('Design:',e.message);}busy=false;}
if(home&&window.MutationObserver)new MutationObserver(()=>{if(!busy)requestAnimationFrame(pass);}).observe(home,{childList:true,subtree:true});
setInterval(()=>{if(!document.hidden){data();pass();}},3000);
setTimeout(()=>{data();pass();},600);
window.dartDesign={profile,openCard,icon,makeImage};
})();

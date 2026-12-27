/* DartPro 0.72 – Einlauf-Show auf dem TV: Beginnt an einem Board eine neue Begegnung, laufen beide Spieler
   wie bei den Profis ein: Caller-Spruch, Name, eigener Einlauf-Song, Avatar, Titel, Pfeil-Design, Form.
   Danach „Das letzte Duell“ (Bilanz der beiden) und „Game on!“. Antippen überspringt die Show. */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='dp-walkon-show';
const enabled=()=>localStorage.getItem(KEY)!=='0';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let skip=null,running=false;
const fx=()=>window.dartFx;
const NAMES={wo_rock:'Stadion-Rock',wo_edm:'Festival-Drop',wo_hiphop:'Boom-Bap',wo_party:'Bierzelt-Party',wo_synth:'80er Neon',wo_western:'Showdown',wo_metal:'Heavy Metal',wo_epic:'Kolosseum',
 dart_classic:'Klassik Rot',dart_ice:'Eisblau',dart_toxic:'Toxic Grün',dart_stealth:'Stealth Schwarz',dart_flag:'Schwarz-Rot-Gold',dart_flame:'Flammen',dart_gold:'Goldbarren',dart_rainbow:'Regenbogen'};
function label(id){return String(window.dartRewards?.label?.(id)||NAMES[id]||'').replace(/^„|“$/g,'').replace(/^Einlauf: /,'');}
const form=id=>window.__woGames?statsFrom(window.__woGames,id):null;
function statsFrom(games,id){
 id=Number(id);const mine=games.filter(g=>g.a.id===id||g.b.id===id);if(!mine.length)return null;
 const last=mine.slice(-10);let s=0,d=0,w=0;
 for(const g of mine)if(g.winner===id)w++;
 for(const g of last){const me=g.a.id===id?g.a:g.b;s+=me.score;d+=me.darts;}
 return {games:mine.length,wins:w,avg:d?(3*s/d).toFixed(1):'–',five:mine.slice(-5).map(g=>g.winner==null?'U':g.winner===id?'S':'N')};
}
function mount(){
 let el=document.getElementById('wo-show');
 if(!el){el=document.createElement('div');el.id='wo-show';el.setAttribute('role','dialog');el.setAttribute('aria-label','Einlauf-Show');
  el.addEventListener('click',()=>skip?.());}
 const host=document.fullscreenElement||document.body;if(el.parentElement!==host)host.append(el);
 el.hidden=false;return el;
}
function playerScene(el,{board,p,look,side}){
 const st=form(p.id),title=look?.title?(fx()?.TITLES[look.title]||label(look.title)):'';
 const song=look?.sound?((fx()?.ICONS[look.sound]||'🎵')+' '+(label(look.sound)||'Walk-on')):'';
 el.className='wo-show wo-'+side;
 el.innerHTML=`<div class="wo-stage" ${fx()?.attrs(look)||''}>
  <div class="wo-beams"><i></i><i></i><i></i><i></i></div><div class="wo-floor"></div>
  <div class="wo-top">BOARD ${esc(board)} · EINLAUF</div>
  <div class="wo-fig">${window.dartRewards?.figure?.(p.id,'wo-figure')||'<div class="wo-figure wo-noav">🎯</div>'}</div>
  <div class="wo-info"><small>${side==='p1'?'Ladies and Gentlemen …':'… und sein Gegner'}</small>
   <h1><span class="pname">${esc(p.name)}</span></h1>
   ${title?`<p class="wo-title">„${esc(title)}“</p>`:''}
   ${look?.dart?`<div class="wo-dart">${fx()?.dart(look,'wo-dartic')||''}<span>${esc(label(look.dart).replace(/^Pfeil: /,''))}</span></div>`:''}
   ${st?`<div class="wo-stats"><span>Form ${st.five.map(r=>`<i class="rv-chip ${r==='S'?'W':r==='N'?'L':'D'}">${r}</i>`).join('')}</span><span>Ø <b>${st.avg}</b></span><span><b>${st.wins}</b> Siege</span></div>`:''}
   ${song?`<p class="wo-song">${esc(song)}</p>`:''}
  </div></div>`;
}
function rivalScene(el,{board,live}){
 const R=window.dartRivals,r=R&&window.__woGames?R.h2h(live.p1.id,live.p2.id,window.__woGames):null;
 el.className='wo-show wo-duel';
 el.innerHTML=`<div class="wo-stage"><div class="wo-beams"><i></i><i></i><i></i><i></i></div>
  <div class="wo-top">BOARD ${esc(board)} · ${r&&r.games?'DAS LETZTE DUELL':'PREMIERE'}</div>
  <div class="wo-vs"><div>${window.dartRewards?.figure?.(live.p1.id,'wo-mini')||''}<b>${esc(live.p1.name)}</b></div>
  <div class="wo-bilanz">${r&&r.games?`<strong>${r.wins}<em>:</em>${r.losses}</strong><small>${r.games} Duelle · Legs ${r.legsFor}:${r.legsAgainst}</small>`:'<strong class="wo-first">VS</strong><small>Zum ersten Mal gegeneinander</small>'}</div>
  <div>${window.dartRewards?.figure?.(live.p2.id,'wo-mini')||''}<b>${esc(live.p2.name)}</b></div></div>
  ${r&&r.games?`<p class="wo-streak">${r.last.map(x=>`<i class="rv-chip ${x.r}">${x.r==='W'?'S':x.r==='L'?'N':'U'}</i>`).join('')} ${esc(R.streakText(r,live.p1.name,live.p2.name))}</p>`:''}
 </div>`;
}
function gameOn(el){el.className='wo-show wo-go';el.innerHTML='<div class="wo-stage"><div class="wo-flash"></div><h1 class="wo-gameon">GAME ON!</h1></div>';}
function nameClip(id){const F=fx()?.FILES;if(!F)return null;const k='name_'+String(id).replace(/\D/g,'');if(k==='name_')return null;F[k]=F[k]||'caller/tyler/'+k+'.mp3';return k;}
async function show({board,live,looks}){
 if(!enabled()||running||!live?.p1||!live?.p2)return;
 const tv=document.getElementById('view-tv');if(!tv||tv.style.display!=='block')return;
 running=true;let skipped=false;const skipP=new Promise(r=>{skip=()=>{skipped=true;fx()?.stopMusic?.();r();};});
 const step=p=>Promise.race([p,skipP]);
 try{
  try{window.__woGames=await step(window.dartRivals?.load?.()||Promise.resolve(null))||window.__woGames;}catch(_){}
  const el=mount(),sound=!!fx()?.isUnlocked?.();
  for(const [i,side] of [[0,'p1'],[1,'p2']]){
   if(skipped)break;
   const p=live[side],look=looks?.[i]||window.dartRewards?.avatar?.(p.id)||{};
   playerScene(el,{board,p,look,side});
   const t0=Date.now();
   if(sound){
    const music=look.sound?fx().play(look.sound,{max:8.5,vol:.55}):Promise.resolve();
    await step(wait(500));
    if(look.callerline&&!skipped)await step(fx().play(look.callerline));
    const nk=nameClip(p.id);if(nk&&!skipped)await step(fx().play(nk));
    await step(Promise.race([music,wait(9000)]));
   }
   const min=sound?3500:4200;if(!skipped&&Date.now()-t0<min)await step(wait(min-(Date.now()-t0)));
   fx()?.stopMusic?.();
  }
  if(!skipped&&window.__woGames?.length){rivalScene(el,{board,live});await step(wait(4800));}
  if(!skipped){gameOn(el);if(sound){fx().FILES.game_on=fx().FILES.game_on||'caller/tyler/game_on.mp3';fx().play('game_on');}await step(wait(1800));}
  el.hidden=true;el.innerHTML='';
 }finally{running=false;skip=null;}
}
// Schalter in der TV-Kopfzeile
function button(){
 const head=document.querySelector('#view-tv .club-tv-head');if(!head||document.getElementById('tvWalkonToggle'))return;
 const b=document.createElement('button');b.id='tvWalkonToggle';b.type='button';b.className='btn-sm btn-secondary';
 const lab=()=>{b.textContent=enabled()?'🎬 Einlauf-Show an':'🎬 Einlauf-Show aus';b.setAttribute('aria-pressed',String(enabled()));};
 b.onclick=()=>{localStorage.setItem(KEY,enabled()?'0':'1');lab();};lab();
 const t=document.getElementById('tvSoundToggle');if(t)t.after(b);else (head.querySelector('div:last-child')||head).append(b);
}
setInterval(()=>{try{button();}catch(_){}},1500);
window.dartWalkOn={show,enabled,stats:statsFrom};
})();

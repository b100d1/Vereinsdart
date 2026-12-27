/* DartPro 0.52 (+0.72 Einlauf-Songs, Caller-Sprüche, Pfeil-Designs, neue Effekte) – Show-Artikel aus dem Vereinsshop: Titel, Namensfarben, Kartenhintergründe,
   Walk-on-Sounds (WebAudio, keine Audiodateien), Siegerjubel und 180-Effekte für TV und Spielerkarte. */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TITLES={title_rookie:'Frischling',title_late:'Spätzünder',title_bulldozer:'Der Bulldozer',title_bull:'Bullseye-Jäger',title_legend:'Kneipenlegende',title_madhouse:'Doppel-1-Spezialist',title_doctor:'Doktor Doppel',title_sniper:'Scharfschütze',title_triple:'Triple-König',title_machine:'Die Maschine',title_boss:'Der Chef',title_santa:'Weihnachtswerfer'};
const ICONS={snd_bell:'🔔',snd_arcade:'👾',snd_drum:'🥁',snd_horn:'📯',snd_fanfare:'🎺',snd_jingle:'🛷',cheer_confetti:'🎉',cheer_beer:'🍺',cheer_money:'💰',cheer_fireworks:'🎆',cheer_snow:'❄️',fx_darts:'🎯',fx_flames:'🔥',fx_lightning:'⚡',fx_explosion:'💥',
 wo_rock:'🎸',wo_edm:'🎧',wo_hiphop:'🎤',wo_party:'🍻',wo_synth:'🌆',wo_western:'🤠',wo_metal:'🤘',wo_epic:'🏛️',
 cl_letsplay:'🎙️',cl_gameon:'🎙️',cl_machine:'🤖',cl_champion:'👑',cl_sniper:'🎯',cl_ice:'🧊',cl_bites:'🐍',cl_legend:'🌟',
 cheer_gold:'🪙',cheer_balloons:'🎈',cheer_hearts:'💖',cheer_laser:'🔦',fx_neon:'💡',fx_shockwave:'🌊',fx_meteor:'☄️'};
// 0.72: echte Audiodateien (selbst erzeugt, keine fremden Lieder): Einlauf-Songs und Caller-Sprüche
const FILES={};['rock','edm','hiphop','party','synth','western','metal','epic'].forEach(k=>FILES['wo_'+k]='audio/walkon/wo_'+k+'.mp3');
['letsplay','gameon','machine','champion','sniper','ice','bites','legend'].forEach(k=>FILES['cl_'+k]='audio/walkon/cl_'+k+'.mp3');
// Pfeil-Designs: Flight (Farbe oder Streifen), Schaft, Barrel, Spitze – ohne SVG-IDs, damit mehrere Pfeile auf einer Seite sicher funktionieren
const DARTS={dart_classic:['#d7263d','#222','#9aa0a8','#ccc'],dart_ice:['#7fd8ff','#e8f7ff','#b8c4cc','#fff'],dart_toxic:['#7cff3a','#1b1b1b','#3a3f44','#c9ff9a'],dart_stealth:['#2b2b2b','#111','#3a3a3a','#666'],dart_flag:[['#111','#dd0000','#ffce00'],'#111','#b8a24a','#ddd'],dart_flame:[['#ff6d00','#ffd54f','#d50000'],'#2a0c00','#5a2a12','#ffb300'],dart_gold:['#ffd54f','#a67c00','#f2c230','#fff6c2'],dart_rainbow:[['#ff4f4f','#ffe94f','#43d9ad','#4fb3ff'],'#222','#c0c6cc','#fff']};
const BANDS={3:['8.7,10.7 22,2 36.2,10.7','2,15 8.7,10.7 36.2,10.7 40,13 40,17 36.2,19.3 8.7,19.3','36.2,19.3 22,28 8.7,19.3'],4:['12,8.5 22,2 32.6,8.5','2,15 12,8.5 32.6,8.5 40,13 40,15','2,15 40,15 40,17 32.6,21.5 12,21.5','32.6,21.5 22,28 12,21.5']};
function dart(look,cls='fx-dartic'){const id=typeof look==='string'?look:look?.dart;const d=ok(id)&&DARTS[id];if(!d)return '';const [f,sh,b,t]=d;
 const flight=Array.isArray(f)?f.map((c,i)=>`<polygon points="${BANDS[f.length][i]}" fill="${c}"/>`).join('')+'<path d="M2 15 L22 2 L40 13 L40 17 L22 28 Z" fill="none" stroke="#0006" stroke-width="1"/>':`<path d="M2 15 L22 2 L40 13 L40 17 L22 28 Z" fill="${f}" stroke="#0006" stroke-width="1"/>`;
 return `<svg class="${cls}" viewBox="0 0 120 30" aria-hidden="true">${flight}<rect x="38" y="12.5" width="26" height="5" rx="1.5" fill="${sh}"/><rect x="62" y="9" width="34" height="12" rx="4" fill="${b}"/><g stroke="#0004" stroke-width="1.4"><line x1="70" y1="9.5" x2="70" y2="20.5"/><line x1="76" y1="9.5" x2="76" y2="20.5"/><line x1="82" y1="9.5" x2="82" y2="20.5"/><line x1="88" y1="9.5" x2="88" y2="20.5"/></g><path d="M96 12 L118 15 L96 18 Z" fill="${t}"/></svg>`;}
const ok=v=>typeof v==='string'&&/^[a-z0-9_]+$/.test(v);

// ---------------- Sound ----------------
let ctx=null,unlocked=false;
function ac(){
 if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();}
 if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 return ctx;
}
function unlock(){const c=ac();if(c&&c.state!=='suspended'){unlocked=true;document.dispatchEvent(new Event('dartfx:audio'));}}
['pointerdown','keydown','touchstart'].forEach(e=>window.addEventListener(e,()=>{if(!unlocked)unlock();},{passive:true}));
function tone(c,{f=440,t=0,d=.3,type='sine',v=.25,slide=0,attack=.01}){
 const o=c.createOscillator(),g=c.createGain(),s=c.currentTime+t;
 o.type=type;o.frequency.setValueAtTime(f,s);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),s+d);
 g.gain.setValueAtTime(0.0001,s);g.gain.exponentialRampToValueAtTime(v,s+attack);g.gain.exponentialRampToValueAtTime(0.0001,s+d);
 o.connect(g).connect(master(c));o.start(s);o.stop(s+d+.05);
}
let out=null;function master(c){if(!out||out.context!==c){out=c.createGain();out.gain.value=.8;out.connect(c.destination);}return out;}
function noise(c,{t=0,d=.1,v=.3,hp=800,lp=12000}){
 const len=Math.max(1,Math.floor(c.sampleRate*d)),b=c.createBuffer(1,len,c.sampleRate),a=b.getChannelData(0);
 for(let i=0;i<len;i++)a[i]=(Math.random()*2-1)*(1-i/len);
 const src=c.createBufferSource(),h=c.createBiquadFilter(),l=c.createBiquadFilter(),g=c.createGain(),s=c.currentTime+t;
 src.buffer=b;h.type='highpass';h.frequency.value=hp;l.type='lowpass';l.frequency.value=lp;g.gain.value=v;
 src.connect(h).connect(l).connect(g).connect(master(c));src.start(s);
}
const N=n=>440*Math.pow(2,(n-69)/12);
const SOUNDS={
 snd_bell:c=>{[0,.45].forEach(t=>{tone(c,{f:1318,t,d:1.1,v:.22});tone(c,{f:1976,t,d:.7,v:.08});tone(c,{f:659,t,d:1.2,v:.12});});return 1.7;},
 snd_arcade:c=>{[72,76,79,84,79,84,88].forEach((n,i)=>tone(c,{f:N(n),t:i*.09,d:.12,type:'square',v:.12}));tone(c,{f:N(91),t:.66,d:.45,type:'square',v:.12,slide:1.01});return 1.2;},
 snd_drum:c=>{for(let i=0;i<22;i++)noise(c,{t:i*.055,d:.07,v:.08+i*.012,hp:180,lp:3500});noise(c,{t:1.25,d:1.2,v:.35,hp:3000});tone(c,{f:60,t:1.25,d:.5,v:.5,slide:.5});return 2.5;},
 snd_horn:c=>{[0,.75].forEach(t=>[57,61,64].forEach(n=>tone(c,{f:N(n),t,d:.6,type:'sawtooth',v:.1,attack:.04})));return 1.5;},
 snd_fanfare:c=>{[[67,0,.16],[67,.18,.16],[67,.36,.16],[72,.54,.7],[71,1.3,.2],[72,1.5,.9]].forEach(([n,t,d])=>{tone(c,{f:N(n),t,d,type:'square',v:.08,attack:.02});tone(c,{f:N(n-12),t,d,type:'triangle',v:.12,attack:.02});});return 2.5;},
 snd_jingle:c=>{[[76,0],[76,.2],[76,.4],[76,.8],[76,1],[76,1.2],[76,1.6],[79,1.8],[72,2],[74,2.2],[76,2.4]].forEach(([n,t])=>{tone(c,{f:N(n),t,d:.25,type:'triangle',v:.16});noise(c,{t,d:.12,v:.06,hp:6000});});return 3;}
};
const buffers=new Map();
function loadFile(id){
 if(!buffers.has(id)){const c=ac();buffers.set(id,!c?Promise.resolve(null):fetch(FILES[id]).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer();}).then(b=>new Promise((res,rej)=>c.decodeAudioData(b,res,rej))).catch(()=>{buffers.delete(id);return null;}));}
 return buffers.get(id);
}
let current=null;
// Spielt eine Datei; max = Höchstdauer in Sekunden (Einlauf-Songs werden in der Show ausgeblendet)
async function playFile(id,{max=0,vol=1}={}){
 const c=ac();if(!c)return;const buf=await loadFile(id);if(!buf)return;
 const src=c.createBufferSource(),g=c.createGain();src.buffer=buf;g.gain.value=vol;src.connect(g).connect(master(c));
 const dur=max&&max<buf.duration?max:buf.duration,t=c.currentTime;
 if(dur<buf.duration){g.gain.setValueAtTime(vol,t+dur-.6);g.gain.linearRampToValueAtTime(0.0001,t+dur);}
 src.start(t);src.stop(t+dur+.05);const h={src,g};if(id.startsWith('wo_'))current=h;
 await new Promise(r=>{src.onended=r;setTimeout(r,(dur+.3)*1000);});
}
function stopMusic(){try{if(current){const c=ac();current.g.gain.setTargetAtTime(0.0001,c.currentTime,.15);current.src.stop(c.currentTime+.6);}}catch(_){}current=null;}
function play(id,opts){
 if(ok(id)&&FILES[id])return playFile(id,opts).catch(()=>{});
 if(!ok(id)||!SOUNDS[id])return Promise.resolve();
 const c=ac();if(!c)return Promise.resolve();
 try{const d=SOUNDS[id](c);return new Promise(r=>setTimeout(r,d*1000));}catch(_){return Promise.resolve();}
}

// ---------------- Effekte ----------------
const COLORS=['#ff4f4f','#ffd23f','#43d9ad','#4fb3ff','#ff4fd8','#b7ed65','#ff8a3d'];
const rnd=(a,b)=>a+Math.random()*(b-a);
// Effekte liegen als feste Ebene über dem Ziel, damit sie ein Neuzeichnen der TV-Ansicht überstehen.
function layer(target,cls){
 if(!target||!target.isConnected)return null;
 const r=target.getBoundingClientRect();if(r.width<10||r.height<10)return null;
 const L=document.createElement('div');L.className='fx-layer '+cls;L.setAttribute('aria-hidden','true');
 L.style.cssText=`position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${getComputedStyle(target).borderRadius}`;
 (document.fullscreenElement||document.body).append(L);return L;
}
function particles(L,n,make){for(let i=0;i<n;i++){const p=document.createElement('i');make(p,i);L.append(p);}}
function banner(L,text,cls=''){const b=document.createElement('b');b.className='fx-banner '+cls;b.textContent=text;L.append(b);}
const EFFECTS={
 cheer_confetti:L=>particles(L,90,(p)=>{p.className='fx-conf';p.style.cssText=`left:${rnd(0,100)}%;background:${COLORS[Math.floor(rnd(0,COLORS.length))]};animation-delay:${rnd(0,1.2)}s;animation-duration:${rnd(2.2,3.6)}s;--r:${rnd(-540,540)}deg;--x:${rnd(-40,40)}px`;}),
 cheer_beer:L=>{const w=document.createElement('i');w.className='fx-beerwave';L.append(w);particles(L,60,p=>{p.className='fx-bubble';p.style.cssText=`left:${rnd(0,100)}%;width:${rnd(6,18)}px;height:${rnd(6,18)}px;animation-delay:${rnd(0,1.4)}s;animation-duration:${rnd(1.8,3)}s`;});},
 cheer_money:L=>particles(L,55,p=>{p.className='fx-coin';p.textContent='D';p.style.cssText=`left:${rnd(0,100)}%;animation-delay:${rnd(0,1.6)}s;animation-duration:${rnd(1.8,3)}s;--r:${rnd(-720,720)}deg`;}),
 cheer_fireworks:L=>{for(let k=0;k<6;k++){const cx=rnd(15,85),cy=rnd(15,60),col=COLORS[k%COLORS.length],d=k*.45;particles(L,26,(p,i)=>{const a=i/26*Math.PI*2,r=rnd(60,140);p.className='fx-spark';p.style.cssText=`left:${cx}%;top:${cy}%;background:${col};box-shadow:0 0 8px ${col};--dx:${Math.cos(a)*r}px;--dy:${Math.sin(a)*r}px;animation-delay:${d}s`;});}},
 cheer_snow:L=>particles(L,90,p=>{p.className='fx-snow';const s=rnd(4,11);p.style.cssText=`left:${rnd(0,100)}%;width:${s}px;height:${s}px;animation-delay:${rnd(0,2)}s;animation-duration:${rnd(3,5)}s;--x:${rnd(-50,50)}px`;}),
 fx_darts:L=>{particles(L,26,p=>{p.className='fx-dart';p.innerHTML='<svg viewBox="0 0 20 60"><path d="M10 60 l-2 -12 h4z" fill="#9aa0a8"/><rect x="7" y="22" width="6" height="26" rx="2" fill="#2a5bd7"/><path d="M10 22 l-8 -18 l8 6 l8 -6z" fill="#d7263d"/></svg>';p.style.cssText=`left:${rnd(0,95)}%;animation-delay:${rnd(0,1.2)}s;animation-duration:${rnd(.9,1.6)}s`;});banner(L,'180!');},
 fx_flames:L=>{particles(L,70,p=>{p.className='fx-flame';const s=rnd(18,46);p.style.cssText=`left:${rnd(-5,100)}%;width:${s}px;height:${s*1.4}px;animation-delay:${rnd(0,1.4)}s;animation-duration:${rnd(1,1.8)}s`;});banner(L,'180!','fx-hot');},
 fx_lightning:L=>{const f=document.createElement('i');f.className='fx-flash';L.append(f);for(let k=0;k<4;k++){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 40 100');s.setAttribute('class','fx-bolt');s.style.cssText=`left:${10+k*22}%;animation-delay:${k*.25}s`;s.innerHTML='<path d="M24 0 L6 52 H20 L12 100 L36 38 H22 Z" fill="#fff6a0" stroke="#ffd23f" stroke-width="2"/>';L.append(s);}banner(L,'180!','fx-volt');},
 cheer_gold:L=>{particles(L,80,p=>{p.className='fx-coin fx-goldbar';p.textContent='';p.style.cssText=`left:${rnd(0,100)}%;animation-delay:${rnd(0,1.8)}s;animation-duration:${rnd(1.6,2.8)}s;--r:${rnd(-200,200)}deg`;});particles(L,40,p=>{p.className='fx-glint';p.style.cssText=`left:${rnd(0,100)}%;top:${rnd(0,100)}%;animation-delay:${rnd(0,2.5)}s`;});},
 cheer_balloons:L=>particles(L,34,p=>{const col=COLORS[Math.floor(rnd(0,COLORS.length))],s=rnd(34,60);p.className='fx-balloon';p.style.cssText=`left:${rnd(0,92)}%;width:${s}px;height:${s*1.2}px;background:radial-gradient(circle at 35% 30%,#fff9,${col} 40%);color:${col};animation-delay:${rnd(0,1.6)}s;animation-duration:${rnd(3,4.6)}s;--x:${rnd(-40,40)}px`;}),
 cheer_hearts:L=>particles(L,60,p=>{p.className='fx-heart';p.textContent=['💖','❤️','💕','💗'][Math.floor(rnd(0,4))];p.style.cssText=`left:${rnd(0,100)}%;font-size:${rnd(18,40)}px;animation-delay:${rnd(0,1.8)}s;animation-duration:${rnd(2.2,3.6)}s;--x:${rnd(-50,50)}px`;}),
 cheer_laser:L=>{for(let k=0;k<10;k++){const b=document.createElement('i');b.className='fx-laser';b.style.cssText=`left:${5+k*10}%;background:linear-gradient(transparent,${COLORS[k%COLORS.length]});--a:${rnd(-35,35)}deg;animation-delay:${k*.08}s`;L.append(b);}const h=document.createElement('i');h.className='fx-haze';L.append(h);},
 fx_neon:L=>{const b=document.createElement('b');b.className='fx-banner fx-neon';b.textContent='180';L.append(b);const f=document.createElement('i');f.className='fx-neonframe';L.append(f);},
 fx_shockwave:L=>{for(let k=0;k<4;k++){const r=document.createElement('i');r.className='fx-ring fx-wave';r.style.animationDelay=k*.22+'s';L.append(r);}banner(L,'180!','fx-boom');L.classList.add('fx-shake');},
 fx_meteor:L=>{particles(L,18,p=>{p.className='fx-meteor';p.style.cssText=`left:${rnd(10,110)}%;animation-delay:${rnd(0,1.4)}s;animation-duration:${rnd(.7,1.2)}s`;});banner(L,'180!','fx-hot');},
 fx_explosion:L=>{const r=document.createElement('i');r.className='fx-ring';L.append(r);particles(L,48,(p,i)=>{const a=i/48*Math.PI*2,d=rnd(80,220);p.className='fx-spark fx-big';p.style.cssText=`left:50%;top:50%;background:${i%2?'#ff8a3d':'#ffd23f'};--dx:${Math.cos(a)*d}px;--dy:${Math.sin(a)*d}px`;});banner(L,'180!','fx-boom');L.classList.add('fx-shake');}
};
function effect(id,target,{duration=5200,text}={}){
 if(!ok(id)||!EFFECTS[id]||!target)return;
 if(matchMedia('(prefers-reduced-motion:reduce)').matches){const L=layer(target,'fx-reduced');if(!L)return;banner(L,text||(id.startsWith('fx_')?'180!':'🏆'));setTimeout(()=>L.remove(),2500);return;}
 const L=layer(target,'fx-'+id);if(!L)return;
 EFFECTS[id](L);if(text)banner(L,text,'fx-winner');
 setTimeout(()=>{L.classList.add('fx-out');setTimeout(()=>L.remove(),600);},duration);
}

// ---------------- Karten-Deko ----------------
function attrs(look){
 const a=[];if(look&&ok(look.bg))a.push(`data-bg="${look.bg}"`);if(look&&ok(look.namecolor))a.push(`data-nc="${look.namecolor}"`);return a.join(' ');
}
function title(look,cls='p-title'){const t=look&&ok(look.title)&&(TITLES[look.title]||String(window.dartRewards?.label?.(look.title)||'').replace(/^„|“$/g,''));return t?`<span class="${cls}">„${esc(t)}“</span>`:'';}
function decorate(card,look){
 if(!card)return;
 if(look&&ok(look.bg))card.dataset.bg=look.bg;else delete card.dataset.bg;
 if(look&&ok(look.namecolor))card.dataset.nc=look.namecolor;else delete card.dataset.nc;
}

// ---------------- TV: Walk-on, Siegerjubel, 180 ----------------
const seen=new Map(),played=new Set(),fxSeen=new Set();let primed=false;
function tvWatch(){
 const view=document.getElementById('view-tv');if(!view||view.style.display!=='block'){primed=false;return;}
 if(typeof tournamentMatches==='undefined')return;
 const R=window.dartRewards;if(!R)return;
 const games=tournamentMatches.filter(m=>m&&m.p1&&m.p2);
 const byBoard={};games.forEach(m=>{(byBoard[m.board]=byBoard[m.board]||[]).push(m);});
 const queue=[];
 for(const [board,list] of Object.entries(byBoard)){
  const live=window.dartTournamentCore?.next?.(list)||null;
  for(const m of list){
   const before=seen.get(m.id);
   const state={finished:!!m.isFinished,darts:(Number(m.p1Darts)||0)+(Number(m.p2Darts)||0),rev:m.revision};
   seen.set(m.id,state);
   if(!primed)continue;
   // Siegerjubel
   if(before&&!before.finished&&state.finished){
    const winner=(Number(m.p1Legs)||0)>(Number(m.p2Legs)||0)?m.p1:m.p2,look=R.avatar(winner.id);
    if(look?.cheer){const sec=findBoard(board);effect(look.cheer,sec,{duration:6500,text:'🏆 '+winner.name});}
   }
   // 180
   const v=m.live_visit;
   if(v&&v.kind==='completed'&&Number(v.score)===180&&!fxSeen.has(m.id+':'+v.revision)){
    fxSeen.add(m.id+':'+v.revision);const p=m['p'+v.turn],look=p&&R.avatar(p.id);
    if(look?.fx180){const card=findCard(board,p.id);effect(look.fx180,card||findBoard(board),{duration:3800});}
   }
  }
  // Walk-on: neue Begegnung wird auf dem Board aktiv
  if(live&&!live.isFinished&&primed&&!played.has(live.id)&&(window.dartTournamentCore?.active?.(live)||Number(live.p1Darts)+Number(live.p2Darts)===0)){
   played.add(live.id);
   const looks=[R.avatar(live.p1.id),R.avatar(live.p2.id)];
   if(window.dartWalkOn?.enabled?.()||looks.some(l=>l?.sound))queue.push({board,live,looks});
  }else if(live&&!primed)played.add(live.id);
 }
 if(!primed){primed=true;games.forEach(m=>{const v=m.live_visit;if(v&&v.kind==='completed')fxSeen.add(m.id+':'+v.revision);});return;}
 queue.forEach(q=>walkOn(q));
}
function findBoard(board){return document.querySelector(`#club-tv-boards [data-dg-board="${CSS.escape(String(board))}"]`)||document.getElementById('club-tv-boards');}
function findCard(board,id){const sec=findBoard(board);return sec?.querySelector(`.tv-player[data-player="${CSS.escape(String(id))}"]`)||null;}
let chain=Promise.resolve();
function walkOn({board,live,looks}){
 if(window.dartWalkOn?.enabled?.()){chain=chain.then(()=>window.dartWalkOn.show({board,live,looks}).catch(e=>console.warn('Einlauf-Show:',e.message)));return;}
 chain=chain.then(async()=>{
  for(const i of [0,1]){
   const look=looks[i],p=live['p'+(i+1)];if(!look?.sound)continue;
   const card=findCard(board,p.id),L=layer(card||findBoard(board),'fx-walk');if(L)banner(L,(ICONS[look.sound]||'🎵')+' '+p.name,'fx-walkname');
   await play(look.sound);await new Promise(r=>setTimeout(r,250));
   L?.remove();
  }
 });
}
// Sound-Schalter in der TV-Ansicht (Browser erlauben Ton erst nach einem Tipp)
function tvSoundButton(){
 const head=document.querySelector('#view-tv .club-tv-head');if(!head||document.getElementById('tvSoundToggle'))return;
 const b=document.createElement('button');b.id='tvSoundToggle';b.type='button';b.className='btn-sm btn-secondary';
 const label=()=>{b.textContent=unlocked?'🔊 Walk-on-Sounds an':'🔇 Ton aktivieren';};
 b.onclick=()=>{unlock();label();play('snd_bell');};label();document.addEventListener('dartfx:audio',label);
 const actions=head.querySelector('div:last-child')||head;actions.append(b);
}
setInterval(()=>{try{tvSoundButton();tvWatch();}catch(e){console.warn('Shop-Effekte:',e.message);}},1200);

window.dartFx={play,effect,attrs,title,decorate,dart,stopMusic,loadFile,TITLES,ICONS,DARTS,FILES,unlock,isUnlocked:()=>unlocked,sounds:Object.keys(SOUNDS).concat(Object.keys(FILES))};
})();

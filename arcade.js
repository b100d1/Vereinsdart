/* Arcade (0.65): animierte Dart-Spiele mit manueller Eingabe, fürs Handy und den TV.
   Regeln: arcade-core.js. Hier: Vollbild-Oberfläche, Canvas-Grafik, Effekte, Sound, TV-Kopplung.
   TV-Kopplung: Das Handy sendet {game, names, seed, inputs} per Supabase-Broadcast, der TV
   rechnet das Spiel nach (gleiche Regeln) und spielt die Effekte der neuen Würfe ab. */
(function(){
'use strict';
const A=window.dartArcadeCore;if(!A)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS=['#b7ed65','#6cc3ff','#ff7eb6','#ffd23f','#c08cff','#ff9f43'];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('dartpro.arcade.'+k))??d;}catch(_){return d;}},set(k,v){try{localStorage.setItem('dartpro.arcade.'+k,JSON.stringify(v));}catch(_){}}};

// ---------- Ton (WebAudio, ohne Dateien) ----------
const Sound=(()=>{
 let ctx=null,on=store.get('sound',true);
 const ac=()=>{if(!on)return null;try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();}catch(_){ctx=null;}return ctx;};
 function tone(f1,f2,dur,type='sine',vol=.18,delay=0){const c=ac();if(!c)return;const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(c.destination);o.start(t);o.stop(t+dur+.02);}
 function noise(dur,vol=.3,freq=900,delay=0){const c=ac();if(!c)return;const t=c.currentTime+delay,len=Math.floor(c.sampleRate*dur),b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)**2;const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();src.buffer=b;f.type='lowpass';f.frequency.value=freq;g.gain.value=vol;src.connect(f).connect(g).connect(c.destination);src.start(t);}
 return {
  get on(){return on;},toggle(){on=!on;store.set('sound',on);if(on)tone(660,880,.12,'triangle');return on;},
  key(){tone(520,480,.05,'square',.05);},
  laser(m=1){tone(1400+m*300,180,.22+m*.05,'sawtooth',.11);},
  boom(big){noise(big?.9:.5,big?.5:.35,big?600:1200);tone(140,40,big?.7:.4,'sine',.3);},
  fizz(){tone(300,90,.25,'triangle',.08);},
  impact(){noise(1.1,.55,400);tone(90,30,.9,'sine',.4);},
  coin(i=0){tone(1320,1320,.08,'square',.07,i*.06);tone(1760,1760,.12,'square',.07,i*.06+.07);},
  click(){tone(1800,900,.04,'square',.08);noise(.05,.15,3000);},
  unlock(){tone(700,1400,.18,'triangle',.14);tone(1400,1400,.1,'triangle',.1,.16);},
  alarm(){for(let i=0;i<4;i++){tone(880,620,.22,'sawtooth',.09,i*.25);}},
  engine(m=1){tone(90,220+m*60,.35+m*.1,'sawtooth',.08);noise(.3,.12,800);},
  nitro(){noise(.7,.35,2500);tone(200,900,.6,'sawtooth',.1);},
  spin(){tone(500,120,.6,'triangle',.08);},
  fanfare(){[523,659,784,1047].forEach((f,i)=>tone(f,f,.25,'triangle',.14,i*.14));tone(1047,1047,.6,'triangle',.14,.56);},
  turn(){tone(440,660,.1,'sine',.06);}
 };
})();

// ---------- Oberfläche ----------
const root=document.createElement('div');root.id='arcade';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Arcade');
root.innerHTML=`
 <header class="ar-head"><button type="button" class="ar-ico" data-ar="menu" aria-label="Menü">☰</button><div class="ar-title"><strong id="ar-title">Arcade</strong><small id="ar-sub"></small></div><div class="ar-chips" id="ar-chips"></div><button type="button" class="ar-ico" data-ar="sound" id="ar-sound" aria-label="Ton an/aus">🔊</button><button type="button" class="ar-ico" data-ar="full" aria-label="Vollbild">⛶</button></header>
 <div class="ar-stage" id="ar-stage"><canvas id="ar-canvas"></canvas><div class="ar-banner" id="ar-banner" aria-live="polite"></div><div class="ar-screen" id="ar-screen"></div></div>
 <section class="ar-pad" id="ar-pad" aria-label="Eingabe">
  <div class="ar-now"><span class="ar-dot" id="ar-dot"></span><strong id="ar-player">–</strong><div class="ar-darts" id="ar-darts"></div></div>
  <div class="ar-mults">${[1,2,3].map(m=>`<button type="button" data-ar-mult="${m}">${['Single','Double','Triple'][m-1]}</button>`).join('')}</div>
  <div class="ar-keys">${Array.from({length:20},(_,i)=>`<button type="button" data-ar-n="${i+1}">${i+1}</button>`).join('')}<button type="button" data-ar-n="25" class="ar-bull">Bull</button><button type="button" data-ar-n="0" class="ar-miss">Miss</button><button type="button" data-ar="undo" class="ar-undo">↶ Zurück</button></div>
 </section>
 <div class="ar-menu" id="ar-menu" hidden><button type="button" data-ar="tv">📺 Auf TV zeigen</button><button type="button" data-ar="restart">↻ Neu starten</button><button type="button" data-ar="rules">📖 Regeln</button><button type="button" data-ar="pick">🕹️ Anderes Spiel</button><button type="button" data-ar="close">✕ Arcade beenden</button></div>`;
document.body.append(root);
const canvas=$('ar-canvas'),g=canvas.getContext('2d');

const S={game:null,names:['Du'],seed:1,inputs:[],state:null,mult:1,mode:'pick',tv:false,cast:null,remote:null,shake:0,flash:null,fx:[],pops:[],vis:{},t0:performance.now(),frame:0,screen:''};

// ---------- Zeichenfläche ----------
let W=0,H=0,DPR=1;
function resize(){const r=$('ar-stage').getBoundingClientRect();DPR=Math.min(2,window.devicePixelRatio||1);W=Math.max(200,r.width);H=Math.max(160,r.height);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);canvas.style.width=W+'px';canvas.style.height=H+'px';}
new ResizeObserver(()=>{if(!root.hidden)resize();}).observe($('ar-stage'));
const rnd=(a,b)=>a+Math.random()*(b-a);
function particles(x,y,n,opt={}){if(reduce.matches)n=Math.min(n,8);for(let i=0;i<n;i++){const a=rnd(0,Math.PI*2),v=rnd(opt.min||1,opt.max||6);S.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(opt.up||0),life:rnd(.5,1)*(opt.life||1),age:0,size:rnd(opt.s0||2,opt.s1||5),color:opt.colors?opt.colors[i%opt.colors.length]:'#ffd23f',g:opt.g??.12,kind:opt.kind||'dot'});}}
function pop(x,y,text,color='#fff',size=1){S.pops.push({x,y,text,color,age:0,size});}
function banner(text,kind=''){const b=$('ar-banner');b.textContent=text;b.className='ar-banner show '+kind;clearTimeout(b._t);b._t=setTimeout(()=>b.className='ar-banner',1600);}
function shake(n){if(!reduce.matches)S.shake=Math.max(S.shake,n);}

// Sternenhimmel (fest je Spiel)
const stars=Array.from({length:140},()=>({x:Math.random(),y:Math.random(),r:Math.random()*1.4+.2,p:Math.random()*6}));

// ---------- Meteorhagel ----------
function meteorPos(m){const top=H*.06+Math.min(W,H)*.09,bottom=H*.76;return [W*.06+m.x*W*.88,top+(m.row/(A.METEOR_ROWS-1))*(bottom-top)];}
function drawMeteor(t){
 const s=S.state;
 const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#05031a');sky.addColorStop(.6,'#1a0b3a');sky.addColorStop(1,'#3a1340');g.fillStyle=sky;g.fillRect(0,0,W,H);
 for(const st of stars){const a=.4+.6*Math.abs(Math.sin(t/900+st.p));g.globalAlpha=a;g.fillStyle='#fff';g.beginPath();g.arc(st.x*W,(st.y*H*.85+t*.004*st.r)%(H*.85),st.r,0,7);g.fill();}g.globalAlpha=1;
 // Danger-Zone
 const dz=H*.78+16;g.fillStyle='rgba(255,60,60,.08)';g.fillRect(0,dz-30,W,30);g.strokeStyle='rgba(255,90,90,.45)';g.setLineDash([8,8]);g.beginPath();g.moveTo(0,dz);g.lineTo(W,dz);g.stroke();g.setLineDash([]);
 // Meteore (glatt zur Zielposition)
 const vis=S.vis;
 const rad=m=>Math.min(W,H)*(m.n===25?.075:.04+m.max*.012);
 for(const m of s.meteors){const [tx,ty]=meteorPos(m);const v=vis[m.id]||(vis[m.id]={x:tx,y:ty-H*.25,hit:0});v.x+=(tx-v.x)*.12;v.y+=(ty-v.y)*.08;
  const r=rad(m),x=v.x,y=v.y;
  // Schweif
  const tail=g.createLinearGradient(x,y-r*3.4,x,y);tail.addColorStop(0,'rgba(255,120,40,0)');tail.addColorStop(1,m.n===25?'rgba(200,120,255,.85)':'rgba(255,150,60,.85)');
  g.fillStyle=tail;g.beginPath();g.moveTo(x-r*.8,y);g.quadraticCurveTo(x+Math.sin(t/120+m.id)*r*.4,y-r*3.6,x+r*.8,y);g.fill();
 }
 for(const m of s.meteors){const v=vis[m.id],r=rad(m),x=v.x,y=v.y;
  // Körper
  const body=g.createRadialGradient(x-r*.3,y-r*.3,r*.2,x,y,r);
  if(m.n===25){body.addColorStop(0,'#e9d5ff');body.addColorStop(1,'#6b21a8');}else{body.addColorStop(0,'#c7a17a');body.addColorStop(1,'#5a3a22');}
  g.fillStyle=body;g.beginPath();for(let k=0;k<12;k++){const a=k/12*Math.PI*2,rr=r*(.88+.12*Math.sin(k*2.3+m.id));g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}g.closePath();g.fill();
  g.fillStyle='rgba(0,0,0,.22)';for(const [dx,dy,cr] of [[-.35,.2,.18],[.3,-.25,.14],[.2,.35,.1]]){g.beginPath();g.arc(x+dx*r,y+dy*r,cr*r,0,7);g.fill();}
  if(v.hit>0){g.fillStyle=`rgba(255,255,255,${v.hit})`;g.beginPath();g.arc(x,y,r,0,7);g.fill();v.hit=Math.max(0,v.hit-.08);}
  // Zahl
  g.font=`900 ${Math.round(r*(m.n===25?.7:.95))}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=Math.max(3,r*.14);g.strokeStyle='#1a0b0b';
  const lbl=m.n===25?'BULL':String(m.n);g.strokeText(lbl,x,y+1);g.fillStyle='#fff';g.fillText(lbl,x,y+1);
  // Lebenspunkte
  for(let k=0;k<m.max;k++){g.fillStyle=k<m.hp?'#ff5d5d':'rgba(255,255,255,.25)';g.beginPath();g.arc(x+(k-(m.max-1)/2)*r*.42,y+r*1.28,r*.13,0,7);g.fill();}
 }
 for(const id of Object.keys(vis))if(!s.meteors.some(m=>String(m.id)===id))delete vis[id];
 // Stadt mit Schild
 const base=H*.86;
 const dome=g.createRadialGradient(W/2,H*1.2,H*.1,W/2,H*1.2,W*.75);const sh=s.shield/100;
 dome.addColorStop(0,'rgba(90,200,255,0)');dome.addColorStop(.8,`rgba(90,200,255,${.05+.12*sh})`);dome.addColorStop(1,`rgba(140,220,255,${.25*sh})`);
 g.fillStyle=dome;g.beginPath();g.ellipse(W/2,H*1.2,W*.75,H*.42,0,Math.PI,0);g.fill();
 g.strokeStyle=`rgba(140,220,255,${.2+.6*sh})`;g.lineWidth=2;g.beginPath();g.ellipse(W/2,H*1.2,W*.75,H*.42,0,Math.PI,0);g.stroke();
 let x=0,k=0;g.fillStyle='#0b0820';
 while(x<W){const bw=W*(.04+((k*37)%5)*.01),bh=H*(.06+((k*53)%7)*.012);g.fillRect(x,base-bh+H*.04,bw-2,H);
  for(let wy=base-bh+H*.05;wy<H;wy+=9)for(let wx=x+3;wx<x+bw-5;wx+=7)if((wx*7+wy*3+k)%5<2){g.fillStyle=(Math.floor(t/1500+wx)%7)?'rgba(255,214,120,.85)':'rgba(255,214,120,.3)';g.fillRect(wx,wy,3,4);g.fillStyle='#0b0820';}
  x+=bw;k++;}
 // Kanone
 g.fillStyle='#283153';g.beginPath();g.arc(W/2,H,H*.07,Math.PI,0);g.fill();g.fillStyle='#b7ed65';g.fillRect(W/2-4,H-H*.11,8,H*.05);
 // Schildanzeige
 g.fillStyle='rgba(5,6,14,.8)';roundRect(6,H-48,W*.36+12,42,10);g.fill();g.fillStyle='rgba(255,255,255,.15)';g.fillRect(12,H-26,W*.36,12);g.fillStyle=sh>.5?'#5ad1ff':sh>.25?'#ffd23f':'#ff5d5d';g.fillRect(12,H-26,W*.36*sh,12);
 g.fillStyle='#fff';g.font='700 12px system-ui,sans-serif';g.textAlign='left';g.fillText('SCHILD '+s.shield+' %',14,H-32);
}
function meteorEvent(e){
 const s=S.state;
 if(e.type==='shot'){
  const colors=['#5ad1ff','#ff4fd8','#ffd23f'],c=colors[e.dart.mult-1]||'#5ad1ff';
  if(e.hit){const v=S.vis[e.id];const [x,y]=v?[v.x,v.y]:[W/2,H/3];S.fx.push({kind:'beam',x1:W/2,y1:H-H*.11,x2:x,y2:y,color:c,age:0,life:.35});
   Sound.laser(e.dart.mult);
   if(e.destroyed){particles(x,y,40+e.size*20,{colors:['#fff3b0','#ffb347','#ff5d2d','#a84cff'],max:4+e.size*2.5,g:.05,s1:6});S.fx.push({kind:'ring',x,y,age:0,life:.6,r:10,color:c});shake(6+e.size*3);Sound.boom(e.size>=3);pop(x,y-20,'+'+e.points,'#ffd23f',1.2);}
   else{if(v)v.hit=1;particles(x,y,12,{colors:[c,'#fff'],max:3});pop(x,y-20,'+'+e.points,c);}
  }else{S.fx.push({kind:'beam',x1:W/2,y1:H-H*.11,x2:W/2+rnd(-W*.3,W*.3),y2:-10,color:'rgba(255,255,255,.4)',age:0,life:.25});Sound.fizz();}
 }
 if(e.type==='impact'){const x=W*.06+e.x*W*.88;particles(x,H*.86,70,{colors:['#ff5d2d','#ffd23f','#fff'],max:7,up:3});shake(16);S.flash={color:'rgba(255,80,40,.45)',age:0,life:.5};Sound.impact();banner('EINSCHLAG! −'+e.damage+' Schild','bad');}
 if(e.type==='over')endScreen(s.saved?'STADT GERETTET!':'DIE STADT IST GEFALLEN',s.saved?'good':'bad');
}

// ---------- Dart-Rallye ----------
function trackPoint(u){ // u: 0..1 entlang einer Stadion-Bahn
 const lane=Math.min(W,H)*.11,cx=W/2,cy=H*.5,rx=Math.min((W/2-lane*.9)/1.12,H*1.1),ry=Math.min(H/2-lane*.9,rx*1.6);
 const a=u*Math.PI*2-Math.PI/2;return [cx+Math.cos(a)*rx*(1+.12*Math.cos(2*a)),cy+Math.sin(a)*ry,a];
}
function drawRace(t){
 const s=S.state;
 g.fillStyle='#1f5d2b';g.fillRect(0,0,W,H);
 g.fillStyle='rgba(255,255,255,.03)';for(let i=0;i<W;i+=28)g.fillRect(i,0,14,H);
 // Bahn
 const path=(off)=>{g.beginPath();for(let i=0;i<=120;i++){const [x,y,a]=trackPoint(i/120);const nx=Math.cos(a),ny=Math.sin(a);i?g.lineTo(x+nx*off,y+ny*off):g.moveTo(x+nx*off,y+ny*off);}g.closePath();};
 const lane=Math.min(W,H)*.11;
 g.lineWidth=lane+12;g.strokeStyle='#c62828';g.setLineDash([14,14]);path(0);g.stroke();g.setLineDash([]);
 g.lineWidth=lane+6;g.strokeStyle='#eee';g.setLineDash([14,14]);g.lineDashOffset=14;path(0);g.stroke();g.setLineDash([]);g.lineDashOffset=0;
 g.lineWidth=lane;g.strokeStyle='#3a3f47';path(0);g.stroke();
 g.lineWidth=1.5;g.strokeStyle='rgba(255,255,255,.35)';g.setLineDash([10,12]);path(0);g.stroke();g.setLineDash([]);
 // Feldmarken und Ziel
 for(let i=0;i<A.TRACK;i++){const [x,y,a]=trackPoint(i/A.TRACK);g.fillStyle=i%5?'rgba(255,255,255,.18)':'rgba(255,255,255,.5)';g.beginPath();g.arc(x+Math.cos(a)*(lane/2+12),y+Math.sin(a)*(lane/2+12),i%5?2:3.5,0,7);g.fill();}
 {const [x,y]=trackPoint(0);const sq=lane/6;for(let i=0;i<6;i++)for(let j=0;j<2;j++){g.fillStyle=(i+j)%2?'#111':'#fff';g.fillRect(x-sq+j*sq,y-lane/2+i*sq,sq,sq);}}
 // Turbo-Schild in der Mitte
 const pulse=1+.04*Math.sin(t/180);g.save();g.translate(W/2,H*.5);g.scale(pulse,pulse);
 g.fillStyle='rgba(5,10,20,.75)';const bw=Math.min(W*.36,220),bh=Math.min(H*.3,110);roundRect(-bw/2,-bh/2,bw,bh,16);g.fill();
 g.strokeStyle='#ff4fd8';g.lineWidth=3;g.shadowColor='#ff4fd8';g.shadowBlur=18;roundRect(-bw/2,-bh/2,bw,bh,16);g.stroke();g.shadowBlur=0;
 g.fillStyle='#ff9ff0';g.font=`800 ${Math.round(bh*.16)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('TURBO-ZAHL',0,-bh*.26);
 g.fillStyle='#fff';g.shadowColor='#ff4fd8';g.shadowBlur=24;g.font=`900 ${Math.round(bh*.55)}px system-ui,sans-serif`;g.fillText(String(s.turbo),0,bh*.14);g.shadowBlur=0;g.restore();
 // Autos
 s.players.forEach((p,i)=>{const v=S.vis['c'+i]||(S.vis['c'+i]={u:0,spin:0,boost:0});
  const target=Math.min(p.pos,A.TRACK+2);v.u+=(target-v.u)*.06;
  const [x,y,a]=trackPoint((v.u%A.TRACK)/A.TRACK);const laneOff=(i-(s.players.length-1)/2)*lane/(s.players.length+1)*1.4;
  const px=x+Math.cos(a)*laneOff,py=y+Math.sin(a)*laneOff,heading=a+Math.PI/2+v.spin;v.spin*=.9;
  if(v.boost>0){for(let k=0;k<3;k++)S.fx.push({kind:'dot',x:px-Math.cos(heading)*14+rnd(-3,3),y:py-Math.sin(heading)*14+rnd(-3,3),vx:-Math.cos(heading)*2,vy:-Math.sin(heading)*2,life:.35,age:0,size:rnd(3,6),color:k?'#ffb347':'#5ad1ff',g:0});v.boost-=.016;}
  g.save();g.translate(px,py);g.rotate(heading);const cl=lane*.62,cw=cl*.55;
  g.fillStyle='rgba(0,0,0,.35)';roundRect(-cl/2+2,-cw/2+3,cl,cw,6);g.fill();
  g.fillStyle=COLORS[i];roundRect(-cl/2,-cw/2,cl,cw,6);g.fill();
  g.fillStyle='rgba(10,20,30,.8)';roundRect(cl*.02,-cw*.36,cl*.24,cw*.72,3);g.fill();
  g.fillStyle='#fff';g.fillRect(-cl*.42,-cw*.08,cl*.36,cw*.16);
  g.fillStyle='#111';for(const [dx,dy] of [[-.32,-.56],[.28,-.56],[-.32,.46],[.28,.46]])g.fillRect(dx*cl,dy*cw,cl*.18,cw*.1);
  g.restore();
  const fs=Math.max(11,Math.round(lane*.22));g.font=`800 ${fs}px system-ui,sans-serif`;g.textAlign='center';g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.7)';g.strokeText(p.name.slice(0,8),px,py-cl*.75);g.fillStyle='#fff';g.fillText(p.name.slice(0,8),px,py-cl*.75);
 });
}
function raceEvent(e){
 const s=S.state;
 if(e.type==='move'){const v=S.vis['c'+e.player]||(S.vis['c'+e.player]={u:e.from,spin:0,boost:0});
  const [x,y]=trackPoint((e.to%A.TRACK)/A.TRACK);
  if(e.kind==='nitro'){v.boost=1.2;Sound.nitro();shake(5);banner('NITRO! +'+e.move,'good');pop(x,y-30,'+'+e.move,'#5ad1ff',1.3);}
  else if(e.kind==='turbo'||e.kind==='boost'){v.boost=.6;Sound.engine(2);pop(x,y-30,'+'+e.move,'#ff9ff0',1.1);}
  else if(e.kind==='spin'){v.spin=Math.PI*4;Sound.spin();pop(x,y-30,'Dreher!','#ff8b7d');}
  else{Sound.engine(1);pop(x,y-30,'+1','#fff',.8);}
  if(e.from<A.TRACK&&e.to>=A.TRACK){particles(x,y,60,{colors:COLORS,max:6,up:2});banner(s.players[e.player].name+' im Ziel!','good');Sound.fanfare();}
 }
 if(e.type==='turbo'){banner('Neue Turbo-Zahl: '+e.n);Sound.turn();}
 if(e.type==='over')endScreen('ZIELFLAGGE!','good');
}

// ---------- Tresorknacker ----------
function drawSafe(t){
 const s=S.state,p=s.players[s.done?Math.max(0,s.winners[0]??0):s.turn],v=S.vis.safe||(S.vis.safe={open:0,alarm:0,dial:[0,0,0],shownLevel:p.level});
 const wall=g.createLinearGradient(0,0,0,H);wall.addColorStop(0,'#1b2230');wall.addColorStop(1,'#0d1118');g.fillStyle=wall;g.fillRect(0,0,W,H);
 g.strokeStyle='rgba(255,255,255,.04)';for(let y=0;y<H;y+=26){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
 const cx=W/2,cy=H*.5,R=Math.min(W*.36,H*.4);
 // Innenraum mit Gold
 g.fillStyle='#07090d';g.beginPath();g.arc(cx,cy,R*1.02,0,7);g.fill();
 for(let i=0;i<26;i++){const a=i*2.4,rr=R*(.2+(i%5)*.13);g.fillStyle=i%3?'#f2c230':'#ffe48f';g.beginPath();g.ellipse(cx+Math.cos(a)*rr*.9,cy+R*.45-Math.abs(Math.sin(a))*rr*.5,R*.12,R*.05,0,0,7);g.fill();}
 // Tür (öffnet sich als Drehung um die linke Kante)
 v.open+=((v.target||0)-v.open)*.08;
 g.save();g.translate(cx-R,cy);g.scale(Math.max(.06,1-v.open*.94),1);g.translate(R,0);
 const steel=g.createRadialGradient(-R*.3,-R*.3,R*.1,0,0,R);steel.addColorStop(0,'#c9d2dc');steel.addColorStop(1,'#59636f');
 g.fillStyle=steel;g.beginPath();g.arc(0,0,R,0,7);g.fill();g.lineWidth=R*.06;g.strokeStyle='#3b434d';g.stroke();
 for(let k=0;k<16;k++){const a=k/16*Math.PI*2;g.fillStyle='#8a949f';g.beginPath();g.arc(Math.cos(a)*R*.9,Math.sin(a)*R*.9,R*.035,0,7);g.fill();}
 // Griffrad
 g.save();g.rotate(t/2000+v.open*6);g.strokeStyle='#2c333b';g.lineWidth=R*.05;for(let k=0;k<3;k++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(-R*.18,0);g.lineTo(R*.18,0);g.stroke();}g.restore();
 g.fillStyle='#2c333b';g.beginPath();g.arc(0,0,R*.06,0,7);g.fill();
 // Schlösser
 p.vault.locks.forEach((l,i)=>{const a=-Math.PI/2+(i-1)*.95,lx=Math.cos(a)*R*.56,ly=Math.sin(a)*R*.56+R*.05,lr=R*.2;
  v.dial[i]+=((l.open?6.28:0)-v.dial[i])*.1;
  g.fillStyle='#1b2028';g.beginPath();g.arc(lx,ly,lr,0,7);g.fill();g.lineWidth=4;g.strokeStyle=l.open?'#b7ed65':'#d7263d';g.shadowColor=g.strokeStyle;g.shadowBlur=l.open?16:6;g.stroke();g.shadowBlur=0;
  g.save();g.translate(lx,ly);g.rotate(v.dial[i]);g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=1.5;for(let k=0;k<20;k++){const b=k/20*Math.PI*2;g.beginPath();g.moveTo(Math.cos(b)*lr*.78,Math.sin(b)*lr*.78);g.lineTo(Math.cos(b)*lr*.92,Math.sin(b)*lr*.92);g.stroke();}g.restore();
  g.fillStyle=l.open?'#b7ed65':'#fff';g.font=`900 ${Math.round(lr*.75)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(l.n===25?'B':String(l.n),lx,ly-lr*.08);
  g.font=`800 ${Math.round(lr*.32)}px system-ui,sans-serif`;g.fillStyle=l.open?'#b7ed65':'#ffd23f';g.fillText(l.open?'OFFEN':l.n===25?'BULL':['','S+','D+','T'][l.need],lx,ly+lr*.5);
 });
 g.restore();
 // Alarm-Anzeige
 v.alarm+=(p.alarm-v.alarm)*.1;const ah=H*.6,aw=Math.max(16,Math.min(W,H)*.03),ax=W-aw-12,ay=H*.2;
 g.fillStyle='rgba(0,0,0,.5)';roundRect(ax-aw/2,ay,aw,ah,aw/2);g.fill();
 const ag=g.createLinearGradient(0,ay+ah,0,ay);ag.addColorStop(0,'#ffd23f');ag.addColorStop(1,'#ff3b3b');g.fillStyle=ag;roundRect(ax-aw/2,ay+ah*(1-v.alarm/100),aw,Math.max(aw,ah*v.alarm/100),aw/2);if(v.alarm>.5)g.fill();
 const hf=Math.max(12,Math.round(Math.min(W,H)*.03));g.save();g.translate(ax-12-hf,ay+ah/2);g.rotate(-Math.PI/2);g.fillStyle='#ff8b7d';g.font=`800 ${hf}px system-ui,sans-serif`;g.textAlign='center';g.fillText('ALARM '+Math.round(p.alarm)+' %',0,0);g.restore();
 g.fillStyle='#fff';g.font=`800 ${Math.round(hf*1.15)}px system-ui,sans-serif`;g.textAlign='left';g.fillText(p.name+' · Tresor Stufe '+p.level+' · '+p.vaults+' geknackt',14,hf*1.9);
 if(S.alarmUntil>performance.now()){const on=Math.floor(t/150)%2;g.fillStyle=on?'rgba(255,40,40,.22)':'rgba(40,80,255,.22)';g.fillRect(0,0,W,H);}
 if(v.target&&v.open>.9&&v.closeAt&&performance.now()>v.closeAt){v.target=0;v.closeAt=0;}
}
function safeEvent(e){
 const v=S.vis.safe||(S.vis.safe={open:0,alarm:0,dial:[0,0,0]});const cx=W/2,cy=H*.5,R=Math.min(W*.36,H*.4);
 if(e.type==='lock'){Sound.click();setTimeout(()=>Sound.unlock(),120);const a=-Math.PI/2+(e.index-1)*.95;particles(cx+Math.cos(a)*R*.56,cy+Math.sin(a)*R*.56,22,{colors:['#b7ed65','#fff'],max:3.5});pop(cx+Math.cos(a)*R*.56,cy+Math.sin(a)*R*.56-30,'+'+e.points,'#b7ed65');}
 if(e.type==='vault'){v.target=1;v.closeAt=performance.now()+2200;banner('TRESOR GEKNACKT! +'+e.points,'good');shake(6);
  for(let i=0;i<8;i++)Sound.coin(i);particles(cx,cy,90,{colors:['#f2c230','#ffe48f','#fff6c2'],max:8,up:5,g:.25,s0:4,s1:8,kind:'coin',life:1.6});}
 if(e.type==='clink'){Sound.click();pop(cx,cy-R*.9,'Falscher Ring','#ffd23f',.9);}
 if(e.type==='alarm'){Sound.fizz();pop(W-60,H*.2,'Alarm '+e.alarm+' %','#ff8b7d');if(e.alarm>=60)Sound.alarm();}
 if(e.type==='busted'){S.alarmUntil=performance.now()+2200;Sound.alarm();shake(12);banner('ALARM! Tresor verloren','bad');}
 if(e.type==='turn'){v.target=0;}
 if(e.type==='over')endScreen('BEUTE GEZÄHLT!','good');
}

function roundRect(x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

// ---------- Effekte & Schleife ----------
function drawFx(dt){
 for(const f of S.fx){f.age+=dt;
  if(f.kind==='beam'){const a=1-f.age/f.life;g.strokeStyle=f.color;g.globalAlpha=Math.max(0,a);g.lineWidth=6*a+1;g.shadowColor=f.color;g.shadowBlur=20;g.beginPath();g.moveTo(f.x1,f.y1);g.lineTo(f.x2,f.y2);g.stroke();g.shadowBlur=0;g.globalAlpha=1;continue;}
  if(f.kind==='ring'){const a=1-f.age/f.life;g.strokeStyle=f.color;g.globalAlpha=Math.max(0,a);g.lineWidth=4;g.beginPath();g.arc(f.x,f.y,f.r+f.age*260,0,7);g.stroke();g.globalAlpha=1;continue;}
  f.vy+=f.g;f.x+=f.vx;f.y+=f.vy;const a=Math.max(0,1-f.age/f.life);g.globalAlpha=a;g.fillStyle=f.color;
  if(f.kind==='coin'){g.beginPath();g.ellipse(f.x,f.y,f.size,f.size*.6*Math.abs(Math.cos(f.age*10)),0,0,7);g.fill();}
  else{g.beginPath();g.arc(f.x,f.y,f.size*a+.5,0,7);g.fill();}g.globalAlpha=1;}
 S.fx=S.fx.filter(f=>f.age<f.life);
 for(const p of S.pops){p.age+=dt;const a=Math.max(0,1-p.age/1.2);g.globalAlpha=a;g.font=`900 ${Math.round(22*p.size)}px system-ui,sans-serif`;g.textAlign='center';g.lineWidth=4;g.strokeStyle='rgba(0,0,0,.6)';g.strokeText(p.text,p.x,p.y-p.age*40);g.fillStyle=p.color;g.fillText(p.text,p.x,p.y-p.age*40);g.globalAlpha=1;}
 S.pops=S.pops.filter(p=>p.age<1.2);
 if(S.flash){S.flash.age+=dt;g.fillStyle=S.flash.color;g.globalAlpha=Math.max(0,1-S.flash.age/S.flash.life);g.fillRect(0,0,W,H);g.globalAlpha=1;if(S.flash.age>S.flash.life)S.flash=null;}
}
let last=performance.now();
function loop(now){
 S.frame=0;if(root.hidden||!S.state)return;
 const dt=Math.min(.05,(now-last)/1000);last=now;const t=now-S.t0;
 g.setTransform(DPR,0,0,DPR,0,0);
 if(S.shake>0){g.translate(rnd(-S.shake,S.shake),rnd(-S.shake,S.shake));S.shake*=.88;if(S.shake<.3)S.shake=0;}
 ({meteor:drawMeteor,race:drawRace,safe:drawSafe})[S.state.game](t);
 drawFx(dt);
 S.frame=requestAnimationFrame(loop);
}
function run(){if(!S.frame&&!root.hidden){last=performance.now();S.frame=requestAnimationFrame(loop);}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)run();});

// ---------- Spielstand & Eingabe ----------
function apply(events){
 const handler={meteor:meteorEvent,race:raceEvent,safe:safeEvent}[S.state.game];
 for(const e of events){handler(e);
  if(e.type==='turn'){Sound.turn();banner(S.state.players[e.player].name+' ist dran'+(S.state.players.length>1?'':' · Runde '+e.round));}}
}
function rebuild(){const r=A.replay(S.game,S.names,S.seed,S.inputs);S.state=r.state;return r.last;}
function start(game,names,seed=(Math.random()*2**32)>>>0){
 S.game=game;S.names=names;S.seed=seed;S.inputs=[];S.vis={};S.fx=[];S.pops=[];S.mult=1;
 rebuild();S.mode='play';closeScreen();renderUI();resize();run();
 banner(A.GAMES[game].title+' · Los geht’s!','good');Sound.fanfare();broadcast();
}
function throwDart(base){
 if(!S.state||S.state.done||S.tv)return;
 const mult=base===0?1:base===25?Math.min(2,S.mult):S.mult;
 let ev;try{ev=A.dart(S.state,{base,mult});}catch(_){return;}
 S.inputs.push([base,mult]);S.mult=1;Sound.key();apply(ev);renderUI();broadcast();
 if(S.state.done)saveHighscore();
}
function undo(){if(!S.inputs.length||S.tv)return;S.inputs.pop();const was=S.state.done;rebuild();S.vis={};if(was)closeScreen();renderUI();broadcast();banner('Letzter Dart zurückgenommen');}
function relevant(){ // Zahlen, die gerade etwas bringen (Tasten leuchten)
 const s=S.state;if(!s)return new Set();
 if(s.game==='meteor')return new Set(s.meteors.map(m=>m.n));
 if(s.game==='race')return new Set([s.turbo,25]);
 return new Set(s.players[s.turn].vault.locks.filter(l=>!l.open).map(l=>l.n));
}
function renderUI(){
 const s=S.state;root.classList.toggle('ar-idle',!s);if(!s)return;const info=A.GAMES[s.game];
 $('ar-title').textContent=info.icon+' '+info.title;
 $('ar-sub').textContent=s.done?'Spiel beendet':s.game==='race'?'Runde '+s.round+' · Turbo-Zahl '+s.turbo:'Runde '+Math.min(s.round,A.ROUNDS)+' von '+A.ROUNDS;
 $('ar-chips').innerHTML=s.players.map((p,i)=>`<span class="ar-chip${i===s.turn&&!s.done?' on':''}" style="--c:${COLORS[i]}"><b>${esc(p.name)}</b>${s.game==='race'?Math.min(p.pos,99)+'/'+A.TRACK:p.score}</span>`).join('');
 $('ar-player').textContent=s.done?'Spiel beendet':s.players[s.turn].name+' ist dran';$('ar-dot').style.background=COLORS[s.turn];
 $('ar-darts').innerHTML=[0,1,2].map(i=>{const h=s.visit[i];return `<span class="${h?'set':''}">${h?esc(A.label(h)):'Dart '+(i+1)}</span>`;}).join('');
 root.querySelectorAll('[data-ar-mult]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.arMult===S.mult)));
 const hot=relevant();root.querySelectorAll('[data-ar-n]').forEach(b=>{const n=+b.dataset.arN;b.classList.toggle('hot',hot.has(n));b.disabled=s.done||(n===25&&S.mult===3);});
 root.querySelector('[data-ar="undo"]').disabled=!S.inputs.length;
 $('ar-sound').textContent=Sound.on?'🔊':'🔇';
 root.classList.toggle('ar-tv',!!S.tv);
}
function saveHighscore(){const s=S.state;if(s.players.length!==1)return;const k='best.'+s.game,best=store.get(k,0),sc=s.players[0].score;if(sc>best){store.set(k,sc);S.newBest=true;}}

// ---------- Bildschirme (Auswahl, Spieler, Regeln, Ende) ----------
function showScreen(html){const el=$('ar-screen');el.innerHTML=html;el.classList.add('show');S.screen=html;}
function closeScreen(){const el=$('ar-screen');el.classList.remove('show');el.innerHTML='';S.screen='';}
function pickScreen(){
 S.mode='pick';
 showScreen(`<div class="ar-card"><h2>🕹️ Arcade</h2><p>Animierte Dart-Spiele mit Eingabe per Tastatur. Am Handy spielen oder mit „📺 Auf TV zeigen“ auf den Fernseher bringen.</p>
 <div class="ar-games">${Object.entries(A.GAMES).map(([k,v])=>`<button type="button" class="ar-game ar-g-${k}" data-ar-game="${k}"><span>${v.icon}</span><strong>${v.title}</strong><small>${k==='meteor'?'Schützt die Stadt':k==='race'?'Rennen um die Wette':'Knackt die Schlösser'}</small>${store.get('best.'+k,0)?`<em>Rekord ${store.get('best.'+k,0)}</em>`:''}</button>`).join('')}</div>
 <button type="button" class="ar-link" data-ar="close">Zurück zur App</button></div>`);
}
function playersScreen(game){
 const names=store.get('names',['Du']);
 showScreen(`<div class="ar-card"><h2>${A.GAMES[game].icon} ${A.GAMES[game].title}</h2><p class="ar-rules">${esc(A.GAMES[game].text)}</p>
  <h3>Wer spielt mit? <small>(1–6)</small></h3><ol class="ar-names" id="ar-names">${names.map((n,i)=>`<li><input value="${esc(n)}" maxlength="24" aria-label="Spieler ${i+1}"><button type="button" class="ar-x" data-ar="del" aria-label="Spieler entfernen">✕</button></li>`).join('')}</ol>
  <button type="button" class="ar-link" data-ar="add">+ Spieler hinzufügen</button>
  <div class="ar-row"><button type="button" class="ar-secondary" data-ar="pick">Zurück</button><button type="button" class="ar-primary" data-ar="go" data-game="${game}">Los geht’s!</button></div></div>`);
}
function readNames(){return [...root.querySelectorAll('#ar-names input')].map(i=>i.value.trim()).filter(Boolean).slice(0,6);}
function endScreen(title,kind){
 const s=S.state,ranked=s.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score);
 setTimeout(()=>{if(S.state!==s||!s.done)return;
  particles(W/2,H*.3,120,{colors:COLORS,max:9,up:4,g:.15,s0:3,s1:7,life:1.8});Sound.fanfare();
  showScreen(`<div class="ar-card ar-end ${kind}"><h2>${title}</h2>${S.newBest&&!S.tv?'<p class="ar-best">🏆 Neuer Rekord auf diesem Gerät!</p>':''}
   <ol class="ar-podium">${ranked.map((p,n)=>`<li style="--c:${COLORS[p.i]}"><span>${n===0?'🥇':n===1?'🥈':n===2?'🥉':n+1+'.'}</span><b>${esc(p.name)}</b><strong>${s.game==='race'?p.pos+' Felder':p.score+' Punkte'}</strong>${s.game==='safe'?`<small>${p.vaults} Tresore</small>`:''}</li>`).join('')}</ol>
   ${S.tv?'<p>Warte auf das nächste Spiel vom Handy …</p>':'<div class="ar-row"><button type="button" class="ar-secondary" data-ar="pick">Anderes Spiel</button><button type="button" class="ar-primary" data-ar="restart">Nochmal!</button></div>'}</div>`);S.newBest=false;},900);
}

// ---------- TV-Kopplung (Supabase-Broadcast) ----------
function client(){if(window.dartArcadeClient)return window.dartArcadeClient;try{return typeof publicClient!=='undefined'?publicClient:supabaseClient;}catch(_){return null;}}
function makeCode(){const c='ABCDEFGHJKMNPQRSTUVWXYZ23456789';return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>c[n%c.length]).join('');}
function snapshot(){return S.state?{v:1,game:S.game,names:S.names,seed:S.seed,inputs:S.inputs}:null;}
function broadcast(){if(S.cast?.ready&&snapshot())S.cast.ch.send({type:'broadcast',event:'state',payload:snapshot()}).catch(()=>{});}
function startCast(){
 const c=client();if(!c){alert('TV-Übertragung ist gerade nicht verfügbar.');return;}
 if(S.cast){showCast();return;}
 const code=makeCode(),ch=c.channel('dartpro-arcade-'+code,{config:{broadcast:{ack:false,self:false}}});
 S.cast={code,ch,ready:false};
 ch.on('broadcast',{event:'hello'},()=>broadcast()).subscribe(st=>{S.cast.ready=st==='SUBSCRIBED';if(S.cast.ready)broadcast();showCast();});
 setInterval(()=>{if(S.cast?.ready)broadcast();},4000);
 showCast();
}
function showCast(){
 const c=S.cast;if(!c)return;
 showScreen(`<div class="ar-card"><h2>📺 Auf TV zeigen</h2><ol class="ar-steps"><li>Am Fernseher die VereinsDart-App im Browser öffnen.</li><li><b>Mehr → TV</b> öffnen und dort <b>„🕹️ Arcade koppeln“</b> wählen.</li><li>Diesen Code eingeben:</li></ol><p class="ar-code">${c.code.slice(0,3)} ${c.code.slice(3)}</p><p class="ar-status">${c.ready?'● Bereit – der TV kann sich verbinden.':'Verbindung wird aufgebaut …'}</p><button type="button" class="ar-primary" data-ar="closescreen">Weiter spielen</button></div>`);
}
function joinTv(code){
 const c=client();code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(!c||code.length!==6)return false;
 leaveTv();open();S.tv=true;S.mode='tv';
 const ch=c.channel('dartpro-arcade-'+code,{config:{broadcast:{ack:false,self:false}}});S.remote={ch,code};
 showScreen(`<div class="ar-card"><h2>📺 Arcade-TV</h2><p>Verbunden mit Code <b>${code}</b>. Warte auf das Spiel vom Handy …</p></div>`);
 ch.on('broadcast',{event:'state'},({payload})=>receive(payload)).subscribe(st=>{if(st==='SUBSCRIBED')ch.send({type:'broadcast',event:'hello',payload:{}}).catch(()=>{});});
 renderUI();return true;
}
function leaveTv(){if(S.remote){client()?.removeChannel(S.remote.ch).catch(()=>{});S.remote=null;}S.tv=false;}
function receive(p){
 if(!p||!A.GAMES[p.game]||!Array.isArray(p.inputs)||!Array.isArray(p.names))return;
 const same=S.state&&S.game===p.game&&S.seed===p.seed&&JSON.stringify(S.names)===JSON.stringify(p.names);
 if(same&&p.inputs.length===S.inputs.length+1&&JSON.stringify(p.inputs.slice(0,-1))===JSON.stringify(S.inputs)){
  const [b,m]=p.inputs.at(-1);let ev=[];try{ev=A.dart(S.state,{base:b,mult:m});}catch(_){}S.inputs=p.inputs;apply(ev);renderUI();return;}
 if(same&&JSON.stringify(p.inputs)===JSON.stringify(S.inputs))return;
 const fresh=!same;S.game=p.game;S.names=p.names;S.seed=p.seed;S.inputs=p.inputs;rebuild();S.vis={};
 if(S.screen&&!S.state.done)closeScreen();resize();renderUI();run();if(fresh){banner(A.GAMES[p.game].title+' · Los geht’s!','good');Sound.fanfare();}
}

// ---------- Öffnen / Schließen ----------
function open(){root.hidden=false;root.classList.toggle('ar-idle',!S.state);document.body.classList.add('ar-open');resize();renderUI();run();}
function close(){if(S.state&&!S.state.done&&S.inputs.length&&!S.tv&&!confirm('Spiel beenden?'))return;
 root.hidden=true;document.body.classList.remove('ar-open');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});leaveTv();S.state=null;closeScreen();$('ar-menu').hidden=true;}
function openPicker(){open();pickScreen();}

root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.arN!==undefined){throwDart(+b.dataset.arN);return;}
 if(b.dataset.arMult){S.mult=S.mult===+b.dataset.arMult?1:+b.dataset.arMult;Sound.key();renderUI();return;}
 if(b.dataset.arGame){playersScreen(b.dataset.arGame);return;}
 const a=b.dataset.ar;if(!a)return;
 if(a!=='menu')$('ar-menu').hidden=true;
 if(a==='menu'){$('ar-menu').hidden=!$('ar-menu').hidden;return;}
 if(a==='sound'){Sound.toggle();renderUI();return;}
 if(a==='full'){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else root.requestFullscreen?.().catch(()=>{});return;}
 if(a==='undo'){undo();return;}
 if(a==='close'){close();return;}
 if(a==='closescreen'){closeScreen();return;}
 if(a==='pick'){if(S.tv)return;pickScreen();return;}
 if(a==='rules'&&S.state){showScreen(`<div class="ar-card"><h2>${A.GAMES[S.game].icon} Regeln</h2><p class="ar-rules">${esc(A.GAMES[S.game].text)}</p><button type="button" class="ar-primary" data-ar="closescreen">Weiter</button></div>`);return;}
 if(a==='restart'&&S.game&&!S.tv){if(S.state&&!S.state.done&&S.inputs.length&&!confirm('Neu starten?'))return;start(S.game,S.names);return;}
 if(a==='tv'){if(S.tv)return;startCast();return;}
 if(a==='add'){const ol=$('ar-names');if(ol.children.length>=6)return;const li=document.createElement('li');li.innerHTML=`<input value="Spieler ${ol.children.length+1}" maxlength="24" aria-label="Spieler"><button type="button" class="ar-x" data-ar="del" aria-label="Spieler entfernen">✕</button>`;ol.append(li);li.querySelector('input').select();return;}
 if(a==='del'){const ol=$('ar-names');if(ol.children.length>1)b.closest('li').remove();return;}
 if(a==='go'){const names=readNames();if(!names.length){alert('Mindestens ein Spieler.');return;}store.set('names',names);start(b.dataset.game,names);return;}
});
document.addEventListener('keydown',e=>{
 if(root.hidden||S.tv||e.target.closest('input,select,textarea'))return;
 if(e.key==='Escape'){if(!$('ar-menu').hidden)$('ar-menu').hidden=true;else if(S.screen&&S.state)closeScreen();return;}
 if(!S.state||S.screen)return;
 if(e.key==='d'||e.key==='D'){S.mult=S.mult===2?1:2;renderUI();}
 if(e.key==='t'||e.key==='T'){S.mult=S.mult===3?1:3;renderUI();}
 if(e.key==='Backspace'){e.preventDefault();undo();}
});

// ---------- Einstiege: Training und TV ----------
function trainingTiles(){
 const modes=$('tr-modes');if(!modes||modes.querySelector('.tr-arcade-head'))return;
 const head=document.createElement('div');head.className='tr-arcade-head';head.innerHTML='<span>🕹️ Arcade</span><small>Animiert · auch auf dem TV</small>';
 modes.append(head);
 for(const [k,v] of Object.entries(A.GAMES)){const b=document.createElement('button');b.type='button';b.className='tr-mode tr-arcade';b.dataset.arcade=k;
  b.innerHTML=`<span>${v.icon}</span><strong>${v.title}</strong>`;b.onclick=()=>{open();playersScreen(k);};modes.append(b);}
}
function tvControl(){
 const tv=$('view-tv'),controls=tv?.querySelector('.tv-controls');if(!controls||$('ar-tv-join'))return;
 const b=document.createElement('button');b.type='button';b.id='ar-tv-join';b.className='btn-sm btn-secondary';b.textContent='🕹️ Arcade koppeln';
 b.onclick=()=>{const code=prompt('Code vom Handy (6 Zeichen):');if(code&&!joinTv(code))alert('Der Code hat 6 Zeichen, z. B. „K7P 2QD“.');};
 controls.append(b);
}
trainingTiles();tvControl();setTimeout(()=>{trainingTiles();tvControl();},1500);
if(/^#arcade-tv=([A-Za-z0-9]{6})$/.test(location.hash))setTimeout(()=>joinTv(location.hash.slice(11)),800);
window.dartArcade={open:openPicker,start,joinTv,state:S};
})();

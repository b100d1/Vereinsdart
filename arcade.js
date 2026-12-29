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
  tone,noise,get on(){return on;},toggle(){on=!on;store.set('sound',on);if(on)tone(660,880,.12,'triangle');return on;},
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

const hooks={done:[],pick:[],dart:[],start:[]};
const fire=(k,v)=>hooks[k].forEach(f=>{try{f(v);}catch(e){console.warn(e);}});
const S={challenge:false,lbNote:'',game:null,names:['Du'],seed:1,inputs:[],state:null,mult:1,mode:'pick',tv:false,cast:null,remote:null,shake:0,flash:null,fx:[],pops:[],vis:{},t0:performance.now(),frame:0,screen:''};

// ---------- Zeichenfläche ----------
let W=0,H=0,DPR=1;
function resize(){const r=$('ar-stage').getBoundingClientRect();DPR=Math.min(2,window.devicePixelRatio||1);W=Math.max(200,r.width);H=Math.max(160,r.height);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);canvas.style.width=W+'px';canvas.style.height=H+'px';}
new ResizeObserver(()=>{if(!root.hidden)resize();}).observe($('ar-stage'));
const rnd=(a,b)=>a+Math.random()*(b-a);
const TAU=Math.PI*2;
const sr=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}; // fester Zufall für die Kulissen
const U=()=>Math.min(W,H);
const MAXFX=1100;
function rr(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
const roundRect=(x,y,w,h,r)=>rr(g,x,y,w,h,r);
function circle(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);}
function shade(hex,p){const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(p<0?v*(1+p):v+(255-v)*p)));return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`;}

// Leuchtpunkte als vorgerenderte Sprites (schnell, auch mit vielen Partikeln)
const sprites={};
function glow(color,core){const k=color+(core?'+':'');if(sprites[k])return sprites[k];const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);
 if(core){gr.addColorStop(0,'#fff');gr.addColorStop(.18,color);}else gr.addColorStop(0,color);gr.addColorStop(.45,color.startsWith('#')?color+'66':color);gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);return sprites[k]=c;}
function sprite(img,x,y,size,alpha=1){if(size<=.5||alpha<=0)return;g.globalAlpha=Math.min(1,alpha);g.drawImage(img,x-size,y-size,size*2,size*2);g.globalAlpha=1;}
// Statische Kulissen einmal je Bildgröße zeichnen und zwischenspeichern
const layers={};
function layer(name,draw){const k=W+'x'+H+'@'+DPR;let L=layers[name];if(!L||L.k!==k){const c=L?.c||document.createElement('canvas');c.width=Math.round(W*DPR);c.height=Math.round(H*DPR);const x=c.getContext('2d');x.setTransform(DPR,0,0,DPR,0,0);x.clearRect(0,0,W,H);draw(x);L=layers[name]={k,c};}return L.c;}
const blit=c=>g.drawImage(c,0,0,W,H);

// ---------- Partikel ----------
const ADD=new Set(['glow','spark','beam','ring','flare']);
function emit(p){if(S.fx.length>=MAXFX)return;S.fx.push(Object.assign({age:0,vx:0,vy:0,g:0,drag:1,rot:0,vr:0,size:4,life:1,color:'#fff',kind:'glow',shrink:true},p));}
function burst(x,y,n,o={}){if(reduce.matches)n=Math.min(n,10);for(let i=0;i<n;i++){const a=o.angle!=null?o.angle+rnd(-(o.spread??.5),o.spread??.5):rnd(0,TAU),v=rnd(o.min??1,o.max??6);
 emit({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(o.up||0),life:rnd(.6,1)*(o.life||1),size:rnd(o.s0??2,o.s1??5),color:o.colors?o.colors[i%o.colors.length]:'#ffd23f',g:o.g??.12,drag:o.drag??.98,kind:o.kind||'glow',vr:rnd(-.3,.3),rot:rnd(0,TAU),shrink:o.shrink??true,seed:Math.random()*99});}}
const particles=burst;
function pop(x,y,text,color='#fff',size=1){S.pops.push({x,y,text,color,age:0,size:size*Math.max(1,Math.min(2.2,U()/420))});}
function banner(text,kind=''){const b=$('ar-banner');b.textContent=text;b.className='ar-banner show '+kind;clearTimeout(b._t);b._t=setTimeout(()=>b.className='ar-banner',1600);}
function shake(n){if(!reduce.matches)S.shake=Math.max(S.shake,n*Math.max(1,U()/500));}
function stepFx(dt){const k=dt*60;for(const f of S.fx){f.age+=dt;if(f.kind==='beam'||f.kind==='ring'||f.kind==='flare')continue;const d=Math.pow(f.drag,k);f.vx*=d;f.vy=f.vy*d+f.g*k;f.x+=f.vx*k;f.y+=f.vy*k;f.rot+=f.vr*k;}S.fx=S.fx.filter(f=>f.age<f.life);}
function drawFx(add,which){
 g.globalCompositeOperation=add?'lighter':'source-over';
 for(const f of S.fx){if(ADD.has(f.kind)!==add)continue;if(which&&(which==='back')!==!!f.back)continue;const a=Math.max(0,1-f.age/f.life),q=f.age/f.life;
  switch(f.kind){
   case 'glow':sprite(glow(f.color),f.x,f.y,f.size*(f.shrink?.35+.65*a:1),a);break;
   case 'flare':sprite(glow(f.color,true),f.x,f.y,f.size*(.6+q*1.4),a*a);break;
   case 'spark':g.globalAlpha=a;g.strokeStyle=f.color;g.lineWidth=Math.max(1,f.size*a);g.lineCap='round';g.beginPath();g.moveTo(f.x,f.y);g.lineTo(f.x-f.vx*2.5,f.y-f.vy*2.5);g.stroke();g.globalAlpha=1;break;
   case 'beam':{g.lineCap='round';g.globalAlpha=a*.5;g.strokeStyle=f.color;g.lineWidth=(f.w||14)*a+2;g.beginPath();g.moveTo(f.x1,f.y1);g.lineTo(f.x2,f.y2);g.stroke();g.globalAlpha=a;g.strokeStyle='#fff';g.lineWidth=(f.w||14)*.25*a+1;g.stroke();g.globalAlpha=1;break;}
   case 'ring':g.globalAlpha=a;g.strokeStyle=f.color;g.lineWidth=(f.w||5)*a+.5;g.beginPath();g.ellipse(f.x,f.y,f.r+q*f.grow,(f.r+q*f.grow)*(f.flat||1),0,0,TAU);g.stroke();g.globalAlpha=1;break;
   case 'smoke':sprite(glow(f.color),f.x,f.y,f.size*(1+q*2.2),a*.55);break;
   case 'debris':{g.save();g.translate(f.x,f.y);g.rotate(f.rot);g.globalAlpha=Math.min(1,a*1.5);g.fillStyle=f.color;const s=f.size;g.beginPath();for(let j=0;j<5;j++){const b=j/5*TAU,r=s*(.6+.4*sr(f.seed+j));g.lineTo(Math.cos(b)*r,Math.sin(b)*r);}g.closePath();g.fill();g.fillStyle='rgba(255,140,60,.5)';g.fillRect(-s*.2,-s*.2,s*.3,s*.3);g.restore();g.globalAlpha=1;break;}
   case 'coin':{g.save();g.translate(f.x,f.y);g.rotate(f.vx*.05);const w=f.size,h=f.size*Math.max(.15,Math.abs(Math.cos(f.rot*2)));g.globalAlpha=Math.min(1,a*2);const cg=g.createLinearGradient(-w,-h,w,h);cg.addColorStop(0,'#fff6c2');cg.addColorStop(.5,'#f2c230');cg.addColorStop(1,'#a87b10');g.fillStyle=cg;g.beginPath();g.ellipse(0,0,w,h,0,0,TAU);g.fill();g.strokeStyle='#8a6208';g.lineWidth=1;g.stroke();g.restore();g.globalAlpha=1;break;}
   case 'confetti':{g.save();g.translate(f.x,f.y);g.rotate(f.rot);g.scale(1,Math.cos(f.rot*1.7+f.seed));g.globalAlpha=Math.min(1,a*2);g.fillStyle=f.color;g.fillRect(-f.size,-f.size*.45,f.size*2,f.size*.9);g.restore();g.globalAlpha=1;break;}
   default:g.globalAlpha=a;g.fillStyle=f.color;circle(g,f.x,f.y,f.size*a);g.fill();g.globalAlpha=1;
  }}
 g.globalCompositeOperation='source-over';
}
function drawPops(dt){
 for(const p of S.pops){p.age+=dt;const a=Math.max(0,1-Math.max(0,p.age-.5)/.9),sc=p.age<.12?.5+p.age/.12*.7:1.2-.2*Math.min(1,(p.age-.12)/.2);
  const fs=Math.round(24*p.size*sc),y=p.y-p.age*36*p.size;g.globalAlpha=a;g.font=`900 ${fs}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';
  g.lineJoin='round';g.lineWidth=fs*.22;g.strokeStyle='rgba(0,0,0,.75)';g.strokeText(p.text,p.x,y);g.shadowColor=p.color;g.shadowBlur=fs*.6;g.fillStyle=p.color;g.fillText(p.text,p.x,y);g.shadowBlur=0;g.globalAlpha=1;}
 S.pops=S.pops.filter(p=>p.age<1.4);
}
function vignette(x){const gr=x.createRadialGradient(W/2,H/2,U()*.35,W/2,H/2,Math.hypot(W,H)*.6);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.55)');x.fillStyle=gr;x.fillRect(0,0,W,H);}

// =================== Meteorhagel ===================
function meteorPos(m){const top=H*.05+U()*.1,bottom=H*.74;return [W*.07+m.x*W*.86,top+(m.row/(A.METEOR_ROWS-1))*(bottom-top)];}
const meteorRadius=m=>U()*(m.n===25?.07:.042+m.max*.012);
let cityLights=[];
function spaceBg(x){
 const sky=x.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#02010d');sky.addColorStop(.45,'#0b0826');sky.addColorStop(.78,'#24103c');sky.addColorStop(1,'#4b1838');x.fillStyle=sky;x.fillRect(0,0,W,H);
 x.globalCompositeOperation='lighter';
 for(let i=0;i<9;i++){const cx=sr(i)*W,cy=sr(i+9)*H*.65,r=U()*(.25+sr(i+3)*.55),col=['120,50,210','30,120,210','210,50,150','60,40,160'][i%4];
  const gr=x.createRadialGradient(cx,cy,0,cx,cy,r);gr.addColorStop(0,`rgba(${col},.2)`);gr.addColorStop(.5,`rgba(${col},.07)`);gr.addColorStop(1,`rgba(${col},0)`);x.fillStyle=gr;x.fillRect(0,0,W,H);}
 const n=Math.round(W*H/1800);
 for(let i=0;i<n;i++){const sx=sr(i*3+1)*W,sy=sr(i*3+2)*H*.82,s=sr(i*3+3);x.globalAlpha=.25+s*.75;x.fillStyle=s>.93?'#cfe3ff':s<.08?'#ffd7b0':'#fff';const z=s>.85?2:1;x.fillRect(sx,sy,z,z);
  if(s>.975){x.globalAlpha=.7;x.drawImage(glow('#9cc8ff'),sx-7,sy-7,14,14);}}
 x.globalAlpha=1;x.globalCompositeOperation='source-over';
 // Planet mit Ring
 const px=W*.84,py=H*.15,pr=U()*.085;
 x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.45;x.drawImage(glow('#ff8a5c'),px-pr*2.2,py-pr*2.2,pr*4.4,pr*4.4);x.restore();
 const ringBack=()=>{x.save();x.translate(px,py);x.rotate(-.35);x.strokeStyle='rgba(255,205,170,.45)';x.lineWidth=pr*.13;x.beginPath();x.ellipse(0,0,pr*1.9,pr*.42,0,Math.PI,TAU);x.stroke();x.restore();};
 ringBack();
 const pg=x.createRadialGradient(px-pr*.45,py-pr*.45,pr*.1,px,py,pr);pg.addColorStop(0,'#ffc58f');pg.addColorStop(.55,'#c4507a');pg.addColorStop(1,'#26102e');x.fillStyle=pg;circle(x,px,py,pr);x.fill();
 x.save();circle(x,px,py,pr);x.clip();x.strokeStyle='rgba(255,255,255,.08)';x.lineWidth=pr*.12;for(let k=-2;k<=2;k++){x.beginPath();x.ellipse(px,py+k*pr*.35,pr*1.2,pr*.15,-.2,0,TAU);x.stroke();}x.restore();
 x.save();x.translate(px,py);x.rotate(-.35);x.strokeStyle='rgba(255,215,185,.7)';x.lineWidth=pr*.13;x.beginPath();x.ellipse(0,0,pr*1.9,pr*.42,0,0,Math.PI);x.stroke();x.restore();
}
function cityLayer(x){
 cityLights=[];
 const glowG=x.createLinearGradient(0,H*.7,0,H);glowG.addColorStop(0,'rgba(255,110,70,0)');glowG.addColorStop(1,'rgba(255,90,60,.3)');x.fillStyle=glowG;x.fillRect(0,H*.7,W,H*.3);
 const rows=[{c:'#1d1542',h:[.1,.2],w:[.05,.09],win:.15,base:H*.86,seed:1},{c:'#130d30',h:[.07,.14],w:[.045,.08],win:.3,base:H*.9,seed:50},{c:'#07051a',h:[.04,.09],w:[.04,.07],win:.45,base:H*.95,seed:99}];
 for(const R of rows){let px=-U()*.02,k=0;
  while(px<W){const bw=U()*(R.w[0]+sr(R.seed+k)*(R.w[1]-R.w[0])),bh=H*(R.h[0]+sr(R.seed+k+.5)*(R.h[1]-R.h[0])),top=R.base-bh;
   x.fillStyle=R.c;x.fillRect(px,top,bw-1,H-top);
   if(sr(R.seed+k*1.7)>.55){x.fillRect(px+bw*.3,top-bh*.08,bw*.4,bh*.08);}
   if(sr(R.seed+k*2.3)>.6){const ax=px+bw*.5;x.fillRect(ax-1,top-bh*.22,2,bh*.22);cityLights.push([ax,top-bh*.22,sr(k+R.seed)*6]);}
   const ws=Math.max(2,U()*.007),gap=ws*2.2;
   for(let wy=top+gap;wy<H;wy+=gap)for(let wx=px+gap*.6;wx<px+bw-gap*.6;wx+=gap){const v=sr(wx*.37+wy*.91+R.seed);if(v<R.win){x.fillStyle=v<R.win*.25?'rgba(150,210,255,.75)':'rgba(255,210,120,.85)';x.fillRect(wx,wy,ws,ws*1.3);}}
   px+=bw;k++;}
 }
 x.fillStyle='#05040f';x.fillRect(0,H*.975,W,H);
}
function hexLayer(x){const s=Math.max(10,U()*.035),h=s*Math.sqrt(3);x.strokeStyle='rgba(150,225,255,1)';x.lineWidth=1;
 for(let row=0,y=H*.55;y<H+h;y+=h/2,row++)for(let px=(row%2)*s*1.5;px<W+s*3;px+=s*3){x.beginPath();for(let j=0;j<6;j++){const a=j/6*TAU;x.lineTo(px+Math.cos(a)*s,y+Math.sin(a)*s);}x.closePath();x.stroke();}}
function domePath(c){c.beginPath();c.ellipse(W/2,H*1.16,W*.8,H*.44,0,Math.PI,TAU);}
function drawMeteor(t,dt){
 const s=S.state,vis=S.vis,u=U();
 blit(layer('m-bg',spaceBg));
 // funkelnde Sterne und Sternschnuppen
 g.globalCompositeOperation='lighter';
 for(let i=0;i<26;i++){const a=.5+.5*Math.sin(t/(500+i*37)+i*2.1);sprite(glow('#bcd8ff'),sr(i*11+5)*W,sr(i*13+7)*H*.7,2+a*3,a*.8);}
 g.globalCompositeOperation='source-over';
 if(!reduce.matches&&Math.random()<dt*.25)emit({kind:'spark',x:rnd(W*.2,W),y:rnd(0,H*.35),vx:-rnd(10,16),vy:rnd(4,7),life:.7,size:2.5,color:'#cfe6ff',drag:1});
 // Gefahrenzone
 const dz=H*.79,pulse=.35+.25*Math.sin(t/260);
 const dg=g.createLinearGradient(0,dz-u*.08,0,dz);dg.addColorStop(0,'rgba(255,40,60,0)');dg.addColorStop(1,`rgba(255,40,60,${pulse*.35})`);g.fillStyle=dg;g.fillRect(0,dz-u*.08,W,u*.08);
 g.strokeStyle=`rgba(255,90,110,${pulse+.2})`;g.lineWidth=2;g.setLineDash([12,10]);g.lineDashOffset=-t/40;g.beginPath();g.moveTo(0,dz);g.lineTo(W,dz);g.stroke();g.setLineDash([]);g.lineDashOffset=0;
 // Meteore: Bewegung, Feuerschweif, Körper
 for(const m of s.meteors){const [tx,ty]=meteorPos(m);const r=meteorRadius(m);const v=vis[m.id]||(vis[m.id]={x:tx,y:-r*2,hit:0,rot:sr(m.id)*TAU,spin:(sr(m.id+3)-.5)*1.2});
  v.x+=(tx-v.x)*Math.min(1,dt*5);v.y+=(ty-v.y)*Math.min(1,dt*3.2);v.rot+=v.spin*dt;
  if(!reduce.matches){const hot=m.n===25?['#c08cff','#ff7af0']:['#ff7a2a','#ffc46b'];
   for(let k=0;k<2;k++)emit({kind:'glow',x:v.x+rnd(-r*.45,r*.45),y:v.y-r*.55,vx:rnd(-.3,.3),vy:-rnd(.8,1.8),life:rnd(.3,.65),size:r*rnd(.45,.75),color:hot[k],drag:.96,back:true});
   if(Math.random()<dt*6)emit({kind:'smoke',x:v.x+rnd(-r*.3,r*.3),y:v.y-r*1.2,vy:-rnd(.3,.8),life:rnd(.8,1.4),size:r*.45,color:'#2a2238',drag:.97,back:true});}
 }
 drawFx(false,'back');drawFx(true,'back');g.globalCompositeOperation='lighter';
 for(const m of s.meteors){const v=vis[m.id],r=meteorRadius(m);sprite(glow(m.n===25?'#b26cff':'#ff6a2a'),v.x,v.y,r*2.1,.55);}
 g.globalCompositeOperation='source-over';
 for(const m of s.meteors){const v=vis[m.id],r=meteorRadius(m),x=v.x,y=v.y;
  g.save();g.translate(x,y);g.rotate(v.rot);
  g.beginPath();for(let j=0;j<14;j++){const a=j/14*TAU,rr2=r*(.8+.2*sr(m.id*13+j));g.lineTo(Math.cos(a)*rr2,Math.sin(a)*rr2);}g.closePath();
  const body=g.createRadialGradient(-r*.35,-r*.35,r*.1,0,0,r*1.05);
  if(m.n===25){body.addColorStop(0,'#f3e8ff');body.addColorStop(.45,'#9d5cf0');body.addColorStop(1,'#2a0d55');}else{body.addColorStop(0,'#c9a27c');body.addColorStop(.5,'#6e4a32');body.addColorStop(1,'#24150d');}
  g.fillStyle=body;g.fill();g.save();g.clip();
  for(let j=0;j<4;j++){const cx=(sr(m.id*5+j)-.5)*r*1.1,cy=(sr(m.id*7+j)-.5)*r*1.1,cr=r*(.1+sr(m.id+j)*.14);g.fillStyle='rgba(0,0,0,.3)';circle(g,cx,cy,cr);g.fill();g.fillStyle='rgba(255,255,255,.08)';circle(g,cx-cr*.25,cy-cr*.25,cr*.55);g.fill();}
  // glühende Risse: mehr Risse je mehr Schaden
  const cracks=1+(m.max-m.hp)*2;g.strokeStyle=m.n===25?'#f0c8ff':'#ffb347';g.shadowColor=m.n===25?'#c070ff':'#ff4d10';g.shadowBlur=r*.5;g.lineWidth=Math.max(1.2,r*.06);g.lineCap='round';
  for(let k=0;k<cracks;k++){let a=sr(m.id*3+k)*TAU,px=0,py=0;g.beginPath();g.moveTo(px,py);for(let q=1;q<=3;q++){a+=(sr(m.id+k*7+q)-.5)*1.2;px+=Math.cos(a)*r*.3;py+=Math.sin(a)*r*.3;g.lineTo(px,py);}g.stroke();}
  g.shadowBlur=0;
  const rim=g.createLinearGradient(0,-r,0,r);rim.addColorStop(0,'rgba(0,0,0,0)');rim.addColorStop(1,'rgba(255,120,50,.35)');g.fillStyle=rim;g.fillRect(-r,-r,r*2,r*2);
  g.restore();g.restore();
  if(v.hit>0){g.globalCompositeOperation='lighter';sprite(glow('#ffffff',true),x,y,r*1.4,v.hit);g.globalCompositeOperation='source-over';v.hit=Math.max(0,v.hit-dt*4);}
  // Zahl auf Plakette
  const br=r*.56;g.fillStyle='rgba(8,6,18,.78)';circle(g,x,y,br);g.fill();g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=Math.max(1,r*.05);g.stroke();
  const lbl=m.n===25?'BULL':String(m.n);g.font=`900 ${Math.round(m.n===25?br*.62:br*1.15)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.shadowColor=m.n===25?'#d9a8ff':'#ffb27a';g.shadowBlur=r*.3;g.fillText(lbl,x,y+br*.06);g.shadowBlur=0;
  // Lebensbalken
  const pw=r*.32,ph=Math.max(3,r*.1);for(let k=0;k<m.max;k++){const px=x+(k-(m.max-1)/2)*pw*1.25-pw/2,py=y+r*1.18;g.fillStyle='rgba(0,0,0,.55)';rr(g,px-1,py-1,pw+2,ph+2,ph);g.fill();if(k<m.hp){g.fillStyle='#ff4d5e';g.shadowColor='#ff4d5e';g.shadowBlur=6;rr(g,px,py,pw,ph,ph/2);g.fill();g.shadowBlur=0;}}
 }
 for(const id of Object.keys(vis))if(!s.meteors.some(m=>String(m.id)===id))delete vis[id];
 // Schutzschild mit Wabenmuster
 const sh=s.shield/100;
 if(sh>0){g.save();domePath(g);g.clip();
  const dome=g.createRadialGradient(W/2,H*1.16,H*.1,W/2,H*1.16,W*.8);dome.addColorStop(0,'rgba(80,190,255,0)');dome.addColorStop(.85,`rgba(80,190,255,${.04+.1*sh})`);dome.addColorStop(1,`rgba(150,225,255,${.2*sh})`);g.fillStyle=dome;g.fillRect(0,0,W,H);
  g.globalAlpha=(.05+.12*sh)*(.75+.25*Math.sin(t/500));g.drawImage(layer('m-hex',hexLayer),0,0,W,H);g.globalAlpha=1;g.restore();
  g.globalCompositeOperation='lighter';domePath(g);g.strokeStyle=`rgba(120,210,255,${.15*sh})`;g.lineWidth=10;g.stroke();g.strokeStyle=`rgba(190,240,255,${.3+.5*sh})`;g.lineWidth=2;g.stroke();g.globalCompositeOperation='source-over';}
 blit(layer('m-city',cityLayer));
 g.globalCompositeOperation='lighter';for(const [lx,ly,p] of cityLights){const on=Math.sin(t/400+p)>.2;if(on)sprite(glow('#ff3344',true),lx,ly,5,.9);}g.globalCompositeOperation='source-over';
 // Geschütz
 const gx=W/2,gy=H*.985,br=u*.075;S.aim=S.aim??-Math.PI/2;S.aim+=((S.aimT??-Math.PI/2)-S.aim)*Math.min(1,dt*10);
 g.save();g.translate(gx,gy);g.rotate(S.aim);const bl=u*.12,bw=u*.026;const bg=g.createLinearGradient(0,-bw,0,bw);bg.addColorStop(0,'#5d6a8a');bg.addColorStop(.5,'#c9d3e6');bg.addColorStop(1,'#3a4460');g.fillStyle=bg;rr(g,0,-bw/2,bl,bw,bw*.3);g.fill();g.fillStyle='#b7ed65';g.fillRect(bl-bw*.4,-bw/2,bw*.4,bw);g.restore();
 const tg=g.createRadialGradient(gx-br*.3,gy-br*.5,br*.1,gx,gy,br);tg.addColorStop(0,'#8a97b8');tg.addColorStop(1,'#1e2438');g.fillStyle=tg;g.beginPath();g.arc(gx,gy,br,Math.PI,TAU);g.fill();
 g.globalCompositeOperation='lighter';sprite(glow('#b7ed65'),gx,gy-br*.55,br*.35,.6+.3*Math.sin(t/200));g.globalCompositeOperation='source-over';
 // Schildanzeige
 const hw=Math.max(120,W*.3),hh=Math.max(8,u*.018),hx=12,hy=H-hh-14;
 g.fillStyle='rgba(5,6,14,.75)';rr(g,hx-6,hy-hh*2.2,hw+12,hh*3.4,10);g.fill();
 g.fillStyle='rgba(255,255,255,.12)';rr(g,hx,hy,hw,hh,hh/2);g.fill();
 const scol=sh>.5?'#5ad1ff':sh>.25?'#ffd23f':'#ff4d5e';g.fillStyle=scol;g.shadowColor=scol;g.shadowBlur=12;if(sh>0){rr(g,hx,hy,hw*sh,hh,hh/2);g.fill();}g.shadowBlur=0;
 g.fillStyle='#fff';g.font=`800 ${Math.round(hh*1.1)}px system-ui,sans-serif`;g.textAlign='left';g.textBaseline='alphabetic';g.fillText('🛡 SCHILD '+s.shield+' %',hx,hy-hh*.5);
}
function meteorEvent(e){
 const s=S.state,u=U(),gx=W/2,gy=H*.985;
 if(e.type==='shot'){
  const colors=['#5ad1ff','#ff4fd8','#ffd23f'],c=colors[e.dart.mult-1]||'#5ad1ff';
  const v=e.hit?S.vis[e.id]:null;const [x,y]=v?[v.x,v.y]:e.hit?[W/2,H/3]:[W/2+rnd(-W*.35,W*.35),-20];
  S.aimT=Math.atan2(y-gy,x-gx);const tipX=gx+Math.cos(S.aimT)*u*.12,tipY=gy+Math.sin(S.aimT)*u*.12;
  const beams=e.hit?e.dart.mult:1;for(let k=0;k<beams;k++){const off=(k-(beams-1)/2)*u*.012;emit({kind:'beam',x1:tipX,y1:tipY,x2:x+off,y2:y,color:c,life:.32+k*.05,w:u*.03});}
  emit({kind:'flare',x:tipX,y:tipY,size:u*.05,color:c,life:.25});
  if(e.hit){Sound.laser(e.dart.mult);const r=meteorRadius({n:e.n,max:e.size});
   if(e.destroyed){const purple=e.n===25;
    emit({kind:'flare',x,y,size:r*2.6,color:purple?'#e3c2ff':'#ffe2a8',life:.45});
    emit({kind:'ring',x,y,r:r*.6,grow:u*.32,w:u*.012,color:purple?'#c890ff':'#ffd27a',life:.55});
    burst(x,y,26+e.size*8,{kind:'glow',colors:purple?['#f3e0ff','#b06cff','#7a2cff']:['#fff3b0','#ffb347','#ff5d2d'],min:1,max:4+e.size*2,s0:r*.25,s1:r*.55,drag:.92,g:-.02,life:.8});
    burst(x,y,22,{kind:'spark',colors:['#ffffff','#ffd27a'],min:5,max:13,drag:.93,g:.12,s0:1.5,s1:3,life:.6});
    burst(x,y,8+e.size*5,{kind:'debris',colors:purple?['#5b2a9a','#2a0d55','#9d5cf0']:['#6b4a33','#3a2a1e','#8a6448'],min:2,max:7,g:.22,s0:r*.1,s1:r*.26,life:1.3,shrink:false});
    burst(x,y,10,{kind:'smoke',colors:['#3a3346'],min:.3,max:1.6,g:-.02,s0:r*.35,s1:r*.7,life:1.4,drag:.95});
    shake(5+e.size*3);Sound.boom(e.size>=3);pop(x,y-r,'+'+e.points,'#ffd23f',1.25);}
   else{if(v)v.hit=1;burst(x,y,14,{kind:'spark',colors:[c,'#fff'],min:3,max:8,drag:.93,g:.1,s0:1.5,s1:2.5,life:.45});burst(x,y,5,{kind:'debris',colors:['#6b4a33','#8a6448'],min:1,max:4,g:.2,s0:r*.08,s1:r*.15,life:.9,shrink:false});pop(x,y-r,'+'+e.points,c);}
  }else{Sound.fizz();pop(tipX,tipY-u*.06,'daneben','#9fb0c6',.8);}
 }
 if(e.type==='impact'){const x=W*.07+e.x*W*.86,y=H*.86;
  emit({kind:'flare',x,y,size:u*.3,color:'#ffb27a',life:.6});emit({kind:'ring',x,y:H*.8,r:u*.05,grow:u*.5,w:u*.02,color:'#8fd8ff',life:.7,flat:.35});
  burst(x,y,60,{kind:'glow',colors:['#fff3b0','#ff9a3a','#ff4d1a'],min:2,max:9,up:3,s0:u*.02,s1:u*.05,drag:.93,g:.02,life:1});
  burst(x,y,24,{kind:'debris',colors:['#1d1542','#3a2a1e','#ff7a2a'],min:3,max:10,up:4,g:.3,s0:u*.008,s1:u*.02,life:1.4,shrink:false});
  burst(x,y,22,{kind:'smoke',colors:['#2a2232'],min:.5,max:2.5,up:1,g:-.03,s0:u*.04,s1:u*.08,life:2,drag:.95});
  shake(16);S.flash={color:'rgba(255,80,40,.45)',age:0,life:.5};Sound.impact();banner('EINSCHLAG! −'+e.damage+' Schild','bad');}
 if(e.type==='over'){if(s.saved)burst(W/2,H*.4,90,{kind:'confetti',colors:COLORS,min:3,max:11,up:5,g:.18,s0:u*.008,s1:u*.016,life:2.4,drag:.98,shrink:false});
  endScreen(s.saved?'STADT GERETTET!':'DIE STADT IST GEFALLEN',s.saved?'good':'bad');}
}

// =================== Dart-Rallye ===================
function raceGeom(){const lane=U()*.12,cx=W/2,cy=H*.5,rx=Math.min((W/2-lane*1.2)/1.12,H*1.1),ry=Math.min(H/2-lane*1.2,rx*1.6);return {lane,cx,cy,rx,ry};}
function trackRaw(T,u){const a=u*TAU-Math.PI/2;return [T.cx+Math.cos(a)*T.rx*(1+.12*Math.cos(2*a)),T.cy+Math.sin(a)*T.ry];}
function trackAt(u,T=raceGeom()){const [x,y]=trackRaw(T,u),[x1,y1]=trackRaw(T,u+.002),[x0,y0]=trackRaw(T,u-.002);let tx=x1-x0,ty=y1-y0;const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;return {x,y,tx,ty,nx:-ty,ny:tx,lane:T.lane};}
function trackPath(c,T,off=0){c.beginPath();for(let i=0;i<=240;i++){const p=trackAt(i/240,T);const px=p.x+p.nx*off,py=p.y+p.ny*off;i?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();}
const trackPoint=u=>{const p=trackAt(u);return [p.x,p.y];};
let asphalt=null;
function asphaltPattern(c){if(!asphalt){asphalt=document.createElement('canvas');asphalt.width=asphalt.height=96;const a=asphalt.getContext('2d');a.fillStyle='#3a3e46';a.fillRect(0,0,96,96);for(let i=0;i<1100;i++){const v=sr(i+.5);a.fillStyle=v>.5?`rgba(255,255,255,${.02+v*.05})`:`rgba(0,0,0,${.05+v*.12})`;a.fillRect(sr(i*2+1)*96,sr(i*3+2)*96,1.5,1.5);}}return c.createPattern(asphalt,'repeat');}
function tree(x,tx,ty,s){x.fillStyle='rgba(0,0,0,.28)';x.beginPath();x.ellipse(tx+s*.4,ty+s*.45,s*1.05,s*.85,0,0,TAU);x.fill();
 for(const [dx,dy,k,c] of [[0,0,1,'#1b4a20'],[-.32,-.22,.68,'#256429'],[.28,-.1,.62,'#2c7531'],[-.06,-.38,.46,'#3c9142'],[.1,-.45,.2,'#56ad5b']]){x.fillStyle=c;circle(x,tx+dx*s,ty+dy*s,s*k);x.fill();}}
function raceBg(x){
 const T=raceGeom(),lane=T.lane,u=U();
 x.fillStyle='#2e6b34';x.fillRect(0,0,W,H);
 const sw=Math.max(24,u*.07);for(let i=-H;i<W+H;i+=sw*2){x.fillStyle='rgba(255,255,255,.04)';x.beginPath();x.moveTo(i,0);x.lineTo(i+sw,0);x.lineTo(i+sw-H*.4,H);x.lineTo(i-H*.4,H);x.closePath();x.fill();}
 for(let i=0,n=W*H/260;i<n;i++){const v=sr(i*1.3);x.fillStyle=v>.5?'rgba(170,255,140,.06)':'rgba(0,30,0,.14)';x.fillRect(sr(i*2.1)*W,sr(i*3.7)*H,2,2);}
 x.lineJoin='round';
 x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=lane*1.62;trackPath(x,T);x.save();x.translate(3,5);x.stroke();x.restore();
 x.strokeStyle='#cdb47c';x.lineWidth=lane*1.55;trackPath(x,T);x.stroke();
 for(let i=0;i<500;i++){const p=trackAt(sr(i*1.9),T),o=(sr(i*2.7)-.5)*lane*1.5;x.fillStyle=sr(i)>.5?'rgba(120,95,50,.5)':'rgba(255,240,200,.35)';x.fillRect(p.x+p.nx*o,p.y+p.ny*o,2,2);}
 x.lineWidth=lane*1.16;x.strokeStyle='#d62828';trackPath(x,T);x.stroke();x.setLineDash([lane*.3,lane*.3]);x.strokeStyle='#f4f4f4';trackPath(x,T);x.stroke();x.setLineDash([]);
 x.lineWidth=lane;x.strokeStyle=asphaltPattern(x);trackPath(x,T);x.stroke();
 x.lineWidth=Math.max(1.5,lane*.025);x.strokeStyle='rgba(255,255,255,.8)';trackPath(x,T,lane*.44);x.stroke();trackPath(x,T,-lane*.44);x.stroke();
 x.setLineDash([lane*.22,lane*.32]);x.strokeStyle='rgba(255,255,255,.32)';trackPath(x,T);x.stroke();x.setLineDash([]);
 // Reifenspuren in den Kurven
 x.strokeStyle='rgba(0,0,0,.18)';x.lineWidth=Math.max(1.5,lane*.04);for(const c0 of [.2,.3,.7,.8]){for(const o of [-.12,.08]){x.beginPath();for(let k=0;k<=20;k++){const p=trackAt(c0+k*.004,T);x.lineTo(p.x+p.nx*lane*o,p.y+p.ny*lane*o);}x.stroke();}}
 // Start/Ziel
 const p0=trackAt(0,T);x.save();x.translate(p0.x,p0.y);x.rotate(Math.atan2(p0.ty,p0.tx));const sq=lane/8;for(let i=0;i<8;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#111':'#f4f4f4';x.fillRect(-sq+j*sq,-lane/2+i*sq,sq,sq);}x.restore();
 // Startboxen
 x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=2;for(let k=1;k<=3;k++){const p=trackAt(1-k*.012,T);for(const o of [-.22,.22]){x.save();x.translate(p.x+p.nx*lane*o,p.y+p.ny*lane*o);x.rotate(Math.atan2(p.ty,p.tx));x.beginPath();x.moveTo(-lane*.08,-lane*.12);x.lineTo(lane*.04,-lane*.12);x.lineTo(lane*.04,lane*.12);x.lineTo(-lane*.08,lane*.12);x.stroke();x.restore();}}
 // Feldschilder alle 5 Felder
 for(let f=5;f<A.TRACK;f+=5){const p=trackAt(f/A.TRACK,T),px=p.x-p.nx*lane*1.02,py=p.y-p.ny*lane*1.02,fs=Math.max(10,lane*.2);
  x.font=`900 ${fs}px system-ui,sans-serif`;const w=x.measureText(String(f)).width+fs*.8;x.fillStyle='rgba(0,0,0,.3)';rr(x,px-w/2+2,py-fs*.75+3,w,fs*1.5,fs*.3);x.fill();x.fillStyle='#f6f6f6';rr(x,px-w/2,py-fs*.75,w,fs*1.5,fs*.3);x.fill();x.fillStyle='#1b2533';x.textAlign='center';x.textBaseline='middle';x.fillText(String(f),px,py+1);}
 // Bäume außerhalb der Strecke
 const samples=Array.from({length:80},(_,i)=>trackAt(i/80,T));
 for(let i=0,n=0;i<260&&n<46;i++){const tx=sr(i*5+1)*W,ty=sr(i*5+2)*H,s=u*(.022+sr(i*5+3)*.028);
  if(samples.some(p=>Math.hypot(p.x-tx,p.y-ty)<lane*1.05+s))continue;if(Math.abs(tx-T.cx)<u*.28&&Math.abs(ty-T.cy)<u*.2)continue;tree(x,tx,ty,s);n++;}
}
function drawCar(x,y,ang,color,cl,i,boost){
 const cw=cl*.5;g.save();g.translate(x,y);g.rotate(ang);
 g.fillStyle='rgba(0,0,0,.35)';rr(g,-cl/2+cl*.06,-cw/2+cl*.09,cl,cw,cw*.4);g.fill();
 g.fillStyle='#111';for(const [dx,dy] of [[-.3,-.56],[.26,-.56],[-.3,.4],[.26,.4]])rr(g,dx*cl-cl*.09,dy*cw,cl*.18,cw*.16,cw*.05),g.fill();
 const body=g.createLinearGradient(0,-cw/2,0,cw/2);body.addColorStop(0,shade(color,-.35));body.addColorStop(.35,shade(color,.25));body.addColorStop(.6,color);body.addColorStop(1,shade(color,-.45));
 g.fillStyle=body;g.beginPath();g.moveTo(-cl/2,-cw*.42);g.quadraticCurveTo(-cl*.1,-cw*.56,cl*.3,-cw*.42);g.quadraticCurveTo(cl*.52,-cw*.25,cl*.52,0);g.quadraticCurveTo(cl*.52,cw*.25,cl*.3,cw*.42);g.quadraticCurveTo(-cl*.1,cw*.56,-cl/2,cw*.42);g.closePath();g.fill();
 g.fillStyle='rgba(255,255,255,.85)';g.fillRect(-cl*.5,-cw*.07,cl*.98,cw*.05);g.fillRect(-cl*.5,cw*.03,cl*.98,cw*.05);
 const glass=g.createLinearGradient(0,-cw*.3,cl*.2,cw*.3);glass.addColorStop(0,'#bfe6ff');glass.addColorStop(1,'#13202e');g.fillStyle=glass;rr(g,cl*.02,-cw*.3,cl*.2,cw*.6,cw*.15);g.fill();
 g.fillStyle='rgba(10,16,24,.85)';rr(g,-cl*.25,-cw*.25,cl*.12,cw*.5,cw*.08);g.fill();
 g.fillStyle=shade(color,-.55);g.fillRect(-cl*.56,-cw*.48,cl*.08,cw*.96);
 g.fillStyle='#fff';circle(g,-cl*.08,0,cw*.2);g.fill();g.fillStyle='#111';g.font=`900 ${Math.round(cw*.3)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),-cl*.08,cw*.02);
 g.globalCompositeOperation='lighter';sprite(glow('#fff6c8'),cl*.5,-cw*.3,cw*.22,.9);sprite(glow('#fff6c8'),cl*.5,cw*.3,cw*.22,.9);
 g.globalAlpha=.06;g.fillStyle='#fff6c8';g.beginPath();g.moveTo(cl*.5,-cw*.35);g.lineTo(cl*1.6,-cw*.9);g.lineTo(cl*1.6,cw*.9);g.lineTo(cl*.5,cw*.35);g.closePath();g.fill();g.globalAlpha=1;
 sprite(glow('#ff3030'),-cl*.52,-cw*.32,cw*.16,.8);sprite(glow('#ff3030'),-cl*.52,cw*.32,cw*.16,.8);
 if(boost>0)sprite(glow('#5ad1ff',true),-cl*.7,0,cw*(.5+Math.random()*.3),Math.min(1,boost));
 g.globalCompositeOperation='source-over';g.restore();
}
function drawRace(t,dt){
 const s=S.state,T=raceGeom(),lane=T.lane,u=U();
 blit(layer('r-bg',raceBg));
 // Turbo-Anzeigetafel
 const bw=Math.min(T.rx*1.15,u*.52),bh=bw*.56,flick=Math.random()<.015?.35:1,pulse=1+.03*Math.sin(t/180);
 g.save();g.translate(T.cx,T.cy);g.scale(pulse,pulse);
 g.fillStyle='#1b1f27';g.fillRect(-bw*.3,bh*.45,bw*.06,bh*.25);g.fillRect(bw*.24,bh*.45,bw*.06,bh*.25);
 g.fillStyle='rgba(0,0,0,.35)';rr(g,-bw/2+6,-bh/2+8,bw,bh,bh*.14);g.fill();
 const bgp=g.createLinearGradient(0,-bh/2,0,bh/2);bgp.addColorStop(0,'#1a0f2e');bgp.addColorStop(1,'#07040f');g.fillStyle=bgp;rr(g,-bw/2,-bh/2,bw,bh,bh*.14);g.fill();
 g.globalAlpha=flick;g.strokeStyle='#ff4fd8';g.lineWidth=Math.max(2,bh*.035);g.shadowColor='#ff4fd8';g.shadowBlur=bh*.25;rr(g,-bw/2+bh*.05,-bh/2+bh*.05,bw-bh*.1,bh*.9,bh*.11);g.stroke();
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffb3f2';g.font=`800 ${Math.round(bh*.13)}px system-ui,sans-serif`;g.fillText('TURBO-ZAHL',0,-bh*.29);
 g.fillStyle='#fff';g.shadowBlur=bh*.35;g.font=`900 ${Math.round(bh*.48)}px system-ui,sans-serif`;g.fillText(String(s.turbo),0,bh*.06);
 g.shadowColor='#5ad1ff';g.shadowBlur=bh*.15;g.fillStyle='#a6e6ff';g.font=`800 ${Math.round(bh*.1)}px system-ui,sans-serif`;g.fillText('S +2 · D +4 · T +6',0,bh*.34);
 g.shadowBlur=0;g.globalAlpha=1;g.restore();
 // Autos
 const n=s.players.length,cl=lane*(n>3?.38:.48),lead=Math.max(...s.players.map(p=>p.pos));
 const cars=s.players.map((p,i)=>{const v=S.vis['c'+i]||(S.vis['c'+i]={u:0,spin:0,boost:0});
  const target=Math.min(p.pos,A.TRACK+3),d=target-v.u,sp=(2+Math.abs(d)*1.6)*dt;v.u+=Math.abs(d)<sp?d:Math.sign(d)*sp;v.moving=Math.abs(d)>.01;
  const P=trackAt((v.u%A.TRACK)/A.TRACK,T),off=n>1?(i-(n-1)/2)*(lane*.7/(n-1)):0;
  v.spin-=v.spin*Math.min(1,dt*2.2);v.boost=Math.max(0,v.boost-dt);
  return {p,i,v,x:P.x+P.nx*off,y:P.y+P.ny*off,ang:Math.atan2(P.ty,P.tx)+v.spin};});
 for(const c of cars){const rx=c.x-Math.cos(c.ang)*cl*.6,ry=c.y-Math.sin(c.ang)*cl*.6;
  if(reduce.matches)continue;
  if(c.v.moving&&Math.random()<.6)emit({kind:'smoke',x:rx,y:ry,vx:-Math.cos(c.ang)*.5+rnd(-.3,.3),vy:-Math.sin(c.ang)*.5+rnd(-.3,.3),life:.6,size:cl*.18,color:'#6a6f78',drag:.95,back:true});
  if(c.v.boost>0){for(let k=0;k<3;k++)emit({kind:'glow',x:rx,y:ry,vx:-Math.cos(c.ang)*rnd(2,5)+rnd(-.5,.5),vy:-Math.sin(c.ang)*rnd(2,5)+rnd(-.5,.5),life:rnd(.2,.4),size:cl*rnd(.12,.22),color:k?'#5ad1ff':'#ffffff',drag:.9,back:true});
   if(Math.random()<.5)emit({kind:'spark',x:c.x+rnd(-cl,cl)*.5,y:c.y+rnd(-cl,cl)*.5,vx:-Math.cos(c.ang)*12,vy:-Math.sin(c.ang)*12,life:.25,size:1.5,color:'#d9f3ff',drag:1});}
  if(Math.abs(c.v.spin)>.5&&Math.random()<.8)emit({kind:'smoke',x:c.x,y:c.y,vx:rnd(-1,1),vy:rnd(-1,1),life:1,size:cl*.4,color:'#9aa0a8',drag:.94,back:true});}
 drawFx(false,'back');drawFx(true,'back');
 for(const c of cars)drawCar(c.x,c.y,c.ang,COLORS[c.i],cl,c.i,c.v.boost);
 for(const c of cars){const fs=Math.max(11,Math.round(lane*.17)),name=c.p.name.slice(0,10);g.font=`800 ${fs}px system-ui,sans-serif`;const w=g.measureText(name).width+fs*.9,ty=c.y-cl*.85;
  g.fillStyle=COLORS[c.i];rr(g,c.x-w/2,ty-fs*.7,w,fs*1.4,fs*.7);g.fill();g.fillStyle='#0b1218';g.textAlign='center';g.textBaseline='middle';g.fillText(name,c.x,ty+1);
  if(c.p.pos===lead&&lead>0){g.font=`${Math.round(fs*1.2)}px system-ui,sans-serif`;g.fillText('👑',c.x,ty-fs*1.35);}}
}
function raceEvent(e){
 const s=S.state,u=U();
 if(e.type==='move'){const v=S.vis['c'+e.player]||(S.vis['c'+e.player]={u:e.from,spin:0,boost:0});
  const P=trackAt((e.to%A.TRACK)/A.TRACK),x=P.x,y=P.y-P.lane*.9;
  if(e.kind==='nitro'){v.boost=1.6;Sound.nitro();shake(6);banner('NITRO! +'+e.move,'good');pop(x,y,'+'+e.move+' NITRO','#5ad1ff',1.35);}
  else if(e.kind==='turbo'||e.kind==='boost'){v.boost=.8;Sound.engine(2);pop(x,y,'+'+e.move,'#ff9ff0',1.15);}
  else if(e.kind==='spin'){v.spin=TAU*2;Sound.spin();pop(x,y,'Dreher!','#ff8b7d');}
  else{Sound.engine(1);pop(x,y,'+1','#fff',.85);}
  if(e.from<A.TRACK&&e.to>=A.TRACK){const p0=trackAt(0);burst(p0.x,p0.y,80,{kind:'confetti',colors:COLORS,min:3,max:10,up:4,g:.18,s0:u*.008,s1:u*.015,life:2.2,shrink:false});banner(s.players[e.player].name+' im Ziel!','good');Sound.fanfare();}
 }
 if(e.type==='turbo'){banner('Neue Turbo-Zahl: '+e.n);Sound.turn();emit({kind:'flare',x:W/2,y:H/2,size:u*.35,color:'#ff4fd8',life:.6});}
 if(e.type==='over'){burst(W/2,H*.35,120,{kind:'confetti',colors:COLORS,min:3,max:12,up:5,g:.18,s0:u*.008,s1:u*.016,life:2.6,shrink:false});endScreen('ZIELFLAGGE!','good');}
}

// =================== Tresorknacker ===================
function safeGeom(){const R=Math.min(W*(W<H?.34:.31),H*.34);return {cx:W/2,cy:H*.5,R};}
const LOCK_A=i=>-Math.PI/2+(i-1)*.95;
function safeRoom(x){
 const {cx,cy,R}=safeGeom(),u=U();
 const wall=x.createLinearGradient(0,0,0,H);wall.addColorStop(0,'#252c38');wall.addColorStop(.85,'#10151d');x.fillStyle=wall;x.fillRect(0,0,W,H);
 const pw=Math.max(70,u*.24),ph=pw*.55,fy=H*.84;
 for(let y=0,row=0;y<fy;y+=ph,row++)for(let px=(row%2)*-pw/2;px<W;px+=pw){x.fillStyle='rgba(255,255,255,.025)';x.fillRect(px+3,y+3,pw-6,ph-6);x.fillStyle='rgba(255,255,255,.07)';x.fillRect(px+3,y+3,pw-6,1);x.fillStyle='rgba(0,0,0,.4)';x.fillRect(px+3,y+ph-4,pw-6,1.5);
  x.fillStyle='rgba(255,255,255,.12)';for(const [rx,ry] of [[8,8],[pw-10,8],[8,ph-10],[pw-10,ph-10]]){circle(x,px+rx,y+ry,1.6);x.fill();}}
 const fl=x.createLinearGradient(0,fy,0,H);fl.addColorStop(0,'#1c222b');fl.addColorStop(1,'#06080b');x.fillStyle=fl;x.fillRect(0,fy,W,H-fy);
 x.strokeStyle='rgba(255,255,255,.05)';x.lineWidth=1;for(let i=-12;i<=12;i++){x.beginPath();x.moveTo(cx+i*W*.04,fy);x.lineTo(cx+i*W*.22,H);x.stroke();}
 for(let k=0;k<4;k++){const y=fy+(H-fy)*Math.pow(k/4,1.6);x.beginPath();x.moveTo(0,y);x.lineTo(W,y);x.stroke();}
 // Warnstreifen vor dem Tresor
 x.save();x.beginPath();x.rect(cx-R*1.4,fy,R*2.8,Math.max(6,u*.018));x.clip();x.fillStyle='#e0b020';x.fillRect(cx-R*1.4,fy,R*2.8,u*.02);x.fillStyle='#111';for(let k=-20;k<40;k++){const sx=cx-R*1.4+k*u*.03;x.beginPath();x.moveTo(sx,fy);x.lineTo(sx+u*.015,fy);x.lineTo(sx+u*.03,fy+u*.02);x.lineTo(sx+u*.015,fy+u*.02);x.closePath();x.fill();}x.restore();
 // Lichtkegel von oben
 x.save();x.globalCompositeOperation='lighter';const sp=x.createLinearGradient(0,0,0,H);sp.addColorStop(0,'rgba(255,236,200,.16)');sp.addColorStop(1,'rgba(255,236,200,.02)');x.fillStyle=sp;x.beginPath();x.moveTo(cx-R*.25,0);x.lineTo(cx+R*.25,0);x.lineTo(cx+R*1.9,H);x.lineTo(cx-R*1.9,H);x.closePath();x.fill();
 x.globalAlpha=.8;x.drawImage(glow('#fff2d0',true),cx-u*.07,-u*.07,u*.14,u*.14);x.restore();
 x.fillStyle='#2a2f38';rr(x,cx-u*.06,-u*.02,u*.12,u*.035,u*.01);x.fill();
 // Tresorrahmen
 const fr=R*1.22;x.fillStyle='rgba(0,0,0,.55)';circle(x,cx+R*.05,cy+R*.08,fr*1.02);x.fill();
 const ring=x.createLinearGradient(cx-fr,cy-fr,cx+fr,cy+fr);ring.addColorStop(0,'#9aa4b0');ring.addColorStop(.45,'#4a525d');ring.addColorStop(1,'#1d2229');
 x.fillStyle=ring;x.beginPath();x.arc(cx,cy,fr,0,TAU);x.moveTo(cx+R*1.04,cy);x.arc(cx,cy,R*1.04,0,TAU,true);x.fill('evenodd');
 x.lineWidth=2;x.strokeStyle='rgba(255,255,255,.25)';x.beginPath();x.arc(cx,cy,fr-1,Math.PI*1.05,Math.PI*1.7);x.stroke();x.strokeStyle='rgba(0,0,0,.5)';x.beginPath();x.arc(cx,cy,R*1.04+1,Math.PI*1.05,Math.PI*1.7);x.stroke();
 for(let k=0;k<24;k++){const a=k/24*TAU,bx=cx+Math.cos(a)*R*1.13,by=cy+Math.sin(a)*R*1.13,br=R*.028;const bg=x.createRadialGradient(bx-br*.3,by-br*.3,0,bx,by,br);bg.addColorStop(0,'#e6ebf0');bg.addColorStop(1,'#4a525d');x.fillStyle=bg;circle(x,bx,by,br);x.fill();}
}
function safeInside(x){
 const {cx,cy,R}=safeGeom();x.save();circle(x,cx,cy,R*1.04);x.clip();
 const bg=x.createRadialGradient(cx,cy-R*.7,R*.1,cx,cy,R*1.15);bg.addColorStop(0,'#5a4422');bg.addColorStop(1,'#0b0905');x.fillStyle=bg;x.fillRect(cx-R*1.2,cy-R*1.2,R*2.4,R*2.4);
 const bar=(bx,by,w,h)=>{x.beginPath();x.moveTo(bx-w/2,by);x.lineTo(bx+w/2,by);x.lineTo(bx+w*.38,by-h);x.lineTo(bx-w*.38,by-h);x.closePath();const gg=x.createLinearGradient(0,by-h,0,by);gg.addColorStop(0,'#fff3b0');gg.addColorStop(.45,'#f0bd38');gg.addColorStop(1,'#8f600c');x.fillStyle=gg;x.fill();x.strokeStyle='rgba(110,70,5,.9)';x.lineWidth=1;x.stroke();x.fillStyle='rgba(255,255,255,.5)';x.fillRect(bx-w*.3,by-h*.85,w*.6,Math.max(1,h*.08));};
 for(const [sy,rows] of [[cy-R*.12,3],[cy+R*.5,2]]){x.fillStyle='#2b2418';x.fillRect(cx-R*1.1,sy,R*2.2,R*.06);x.fillStyle='rgba(255,220,150,.18)';x.fillRect(cx-R*1.1,sy,R*2.2,2);
  const w=R*.28,h=R*.12;for(let rI=0;rI<rows;rI++)for(let k=-3+rI;k<=3-rI;k++)bar(cx+k*w*.98+(rI%2)*0,sy-rI*h*.95,w,h);}
 for(const [bx,by,bs] of [[cx-R*.62,cy+R*.9,R*.2],[cx+R*.6,cy+R*.92,R*.22]]){const gg=x.createRadialGradient(bx-bs*.3,by-bs*.3,0,bx,by,bs);gg.addColorStop(0,'#c9a46a');gg.addColorStop(1,'#5a3e1c');x.fillStyle=gg;circle(x,bx,by,bs);x.fill();x.fillStyle='#5a3e1c';x.fillRect(bx-bs*.25,by-bs*1.2,bs*.5,bs*.3);x.fillStyle='#ffd23f';x.font=`900 ${Math.round(bs)}px system-ui,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('€',bx,by+bs*.05);}
 for(let i=0;i<40;i++){const px=cx+(sr(i)-.5)*R*.9,py=cy+R*.98-sr(i+5)*R*.12;x.fillStyle=sr(i+2)>.5?'#f2c230':'#ffe48f';x.beginPath();x.ellipse(px,py,R*.05,R*.018,0,0,TAU);x.fill();}
 x.restore();
}
function doorSprite(R){const k='door'+Math.round(R)+'@'+DPR;if(layers[k])return layers[k].c;
 for(const n of Object.keys(layers))if(n.startsWith('door'))delete layers[n];
 const s=Math.ceil(R*2.1),c=document.createElement('canvas');c.width=Math.ceil(s*DPR);c.height=Math.ceil(s*DPR);const x=c.getContext('2d');x.setTransform(DPR,0,0,DPR,0,0);const o=s/2;
 const base=x.createRadialGradient(o-R*.35,o-R*.4,R*.05,o,o,R);base.addColorStop(0,'#eef2f6');base.addColorStop(.55,'#a6afba');base.addColorStop(1,'#5a636e');x.fillStyle=base;circle(x,o,o,R);x.fill();
 for(let k2=0;k2<110;k2++){x.strokeStyle=k2%2?`rgba(255,255,255,${.02+sr(k2)*.05})`:`rgba(0,0,0,${.02+sr(k2+1)*.05})`;x.lineWidth=1;circle(x,o,o,R*k2/110);x.stroke();}
 const rim=x.createLinearGradient(o-R,o-R,o+R,o+R);rim.addColorStop(0,'#f6f8fa');rim.addColorStop(1,'#353b43');x.strokeStyle=rim;x.lineWidth=R*.08;circle(x,o,o,R*.955);x.stroke();
 x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=3;circle(x,o,o,R*.76);x.stroke();x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=1;circle(x,o,o,R*.76+2);x.stroke();
 for(let k2=0;k2<18;k2++){const a=k2/18*TAU,bx=o+Math.cos(a)*R*.86,by=o+Math.sin(a)*R*.86,br=R*.026;x.fillStyle='rgba(0,0,0,.35)';circle(x,bx+1,by+1.5,br);x.fill();const bg=x.createRadialGradient(bx-br*.3,by-br*.3,0,bx,by,br);bg.addColorStop(0,'#fff');bg.addColorStop(1,'#6d7580');x.fillStyle=bg;circle(x,bx,by,br);x.fill();}
 x.font=`900 ${Math.round(R*.085)}px system-ui,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='rgba(255,255,255,.45)';x.fillText('D A R T P R O',o+1,o+R*.62+1);x.fillStyle='rgba(0,0,0,.4)';x.fillText('D A R T P R O',o,o+R*.62);
 layers[k]={k,c,s};return c;}
function drawDial(l,i,lx,ly,lr,v,t){
 const bz=g.createLinearGradient(lx-lr,ly-lr,lx+lr,ly+lr);bz.addColorStop(0,'#f4f6f8');bz.addColorStop(1,'#3e454e');g.fillStyle='rgba(0,0,0,.35)';circle(g,lx+2,ly+3,lr*1.14);g.fill();g.fillStyle=bz;circle(g,lx,ly,lr*1.14);g.fill();
 const face=g.createRadialGradient(lx,ly-lr*.4,lr*.1,lx,ly,lr);face.addColorStop(0,'#263040');face.addColorStop(1,'#0b0e13');g.fillStyle=face;circle(g,lx,ly,lr);g.fill();
 const col=l.open?'#b7ed65':'#ff4d5e';g.save();g.shadowColor=col;g.shadowBlur=l.open?lr*.7:lr*.3*(1+.6*Math.sin(t/260+i));g.strokeStyle=col;g.lineWidth=lr*.08;circle(g,lx,ly,lr*.9);g.stroke();g.restore();
 g.save();g.translate(lx,ly);g.rotate(v.dial[i]);for(let k=0;k<40;k++){const b=k/40*TAU,len=k%5?lr*.07:lr*.15;g.strokeStyle=k%5?'rgba(255,255,255,.28)':'rgba(255,255,255,.7)';g.lineWidth=k%5?1:2;g.beginPath();g.moveTo(Math.cos(b)*lr*.78,Math.sin(b)*lr*.78);g.lineTo(Math.cos(b)*(lr*.78-len),Math.sin(b)*(lr*.78-len));g.stroke();}g.restore();
 g.fillStyle='#ffd23f';g.beginPath();g.moveTo(lx,ly-lr*1.02);g.lineTo(lx-lr*.09,ly-lr*1.2);g.lineTo(lx+lr*.09,ly-lr*1.2);g.closePath();g.fill();
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=l.open?'#d9ff9e':'#fff';g.shadowColor=l.open?'#b7ed65':'rgba(255,255,255,.4)';g.shadowBlur=lr*.25;g.font=`900 ${Math.round(lr*.66)}px system-ui,sans-serif`;g.fillText(l.n===25?'B':String(l.n),lx,ly-lr*.08);g.shadowBlur=0;
 const tag=l.open?'OFFEN':l.n===25?'BULL':['','S+','D+','T'][l.need];g.font=`900 ${Math.round(lr*.24)}px system-ui,sans-serif`;const tw=g.measureText(tag).width+lr*.25;g.fillStyle=l.open?'#b7ed65':l.need===3?'#ff7eb6':l.need===2?'#ffd23f':'#9fd8ff';rr(g,lx-tw/2,ly+lr*.32,tw,lr*.32,lr*.16);g.fill();g.fillStyle='#0b1218';g.fillText(tag,lx,ly+lr*.49);
}
function drawSafe(t,dt){
 const s=S.state,p=s.players[s.done?Math.max(0,s.winners[0]??0):s.turn],{cx,cy,R}=safeGeom(),u=U();
 const v=S.vis.safe||(S.vis.safe={open:0,dial:[0,0,0],wheel:0,wheelT:0,retract:0,alarm:0});
 blit(layer('s-room',safeRoom));
 v.open+=((v.target||0)-v.open)*Math.min(1,dt*(v.target?2.2:3));
 if(v.open>.02)blit(layer('s-inside',safeInside));
 if(v.open>.4&&!reduce.matches&&Math.random()<.5)emit({kind:'glow',x:cx+rnd(-R*.8,R*.8),y:cy+rnd(-R*.5,R*.9),life:.5,size:u*.012,color:'#fff2b0'});
 if(v.target&&v.closeAt&&performance.now()>v.closeAt){v.target=0;v.closeAt=0;}
 const locks=p.vault.locks;v.retract+=(locks.filter(l=>l.open).length/3*(1-v.open)+v.open-v.retract)*Math.min(1,dt*4);
 v.wheel+=(v.wheelT-v.wheel)*Math.min(1,dt*3);
 for(let i=0;i<3;i++)v.dial[i]+=((locks[i].open?TAU:0)-v.dial[i])*Math.min(1,dt*4);
 // Tür (dreht um das linke Scharnier)
 const ang=v.open*1.42,sx=Math.max(.02,Math.cos(ang)),th=R*.18*Math.sin(ang);
 g.save();g.translate(cx-R,cy);
 if(th>.5){g.fillStyle='#3c434c';g.beginPath();g.ellipse(R*sx+th,0,R*sx,R,0,0,TAU);g.fill();g.fillStyle='#262b32';g.fillRect(R*sx,-R,th,R*2);}
 g.translate(R*sx,0);g.scale(sx,1);
 for(let k=0;k<8;k++){const a=k/8*TAU+Math.PI/8,len=R*.2*(1-v.retract);if(len<1)continue;g.save();g.rotate(a);const bg=g.createLinearGradient(0,-R*.04,0,R*.04);bg.addColorStop(0,'#dfe5ea');bg.addColorStop(1,'#59616c');g.fillStyle=bg;rr(g,R*.88,-R*.04,len+R*.05,R*.08,R*.02);g.fill();g.restore();}
 const ds=doorSprite(R),dsz=layers['door'+Math.round(R)+'@'+DPR].s;g.drawImage(ds,-dsz/2,-dsz/2,dsz,dsz);
 for(let i=0;i<3;i++){const a=LOCK_A(i);drawDial(locks[i],i,Math.cos(a)*R*.53,Math.sin(a)*R*.53+R*.04,R*.185,v,t);}
 const wr=R*.28,wy=R*.2;g.save();g.translate(0,wy);g.rotate(v.wheel+t/4000);g.lineCap='round';
 for(let k=0;k<3;k++){g.rotate(TAU/6*2);g.strokeStyle='#2c333b';g.lineWidth=R*.055;g.beginPath();g.moveTo(-wr,0);g.lineTo(wr,0);g.stroke();g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=R*.015;g.beginPath();g.moveTo(-wr,-R*.012);g.lineTo(wr,-R*.012);g.stroke();
  for(const e2 of [-1,1]){const kg=g.createRadialGradient(e2*wr-R*.015,-R*.015,0,e2*wr,0,R*.05);kg.addColorStop(0,'#f1f4f7');kg.addColorStop(1,'#4a525c');g.fillStyle=kg;circle(g,e2*wr,0,R*.05);g.fill();}}
 const hub=g.createRadialGradient(-R*.03,-R*.03,0,0,0,R*.09);hub.addColorStop(0,'#f1f4f7');hub.addColorStop(1,'#3b424b');g.fillStyle=hub;circle(g,0,0,R*.09);g.fill();g.restore();
 if(v.open>.01){g.fillStyle=`rgba(0,0,0,${v.open*.45})`;circle(g,0,0,R);g.fill();}
 g.restore();
 // Alarm: Rundumleuchte, Laser, Anzeige
 v.alarm+=(p.alarm-v.alarm)*Math.min(1,dt*5);
 const busted=S.alarmUntil>performance.now(),I=busted?1:v.alarm/100;
 const bx=W-u*.09,by=u*.07,bs=u*.035;
 g.fillStyle='#2a2f38';rr(g,bx-bs*1.2,by,bs*2.4,bs*.45,bs*.1);g.fill();
 const dome=g.createRadialGradient(bx-bs*.3,by-bs*.4,0,bx,by,bs);dome.addColorStop(0,I>.05?'#ffd0d0':'#c88');dome.addColorStop(1,I>.05?'#c0101a':'#4a1418');g.fillStyle=dome;g.beginPath();g.arc(bx,by,bs,Math.PI,TAU);g.fill();
 if(I>.03){g.globalCompositeOperation='lighter';const ra=t/(busted?120:380);for(const off of [0,Math.PI]){const a=ra+off;g.globalAlpha=Math.min(.55,I*.6);const lg=g.createRadialGradient(bx,by,0,bx,by,u*.9);lg.addColorStop(0,'rgba(255,40,40,.8)');lg.addColorStop(1,'rgba(255,40,40,0)');g.fillStyle=lg;g.beginPath();g.moveTo(bx,by);g.arc(bx,by,u*.9,a-.25,a+.25);g.closePath();g.fill();}
  g.globalAlpha=1;sprite(glow('#ff3030',true),bx,by-bs*.3,bs*2*(.7+.3*Math.sin(t/90)),I);
  if(I>=.4){const k2=(I-.4)/.6;for(let j=0;j<4;j++){const y1=H*(.2+j*.19),y2=H*(.32+((j*37)%4)*.16),fl=(.55+.45*Math.random())*k2;g.lineCap='round';g.strokeStyle=`rgba(255,40,60,${.25*fl})`;g.lineWidth=7;g.beginPath();g.moveTo(0,y1);g.lineTo(W,y2);g.stroke();g.strokeStyle=`rgba(255,150,160,${.9*fl})`;g.lineWidth=1.5;g.stroke();}}
  g.globalCompositeOperation='source-over';}
 const segN=10,gh=H*.46,gw=Math.max(14,u*.028),gx=W-gw-14,gy=H*.27,seg=gh/segN;
 g.fillStyle='rgba(0,0,0,.5)';rr(g,gx-5,gy-5,gw+10,gh+10,8);g.fill();
 for(let k=0;k<segN;k++){const on=v.alarm>=(k+1)*10-5,c=k<4?'#ffd23f':k<7?'#ff8a3a':'#ff3b4b',y=gy+gh-(k+1)*seg+2;g.fillStyle=on?c:'rgba(255,255,255,.07)';if(on){g.shadowColor=c;g.shadowBlur=10;}rr(g,gx,y,gw,seg-4,3);g.fill();g.shadowBlur=0;}
 const hf=Math.max(12,Math.round(u*.028));g.save();g.translate(gx-hf*.9,gy+gh/2);g.rotate(-Math.PI/2);g.fillStyle='#ff9a8d';g.font=`900 ${hf}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('ALARM '+Math.round(p.alarm)+' %',0,0);g.restore();
 // Kopfzeile
 const txt=p.name+' · Tresor Stufe '+p.level+' · '+p.vaults+' geknackt';g.font=`800 ${Math.round(hf*1.1)}px system-ui,sans-serif`;const tw=g.measureText(txt).width;g.fillStyle='rgba(0,0,0,.5)';rr(g,10,10,tw+hf*1.6,hf*2.2,hf*.6);g.fill();g.fillStyle='#fff';g.textAlign='left';g.textBaseline='middle';g.fillText(txt,10+hf*.8,10+hf*1.1);
 if(busted){const on=Math.floor(t/130)%2;g.fillStyle=on?'rgba(255,30,40,.28)':'rgba(40,80,255,.28)';g.fillRect(0,0,W,H);}
}
function lockPoint(i){const {cx,cy,R}=safeGeom(),a=LOCK_A(i);return [cx+Math.cos(a)*R*.53,cy+Math.sin(a)*R*.53+R*.04];}
function safeEvent(e){
 const v=S.vis.safe||(S.vis.safe={open:0,dial:[0,0,0],wheel:0,wheelT:0,retract:0,alarm:0});const {cx,cy,R}=safeGeom(),u=U();
 if(e.type==='lock'){Sound.click();setTimeout(()=>Sound.unlock(),120);const [x,y]=lockPoint(e.index);v.wheelT+=TAU/3;
  emit({kind:'flare',x,y,size:R*.5,color:'#b7ed65',life:.4});emit({kind:'ring',x,y,r:R*.18,grow:R*.35,w:u*.01,color:'#b7ed65',life:.45});
  burst(x,y,24,{kind:'spark',colors:['#d9ff9e','#ffffff'],min:3,max:9,drag:.92,g:.15,s0:1.5,s1:2.5,life:.5});pop(x,y-R*.3,'+'+e.points,'#b7ed65');}
 if(e.type==='vault'){v.target=1;v.closeAt=performance.now()+2600;v.wheelT+=TAU*1.5;banner('TRESOR GEKNACKT! +'+e.points,'good');shake(7);
  for(let i=0;i<10;i++)Sound.coin(i);
  setTimeout(()=>{emit({kind:'flare',x:cx,y:cy,size:R*1.6,color:'#ffe9a0',life:.8});
   burst(cx,cy+R*.2,90,{kind:'coin',colors:['#f2c230'],min:3,max:11,up:7,angle:-Math.PI/2,spread:.9,g:.32,s0:u*.012,s1:u*.02,life:1.8,drag:.99,shrink:false});
   burst(cx,cy,40,{kind:'glow',colors:['#fff2b0','#ffd23f'],min:1,max:7,drag:.94,g:.02,s0:u*.008,s1:u*.02,life:1.1});},350);}
 if(e.type==='clink'){Sound.click();const i=S.state.players[e.player].vault.locks.findIndex(l=>!l.open&&l.n===e.dart.base);const [x,y]=i>=0?lockPoint(i):[cx,cy];
  burst(x,y,10,{kind:'spark',colors:['#ffd23f','#fff'],min:2,max:6,drag:.9,g:.1,s0:1.2,s1:2,life:.35});pop(x,y-R*.3,'Falscher Ring','#ffd23f',.85);}
 if(e.type==='alarm'){Sound.fizz();S.flash={color:'rgba(255,40,40,.18)',age:0,life:.3};pop(W-u*.3,H*.24,'Alarm '+e.alarm+' %','#ff8b7d');if(e.alarm>=60)Sound.alarm();}
 if(e.type==='busted'){S.alarmUntil=performance.now()+2400;Sound.alarm();shake(12);banner('ALARM! Tresor verloren','bad');}
 if(e.type==='over'){burst(W/2,H*.35,110,{kind:'coin',colors:['#f2c230'],min:3,max:12,up:6,g:.3,s0:u*.012,s1:u*.02,life:2.2,shrink:false});endScreen('BEUTE GEZÄHLT!','good');}
}

// ---------- Spiel-Oberflächen (Registry) ----------
const UI={
 meteor:{draw:drawMeteor,event:meteorEvent,hot:s=>s.meteors.map(m=>m.n)},
 race:{draw:drawRace,event:raceEvent,hot:s=>[s.turbo,25],sub:s=>'Runde '+s.round+' · Turbo-Zahl '+s.turbo,chip:p=>Math.min(p.pos,99)+'/'+A.TRACK,result:p=>p.pos+' Felder'},
 safe:{draw:drawSafe,event:safeEvent,hot:s=>s.players[s.turn].vault.locks.filter(l=>!l.open).map(l=>l.n),extra:p=>p.vaults+' Tresore'}
};
// Werkzeugkasten für weitere Spiele (arcade-games2.js)
window.dartArcadeKit={
 register(key,ui){UI[key]=ui;},
 get g(){return g;},get W(){return W;},get H(){return H;},get DPR(){return DPR;},get S(){return S;},
 A,COLORS,TAU,Sound,reduce,rnd,sr,U,rr,circle,shade,glow,sprite,layer,blit,emit,burst,pop,banner,shake,drawFx,endScreen,esc
};

// ---------- Schleife ----------
let last=performance.now();
function loop(now){
 S.frame=0;if(root.hidden||!S.state)return;
 const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;const t=now-S.t0;
 g.setTransform(DPR,0,0,DPR,0,0);g.fillStyle='#000';g.fillRect(0,0,W,H);
 if(S.shake>0){g.translate(rnd(-S.shake,S.shake),rnd(-S.shake,S.shake));S.shake*=Math.pow(.88,dt*60);if(S.shake<.3)S.shake=0;}
 stepFx(dt);
 const ui=UI[S.state.game];if(ui)ui.draw(t,dt);else{g.fillStyle='#0b1218';g.fillRect(0,0,W,H);}
 drawFx(false,'front');drawFx(true,'front');
 g.setTransform(DPR,0,0,DPR,0,0);
 blit(layer('vig',vignette));
 drawPops(dt);
 if(S.flash){S.flash.age+=dt;g.fillStyle=S.flash.color;g.globalAlpha=Math.max(0,1-S.flash.age/S.flash.life);g.fillRect(0,0,W,H);g.globalAlpha=1;if(S.flash.age>S.flash.life)S.flash=null;}
 S.frame=requestAnimationFrame(loop);
}
function run(){if(!S.frame&&!root.hidden){last=performance.now();S.frame=requestAnimationFrame(loop);}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)run();});

// ---------- Spielstand & Eingabe ----------
function apply(events){
 const handler=UI[S.state.game]?.event||(()=>{});
 for(const e of events){handler(e);
  if(e.type==='turn'){Sound.turn();banner(S.state.players[e.player].name+' ist dran'+(S.state.players.length>1?'':' · Runde '+e.round));}}
}
function rebuild(){const r=A.replay(S.game,S.names,S.seed,S.inputs);S.state=r.state;return r.last;}
function start(game,names,seed=(Math.random()*2**32)>>>0,opts={}){
 S.challenge=!!opts.challenge;S.versus=opts.versus||null;S.lbNote='';S.game=game;S.names=names;S.seed=seed;S.inputs=[];S.vis={};S.fx=[];S.pops=[];S.mult=1;
 rebuild();S.mode='play';closeScreen();renderUI();resize();run();
 banner(A.GAMES[game].title+' · Los geht’s!','good');Sound.fanfare();broadcast();fire('start',S);
}
function throwDart(base){
 if(!S.state||S.state.done||S.tv)return;
 const mult=base===0?1:base===25?Math.min(2,S.mult):S.mult;
 let ev;try{ev=A.dart(S.state,{base,mult});}catch(_){return;}
 S.inputs.push([base,mult]);S.mult=1;Sound.key();apply(ev);renderUI();broadcast();fire('dart',S);
 if(S.state.done)saveHighscore();
}
function undo(){if(!S.inputs.length||S.tv)return;S.inputs.pop();const was=S.state.done;rebuild();S.vis={};if(was)closeScreen();renderUI();broadcast();fire('dart',S);banner('Letzter Dart zurückgenommen');}
function relevant(){ // Zahlen, die gerade etwas bringen (Tasten leuchten)
 const s=S.state;if(!s||s.done)return new Set();
 try{return new Set(UI[s.game]?.hot?.(s)||[]);}catch(_){return new Set();}
}
function renderUI(){
 const s=S.state;root.classList.toggle('ar-idle',!s);if(!s)return;const info=A.GAMES[s.game];
 $('ar-title').textContent=info.icon+' '+info.title;
 const ui=UI[s.game]||{},maxR=A.EXT[s.game]?.rounds||A.ROUNDS;
 $('ar-sub').textContent=s.done?'Spiel beendet':ui.sub?ui.sub(s):'Runde '+Math.min(s.round,maxR)+' von '+maxR;
 $('ar-chips').innerHTML=s.players.map((p,i)=>`<span class="ar-chip${i===s.turn&&!s.done?' on':''}" style="--c:${COLORS[i]}"><b>${esc(p.name)}</b>${ui.chip?ui.chip(p,s):p.score}</span>`).join('');
 $('ar-player').textContent=s.done?'Spiel beendet':s.players[s.turn].name+' ist dran';$('ar-dot').style.background=COLORS[s.turn];
 $('ar-darts').innerHTML=[0,1,2].map(i=>{const h=s.visit[i];return `<span class="${h?'set':''}">${h?esc(A.label(h)):'Dart '+(i+1)}</span>`;}).join('');
 root.querySelectorAll('[data-ar-mult]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.arMult===S.mult)));
 const hot=relevant();root.querySelectorAll('[data-ar-n]').forEach(b=>{const n=+b.dataset.arN;b.classList.toggle('hot',hot.has(n));b.disabled=s.done||(n===25&&S.mult===3);});
 root.querySelector('[data-ar="undo"]').disabled=!S.inputs.length;
 $('ar-sound').textContent=Sound.on?'🔊':'🔇';
 root.classList.toggle('ar-tv',!!S.tv);
}
function saveHighscore(){const s=S.state;hooks.done.forEach(f=>{try{f({game:S.game,names:S.names,seed:S.seed,inputs:S.inputs.slice(),state:s,challenge:!!S.challenge});}catch(e){console.warn(e);}});if(s.players.length!==1)return;const k='best.'+s.game,best=store.get(k,0),sc=s.players[0].score;if(sc>best){store.set(k,sc);S.newBest=true;}}

// ---------- Bildschirme (Auswahl, Spieler, Regeln, Ende) ----------
function showScreen(html){const el=$('ar-screen');el.innerHTML=html;el.classList.add('show');S.screen=html;}
function closeScreen(){const el=$('ar-screen');el.classList.remove('show');el.innerHTML='';S.screen='';}
function pickScreen(){
 S.mode='pick';
 showScreen(`<div class="ar-card"><h2>🕹️ Arcade</h2><p>Animierte Dart-Spiele mit Eingabe per Tastatur. Am Handy spielen oder mit „📺 Auf TV zeigen“ auf den Fernseher bringen.</p>
 <div id="ar-lb-slot"></div>
 <div class="ar-games">${Object.entries(A.GAMES).map(([k,v])=>`<button type="button" class="ar-game ar-g-${k}" data-ar-game="${k}"><span>${v.icon}</span><strong>${v.title}</strong><small>${esc(v.tag||'')}</small>${store.get('best.'+k,0)?`<em>Rekord ${store.get('best.'+k,0)}</em>`:''}</button>`).join('')}</div>
 <button type="button" class="ar-link" data-ar="close">Zurück zur App</button></div>`);
 const slot=$('ar-lb-slot');hooks.pick.forEach(f=>{try{f(slot);}catch(e){console.warn(e);}});
}
function playersScreen(game){
 const [lo,hi]=A.GAMES[game].players||[1,6];let names=store.get('names',['Du']).slice(0,hi);
 while(names.length<lo)names.push('Spieler '+(names.length+1));
 showScreen(`<div class="ar-card"><h2>${A.GAMES[game].icon} ${A.GAMES[game].title}</h2><p class="ar-rules">${esc(A.GAMES[game].text)}</p>
  <h3>Wer spielt mit? <small>(${lo===hi?lo:lo+'–'+hi})</small></h3><ol class="ar-names" id="ar-names">${names.map((n,i)=>`<li><input value="${esc(n)}" maxlength="24" aria-label="Spieler ${i+1}"><button type="button" class="ar-x" data-ar="del" aria-label="Spieler entfernen">✕</button></li>`).join('')}</ol>
  <button type="button" class="ar-link" data-ar="add">+ Spieler hinzufügen</button>
  <div class="ar-row"><button type="button" class="ar-secondary" data-ar="pick">Zurück</button><button type="button" class="ar-primary" data-ar="go" data-game="${game}">Los geht’s!</button></div></div>`);
}
function readNames(){return [...root.querySelectorAll('#ar-names input')].map(i=>i.value.trim()).filter(Boolean).slice(0,6);}
function endScreen(title,kind){
 const s=S.state,ranked=s.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score);
 setTimeout(()=>{if(S.state!==s||!s.done)return;
  Sound.fanfare();
  showScreen(`<div class="ar-card ar-end ${kind}"><h2>${title}</h2>${S.newBest&&!S.tv?'<p class="ar-best">🏆 Neuer Rekord auf diesem Gerät!</p>':''}<p class="ar-lb-note" id="ar-lb-note">${S.tv?'':esc(S.lbNote||'')}</p>
   <ol class="ar-podium">${ranked.map((p,n)=>`<li style="--c:${COLORS[p.i]}"><span>${n===0?'🥇':n===1?'🥈':n===2?'🥉':n+1+'.'}</span><b>${esc(p.name)}</b><strong>${UI[s.game]?.result?UI[s.game].result(p,s):p.score+' Punkte'}</strong>${UI[s.game]?.extra?`<small>${esc(UI[s.game].extra(p,s))}</small>`:''}</li>`).join('')}</ol>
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
 castSilent(true);showCast();
}
function castSilent(show){const c=client();if(!c)return null;if(S.cast)return S.cast.code;
 const code=makeCode(),ch=c.channel('dartpro-arcade-'+code,{config:{broadcast:{ack:false,self:false}}});
 S.cast={code,ch,ready:false};
 ch.on('broadcast',{event:'hello'},()=>broadcast()).subscribe(st=>{S.cast.ready=st==='SUBSCRIBED';if(S.cast.ready)broadcast();if(show&&S.screen.includes('ar-code'))showCast();});
 setInterval(()=>{if(S.cast?.ready)broadcast();},4000);
 return code;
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
 if(a==='restart'&&S.game&&!S.tv){if(S.state&&!S.state.done&&S.inputs.length&&!confirm(S.challenge?'Neu starten? Ein abgebrochener Versuch zählt nicht.':'Neu starten?'))return;if(S.versus){alert('Im Online-Duell gibt es keinen Neustart – die Partie zählt so, wie sie ist.');return;}if(S.challenge)start(S.game,S.names,S.seed,{challenge:true});else start(S.game,S.names);return;}
 if(a==='tv'){if(S.tv)return;$('ar-menu').hidden=true;if(window.dpCast)window.dpCast.open();else startCast();return;}
 if(a==='add'){const ol=$('ar-names');if(ol.children.length>=6)return;const li=document.createElement('li');li.innerHTML=`<input value="Spieler ${ol.children.length+1}" maxlength="24" aria-label="Spieler"><button type="button" class="ar-x" data-ar="del" aria-label="Spieler entfernen">✕</button>`;ol.append(li);li.querySelector('input').select();return;}
 if(a==='del'){const ol=$('ar-names');if(ol.children.length>1)b.closest('li').remove();return;}
 if(a==='go'){const names=readNames(),[lo,hi]=A.GAMES[b.dataset.game].players||[1,6];if(names.length<lo||names.length>hi){alert(lo===hi?'Dieses Spiel ist für genau '+lo+' Spieler.':'Dieses Spiel braucht '+lo+' bis '+hi+' Spieler.');return;}store.set('names',names);start(b.dataset.game,names);return;}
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
window.dartArcade={open:openPicker,show:open,client,makeCode,root,start,joinTv,castSilent,close,leaveTv,state:S,hooks,showScreen,closeScreen,pick:()=>{if(!S.tv)pickScreen();},
 resultText:(game,p,s)=>UI[game]?.result?UI[game].result(p,s):p.score+' Punkte',
 note(t){S.lbNote=t;const el=$('ar-lb-note');if(el)el.textContent=t;}};
})();

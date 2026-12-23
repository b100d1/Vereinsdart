/* Arcade (0.66): Grafik, Animation und Ton der acht weiteren Spiele.
   Nutzt den Werkzeugkasten aus arcade.js (window.dartArcadeKit), Regeln in arcade-core2.js. */
(function(){
'use strict';
const K=window.dartArcadeKit;if(!K)return;
const {A,COLORS,TAU,Sound,rnd,sr,rr,circle,shade,glow,sprite,emit,burst,pop,banner,shake,endScreen}=K;
const RING=A.RING,U=()=>Math.min(K.W,K.H);
const segA=n=>-Math.PI/2+RING.indexOf(n)*TAU/20;
const ease=(v,to,k,dt)=>v+(to-v)*Math.max(0,Math.min(1,dt*k));
const tone=(...a)=>Sound.tone&&Sound.tone(...a),noise=(...a)=>Sound.noise&&Sound.noise(...a);
const vis=(k,init)=>K.S.vis[k]||(K.S.vis[k]=init());
function text(str,x,y,size,color='#ffffff',align='center',weight=900,glowC){const g=K.g;g.font=`${weight} ${Math.round(size)}px system-ui,sans-serif`;g.textAlign=align;g.textBaseline='middle';if(glowC){g.shadowColor=glowC;g.shadowBlur=size*.5;}g.fillStyle=color;g.fillText(str,x,y);g.shadowBlur=0;}
function outlined(str,x,y,size,color='#ffffff',stroke='rgba(0,0,0,.7)'){const g=K.g;g.font=`900 ${Math.round(size)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=size*.2;g.strokeStyle=stroke;g.strokeText(str,x,y);g.fillStyle=color;g.fillText(str,x,y);}
function hud(str,x=10,y=10){const g=K.g,f=Math.max(12,Math.round(U()*.028));g.font=`800 ${f}px system-ui,sans-serif`;const w=g.measureText(str).width;g.fillStyle='rgba(0,0,0,.5)';rr(g,x,y,w+f*1.4,f*2,f*.6);g.fill();text(str,x+f*.7,y+f,f,'#ffffff','left',800);}
// Blitze (gezackt, flackern)
function bolt(x1,y1,x2,y2,color='#8fe9ff',life=.3,w=3){(K.S.vis.bolts||(K.S.vis.bolts=[])).push({x1,y1,x2,y2,color,life,age:0,w});}
function drawBolts(dt){const g=K.g,list=K.S.vis.bolts||[];g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
 for(const b of list){b.age+=dt;const a=Math.max(0,1-b.age/b.life),len=Math.hypot(b.x2-b.x1,b.y2-b.y1),n=Math.max(4,Math.round(len/18)),nx=-(b.y2-b.y1)/len,ny=(b.x2-b.x1)/len;
  for(const [wd,al,col] of [[b.w*4,.25,b.color],[b.w,1,'#ffffff']]){g.strokeStyle=col;g.globalAlpha=a*al;g.lineWidth=wd;g.beginPath();g.moveTo(b.x1,b.y1);for(let i=1;i<n;i++){const t=i/n,o=(Math.random()-.5)*len*.12;g.lineTo(b.x1+(b.x2-b.x1)*t+nx*o,b.y1+(b.y2-b.y1)*t+ny*o);}g.lineTo(b.x2,b.y2);g.stroke();}}
 g.globalAlpha=1;g.globalCompositeOperation='source-over';K.S.vis.bolts=list.filter(b=>b.age<b.life);}
function stars(x,count,maxY=1,seed=1){const {W,H}=K;for(let i=0;i<count;i++){const s=sr(i*3+seed);x.globalAlpha=.3+s*.7;x.fillStyle='#ffffff';const z=s>.9?2:1;x.fillRect(sr(i*7+seed)*W,sr(i*11+seed)*H*maxY,z,z);}x.globalAlpha=1;}
function confetti(x,y,n=100){const u=U();burst(x,y,n,{kind:'confetti',colors:COLORS,min:3,max:12,up:5,g:.18,s0:u*.008,s1:u*.016,life:2.4,shrink:false});}
const S2=()=>K.S.state;

// =================== 🐙 Scheiben-Invasion ===================
const RF=[.05,.35,.605,.79,.975];
const invGeo=()=>{const {W,H}=K,R=Math.min(W*.4,H*.41);return {cx:W/2,cy:H/2+H*.015,R};};
function invBoard(x){
 const {W,H}=K,{cx,cy,R}=invGeo(),u=U();
 const bg=x.createRadialGradient(cx,cy,R*.2,cx,cy,Math.hypot(W,H)*.6);bg.addColorStop(0,'#0c1a2c');bg.addColorStop(1,'#03060c');x.fillStyle=bg;x.fillRect(0,0,W,H);
 stars(x,Math.round(W*H/2500),1,4);
 x.strokeStyle='rgba(90,170,255,.06)';x.lineWidth=1;const step=u*.05;for(let i=0;i<W;i+=step){x.beginPath();x.moveTo(i,0);x.lineTo(i,H);x.stroke();}for(let j=0;j<H;j+=step){x.beginPath();x.moveTo(0,j);x.lineTo(W,j);x.stroke();}
 x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.5;x.drawImage(glow('#2a7bff'),cx-R*1.35,cy-R*1.35,R*2.7,R*2.7);x.restore();
 x.fillStyle='#05080d';circle(x,cx,cy,R*1.16);x.fill();x.strokeStyle='rgba(120,200,255,.35)';x.lineWidth=2;circle(x,cx,cy,R*1.16);x.stroke();
 const wedge=(r0,r1,i,fill)=>{const a0=-Math.PI/2+(i-.5)*TAU/20,a1=a0+TAU/20;x.beginPath();x.arc(cx,cy,r1,a0,a1);x.arc(cx,cy,r0,a1,a0,true);x.closePath();x.fillStyle=fill;x.fill();};
 for(let i=0;i<20;i++){const even=i%2===0;
  wedge(R*.094,R*.95,i,even?'#131c29':'#0d141e');
  wedge(R*.58,R*.63,i,even?'rgba(255,59,92,.6)':'rgba(46,230,166,.55)');
  wedge(R*.95,R,i,even?'rgba(255,59,92,.6)':'rgba(46,230,166,.55)');}
 x.fillStyle='rgba(46,230,166,.7)';circle(x,cx,cy,R*.094);x.fill();x.fillStyle='rgba(255,59,92,.85)';circle(x,cx,cy,R*.037);x.fill();
 x.strokeStyle='rgba(140,210,255,.4)';x.lineWidth=1.2;for(const f of [.094,.58,.63,.95,1])circle(x,cx,cy,R*f),x.stroke();
 for(let i=0;i<20;i++){const a=-Math.PI/2+(i-.5)*TAU/20;x.beginPath();x.moveTo(cx+Math.cos(a)*R*.094,cy+Math.sin(a)*R*.094);x.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);x.stroke();}
 x.font=`900 ${Math.round(R*.085)}px system-ui,sans-serif`;x.textAlign='center';x.textBaseline='middle';
 RING.forEach((n,i)=>{const a=-Math.PI/2+i*TAU/20;x.fillStyle='#d8ecff';x.shadowColor='#4aa8ff';x.shadowBlur=8;x.fillText(String(n),cx+Math.cos(a)*R*1.08,cy+Math.sin(a)*R*1.08);});x.shadowBlur=0;
}
function invAlienPos(a,v){const {cx,cy,R}=invGeo(),ang=segA(a.n);return [cx+Math.cos(ang)*v.r*R,cy+Math.sin(ang)*v.r*R,ang];}
function drawAlien(a,v,t){
 const g=K.g,{R}=invGeo(),[x,y,ang]=invAlienPos(a,v),s=R*(.075+.014*a.max)*Math.max(.01,v.pop??1);
 const cols=[['#a6ff7a','#1f7a2a'],['#e2a8ff','#5a1a8a'],['#ffb0a0','#8a1a1a']][a.max-1];
 g.save();g.translate(x,y);g.rotate(ang-Math.PI/2+Math.sin(t/300+a.id)*.15);
 g.globalCompositeOperation='lighter';sprite(glow(cols[0]),0,0,s*1.8,.35);g.globalCompositeOperation='source-over';
 g.strokeStyle=cols[1];g.lineWidth=s*.22;g.lineCap='round';
 for(let k=0;k<5;k++){const bx=(k-2)*s*.35,w=Math.sin(t/180+k+a.id)*s*.35;g.beginPath();g.moveTo(bx,s*.3);g.quadraticCurveTo(bx+w,s*.9,bx-w*.5,s*1.35);g.stroke();}
 const body=g.createRadialGradient(-s*.3,-s*.4,s*.1,0,0,s*1.1);body.addColorStop(0,cols[0]);body.addColorStop(1,cols[1]);g.fillStyle=body;
 g.beginPath();for(let k=0;k<=16;k++){const b=k/16*TAU,r=s*(1+.07*Math.sin(b*3+t/200+a.id));g.lineTo(Math.cos(b)*r,Math.sin(b)*r*.92);}g.fill();
 if(v.hit>0){g.fillStyle=`rgba(255,255,255,${v.hit})`;circle(g,0,0,s);g.fill();v.hit-=.06;}
 for(const ex of [-.38,.38]){g.fillStyle='#ffffff';g.beginPath();g.ellipse(ex*s,-s*.25,s*.26,s*.3,0,0,TAU);g.fill();g.fillStyle='#111';circle(g,ex*s,-s*.36,s*.13);g.fill();g.fillStyle='#ffffff';circle(g,ex*s-s*.04,-s*.41,s*.04);g.fill();}
 g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=s*.08;g.beginPath();g.arc(0,s*.1,s*.25,.2,Math.PI-.2);g.stroke();
 g.restore();
 for(let k=0;k<a.max;k++){g.fillStyle=k<a.hp?'#ff4d5e':'rgba(255,255,255,.25)';circle(g,x+(k-(a.max-1)/2)*s*.42,y+s*1.25,s*.13);g.fill();}
}
K.register('invasion',{
 hot:s=>[...s.aliens.map(a=>a.n),25],
 sub:s=>'Runde '+Math.min(s.round,10)+' von 10 · ⚡ '+s.lives+' Leben',
 draw(t,dt){
  const g=K.g,s=S2(),{cx,cy,R}=invGeo(),v0=vis('inv',()=>({}));
  K.blit(K.layer('inv-bg',invBoard));
  // Gefahrenbahnen
  for(const a of s.aliens){const ang=segA(a.n),a0=ang-TAU/40,a1=ang+TAU/40,danger=1-a.dist/4;g.beginPath();g.arc(cx,cy,R*RF[a.dist]+R*.05,a0,a1);g.arc(cx,cy,R*.094,a1,a0,true);g.closePath();g.fillStyle=`rgba(255,40,70,${.06+.22*danger*(.7+.3*Math.sin(t/200))})`;g.fill();}
  // Reaktor
  const lifeK=s.lives/6,pulse=1+.08*Math.sin(t/220);g.globalCompositeOperation='lighter';
  sprite(glow(lifeK>.34?'#5ad1ff':'#ff4d5e',true),cx,cy,R*.16*pulse,.9);
  g.strokeStyle=lifeK>.34?'rgba(120,220,255,.8)':'rgba(255,90,110,.8)';g.lineWidth=2;for(let k=0;k<3;k++){const b=t/500+k*TAU/3;g.beginPath();g.arc(cx,cy,R*.13,b,b+1.2);g.stroke();}
  if(v0.breach>0){sprite(glow('#ff2040',true),cx,cy,R*.6*v0.breach,v0.breach);v0.breach-=dt*1.5;}
  g.globalCompositeOperation='source-over';
  K.drawFx(false,'back');K.drawFx(true,'back');
  for(const a of s.aliens){const v=K.S.vis['a'+a.id]||(K.S.vis['a'+a.id]={r:1.25,hit:0,pop:0});v.r=ease(v.r,RF[a.dist],4,dt);v.pop=ease(v.pop,1,6,dt);drawAlien(a,v,t);}
  for(const k of Object.keys(K.S.vis))if(k[0]==='a'&&/^a\d+$/.test(k)&&!s.aliens.some(a=>'a'+a.id===k))delete K.S.vis[k];
  drawBolts(dt);
  const f=Math.max(12,U()*.03);hud('⚡ Reaktor',10,10);for(let k=0;k<6;k++){g.fillStyle=k<s.lives?'#5ad1ff':'rgba(255,255,255,.15)';if(k<s.lives){g.shadowColor='#5ad1ff';g.shadowBlur=8;}rr(g,14+k*f*1.1,10+f*2.3,f*.9,f*.9,f*.2);g.fill();g.shadowBlur=0;}
 },
 event(e){
  const s=S2(),{cx,cy,R}=invGeo(),u=U();
  if(e.type==='zap'){
   if(e.hit){const v=K.S.vis['a'+e.id]||{r:RF[2]};const ang=segA(e.n),x=cx+Math.cos(ang)*v.r*R,y=cy+Math.sin(ang)*v.r*R;
    for(let k=0;k<e.dart.mult;k++)bolt(cx,cy,x+rnd(-5,5),y+rnd(-5,5),['#8fe9ff','#ff8ff0','#ffe27a'][e.dart.mult-1],.35+k*.06,2+e.dart.mult);
    tone(1600,300,.25,'sawtooth',.09);
    if(e.destroyed){burst(x,y,40,{kind:'glow',colors:['#b6ff8a','#5ad15a','#e6ffd0'],min:2,max:8,s0:u*.01,s1:u*.025,drag:.92,life:.8});
     burst(x,y,14,{kind:'debris',colors:['#5ad15a','#2a8a2a','#a6ff7a'],min:2,max:7,g:.15,s0:u*.008,s1:u*.016,life:1,shrink:false});
     emit({kind:'ring',x,y,r:u*.02,grow:u*.18,w:u*.01,color:'#b6ff8a',life:.45});emit({kind:'flare',x,y,size:u*.08,color:'#d0ffb0',life:.35});
     noise(.35,.3,1500);tone(400,60,.3,'square',.08);pop(x,y-u*.05,'+'+e.points,'#b6ff8a',1.2);shake(5);}
    else{if(K.S.vis['a'+e.id])K.S.vis['a'+e.id].hit=1;burst(x,y,12,{kind:'spark',colors:['#ffffff','#8fe9ff'],min:3,max:8,drag:.92,g:.05,s0:1.5,s1:2.5,life:.4});pop(x,y-u*.05,'+'+e.points,'#8fe9ff');}}
   else if(e.n){const ang=segA(e.n),x=cx+Math.cos(ang)*R*.5,y=cy+Math.sin(ang)*R*.5;bolt(cx,cy,x,y,'#6a8aa8',.2,1.5);burst(x,y,8,{kind:'spark',colors:['#9fb0c6'],min:2,max:5,drag:.9,s0:1,s1:2,life:.3});tone(500,200,.12,'triangle',.05);}
   else{tone(300,120,.15,'triangle',.05);pop(cx,cy+R*.25,'daneben','#9fb0c6',.8);}
  }
  if(e.type==='wave'){emit({kind:'ring',x:cx,y:cy,r:R*.1,grow:R*1.1,w:u*.025,color:e.bullseye?'#ffe27a':'#8fe9ff',life:.6});emit({kind:'flare',x:cx,y:cy,size:R*.5,color:'#cff4ff',life:.4});
   if(e.bullseye)for(const a of s.aliens.concat([])){const v=K.S.vis['a'+a.id];if(v){const ang=segA(a.n);bolt(cx,cy,cx+Math.cos(ang)*v.r*R,cy+Math.sin(ang)*v.r*R,'#ffe27a',.4,3);}}
   noise(.6,.35,900);tone(200,900,.4,'sine',.1);shake(6);if(e.points)pop(cx,cy-R*.2,'+'+e.points,'#ffe27a',1.2);banner(e.bullseye?'BULLSEYE-SCHOCKWELLE!':'Schockwelle!','good');}
  if(e.type==='spawn'){const a=s.aliens.find(x=>x.id===e.id);if(a){const ang=segA(a.n),x=cx+Math.cos(ang)*R*RF[a.dist],y=cy+Math.sin(ang)*R*RF[a.dist];emit({kind:'ring',x,y,r:2,grow:u*.08,w:4,color:'#c08cff',life:.5});emit({kind:'flare',x,y,size:u*.05,color:'#c08cff',life:.4});}}
  if(e.type==='breach'){vis('inv',()=>({})).breach=1;shake(14);K.S.flash={color:'rgba(255,30,60,.4)',age:0,life:.5};noise(1,.5,400);tone(160,40,.8,'sawtooth',.15);banner('Durchbruch im Bull! −1 Leben','bad');burst(cx,cy,50,{kind:'glow',colors:['#ff4d5e','#ffb0a0'],min:2,max:9,s0:u*.01,s1:u*.025,drag:.93,life:.8});}
  if(e.type==='turn')tone(440,660,.1,'sine',.05);
  if(e.type==='over'){if(s.saved)confetti(cx,cy*.6,140);endScreen(s.saved?'SCHEIBE VERTEIDIGT!':'DIE SCHEIBE IST GEFALLEN',s.saved?'good':'bad');}
 }
});

// =================== 🎆 Silvester-Feuerwerk ===================
function fwScene(x){
 const {W,H}=K,u=U(),wy=H*.78;
 const sky=x.createLinearGradient(0,0,0,wy);sky.addColorStop(0,'#03030f');sky.addColorStop(.6,'#0d0b2e');sky.addColorStop(1,'#2a1748');x.fillStyle=sky;x.fillRect(0,0,W,wy);
 stars(x,Math.round(W*H/1600),.7,9);
 const mx=W*.12,my=H*.14,mr=u*.045;x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.4;x.drawImage(glow('#fff3d0'),mx-mr*3,my-mr*3,mr*6,mr*6);x.restore();x.fillStyle='#fff6dc';circle(x,mx,my,mr);x.fill();x.fillStyle='#0d0b2e';circle(x,mx+mr*.45,my-mr*.2,mr*.9);x.fill();
 // Riesenrad
 const fx=W*.8,fy=wy-u*.2,fr=u*.16;x.strokeStyle='#1d1640';x.lineWidth=3;circle(x,fx,fy,fr);x.stroke();for(let k=0;k<12;k++){const a=k/12*TAU;x.beginPath();x.moveTo(fx,fy);x.lineTo(fx+Math.cos(a)*fr,fy+Math.sin(a)*fr);x.stroke();}
 x.beginPath();x.moveTo(fx-fr*.6,wy);x.lineTo(fx,fy);x.lineTo(fx+fr*.6,wy);x.stroke();
 // Skyline
 let px=0,k=0;while(px<W){const bw=u*(.04+sr(k*3+2)*.06),bh=u*(.06+sr(k*5+1)*.18);x.fillStyle=k%3?'#0a0820':'#120e2c';x.fillRect(px,wy-bh,bw,bh);
  if(sr(k*7)>.7){x.fillRect(px+bw*.4,wy-bh-u*.04,bw*.2,u*.04);}
  for(let yy=wy-bh+5;yy<wy-4;yy+=8)for(let xx=px+4;xx<px+bw-5;xx+=7)if(sr(xx*.7+yy*.3)<.28){x.fillStyle=sr(xx+yy)<.5?'rgba(255,214,140,.9)':'rgba(170,200,255,.7)';x.fillRect(xx,yy,3,4);}
  px+=bw;k++;}
 // Fluss
 const wg=x.createLinearGradient(0,wy,0,H);wg.addColorStop(0,'#0c0a26');wg.addColorStop(1,'#03030a');x.fillStyle=wg;x.fillRect(0,wy,W,H-wy);
}
function launch(player,kind,delay=0){const {W,H}=K,v=vis('fw',()=>({rockets:[]}));
 const x=W*(.15+((player*37+v.rockets.length*53)%70)/100),apex=H*(.2+Math.random()*.25);
 v.rockets.push({x,y:H*.78,vx:rnd(-.4,.4),vy:-(H*.0115+Math.random()*H*.003),apex,kind,color:COLORS[player%6],delay,player});
 setTimeout(()=>tone(400,1800,.7,'sawtooth',.035),delay*1000);}
function explode(r){
 const u=U(),c=r.color,x=r.x,y=r.y;
 emit({kind:'flare',x,y,size:u*(r.kind==='mega'?.35:r.kind==='shell'?.25:.15),color:c,life:.5,back:true});
 const ring=(n,sp,col,opts={})=>{for(let i=0;i<n;i++){const a=i/n*TAU+(opts.rot||0),v=sp*(opts.jit?rnd(.85,1.1):1);emit({kind:opts.kind||'glow',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*(opts.flat||1),g:opts.g??.05,drag:opts.drag??.965,life:rnd(.9,1.3)*(opts.life||1.4),size:opts.size||u*.026,color:Array.isArray(col)?col[i%col.length]:col,back:true});}};
 if(r.kind==='small'){ring(36,u*.008,[c,'#ffffff'],{jit:1});noise(.5,.25,1800);}
 if(r.kind==='fountain'){ring(48,u*.011,c,{});ring(24,u*.006,'#ffffff',{rot:.1});ring(30,u*.009,c,{kind:'spark',size:3.5});noise(.7,.35,1300);}
 if(r.kind==='shell'){ring(90,u*.014,[c,shade(c,.5),'#ffffff'],{jit:1,size:u*.03});ring(40,u*.008,'#ffe9a0',{kind:'spark',size:3.5});
  setTimeout(()=>{for(let k=0;k<26;k++)emit({kind:'glow',x:x+rnd(-u*.18,u*.18),y:y+rnd(-u*.15,u*.18),life:.25,size:u*.008,color:'#ffffff',back:true});tone(2400,2400,.05,'square',.03);noise(.4,.18,6000);},700);
  noise(1,.5,700);tone(120,40,.6,'sine',.25);shake(4);}
 if(r.kind==='gold'){ring(70,u*.009,['#ffd27a','#ffb347','#fff2c0'],{kind:'spark',g:.09,drag:.975,life:2.2,size:3.5,jit:1});ring(40,u*.007,['#ffe9a0','#ffb347'],{g:.07,drag:.975,life:2,size:u*.02,jit:1});noise(.8,.35,900);}
 if(r.kind==='mega'){for(let i=0;i<80;i++){const tt=i/80*TAU,hx=16*Math.pow(Math.sin(tt),3),hy=-(13*Math.cos(tt)-5*Math.cos(2*tt)-2*Math.cos(3*tt)-Math.cos(4*tt));emit({kind:'glow',x,y,vx:hx*u*.0009,vy:hy*u*.0009,g:.02,drag:.975,life:1.8,size:u*.028,color:i%2?'#ff4fd8':'#ff9ff0',back:true});}
  ring(60,u*.016,'#ffe27a',{kind:'spark',size:4,life:1.8});noise(1.2,.6,600);tone(90,30,.9,'sine',.3);shake(8);}
}
K.register('fireworks',{
 hot:s=>[s.wish,25],
 sub:s=>'Runde '+Math.min(s.round,10)+' von 10 · Wunschzahl '+s.wish,
 draw(t,dt){
  const g=K.g,{W,H}=K,s=S2(),u=U(),wy=H*.78,v=vis('fw',()=>({rockets:[]}));
  K.blit(K.layer('fw-bg',fwScene));
  // Raketen fliegen
  for(const r of v.rockets){if(r.delay>0){r.delay-=dt;continue;}r.x+=r.vx*dt*60;r.y+=r.vy*dt*60;r.vy+=H*.00012*dt*60;
   emit({kind:'glow',x:r.x,y:r.y,vy:rnd(.3,1),life:.4,size:u*.007,color:'#ffcf8a',back:true});
   if(r.y<=r.apex||r.vy>=0){r.done=true;explode(r);}}
  v.rockets=v.rockets.filter(r=>!r.done);
  // Wunschzahl als Laterne
  const lx=W/2,ly=H*.08+Math.sin(t/700)*4,lw=Math.max(140,u*.3);g.fillStyle='rgba(20,10,30,.65)';rr(g,lx-lw/2,ly-u*.035,lw,u*.07,u*.035);g.fill();g.strokeStyle='#ffd27a';g.lineWidth=2;g.stroke();
  text('✨ Wunschzahl '+s.wish+' ✨',lx,ly,u*.034,'#ffe9b0','center',900,'#ffb347');
  K.drawFx(false,'back');K.drawFx(true,'back');
  // Spiegelung im Wasser: jedes Licht am Himmel glitzert als Streifen im Fluss
  g.globalCompositeOperation='lighter';for(const f of K.S.fx){if(!f.back||f.y>=wy||(f.kind!=='glow'&&f.kind!=='flare'))continue;const ry=wy+(wy-f.y)*.35,al=Math.max(0,1-f.age/f.life)*.35;if(ry>H)continue;
   g.globalAlpha=al;g.drawImage(glow(f.color),f.x-f.size*.6,ry-f.size*1.6,f.size*1.2,f.size*3.2);}
  for(const r of v.rockets){if(r.delay>0)continue;g.globalAlpha=.3;g.drawImage(glow('#ffcf8a'),r.x-6,wy+(wy-r.y)*.35-12,12,24);}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  // Wasser: Wellen
  const wg=g.createLinearGradient(0,wy,0,H);wg.addColorStop(0,'rgba(8,6,30,.35)');wg.addColorStop(1,'rgba(3,3,10,.85)');g.fillStyle=wg;g.fillRect(0,wy,W,H-wy);
  g.strokeStyle='rgba(255,255,255,.06)';g.lineWidth=1;for(let k=0;k<14;k++){const yy=wy+(k+1)*(H-wy)/15,off=(t/30+k*40)%80;g.beginPath();for(let xx=-off;xx<W;xx+=80){g.moveTo(xx,yy);g.lineTo(xx+30,yy);}g.stroke();}
  // Kombo-Anzeige
  const p=s.players[s.turn];if(p&&p.streak>1&&!s.done)hud('🔥 Kombo ×'+p.streak,10,10);
 },
 event(e){
  const s=S2(),{W,H}=K,u=U();
  if(e.type==='rocket'){launch(e.player,e.kind);const lbl={small:'',fountain:'Fontäne! ',shell:'KUGELBOMBE! ',gold:'Goldregen! ',mega:'MEGA-RAKETE! '}[e.kind];
   setTimeout(()=>pop(W/2+rnd(-W*.2,W*.2),H*.35,lbl+'+'+e.points+(e.wish?' ✨×2':''),e.wish?'#ffe27a':COLORS[e.player%6],e.kind==='mega'||e.kind==='shell'?1.4:1.1),650);
   if(e.streak>=3)setTimeout(()=>banner('KOMBO ×'+e.streak+'!','good'),700);}
  if(e.type==='dud'){const x=W*rnd(.2,.8);burst(x,H*.76,10,{kind:'smoke',colors:['#5a5470'],min:.3,max:1.2,up:1,g:-.02,s0:u*.02,s1:u*.04,life:1.2});tone(300,80,.4,'triangle',.06);pop(x,H*.7,'pfft …','#9fb0c6',.9);}
  if(e.type==='wish'){banner('Neue Wunschzahl: '+e.n);tone(880,1320,.2,'triangle',.06);}
  if(e.type==='finale'){banner('🎆 GROSSES FINALE 🎆','good');const kinds=['shell','fountain','gold','small','mega'];for(let i=0;i<28;i++)launch(i%6,kinds[i%5],i*.12);}
  if(e.type==='over')setTimeout(()=>endScreen('FROHES NEUES! 🥂','good'),1800);
 }
});

// =================== 🐉 Drachenkampf ===================
function dragonScene(x){
 const {W,H}=K,u=U();
 const sky=x.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#0c0818');sky.addColorStop(.45,'#2e1238');sky.addColorStop(.75,'#b8501c');sky.addColorStop(1,'#1a0a06');x.fillStyle=sky;x.fillRect(0,0,W,H);
 x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.6;x.drawImage(glow('#ff7a2a'),W/2-u*.9,H*.55-u*.5,u*1.8,u);x.restore();
 const ridge=(base,amp,col,seed)=>{x.fillStyle=col;x.beginPath();x.moveTo(0,H);for(let i=0;i<=40;i++){const xx=i/40*W;x.lineTo(xx,base-amp*(.4+.6*Math.abs(Math.sin(i*.7+seed))*sr(i+seed)));}x.lineTo(W,H);x.closePath();x.fill();};
 ridge(H*.62,H*.25,'#24112a',1);ridge(H*.72,H*.18,'#180a1c',5);
 // Burgruine
 const bx=W*.1,by=H*.72;x.fillStyle='#120814';x.fillRect(bx,by-u*.22,u*.08,u*.22);for(let k=0;k<3;k++)x.fillRect(bx+k*u*.03,by-u*.25,u*.018,u*.03);x.fillRect(bx+u*.08,by-u*.12,u*.12,u*.12);
 ridge(H*.86,H*.08,'#0e0508',9);
 // Lavaspalten
 x.save();x.globalCompositeOperation='lighter';x.strokeStyle='rgba(255,120,30,.6)';x.lineWidth=2;for(let k=0;k<6;k++){let xx=sr(k*5)*W,yy=H*.9+sr(k*7)*H*.08;x.beginPath();x.moveTo(xx,yy);for(let q=0;q<5;q++){xx+=rnd(10,30);yy+=rnd(-5,5);x.lineTo(xx,yy);}x.stroke();}x.restore();
}
function drawDragon(t,dt,s,v){
 const g=K.g,{W,H}=K,u=U(),cx=W/2+v.recoil*u*.03,cy=H*.48+Math.sin(t/800)*u*.012+v.fall*H*.5,sz=u*.9;
 const dark='#3d0a10',mid='#8a1a1f',light='#d84a2a',belly='#e8a85a';
 g.save();g.globalAlpha=Math.max(0,1-v.fall*1.2);
 const flap=Math.sin(t/(v.rage?260:520))*.35;
 g.globalCompositeOperation='lighter';sprite(glow('#ff6a2a'),cx,cy-sz*.05,sz*.75,.35+.1*Math.sin(t/400));g.globalCompositeOperation='source-over';
 const wing=(side)=>{g.save();g.translate(cx+side*sz*.08,cy-sz*.1);g.scale(side,1);g.rotate(-.2+flap*side*0+flap);
  const wg=g.createLinearGradient(0,0,sz*.5,-sz*.3);wg.addColorStop(0,mid);wg.addColorStop(1,dark);g.fillStyle=wg;
  g.beginPath();g.moveTo(0,0);g.lineTo(sz*.18,-sz*.34);g.lineTo(sz*.48,-sz*.38);g.quadraticCurveTo(sz*.42,-sz*.22,sz*.5,-sz*.1);g.quadraticCurveTo(sz*.36,-sz*.08,sz*.38,sz*.04);g.quadraticCurveTo(sz*.24,-sz*.02,sz*.2,sz*.1);g.quadraticCurveTo(sz*.1,0,0,sz*.05);g.closePath();g.fill();
  g.strokeStyle='#2a0508';g.lineWidth=sz*.012;for(const [ex,ey] of [[.48,-.38],[.5,-.1],[.38,.04],[.2,.1]]){g.beginPath();g.moveTo(sz*.18,-sz*.34);g.lineTo(sz*ex,sz*ey);g.stroke();}
  g.restore();};
 wing(-1);wing(1);
 // Schwanz
 g.strokeStyle=mid;g.lineWidth=sz*.06;g.lineCap='round';g.beginPath();g.moveTo(cx,cy+sz*.12);g.quadraticCurveTo(cx+sz*.35,cy+sz*.3+Math.sin(t/600)*sz*.03,cx+sz*.42,cy+sz*.08);g.stroke();
 g.fillStyle=dark;g.beginPath();g.moveTo(cx+sz*.42,cy+sz*.02);g.lineTo(cx+sz*.5,cy+sz*.06);g.lineTo(cx+sz*.42,cy+sz*.13);g.closePath();g.fill();
 // Körper
 const bg=g.createRadialGradient(cx-sz*.05,cy-sz*.05,sz*.02,cx,cy,sz*.2);bg.addColorStop(0,light);bg.addColorStop(.6,mid);bg.addColorStop(1,dark);g.fillStyle=bg;g.beginPath();g.ellipse(cx,cy+sz*.05,sz*.16,sz*.14,0,0,TAU);g.fill();
 g.fillStyle=belly;g.beginPath();g.ellipse(cx,cy+sz*.08,sz*.09,sz*.1,0,0,TAU);g.fill();g.strokeStyle='rgba(120,50,10,.5)';g.lineWidth=2;for(let k=-3;k<=3;k++){g.beginPath();g.moveTo(cx-sz*.08,cy+sz*.08+k*sz*.025);g.lineTo(cx+sz*.08,cy+sz*.08+k*sz*.025);g.stroke();}
 // Beine
 g.fillStyle=dark;for(const sd of [-1,1]){g.beginPath();g.ellipse(cx+sd*sz*.11,cy+sz*.17,sz*.045,sz*.06,sd*.3,0,TAU);g.fill();g.fillStyle='#e8e0d0';for(let c=0;c<3;c++){g.beginPath();g.moveTo(cx+sd*sz*.11+(c-1)*sz*.02,cy+sz*.22);g.lineTo(cx+sd*sz*.11+(c-1)*sz*.02+sz*.006,cy+sz*.25);g.lineTo(cx+sd*sz*.11+(c-1)*sz*.02-sz*.006,cy+sz*.22);g.fill();}g.fillStyle=dark;}
 // Hals und Kopf
 const hx=cx-sz*.02+Math.sin(t/900)*sz*.02,hy=cy-sz*.26;
 g.strokeStyle=mid;g.lineWidth=sz*.085;g.beginPath();g.moveTo(cx,cy-sz*.05);g.quadraticCurveTo(cx-sz*.08,cy-sz*.17,hx,hy+sz*.03);g.stroke();
 g.fillStyle=belly;for(let k=0;k<4;k++){const tt=k/4;g.beginPath();g.ellipse(cx-sz*.02*tt*2+Math.sin(tt)*0,cy-sz*.06-tt*sz*.18,sz*.025,sz*.012,0,0,TAU);g.fill();}
 const jaw=v.breath>0?.35:0;
 g.save();g.translate(hx,hy);
 g.fillStyle=dark;g.beginPath();g.moveTo(-sz*.04,-sz*.05);g.lineTo(-sz*.09,-sz*.12);g.lineTo(-sz*.02,-sz*.06);g.fill();g.beginPath();g.moveTo(sz*.04,-sz*.05);g.lineTo(sz*.09,-sz*.12);g.lineTo(sz*.02,-sz*.06);g.fill();
 const hg=g.createLinearGradient(0,-sz*.06,0,sz*.08);hg.addColorStop(0,light);hg.addColorStop(1,dark);g.fillStyle=hg;
 g.beginPath();g.moveTo(-sz*.07,-sz*.03);g.quadraticCurveTo(0,-sz*.09,sz*.07,-sz*.03);g.lineTo(sz*.05,sz*.06);g.quadraticCurveTo(0,sz*.09,-sz*.05,sz*.06);g.closePath();g.fill();
 g.save();g.rotate(0);g.fillStyle=dark;g.beginPath();g.moveTo(-sz*.045,sz*.05);g.lineTo(sz*.045,sz*.05);g.lineTo(0,sz*(.1+jaw*.12));g.closePath();g.fill();g.restore();
 if(jaw){g.globalCompositeOperation='lighter';sprite(glow('#ffb347',true),0,sz*.08,sz*.06,.9);g.globalCompositeOperation='source-over';}
 g.globalCompositeOperation='lighter';for(const ex of [-1,1])sprite(glow('#ffe27a',true),ex*sz*.03,-sz*.025,sz*.022,.95);g.globalCompositeOperation='source-over';
 g.fillStyle='#1a0204';for(const ex of [-1,1]){g.beginPath();g.ellipse(ex*sz*.03,-sz*.025,sz*.004,sz*.012,0,0,TAU);g.fill();}
 g.restore();
 // Schwachstelle auf der Brust
 const wx=cx,wy=cy+sz*.03,wr=sz*.045*(1+.08*Math.sin(t/180));v.weakPos=[wx,wy];
 g.globalCompositeOperation='lighter';sprite(glow('#5ad1ff',true),wx,wy,wr*1.8,.8);g.globalCompositeOperation='source-over';
 g.fillStyle='rgba(6,20,40,.8)';circle(g,wx,wy,wr);g.fill();g.strokeStyle='#8fe9ff';g.lineWidth=3;g.stroke();
 text(String(s.weak),wx,wy+1,wr*1.05,'#ffffff','center',900,'#5ad1ff');text('×2',wx,wy+wr*1.45,wr*.55,'#8fe9ff','center',900);
 if(v.flash>0){g.globalCompositeOperation='lighter';sprite(glow('#ffffff',true),cx,cy,sz*.3,v.flash);g.globalCompositeOperation='source-over';v.flash-=dt*4;}
 g.restore();
 v.headPos=[hx,hy+sz*.09];
}
K.register('dragon',{
 hot:s=>[s.weak],
 sub:s=>'Runde '+Math.min(s.round,12)+' von 12 · Schwachstelle '+s.weak,
 chip:p=>p.score+' ⚔',result:p=>p.score+' Schaden',
 draw(t,dt){
  const g=K.g,{W,H}=K,s=S2(),u=U(),v=vis('dragon',()=>({recoil:0,fall:0,flash:0,breath:0,hpShow:null}));
  K.blit(K.layer('dragon-bg',dragonScene));
  if(!reduce())if(Math.random()<.6)emit({kind:'glow',x:rnd(0,W),y:H+5,vx:rnd(-.5,.5),vy:-rnd(1,2.5),life:rnd(1.5,3),size:u*.006,color:Math.random()<.5?'#ff8a3a':'#ffd27a',back:true,drag:.995});
  K.drawFx(false,'back');K.drawFx(true,'back');
  v.recoil=ease(v.recoil,0,6,dt);if(s.saved)v.fall=Math.min(1,v.fall+dt*.4);
  drawDragon(t,dt,s,v);
  if(v.breath>0){v.breath-=dt;const [hx,hy]=v.headPos;for(let k=0;k<6;k++){const a=Math.PI/2+rnd(-.35,.35),sp=rnd(8,16);emit({kind:'glow',x:hx,y:hy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,drag:.97,life:rnd(.4,.8),size:u*rnd(.03,.06),color:k%2?'#ffb347':'#ff5a1f'});}}
  // Lebensbalken des Drachen
  v.hpShow=v.hpShow==null?s.hp:ease(v.hpShow,s.hp,5,dt);const bw=Math.min(W*.7,u*1.1),bx=(W-bw)/2,by=H*.05,bh=Math.max(14,u*.03);
  text('INFERNO-DRACHE',W/2,by-bh*.6,bh*.9,'#ffd0b0','center',900,'#ff5a1f');
  g.fillStyle='rgba(0,0,0,.6)';rr(g,bx-4,by-4+bh*.2,bw+8,bh+8,bh*.5);g.fill();
  const hp=v.hpShow/s.hpMax;g.fillStyle='rgba(255,255,255,.4)';rr(g,bx,by+bh*.2,bw*Math.min(1,(v.hpLag??hp)),bh,bh*.4);g.fill();v.hpLag=ease(v.hpLag??hp,hp,1.5,dt);
  const hg=g.createLinearGradient(bx,0,bx+bw,0);hg.addColorStop(0,'#ff2a3a');hg.addColorStop(1,'#ff8a3a');g.fillStyle=hg;if(hp>0){rr(g,bx,by+bh*.2,bw*hp,bh,bh*.4);g.fill();}
  text(Math.ceil(v.hpShow)+' / '+s.hpMax,W/2,by+bh*.72,bh*.75,'#ffffff','center',900);
  // Herzen
  const hs=Math.max(16,u*.04);for(let k=0;k<5;k++){g.font=`${hs}px system-ui`;g.textAlign='left';g.textBaseline='middle';g.globalAlpha=k<s.hearts?1:.2;g.fillText('❤️',12+k*hs*1.15,H-hs*.9);}g.globalAlpha=1;
 },
 event(e){
  const s=S2(),{W,H}=K,u=U(),v=vis('dragon',()=>({recoil:0,fall:0,flash:0,breath:0}));
  if(e.type==='strike'){const [wx,wy]=v.weakPos||[W/2,H/2];const x=e.crit?wx:W/2+rnd(-u*.15,u*.15),y=e.crit?wy:H*.5+rnd(-u*.1,u*.1);
   emit({kind:'beam',x1:W/2+rnd(-W*.2,W*.2),y1:H+10,x2:x,y2:y,color:e.crit?'#8fe9ff':'#ffe27a',life:.18,w:u*.012});
   for(let k=0;k<2;k++)emit({kind:'ring',x,y,r:u*.01,grow:u*(e.crit?.2:.1),w:4,color:e.crit?'#8fe9ff':'#ffffff',life:.35+k*.1});
   burst(x,y,e.crit?40:18,{kind:'spark',colors:e.crit?['#8fe9ff','#ffffff']:['#ffe27a','#ffffff'],min:3,max:11,drag:.92,g:.1,s0:1.5,s1:3,life:.5});
   v.recoil=e.crit?1:.4;v.flash=e.crit?1:.4;shake(e.crit?8:3);noise(.25,.3,3000);tone(e.crit?900:500,100,.2,'square',.08);
   pop(x,y-u*.08,(e.crit?'KRITISCH! ':'')+'−'+e.dmg,e.crit?'#8fe9ff':'#ffe27a',e.crit?1.5:1.1);}
  if(e.type==='whiff'){tone(250,120,.2,'triangle',.05);pop(W/2,H*.75,'daneben','#9fb0c6',.8);}
  if(e.type==='fire'){v.breath=1.1;setTimeout(()=>{K.S.flash={color:'rgba(255,110,30,.45)',age:0,life:.7};shake(14);},350);noise(1.3,.5,700);tone(90,40,1.2,'sawtooth',.15);banner('🔥 FEUERATEM! −1 Herz','bad');}
  if(e.type==='block'){pop(W/2,H*.8,'🛡 Abgewehrt!','#b7ed65',1.1);tone(1200,1600,.15,'triangle',.06);}
  if(e.type==='weak'){banner('Neue Schwachstelle: '+e.n);tone(700,1400,.2,'sine',.07);}
  if(e.type==='slain'){burst(W/2,H*.5,160,{kind:'glow',colors:['#ffb347','#ff5a1f','#ffe27a'],min:2,max:14,s0:u*.01,s1:u*.03,drag:.95,g:.03,life:1.8});confetti(W/2,H*.4,120);noise(1.6,.6,500);tone(80,30,1.4,'sawtooth',.2);shake(16);banner('DER DRACHE IST BESIEGT!','good');}
  if(e.type==='over')endScreen(s.saved?'DRACHE BESIEGT! 🐉':'DER DRACHE HAT GEWONNEN',s.saved?'good':'bad');
 }
});
function reduce(){return K.reduce.matches;}

// =================== 🎣 Tiefsee-Angeln ===================
function seaScene(x){
 const {W,H}=K,u=U(),sy=H*.13;
 const sky=x.createLinearGradient(0,0,0,sy);sky.addColorStop(0,'#7ec8f0');sky.addColorStop(1,'#cfeefa');x.fillStyle=sky;x.fillRect(0,0,W,sy);
 const sea=x.createLinearGradient(0,sy,0,H);sea.addColorStop(0,'#1aa0c2');sea.addColorStop(.45,'#0b5a86');sea.addColorStop(1,'#061a3a');x.fillStyle=sea;x.fillRect(0,sy,W,H-sy);
 x.save();x.globalCompositeOperation='lighter';for(let k=0;k<7;k++){const rx=sr(k*3)*W,w=u*(.05+sr(k)*.08);const lg=x.createLinearGradient(0,sy,0,H*.85);lg.addColorStop(0,'rgba(200,250,255,.16)');lg.addColorStop(1,'rgba(200,250,255,0)');x.fillStyle=lg;x.beginPath();x.moveTo(rx,sy);x.lineTo(rx+w,sy);x.lineTo(rx+w*2.5+u*.1,H*.85);x.lineTo(rx+w*1.2+u*.1,H*.85);x.closePath();x.fill();}x.restore();
 // Sandboden
 const fy=H*.88;x.fillStyle='#c9a76a';x.beginPath();x.moveTo(0,H);for(let i=0;i<=30;i++)x.lineTo(i/30*W,fy+Math.sin(i*.8)*u*.012);x.lineTo(W,H);x.closePath();x.fill();
 x.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<300;i++)x.fillRect(sr(i)*W,fy+sr(i+3)*(H-fy),2,1);
 // Steine und Korallen
 for(let k=0;k<6;k++){const rx=sr(k*9+1)*W,rs=u*(.03+sr(k)*.04);x.fillStyle='#3a4a5a';x.beginPath();x.ellipse(rx,fy+rs*.2,rs,rs*.6,0,Math.PI,TAU);x.fill();}
 for(let k=0;k<5;k++){const cx=sr(k*13+4)*W,cs=u*(.03+sr(k+8)*.03),col=['#ff6b8a','#ffb347','#c08cff'][k%3];x.strokeStyle=col;x.lineCap='round';x.lineWidth=cs*.25;const br=(bx,by,a,len,d)=>{if(d>3)return;const ex=bx+Math.cos(a)*len,ey=by+Math.sin(a)*len;x.beginPath();x.moveTo(bx,by);x.lineTo(ex,ey);x.stroke();br(ex,ey,a-.5,len*.7,d+1);br(ex,ey,a+.45,len*.7,d+1);};br(cx,fy,-Math.PI/2,cs,0);}
 // Boot
 const bx=W*.5,by=sy;x.fillStyle='#7a4a2a';x.beginPath();x.moveTo(bx-u*.12,by-u*.02);x.lineTo(bx+u*.12,by-u*.02);x.lineTo(bx+u*.09,by+u*.025);x.lineTo(bx-u*.09,by+u*.025);x.closePath();x.fill();
 x.fillStyle='#f4f4f4';x.fillRect(bx-u*.003,by-u*.12,u*.006,u*.1);x.fillStyle='#ff6b6b';x.beginPath();x.moveTo(bx,by-u*.12);x.lineTo(bx+u*.06,by-u*.07);x.lineTo(bx,by-u*.05);x.fill();
}
const FISHC={small:['#ffb347','#ff6b1a'],big:['#6cc3ff','#2a5aa8'],shark:['#b8c4d0','#56657a'],octo:['#e28cff','#7a2aa8']};
function fishPos(f,t,v){const {W,H}=K,sy=H*.13;const sw=Math.sin(t/(1600+f.id*97)+f.id)*.08;let x=(f.x*.8+.1+sw)*W,y=sy+(.12+f.y*.68)*(H-sy)+Math.sin(t/700+f.id)*H*.01;
 return [x,y,Math.cos(t/(1600+f.id*97)+f.id)>=0?1:-1];}
function drawFish(f,t,v){
 const g=K.g,u=U();let [x,y,dir]=fishPos(f,t,v);x+=v.dx;y+=v.dy;if(v.dx)dir=Math.sign(v.vx||dir)||dir;
 const sz=u*({small:.055,big:.08,shark:.11,octo:.09}[f.type]),[c1,c2]=FISHC[f.type];
 g.save();g.translate(x,y);g.globalAlpha=v.alpha;
 if(f.type==='octo'){const bg=g.createRadialGradient(-sz*.2,-sz*.3,sz*.1,0,0,sz);bg.addColorStop(0,c1);bg.addColorStop(1,c2);g.strokeStyle=c2;g.lineWidth=sz*.18;g.lineCap='round';
  for(let k=0;k<6;k++){const bx=(k-2.5)*sz*.28,w=Math.sin(t/250+k)*sz*.3;g.beginPath();g.moveTo(bx,sz*.3);g.quadraticCurveTo(bx+w,sz*.9,bx-w,sz*1.4);g.stroke();}
  g.fillStyle=bg;g.beginPath();g.ellipse(0,0,sz*.8,sz*.9,0,0,TAU);g.fill();for(const ex of [-1,1]){g.fillStyle='#ffffff';circle(g,ex*sz*.3,-sz*.1,sz*.18);g.fill();g.fillStyle='#111';circle(g,ex*sz*.3,-sz*.06,sz*.09);g.fill();}}
 else{g.scale(dir,1);const wag=Math.sin(t/(f.type==='shark'?220:120)+f.id)*.35;
  g.fillStyle=c2;g.save();g.translate(-sz*.85,0);g.rotate(wag);g.beginPath();g.moveTo(0,0);g.lineTo(-sz*.55,-sz*.45);g.lineTo(-sz*.45,0);g.lineTo(-sz*.55,sz*.45);g.closePath();g.fill();g.restore();
  const bg=g.createLinearGradient(0,-sz*.5,0,sz*.5);bg.addColorStop(0,c2);bg.addColorStop(.5,c1);bg.addColorStop(1,shade(c1,.4));g.fillStyle=bg;g.beginPath();g.ellipse(0,0,sz,sz*(f.type==='shark'?.38:.5),0,0,TAU);g.fill();
  if(f.type==='shark'){g.fillStyle=c2;g.beginPath();g.moveTo(-sz*.1,-sz*.3);g.lineTo(sz*.15,-sz*.8);g.lineTo(sz*.35,-sz*.3);g.fill();g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=1.5;for(let k=0;k<3;k++){g.beginPath();g.moveTo(sz*(.45+k*.08),-sz*.12);g.lineTo(sz*(.42+k*.08),sz*.12);g.stroke();}g.fillStyle='#ffffff';for(let k=0;k<5;k++){g.beginPath();g.moveTo(sz*(.55+k*.07),sz*.12);g.lineTo(sz*(.58+k*.07),sz*.2);g.lineTo(sz*(.61+k*.07),sz*.12);g.fill();}}
  if(f.type==='small'){g.fillStyle='rgba(255,255,255,.85)';g.fillRect(-sz*.2,-sz*.45,sz*.14,sz*.9);g.fillRect(sz*.3,-sz*.4,sz*.1,sz*.8);}
  g.fillStyle='#ffffff';circle(g,sz*.6,-sz*.12,sz*.13);g.fill();g.fillStyle='#111';circle(g,sz*.64,-sz*.12,sz*.07);g.fill();
  g.scale(dir,1);}
 g.restore();
 // Nummernschild und Anforderung
 const by=y-sz*(f.type==='octo'?1.15:.95);g.globalAlpha=v.alpha;g.fillStyle='rgba(4,20,40,.8)';circle(g,x,by,sz*.42);g.fill();g.strokeStyle=f.need===3?'#ff7eb6':f.need===2?'#ffd23f':'#9fe8ff';g.lineWidth=2.5;g.stroke();
 text(f.n===25?'B':String(f.n),x,by+1,sz*.45,'#ffffff');
 if(f.type!=='small'){const tag={big:'D+',shark:'T',octo:'BULL'}[f.type];text(tag,x,by-sz*.62,sz*.3,f.need===3?'#ff7eb6':f.need===2?'#ffd23f':'#e2a8ff','center',900);}
 g.globalAlpha=1;
}
K.register('fishing',{
 hot:s=>s.fish.map(f=>f.n),
 chip:p=>p.score+' 🐟',extra:p=>p.catches+' Fische',
 draw(t,dt){
  const g=K.g,{W,H}=K,s=S2(),u=U(),sy=H*.13,v0=vis('sea',()=>({lines:[]}));
  K.blit(K.layer('sea-bg',seaScene));
  // Wasseroberfläche
  g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=2;g.beginPath();for(let xx=0;xx<=W;xx+=8)g.lineTo(xx,sy+Math.sin(xx/40+t/400)*3);g.stroke();
  // Seegras
  for(let k=0;k<9;k++){const bx=sr(k*17+2)*W,hgt=u*(.12+sr(k)*.15);g.strokeStyle=k%2?'#1f7a4a':'#2a9a5a';g.lineWidth=u*.012;g.lineCap='round';g.beginPath();g.moveTo(bx,H*.9);for(let q=1;q<=6;q++){const yy=H*.9-hgt*q/6;g.lineTo(bx+Math.sin(t/700+q*.6+k)*u*.015*q/2,yy);}g.stroke();}
  if(!reduce()&&Math.random()<.35)emit({kind:'glow',x:rnd(0,W),y:H*.9,vx:rnd(-.2,.2),vy:-rnd(.8,1.6),drag:1,life:rnd(2,4),size:u*rnd(.004,.009),color:'#cff6ff',back:true});
  K.drawFx(false,'back');K.drawFx(true,'back');
  for(const f of s.fish){const v=K.S.vis['f'+f.id]||(K.S.vis['f'+f.id]={dx:(f.dir||1)*-K.W*.6,dy:0,alpha:1,vx:f.dir});v.dx=ease(v.dx,0,1.4,dt);v.data=f;drawFish(f,t,v);}
  // gefangene / weggeschwommene Fische animieren
  for(const a of v0.anim||[]){a.age+=dt;const v=a.v;if(a.kind==='catch'){v.dy-=dt*u*1.6*(1+a.age*2);v.dx*=.98;}else{v.dx+=a.dir*dt*K.W*.9;v.alpha=Math.max(0,1-a.age);}drawFish(a.f,t,v);
   if(a.kind==='catch'){const [fx,fy]=fishPos(a.f,t,v);g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=1.5;g.beginPath();g.moveTo(W/2+u*.11,sy-u*.12);g.lineTo(fx+v.dx,fy+v.dy);g.stroke();}}
  v0.anim=(v0.anim||[]).filter(a=>a.age<1.2);
  // Angelrute
  g.strokeStyle='#5a3a1a';g.lineWidth=4;g.beginPath();g.moveTo(W/2+u*.03,sy-u*.02);g.lineTo(W/2+u*.11,sy-u*.12);g.stroke();
 },
 event(e){
  const s=S2(),{W,H}=K,u=U(),v0=vis('sea',()=>({lines:[]})),sy=H*.13;
  if(e.type==='catch'){const v=K.S.vis['f'+e.id]||{dx:0,dy:0,alpha:1};const f=v.data||{id:e.id,n:e.n,type:e.fish,need:1,x:e.x,y:e.y};delete K.S.vis['f'+e.id];(v0.anim||(v0.anim=[])).push({kind:'catch',f,v,age:0});
   const [fx,fy]=fishPos(f,performance.now()-K.S.t0,v);burst(fx,fy,20,{kind:'glow',colors:['#ffffff','#cff6ff'],min:1,max:5,s0:u*.006,s1:u*.012,drag:.95,g:-.05,life:.9});
   setTimeout(()=>{burst(W/2,sy,40,{kind:'glow',colors:['#ffffff','#bfefff'],min:2,max:9,up:4,s0:u*.006,s1:u*.014,g:.25,drag:.98,life:1.1});tone(200,800,.25,'sine',.1);noise(.4,.3,2500);},700);
   tone(900,1500,.12,'triangle',.08);for(let i=0;i<4;i++)setTimeout(()=>tone(1200+i*200,1200+i*200,.08,'square',.05),i*80);
   pop(fx,fy-u*.07,'+'+e.points+' '+({small:'🐠',big:'🐟',shark:'🦈',octo:'🐙'}[e.fish]),'#ffe27a',e.fish==='shark'||e.fish==='octo'?1.4:1.1);if(e.fish==='shark'||e.fish==='octo'){banner(e.fish==='shark'?'HAI GEFANGEN! 🦈':'RIESENKRAKE! 🐙','good');shake(5);}}
  if(e.type==='escape'){const f=s.fish.find(x=>x.id===e.id);if(f){const v=K.S.vis['f'+f.id];if(v)v.dx+=(Math.random()<.5?-1:1)*u*.25;const [fx,fy]=fishPos(f,performance.now()-K.S.t0,v||{dx:0,dy:0});burst(fx,fy,16,{kind:'glow',colors:['#cff6ff'],min:1,max:4,g:-.04,s0:u*.005,s1:u*.01,life:1});pop(fx,fy-u*.08,'Entwischt! '+(e.need===3?'Triple':'Double')+' nötig','#ffd23f',.9);}tone(600,200,.25,'triangle',.06);}
  if(e.type==='splash'){const x=W*rnd(.2,.8),y=H*rnd(.3,.7);burst(x,y,14,{kind:'glow',colors:['#cff6ff'],min:1,max:4,g:-.05,s0:u*.004,s1:u*.01,life:1.2});tone(300,150,.2,'sine',.06);pop(x,y,'blubb','#cff6ff',.8);}
  if(e.type==='leave'){const v=K.S.vis['f'+e.id];if(v&&v.data){(v0.anim||(v0.anim=[])).push({kind:'leave',f:v.data,v,age:0,dir:v.data.dir||1});delete K.S.vis['f'+e.id];}}
  if(e.type==='turn')tone(500,700,.1,'sine',.04);
  if(e.type==='over'){confetti(W/2,H*.4,100);endScreen('PETRI HEIL! 🎣','good');}
 }
});

// =================== 💣 Bombenentschärfer ===================
const WIRE=['#ff3b3b','#3b8bff','#ffd23f','#3bd16b','#f4f4f4'];
function bombScene(x){
 const {W,H}=K,u=U();
 const wall=x.createLinearGradient(0,0,0,H);wall.addColorStop(0,'#1a1d24');wall.addColorStop(1,'#0c0e12');x.fillStyle=wall;x.fillRect(0,0,W,H);
 x.save();x.translate(W*.05,H*.08);x.rotate(-.06);for(let k=0;k<20;k++){x.fillStyle=k%2?'#111':'#e0b020';x.beginPath();x.moveTo(k*u*.06,0);x.lineTo(k*u*.06+u*.06,0);x.lineTo(k*u*.06+u*.03,u*.04);x.lineTo(k*u*.06-u*.03,u*.04);x.fill();}x.restore();
 const ty=H*.3;const tg=x.createLinearGradient(0,ty,0,H);tg.addColorStop(0,'#4a3420');tg.addColorStop(1,'#1e140c');x.fillStyle=tg;x.fillRect(0,ty,W,H-ty);
 x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=2;for(let k=1;k<6;k++){x.beginPath();x.moveTo(0,ty+k*(H-ty)/6);x.lineTo(W,ty+k*(H-ty)/6);x.stroke();}
 x.save();x.globalCompositeOperation='lighter';const sp=x.createRadialGradient(W/2,H*.55,u*.05,W/2,H*.55,u*.7);sp.addColorStop(0,'rgba(255,230,180,.22)');sp.addColorStop(1,'rgba(255,230,180,0)');x.fillStyle=sp;x.fillRect(0,0,W,H);x.restore();
}
function segDigit(g,x,y,w,h,d,col){const S=[[1,1,1,0,1,1,1],[0,0,1,0,0,1,0],[1,0,1,1,1,0,1],[1,0,1,1,0,1,1],[0,1,1,1,0,1,0],[1,1,0,1,0,1,1],[1,1,0,1,1,1,1],[1,0,1,0,0,1,0],[1,1,1,1,1,1,1],[1,1,1,1,0,1,1]][d]||[0,0,0,1,0,0,0];
 const t=w*.18,segs=[[x+t,y,w-2*t,t],[x,y+t,t,h/2-1.5*t],[x+w-t,y+t,t,h/2-1.5*t],[x+t,y+h/2-t/2,w-2*t,t],[x,y+h/2+t/2,t,h/2-1.5*t],[x+w-t,y+h/2+t/2,t,h/2-1.5*t],[x+t,y+h-t,w-2*t,t]];
 segs.forEach((r,i)=>{g.fillStyle=S[i]?col:'rgba(255,60,60,.07)';g.fillRect(...r);});}
function drawBomb(t,dt,s,p,v){
 const g=K.g,{W,H}=K,u=U(),b=p.bomb,bw=Math.min(u*.95,W*.94-u*.22,W*.62),cx=W/2-(bw*.08+u*.11),cy=H*.52+v.slide*H,bh=bw*.42;
 // Dynamit
 for(let k=0;k<4;k++){const dx=cx-bw*.42+k*bw*.075,dg=g.createLinearGradient(dx,0,dx+bw*.065,0);dg.addColorStop(0,'#8a1010');dg.addColorStop(.5,'#e23a2a');dg.addColorStop(1,'#6a0808');g.fillStyle=dg;rr(g,dx,cy-bh*.62,bw*.065,bh*1.05,bw*.02);g.fill();g.fillStyle='rgba(0,0,0,.35)';g.fillRect(dx,cy-bh*.25,bw*.065,bh*.08);g.fillRect(dx,cy+bh*.2,bw*.065,bh*.08);}
 // Gehäuse
 const bx=cx-bw*.1,by=cy-bh*.5,cw=bw*.55,ch=bh;g.fillStyle='rgba(0,0,0,.4)';rr(g,bx+6,by+8,cw,ch,14);g.fill();
 const cg=g.createLinearGradient(bx,by,bx,by+ch);cg.addColorStop(0,'#5a636e');cg.addColorStop(1,'#2a3038');g.fillStyle=cg;rr(g,bx,by,cw,ch,14);g.fill();g.strokeStyle='#7a8490';g.lineWidth=2;g.stroke();
 for(const [sx,sy] of [[.05,.08],[.95,.08],[.05,.92],[.95,.92]]){g.fillStyle='#c0c8d0';circle(g,bx+cw*sx,by+ch*sy,ch*.03);g.fill();}
 // Anzeige
 const dx=bx+cw*.12,dy=by+ch*.14,dw=cw*.76,dh=ch*.38;g.fillStyle='#120404';rr(g,dx,dy,dw,dh,8);g.fill();
 const tm=Math.max(0,b.timer),low=tm<=3,blink=low?Math.sin(t/90)>0:Math.sin(t/400)>-.6,col=v.defused>0?'#5aff8a':blink?'#ff3030':'#7a1010';
 g.save();if(blink||v.defused>0){g.shadowColor=col;g.shadowBlur=14;}const dg=dh*.72,dwd=dg*.55;
 const digits=v.defused>0?[-1,-1,-1,-1]:[0,0,Math.floor(tm/10),tm%10];digits.forEach((d,i)=>segDigit(g,dx+dw*.1+i*dwd*1.35+(i>1?dwd*.5:0),dy+dh*.14,dwd,dg,d,col));
 g.fillStyle=col;circle(g,dx+dw*.1+dwd*2.68,dy+dh*.38,dwd*.1);g.fill();circle(g,dx+dw*.1+dwd*2.68,dy+dh*.66,dwd*.1);g.fill();g.restore();
 text('DARTS',dx+dw-6,dy+dh+ch*.06,ch*.06,'#9fb0c6','right',800);
 // Kabel
 const next=b.wires.findIndex(w=>!w.cut),wy0=by+ch*.62,termX=bx+cw*1.12;
 b.wires.forEach((w,i)=>{const sy=wy0+i*ch*.075,ex=termX+bw*.08,ey=cy-bh*.5+i*bh*.25,col=WIRE[w.color%5],hl=i===next;
  const path=()=>{g.beginPath();g.moveTo(bx+cw*.2+i*cw*.12,by+ch);g.bezierCurveTo(bx+cw*.2+i*cw*.12,by+ch+bh*(.25+i*.04),termX-bw*.05,ey+bh*.4,ex,ey);};
  if(hl){g.globalCompositeOperation='lighter';g.strokeStyle=col;g.globalAlpha=.25+.2*Math.sin(t/150);g.lineWidth=u*.03;path();g.stroke();g.globalAlpha=1;g.globalCompositeOperation='source-over';}
  g.lineCap='round';g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=u*.014;path();g.stroke();g.strokeStyle=col;g.lineWidth=u*.01;
  if(w.cut){g.save();g.setLineDash([u*.15,u*.06,u*2]);path();g.stroke();g.restore();}else{path();g.stroke();}
  g.fillStyle='#2a3038';rr(g,ex-4,ey-u*.025,u*.06,u*.05,6);g.fill();
  const tag=w.n+(w.need===2?' D+':'');g.font=`900 ${Math.round(u*.034)}px system-ui,sans-serif`;const tw=g.measureText(tag).width+u*.03;
  g.fillStyle=w.cut?'rgba(60,60,60,.8)':w.need===2?'#ff3b3b':'#f4f4f4';rr(g,ex+u*.065,ey-u*.025,tw,u*.05,u*.012);g.fill();text(tag,ex+u*.065+tw/2,ey+1,u*.034,w.cut?'#888':w.need===2?'#ffffff':'#111');
  if(hl&&!w.cut)text('◀',ex+u*.08+tw+u*.03,ey,u*.035,'#ffd23f','center',900,'#ffd23f');
  if(w.cut){g.globalCompositeOperation='lighter';sprite(glow('#ffb347'),termX-bw*.02,ey+bh*.2,u*.012*(1+Math.random()),.6);g.globalCompositeOperation='source-over';}
 });
 v.wirePos=b.wires.map((w,i)=>[termX-bw*.03,cy-bh*.5+i*bh*.25+bh*.18]);
 if(low&&v.defused<=0){g.fillStyle=`rgba(255,0,0,${.06+.06*Math.sin(t/90)})`;g.fillRect(0,0,W,H);}
}
K.register('bomb',{
 hot:s=>{const b=s.players[s.turn].bomb,w=b.wires.find(w=>!w.cut);return w?[w.n]:[];},
 chip:p=>p.score,extra:p=>p.defused+' entschärft',
 draw(t,dt){
  const g=K.g,s=S2(),p=s.players[s.done?Math.max(0,s.winners[0]??0):s.turn],v=vis('bomb',()=>({slide:0,defused:0}));
  K.blit(K.layer('bomb-bg',bombScene));v.slide=ease(v.slide,0,5,dt);v.defused-=dt;
  K.drawFx(false,'back');K.drawFx(true,'back');
  drawBomb(t,dt,s,p,v);
  hud(p.name+' · Bombe Stufe '+p.level+' · '+p.defused+' entschärft');
 },
 event(e){
  const s=S2(),{W,H}=K,u=U(),v=vis('bomb',()=>({slide:0,defused:0}));
  const wp=i=>(v.wirePos&&v.wirePos[i])||[W/2,H/2];
  if(e.type==='cut'){const [x,y]=wp(e.index);burst(x,y,26,{kind:'spark',colors:['#ffe27a','#ffffff','#ff9a3a'],min:3,max:10,drag:.92,g:.2,s0:1.5,s1:3,life:.6});emit({kind:'flare',x,y,size:u*.08,color:'#ffe27a',life:.3});
   noise(.08,.4,5000);tone(2000,600,.08,'square',.08);pop(x,y-u*.06,'✂ +'+e.points,'#b7ed65');}
  if(e.type==='defused'){v.defused=1.6;setTimeout(()=>{v.slide=-1.2;},1500);confetti(W/2,H*.4,90);[523,659,784,1047].forEach((f,i)=>tone(f,f,.18,'triangle',.1,i*.1));banner('ENTSCHÄRFT! +'+e.points,'good');}
  if(e.type==='wrong'){const [x,y]=wp(e.index);bolt(x-u*.2,y,x,y,'#8fe9ff',.4,3);bolt(x,y,x+u*.15,y-u*.1,'#8fe9ff',.3,2);K.S.flash={color:'rgba(120,200,255,.3)',age:0,life:.3};shake(8);noise(.4,.4,4000);tone(120,60,.4,'sawtooth',.12);pop(W/2,H*.3,'FALSCHES KABEL! −2','#ff8b7d',1.2);}
  if(e.type==='weak'){const [x,y]=wp(S2().players[e.player].bomb.wires.findIndex(w=>!w.cut));pop(x,y-u*.06,'Rotes Kabel: Double!','#ffd23f',.9);tone(500,400,.15,'square',.05);}
  if(e.type==='tick'){tone(1800,1800,.06,'square',.05);}
  if(e.type==='boom'){const x=W/2,y=H*.5;K.S.flash={color:'rgba(255,255,240,.95)',age:0,life:.6};shake(22);
   emit({kind:'flare',x,y,size:u*.8,color:'#ffd9a0',life:.8});emit({kind:'ring',x,y,r:u*.05,grow:u*.9,w:u*.03,color:'#ffb347',life:.7});
   burst(x,y,110,{kind:'glow',colors:['#fff3b0','#ffb347','#ff5d2d','#ff2a1a'],min:3,max:18,s0:u*.02,s1:u*.06,drag:.92,g:.03,life:1.2});
   burst(x,y,40,{kind:'debris',colors:['#5a636e','#2a3038','#e23a2a'],min:5,max:18,up:4,g:.35,s0:u*.01,s1:u*.025,life:1.6,shrink:false});
   burst(x,y,30,{kind:'smoke',colors:['#2a2420'],min:1,max:4,g:-.03,s0:u*.06,s1:u*.12,life:2.4,drag:.95});
   noise(2,.8,350);tone(60,20,1.5,'sine',.4);banner('💥 BUMM! −30','bad');v.slide=1;}
  if(e.type==='turn'){v.slide=1;tone(440,660,.1,'sine',.05);}
  if(e.type==='over'){confetti(W/2,H*.4,100);endScreen('ALLE BOMBEN GEZÄHLT','good');}
 }
});

// =================== 🗼 Turmbau ===================
const BLOCK={wood:['#c08a52','#7a4e26'],stone:['#a8b0ba','#5f6873'],steel:['#6cb8ff','#2a5a9a'],gold:['#ffe27a','#c8901a'],crystal:['#a8f4ff','#3ab8d8']};
function towerScene(x){
 const {W,H}=K,u=U(),gy=H*.9;
 const sky=x.createLinearGradient(0,0,0,gy);sky.addColorStop(0,'#2a4a8a');sky.addColorStop(.55,'#e87a8a');sky.addColorStop(1,'#ffc27a');x.fillStyle=sky;x.fillRect(0,0,W,gy);
 x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.7;x.drawImage(glow('#ffe0a0',true),W*.78-u*.25,gy*.72-u*.25,u*.5,u*.5);x.restore();
 x.fillStyle='rgba(255,255,255,.55)';for(let k=0;k<7;k++){const cx=sr(k*5)*W,cy=sr(k*7+1)*H*.45,cw=u*(.08+sr(k)*.1);for(let q=0;q<4;q++){circle(x,cx+(q-1.5)*cw*.4,cy+(q%2)*cw*.08,cw*(.25+sr(k+q)*.12));x.fill();}}
 x.fillStyle='rgba(60,40,90,.45)';let px=0,k=0;while(px<W){const bw=u*(.05+sr(k*3)*.05),bh=u*(.05+sr(k*5+2)*.12);x.fillRect(px,gy-bh,bw,bh);px+=bw+2;k++;}
 const gg=x.createLinearGradient(0,gy,0,H);gg.addColorStop(0,'#4a9a3a');gg.addColorStop(1,'#25601e');x.fillStyle=gg;x.fillRect(0,gy,W,H-gy);
}
function drawBlockStack(g,p,i,x,gy,fp,bw,t,v,active){
 let y=gy;const sway=v.wob*Math.sin(t/120)*0.06;
 g.save();g.translate(x,gy);g.rotate(sway);g.translate(-x,-gy);
 if(active){g.globalCompositeOperation='lighter';const lg=g.createLinearGradient(0,0,0,gy);lg.addColorStop(0,'rgba(255,255,220,0)');lg.addColorStop(1,'rgba(255,255,220,.12)');g.fillStyle=lg;g.fillRect(x-bw*.9,0,bw*1.8,gy);g.globalCompositeOperation='source-over';}
 p.blocks.forEach((b,bi)=>{const h=b.h*fp,w=bw*({wood:.7,stone:.85,steel:.9,gold:.95,crystal:.8}[b.kind]),[c1,c2]=BLOCK[b.kind],drop=bi===p.blocks.length-1?v.drop:0,by=y-h-drop;
  const bg=g.createLinearGradient(x-w/2,0,x+w/2,0);bg.addColorStop(0,c2);bg.addColorStop(.35,c1);bg.addColorStop(1,c2);g.fillStyle=bg;g.fillRect(x-w/2,by,w,h);
  g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;g.strokeRect(x-w/2+.5,by+.5,w-1,h-1);
  if(fp>4)for(let f=0;f<b.h;f++){const fy=by+f*fp+fp*.25;for(let q=0;q<3;q++){const lit=sr(b.id*13+f*3+q)>.35;g.fillStyle=b.kind==='crystal'?'rgba(255,255,255,.5)':lit?'rgba(255,230,150,.9)':'rgba(20,30,50,.6)';g.fillRect(x-w/2+w*(.15+q*.27),fy,w*.15,fp*.5);}}
  if(b.kind==='gold'||b.kind==='crystal'){g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x-w/2+w*.1,by,w*.08,h);g.globalCompositeOperation='source-over';}
  y-=h;});
 // Dach mit Fahne
 const rw=bw*.6;g.fillStyle=shade(COLORS[i],-.3);g.beginPath();g.moveTo(x-rw/2,y);g.lineTo(x,y-rw*.45);g.lineTo(x+rw/2,y);g.closePath();g.fill();
 g.strokeStyle='#ddd';g.lineWidth=2;g.beginPath();g.moveTo(x,y-rw*.45);g.lineTo(x,y-rw*.95);g.stroke();
 g.fillStyle=COLORS[i];g.beginPath();g.moveTo(x,y-rw*.95);g.quadraticCurveTo(x+rw*.25,y-rw*.95+Math.sin(t/200+i)*4,x+rw*.45,y-rw*.85);g.lineTo(x,y-rw*.7);g.fill();
 g.restore();
 return y-rw;
}
K.register('tower',{
 hot:s=>[...s.plan,25],
 chip:p=>p.height+' 🧱',result:p=>p.height+' Stockwerke',
 draw(t,dt){
  const g=K.g,{W,H}=K,s=S2(),u=U(),gy=H*.9,n=s.players.length,v0=vis('tower',()=>({scale:u*.05}));
  K.blit(K.layer('tower-bg',towerScene));
  const maxH=Math.max(8,...s.players.map(p=>p.height));v0.scale=ease(v0.scale,Math.min(u*.055,(gy-H*.2)/maxH),2,dt);
  K.drawFx(false,'back');K.drawFx(true,'back');
  const bw=Math.min(u*.2,W/(n+1)*.8);
  s.players.forEach((p,i)=>{const v=K.S.vis['t'+i]||(K.S.vis['t'+i]={wob:0,drop:0});v.wob=ease(v.wob,p.missRow*.6,3,dt);v.drop=ease(v.drop,0,7,dt);
   const x=W*(i+1)/(n+1);const top=drawBlockStack(g,p,i,x,gy,v0.scale,bw,t,v,i===s.turn&&!s.done);v.top=top;v.x=x;
   text(p.name,x,gy+(H-gy)*.35,Math.max(11,u*.028),'#ffffff','center',900);text(p.height+' Stockwerke',x,gy+(H-gy)*.72,Math.max(10,u*.022),'#e8ffd0','center',800);});
  // Kran-Schild
  const cw=Math.max(200,u*.5);g.fillStyle='rgba(30,20,10,.75)';rr(g,W/2-cw/2,H*.03,cw,u*.075,10);g.fill();g.strokeStyle='#ffd23f';g.lineWidth=2;g.stroke();
  text('🏗 Kran-Zahlen: '+s.plan.join(' · '),W/2,H*.03+u*.0375,u*.035,'#ffe27a');
 },
 event(e){
  const s=S2(),{W,H}=K,u=U(),gy=H*.9;
  if(e.type==='build'){const v=K.S.vis['t'+e.player]||(K.S.vis['t'+e.player]={wob:0,drop:0});v.drop=H*.5;
   setTimeout(()=>{const x=v.x||W/2,y=gy-s.players[e.player].height*(K.S.vis.tower?.scale||20);burst(x,y,14,{kind:'smoke',colors:['#d8c8b0'],min:1,max:3,g:-.01,s0:u*.015,s1:u*.03,life:.8});tone(140,60,.2,'sine',.25);noise(.15,.3,800);
    if(e.kind==='gold'||e.kind==='crystal'){burst(x,y,24,{kind:'glow',colors:e.kind==='gold'?['#ffe27a','#ffffff']:['#a8f4ff','#ffffff'],min:2,max:7,s0:u*.006,s1:u*.014,life:.8});}},250);
   pop(v.x||W/2,(v.top||H*.4)-u*.05,'+'+e.floors+(e.floors>=4?' Stockwerke':''),e.kind==='gold'?'#ffe27a':'#ffffff',e.floors>=4?1.3:1);}
  if(e.type==='wobble'){tone(220,180,.3,'triangle',.06);const v=K.S.vis['t'+e.player];pop(v?.x||W/2,(v?.top||H*.4)-u*.05,e.n===2?'Wackelt gefährlich!':'wackel …','#ffd23f',.9);}
  if(e.type==='collapse'){const v=K.S.vis['t'+e.player]||{};const x=v.x||W/2;const y=v.top||H*.4;
   burst(x,y+u*.1,40+e.lost*3,{kind:'debris',colors:['#a8b0ba','#c08a52','#6cb8ff','#5f6873'],min:3,max:10,up:3,g:.35,s0:u*.012,s1:u*.03,life:1.6,shrink:false});
   burst(x,gy,26,{kind:'smoke',colors:['#c8b8a0'],min:1,max:4,g:-.02,s0:u*.04,s1:u*.08,life:1.8});shake(14);noise(1.4,.6,500);tone(100,30,1,'sawtooth',.15);banner('EINSTURZ! −'+e.lost+' Stockwerke','bad');}
  if(e.type==='plan'){banner('Neue Kran-Zahlen: '+e.plan.join(' · '));tone(660,990,.15,'triangle',.06);}
  if(e.type==='turn')tone(440,660,.1,'sine',.05);
  if(e.type==='over'){confetti(W/2,H*.3,120);endScreen('RICHTFEST! 🏗','good');}
 }
});

// =================== 🪢 Tauziehen ===================
function tugScene(x){
 const {W,H}=K,u=U(),gy=H*.62;
 const sky=x.createLinearGradient(0,0,0,gy);sky.addColorStop(0,'#5ab0f0');sky.addColorStop(1,'#cdeeff');x.fillStyle=sky;x.fillRect(0,0,W,gy);
 x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.8;x.drawImage(glow('#fff6c0',true),W*.85-u*.12,H*.1-u*.12,u*.24,u*.24);x.restore();
 x.fillStyle='rgba(255,255,255,.85)';for(let k=0;k<5;k++){const cx=sr(k*3+1)*W,cy=sr(k*5)*H*.25+H*.05,cw=u*(.06+sr(k)*.07);for(let q=0;q<4;q++){circle(x,cx+(q-1.5)*cw*.45,cy+(q%2)*cw*.08,cw*(.28+sr(k+q)*.1));x.fill();}}
 const hill=(base,col,seed)=>{x.fillStyle=col;x.beginPath();x.moveTo(0,gy);for(let i=0;i<=20;i++)x.lineTo(i/20*W,base-Math.abs(Math.sin(i*.5+seed))*u*.08);x.lineTo(W,gy);x.closePath();x.fill();};
 hill(gy-u*.05,'#8acb6a',1);hill(gy,'#6ab04a',3);
 for(let k=0;k<8;k++){const tx=sr(k*7+2)*W,ts=u*(.025+sr(k)*.02);x.fillStyle='#5a3a1a';x.fillRect(tx-ts*.15,gy-ts*1.6,ts*.3,ts*.8);x.fillStyle='#3a8a3a';circle(x,tx,gy-ts*1.8,ts);x.fill();}
 const gg=x.createLinearGradient(0,gy,0,H);gg.addColorStop(0,'#5aa83a');gg.addColorStop(1,'#3a7a26');x.fillStyle=gg;x.fillRect(0,gy,W,H-gy);
 x.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<W;i+=u*.08)x.fillRect(i,gy,u*.04,H-gy);
 // Schlammgrube
 const my=H*.8;x.fillStyle='#5a3a1e';x.beginPath();x.ellipse(W/2,my,u*.16,u*.045,0,0,TAU);x.fill();x.fillStyle='#7a5228';x.beginPath();x.ellipse(W/2,my-u*.005,u*.13,u*.03,0,0,TAU);x.fill();
 x.fillStyle='rgba(255,255,255,.25)';x.beginPath();x.ellipse(W/2-u*.04,my-u*.012,u*.03,u*.006,0,0,TAU);x.fill();
 x.fillStyle='#ffffff';x.fillRect(W/2-1,gy+u*.02,2,H-gy-u*.04);
}
function drawPuller(g,x,y,col,s,lean,t,i,muddy,name){
 g.save();g.translate(x,y);g.rotate(lean);
 g.strokeStyle='#2a2a2a';g.lineWidth=s*.16;g.lineCap='round';const st=Math.sin(t/150+i)*s*.08;
 g.beginPath();g.moveTo(0,-s*.1);g.lineTo(-s*.35+st,s*.75);g.moveTo(0,-s*.1);g.lineTo(s*.3-st,s*.75);g.stroke();
 const bg=g.createLinearGradient(-s*.3,0,s*.3,0);bg.addColorStop(0,shade(col,-.3));bg.addColorStop(.5,col);bg.addColorStop(1,shade(col,-.4));g.fillStyle=bg;rr(g,-s*.3,-s*.85,s*.6,s*.85,s*.25);g.fill();
 g.fillStyle='#f2c6a0';circle(g,0,-s*1.1,s*.28);g.fill();g.fillStyle=col;g.fillRect(-s*.28,-s*1.22,s*.56,s*.09);
 g.fillStyle='#222';circle(g,-s*.1,-s*1.1,s*.04);g.fill();circle(g,s*.1,-s*1.1,s*.04);g.fill();
 if(muddy){g.fillStyle='rgba(90,58,30,.75)';rr(g,-s*.35,-s*1.4,s*.7,s*2.2,s*.2);g.fill();}
 g.restore();
 g.font=`800 ${Math.max(10,Math.round(s*.32))}px system-ui,sans-serif`;g.textAlign='center';g.fillStyle='#ffffff';g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=3;g.strokeText(name,x,y-s*1.65);g.fillText(name,x,y-s*1.65);
}
K.register('tug',{
 hot:s=>{const team=s.players[s.turn].team,TOP=[11,14,9,12,5,20,1,18,4,13];return (team===0?TOP:A.RING.filter(n=>!TOP.includes(n))).concat([25]);},
 sub:s=>'Runde '+Math.min(s.round,15)+' von 15 · '+(s.players[s.turn].team===0?'Team Rot':'Team Blau')+' zieht',
 chip:(p)=>(p.team===0?'🟥 ':'🟦 ')+p.score,result:p=>(p.team===0?'Team Rot · ':'Team Blau · ')+p.score+' Züge',
 draw(t,dt){
  const g=K.g,{W,H}=K,s=S2(),u=U(),v=vis('tug',()=>({rope:0,jerk:0,mud:null,mudT:0}));
  K.blit(K.layer('tug-bg',tugScene));
  v.rope=ease(v.rope,s.rope,4,dt);v.jerk=ease(v.jerk,0,5,dt);
  const step=u*.026,gap=u*.2,ry=H*.72,shift=-v.rope*step,sz=u*.1;
  K.drawFx(false,'back');K.drawFx(true,'back');
  // Seil
  g.strokeStyle='#c8a060';g.lineWidth=u*.012;g.beginPath();g.moveTo(-10,ry);for(let xx=0;xx<=W;xx+=10)g.lineTo(xx,ry+Math.sin(xx/30+t/100)*v.jerk*3);g.stroke();
  g.strokeStyle='rgba(90,60,20,.5)';g.lineWidth=2;g.setLineDash([6,6]);g.beginPath();g.moveTo(0,ry);g.lineTo(W,ry);g.stroke();g.setLineDash([]);
  const fx=W/2+shift;g.fillStyle='#ffd23f';g.beginPath();g.moveTo(fx,ry);g.lineTo(fx-u*.02,ry+u*.06);g.lineTo(fx+u*.02,ry+u*.06);g.closePath();g.fill();
  const teams=[[],[]];s.players.forEach((p,i)=>teams[p.team].push(i));
  teams.forEach((list,team)=>{list.forEach((pi,k)=>{const side=team===0?-1:1,x=W/2+shift+side*(gap+k*sz*1.1),lean=side*(.35+v.jerk*.1*(s.players[s.turn].team===team?1:-1)),muddy=v.mud===team&&v.mudT>0;
   const sink=muddy?Math.min(1,(1-v.mudT/2))*sz*.4:0;
   drawPuller(g,x,ry+sz*.1+sink,team===0?'#e23a3a':'#3a7ae2',sz,lean,t,pi,muddy,s.players[pi].name);});});
  if(v.mudT>0)v.mudT-=dt;
  // Stand-Anzeige
  const bw=Math.min(W*.7,u*1.1),bx=(W-bw)/2,by=H*.05,bh=Math.max(12,u*.026);g.fillStyle='rgba(0,0,0,.45)';rr(g,bx-6,by-6,bw+12,bh+12,bh);g.fill();
  const rg=g.createLinearGradient(bx,0,bx+bw,0);rg.addColorStop(0,'#e23a3a');rg.addColorStop(.5,'#888');rg.addColorStop(1,'#3a7ae2');g.fillStyle=rg;rr(g,bx,by,bw,bh,bh/2);g.fill();
  const mx=bx+bw/2-v.rope/8*bw/2;g.fillStyle='#ffd23f';g.shadowColor='#ffd23f';g.shadowBlur=10;circle(g,mx,by+bh/2,bh*.85);g.fill();g.shadowBlur=0;
  text('TEAM ROT',bx,by+bh*2.2,bh*1.1,'#ffb0b0','left');text('TEAM BLAU',bx+bw,by+bh*2.2,bh*1.1,'#b0d0ff','right');
 },
 event(e){
  const s=S2(),{W,H}=K,u=U(),v=vis('tug',()=>({rope:0,jerk:0,mud:null,mudT:0}));
  if(e.type==='pull'){v.jerk=1;const side=e.team===0?-1:1,x=W/2-s.rope*u*.024+side*u*.3,y=H*.78;
   burst(x,y,10+e.pull*5,{kind:'smoke',colors:['#c8a878'],min:1,max:4,up:1,g:-.01,s0:u*.015,s1:u*.03,life:.8});
   tone(180,90,.2,'square',.08);noise(.2,.25,1200);pop(W/2-s.rope*u*.024,H*.6,(e.team===0?'◀ ':'')+'+'+e.pull+(e.team===1?' ▶':''),e.team===0?'#ff8b8b':'#8bb8ff',e.big?1.4:1.1);
   if(e.big){shake(6);banner(e.team===0?'Team Rot reißt!':'Team Blau reißt!','good');}}
  if(e.type==='strain'){tone(150,140,.3,'sawtooth',.04);pop(W/2,H*.55,e.foreign?'falsche Hälfte!':'hält …','#ffd23f',.85);}
  if(e.type==='mud'){v.mud=e.team;v.mudT=2.4;const x=W/2,y=H*.8;burst(x,y,60,{kind:'glow',colors:['#6a4420','#8a5a2a','#4a2e14'],min:2,max:9,up:5,g:.35,s0:u*.01,s1:u*.02,life:1.4});noise(1,.5,500);shake(10);banner((e.team===0?'Team Rot':'Team Blau')+' landet im Schlamm! 🐷','good');}
  if(e.type==='turn')tone(440,660,.1,'sine',.05);
  if(e.type==='over'){confetti(W/2,H*.3,120);endScreen(s.winTeam==null?'UNENTSCHIEDEN!':s.winTeam===0?'TEAM ROT GEWINNT! 🟥':'TEAM BLAU GEWINNT! 🟦','good');}
 }
});

// =================== 🚢 Seeschlacht ===================
const BAND={1:[.17,.55],3:[.55,.74],2:[.74,.95]};
const bsGeo=()=>{const {W,H}=K,R=Math.min(W*.44,H*.42);return {cx:W/2,cy:H*.53,R};};
function cellCenter(n,ring){const {cx,cy,R}=bsGeo(),a=segA(n),[r0,r1]=BAND[ring],r=(r0+r1)/2*R;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r,a,r];}
function seaChart(x){
 const {W,H}=K,{cx,cy,R}=bsGeo(),u=U();
 const bg=x.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#0a2a4a');bg.addColorStop(1,'#04121f');x.fillStyle=bg;x.fillRect(0,0,W,H);
 x.strokeStyle='rgba(255,255,255,.05)';x.lineWidth=1.5;for(let k=0;k<60;k++){const wx=sr(k*3)*W,wy=sr(k*5+1)*H;x.beginPath();x.arc(wx,wy,u*.02,Math.PI*1.1,Math.PI*1.9);x.stroke();}
 const sea=x.createRadialGradient(cx,cy,R*.1,cx,cy,R);sea.addColorStop(0,'#0f4a6e');sea.addColorStop(1,'#0a3350');x.fillStyle=sea;circle(x,cx,cy,R*.95);x.fill();
 x.fillStyle='rgba(255,255,255,.035)';for(let i=0;i<20;i+=2){const a0=-Math.PI/2+(i-.5)*TAU/20;x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,R*.95,a0,a0+TAU/20);x.closePath();x.fill();}
 x.strokeStyle='rgba(120,220,255,.35)';x.lineWidth=1.2;for(const f of [.17,.55,.74,.95])circle(x,cx,cy,R*f),x.stroke();
 for(let i=0;i<20;i++){const a=-Math.PI/2+(i-.5)*TAU/20;x.beginPath();x.moveTo(cx+Math.cos(a)*R*.17,cy+Math.sin(a)*R*.17);x.lineTo(cx+Math.cos(a)*R*.95,cy+Math.sin(a)*R*.95);x.stroke();}
 x.font=`900 ${Math.round(R*.075)}px system-ui,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#bfe8ff';RING.forEach((n,i)=>{const a=-Math.PI/2+i*TAU/20;x.fillText(String(n),cx+Math.cos(a)*R*1.04,cy+Math.sin(a)*R*1.04);});
 x.font=`800 ${Math.round(R*.04)}px system-ui,sans-serif`;x.fillStyle='rgba(190,230,255,.6)';x.fillText('S',cx,cy-R*.36);x.fillText('T',cx,cy-R*.645);x.fillText('D',cx,cy-R*.845);
 x.fillStyle='#0a2a3e';circle(x,cx,cy,R*.17);x.fill();x.strokeStyle='rgba(120,220,255,.5)';x.stroke();
}
function drawShip(g,ship,t,alpha){const pts=ship.cells.map(c=>cellCenter(c[0],c[1]));const sunkY=0;g.save();g.globalAlpha=alpha;g.strokeStyle='#4a5560';g.lineCap='round';g.lineWidth=U()*.045;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(pts.length===1){g.lineTo(pts[0][0]+1,pts[0][1]);}g.stroke();g.strokeStyle='#7a8692';g.lineWidth=U()*.02;g.stroke();g.restore();}
K.register('battleship',{
 hot:s=>{const p=s.players[s.turn],q=s.players[1-s.turn],out=new Set([25]);for(const [key,val] of Object.entries(p.shots)){if(val!=='hit')continue;const [n,r]=key.split(':').map(Number);const sh=q.fleet.find(f=>f.cells.some(c=>c[0]===n&&c[1]===r));if(sh&&sh.hit.every(Boolean))continue;const i=RING.indexOf(n);out.add(RING[(i+1)%20]);out.add(RING[(i+19)%20]);}for(const c of p.seen)out.add(c[0]);return [...out];},
 sub:s=>'Runde '+Math.min(s.round,15)+' von 15 · '+s.players[s.turn].name+' feuert',
 chip:p=>p.score+' 💥',extra:p=>{const s=S2();if(!s)return '';const q=s.players[1-s.players.indexOf(p)];return q?q.fleet.filter(f=>f.hit.every(Boolean)).length+' von 4 versenkt':'';},
 draw(t,dt){
  const g=K.g,{W,H}=K,s=S2(),u=U(),{cx,cy,R}=bsGeo(),shooter=s.done?(s.winners[0]??0):s.turn,p=s.players[shooter],q=s.players[1-shooter],v=vis('bs',()=>({fade:0,lastTurn:-1}));
  K.blit(K.layer('bs-bg',seaChart));
  if(v.lastTurn!==shooter){v.fade=1;v.lastTurn=shooter;}v.fade=Math.max(0,v.fade-dt*2);
  // Radar-Schwenk
  const a=t/1400%TAU;g.save();g.beginPath();g.arc(cx,cy,R*.95,0,TAU);g.clip();g.globalCompositeOperation='lighter';
  const sw=g.createRadialGradient(cx,cy,0,cx,cy,R);sw.addColorStop(0,'rgba(90,255,160,.18)');sw.addColorStop(1,'rgba(90,255,160,0)');g.fillStyle=sw;g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,R,a-.5,a);g.closePath();g.fill();
  g.strokeStyle='rgba(120,255,180,.6)';g.lineWidth=2;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*R*.95,cy+Math.sin(a)*R*.95);g.stroke();g.restore();
  // versenkte Schiffe
  q.fleet.forEach(f=>{if(f.hit.every(Boolean))drawShip(g,f,t,.85);});
  // Schüsse
  for(const [key,val] of Object.entries(p.shots)){const [n,r]=key.split(':').map(Number),[x,y]=cellCenter(n,r);
   if(val==='hit'){g.globalCompositeOperation='lighter';sprite(glow('#ff7a2a',true),x,y,u*.035*(1+.15*Math.sin(t/90+n)),.9);g.globalCompositeOperation='source-over';if(!reduce()&&Math.random()<.15)emit({kind:'smoke',x,y,vx:rnd(-.2,.2),vy:-rnd(.3,.8),life:1.4,size:u*.015,color:'#3a3a40',back:true});
    g.strokeStyle='#ff4d5e';g.lineWidth=3;g.beginPath();g.moveTo(x-u*.015,y-u*.015);g.lineTo(x+u*.015,y+u*.015);g.moveTo(x+u*.015,y-u*.015);g.lineTo(x-u*.015,y+u*.015);g.stroke();}
   else{g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2;circle(g,x,y,u*.012);g.stroke();}}
  for(const c of p.seen){const [x,y]=cellCenter(c[0],c[1]);g.globalCompositeOperation='lighter';sprite(glow('#5aff9a',true),x,y,u*.03*(1+.3*Math.sin(t/150)),.8);g.globalCompositeOperation='source-over';}
  K.drawFx(false,'back');K.drawFx(true,'back');
  // Flottenanzeige
  const fs=Math.max(12,u*.028);hud(p.name+' ▶ '+q.name+'s Flotte',10,10);
  q.fleet.forEach((f,i)=>{const sunk=f.hit.every(Boolean);for(let k=0;k<f.len;k++){g.fillStyle=sunk?'rgba(255,80,80,.35)':f.hit[k]?'#ff7a2a':'#9fb0c6';rr(g,14+i*fs*3.4+k*fs*.85,10+fs*2.4,fs*.75,fs*.6,3);g.fill();}if(sunk){g.strokeStyle='#ff4d5e';g.lineWidth=2;g.beginPath();g.moveTo(12+i*fs*3.4,10+fs*2.7);g.lineTo(14+i*fs*3.4+f.len*fs*.85,10+fs*2.7);g.stroke();}});
  if(v.fade>0){g.fillStyle=`rgba(4,18,31,${v.fade})`;g.fillRect(0,0,W,H);text(p.name+' ist am Zug',W/2,H/2,u*.06,`rgba(255,255,255,${v.fade})`);}
 },
 event(e){
  const s=S2(),{W,H}=K,u=U();
  const shell=(x,y,cb)=>{emit({kind:'beam',x1:W/2,y1:H+10,x2:x,y2:y,color:'#ffe27a',life:.25,w:u*.008});tone(900,200,.3,'sawtooth',.05);setTimeout(cb,180);};
  if(e.type==='hit'){const [x,y]=cellCenter(e.n,e.ring);shell(x,y,()=>{emit({kind:'flare',x,y,size:u*.12,color:'#ffb347',life:.4});burst(x,y,30,{kind:'glow',colors:['#fff3b0','#ff9a3a','#ff4d1a'],min:2,max:8,s0:u*.008,s1:u*.02,drag:.92,life:.8});
    burst(x,y,10,{kind:'debris',colors:['#4a5560','#7a8692'],min:2,max:6,g:.2,s0:u*.006,s1:u*.012,life:1,shrink:false});noise(.6,.45,800);tone(90,40,.4,'sine',.25);shake(e.sunk?12:5);
    pop(x,y-u*.05,e.sunk?'VERSENKT! +40':'TREFFER! +10',e.sunk?'#ff4d5e':'#ffb347',e.sunk?1.4:1.1);if(e.sunk)banner('🚢 SCHIFF VERSENKT!','good');});}
  if(e.type==='miss'){const [x,y]=cellCenter(e.n,e.ring);shell(x,y,()=>{burst(x,y,22,{kind:'glow',colors:['#ffffff','#bfe8ff'],min:2,max:6,up:3,g:.2,s0:u*.005,s1:u*.012,life:.9});emit({kind:'ring',x,y,r:2,grow:u*.06,w:3,color:'#bfe8ff',life:.6});noise(.4,.25,2000);
    pop(x,y-u*.05,e.near?'Knapp daneben! 🔥':'Wasser','#'+(e.near?'ffd23f':'bfe8ff'),e.near?1.1:.85);});}
  if(e.type==='radar'){if(e.cell){const [x,y]=cellCenter(e.cell[0],e.cell[1]);emit({kind:'ring',x,y,r:2,grow:u*.12,w:4,color:'#5aff9a',life:.8});for(let i=0;i<3;i++)tone(1400,1400,.08,'sine',.07,i*.15);pop(x,y-u*.05,'📡 Radar: '+e.cell[0]+' '+['','S','D','T'][e.cell[1]],'#5aff9a',1.1);}else pop(W/2,H/2,'📡 nichts gefunden','#9fb0c6');}
  if(e.type==='water'){pop(W/2,H*.85,'Wasser …','#bfe8ff',.85);tone(300,150,.2,'sine',.05);}
  if(e.type==='again'){pop(W/2,H*.85,'Da war schon ein Schuss','#9fb0c6',.85);}
  if(e.type==='fleetdown'){confetti(W/2,H*.4,140);banner('⚓ FLOTTE VERSENKT!','good');}
  if(e.type==='turn')tone(440,660,.1,'sine',.05);
  if(e.type==='over')setTimeout(()=>endScreen('SEESCHLACHT VORBEI! ⚓','good'),800);
 }
});
})();

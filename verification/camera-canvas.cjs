const assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
require('../phone-camera-core.js');require('../phone-camera-tracking.js');
const document={createElement:()=>createCanvas(1,1)},window=globalThis;
 const c=window.dartPhoneCore,t=window.dartPhoneTracking,w=640,h=480;
 const make=()=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};const board=make(),g=board.getContext('2d');g.fillStyle='#333';g.fillRect(0,0,w,h);
 for(let i=0;i<20;i++){const a=(i-.5)*Math.PI/10-Math.PI/2,b=a+Math.PI/10;for(const [r,color]of [[180,i%2?'#ddd':'#252525'],[171,i%2?'#1c7935':'#b22328'],[162,i%2?'#ddd':'#252525'],[113,i%2?'#1c7935':'#b22328'],[104,i%2?'#ddd':'#252525']]){g.beginPath();g.moveTo(320,240);g.arc(320,240,r,a,b);g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#999';g.lineWidth=.6;g.stroke();}}
 for(const [r,color]of [[16,'#1c7935'],[7,'#b22328']]){g.beginPath();g.arc(320,240,r,0,7);g.fillStyle=color;g.fill();}
 const small=document.createElement('canvas');small.width=320;small.height=240;const sc=small.getContext('2d',{willReadFrequently:true});
 const gray=a=>{sc.drawImage(a,0,0,320,240);const d=sc.getImageData(0,0,320,240).data;return Uint8Array.from({length:320*240},(_,i)=>(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8);};
 const tr=t.create(gray(board),320,240,(x,y)=>Math.hypot(x-160,y-120)<98);
 const cal=c.calibration([[320,60],[500,240],[320,420],[140,240]],w,h);const read=a=>{const z=make(),zc=z.getContext('2d');zc.filter='blur(0.8px)';zc.drawImage(a,0,0);return c.grayscale(zc.getImageData(0,0,w,h).data,cal.indices);};const ref=read(board),out=[];
 for(const [dx,dy,angle,dart]of [[.6,.4,0],[2.4,-1.6,.003],[4,2,.008],[4,2,.008,true]]){const moved=make(),mc=moved.getContext('2d');mc.translate(dx,dy);mc.rotate(angle);mc.drawImage(board,0,0);if(dart){mc.fillStyle='#26a8ef';mc.fillRect(300,160,6,80);}const r=tr.track(gray(moved));if(!r.ok){out.push(r);continue;}const m=r.pose,cc=m.c??-m.b,dd=m.d??m.a,det=m.a*dd-m.b*cc,aligned=make(),ac=aligned.getContext('2d');ac.setTransform(dd/det,-m.b/det,-cc/det,m.a/det,(-dd*m.x+cc*m.y)*2/det,(m.b*m.x-m.a*m.y)*2/det);ac.drawImage(moved,0,0);out.push({ok:true,dart:!!dart,pose:r.pose,area:c.difference(read(aligned),ref,cal.indices,12,false,true,true).area,error:r.error});}
console.log(out);assert(out.every(r=>r.ok&&(r.dart?r.area>=25:r.area<25)),'Wobble must not become foreground or block the empty-board test');
console.log('PASS canvas resampling with translation and rotation: no false foreground');

'use strict';
const assert=require('node:assert/strict');
require('../phone-camera-tracking.js');require('../phone-camera-core.js');
const t=global.dartPhoneTracking,w=320,h=240;
const bg=Uint8Array.from({length:w*h},(_,i)=>{const x=i%w,y=Math.floor(i/w);return Math.round(120+35*Math.sin(x*.24+y*.12)+30*Math.cos(y*.31-x*.09)+25*Math.sin(x*.38)*Math.cos(y*.27));});
const inside=(x,y)=>Math.hypot((x-160)/1.1,y-120)<105;
function warp(m,dart=false){const c=m.c??-m.b,e=m.d??m.a,d=m.a*e-m.b*c;return Uint8Array.from(bg,(_,i)=>{const u=i%w-m.x,v=Math.floor(i/w)-m.y,x=(e*u-c*v)/d,y=(-m.b*u+m.a*v)/d;if(dart&&x>155&&x<159&&y>65&&y<110)return 245;return Math.round(t.sample(bg,w,h,x,y)||0);});}
let count=0;function test(name,fn){fn();console.log('PASS '+name);count++;}
const tracker=t.create(bg,w,h,inside);
function verify(m,dart=false){const r=tracker.track(warp(m,dart));assert(r.ok,JSON.stringify(r));for(const p of [[100,80],[210,160],[160,120]]){const actual=t.map(r.pose,...p),expected=t.map(m,...p);assert(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<.45,JSON.stringify({actual,expected}));}return r;}
test('subpixel translation is recovered',()=>verify({a:1,b:0,x:2.4,y:-1.7}));
test('rotation and slight zoom with a newly arrived dart',()=>verify({a:1.012*Math.cos(.018),b:1.012*Math.sin(.018),x:1,y:-2},true));
test('long sequence remains anchored without cumulative drift',()=>{for(let i=0;i<40;i++)verify({a:1,b:0,x:Math.sin(i*.4)*3,y:Math.cos(i*.4)*2},i%2===0);verify({a:1,b:0,x:0,y:0});});
test('small shear and anisotropic zoom are tracked',()=>verify({a:1.014,b:.008,c:.012,d:.993,x:-2,y:-.4},true));
test('large occlusion is rejected and original board reacquired',()=>{assert.equal(tracker.track(new Uint8Array(w*h).fill(90)).ok,false);verify({a:1,b:0,x:1,y:1});});
test('textureless reference cannot enable scoring',()=>assert.equal(t.create(new Uint8Array(w*h).fill(100),w,h,inside).track(bg).ok,false));
test('large camera jump is rejected',()=>assert.equal(tracker.track(warp({a:1,b:0,x:65,y:40})).ok,false));
test('automatic colored-ring calibration returns outer double ring',()=>{
 const W=480,H=400,rgba=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(x-240)/170,dy=(y-200)/150,r=Math.hypot(dx,dy),i=(y*W+x)*4;if((r>.953&&r<1)||(r>.582&&r<.629)||r<.094){const red=Math.floor((Math.atan2(dx,-dy)+Math.PI)*10/Math.PI)%2===0;rgba[i]=red?180:20;rgba[i+1]=red?25:130;rgba[i+2]=20;}rgba[i+3]=255;}
 const pts=t.autoPoints(rgba,W,H);const target=[[240,50],[410,200],[240,350],[70,200]];pts.forEach((p,i)=>assert(Math.hypot(p[0]-target[i][0],p[1]-target[i][1])<4,JSON.stringify(pts)));global.dartPhoneCore.calibration(pts,W,H);
});
test('automatic calibration rejects plain image',()=>assert.throws(()=>t.autoPoints(new Uint8ClampedArray(480*400*4),480,400)));
console.log(`${count} tracking tests passed. Synthetic only; physical camera validation pending.`);

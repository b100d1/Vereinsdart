'use strict';
// Colour-aware difference and shadow handling (0.56). Synthetic RGB fixtures only.
const assert=require('node:assert/strict');
require('../phone-camera-core.js');
const core=global.dartPhoneCore,S=core.size,n=S*S,indices=new Int32Array(n).fill(0);
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}

// RGBA canvas helpers on the rectified grid.
const image=(rgb)=>{const a=new Uint8ClampedArray(n*4);for(let i=0;i<n;i++){a[i*4]=rgb[0];a[i*4+1]=rgb[1];a[i*4+2]=rgb[2];a[i*4+3]=255;}return a;};
const paint=(img,fn,rgb)=>{const a=img.slice();for(let y=0;y<S;y++)for(let x=0;x<S;x++)if(fn(x,y)){const i=(y*S+x)*4;const c=typeof rgb==='function'?rgb(a[i],a[i+1],a[i+2]):rgb;a[i]=c[0];a[i+1]=c[1];a[i+2]=c[2];}return a;};
const rect=(x0,y0,w,h)=>(x,y)=>x>=x0&&x<x0+w&&y>=y0&&y<y0+h;
// A thin segment from (x0,y0) to (x1,y1) of half-width hw.
const seg=(x0,y0,x1,y1,hw)=>(x,y)=>{const dx=x1-x0,dy=y1-y0,t=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-x0-t*dx,y-y0-t*dy)<=hw;};
const darken=k=>(r,g,b)=>[r*k,g*k,b*k];
const frame=img=>core.colorFrame(img);
const color={threshold:core.chromaThreshold(0)};
const diff=(f,ref,c=color)=>core.difference(f,ref,indices,core.threshold(null,0),true,true,true,c);

// Board: a green ring band and a cream segment; red flight has the green's luminance.
const GREEN=[30,130,60], RED=[200,30,30], CREAM=[225,215,185];
const lum=([r,g,b])=>(r*77+g*150+b*29)>>8;

test('fixture: red flight and green ring differ by less than the luminance threshold',()=>{
  assert(Math.abs(lum(GREEN)-lum(RED))<core.threshold(null,0));
});

test('equal-brightness red flight on green is found only with colour',()=>{
  const board=image(GREEN);
  const after=paint(board,rect(170,120,16,40),RED);
  const lumOnly=core.difference(frame(after),frame(board),indices,core.threshold(null,0),true,true,true);
  assert(lumOnly.area<25,'luminance alone misses it: '+lumOnly.area);
  const withColor=diff(frame(after),frame(board));
  assert(withColor.area>=16*40*.8,'colour finds it: '+withColor.area);
  assert.equal(withColor.shadow,0);
});

test('global white-balance shift is compensated, not foreground',()=>{
  const board=paint(image(CREAM),rect(0,0,S,S/2),GREEN);
  const warm=paint(board,()=>true,(r,g,b)=>[Math.min(255,r*1.08),g,b*.9]);
  const d=diff(frame(warm),frame(board));
  assert(d.area<25,'area '+d.area);
});

test('uniform darkening (exposure) is still compensated with colour on',()=>{
  const board=image(CREAM);
  const d=diff(frame(paint(board,()=>true,darken(.85))),frame(board));
  assert(d.area<25,'area '+d.area);
});

test('dark shaft on a cream segment is a dart, not a shadow',()=>{
  const board=image(CREAM);
  const after=paint(board,seg(150,90,210,190,3),[40,38,36]);
  const d=diff(frame(after),frame(board));
  assert(d.area>200);
  assert(d.shadow<d.area*.05,'shadow '+d.shadow+' of '+d.area);
  assert(core.component(d.mask));
});

test('a separate soft shadow is no longer taken for the dart',()=>{
  const board=image(CREAM);
  let after=paint(board,seg(120,100,170,200,3),[40,38,36]);
  after=paint(after,seg(220,100,270,200,8),darken(.7));
  const lumOnly=core.difference(frame(after),frame(board),indices,core.threshold(null,0),true,true,true);
  const old=core.component(lumOnly.mask);
  assert(!old||Math.min(...old.ends.map(e=>e[0]))>200,'without colour the shadow is rejected or taken for the dart');
  const d=diff(frame(after),frame(board));
  assert(d.shadow>500);
  const c=core.component(d.mask);
  assert(c,'dart found next to its shadow');
  const xs=c.ends.map(e=>e[0]);
  assert(Math.max(...xs)<180,'dart, not shadow: '+xs);
});

test('a shadow attached at the tip does not bend the axis',()=>{
  const board=image(CREAM);
  // Dart from tip (190,200) up to (150,90); its shadow leaves the same tip to the right.
  let after=paint(board,seg(190,200,260,110,6),darken(.68));
  after=paint(after,seg(190,200,150,90,3),[40,38,36]);
  const d=diff(frame(after),frame(board));
  const c=core.component(d.mask);
  assert(c,'candidate found');
  const tip=c.ends.reduce((a,b)=>(Math.hypot(a[0]-190,a[1]-200)<Math.hypot(b[0]-190,b[1]-200)?a:b));
  const tail=c.ends.find(e=>e!==tip);
  assert(Math.hypot(tip[0]-190,tip[1]-200)<5,'tip at impact: '+tip);
  assert(Math.hypot(tail[0]-150,tail[1]-90)<6,'other end on the dart, not the shadow: '+tail);
  const angle=Math.atan2(tail[1]-tip[1],tail[0]-tip[0])*180/Math.PI,truth=Math.atan2(-110,-40)*180/Math.PI;
  assert(Math.abs(angle-truth)<4,'axis '+angle.toFixed(1)+' vs '+truth.toFixed(1));
});

test('without colour data the pipeline behaves exactly as before',()=>{
  const board=new Uint8Array(n).fill(100),after=board.slice();
  for(let y=80;y<160;y++)for(let x=180;x<187;x++)after[y*S+x]=180;
  const a=core.difference(after,board,indices,12,true,true,true);
  const b=core.difference(after,board,indices,12,true,true,true,color);
  assert.equal(a.area,b.area);assert.deepEqual(a.mask,b.mask);assert.equal(b.shadow,0);
});

test('reference median carries chroma and measures chroma noise',()=>{
  const base=image(CREAM),frames=[0,1,2,3,4,5,6].map(i=>frame(paint(base,(x,y)=>(x+y+i)%5===0,(r,g,b)=>[r+6,g,b-6])));
  const ref=core.reference(frames,indices);
  assert(ref.frame.chroma&&ref.frame.chroma.length===2*n);
  assert(ref.chromaNoise>0&&ref.chromaNoise<10,'noise '+ref.chromaNoise);
  assert(core.chromaThreshold(ref.chromaNoise)>=core.chromaThreshold(0));
});

console.log(passed+' colour/shadow tests passed. Synthetic fixtures; no physical-camera accuracy claim.');

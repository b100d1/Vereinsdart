'use strict';
// Camera settings lock and setup check (0.57). Mock tracks only; no physical camera.
const assert=require('node:assert/strict');
require('../phone-camera-core.js');
require('../phone-camera-settings.js');
const core=global.dartPhoneCore,S=global.dartCameraSettings;
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}

function mockTrack(caps,settings,{failOn=null}={}){
  const applied=[];
  return {applied,getCapabilities:()=>caps,getSettings:()=>settings,
    applyConstraints:async c=>{const k=Object.keys(c.advanced[0])[0];if(k===failOn)throw Error('OverconstrainedError');applied.push(c.advanced[0]);}};
}
const android={exposureMode:['continuous','manual'],exposureTime:{min:1,max:5000},iso:{min:50,max:3200},
  whiteBalanceMode:['continuous','manual'],colorTemperature:{min:2850,max:7000},focusMode:['continuous','manual','single-shot'],focusDistance:{min:0,max:10}};
const androidNow={exposureMode:'continuous',exposureTime:166,iso:400,whiteBalanceMode:'continuous',colorTemperature:4600,focusMode:'continuous',focusDistance:2.1};

(async()=>{
await test('Android-style camera: exposure, white balance and focus held at current values',async()=>{
  const t=mockTrack(android,androidNow),state=await S.lock(t);
  assert.deepEqual(state.locked,['Belichtung','Weißabgleich','Fokus']);
  assert.deepEqual(t.applied,[{exposureMode:'manual',exposureTime:166,iso:400},{whiteBalanceMode:'manual',colorTemperature:4600},{focusMode:'manual',focusDistance:2.1}]);
  await S.unlock(t,state);
  assert.deepEqual(t.applied.slice(3),[{exposureMode:'continuous'},{whiteBalanceMode:'continuous'},{focusMode:'continuous'}]);
});
await test('iPhone-style camera without capabilities: nothing changed, reported as not lockable',async()=>{
  const t=mockTrack({},{}),state=await S.lock(t);
  assert.deepEqual(state.locked,[]);assert.equal(t.applied.length,0);
  const r=S.setupReport({locked:state.locked});
  assert.equal(r[0].ok,null);assert.match(r[0].text,/erlaubt kein Fixieren/);
});
await test('no manual switch without a value to hold, and a refused constraint is skipped',async()=>{
  const t=mockTrack(android,{...androidNow,colorTemperature:undefined},{failOn:'focusMode'}),state=await S.lock(t);
  assert.deepEqual(state.locked,['Belichtung']);
  assert(!t.applied.some(c=>c.whiteBalanceMode==='manual'));
});
await test('missing track or old browser is harmless',async()=>{
  assert.deepEqual((await S.lock(null)).locked,[]);
  await S.unlock(null,{restore:['exposureMode']});
});

await test('board geometry: frontal board, oblique board, small board',()=>{
  const frontal=core.calibration([[480,60],[780,360],[480,660],[180,360]],960,720);
  const g=S.boardGeometry(frontal.project,1);
  assert(Math.abs(g.aspect-1)<.03,'aspect '+g.aspect);
  assert(Math.abs(g.pxPerMm-300/170)<.1,'px/mm '+g.pxPerMm);
  assert(Math.abs(S.boardGeometry(frontal.project,1.5).pxPerMm-1.5*300/170)<.15,'camera scale applied');
  const oblique=core.calibration([[480,250],[780,360],[480,450],[180,360]],960,720);
  assert(S.boardGeometry(oblique.project,1).aspect<.4);
});
await test('board light: median brightness and clipped share inside the board only',()=>{
  const n=384*384,frame=new Uint8Array(n).fill(120),ind=new Int32Array(n);
  for(let i=0;i<n;i++){const x=i%384-192,y=(i/384|0)-192;if(Math.hypot(x,y)>151)frame[i]=255;}
  const l=S.boardLight(frame,ind);
  assert.equal(l.brightness,120);assert.equal(l.clipped,0);
});
await test('setup report gives concrete advice per problem and passes a good setup',()=>{
  const good=S.setupReport({pxPerMm:2.6,aspect:.8,brightness:130,clipped:0,noise:3,shadowShare:.1,samples:6,locked:['Belichtung']});
  assert(good.every(i=>i.ok===true),JSON.stringify(good));
  const bad=S.setupReport({pxPerMm:1.2,aspect:.4,brightness:40,clipped:0,noise:12,shadowShare:.5,samples:6});
  const text=bad.map(i=>i.text).join(' | ');
  assert.equal(bad.filter(i=>i.ok===false).length,5,text);
  for(const word of [/näher/,/Blickwinkel/,/dunkel/,/rauscht/,/Schatten/])assert.match(text,word);
  assert.equal(S.setupReport({shadowShare:.9,samples:2}).length,0,'too few darts for a shadow verdict');
  assert.match(S.setupReport({brightness:150,clipped:.05})[0].text,/überstrahlt/);
});
await test('zoom: range read from the camera, value clamped to its steps, refused zoom reported',async()=>{
  const caps={zoom:{min:1,max:5,step:0.1}};let set={zoom:1};
  const t={getCapabilities:()=>caps,getSettings:()=>set,applyConstraints:async c=>{set={zoom:c.advanced[0].zoom};}};
  assert.deepEqual(S.zoomRange(t),{min:1,max:5,step:0.1,value:1});
  assert.equal(await S.setZoom(t,1.83),1.8);assert.equal(set.zoom,1.8,"camera gets the rounded value");
  assert.equal(await S.setZoom(t,9),5,'clamped to max');
  assert.equal(await S.setZoom(t,0.2),1,'clamped to min');
  const refused={...t,applyConstraints:async()=>{throw Error('OverconstrainedError');}};
  assert.equal(await S.setZoom(refused,2),null);
});
await test('zoom: no capability (iPhone, old browser) means no slider and no change',async()=>{
  assert.equal(S.zoomRange(mockTrack({},{})),null);assert.equal(S.zoomRange(null),null);
  assert.equal(S.zoomRange(mockTrack({zoom:{min:1,max:1}},{})),null,'fixed zoom is not a range');
  assert.equal(await S.setZoom(mockTrack({},{}),2),null);
});
await test('setup check suggests zoom when the board is small and zoom is available',async()=>{
  assert.match(S.setupReport({pxPerMm:1.2,zoomRoom:true})[0].text,/Zoom erhöhen/);
  assert.doesNotMatch(S.setupReport({pxPerMm:1.2,zoomRoom:false})[0].text,/Zoom erhöhen/);
});
console.log(passed+' camera settings tests passed. Mock tracks; real-phone behaviour depends on the browser.');
})().catch(e=>{console.error(e);process.exit(1);});

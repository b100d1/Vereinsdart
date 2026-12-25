'use strict';
// Self-tuning from player corrections (0.56). Synthetic geometry only.
const assert=require('node:assert/strict');
require('../phone-camera-core.js');
const core=global.dartPhoneCore;
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}

const C=192,PX=151/170;
// A board point at radius r (mm) in sector index k (0 = 20 at the top, clockwise).
const at=(mm,k,jitter=0)=>{const a=(k+jitter)*Math.PI/10,r=mm*PX;return [C+r*Math.sin(a),C-r*Math.cos(a)];};
// The camera sees each dart's tip `short` px back along the dart (toward its tail),
// as a phone below the board does. The tail points from the impact toward the camera.
function dartAt(truth,short=8,tailDir=[0.2,1]){
  const l=Math.hypot(...tailDir),u=[tailDir[0]/l,tailDir[1]/l];
  const tip=[truth[0]+short*u[0],truth[1]+short*u[1]],tail=[tip[0]+70*u[0],tip[1]+70*u[1]];
  return {ends:[tip,tail],labels:[core.field(...tip),core.field(...tail)],feature:[0,0,0,0,0],tipIndex:0};
}
const model=core.newModel();
const predictWith=(cand,adapt,shared=null)=>core.predict(cand,model,null,adapt?core.adaptOffset(adapt,shared):null);
const trebles=[0,3,7,11,15,18].map(k=>at(103,k,.1));

test('without learning, an 8 px short tip reads the single below the treble',()=>{
  const p=predictWith(dartAt(at(103,0)),null);
  assert.equal(core.field(...at(103,0)),'T20');
  assert.equal(p.suggestion,'S20');
});

test('no offset keeps the old behaviour exactly',()=>{
  const cand=dartAt(at(60,4));
  const a=core.predict(cand,model,null),b=core.predict(cand,model,null,{along:0,perp:0});
  assert.deepEqual(a,b);assert.deepEqual(a.position,cand.ends[0]);
});

test('tapped tips teach the systematic offset; the next treble is read right',()=>{
  const adapt=core.newAdapt();
  for(const truth of trebles){const c=dartAt(truth);assert(core.adaptTip(adapt,c,0,truth));}
  const off=core.adaptOffset(adapt,null);
  assert(Math.abs(off.along-(-8)*6/10)<.3,'shrunk toward 0 with 6 samples: '+off.along);
  for(let i=0;i<10;i++)core.adaptTip(adapt,dartAt(trebles[i%6]),0,trebles[i%6]);
  assert(Math.abs(core.adaptOffset(adapt,null).along+8)<1.6);
  const next=dartAt(at(103,9,.05));
  assert.equal(predictWith(next,adapt).suggestion,'T'+[20,1,18,4,13,6,10,15,2,17][9]);
});

test('field corrections alone move the offset until the field reads right',()=>{
  const adapt=core.newAdapt();
  let fixes=0;
  for(let round=0;round<4;round++)for(const truth of trebles){
    const cand=dartAt(truth),off=core.adaptOffset(adapt,null),p=core.predict(cand,model,null,off);
    const real=core.field(...truth);
    if(p.suggestion!==real){fixes++;assert(core.adaptField(adapt,cand,0,real,off));}
  }
  assert(fixes>0);
  const p=predictWith(dartAt(at(103,12,.08)),adapt);
  assert.equal(p.suggestion,'T7',JSON.stringify(core.adaptOffset(adapt,null)));
});

test('a correction that is already explained or ambiguous teaches nothing',()=>{
  const adapt=core.newAdapt(),cand=dartAt(at(60,0),0);
  assert.equal(core.adaptField(adapt,cand,0,'S20',{along:0,perp:0}),false);
  assert.equal(core.adaptField(adapt,cand,0,'D3',{along:0,perp:0}),false,'unreachable field');
  assert.equal(core.adaptField(adapt,cand,0,'MISS',{along:0,perp:0}),false);
  assert.equal(adapt.along.length,0);
});

test('one wild tap does not move the median',()=>{
  const adapt=core.newAdapt();
  for(const t of trebles)core.adaptTip(adapt,dartAt(t),0,t);
  const before=core.adaptOffset(adapt,null).along;
  const t=at(103,5),c=dartAt(t);
  core.adaptTip(adapt,c,0,[t[0],t[1]-20]);
  assert(Math.abs(core.adaptOffset(adapt,null).along-before)<.8);
  assert.equal(core.adaptTip(adapt,c,0,[t[0]+40,t[1]]),false,'beyond limits rejected');
});

test('history is bounded to the last 40 samples',()=>{
  const adapt=core.newAdapt();
  for(let i=0;i<60;i++)core.adaptTip(adapt,dartAt(trebles[i%6]),0,trebles[i%6]);
  assert.equal(adapt.along.length,40);assert(core.validAdapt(adapt));
});

test('shared prior from at least 3 devices starts a new device; own data takes over',()=>{
  const fresh=core.newAdapt();
  assert.equal(core.adaptOffset(fresh,{along:-8,perp:0,users:2}).along,0,'too few devices');
  assert.equal(core.adaptOffset(fresh,{along:-8,perp:0,users:5}).along,-8);
  assert.equal(predictWith(dartAt(at(103,0)),fresh,{along:-8,perp:0,users:5}).suggestion,'T20');
  const own=core.newAdapt();
  for(let i=0;i<40;i++)core.adaptTip(own,dartAt(trebles[i%6],2),0,trebles[i%6]);
  assert(Math.abs(core.adaptOffset(own,{along:-8,perp:0,users:5}).along+2)<.8,'own camera dominates');
});

test('missed darts make detection more sensitive, false ones more robust, bounded',()=>{
  const adapt=core.newAdapt(),base=core.threshold(null,4);
  core.adaptVisit(adapt,{missed:1});core.adaptVisit(adapt,{missed:1});core.adaptVisit(adapt,{missed:1});
  assert.equal(core.adaptBias(adapt),-3);
  assert.equal(core.threshold(null,4,'normal',core.adaptBias(adapt)),base-3);
  for(let i=0;i<10;i++)core.adaptVisit(adapt,{falsePositives:1});
  assert.equal(core.adaptBias(adapt),5);
  assert(core.chromaThreshold(0,'normal',5)>core.chromaThreshold(0));
  for(let i=0;i<200;i++)core.adaptVisit(adapt);
  assert.equal(core.adaptBias(adapt),0,'old events fade');
  assert.equal(adapt.visits,213);
});

test('stored state is validated before use',()=>{
  assert(core.validAdapt(core.newAdapt()));
  assert(!core.validAdapt(null));
  assert(!core.validAdapt({...core.newAdapt(),along:[NaN]}));
  assert(!core.validAdapt({...core.newAdapt(),bias:99}));
  assert(!core.validAdapt({...core.newAdapt(),version:2}));
});

console.log(passed+' self-tuning tests passed. Synthetic geometry; no physical-camera accuracy claim.');

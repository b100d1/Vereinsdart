'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
require('../phone-camera-core.js');
const core=global.dartPhoneCore,n=core.size**2,indices=new Int32Array(n).fill(0);
const empty=new Uint8Array(n).fill(100);
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function dart(frame,x=180,y=80,w=7,h=80,value=180){const f=frame.slice();for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)f[j*384+i]=value;return f;}
function noisy(frame,offset=0){const f=frame.slice();for(let y=20;y<360;y+=11)for(let x=20+offset;x<360;x+=11)f[y*384+x]=230;return f;}
function diff(frame,ref=empty,t=12){return core.difference(frame,ref,indices,t,true,true);}
const source=fs.readFileSync(path.join(__dirname,'../phone-camera.js'),'utf8');
const analyze=source.slice(source.indexOf('  function analyze() {'),source.indexOf('  function receiveModel('));
const addDart=source.slice(source.indexOf('  function addDart('),source.indexOf('  function analyze() {'));
function harness(background=empty){
 const dom={},ctx={core,document:{hidden:false},clock:1000,Math,session:true,booking:false,failed:false,pause:false,
 empty:background,previous:background,acceptedFrame:background,revision:1,currentRevision:()=>1,settling:0,
 video:{readyState:4,videoWidth:960,videoHeight:540,currentTime:0},canvas:{width:960,height:540},calibration:{indices},
 model:core.newModel(),shared:null,adapt:core.newAdapt(),sharedAdapt:null,shadowStats:{sum:0,n:0},renderSetup:()=>{},takeSample:()=>null,snapshot:()=>{},emptyCanvas:{},beforeCanvas:{},stable:0,clearFrames:0,baselineArea:0,occupied:false,removed:false,darts:[],
 referenceFrames:null,noise:0,chromaNoise:0,stableAnchor:null,pendingCandidate:null,manualSync:false,lastVideoTime:-1,lastVideoAt:0,sensitivity:'normal',
 tipEdit:-1,trackingState:{ok:false,reason:'test'},stabilized:{hidden:false},marks:{clearRect:()=>{}},overlay:{width:960,height:540},localMode:null,scoringReady:()=>true,capture:()=>ctx.frame,update:()=>{},message:t=>ctx.messageText=t,
 $:id=>dom[id]||(dom[id]={textContent:'',hidden:false}),drawDifference:()=>{},setCalibrated:()=>{},renderDarts:()=>{},
 caller:{hit:()=>{}},book:()=>{if(ctx.removed&&ctx.canBook())ctx.booked=(ctx.booked||0)+1;}};
 ctx.Date={now:()=>ctx.clock};ctx.canBook=()=>core.canBook(ctx.darts,501);
 vm.createContext(ctx);vm.runInContext(addDart+analyze,ctx);
 ctx.feed=(frame,count=10,withNoise=true)=>{for(let i=0;i<count;i++){ctx.clock+=165;ctx.video.currentTime+=.165;ctx.frame=withNoise?noisy(frame,i%2):frame;ctx.analyze();}};
 return ctx;
}
test('isolated sensor noise is removed; the raw path sees it',()=>{assert(core.difference(noisy(empty),empty,indices,12).area>43);assert.equal(diff(noisy(empty)).area,0);});
test('uniform exposure offset is compensated',()=>assert.equal(diff(new Uint8Array(n).fill(125)).area,0));
test('median reference rejects a transient pixel, measures noise',()=>{const f=empty.slice();f[700]=255;const ref=core.reference([empty,f,empty,empty,empty,empty,empty],indices);assert.equal(ref.frame[700],100);assert.equal(ref.noise,0);});
test('learned bright darts do not raise detection threshold',()=>{assert.equal(core.threshold({...core.newModel(),contrast:95}),core.threshold(core.newModel()));assert(core.threshold(null,0,'sensitive')<core.threshold(null,0));});
test('component leaves the diagnostic mask intact',()=>{const d=diff(dart(empty));const before=d.mask.slice();assert(core.component(d.mask));assert.deepEqual(d.mask,before);});
test('large elongated dart is supported, broad hand is rejected',()=>{assert(core.component(diff(dart(empty,160,80,20,100)).mask));assert.equal(core.component(diff(dart(empty,90,70,100,100)).mask),null);});
test('two separate large objects are ambiguous',()=>assert.equal(core.component(diff(dart(dart(empty),250,80)).mask),null));
test('calibration maps anchors and inverse under perspective',()=>{const pts=[[235,25],[420,170],[265,360],[30,180]];const c=core.calibration(pts,480,384);core.anchors.forEach(([x,y],i)=>{const q=c.project(x,y);assert(Math.hypot(q[0]-pts[i][0],q[1]-pts[i][1])<1e-6);const p=c.unproject(...q);assert(Math.hypot(p[0]-x,p[1]-y)<1e-6);});});
test('invalid calibration points are rejected',()=>{assert.throws(()=>core.calibration([[0,0],[0,0],[0,0],[0,0]],384,384));assert.throws(()=>core.calibration([[NaN,1]],384,384));});
test('board scoring: all single, triple and double sectors plus bulls and miss',()=>{const sectors=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];sectors.forEach((v,i)=>{for(const [r,p] of [[65,'S'],[103,'T'],[166,'D']])assert.equal(core.field(192+r*151/170*Math.sin(i*Math.PI/10),192-r*151/170*Math.cos(i*Math.PI/10)),p+v);});assert.equal(core.field(192,192),'BULL');assert.equal(core.field(201,192),'25');assert.equal(core.field(383,192),'MISS');});
test('seven distinct calm frames are required for initial reference',()=>{const c=harness();c.empty=c.acceptedFrame=c.previous=null;c.referenceFrames=[];c.feed(empty,6);assert.equal(c.empty,null);c.feed(empty,1);assert(c.empty);assert.equal(c.referenceFrames,null);assert.equal(c.darts.length,0);});
test('movement interrupts initial reference acquisition',()=>{const c=harness();c.empty=null;c.referenceFrames=[];c.feed(empty,5,false);c.feed(dart(empty),1,false);assert.equal(c.referenceFrames.length,1);assert.equal(c.empty,null);});
test('frozen camera frames do not count toward reference',()=>{const c=harness();c.empty=null;c.referenceFrames=[];c.feed(empty,1,false);for(let i=0;i<20;i++){c.clock+=165;c.analyze();}assert.equal(c.referenceFrames.length,1);assert.match(c.$('phone-camera-diagnostic').textContent,/Kein neues/);});
test('three arrivals; stationary darts are not duplicated; correction before booking',()=>{const c=harness();c.feed(empty);let f=empty;for(const [x,y] of [[180,80],[220,95],[140,100]]){f=dart(f,x,y);c.feed(f);assert.equal(c.darts.length,[[180,80],[220,95],[140,100]].findIndex(p=>p[0]===x)+1);const count=c.darts.length;c.feed(f);assert.equal(c.darts.length,count);}assert(c.darts.every(d=>d.candidate));c.darts.forEach(d=>{d.label='';});c.feed(empty);assert.equal(c.removed,true);assert.equal(c.booked,undefined);c.darts.forEach(d=>{d.label='S20';d.checked=true;});c.analyze();c.book();assert(c.booked>0);});
test('single transient frame cannot become a dart',()=>{const c=harness();c.feed(empty);c.feed(dart(empty),1);c.feed(empty);assert.equal(c.darts.length,0);});
test('frozen image cannot complete a pending detection',()=>{const c=harness();c.feed(dart(empty),4,false);assert.equal(c.darts.length,0);for(let i=0;i<10;i++){c.clock+=165;c.analyze();}assert.equal(c.darts.length,0);});
test('low contrast dart detected with sensitive setting',()=>{const c=harness();c.sensitivity='sensitive';c.feed(dart(empty,180,80,7,80,110));assert.equal(c.darts.length,1);});
test('overlapping dart with unchanged foreground area can be detected',()=>{const c=harness();let f=dart(empty);c.feed(f);assert.equal(c.darts.length,1);f=dart(f,181,85,5,65,35);c.feed(f);assert.equal(c.darts.length,2);});
test('partial removal does not create a new dart',()=>{const c=harness();const a=dart(empty),both=dart(a,220,95);c.feed(a);c.feed(both);assert.equal(c.darts.length,2);c.feed(a);assert.equal(c.darts.length,2);assert.equal(c.removed,false);});
test('manual supplement absorbs the visible dart without duplicate',()=>{const c=harness();c.darts.push({label:'S20',checked:true});c.manualSync=true;c.feed(dart(empty));assert.equal(c.darts.length,1);assert.equal(c.manualSync,false);c.feed(dart(dart(empty),220,95));assert.equal(c.darts.length,2);});
test('large occlusion is not a dart or empty-board confirmation',()=>{const c=harness();c.feed(dart(empty));const before=c.darts.length;c.feed(dart(empty,90,70,150,190));assert.equal(c.darts.length,before);assert.equal(c.removed,false);});
test('camera aspect change pauses instead of scoring',()=>{const c=harness();c.video.videoWidth=540;c.video.videoHeight=960;c.feed(dart(empty));assert.equal(c.pause,true);assert.equal(c.darts.length,0);});
test('external score revision with pending darts pauses',()=>{const c=harness();c.feed(dart(empty));c.currentRevision=()=>2;c.feed(empty);assert.equal(c.pause,true);assert.equal(c.booked,undefined);});
test('hidden page does not detect or confirm',()=>{const c=harness();c.document.hidden=true;c.feed(dart(empty));assert.equal(c.darts.length,0);});
test('background is not silently replaced by an unrecognized faint shape',()=>{const c=harness();const faint=dart(empty,100,100,3,4,180);c.feed(faint,30,false);assert.strictEqual(c.empty,empty);});
test('textured board, brightness shift, thin connected shaft',()=>{const bg=Uint8Array.from(empty,(_,i)=>50+((Math.floor(i/384/12)+Math.floor(i%384/12))%2)*90);const c=harness(bg);const f=bg.slice();for(let y=70;y<145;y++)for(let x=180;x<183;x++)f[y*384+x]=220;for(let i=0;i<n;i++)f[i]=Math.min(255,f[i]+10);c.feed(f);assert.equal(c.darts.length,1);});
test('learning ignores invalid contrast and unverified direction',()=>{const m=core.newModel(),candidate=core.component(diff(dart(empty)).mask);core.learn(m,{candidate,label:candidate.labels[0],checked:false,contrast:NaN});assert.equal(m.trained,0);assert(Number.isFinite(m.contrast));});
test('lost tracking cannot confirm removal; recovery preserves existing darts',()=>{const c=harness();c.feed(dart(empty));const n=c.darts.length;c.feed(null,10,false);assert.equal(c.darts.length,n);assert.equal(c.booked,undefined);assert.equal(c.removed,false);assert.equal(c.clearFrames,0);c.feed(dart(empty));assert.equal(c.darts.length,n);});
const manualHandler=source.slice(source.indexOf("  $('phone-camera-clear').onclick="),source.indexOf('  function beginReference()'));
function manualHarness(){const c=harness();c.confirm=()=>true;c.panel={classList:{remove:()=>{}}};vm.runInContext(manualHandler,c);return c;}
test('manual empty books complete visit even if tracking is lost',()=>{const c=manualHarness();c.darts=[1,2,3].map(()=>({label:'S20'}));c.frame=null;c.$('phone-camera-clear').onclick();assert.equal(c.removed,true);assert.equal(c.booked,1);assert.equal(c.darts.length,3);});
test('manual empty preserves unresolved hits and does not submit',()=>{const c=manualHarness();c.darts=[{label:''},{label:'S20'}];c.$('phone-camera-clear').onclick();assert.equal(c.removed,true);assert.equal(c.booked,undefined);assert.equal(c.darts[1].label,'S20');});
test('cancelled manual empty and changed revision cannot submit',()=>{const c=manualHarness();c.darts=[1,2,3].map(()=>({label:'S20'}));c.confirm=()=>false;c.$('phone-camera-clear').onclick();assert.equal(c.removed,false);c.confirm=()=>true;c.currentRevision=()=>2;c.$('phone-camera-clear').onclick();assert.equal(c.removed,false);});
test('manual fresh empty reference requires valid tracking',()=>{const c=manualHarness();c.frame=null;c.$('phone-camera-clear').onclick();assert.strictEqual(c.empty,empty);const fresh=new Uint8Array(n).fill(110);c.frame=fresh;c.$('phone-camera-clear').onclick();assert.strictEqual(c.empty,fresh);});
test('tip selection freezes detection and removal',()=>{const c=harness();c.tipEdit=0;c.feed(dart(empty));assert.equal(c.darts.length,0);assert.equal(c.removed,false);});
test('manual empty can finish stalled initial reference capture',()=>{const c=manualHarness();c.empty=null;c.referenceFrames=[];c.frame=empty;c.$('phone-camera-clear').onclick();assert.strictEqual(c.empty,empty);assert.equal(c.referenceFrames,null);});
const pointHandler=source.slice(source.indexOf('  overlay.onclick='),source.indexOf("  $('phone-camera-back').onclick="));
test('tap on tip uses inverse perspective and keeps selected dart only',()=>{const c=harness();c.panel={classList:{remove:()=>{}}};c.tipEdit=1;c.darts=[{label:'S1'},{label:'S3'}];c.calibration=core.calibration([[480,100],[650,270],[470,450],[290,260]],960,540);c.overlay.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540});vm.runInContext(pointHandler,c);const [x,y]=c.calibration.project(192,70);c.overlay.onclick({clientX:x,clientY:y});assert.equal(c.darts[0].label,'S1');assert.equal(c.darts[1].label,core.field(192,70));assert.equal(c.darts[1].checked,true);assert.equal(c.darts[1].candidate,null);assert.equal(c.tipEdit,-1);});
test('analyze records an equal-brightness coloured dart via colour difference',()=>{
 const rgb=(fill,box)=>{const a=new Uint8ClampedArray(n*4);for(let i=0;i<n;i++){const x=i%384,y=i/384|0,c=box&&x>=170&&x<178&&y>=100&&y<190?box:fill;a[i*4]=c[0];a[i*4+1]=c[1];a[i*4+2]=c[2];a[i*4+3]=255;}return core.colorFrame(a);};
 const board=rgb([30,130,60]),hit=rgb([30,130,60],[200,30,30]);
 const lumOnly=harness(Uint8Array.from(board));lumOnly.feed(Uint8Array.from(hit),12,false);assert.equal(lumOnly.darts.length,0);
 const c=harness(board);c.feed(hit,12,false);assert.equal(c.darts.length,1);
});
test('rectified frames carry chromaticity through a calibration',()=>{
 const w=480,h=384,cal=core.calibration([[235,25],[420,170],[265,360],[30,180]],w,h),rgba=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<w*h;i++){rgba[i*4]=200;rgba[i*4+1]=30;rgba[i*4+2]=30;rgba[i*4+3]=255;}
 const f=core.rectified(rgba,cal),i=192*384+192;
 assert(f.chroma&&f.chroma.length===2*n);assert(Math.abs(f.chroma[i*2]-Math.round(255*200/260))<=1);
});
test('quick correction offers the nearest neighbouring fields, nearest first, never the shown field',()=>{
 const P=151/170,at=(mm,k)=>[192+mm*P*Math.sin(k*Math.PI/10),192-mm*P*Math.cos(k*Math.PI/10)];
 assert.deepEqual(core.alternatives(at(103,0),'T20'),['S20','T1','S1']);
 const d=core.alternatives(at(168,0),'D20');assert.equal(d[0],'MISS');assert(d.includes('S20'));
 assert(core.alternatives(at(10,0),'25').includes('BULL'));
 for(const [mm,k] of [[60,3],[103,7.4],[166,12],[3,0]]){const p=at(mm,k),f=core.field(...p),alt=core.alternatives(p,f);
  assert(alt.length>=1&&alt.length<=3);assert(!alt.includes(f));assert.equal(new Set(alt).size,alt.length);}
 assert.deepEqual(core.alternatives(undefined,'S20'),[]);assert.deepEqual(core.alternatives([NaN,1],'S20'),[]);
});
console.log(`${passed} camera regression tests passed. Synthetic fixtures; no physical-camera accuracy claim.`);

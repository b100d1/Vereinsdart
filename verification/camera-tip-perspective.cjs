const assert=require('node:assert/strict');require('../phone-camera-core.js');const c=global.dartPhoneCore;
function shape(reverse=false){const m=new Uint8Array(384*384);for(let y=90;y<190;y++){const half=y<150?2:Math.max(2,14-Math.abs(y-168)*.55);for(let x=Math.ceil(190-half);x<=190+half;x++)m[(reverse?280-y:y)*384+x]=1;}return m;}
for(const reverse of [false,true]){const candidate=c.component(shape(reverse));assert(candidate);assert(Number.isInteger(candidate.tipIndex));const tip=candidate.ends[candidate.tipIndex];assert(Math.abs(tip[1]-(reverse?190:90))<3,JSON.stringify(candidate));const p=c.predict(candidate,c.newModel(),null);assert.equal(p.tipIndex,candidate.tipIndex);console.log('PASS narrow shaft selected over broad flight, reverse='+reverse);}
const narrowMask=new Uint8Array(384*384);for(let y=90;y<180;y++)for(let x=188;x<193;x++)narrowMask[y*384+x]=1;assert.equal(c.component(narrowMask).tipIndex,null);console.log('PASS uniform silhouette has no shape-based tip certainty');
// Projective distortion includes converging lines; recover fields on the plane.
const points=[[255,30],[345,200],[240,405],[160,190]],cal=c.calibration(points,500,440);
for(const p of [[192,192],[192,50],[235,120],[100,260],[200,335]]){const image=cal.project(...p),back=cal.unproject(...image);assert(Math.hypot(back[0]-p[0],back[1]-p[1])<1e-6);assert.equal(c.field(...back),c.field(...p));}
console.log('PASS side-view homography restores board coordinates and fields');
const w=500,h=440,rgba=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=x*.3+y*.15;rgba[i+3]=255;}
const f=c.rectified(rgba,cal);for(const p of [[192,192],[192,50],[235,120],[100,260]]){const q=cal.project(...p);assert(Math.abs(f[p[1]*384+p[0]]-(q[0]*.3+q[1]*.15))<2);}
console.log('PASS bilinear perspective sampling follows continuous image coordinates');

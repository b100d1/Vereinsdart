'use strict';
// Training-sample collection (0.58): crop geometry, labels, consent and deletion flow. Mocks only.
const assert=require('node:assert/strict');
require('../phone-camera-samples.js');
const T=global.dartTipSamples;
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name);}

function mockClient({uid='11111111-2222-3333-4444-555555555555',failMeta=false}={}){
  const files=new Map(),calls=[];
  const storage={from:bucket=>{assert.equal(bucket,T.BUCKET);return {
    upload:async(path,blob,opt)=>{calls.push(['upload',path,opt.contentType]);files.set(path,blob);return {error:null};},
    list:async(folder,{limit})=>({data:[...files.keys()].filter(p=>p.startsWith(folder+'/')).slice(0,limit).map(p=>({name:p.split('/')[1]})),error:null}),
    remove:async paths=>{calls.push(['remove',...paths]);paths.forEach(p=>files.delete(p));return {error:null};},
  };}};
  return {files,calls,storage,
    auth:{getSession:async()=>({data:{session:uid?{user:{id:uid}}:null}})},
    rpc:async(name,args)=>{assert.equal(name,'dart_ai_samples');calls.push(['rpc',args.action]);
      if(args.action==='add'&&failMeta)return {data:{error:'Keine Einwilligung'},error:null};
      return {data:{ok:true},error:null};}};
}

(async()=>{
await test('crop box covers tip and tail, keeps a minimum size and stays on the canvas',async()=>{
  const b=T.cropBox([[100,100],[160,40]],960,540);
  assert.equal(b.side,96);assert(b.x<=100&&b.x+b.side>=160&&b.y<=40&&b.y+b.side>=100);
  const big=T.cropBox([[500,300],[700,100]],960,540);assert.equal(big.side,250);
  const edge=T.cropBox([[5,5],[30,20]],960,540);assert.equal(edge.x,0);assert.equal(edge.y,0);
  const corner=T.cropBox([[955,535],[930,520]],960,540);assert.equal(corner.x+corner.side,960);assert.equal(corner.y+corner.side,540);
});
await test('labels are in sample pixels; a tap outside the crop is dropped',async()=>{
  const box={x:100,y:50,side:256};
  const r=T.record({kind:'tap',truth:[228,178],detected:[220,186],tail:[300,90],field:'T20',detectedField:'S20',box,pxPerMm:2,version:'0.58'});
  assert.deepEqual(r.tip,[64,64]);assert.deepEqual(r.detected,[60,68]);assert.equal(r.kind,'tap');
  assert.equal(r.mmPerPx,1,'256 canvas px over 128 sample px at 2 px/mm');
  assert.equal(T.record({kind:'tap',truth:[600,178],detected:[220,186],tail:[300,90],box}),null);
  assert.equal(T.record({kind:'guess',truth:[228,178],detected:[220,186],tail:[300,90],box}),null);
  assert(JSON.stringify(r).length<2000,'fits the server size check');
});
await test('upload stores the JPEG in the own folder, then the label',async()=>{
  const c=mockClient();
  assert.equal(await T.upload(c,{size:1},{kind:'tap',tip:[1,2]}),true);
  const [kind,path,type]=c.calls[0];
  assert.equal(kind,'upload');assert.equal(type,'image/jpeg');
  assert.match(path,/^11111111-2222-3333-4444-555555555555\/[0-9]+-[a-z0-9]{1,8}\.jpg$/,'matches the server path rule');
  assert.deepEqual(c.calls[1],['rpc','add']);
});
await test('a refused label removes the uploaded image again',async()=>{
  const c=mockClient({failMeta:true});
  assert.equal(await T.upload(c,{size:1},{kind:'tap',tip:[1,2]}),false);
  assert.equal(c.files.size,0);assert.equal(c.calls.at(-1)[0],'remove');
});
await test('not signed in: nothing is uploaded',async()=>{
  const c=mockClient({uid:null});
  assert.equal(await T.upload(c,{size:1},{}),false);assert.equal(c.calls.length,0);
});
await test('withdrawal deletes every own image (more than one page), then the records',async()=>{
  const c=mockClient();
  for(let i=0;i<230;i++)c.files.set('11111111-2222-3333-4444-555555555555/'+i+'-a.jpg',{});
  c.files.set('99999999-2222-3333-4444-555555555555/1-a.jpg',{});
  await T.deleteOwn(c);
  assert.equal(c.files.size,1,'only another member\'s file remains');
  assert.deepEqual(c.calls.at(-1),['rpc','withdraw']);
});
console.log(passed+' sample-collection tests passed. Mocked client; no real upload.');
})().catch(e=>{console.error(e);process.exit(1);});

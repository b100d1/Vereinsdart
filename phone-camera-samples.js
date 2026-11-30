/* Training data for the club's own tip model (0.58).
   Only with the player's explicit consent. A sample is a small crop of the board around
   the detected dart, before and after the throw, plus where the tip really is.
   Nothing is stored on the device beyond the current visit; nothing is sent without consent. */
(() => {
  'use strict';
  const BUCKET='dart-tip-samples', CROP=128, CONSENT_VERSION=1;

  // Crop window (canvas px) centred between the detected tip and the label, clamped to
  // the canvas. Side = 2.5 x the dart length seen in the image, at least 96 px.
  function cropBox(points,width,height,minSide=96){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    const side=Math.round(Math.min(Math.max(minSide,span*1.25),width,height));
    const cx=(points[0][0]+points[1][0])/2,cy=(points[0][1]+points[1][1])/2;
    const x=Math.round(Math.max(0,Math.min(width-side,cx-side/2))),y=Math.round(Math.max(0,Math.min(height-side,cy-side/2)));
    return {x,y,side};
  }
  // Canvas point -> pixel of the CROP x CROP sample.
  const toCrop=(box,[px,py])=>[Math.round((px-box.x)*CROP/box.side*10)/10,Math.round((py-box.y)*CROP/box.side*10)/10];

  // Pure record builder (tested). kind: 'tap' = player tapped the tip (exact),
  // 'confirmed' = booked as detected without correction (tip approximate, field confirmed).
  function record({kind,truth,detected,tail,field,detectedField,box,pxPerMm,version}){
    if(!['tap','confirmed'].includes(kind)||!truth||!detected||!tail||!box)return null;
    const t=toCrop(box,truth),d=toCrop(box,detected),e=toCrop(box,tail);
    if([t,d].some(([x,y])=>x<0||y<0||x>CROP||y>CROP))return null;
    return {v:1,kind,crop:CROP,tip:t,detected:d,tail:e,field,detectedField,
      mmPerPx:Number.isFinite(pxPerMm)&&pxPerMm>0?Math.round(box.side/CROP/pxPerMm*1000)/1000:null,app:version};
  }

  // Before | after side by side, CROP x CROP each, as one JPEG.
  function pairCanvas(before,after,box){
    const c=document.createElement('canvas');c.width=CROP*2;c.height=CROP;
    const g=c.getContext('2d');
    g.drawImage(before,box.x,box.y,box.side,box.side,0,0,CROP,CROP);
    g.drawImage(after,box.x,box.y,box.side,box.side,CROP,0,CROP,CROP);
    return c;
  }
  const jpeg=canvas=>new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));

  async function status(client){
    const {data,error}=await client.rpc('dart_ai_samples',{action:'status'});
    if(error||!data||data.error)return null;
    return data; // {consent:boolean, samples:int, total:int}
  }
  async function setConsent(client,on){
    const {data,error}=await client.rpc('dart_ai_samples',{action:on?'consent':'withdraw',version:CONSENT_VERSION});
    if(error||data?.error)throw Error(error?.message||data.error);
    return data;
  }
  // Withdrawal deletes the player's images first (own folder), then the records.
  async function deleteOwn(client){
    const {data:session}=await client.auth.getSession();const uid=session?.session?.user?.id;
    if(!uid)throw Error('Nicht angemeldet');
    for(;;){
      const {data,error}=await client.storage.from(BUCKET).list(uid,{limit:100});
      if(error)throw error;
      if(!data?.length)break;
      const {error:removeError}=await client.storage.from(BUCKET).remove(data.map(f=>uid+'/'+f.name));
      if(removeError)throw removeError;
      if(data.length<100)break;
    }
    return setConsent(client,false);
  }
  async function upload(client,blob,meta){
    const {data:session}=await client.auth.getSession();const uid=session?.session?.user?.id;
    if(!uid||!blob)return false;
    const path=uid+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.jpg';
    const {error}=await client.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',upsert:false});
    if(error)return false;
    const {data,error:metaError}=await client.rpc('dart_ai_samples',{action:'add',path,meta});
    if(metaError||data?.error){await client.storage.from(BUCKET).remove([path]);return false;}
    return true;
  }

  globalThis.dartTipSamples={CROP,BUCKET,cropBox,toCrop,record,pairCanvas,jpeg,status,setConsent,deleteOwn,upload};
})();

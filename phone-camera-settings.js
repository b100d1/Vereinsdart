/* Camera settings lock and setup check (0.57).
   Dedicated scoring systems run with fixed exposure; a phone keeps re-adjusting exposure,
   white balance and focus, and every adjustment looks like a change on the board.
   After the board is set up we hold the current values where the browser allows it. */
(() => {
  'use strict';
  // Each entry: capability mode key, the value to hold, and the setting that carries it.
  const LOCKS=[
    {name:'Belichtung',mode:'exposureMode',values:['exposureTime','iso']},
    {name:'Weißabgleich',mode:'whiteBalanceMode',values:['colorTemperature']},
    {name:'Fokus',mode:'focusMode',values:['focusDistance']},
  ];

  async function lock(track){
    const caps=track?.getCapabilities?.()||{},settings=track?.getSettings?.()||{},locked=[];
    for(const item of LOCKS){
      const modes=caps[item.mode];
      if(!Array.isArray(modes)||!modes.includes('manual'))continue;
      const hold={[item.mode]:'manual'};
      for(const key of item.values)if(caps[key]&&Number.isFinite(settings[key]))hold[key]=settings[key];
      if(Object.keys(hold).length<2)continue; // never switch to manual without a value to hold
      try{await track.applyConstraints({advanced:[hold]});locked.push(item);}catch(_){}
    }
    return {locked:locked.map(i=>i.name),restore:locked.map(i=>i.mode)};
  }

  async function unlock(track,state){
    const caps=track?.getCapabilities?.()||{};
    for(const mode of state?.restore||[]){
      if(!caps[mode]?.includes?.('continuous'))continue;
      try{await track.applyConstraints({advanced:[{[mode]:'continuous'}]});}catch(_){}
    }
  }

  // Setup measurements -> list of {ok, text}. Thresholds:
  //  - resolution: at least 2 camera px per mm at the far edge of the board
  //    (a treble/double ring is 8 mm wide; below 2 px/mm a ring is ~16 px or less)
  //  - angle: the board's short axis at least 55 % of the long axis
  //  - light: median brightness 60..200, under 2 % clipped, noise up to 8
  //  - shadows: under 30 % of detected change marked as shadow
  function setupReport(m){
    const out=[];
    if(Number.isFinite(m.pxPerMm)){
      out.push(m.pxPerMm>=2
        ?{ok:true,text:'Auflösung gut ('+m.pxPerMm.toFixed(1)+' Kamerapixel pro mm am fernen Rand).'}
        :{ok:false,text:'Scheibe zu klein im Bild ('+m.pxPerMm.toFixed(1)+' px/mm, Ziel ≥ 2). '+(m.zoomRoom?'Zoom erhöhen („Neu kalibrieren“ → Zoom-Regler) oder Handy näher an die Scheibe.':'Handy näher an die Scheibe oder Zoom 1× statt Weitwinkel.')});
    }
    if(Number.isFinite(m.aspect)){
      out.push(m.aspect>=.55
        ?{ok:true,text:'Blickwinkel in Ordnung.'}
        :{ok:false,text:'Sehr schräger Blickwinkel (Scheibe '+Math.round(m.aspect*100)+' % so hoch wie breit). Handy weiter Richtung Scheibenmitte drehen.'});
    }
    if(Number.isFinite(m.brightness)){
      if(m.brightness<60)out.push({ok:false,text:'Scheibe zu dunkel. Mehr Licht von vorne, ideal ein LED-Ring um die Scheibe.'});
      else if(m.brightness>200||m.clipped>.02)out.push({ok:false,text:'Scheibe überstrahlt. Licht nicht direkt auf die Kamera, Lampe flacher oder gedimmt.'});
      else out.push({ok:true,text:'Helligkeit gut.'});
    }
    if(Number.isFinite(m.noise)&&m.noise>8)out.push({ok:false,text:'Bild rauscht (Rauschen '+m.noise+'). Mehr Licht hilft mehr als „Empfindlich“.'});
    if(Number.isFinite(m.shadowShare)&&m.samples>=3){
      out.push(m.shadowShare<.3
        ?{ok:true,text:'Wenig Schatten.'}
        :{ok:false,text:'Viele Schatten ('+Math.round(m.shadowShare*100)+' % der Veränderung). Licht gleichmäßig von vorne oder ringsum (LED-Ring), keine einzelne Deckenlampe.'});
    }
    if(m.locked){
      out.push(m.locked.length
        ?{ok:true,text:'Fixiert: '+m.locked.join(', ')+'.'}
        :{ok:null,text:'Der Browser erlaubt kein Fixieren von Belichtung/Weißabgleich (z. B. iPhone). Gleichmäßiges Licht ist dann besonders wichtig.'});
    }
    return out;
  }

  // Worst-case camera pixels per mm along the double ring, and the board's aspect ratio.
  function boardGeometry(project,cameraScale=1){
    const C=192,R=151,MM=170/R;
    let worst=Infinity;const pts=[];
    for(let k=0;k<48;k++){
      const a=k*Math.PI/24,s=Math.sin(a),c=Math.cos(a);
      const p=project(C+R*s,C-R*c),q=project(C+(R-10)*s,C-(R-10)*c),t=project(C+R*Math.sin(a+.05),C-R*Math.cos(a+.05));
      const radial=Math.hypot(p[0]-q[0],p[1]-q[1])/(10*MM),tangential=Math.hypot(p[0]-t[0],p[1]-t[1])/(R*.05*MM);
      worst=Math.min(worst,radial,tangential);pts.push(p);
    }
    let cx=0,cy=0;for(const [x,y] of pts){cx+=x;cy+=y;}cx/=pts.length;cy/=pts.length;
    let xx=0,xy=0,yy=0;for(const [x,y] of pts){xx+=(x-cx)**2;xy+=(x-cx)*(y-cy);yy+=(y-cy)**2;}
    const l1=(xx+yy+Math.hypot(xx-yy,2*xy))/2,l2=(xx+yy-Math.hypot(xx-yy,2*xy))/2;
    return {pxPerMm:worst*cameraScale,aspect:Math.sqrt(Math.max(0,l2)/Math.max(1e-9,l1))};
  }

  // Median brightness and clipped share of the rectified empty board.
  function boardLight(frame,indices,size=384){
    const values=[];let clipped=0,n=0;
    for(let i=0;i<frame.length;i+=5){
      if(indices[i]<0)continue;
      const x=i%size-192,y=Math.floor(i/size)-192;if(Math.hypot(x,y)>151)continue;
      values.push(frame[i]);n++;if(frame[i]>=250)clipped++;
    }
    values.sort((a,b)=>a-b);
    return {brightness:values[values.length>>1]??NaN,clipped:n?clipped/n:0};
  }

  // Optical/sensor zoom of the camera, where the browser offers it (mostly Chrome on Android).
  // More zoom = more camera pixels per mm on the board. Returns null when not available.
  function zoomRange(track){
    const z=track?.getCapabilities?.()?.zoom;
    if(!z||!Number.isFinite(z.min)||!Number.isFinite(z.max)||z.max<=z.min)return null;
    const value=track.getSettings?.()?.zoom;
    return {min:z.min,max:z.max,step:Number.isFinite(z.step)&&z.step>0?z.step:0.1,value:Number.isFinite(value)?value:z.min};
  }
  async function setZoom(track,value){
    const range=zoomRange(track);if(!range)return null;
    const v=Math.round(Math.min(range.max,Math.max(range.min,Math.round(value/range.step)*range.step))*100)/100;
    try{await track.applyConstraints({advanced:[{zoom:v}]});}catch(_){return null;}
    return Math.round(v*100)/100;
  }
  globalThis.dartCameraSettings={lock,unlock,setupReport,boardGeometry,boardLight,zoomRange,setZoom};
})();

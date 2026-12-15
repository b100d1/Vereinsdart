/* Board geometry, foreground analysis and a bounded online tip classifier. */
(() => {
  'use strict';
  const size = 384, center = size / 2, radius = 151;
  const sectors = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const anchors = [0, 5, 10, 15].map(i => [center + radius * Math.sin(i * Math.PI / 10),
    center - radius * Math.cos(i * Math.PI / 10)]);
  const labels = ['MISS', '25', 'BULL', ...['S', 'D', 'T'].flatMap(prefix =>
    Array.from({length: 20}, (_, i) => prefix + (i + 1)))];

  function transform(from, to) {
    const rows = from.flatMap(([x, y], i) => {
      const [u, v] = to[i];
      return [[x, y, 1, 0, 0, 0, -u*x, -u*y, u], [0, 0, 0, x, y, 1, -v*x, -v*y, v]];
    });
    for (let col = 0; col < 8; col++) {
      let pivot = col;
      for (let row = col + 1; row < 8; row++) if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
      [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
      const divisor = rows[col][col];
      if (Math.abs(divisor) < 1e-8) throw Error('Kalibrierpunkte sind zu nah beieinander.');
      rows[col] = rows[col].map(value => value / divisor);
      for (let row = 0; row < 8; row++) {
        if (row !== col) rows[row] = rows[row].map((value, i) => value - rows[row][col] * rows[col][i]);
      }
    }
    const [a,b,c,d,e,f,g,h] = rows.map(row => row[8]);
    return (x,y) => [(a*x+b*y+c)/(g*x+h*y+1), (d*x+e*y+f)/(g*x+h*y+1)];
  }

  function calibration(points, width, height) {
    if (points.length!==4 || points.some(p=>p.length!==2 || p.some(v=>!Number.isFinite(v)))) throw Error('Vier gültige Kalibrierpunkte setzen.');
    const turns = points.map(([x,y], i) => {
      const [u,v] = points[(i+1)%4], [a,b] = points[(i+2)%4];
      return (u-x)*(b-v)-(v-y)*(a-u);
    });
    if (turns.some(turn => turn < width * height * 0.012)) {
      throw Error('Punkte im Uhrzeigersinn auf dem Doppelring setzen.');
    }
    const project = transform(anchors, points);
    const indices = new Int32Array(size*size).fill(-1);
    const coordinates=new Float32Array(size*size*2).fill(-1);
    let visible = 0, required = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot(x-center, y-center);
      if (r > radius+33) continue;
      if (r <= radius+5) required++;
      const [fu,fv]=project(x,y);
      const [u,v] = [fu,fv].map(Math.round);
      coordinates[(y*size+x)*2]=fu;coordinates[(y*size+x)*2+1]=fv;
      if (u >= 0 && u < width && v >= 0 && v < height) {
        indices[y*size+x] = (v*width+u)*4;
        if (r <= radius+5) visible++;
      }
    }
    if (visible < required * 0.98) throw Error('Die ganze Scheibe mit etwas Rand ins Kamerabild bringen.');
    return {indices, coordinates, width, height, project, unproject:transform(points,anchors)};
  }

  function field(x,y) {
    const dx=x-center, dy=y-center, r=Math.hypot(dx,dy)*170/radius;
    if (r > 170) return 'MISS';
    if (r < 6.35) return 'BULL';
    if (r < 15.9) return '25';
    const angle = Math.atan2(dx,-dy)*10/Math.PI;
    const number = sectors[(Math.round(angle)+20)%20];
    const ring = r >= 162 ? 'D' : r >= 99 && r <= 107 ? 'T' : 'S';
    return ring+number;
  }

  function grayscale(rgba, indices) {
    return Uint8Array.from(indices, i => i < 0 ? 0 : (rgba[i]*77+rgba[i+1]*150+rgba[i+2]*29)>>8);
  }

  // Chromaticity (r/(r+g+b), g/(r+g+b)) stays nearly constant under a shadow or an
  // exposure change but changes for a coloured flight on a ring of equal brightness.
  // It is stored beside the luminance frame as frame.chroma (two bytes per pixel).
  const chromaOf=(r,g,b,out,k)=>{const s=r+g+b;if(s<1){out[k]=out[k+1]=85;return;}out[k]=Math.round(255*r/s);out[k+1]=Math.round(255*g/s);};
  function rectified(rgba,cal){
    const result=new Uint8Array(size*size),chroma=new Uint8Array(size*size*2),{width:w,height:h,coordinates:p,indices}=cal;
    for(let i=0;i<result.length;i++){
      if(indices[i]<0)continue;
      const x=p[i*2],y=p[i*2+1],u=Math.floor(x),v=Math.floor(y);
      if(u<0||v<0||u>=w-1||v>=h-1)continue;
      const a=x-u,b=y-v,j=(v*w+u)*4,k=j+w*4;
      const at=c=>(rgba[j+c]*(1-a)+rgba[j+4+c]*a)*(1-b)+(rgba[k+c]*(1-a)+rgba[k+4+c]*a)*b;
      const R=at(0),G=at(1),B=at(2);
      result[i]=(R*77+G*150+B*29)/256;
      chromaOf(R,G,B,chroma,i*2);
    }
    result.chroma=chroma;
    return result;
  }
  // Test/diagnostic helper: an unwarped size x size RGBA image as an analysis frame.
  function colorFrame(rgba){
    const result=new Uint8Array(size*size),chroma=new Uint8Array(size*size*2);
    for(let i=0;i<result.length;i++){const j=i*4;result[i]=(rgba[j]*77+rgba[j+1]*150+rgba[j+2]*29)/256;chromaOf(rgba[j],rgba[j+1],rgba[j+2],chroma,i*2);}
    result.chroma=chroma;
    return result;
  }
  // Chroma is unreliable on very dark pixels (sensor noise dominates the ratio).
  const CHROMA_MIN_LUM=40;
  function chromaThreshold(chromaNoise=0, sensitivity='normal', bias=0){
    const offset=(sensitivity==='sensitive'?-3:sensitivity==='robust'?5:0)+bias;
    return Math.round(Math.max(12,Math.min(40,Math.max(18,chromaNoise*3+6)+offset)));
  }

  function difference(frame, reference, indices, threshold, withMask=false, denoise=false, registered=false, color=null) {
    const histogram = new Uint32Array(511);
    let n = 0;
    for (let i=0; i<frame.length; i+=7) {
      if (indices[i] < 0) continue;
      histogram[255+frame[i]-reference[i]]++;
      n++;
    }
    let shift = -255, count = histogram[0];
    while (count < n/2 && shift < 255) count += histogram[255+(++shift)];
    // Colour is used only when both frames carry chromaticity and a threshold is given.
    const fc=color&&frame.chroma, rc=color&&reference.chroma, useColor=!!(fc&&rc&&color.threshold>0);
    const cshift=[0,0];
    if (useColor) {
      // A white-balance change shifts every pixel's chromaticity alike: compensate by the median.
      for (const c of [0,1]) {
        const hist=new Uint32Array(511);let m=0;
        for (let i=0;i<frame.length;i+=7) {
          if (indices[i]<0||frame[i]<CHROMA_MIN_LUM||reference[i]<CHROMA_MIN_LUM) continue;
          hist[255+fc[i*2+c]-rc[i*2+c]]++;m++;
        }
        if (m) {let s=-255,k=hist[0];while(k<m/2&&s<255)k+=hist[255+(++s)];cshift[c]=s;}
      }
    }
    const ct=useColor?color.threshold:0;
    // Registered frames can differ at a wire by a fraction of a pixel.
    // Suppress only mutually explainable one-pixel edge shifts, not new
    // foreground interiors. Never modify either stored reference frame.
    const explained=(i,f,r,fv,rv,t,stride,offset,fs,rs)=>{
      const x=i%size,y=Math.floor(i/size);
      let rlo=rv,rhi=rlo,flo=fv,fhi=flo;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(x+dx<0||y+dy<0||x+dx>=size||y+dy>=size)continue;
        const j=i+dy*size+dx;if(indices[j]<0)continue;
        const rj=r[j*stride+offset],fj=f[j*stride+offset];
        rlo=Math.min(rlo,rj);rhi=Math.max(rhi,rj);flo=Math.min(flo,fj);fhi=Math.max(fhi,fj);
      }
      const a=fv-fs,b=rv+rs;
      return a>=rlo-t&&a<=rhi+t&&b>=flo-t&&b<=fhi+t;
    };
    const mask = (withMask || denoise) ? new Uint8Array(frame.length) : null;
    let area = 0, contrast = 0, shadow = 0;
    for (let i=0; i<frame.length; i++) {
      if (indices[i] < 0) continue;
      const delta = Math.abs(frame[i]-reference[i]-shift);
      let lumFg = delta >= threshold;
      if (lumFg && registered && explained(i,frame,reference,frame[i],reference[i],threshold,1,0,shift,shift)) lumFg=false;
      let chromaFg=false, cdelta=0;
      if (useColor && frame[i]>=CHROMA_MIN_LUM && reference[i]>=CHROMA_MIN_LUM) {
        for (const c of [0,1]) cdelta=Math.max(cdelta,Math.abs(fc[i*2+c]-rc[i*2+c]-cshift[c]));
        chromaFg=cdelta>=ct;
        if (chromaFg && registered) chromaFg=![0,1].every(c=>explained(i,fc,rc,fc[i*2+c],rc[i*2+c],ct,2,c,cshift[c],cshift[c]));
      }
      if (!lumFg && !chromaFg) continue;
      // Shadow: darker by a moderate factor with the background's own colour.
      // Darts are much darker (shafts, barrels) or change the colour (flights).
      let isShadow=false;
      if (useColor && lumFg && !chromaFg && cdelta<ct*.5) {
        const ratio=(frame[i]-shift)/Math.max(1,reference[i]);
        isShadow=ratio>=.5&&ratio<=.93&&reference[i]>=CHROMA_MIN_LUM*1.5;
      }
      if (mask) mask[i] = isShadow?2:1;
      if (isShadow) shadow++;
      area++;
      contrast += Math.max(delta, cdelta);
    }
    if (denoise && mask) {
      // Reject isolated sensor/compression noise; keep thin connected shafts.
      const raw=mask.slice();
      area=contrast=shadow=0;
      for (let i=0; i<raw.length; i++) {
        if (!raw[i]) continue;
        const x=i%size, y=Math.floor(i/size);
        let neighbours=0;
        for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++) {
          if ((!dx && !dy) || x+dx<0 || x+dx>=size || y+dy<0 || y+dy>=size) continue;
          neighbours+=raw[i+dy*size+dx]?1:0;
        }
        if (neighbours<2) {mask[i]=0;continue;}
        area++;
        if (raw[i]===2) shadow++;
        contrast+=Math.abs(frame[i]-reference[i]-shift);
      }
    }
    return {mask:withMask?mask:null, area, contrast: area ? contrast/area : 0, shift, shadow};
  }

  function component(source) {
    // Keep the difference image available for diagnostics and temporal checks.
    const mask=source.slice();
    // Join thin changes separated by one or two pixels before fitting the axis.
    const points = [];
    for (let i=0; i<mask.length; i++) if (mask[i]) points.push(i);
    if (points.length < 25 || points.length > 6000) return null;
    const groups = [];
    for (const start of points) {
      if (!mask[start]) continue;
      const queue = [start];
      mask[start] = 0;
      for (let i=0; i<queue.length; i++) {
        const x=queue[i]%size, y=Math.floor(queue[i]/size);
        for (let dy=-3; dy<=3; dy++) for (let dx=-3; dx<=3; dx++) {
          if (x+dx<0 || x+dx>=size || y+dy<0 || y+dy>=size) continue;
          const next = queue[i]+dy*size+dx;
          if (!mask[next]) continue;
          mask[next]=0;
          queue.push(next);
        }
      }
      groups.push(queue);
    }
    // Shadow pixels (value 2) may join or accompany a dart but never define it:
    // groups are ranked by their solid pixels, and a pure shadow is ignored.
    const solidOf=g=>g.reduce((n,i)=>n+(source[i]===1?1:0),0);
    const ranked=groups.map(g=>({g,solid:solidOf(g)})).filter(r=>r.solid>=23||r.solid===r.g.length).sort((a,b)=>b.solid-a.solid);
    if (!ranked.length) return null;
    const main=ranked[0].g;
    if (ranked[0].solid < 23 || ranked[1]?.solid > ranked[0].solid*0.47) return null;
    const solid=main.filter(i=>source[i]===1);
    const fitted=solid.length>=Math.max(25,main.length*.15)?solid:main;
    const pixels=fitted.map(i=>[i%size,Math.floor(i/size)]);
    const x=pixels.reduce((sum,p)=>sum+p[0],0)/pixels.length;
    const y=pixels.reduce((sum,p)=>sum+p[1],0)/pixels.length;
    let xx=0,xy=0,yy=0;
    for (const [u,v] of pixels) {
      xx+=(u-x)**2; xy+=(u-x)*(v-y); yy+=(v-y)**2;
    }
    const theta=Math.atan2(2*xy,xx-yy)/2, ux=Math.cos(theta), uy=Math.sin(theta);
    const offsets=pixels.map(([u,v])=>(u-x)*ux+(v-y)*uy).sort((a,b)=>a-b);
    const lo=offsets[Math.floor(offsets.length*0.015)], hi=offsets[Math.floor(offsets.length*0.985)];
    const length=hi-lo, width=Math.sqrt(Math.max(0,(xx+yy-Math.hypot(xx-yy,2*xy))/(2*pixels.length)));
    if (length < 13 || length > 210 || width > 22 || length < 2.5*width) return null;
    const bins=Array.from({length:12},()=>[]);
    for(const [u,v] of pixels){const t=(u-x)*ux+(v-y)*uy,k=Math.max(0,Math.min(11,Math.floor((t-lo)/length*12)));bins[k].push(-(u-x)*uy+(v-y)*ux);}
    const widths=bins.map(bin=>{bin.sort((a,b)=>a-b);return bin.length?bin[Math.floor((bin.length-1)*.9)]-bin[Math.floor((bin.length-1)*.1)]+1:0;});
    const near=[widths.slice(0,4),widths.slice(8).reverse()].map(a=>a.filter(v=>v>0));
    const endWidths=near.map(a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:Infinity);
    const narrow=endWidths[0]<=endWidths[1]?0:1;
    const tipEvidence=near[narrow].length>=3&&length/3>=18&&endWidths[narrow]<9&&Math.max(...near[narrow])<=Math.min(...near[narrow])*2.2&&endWidths[1-narrow]>endWidths[narrow]*1.7;
    // Preserve the thin extreme rather than cutting it off using a mass percentile
    // dominated by the flight. Estimate transverse position from the shaft tip.
    const limits=[offsets[0],offsets[offsets.length-1]];
    const ends=limits.map((t,index)=>{
      const edge=pixels.filter(([u,v])=>Math.abs((u-x)*ux+(v-y)*uy-t)<4);
      const transverse=edge.map(([u,v])=>-(u-x)*uy+(v-y)*ux).sort((a,b)=>a-b);
      const side=transverse[Math.floor(transverse.length/2)]||0;
      return [x+t*ux-side*uy,y+t*uy+side*ux];
    });
    const labelsAtEnds=ends.map(([u,v])=>field(u,v));
    const endMass=offsets.filter(t=>t<lo+length*.25).length-offsets.filter(t=>t>hi-length*.25).length;
    const [a,b]=ends.map(([u,v])=>Math.hypot(u-center,v-center));
    const feature=[endMass/pixels.length,(a-b)/length,
      labelsAtEnds[1]==='MISS'?1:labelsAtEnds[0]==='MISS'?-1:0,ux,uy];
    return {ends, labels:labelsAtEnds, feature, area:pixels.length, shadow:main.length-solid.length, length, width, tipIndex:tipEvidence?narrow:null, endWidths};
  }

  const prior = [-3, -0.5, 0.5, 0, 0];

  function predict(candidate, model, shared, offset=null) {
    if (!candidate) return {label:'', suggestion:'', certain:false};
    const {ends,labels,feature}=candidate;
    // Camera-axis weights and exposure stay local. The shared model uses only board-relative features.
    const sharedWeight=shared ? Math.min(.8, shared.samples/(shared.samples+24)) : 0;
    const margin = feature.reduce((sum,value,i)=>{
      const learned=i<3 ? model.weights[i]*(1-sharedWeight)+(shared?.weights[i]??0)*sharedWeight : model.weights[i];
      return sum+value*(prior[i]+learned);
    },0);
    const index=Number.isInteger(candidate.tipIndex)?candidate.tipIndex:(margin>=0?0:1);
    // The learned tip offset moves the detected end toward the true impact point.
    const [x,y]=shiftTip(candidate,index,offset);
    const label=field(x,y);
    const shifted=x!==candidate.ends[index][0]||y!==candidate.ends[index][1];
    const other=candidate.labels[1-index];
    const same=label===other;
    const clearAt=(x,y)=>[[3,0],[-3,0],[0,3],[0,-3]].every(([dx,dy])=>field(x+dx,y+dy)===label);
    const [u,v]=candidate.ends[1-index];
    const insideOneField=same && [.2,.4,.6,.8,1].every(t=>clearAt(x+t*(u-x),y+t*(v-y)));
    const certain=label!=='MISS' && clearAt(x,y) && (Number.isInteger(candidate.tipIndex) || insideOneField ||
      ((model.trained>=5 || (shared?.samples??0)>=24) && Math.abs(margin)>1.65));
    return {label:certain?label:'', suggestion:label, certain, tipIndex:index, position:[x,y], shifted};
  }

  // ---- Self-tuning from player corrections (per device, optionally with a shared prior) ----
  // Offsets are in rectified board pixels along the dart axis (tip -> tail) and across it.
  const axisOf=(candidate,index)=>{
    const [tx,ty]=candidate.ends[index],[ox,oy]=candidate.ends[1-index];
    const l=Math.hypot(ox-tx,oy-ty)||1;
    return {tip:[tx,ty],u:[(ox-tx)/l,(oy-ty)/l]};
  };
  function shiftTip(candidate,index,offset){
    const {tip,u}=axisOf(candidate,index);
    if (!offset || (!offset.along && !offset.perp)) return tip;
    return [tip[0]+offset.along*u[0]-offset.perp*u[1], tip[1]+offset.along*u[1]+offset.perp*u[0]];
  }
  const ADAPT_KEEP=40, ALONG_MAX=30, PERP_MAX=12;
  function newAdapt(){return {version:1,along:[],perp:[],bias:0,misses:0,falses:0,visits:0};}
  function validAdapt(a){
    const nums=v=>Array.isArray(v)&&v.length<=ADAPT_KEEP&&v.every(Number.isFinite);
    return a?.version===1&&nums(a.along)&&nums(a.perp)&&Number.isFinite(a.bias)&&Math.abs(a.bias)<=6&&
      ['misses','falses','visits'].every(k=>Number.isInteger(a[k])&&a[k]>=0);
  }
  const median=v=>{if(!v.length)return 0;const s=[...v].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
  const push=(list,value,max)=>{if(!Number.isFinite(value)||Math.abs(value)>max)return false;list.push(Math.round(value*10)/10);if(list.length>ADAPT_KEEP)list.shift();return true;};
  // Exact sample: the player tapped the impact point.
  function adaptTip(adapt,candidate,index,truth){
    if(!candidate||!Number.isInteger(index)||!truth)return false;
    const {tip,u}=axisOf(candidate,index),dx=truth[0]-tip[0],dy=truth[1]-tip[1];
    const along=dx*u[0]+dy*u[1],perp=-dx*u[1]+dy*u[0];
    if(Math.abs(along)>ALONG_MAX||Math.abs(perp)>PERP_MAX)return false;
    push(adapt.along,along,ALONG_MAX);push(adapt.perp,perp,PERP_MAX);return true;
  }
  // Interval sample: the player chose a different field. Take the smallest move along
  // the axis (from the offset used for the guess) that lands inside that field.
  function adaptField(adapt,candidate,index,label,used){
    if(!candidate||!Number.isInteger(index)||!label||label==='MISS')return false;
    const base=used||{along:0,perp:0},hits=[];
    for(let s=-ALONG_MAX;s<=ALONG_MAX;s+=.5){
      const [x,y]=shiftTip(candidate,index,{along:base.along+s,perp:base.perp});
      if(field(x,y)===label)hits.push(s);
    }
    if(!hits.length||hits.some((s,i)=>i&&s-hits[i-1]>.51))return false; // one contiguous run only
    const lo=hits[0],hi=hits[hits.length-1];
    if(lo<=0&&hi>=0)return false; // already inside: nothing to learn
    const step=Math.min(1.5,(hi-lo)/2),s=lo>0?lo+step:hi-step;
    return push(adapt.along,base.along+s,ALONG_MAX);
  }
  // Effective offset: local median, shrunk toward the shared prior while samples are few.
  function adaptOffset(adapt,sharedAdapt){
    const n=adapt?.along.length||0,p=adapt?.perp.length||0;
    const prior=sharedAdapt&&sharedAdapt.users>=3?sharedAdapt:{along:0,perp:0};
    const w=n/(n+4),wp=p/(p+4);
    const along=w*median(adapt?.along||[])+(1-w)*prior.along;
    const perp=wp*median(adapt?.perp||[])+(1-wp)*prior.perp;
    return {along:Math.round(along*10)/10,perp:Math.round(perp*10)/10,samples:n};
  }
  // Missed darts (added by hand) make detection more sensitive, removed false
  // detections make it more robust. Old events fade over about 50 visits.
  function adaptVisit(adapt,{missed=0,falsePositives=0}={}){
    adapt.visits++;adapt.misses+=missed;adapt.falses+=falsePositives;
    adapt.bias=Math.max(-5,Math.min(5,adapt.bias*.98-missed+falsePositives));
  }
  const adaptBias=adapt=>Math.round(adapt?.bias||0);

  function learn(model, dart) {
    const {candidate,label,contrast}=dart;
    if (!candidate || label==='MISS') return;
    const [a,b]=candidate.labels;
    if (label!==a && label!==b) return;
    model.samples=Math.min(999999,model.samples+1);
    if (dart.checked && Number.isFinite(contrast)) model.contrast += (Math.min(95,contrast)-model.contrast)*0.06;
    // A matched label at exactly one end supplies a direction target.
    if (a===b || !dart.checked) return;
    const target=a===label?1:-1;
    const f=candidate.feature;
    const weights=model.weights;
    const margin=f.reduce((sum,value,i)=>sum+value*(prior[i]+weights[i]),0);
    const gain=.72*target/(1+Math.exp(target*margin));
    model.weights=weights.map((weight,i)=>Math.max(-5,Math.min(5,weight*.996+gain*f[i])));
    model.trained=Math.min(999999,model.trained+1);
  }

  function feedback(darts) {
    return darts.flatMap(({candidate,label,checked},index)=>{
      if (!checked || !candidate || label==='MISS') return [];
      const [first,second]=candidate.labels;
      if (first===second || (label!==first && label!==second)) return [];
      const features=candidate.feature.slice(0,3).map(value=>Math.round(Math.max(-1,Math.min(1,value))*1000)/1000);
      return [{index,label,target:label===first?1:-1,features}];
    });
  }

  function newModel() {return {weights:[0,0,0,0,0], samples:0, trained:0, contrast:47};}
  // Detection sensitivity comes from empty-board noise, not the contrast of
  // previously accepted darts (bright flights must not hide the next dark dart).
  function threshold(model, noise=0, sensitivity='normal', bias=0) {
    const offset=(sensitivity==='sensitive'?-5:sensitivity==='robust'?6:0)+bias;
    return Math.round(Math.max(7,Math.min(30,Math.max(12,noise*3+4)+offset)));
  }

  function reference(frames, indices) {
    if (frames.length<3) throw Error('Mindestens drei Referenzbilder nötig.');
    const frame=new Uint8Array(frames[0].length), values=[];
    for (let i=0;i<frame.length;i++) {
      values.length=0;
      for (const sample of frames) values.push(sample[i]);
      values.sort((a,b)=>a-b);
      frame[i]=values[Math.floor(values.length/2)];
    }
    const deviations=[];
    for (let i=0;i<frame.length;i+=13) if (indices[i]>=0) {
      for (const sample of frames) deviations.push(Math.abs(sample[i]-frame[i]));
    }
    deviations.sort((a,b)=>a-b);
    let chromaNoise=0;
    if (frames.every(f=>f.chroma&&f.chroma.length===frame.length*2)) {
      const chroma=new Uint8Array(frame.length*2);
      for (let i=0;i<chroma.length;i++) {
        values.length=0;
        for (const sample of frames) values.push(sample.chroma[i]);
        values.sort((a,b)=>a-b);
        chroma[i]=values[Math.floor(values.length/2)];
      }
      frame.chroma=chroma;
      const cd=[];
      for (let i=0;i<frame.length;i+=13) if (indices[i]>=0&&frame[i]>=CHROMA_MIN_LUM) {
        for (const sample of frames) cd.push(Math.max(Math.abs(sample.chroma[i*2]-chroma[i*2]),Math.abs(sample.chroma[i*2+1]-chroma[i*2+1])));
      }
      cd.sort((a,b)=>a-b);
      chromaNoise=cd[Math.floor(cd.length*.95)]||0;
    }
    return {frame,noise:deviations[Math.floor(deviations.length*.95)]||0,chromaNoise};
  }

  function addition(change, foreground, priorForeground) {
    const mask=new Uint8Array(change.mask.length);
    let added=0, replaced=0, removed=0;
    for (let i=0;i<mask.length;i++) {
      if (!change.mask[i]) continue;
      const now=foreground.mask[i], before=priorForeground.mask[i];
      if (before && !now) {removed++;continue;}
      if (!now) continue;
      mask[i]=change.mask[i];
      if (before) replaced++; else added++;
    }
    return {mask,added,replaced,removed,
      plausible:added+replaced>=25 && removed<=Math.max(16,(added+replaced)*.6)};
  }

  function sameCandidate(a,b) {
    if (!a || !b || Math.max(a.area,b.area)>Math.min(a.area,b.area)*1.4) return false;
    const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    return Math.min(Math.max(distance(a.ends[0],b.ends[0]),distance(a.ends[1],b.ends[1])),
      Math.max(distance(a.ends[0],b.ends[1]),distance(a.ends[1],b.ends[0])))<=4;
  }
  function canBook(darts, rest) {
    if (!darts.length || darts.length>3 || darts.some(d=>!labels.includes(d.label))) return false;
    let remaining=rest;
    for (let i=0; i<darts.length; i++) {
      const label=darts[i].label;
      remaining-=label==='MISS'?0:label==='25'?25:label==='BULL'?50:Number(label.slice(1))*{S:1,D:2,T:3}[label[0]];
      if (remaining<=1) return i===darts.length-1;
    }
    return darts.length===3;
  }
  // Quick correction: the fields nearest to a detected tip position (rectified board px),
  // nearest first, without the field already shown. Rings of samples at 2-16 px (about 2-18 mm) around it.
  function alternatives(position,label,count=3){
    if(!Array.isArray(position)||!position.every(Number.isFinite))return [];
    const [x,y]=position,best=new Map();
    for(const r of [2,4,6,8,10,12,14,16])for(let k=0;k<24;k++){
      const a=k*Math.PI/12,f=field(x+r*Math.cos(a),y+r*Math.sin(a));
      if(f===label)continue;
      if(!best.has(f)||best.get(f)>r)best.set(f,r);
    }
    return [...best.entries()].sort((p,q)=>p[1]-q[1]||(p[0]==='MISS')-(q[0]==='MISS')).slice(0,count).map(e=>e[0]);
  }
  globalThis.dartPhoneCore={alternatives,newAdapt, validAdapt, adaptTip, adaptField, adaptOffset, adaptVisit, adaptBias, shiftTip, size, anchors, labels, calibration, grayscale, rectified, colorFrame, chromaThreshold, difference, component, reference, addition, sameCandidate, predict, learn, feedback, newModel, threshold, field, canBook};
})();

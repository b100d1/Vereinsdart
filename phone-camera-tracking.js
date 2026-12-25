/* Fixed-reference registration. No frame-to-frame accumulation or background learning. */
(() => {
  'use strict';
  const sample=(f,w,h,x,y)=>{
    if(x<0||y<0||x>=w-1||y>=h-1)return NaN;
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v,i=v*w+u;
    return (f[i]*(1-a)+f[i+1]*a)*(1-b)+(f[i+w]*(1-a)+f[i+w+1]*a)*b;
  };
  const map=(m,x,y)=>[m.a*x+(m.c??-m.b)*y+m.x,m.b*x+(m.d??m.a)*y+m.y];
  function fit(pairs){
    const n=pairs.length;
    let x=0,y=0,u=0,v=0;
    for(const p of pairs){x+=p.x;y+=p.y;u+=p.u;v+=p.v;}
    x/=n;y/=n;u/=n;v/=n;
    let aa=0,bb=0,dd=0;
    for(const p of pairs){const dx=p.x-x,dy=p.y-y;aa+=dx*(p.u-u)+dy*(p.v-v);bb+=dx*(p.v-v)-dy*(p.u-u);dd+=dx*dx+dy*dy;}
    if(dd<25)return null;
    const a=aa/dd,b=bb/dd;
    return {a,b,x:u-a*x+b*y,y:v-b*x-a*y};
  }
  function fitAffine(pairs){
    if(pairs.length<6)return null;
    const cx=pairs.reduce((s,p)=>s+p.x,0)/pairs.length,cy=pairs.reduce((s,p)=>s+p.y,0)/pairs.length;
    const cu=pairs.reduce((s,p)=>s+p.u,0)/pairs.length,cv=pairs.reduce((s,p)=>s+p.v,0)/pairs.length;
    let xx=0,xy=0,yy=0,xu=0,yu=0,xv=0,yv=0;
    for(const p of pairs){const x=p.x-cx,y=p.y-cy,u=p.u-cu,v=p.v-cv;xx+=x*x;xy+=x*y;yy+=y*y;xu+=x*u;yu+=y*u;xv+=x*v;yv+=y*v;}
    const det=xx*yy-xy*xy;if(det<1)return null;
    const a=(xu*yy-yu*xy)/det,c=(yu*xx-xu*xy)/det,b=(xv*yy-yv*xy)/det,d=(yv*xx-xv*xy)/det;
    if(a*d-b*c<.65||a*d-b*c>1.45)return null;
    return {a,b,c,d,x:cu-a*cx-c*cy,y:cv-b*cx-d*cy};
  }
  function create(reference,w,h,inside){
    const features=[];
    for(let y=10;y<h-10;y+=8)for(let x=10;x<w-10;x+=8){
      if(!inside(x,y))continue;
      let xx=0,xy=0,yy=0;
      for(let dy=-4;dy<=4;dy+=2)for(let dx=-4;dx<=4;dx+=2){const i=(y+dy)*w+x+dx,gx=reference[i+1]-reference[i-1],gy=reference[i+w]-reference[i-w];xx+=gx*gx;xy+=gx*gy;yy+=gy*gy;}
      const energy=(xx+yy-Math.hypot(xx-yy,2*xy))/2;
      if(energy>500)features.push({x,y,energy});
    }
    // Distributed features prevent a hand or a single dart from driving registration.
    features.sort((a,b)=>b.energy-a.energy);
    const chosen=[];
    for(const f of features)if(chosen.every(p=>Math.hypot(p.x-f.x,p.y-f.y)>12)){chosen.push(f);if(chosen.length===64)break;}
    let pose={a:1,b:0,x:0,y:0};
    function track(frame){
      if(chosen.length<10)return {ok:false,reason:'Zu wenig Scheibenstruktur'};
      const pairs=[];
      for(const f of chosen){
        const [px,py]=map(pose,f.x,f.y);
        const cost=(u,v)=>{
          let sum=0,sq=0,n=0;
          for(let dy=-4;dy<=4;dy+=2)for(let dx=-4;dx<=4;dx+=2){
            const z=sample(frame,w,h,u+pose.a*dx+(pose.c??-pose.b)*dy,v+pose.b*dx+(pose.d??pose.a)*dy);
            if(!Number.isFinite(z))return Infinity;
            const d=z-reference[(f.y+dy)*w+f.x+dx];sum+=d;sq+=d*d;n++;
          }
          return Math.max(0,sq/n-(sum/n)**2);
        };
        let best=Infinity,u=0,v=0;
        for(let dy=-8;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){
          const c=cost(px+dx,py+dy);if(c<best){best=c;u=px+dx;v=py+dy;}
        }
        // Refine below a tracking pixel (one pixel here is several camera pixels).
        for(const step of [.5,.25,.125]){
          let bu=u,bv=v;
          for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
            const c=cost(u+dx*step,v+dy*step);if(c<best){best=c;bu=u+dx*step;bv=v+dy*step;}
          }u=bu;v=bv;
        }
        if(best<700)pairs.push({...f,u,v});
      }
      let inliers=[];
      for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){
        if(Math.hypot(pairs[i].x-pairs[j].x,pairs[i].y-pairs[j].y)<40)continue;
        const m=fit([pairs[i],pairs[j]]);if(!m)continue;
        const s=Math.hypot(m.a,m.b);if(s<.85||s>1.18||Math.abs(Math.atan2(m.b,m.a))>.22)continue;
        const good=pairs.filter(p=>{const q=map(m,p.x,p.y);return Math.hypot(q[0]-p.u,q[1]-p.v)<2.2;});
        if(good.length>inliers.length)inliers=good;
      }
      if(inliers.length<Math.max(10,chosen.length*.35))return {ok:false,reason:'Scheibe verdeckt oder Bewegung zu groß'};
      const xs=inliers.map(p=>p.x),ys=inliers.map(p=>p.y);
      if(Math.max(...xs)-Math.min(...xs)<w*.2||Math.max(...ys)-Math.min(...ys)<h*.2)return {ok:false,reason:'Scheibe nicht sicher sichtbar'};
      let next=fitAffine(inliers);
      if(!next)return {ok:false,reason:'Perspektive nicht sicher'};
      for(let pass=0;pass<3;pass++){
        const good=pairs.filter(p=>{const q=map(next,p.x,p.y);return Math.hypot(q[0]-p.u,q[1]-p.v)<1.1;});
        const fitted=fitAffine(good);if(!fitted||good.length<10)break;
        next=fitted;inliers=good;
      }
      if(inliers.length<Math.max(10,chosen.length*.35))return {ok:false,reason:'Zu wenig sichere Merkmale'};
      const offsets=inliers.map(p=>sample(frame,w,h,p.u,p.v)-reference[p.y*w+p.x]).sort((a,b)=>a-b);
      const exposure=offsets[Math.floor(offsets.length/2)]||0;
      // Refine the full pose against fixed image structure, with a robust loss
      // so newly arrived darts cannot pull the board registration.
      const cost=m=>{
        let total=0,n=0;
        for(let y=8;y<h-8;y+=3)for(let x=8;x<w-8;x+=3)if(inside(x,y)){
          const q=map(m,x,y),v=sample(frame,w,h,...q);
          if(!Number.isFinite(v))continue;
          const d=v-reference[y*w+x]-exposure;total+=Math.min(d*d,900);n++;
        }
        return n?total/n:Infinity;
      };
      let loss=cost(next);
      for(const step of [1,.5,.25,.125,.0625,.03125])for(let repeat=0;repeat<2;repeat++){
        for(const key of ['x','y','a','b','c','d']){
          let best=next;
          for(const sign of [-1,1]){
            const candidate={...next,[key]:next[key]+sign*step*(!['x','y'].includes(key)?.004:1)},value=cost(candidate);
            if(value<loss){loss=value;best=candidate;}
          }next=best;
        }
      }
      const error=Math.sqrt(inliers.reduce((s,p)=>{const q=map(next,p.x,p.y);return s+(q[0]-p.u)**2+(q[1]-p.v)**2;},0)/inliers.length);
      if(error>.75)return {ok:false,reason:'Bild verwischt'};
      // Independent whole-board validation prevents repetitive wires/fields from
      // producing a convincing but wrong local patch consensus.
      const deltas=[];
      for(let y=8;y<h-8;y+=5)for(let x=8;x<w-8;x+=5)if(inside(x,y)){
        const q=map(next,x,y),value=sample(frame,w,h,...q);
        if(!Number.isFinite(value))return {ok:false,reason:'Scheibe außerhalb des Bildes'};
        deltas.push(value-reference[y*w+x]);
      }
      deltas.sort((a,b)=>a-b);
      const offset=deltas[Math.floor(deltas.length/2)];
      const residual=deltas.map(d=>Math.abs(d-offset)).sort((a,b)=>a-b);
      if(residual[Math.floor(residual.length*.7)]>10||residual[Math.floor(residual.length*.9)]>24)
        return {ok:false,reason:'Scheibenstruktur passt nicht / Bild verwischt'};
      pose=next;
      return {ok:true,pose,error,count:inliers.length};
    }
    return {track,features:chosen.length};
  }
  function autoPoints(rgba,w,h){
    const pts=[];
    for(let y=2;y<h-2;y+=2)for(let x=2;x<w-2;x+=2){
      const i=(y*w+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];
      if((r>65&&r>g*1.45&&r>b*1.4)||(g>45&&g>r*1.25&&g>b*1.15))pts.push([x,y]);
    }
    if(pts.length<100)throw Error('Rote und grüne Ringe nicht eindeutig sichtbar. Bitte vier Punkte setzen.');
    let cx=0,cy=0;for(const [x,y]of pts){cx+=x;cy+=y;}cx/=pts.length;cy/=pts.length;
    let xx=0,xy=0,yy=0;for(const [x,y]of pts){xx+=(x-cx)**2;xy+=(x-cx)*(y-cy);yy+=(y-cy)**2;}xx/=pts.length;xy/=pts.length;yy/=pts.length;
    const angle=.5*Math.atan2(2*xy,xx-yy),c=Math.cos(angle),s=Math.sin(angle);
    const l1=(xx+yy+Math.hypot(xx-yy,2*xy))/2,l2=(xx+yy-Math.hypot(xx-yy,2*xy))/2;
    if(l2<100||l1/l2>4)throw Error('Scheibe bitte möglichst frontal aufnehmen oder manuell kalibrieren.');
    const radii=pts.map(([x,y])=>Math.hypot(((x-cx)*c+(y-cy)*s)/Math.sqrt(l1),(-(x-cx)*s+(y-cy)*c)/Math.sqrt(l2))).sort((a,b)=>a-b);
    const k=radii[Math.floor(radii.length*.98)],a=Math.sqrt(l1)*k,b=Math.sqrt(l2)*k;
    // Symmetric ellipse square root keeps the initial 20 direction at the top.
    const A=a*c*c+b*s*s,B=(a-b)*s*c,D=a*s*s+b*c*c;
    const bins=new Set(pts.filter(([x,y])=>{const z=Math.hypot(((x-cx)*c+(y-cy)*s)/a,(-(x-cx)*s+(y-cy)*c)/b);return z>.88&&z<1.08;}).map(([x,y])=>Math.floor((Math.atan2(y-cy,x-cx)+Math.PI)*12/Math.PI)));
    if(bins.size<20)throw Error('Doppelring nicht vollständig erkannt. Bitte manuell kalibrieren.');
    return [[cx-B,cy-D],[cx+A,cy+B],[cx+B,cy+D],[cx-A,cy-B]];
  }
  globalThis.dartPhoneTracking={create,autoPoints,map,sample};
})();

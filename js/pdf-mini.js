/* 0.77: Kleiner PDF-Schreiber ohne Fremdbibliothek (A4, Helvetica, Linien, Rechtecke, Umlaute).
   const d=dpPdf.doc(); d.text(x,y,'Hallo',{size:12,bold:true,align:'left'|'center'|'right',color:[r,g,b]}); d.line(...); d.rect(...); d.page(); d.blob() */
(function(){
'use strict';
const W={32:278,33:278,34:355,35:556,36:556,37:889,38:667,39:191,40:333,41:333,42:389,43:584,44:278,45:333,46:278,47:278,58:278,59:278,60:584,61:584,62:584,63:556,64:1015,
 65:667,66:667,67:722,68:722,69:667,70:611,71:778,72:722,73:278,74:500,75:667,76:556,77:833,78:722,79:778,80:667,81:778,82:722,83:667,84:611,85:722,86:667,87:944,88:667,89:667,90:611,
 91:278,92:278,93:278,94:469,95:556,96:333,97:556,98:556,99:500,100:556,101:556,102:278,103:556,104:556,105:222,106:222,107:500,108:222,109:833,110:556,111:556,112:556,113:556,114:333,115:500,116:278,117:556,118:500,119:722,120:500,121:500,122:500,123:334,124:260,125:334,126:584};
for(let c=48;c<=57;c++)W[c]=556;
const MAP={'€':0x80,'‚':0x82,'„':0x84,'…':0x85,'–':0x96,'—':0x97,'‘':0x91,'’':0x92,'“':0x93,'”':0x94,'•':0x95,'™':0x99};
/* Text → WinAnsi-Bytes (als Zeichenkette mit Codes 0–255); Emojis und Unbekanntes fallen weg */
function ansi(str){let out='';for(const ch of String(str==null?'':str)){const c=ch.codePointAt(0);
 if(MAP[ch]!=null)out+=String.fromCharCode(MAP[ch]);else if(c>=32&&c<=126||c>=160&&c<=255)out+=String.fromCharCode(c);else if(c===10)out+=' ';}
 return out.replace(/\s{2,}/g,' ');}
function width(str,size,bold){let w=0;for(const ch of ansi(str)){const c=ch.charCodeAt(0);w+=W[c]||(c>=192?(/[ÀÁÂÃÄÅÆ]/.test(ch)?667:/[ÒÓÔÕÖØ]/.test(ch)?778:/[ÙÚÛÜ]/.test(ch)?722:556):556);}return w/1000*size*(bold?1.06:1);}
const esc=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
const num=n=>(Math.round(n*100)/100).toString();
function doc(){
 const pages=[];let cur=null;const H=842;
 const d={W:595,H,
  page(){cur=[];pages.push(cur);return d;},
  text(x,y,str,o={}){const size=o.size||10,bold=!!o.bold;let s=ansi(str);
   if(o.max){while(s.length>1&&width(s,size,bold)>o.max)s=s.slice(0,-1);if(s!==ansi(str))s=s.replace(/\s*$/,'')+String.fromCharCode(0x85);}
   const w=width(s,size,bold);const X=o.align==='center'?x-w/2:o.align==='right'?x-w:x;
   const col=o.color||[0,0,0];cur.push(`${col.map(num).join(' ')} rg BT /${bold?'F2':'F1'} ${size} Tf ${num(X)} ${num(H-y)} Td (${esc(s)}) Tj ET`);return d;},
  line(x1,y1,x2,y2,o={}){const col=o.color||[0,0,0];cur.push(`${col.map(num).join(' ')} RG ${num(o.width||.6)} w ${num(x1)} ${num(H-y1)} m ${num(x2)} ${num(H-y2)} l S`);return d;},
  rect(x,y,w,h,o={}){const f=o.fill,s=o.stroke;if(f)cur.push(`${f.map(num).join(' ')} rg`);if(s)cur.push(`${s.map(num).join(' ')} RG ${num(o.width||.6)} w`);
   cur.push(`${num(x)} ${num(H-y-h)} ${num(w)} ${num(h)} re ${f&&s?'B':f?'f':'S'}`);return d;},
  width,
  bytes(){
   const objs=[];const add=s=>{objs.push(s);return objs.length;};
   const cat=add(''),pagesId=add(''),f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
   const kids=[];
   for(const p of pages){const content=p.join('\n');const c=add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));}
   objs[cat-1]=`<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
   objs[pagesId-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
   let out='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';const off=[];
   objs.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});
   const x=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('');
   out+=`trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info << /Producer (VereinsDart Pro) >> >>\nstartxref\n${x}\n%%EOF`;
   const u=new Uint8Array(out.length);for(let i=0;i<out.length;i++)u[i]=out.charCodeAt(i)&255;return u;},
  blob(){return new Blob([d.bytes()],{type:'application/pdf'});}
 };
 d.page();return d;
}
window.dpPdf={doc,ansi,width};
})();

/* 0.77: Liga-Spieltag – Mannschaftskampf gegen einen anderen Verein.
   Aufstellung (4 gegen 4), Einzel und Doppel nach Spielplan, Ergebnisse per Legs (oder Einzel direkt mit dem Scorer),
   Live-Stand und am Ende ein Spielbericht als PDF zum Teilen. Gespeichert wird auf diesem Gerät. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='dartpro.ligaday.v1';
const CLUB='TV 1880 Klein Ilsede';
const load=()=>{try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');return {days:Array.isArray(d.days)?d.days:[],active:d.active||null};}catch(_){return {days:[],active:null};}};
let S=load();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(_){}};
const FORMATS={
 '8E2D':{name:'Standard: 8 Einzel + 2 Doppel',short:'8 Einzel · 2 Doppel'},
 '4E2D':{name:'Kurz: 4 Einzel + 2 Doppel',short:'4 Einzel · 2 Doppel'},
 '16E4D':{name:'Lang: 16 Einzel (jeder gegen jeden) + 4 Doppel',short:'16 Einzel · 4 Doppel'}
};
function plan(f){
 const E=(a,b)=>({type:'E',a:[a],b:[b]}),D=(a1,a2,b1,b2)=>({type:'D',a:[a1,a2],b:[b1,b2]});
 const r0=[E(0,0),E(1,1),E(2,2),E(3,3)],d1=[D(0,1,0,1),D(2,3,2,3)];
 if(f==='4E2D')return [...r0,...d1];
 if(f==='16E4D'){const R=k=>[0,1,2,3].map(i=>E(i,(i+k)%4));return [...R(0),...R(1),...d1,...R(2),...R(3),D(0,2,1,3),D(1,3,0,2)];}
 return [...r0,...d1,E(0,1),E(1,0),E(2,3),E(3,2)];
}
const need=d=>Math.floor(d.bestOf/2)+1;
const done=(d,g)=>g.la>=need(d)||g.lb>=need(d);
function score(d){let a=0,b=0,la=0,lb=0,s180=[0,0],hf=[0,0];for(const g of d.games){if(done(d,g)){if(g.la>g.lb)a++;else b++;}la+=g.la;lb+=g.lb;s180[0]+=+g.s180a||0;s180[1]+=+g.s180b||0;hf[0]=Math.max(hf[0],+g.hfa||0);hf[1]=Math.max(hf[1],+g.hfb||0);}return {a,b,la,lb,s180,hf,played:d.games.filter(g=>done(d,g)).length};}
const names=(team,idx)=>idx.map(i=>team[i]?.name||'?').join(' / ');
const members=()=>{try{return (typeof clubDatabase!=='undefined'&&Array.isArray(clubDatabase)?clubDatabase:[]).filter(p=>p&&p.name&&!/^test\b/i.test(p.name)).slice().sort((x,y)=>String(x.name).localeCompare(String(y.name),'de'));}catch(_){return [];}};
const fmtDate=iso=>{try{return new Date(iso+'T12:00:00').toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'});}catch(_){return iso;}};
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
const cur=()=>S.days.find(d=>d.id===S.open)||null;

/* ---------- Oberfläche ---------- */
const root=document.createElement('div');root.id='ls-app';root.className='ls-app';root.hidden=true;document.body.append(root);
let screen='list';
function open(id){S.open=id||S.open||null;screen=id?'play':'list';root.hidden=false;document.body.classList.add('ls-open');render();}
function close(){root.hidden=true;document.body.classList.remove('ls-open');}
function head(title,back){return `<header class="ls-head"><button type="button" class="ls-back" data-ls="${back||'close'}" aria-label="Zurück">←</button><h2>${title}</h2><button type="button" class="ls-x" data-ls="close" aria-label="Schließen">✕</button></header>`;}
function render(){
 if(screen==='setup')return renderSetup();
 if(screen==='play'&&cur())return renderPlay();
 screen='list';
 root.innerHTML=`${head('🏟️ Liga-Spieltag')}<div class="ls-body">
 <p class="ls-intro">Mannschaftskampf gegen einen anderen Verein: Aufstellung, Einzel &amp; Doppel, Live-Stand und am Ende der <b>Spielbericht als PDF</b>.</p>
 <button type="button" class="ls-btn ls-primary ls-wide" data-ls="new">➕ Neuer Spieltag</button>
 ${S.days.length?`<h3 class="ls-h3">Bisherige Spieltage</h3><div class="ls-list">${S.days.slice().sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(d=>{const r=score(d);const home=d.home;const L=home?d.our:d.opp,R=home?d.opp:d.our,a=home?r.a:r.b,b=home?r.b:r.a;
  const res=r.played===d.games.length?(r.a>r.b?'win':r.a<r.b?'loss':'draw'):'live';
  return `<button type="button" class="ls-day ${res}" data-ls-day="${esc(d.id)}"><span class="ls-dd">${esc(fmtDate(d.date))}${d.league?' · '+esc(d.league):''}</span><b>${esc(L)} <i>${a} : ${b}</i> ${esc(R)}</b><small>${res==='live'?'⏳ läuft · '+r.played+'/'+d.games.length+' Spiele':res==='win'?'✅ Sieg':res==='loss'?'❌ Niederlage':'🤝 Unentschieden'}</small></button>`;}).join('')}</div>`:'<p class="ls-empty">Noch kein Spieltag angelegt.</p>'}
 </div>`;
}
function renderSetup(){
 const M=members();const opts=sel=>`<option value="">– wählen –</option>${M.map(p=>`<option value="${esc(p.id)}"${String(sel)===String(p.id)?' selected':''}>${esc(p.name)}</option>`).join('')}<option value="guest"${sel==='guest'?' selected':''}>Gast (Name eingeben)</option>`;
 const me=window.dartAuth?.playerId;
 root.innerHTML=`${head('Neuer Spieltag','list')}<form class="ls-body ls-form" id="ls-form">
 <fieldset><legend>Begegnung</legend>
  <label>Liga / Wettbewerb<input name="league" placeholder="z. B. Kreisliga Peine" maxlength="60"></label>
  <div class="ls-row"><label>Datum<input name="date" type="date" value="${today()}" required></label>
  <label>Wir spielen<select name="home"><option value="1">🏠 Heim</option><option value="0">🚌 Auswärts</option></select></label></div>
  <label>Unser Team<input name="our" value="${esc(CLUB)}" maxlength="60" required></label>
  <label>Gegner<input name="opp" placeholder="Name des Gegners" maxlength="60" required></label>
  <label>Spielort<input name="venue" placeholder="z. B. Vereinsheim" maxlength="80"></label>
 </fieldset>
 <fieldset><legend>Modus</legend>
  <label>Spielplan<select name="format">${Object.entries(FORMATS).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select></label>
  <div class="ls-row"><label>Distanz<select name="bestOf"><option value="3">Best of 3 Legs</option><option value="5">Best of 5 Legs</option><option value="1">1 Leg</option></select></label>
  <label>Startpunkte<select name="start"><option>501</option><option>301</option><option>701</option></select></label></div>
 </fieldset>
 <fieldset><legend>Unsere Aufstellung</legend>
  ${[0,1,2,3].map(i=>`<div class="ls-row ls-pl"><span class="ls-n">${i+1}</span><select name="a${i}">${opts(i===0&&me!=null?me:'')}</select><input name="ag${i}" placeholder="Gastname" maxlength="30" hidden></div>`).join('')}
 </fieldset>
 <fieldset><legend>Aufstellung Gegner</legend>
  ${[0,1,2,3].map(i=>`<div class="ls-row ls-pl"><span class="ls-n">${i+1}</span><input name="b${i}" placeholder="Spieler ${i+1}" maxlength="30" required></div>`).join('')}
 </fieldset>
 <fieldset><legend>Kapitäne (für den Spielbericht)</legend>
  <div class="ls-row"><label>Unser Kapitän<input name="capA" maxlength="40"></label><label>Kapitän Gegner<input name="capB" maxlength="40"></label></div>
 </fieldset>
 <p class="ls-err" id="ls-err"></p>
 <button type="submit" class="ls-btn ls-primary ls-wide">🎯 Spieltag starten</button>
 </form>`;
 const f=$('ls-form');
 f.addEventListener('change',e=>{const m=/^a(\d)$/.exec(e.target.name||'');if(m){const g=f.elements['ag'+m[1]];g.hidden=e.target.value!=='guest';if(!g.hidden)g.focus();}});
 f.addEventListener('submit',e=>{e.preventDefault();const v=n=>String(f.elements[n].value||'').trim();
  const our=[];for(let i=0;i<4;i++){const s=v('a'+i);if(!s){$('ls-err').textContent=`Bitte Spieler ${i+1} unserer Aufstellung wählen.`;return;}
   if(s==='guest'){const n=v('ag'+i);if(!n){$('ls-err').textContent=`Bitte den Namen für Gast ${i+1} eingeben.`;return;}our.push({id:null,name:n});}
   else{const p=M.find(x=>String(x.id)===s);our.push({id:p.id,name:p.name});}}
  const ids=our.filter(p=>p.id!=null).map(p=>String(p.id));if(new Set(ids).size!==ids.length){$('ls-err').textContent='Ein Spieler ist doppelt aufgestellt.';return;}
  const opp=[0,1,2,3].map(i=>({name:v('b'+i)}));
  const d={id:'ld'+Date.now().toString(36),created:Date.now(),date:v('date')||today(),home:v('home')==='1',our:v('our')||CLUB,opp:v('opp'),league:v('league'),venue:v('venue'),format:v('format'),bestOf:+v('bestOf')||3,start:+v('start')||501,capA:v('capA'),capB:v('capB'),A:our,B:opp,
   games:plan(v('format')).map((g,i)=>({...g,no:i+1,la:0,lb:0,s180a:0,s180b:0,hfa:0,hfb:0}))};
  S.days.push(d);S.open=d.id;save();screen='play';render();});
}
function renderPlay(){
 const d=cur();const r=score(d);const n=need(d);
 const L=d.home?{name:d.our,p:r.a}:{name:d.opp,p:r.b},R=d.home?{name:d.opp,p:r.b}:{name:d.our,p:r.a};
 const all=r.played===d.games.length;
 root.innerHTML=`${head('🏟️ '+esc(d.league||'Liga-Spieltag'),'list')}<div class="ls-body">
 <div class="ls-board"><div class="ls-team"><small>${d.home?'Heim':'Gast'}</small><b>${esc(L.name)}</b></div><div class="ls-score">${L.p}<i>:</i>${R.p}</div><div class="ls-team r"><small>${d.home?'Gast':'Heim'}</small><b>${esc(R.name)}</b></div>
 <p class="ls-meta">${esc(fmtDate(d.date))}${d.venue?' · '+esc(d.venue):''} · ${esc(FORMATS[d.format]?.short||'')} · Best of ${d.bestOf} · ${d.start}</p>
 <p class="ls-meta">${r.played}/${d.games.length} Spiele · Legs ${d.home?r.la:r.lb}:${d.home?r.lb:r.la}${r.s180[0]+r.s180[1]?` · 180er ${d.home?r.s180[0]:r.s180[1]}:${d.home?r.s180[1]:r.s180[0]}`:''}</p></div>
 ${all?`<div class="ls-final ${r.a>r.b?'win':r.a<r.b?'loss':'draw'}">${r.a>r.b?'🏆 Sieg für '+esc(d.our)+'!':r.a<r.b?'Niederlage gegen '+esc(d.opp):'🤝 Unentschieden'}</div>`:''}
 <div class="ls-actions"><button type="button" class="ls-btn ls-primary" data-ls="pdf">📄 Spielbericht (PDF)</button><button type="button" class="ls-btn" data-ls="text">📲 Ergebnis als Text</button></div>
 <div class="ls-games">${d.games.map((g,i)=>{const fin=done(d,g);const ours=names(d.A,g.a),theirs=names(d.B,g.b);
  const left=d.home?{n:ours,l:g.la,s:'a'}:{n:theirs,l:g.lb,s:'b'},right=d.home?{n:theirs,l:g.lb,s:'b'}:{n:ours,l:g.la,s:'a'};
  const win=fin?(g.la>g.lb?'a':'b'):'';
  return `<article class="ls-game ${fin?'fin':''}" data-g="${i}"><div class="ls-gh"><span>#${g.no} ${g.type==='D'?'Doppel':'Einzel'}</span>${fin?'<em>✓ fertig</em>':g.la+g.lb?'<em class="lv">läuft</em>':''}</div>
  <div class="ls-gr"><b class="${win===left.s?'w':''}">${esc(left.n)}</b>
   <span class="ls-step"><button type="button" data-leg="${left.s}-" aria-label="Leg weniger">−</button><output>${left.l}</output><button type="button" data-leg="${left.s}+" aria-label="Leg mehr"${fin?' disabled':''}>+</button></span>
   <i>:</i>
   <span class="ls-step"><button type="button" data-leg="${right.s}-" aria-label="Leg weniger">−</button><output>${right.l}</output><button type="button" data-leg="${right.s}+" aria-label="Leg mehr"${fin?' disabled':''}>+</button></span>
   <b class="r ${win===right.s?'w':''}">${esc(right.n)}</b></div>
  <details class="ls-more"><summary>Statistik${(+g.s180a||+g.s180b||+g.hfa||+g.hfb)?' ✓':''}${g.avga?` · Ø ${g.avga} / ${g.avgb}`:''}</summary>
   <div class="ls-stat"><label>180er ${esc(d.home?'Heim':'Gast')}<input type="number" min="0" max="20" data-st="${left.s==='a'?'s180a':'s180b'}" value="${+g[left.s==='a'?'s180a':'s180b']||0}"></label><label>180er ${esc(d.home?'Gast':'Heim')}<input type="number" min="0" max="20" data-st="${right.s==='a'?'s180a':'s180b'}" value="${+g[right.s==='a'?'s180a':'s180b']||0}"></label>
   <label>Highfinish ${esc(d.home?'Heim':'Gast')}<input type="number" min="0" max="170" data-st="${left.s==='a'?'hfa':'hfb'}" value="${+g[left.s==='a'?'hfa':'hfb']||''}" placeholder="ab 100"></label><label>Highfinish ${esc(d.home?'Gast':'Heim')}<input type="number" min="0" max="170" data-st="${right.s==='a'?'hfa':'hfb'}" value="${+g[right.s==='a'?'hfa':'hfb']||''}" placeholder="ab 100"></label></div></details>
  ${g.type==='E'&&!fin&&window.dartTrainingUI?`<button type="button" class="ls-play" data-ls="scorer">▶ Mit dem Scorer spielen</button>`:''}${canFix(d,i)?`<button type="button" class="ls-play" data-ls="fix">↩ Vertippt? Im Scorer korrigieren</button>`:''}</article>`;}).join('')}</div>
 <button type="button" class="ls-btn ls-danger ls-wide" data-ls="delete">🗑 Spieltag löschen</button>
 <p class="ls-hint">Wird auf diesem Gerät gespeichert. Ein Spiel ist fertig, sobald eine Seite ${n} ${n===1?'Leg':'Legs'} hat.</p></div>`;
}
root.addEventListener('click',e=>{
 const a=e.target.closest('[data-ls]')?.dataset.ls;const day=e.target.closest('[data-ls-day]')?.dataset.lsDay;
 if(day){S.open=day;screen='play';render();return;}
 const gEl=e.target.closest('[data-g]');const d=cur();
 const leg=e.target.closest('[data-leg]')?.dataset.leg;
 if(leg&&gEl&&d){const g=d.games[+gEl.dataset.g];const k=leg[0]==='a'?'la':'lb';const plus=leg[1]==='+';
  if(plus){if(done(d,g))return;g[k]++;}else g[k]=Math.max(0,g[k]-1);
  save();const st=root.scrollTop;renderPlay();root.scrollTop=st;
  if(plus&&done(d,g)){const r=score(d);toast(`#${g.no} fertig · Stand ${d.home?r.a:r.b}:${d.home?r.b:r.a}`);}return;}
 if(!a)return;
 if(a==='close')close();
 else if(a==='list'){screen='list';S.open=null;render();}
 else if(a==='new'){screen='setup';render();}
 else if(a==='pdf')pdf(d);
 else if(a==='text')shareText(d);
 else if(a==='delete'){if(d&&confirm('Diesen Spieltag wirklich löschen?')){S.days=S.days.filter(x=>x.id!==d.id);S.open=null;save();screen='list';render();}}
 else if(a==='fix'){close();try{switchView('bot');}catch(_){}}
 else if(a==='scorer'&&gEl&&d)playScorer(d,+gEl.dataset.g);
});
root.addEventListener('change',e=>{const st=e.target.dataset?.st;const gEl=e.target.closest('[data-g]');const d=cur();if(!st||!gEl||!d)return;const g=d.games[+gEl.dataset.g];g[st]=Math.max(0,Math.min(st.startsWith('hf')?170:20,parseInt(e.target.value,10)||0));save();});
function toast(t){let el=$('ls-toast');if(!el){el=document.createElement('div');el.id='ls-toast';el.className='ls-toast';document.body.append(el);}el.textContent=t;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>el.hidden=true,2600);}

/* ---------- Einzel mit dem Scorer ---------- */
function playScorer(d,i){
 const g=d.games[i];const a=d.A[g.a[0]],b=d.B[g.b[0]];
 // „member:“ wie in der Trainingsauswahl, sonst fehlt das Spiel in Statistik und Gutschrift.
 const ok=window.dartTrainingUI.prepare({mode:'x01',players:[{id:a.id!=null?'member:'+a.id:'guest:'+a.name,name:a.name},{id:'guest:ls-'+b.name,name:b.name+' ('+d.opp+')'}],bestOf:d.bestOf,start:d.start,tag:'ligaday:'+d.id+':'+i});
 if(!ok){alert('Der Scorer konnte nicht gestartet werden.');return;}
 S.active={day:d.id,g:i};save();close();try{switchView('bot');}catch(_){}
 setTimeout(()=>{try{window.dartTrainingUI.render();}catch(_){}},200);
}
const pill=document.createElement('button');pill.type='button';pill.id='ls-pill';pill.className='ls-pill';pill.hidden=true;document.body.append(pill);
pill.onclick=()=>{open(S.active?.day);};
// Ergebnis aus dem Scorer; bei Gleichstand nach Legs bleibt das Spiel offen.
function scorerResult(d,st){
 const [p,q]=st.players,pl=p.legs||0,ql=q.legs||0,n=need(d);
 const avg=x=>x.darts?(3*x.total/x.darts).toFixed(1):'';
 const r={la:Math.min(n,pl),lb:Math.min(n,ql),avga:avg(p),avgb:avg(q)};
 if(!done(d,r)){if(pl>ql)r.la=n;else if(ql>pl)r.lb=n;}
 return r;
}
const linked=(A,d)=>{const st=window.dartTrainingUI?.getState?.();return st&&st.tag==='ligaday:'+d.id+':'+A.g?st:null;};
const canFix=(d,i)=>{const A=S.active;return !!(A?.res&&A.day===d.id&&A.g===i&&linked(A,d)&&$('tr-arena')&&!$('tr-arena').hidden);};
/* Die Verknüpfung bleibt auch nach Spielende bestehen: Wird im Scorer „Letzte Eingabe zurück“ getippt, geht das Spiel
   hier wieder auf und das korrigierte Ergebnis ersetzt das alte. Von Hand geänderte Legs haben Vorrang. */
function watch(){
 const A=S.active;if(!A){pill.hidden=true;return;}
 const d=S.days.find(x=>x.id===A.day),g=d?.games[A.g];
 if(!g){S.active=null;save();pill.hidden=true;return;}
 // Nach dem Neuladen ist das Training erst nach der Anmeldung wieder da: Verknüpfung behalten, nur ausblenden.
 const st=linked(A,d);if(!st){pill.hidden=true;return;}
 if(A.res&&(g.la!==A.res.la||g.lb!==A.res.lb)){S.active=null;save();pill.hidden=true;return;}
 if(!st.done){
  if(A.res){Object.assign(g,A.prev);A.res=null;A.fixed=true;save();toast(`↩ Spiel #${g.no} ist wieder offen`);}
  pill.textContent=`🏟️ Liga-Spiel #${g.no} läuft · Spieltag öffnen`;pill.hidden=!root.hidden;return;
 }
 pill.hidden=true;
 const r=scorerResult(d,st);if(A.res&&JSON.stringify(A.res)===JSON.stringify(r))return;
 const fixed=A.fixed||!!A.res;
 if(!A.res)A.prev={la:g.la,lb:g.lb,avga:g.avga||'',avgb:g.avgb||''};
 Object.assign(g,r);A.res=r;A.fixed=false;save();
 const t=score(d);toast(`🏟️ Spiel #${g.no} ${fixed?'korrigiert':'eingetragen'}: ${d.home?g.la:g.lb}:${d.home?g.lb:g.la} · Stand ${d.home?t.a:t.b}:${d.home?t.b:t.a}`);
 setTimeout(()=>{if(S.active===A&&A.res&&linked(A,d)?.done)open(d.id);},1600);
}
setInterval(watch,1500);

/* ---------- Ergebnis als Text ---------- */
function summary(d){const r=score(d);const L=d.home?d.our:d.opp,R=d.home?d.opp:d.our;const a=d.home?r.a:r.b,b=d.home?r.b:r.a;
 const lines=[`🏟️ ${d.league||'Liga-Spieltag'} · ${fmtDate(d.date)}`,`${L} ${a} : ${b} ${R}`,`Legs ${d.home?r.la:r.lb}:${d.home?r.lb:r.la}${r.s180[0]+r.s180[1]?` · 180er ${d.home?r.s180[0]:r.s180[1]}:${d.home?r.s180[1]:r.s180[0]}`:''}`,''];
 for(const g of d.games){const o=names(d.A,g.a),t=names(d.B,g.b);const l=d.home?o:t,rr=d.home?t:o,x=d.home?g.la:g.lb,y=d.home?g.lb:g.la;lines.push(`#${g.no} ${g.type==='D'?'D':'E'} ${l} ${done(d,g)?x+':'+y:'–'} ${rr}`);}
 lines.push('','Erstellt mit VereinsDart Pro');return lines.join('\n');}
async function shareText(d){const t=summary(d);try{if(navigator.share){await navigator.share({text:t});return;}}catch(_){return;}try{await navigator.clipboard.writeText(t);toast('Ergebnis kopiert – in WhatsApp einfügen');}catch(_){prompt('Ergebnis kopieren:',t);}}

/* ---------- Spielbericht als PDF ---------- */
function report(d){
 const P=window.dpPdf.doc();const r=score(d);const W=595,M=40;
 const H={name:d.home?d.our:d.opp,team:d.home?d.A:d.B,cap:d.home?d.capA:d.capB,p:d.home?r.a:r.b,l:d.home?r.la:r.lb,s:d.home?r.s180[0]:r.s180[1],hf:d.home?r.hf[0]:r.hf[1]};
 const G={name:d.home?d.opp:d.our,team:d.home?d.B:d.A,cap:d.home?d.capB:d.capA,p:d.home?r.b:r.a,l:d.home?r.lb:r.la,s:d.home?r.s180[1]:r.s180[0],hf:d.home?r.hf[1]:r.hf[0]};
 const dark=[.09,.11,.16],grey=[.45,.47,.52],green=[.13,.55,.27],red=[.75,.16,.16];
 P.rect(0,0,W,92,{fill:dark});
 P.text(M,40,'SPIELBERICHT',{size:24,bold:true,color:[1,1,1]});
 P.text(M,62,(d.league||'Liga-Spieltag')+' · '+fmtDate(d.date)+(d.venue?' · '+d.venue:''),{size:11,color:[.8,.85,.9],max:W-2*M});
 P.text(W-M,40,'VereinsDart Pro',{size:10,align:'right',color:[.98,.8,.2],bold:true});
 P.text(W-M,56,FORMATS[d.format]?.short+' · Best of '+d.bestOf+' · '+d.start+' Double Out',{size:9,align:'right',color:[.8,.85,.9]});
 // Ergebnis
 let y=128;
 P.text(M,y-14,'HEIM',{size:8,color:grey,bold:true});P.text(W-M,y-14,'GAST',{size:8,color:grey,bold:true,align:'right'});
 P.text(M,y+6,H.name,{size:15,bold:true,max:200});P.text(W-M,y+6,G.name,{size:15,bold:true,align:'right',max:200});
 P.text(W/2,y+12,H.p+' : '+G.p,{size:34,bold:true,align:'center'});
 y+=34;P.text(W/2,y,`Legs ${H.l} : ${G.l}   ·   180er ${H.s} : ${G.s}   ·   Highfinish ${H.hf||'–'} : ${G.hf||'–'}`,{size:9.5,align:'center',color:grey});
 const all=r.played===d.games.length;
 y+=18;P.text(W/2,y,all?(H.p>G.p?'Sieger: '+H.name:H.p<G.p?'Sieger: '+G.name:'Unentschieden'):`Stand nach ${r.played} von ${d.games.length} Spielen`,{size:11,bold:true,align:'center',color:all?green:red});
 // Aufstellung
 y+=28;P.text(M,y,'Aufstellung',{size:12,bold:true});y+=6;P.line(M,y,W-M,y,{color:[.8,.8,.8]});y+=16;
 for(let i=0;i<4;i++){P.text(M,y,`${i+1}.  ${H.team[i]?.name||''}`,{size:10,max:240});P.text(W/2+10,y,`${i+1}.  ${G.team[i]?.name||''}`,{size:10,max:240});y+=15;}
 // Spiele
 y+=12;P.text(M,y,'Spiele',{size:12,bold:true});y+=8;
 const cols=[M,M+28,M+76,M+282,M+348,M+418,M+470];
 P.rect(M,y,W-2*M,18,{fill:[.93,.94,.96]});
 const hy=y+12.5;
 P.text(cols[0]+4,hy,'Nr',{size:8.5,bold:true});P.text(cols[1],hy,'Art',{size:8.5,bold:true});P.text(cols[2],hy,'Heim',{size:8.5,bold:true});
 P.text(cols[3]+28,hy,'Legs',{size:8.5,bold:true,align:'center'});P.text(cols[4],hy,'Gast',{size:8.5,bold:true});P.text(W-M-74,hy,'180',{size:8.5,bold:true,align:'center'});P.text(W-M-26,hy,'HF',{size:8.5,bold:true,align:'center'});
 y+=18;
 const rows=d.games.length;const rh=rows>12?17:20;
 d.games.forEach((g,i)=>{
  if(y>H_LIMIT){P.page();y=50;}
  const o=names(d.A,g.a),t=names(d.B,g.b);const hn=d.home?o:t,gn=d.home?t:o,hl=d.home?g.la:g.lb,gl=d.home?g.lb:g.la;
  const s1=d.home?g.s180a:g.s180b,s2=d.home?g.s180b:g.s180a,h1=d.home?g.hfa:g.hfb,h2=d.home?g.hfb:g.hfa;const fin=done(d,g);
  if(i%2)P.rect(M,y,W-2*M,rh,{fill:[.975,.977,.985]});
  const ty=y+rh/2+3.5;
  P.text(cols[0]+4,ty,String(g.no),{size:9.5});P.text(cols[1],ty,g.type==='D'?'Doppel':'Einzel',{size:9.5,color:grey});
  P.text(cols[2],ty,hn,{size:9.5,bold:fin&&hl>gl,max:200});
  P.text(cols[3]+28,ty,fin?`${hl} : ${gl}`:'–',{size:10,bold:true,align:'center'});
  P.text(cols[4],ty,gn,{size:9.5,bold:fin&&gl>hl,max:W-M-90-cols[4]});
  P.text(W-M-74,ty,(+s1||+s2)?`${+s1||0}:${+s2||0}`:'',{size:9,align:'center',color:grey});
  P.text(W-M-26,ty,(+h1||+h2)?`${+h1||'–'}/${+h2||'–'}`:'',{size:9,align:'center',color:grey});
  y+=rh;});
 P.line(M,y,W-M,y,{color:[.8,.8,.8]});
 // Unterschriften
 y=Math.max(y+50,700);if(y>790){P.page();y=120;}
 P.line(M,y,M+220,y);P.line(W-M-220,y,W-M,y);
 P.text(M,y+13,'Kapitän Heim'+(H.cap?': '+H.cap:''),{size:9,color:grey,max:220});P.text(W-M-220,y+13,'Kapitän Gast'+(G.cap?': '+G.cap:''),{size:9,color:grey,max:220});
 P.text(W/2,822,'Erstellt mit VereinsDart Pro · '+new Date().toLocaleString('de-DE'),{size:7.5,align:'center',color:grey});
 return P;
}
const H_LIMIT=760;
async function pdf(d){
 if(!d||!window.dpPdf)return;const P=report(d);const blob=P.blob();
 const fn=`Spielbericht_${d.date}_${String(d.home?d.our:d.opp).replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g,'-')}_vs_${String(d.home?d.opp:d.our).replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g,'-')}.pdf`.slice(0,120);
 const file=new File([blob],fn,{type:'application/pdf'});
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Spielbericht'});return;}}catch(e){if(e&&e.name==='AbortError')return;}
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fn;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('📄 Spielbericht gespeichert');
}

/* ---------- Einstieg auf der Startseite ---------- */
function mount(){const links=document.querySelector('#view-home .home-links');if(!links||$('ls-home'))return;
 const b=document.createElement('button');b.type='button';b.id='ls-home';b.innerHTML='<span class="club-icon" aria-hidden="true">⚑</span><strong>Liga-Spieltag</strong><span>Mannschaft &amp; Spielbericht</span>';b.onclick=()=>open();links.append(b);}
mount();setTimeout(mount,1500);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!root.hidden)close();});
window.dpLeagueDay={open,close,plan,score,report,summary,state:()=>S};
})();

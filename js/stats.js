/* Statistik & Entwicklung (0.64) im Reiter „Rangliste“:
   Verbesserungs-Rangliste, Verlauf je Spieler mit Diagrammen, Aktivität im Verein.
   Daten: Turnierspiele (dartResultsData) und Training (rpc dart_stats). Rechnen: stats-core.js. */
(function(){
'use strict';
const S=window.dartStatsCore,host=document.getElementById('view-stats');
if(!S||!host)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=1)=>v==null||!Number.isFinite(v)?'–':v.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
const member=()=>{try{return !!(isMember||isAdmin);}catch(_){return false;}};
const club=()=>{try{return Array.isArray(clubDatabase)?clubDatabase:[];}catch(_){return [];}};
const nameOf=id=>club().find(p=>Number(p.id)===Number(id))?.name||'Spieler #'+id;

// ---------- Eintragen (aus dem Training), mit Warteschlange für Offline ----------
const QKEY='dartpro.stats.queue';
function queue(){try{return JSON.parse(localStorage.getItem(QKEY)||'[]');}catch(_){return [];}}
function saveQueue(q){try{localStorage.setItem(QKEY,JSON.stringify(q.slice(-50)));}catch(_){}}
// 0.77f: Ein fertiges Spiel wartet kurz, damit „Rückgängig“ es noch zurückziehen kann (sonst zählt es doppelt).
const HOLD_MS=15000;let sending=null,again=false,holdTimer=null;
async function flush(now){
 if(sending){again=true;return;}
 const all=queue();if(!all.length||!member()||!navigator.onLine)return;
 // Obergrenze HOLD_MS: auch bei verstellter Geräteuhr bleibt nichts dauerhaft liegen.
 const wait=x=>now===true||!x.hold?0:Math.min(HOLD_MS,x.hold-Date.now()),q=all.filter(x=>wait(x)<=0),held=all.filter(x=>wait(x)>0);
 clearTimeout(holdTimer);if(held.length)holdTimer=setTimeout(flush,Math.min(...held.map(wait))+50);
 if(!q.length)return;
 const done=new Set();sending=new Set(q.map(x=>x.id));
 for(const {hold,...item} of q){try{const {data,error}=await supabaseClient.rpc('dart_stats',{action:'add',p:item});
  if(!(error||data?.error&&!/Tageslimit|Bereich|Ungültig/.test(data.error)))done.add(item.id);}catch(_){}}
 // Warteschlange neu lesen: Während des Sendens kann ein Spiel dazugekommen sein.
 sending=null;saveQueue(queue().filter(x=>!done.has(x.id)));
 if(done.size){state.loadedAt=0;if(visible())load();}
 if(again){again=false;flush();}
}
function record(summary){const id=crypto.randomUUID();saveQueue([...queue(),{id,hold:Date.now()+HOLD_MS,...summary}]);flush();return id;}
// true: Eintrag war noch nicht unterwegs und ist entfernt. false: schon (vielleicht) auf dem Server.
function withdraw(id){const q=queue();if(sending?.has(id)||!q.some(x=>x.id===id))return false;saveQueue(q.filter(x=>x.id!==id));return true;}

// ---------- Daten ----------
const state={tab:'rank',sort:'delta',player:null,games:[],training:[],volume:[],since:null,me:null,hide:false,loadedAt:0,error:'',busy:false};
async function load(){
 if(state.busy||!member())return render();
 state.busy=true;
 try{
  const [games,{data,error}]=await Promise.all([window.dartResultsData?window.dartResultsData.load():Promise.resolve([]),supabaseClient.rpc('dart_stats',{action:'read'})]);
  state.games=games||[];
  if(error||data?.error){state.training=[];state.volume=[];state.error=/function|schema/i.test(error?.message||'')?'Die Trainingsstatistik ist auf dem Server noch nicht eingerichtet. Turnierwerte werden trotzdem angezeigt.':(data?.error||'Training konnte nicht geladen werden.');}
  else{state.error='';state.me=data.me;state.hide=!!data.hide;state.since=data.since?new Date(data.since).getTime():null;
   state.training=(data.training||[]).map(([player,mode,darts,value,extra,t])=>({player:Number(player),mode,darts:Number(darts),value:Number(value),extra:extra||{},t:new Date(t).getTime()}));
   state.volume=(data.volume||[]).map(([player,darts,t])=>({player:Number(player),darts:Number(darts),t:new Date(t).getTime()}));}
  if(state.player==null)state.player=state.me??window.dartAuth?.playerId??null;
  state.loadedAt=Date.now();
 }catch(e){state.error='Statistik konnte nicht geladen werden.';}
 finally{state.busy=false;}
 render();
}

// ---------- Diagramme (SVG, ohne Bibliothek) ----------
function sparkline(values){
 const pts=values.map((v,i)=>[i,v]).filter(([,v])=>v!=null);if(pts.length<2)return '<span class="st-muted">–</span>';
 const vs=pts.map(p=>p[1]),min=Math.min(...vs),max=Math.max(...vs),span=max-min||1,w=96,h=26,n=values.length-1||1;
 const xy=pts.map(([i,v])=>[(i/n*(w-6)+3).toFixed(1),(h-3-(v-min)/span*(h-6)).toFixed(1)]);
 const up=vs.at(-1)>=vs[0];
 return `<svg class="st-spark ${up?'up':'down'}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${xy.map(p=>p.join(',')).join(' ')}"/><circle cx="${xy.at(-1)[0]}" cy="${xy.at(-1)[1]}" r="2.6"/></svg>`;
}
// Schmale Bildschirme: kleinere Zeichenfläche, damit die Beschriftung lesbar bleibt.
const narrow=()=>(section.clientWidth||window.innerWidth)<560;
const wk=t=>new Date(t).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'});
function lineChart(weeks){
 const series=[['turnier','Turnier','st-c1'],['training','Training','st-c2']];
 const vals=weeks.flatMap(w=>series.map(([k])=>w[k].avg)).filter(v=>v!=null);
 if(!vals.length)return '<p class="st-empty">Noch keine Average-Werte in den letzten Wochen.</p>';
 const W=narrow()?360:640,H=narrow()?200:230,L=34,R=24,T=14,B=30,step=narrow()?5:3,lo=Math.max(0,Math.floor((Math.min(...vals)-5)/10)*10),hi=Math.ceil((Math.max(...vals)+5)/10)*10;
 const x=i=>L+i*(W-L-R)/(weeks.length-1||1),y=v=>T+(hi-v)/(hi-lo||1)*(H-T-B);
 let g='';
 for(let v=lo;v<=hi;v+=10)g+=`<line class="st-grid" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text class="st-axis" x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
 weeks.forEach((w,i)=>{if(i%step===0&&weeks.length-1-i>=step/2||i===weeks.length-1)g+=`<text class="st-axis" x="${x(i)}" y="${H-10}" text-anchor="${i===weeks.length-1?'end':'middle'}">${wk(w.from)}</text>`;});
 for(const [k,label,cls] of series){
  let path='',open=false;
  weeks.forEach((w,i)=>{const v=w[k].avg;if(v==null){open=false;return;}path+=(open?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1);open=true;});
  g+=`<path class="st-line ${cls}" d="${path}"/>`;
  weeks.forEach((w,i)=>{const v=w[k].avg;if(v==null)return;g+=`<circle class="st-dot ${cls}" cx="${x(i)}" cy="${y(v)}" r="4"><title>${label} · Woche ab ${wk(w.from)}: Ø ${fmt(v)} (${w[k].darts} Darts)</title></circle>`;});
 }
 return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average je Woche, Turnier und Training">${g}</svg>
  <div class="st-legend"><span class="st-c1">● Turnier</span><span class="st-c2">● Training</span><span class="st-muted">Ø Average je Woche · Punkt antippen für Details</span></div>`;
}
function barChart(vol){
 const max=Math.max(0,...vol.map(v=>v.darts));if(!max)return '<p class="st-empty">In den letzten Wochen noch kein Training erfasst.</p>';
 const W=narrow()?360:640,H=120,L=34,R=24,T=10,B=24,bw=(W-L-R)/vol.length,step=narrow()?5:3;
 let g=`<line class="st-grid" x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}"/><text class="st-axis" x="${L-6}" y="${T+8}" text-anchor="end">${max}</text>`;
 vol.forEach((v,i)=>{const h=(H-T-B)*v.darts/max,xx=L+i*bw+bw*.15;
  if(v.darts)g+=`<rect class="st-bar" x="${xx.toFixed(1)}" y="${(H-B-h).toFixed(1)}" width="${(bw*.7).toFixed(1)}" height="${h.toFixed(1)}" rx="3"><title>Woche ab ${wk(v.from)}: ${v.darts} Darts in ${v.sessions} Einheit${v.sessions===1?'':'en'}</title></rect>`;
  if(i%step===0&&vol.length-1-i>=step/2||i===vol.length-1)g+=`<text class="st-axis" x="${(L+i*bw+bw/2).toFixed(1)}" y="${H-6}" text-anchor="middle">${wk(v.from)}</text>`;});
 return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trainingsdarts je Woche">${g}</svg>`;
}
function deltaChip(r){
 if(r.delta==null)return '<span class="st-chip">zu wenig Daten</span>';
 const cls=r.verdict==='up'?'up':r.verdict==='down'?'down':'steady';
 return `<span class="st-chip ${cls}">${r.verdict==='up'?'▲':r.verdict==='down'?'▼':'●'} ${r.delta>0?'+':''}${fmt(r.delta)}</span>`;
}
// Wert mit Einheit, z. B. „Ø 48,2“, „389 Punkte“, „Trefferquote 68 %“, „2,4 Marks je Runde“
function valueText(mode,v){
 if(mode==='x01'||mode==='high')return 'Ø '+fmt(v);
 if(mode==='clock'||mode==='doubles')return 'Trefferquote '+fmt(v,0)+' %';
 if(mode==='cricket')return fmt(v)+' Marks je Runde';
 return fmt(v,0)+' Punkte';
}
const verdictText={up:'verbessert sich',down:'lässt etwas nach',steady:'spielt konstant',few:'hat noch zu wenig Würfe für eine Aussage'};

// ---------- Ansicht ----------
const section=document.createElement('section');section.id='stats-dev';section.className='dg-card st-card';
const intro=host.querySelector('.view-intro');if(intro)intro.after(section);else host.prepend(section);
function render(){
 if(!member()){section.innerHTML='<h3>📊 Entwicklung</h3><p class="st-muted">Bitte anmelden, um Statistik und Entwicklung zu sehen.</p>';return;}
 const players=club().filter(p=>p&&p.id!=null);
 let html=`<div class="st-head"><h3>📊 Entwicklung</h3><div class="st-tabs" role="tablist">${[['rank','Verbesserung'],['player','Verlauf'],['feed','Aktivität']].map(([k,l])=>`<button type="button" role="tab" data-st-tab="${k}" aria-selected="${state.tab===k}">${l}</button>`).join('')}</div></div>`;
 if(state.error)html+=`<p class="st-note">${esc(state.error)}</p>`;
 if(!state.loadedAt){section.innerHTML=html+'<p class="st-muted">Wird geladen …</p>';return;}
 const now=Date.now();
 if(state.tab==='rank'){
  const r=S.ranking(players,state.games,state.training,state.volume,state.since,now);
  const rows=state.sort==='fleiss'?[...r.ranked,...r.rest].sort((a,b)=>b.training30-a.training30).filter(x=>x.training30>0):r.ranked;
  html+=`<p class="st-muted">Ø Average der letzten 30 Tage gegenüber den 30 Tagen davor – Turnierspiele und Training (X01, Highscore). Ab 15 Aufnahmen je Zeitraum.</p>
  <div class="st-seg"><button type="button" data-st-sort="delta" aria-pressed="${state.sort==='delta'}">Nach Verbesserung</button><button type="button" data-st-sort="fleiss" aria-pressed="${state.sort==='fleiss'}">Nach Trainingsfleiß</button></div>
  ${rows.length?`<div class="st-scroll"><table class="st-table"><thead><tr><th>#</th><th>Spieler</th><th>Ø 30 Tage</th><th>Entwicklung</th><th>12 Wochen</th><th>Training 30 T</th></tr></thead><tbody>${rows.map((x,i)=>`<tr data-st-player="${x.id}" class="${state.sort==='delta'&&x.place<=3?'top'+x.place:''}"><td>${state.sort==='delta'?x.place:i+1}</td><td><button type="button" class="st-link" data-st-player="${x.id}">${esc(x.name)}</button></td><td>${fmt(x.recent.avg)}</td><td>${deltaChip(x)}</td><td>${sparkline(x.weeks)}</td><td>${x.training30?x.training30.toLocaleString('de-DE')+' Darts':'–'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="st-empty">Noch niemand mit genug Würfen in beiden Zeiträumen.</p>'}
  ${state.sort==='delta'&&r.rest.length?`<p class="st-muted">Noch zu wenig Würfe für einen Vergleich: ${r.rest.slice(0,30).map(x=>`<button type="button" class="st-link" data-st-player="${x.id}">${esc(x.name)}</button>`).join(', ')}</p>`:''}`;
 }
 if(state.tab==='player'){
  const id=state.player??players[0]?.id,name=nameOf(id);
  const e=S.avgEntries(id,state.games,state.training),tr=S.trend(e,now),all=S.sum(e);
  const games30=state.games.filter(g=>(g.a.id===Number(id)||g.b.id===Number(id))&&g.at>=now-30*S.DAY).length;
  const checkout=state.games.reduce((m,g)=>Math.max(m,g.a.id===Number(id)?g.a.checkout:g.b.id===Number(id)?g.b.checkout:0),0);
  const darts30=S.trainingDarts(id,state.training,state.volume,state.since,now-30*S.DAY,now+S.DAY);
  const modes=S.modeSummary(id,state.training);
  html+=`<label class="st-pick">Spieler <select id="st-player">${players.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de')).map(p=>`<option value="${p.id}"${Number(p.id)===Number(id)?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
  <div class="st-verdict ${tr.verdict}"><b>${tr.verdict==='up'?'▲':tr.verdict==='down'?'▼':tr.verdict==='steady'?'●':'…'}</b><div><strong>${esc(name)} ${verdictText[tr.verdict]}</strong><span>${tr.verdict==='few'?'Für einen Vergleich braucht es in den letzten 30 Tagen und den 30 Tagen davor je mindestens 15 Aufnahmen.':'Ø '+fmt(tr.recent.avg)+' in den letzten 30 Tagen, davor Ø '+fmt(tr.previous.avg)+' ('+(tr.delta>0?'+':'')+fmt(tr.delta)+').'}</span></div></div>
  <div class="st-kpis">
   <div><small>Ø letzte 30 Tage</small><b>${fmt(tr.recent.avg)}</b><span>${tr.recent.darts} Darts</span></div>
   <div><small>Ø gesamt</small><b>${fmt(all.avg)}</b><span>${all.darts.toLocaleString('de-DE')} Darts</span></div>
   <div><small>Training 30 Tage</small><b>${darts30.toLocaleString('de-DE')}</b><span>Darts</span></div>
   <div><small>Turnierspiele 30 Tage</small><b>${games30}</b><span>höchster Checkout ${checkout||'–'}</span></div>
  </div>
  <h4>Average je Woche</h4>${lineChart(S.weekly(e,16,now))}
  <h4>Trainingsmenge je Woche</h4>${barChart(S.volumeWeekly(id,state.training,state.volume,state.since,16,now))}
  <h4>Trainingsmodi</h4>${modes.length?`<div class="st-scroll"><table class="st-table"><thead><tr><th>Modus</th><th>Einheiten</th><th>Bestwert</th><th>Zuletzt</th><th>Verlauf</th><th>Entwicklung</th></tr></thead><tbody>${modes.map(m=>`<tr><td>${esc(m.label)}<small>${esc(m.unit)}</small></td><td>${m.sessions}</td><td>${fmt(m.best,m.unit==='Punkte'?0:1)}</td><td>${fmt(m.last,m.unit==='Punkte'?0:1)}</td><td>${sparkline(m.values.slice(-12))}</td><td>${m.change==null?'<span class="st-muted">ab 4 Einheiten</span>':`<span class="st-chip ${m.change>0?'up':m.change<0?'down':'steady'}">${m.change>0?'▲ +':m.change<0?'▼ ':'● '}${fmt(m.change,m.unit==='Punkte'?0:1)}</span>`}</td></tr>`).join('')}</tbody></table></div>`:'<p class="st-empty">Noch keine Trainingseinheiten mit Ergebnis. Ab jetzt zählt jedes fertig gespielte Training.</p>'}
  ${Number(id)===Number(state.me)?`<label class="st-privacy"><input type="checkbox" id="st-hide"${state.hide?'':' checked'}><span>Mein Training ist für den Verein sichtbar<small>Turnierspiele sind immer sichtbar.</small></span></label>`:''}`;
 }
 if(state.tab==='feed'){
  const events=[];
  for(const s of state.training){const before=state.training.filter(x=>x.player===s.player&&x.mode===s.mode&&x.t<s.t).slice(-10).map(x=>x.value);
   const mean=before.length?before.reduce((a,b)=>a+b,0)/before.length:null;
   events.push({t:s.t,player:s.player,icon:'🎯',text:`${S.MODES[s.mode]?.[0]||s.mode} trainiert · ${s.darts} Darts · ${valueText(s.mode,s.value)}`,
    tag:mean==null?'':s.value>mean?'über dem eigenen Schnitt':s.value<mean?'unter dem eigenen Schnitt':''});}
  for(const v of state.volume)if(state.since==null||v.t<state.since)events.push({t:v.t,player:v.player,icon:'🎯',text:`Training · ${v.darts} Darts`,tag:''});
  for(const g of state.games)for(const [me,op] of [[g.a,g.b],[g.b,g.a]])if(me.won>op.won)events.push({t:g.at,player:me.id,icon:'🏆',text:`Turnierspiel gegen ${esc(nameOf(op.id))} gewonnen · ${me.won}:${op.won} · Ø ${fmt(me.darts?3*me.score/me.darts:null)}`,tag:''});
  events.sort((a,b)=>b.t-a.t);
  const ago=t=>{const m=Math.round((now-t)/60000);return m<60?`vor ${Math.max(1,m)} Min.`:m<1440?`vor ${Math.round(m/60)} Std.`:m<2880?'gestern':new Date(t).toLocaleDateString('de-DE');};
  html+=events.length?`<ul class="st-feed">${events.slice(0,25).map(e=>`<li><span class="st-ico">${e.icon}</span><div><strong><button type="button" class="st-link" data-st-player="${e.player}">${esc(nameOf(e.player))}</button></strong> ${e.text}${e.tag?` <span class="st-chip ${/über/.test(e.tag)?'up':'down'}">${e.tag}</span>`:''}<small>${ago(e.t)}</small></div></li>`).join('')}</ul>`:'<p class="st-empty">Noch keine Aktivität.</p>';
 }
 section.innerHTML=html;
}
section.addEventListener('click',async e=>{
 const t=e.target.closest('[data-st-tab]');if(t){state.tab=t.dataset.stTab;render();return;}
 const s=e.target.closest('[data-st-sort]');if(s){state.sort=s.dataset.stSort;render();return;}
 const p=e.target.closest('button[data-st-player]');if(p){state.player=Number(p.dataset.stPlayer);state.tab='player';render();section.scrollIntoView({behavior:'smooth',block:'start'});return;}
});
section.addEventListener('change',async e=>{
 if(e.target.id==='st-player'){state.player=Number(e.target.value);render();}
 if(e.target.id==='st-hide'){const hide=!e.target.checked;e.target.disabled=true;
  try{const {data,error}=await supabaseClient.rpc('dart_stats',{action:'privacy',p:{hide}});if(error||data?.error)throw Error(error?.message||data.error);state.hide=hide;}
  catch(err){alert('Konnte nicht gespeichert werden: '+err.message);}
  render();}
});
function visible(){return host.style.display!=='none';}
const sv=window.switchView;
window.switchView=function(view){const r=sv.apply(this,arguments);if(view==='stats'){flush();if(Date.now()-state.loadedAt>60000)load();else render();}return r;};
window.addEventListener('online',()=>flush());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush();});
setTimeout(flush,8000); // Reste vom letzten Besuch
setInterval(()=>{if(!document.hidden&&visible()&&Date.now()-state.loadedAt>120000)load();},30000);
window.dartStats={record,withdraw,flush,load,state};
render();
})();

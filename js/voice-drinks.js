/* DartPro 0.76 – Getränke per Sprachbefehl.
   "Ein Bier für Kim", "Zwei Cola für Lutz und Rene", "Ein Bier für Kim und ein Wasser für mich".
   Erkennt Anzahl, Getränk und Namen, zeigt eine Übersicht – gebucht wird erst nach "Buchen" (gleiche Server-Buchung wie die Tasten). */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const NUM={ein:1,eins:1,eine:1,einen:1,einem:1,einer:1,'1':1,zwei:2,zwo:2,'2':2,drei:3,'3':3,vier:4,'4':4,fuenf:5,'5':5,sechs:6,'6':6,sieben:7,'7':7,acht:8,'8':8,neun:9,'9':9,zehn:10,'10':10,paar:2};
const FILL=new Set(['bitte','noch','mal','und','dann','auch','jeweils','je','fuer','buche','buch','schreib','schreibe','auf','den','deckel','die','der','das','dem','an','mit','ok','okay','hey','gib','gibt','geben','mach','mache','glas','flasche','flaschen','becher','x','mal']);
const SELF=new Set(['mich','mir','ich','meinen','meine','meiner','selbst']);
const SYN={pils:'bier',helles:'bier',weizen:'weizen',hefe:'weizen',alster:'radler',schnaps:'kurz',kurzen:'kurz',kurze:'kurz',kurzer:'kurz',korn:'kurz',jaeger:'kurz',sprudel:'wasser',selter:'wasser',selters:'wasser',coke:'cola',koka:'cola',fanta:'fanta',spezi:'spezi',mezzo:'spezi',kaffe:'kaffee',kaffee:'kaffee',biere:'bier',biers:'bier',colas:'cola',wasser:'wasser',radler:'radler'};
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return m||n;let prev=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur;}return prev[n];}
const close=(a,b)=>{if(a.length<3||b.length<3)return a===b;const d=lev(a,b);return d===0||(d===1&&Math.min(a.length,b.length)>=4)||(d===2&&Math.min(a.length,b.length)>=7);};
function drinkFor(tok,drinks){
 const t=SYN[tok]||tok;
 for(const d of drinks){const words=norm(d.label).split(' ');const w0=words.map(w=>SYN[w]||w);if(w0.includes(t)||w0.some(w=>close(w,t)||(Math.min(w.length,t.length)>=3&&Math.max(w.length,t.length)>=4&&lev(w,t)===1))||(t.length>=4&&w0.some(w=>w.startsWith(t)||t.startsWith(w)&&w.length>=4)))return d;}
 return null;}
function playerFor(tok,players,me){
 if(SELF.has(tok))return me?players.find(p=>String(p.id)===String(me))||null:null;
 let best=null,bd=9;for(const p of players){const ws=norm(p.name).split(' ');for(const w of ws){const d=w===tok?0:close(w,tok)?lev(w,tok):9;if(d<bd){bd=d;best=p;}}}
 return bd<9?best:null;}
/* Ergebnis: [{player,drink,qty}] und Liste unverstandener Wörter */
function parse(text,drinks,players,me){
 const toks=norm(text).split(' ').filter(Boolean);
 const out=[],unknown=[];let items=[],names=[],qty=null,mode='items',assigned=false;
 const flush=()=>{if(items.length&&names.length){for(const n of names)for(const it of items)out.push({player:n,drink:it.drink,qty:it.qty});items=[];names=[];assigned=true;}};
 for(let i=0;i<toks.length;i++){const t=toks[i];
  if(t==='fuer'){if(mode==='names'&&items.length&&names.length){/* "... für Kim, ein Bier für ..." */}mode='names';continue;}
  if(NUM[t]!=null){if(mode==='names'&&names.length){if(items.length)flush();mode='items';}qty=NUM[t];continue;}
  const d=drinkFor(t,drinks);
  if(d){if(mode==='names'&&names.length){if(items.length)flush();mode='items';}items.push({drink:d,qty:qty||1});qty=null;continue;}
  if(FILL.has(t))continue;
  const p=playerFor(t,players,me);
  if(p){if(!names.some(n=>n.id===p.id))names.push(p);mode='names';continue;}
  unknown.push(t);}
 flush();
 // gleiche Kombinationen zusammenfassen
 const map=new Map();for(const o of out){const k=o.player.id+'|'+o.drink.id;const x=map.get(k);if(x)x.qty+=o.qty;else map.set(k,{...o});}
 return {list:[...map.values()],unknown,leftover:items.length?'items':names.length?'names':null};}
window.dpVoiceParse=parse;

const view=$('view-bar');if(!view)return;
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const bar=document.createElement('div');bar.id='vd-bar';bar.className='vd-bar';
bar.innerHTML=`<button type="button" class="vd-mic" id="vd-mic"${SR?'':' hidden'}><span>🎤</span><b>Sprechen</b><small>„Ein Bier für Kim“</small></button>
<form class="vd-type" id="vd-form"><input id="vd-text" type="text" autocomplete="off" placeholder="${SR?'oder tippen: 2 Bier für Kim':'z. B. 2 Bier für Kim und eine Cola für mich'}"><button type="submit" aria-label="Verstehen">➜</button></form>`;
const sheet=document.createElement('div');sheet.id='vd-sheet';sheet.className='vd-sheet';sheet.hidden=true;document.body.append(sheet);
function mount(){const cards=$('bar-cards');if(cards&&!bar.isConnected)cards.before(bar);}
new MutationObserver(mount).observe(view,{childList:true,subtree:true});mount();
let rec=null,listening=false,pending=[];
function show(text){
 const club=window.dpClub;if(!club){alert('Getränke werden noch geladen …');return;}
 const res=parse(text,club.drinks(),typeof clubDatabase!=='undefined'?clubDatabase:[],window.dartAuth?.playerId);
 pending=res.list;
 const total=pending.reduce((n,o)=>n+o.qty*(o.drink.price_cents||0),0);
 sheet.innerHTML=`<div class="vd-card" role="dialog" aria-label="Sprachbuchung bestätigen"><p class="vd-heard">„${esc(text)}“</p>
 ${pending.length?`<ul class="vd-list">${pending.map((o,i)=>`<li><span class="vd-q">${o.qty}×</span><b>${esc(o.drink.label)}</b><span class="vd-for">für ${esc(o.player.name)}</span><span class="vd-p">${club.money(o.qty*o.drink.price_cents)}</span><button type="button" data-vd-del="${i}" aria-label="Entfernen">✕</button></li>`).join('')}</ul>
 <p class="vd-sum">Zusammen <b>${club.money(total)}</b></p>`:`<p class="vd-none">Nicht verstanden. Sag z. B. <b>„Ein Bier für Kim“</b> oder <b>„Zwei Cola für Lutz und mich“</b>.</p>`}
 ${res.unknown.length?`<p class="vd-unk">Nicht zugeordnet: ${res.unknown.map(esc).join(', ')}</p>`:''}
 <div class="vd-actions"><button type="button" class="btn-secondary" data-vd="cancel">Abbrechen</button>${pending.length?`<button type="button" class="btn-primary" data-vd="book">✓ Buchen</button>`:`<button type="button" class="btn-primary" data-vd="again"${SR?'':' hidden'}>🎤 Nochmal</button>`}</div></div>`;
 sheet.hidden=false;}
sheet.addEventListener('click',async e=>{
 const del=e.target.closest('[data-vd-del]');if(del){pending.splice(+del.dataset.vdDel,1);rerender();return;}
 const a=e.target.closest('[data-vd]')?.dataset.vd;if(!a&&e.target!==sheet)return;
 if(a==='cancel'||e.target===sheet){sheet.hidden=true;return;}
 if(a==='again'){sheet.hidden=true;start();return;}
 if(a==='book'){const btn=e.target.closest('button');btn.disabled=true;btn.textContent='Wird gebucht …';let ok=0,fail='';
  for(const o of pending){for(let k=0;k<o.qty;k++){try{await window.dpClub.book(o.player.id,o.drink.id);ok++;}catch(err){fail=err.message;break;}}if(fail)break;}
  sheet.hidden=true;try{await window.dpClub.refresh();}catch(_){}
  if(fail)alert(`${ok} gebucht, dann Fehler: ${fail}`);else window.dpBarToast?.(`${ok} ${ok===1?'Getränk':'Getränke'} gebucht`);}
});
function rerender(){const club=window.dpClub;const ul=sheet.querySelector('.vd-list');if(!ul)return;
 if(!pending.length){sheet.hidden=true;return;}
 ul.innerHTML=pending.map((o,i)=>`<li><span class="vd-q">${o.qty}×</span><b>${esc(o.drink.label)}</b><span class="vd-for">für ${esc(o.player.name)}</span><span class="vd-p">${club.money(o.qty*o.drink.price_cents)}</span><button type="button" data-vd-del="${i}" aria-label="Entfernen">✕</button></li>`).join('');
 sheet.querySelector('.vd-sum b').textContent=club.money(pending.reduce((n,o)=>n+o.qty*(o.drink.price_cents||0),0));}
function start(){if(!SR)return;if(listening){rec?.stop();return;}
 rec=new SR();rec.lang='de-DE';rec.interimResults=true;rec.maxAlternatives=3;rec.continuous=false;
 const mic=$('vd-mic');let final='';
 rec.onstart=()=>{listening=true;mic.classList.add('on');mic.querySelector('b').textContent='Ich höre zu …';mic.querySelector('small').textContent='';};
 rec.onresult=e=>{let txt='';for(const r of e.results){txt+=r[0].transcript;if(r.isFinal)final=txt;}mic.querySelector('small').textContent=txt;};
 rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')alert('Bitte Mikrofon-Zugriff für die App erlauben.');};
 rec.onend=()=>{listening=false;mic.classList.remove('on');mic.querySelector('b').textContent='Sprechen';mic.querySelector('small').textContent='„Ein Bier für Kim“';const t=final||'';if(t.trim())show(t);};
 try{rec.start();}catch(_){}}
bar.addEventListener('click',e=>{if(e.target.closest('#vd-mic'))start();});
bar.addEventListener('submit',e=>{e.preventDefault();const t=$('vd-text').value.trim();if(t){show(t);$('vd-text').value='';$('vd-text').blur();}});
})();

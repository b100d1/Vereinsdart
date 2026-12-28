/* DartPro 0.76 – Trainingspartner-Vorschlag.
   Aus den Vereinsspielen (letzte 12 Monate): Average und "Abschluss-Bilanz" (gewinnt man mehr/weniger Legs,
   als der eigene Average im Spiel erwarten lässt?). Vorschlag: Mitglieder mit gleicher Baustelle und ähnlichem Niveau.
   Reine Auswertung im Gerät, keine neuen Daten. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MIN_GAMES=4,YEAR=365*864e5;
const TIP={finish:{t:'Doppel & Abschluss',d:'Ihr werft gut, lasst aber Legs am Doppel liegen.',drill:'Gemeinsam: Doppel-Runde (D1–D20) oder Checkout-Trainer 40–80, abwechselnd je 3 Darts.'},
 scoring:{t:'Scoring',d:'Ihr checkt stark, aber das Punkten auf dem Weg dahin kostet euch Darts.',drill:'Gemeinsam: 10 Aufnahmen auf die 20 (oder 19), Summe vergleichen – oder Bob\'s 27 als Duell.'},
 balanced:{t:'Ausgeglichen',d:'Kein klares Defizit – ähnliches Niveau macht Trainingsspiele spannend.',drill:'Gemeinsam: 501 Best of 5 oder Cricket – Verlierer zahlt die Cola. 😉'}};
function profile(games){
 const since=Date.now()-YEAR,P=new Map();
 const get=id=>{if(!P.has(id))P.set(id,{id,games:0,darts:0,score:0,res:0});return P.get(id);};
 for(const g of games){if(g.at<since)continue;const A=g.a,B=g.b,la=A.won+A.lost;if(!la||!A.darts||!B.darts)continue;
  const aa=3*A.score/A.darts,ab=3*B.score/B.darts,ea=1/(1+Math.exp(-(aa-ab)/7)),sa=A.won/la;
  for(const [s,av,exp,act] of [[A,aa,ea,sa],[B,ab,1-ea,1-sa]]){const p=get(s.id);p.games++;p.darts+=s.darts;p.score+=s.score;p.res+=act-exp;}}
 for(const p of P.values()){p.avg=p.darts?3*p.score/p.darts:0;p.res=p.games?p.res/p.games:0;p.weak=p.res<-0.04?'finish':p.res>0.04?'scoring':'balanced';}
 return P;}
function suggest(P,meId){
 const me=P.get(Number(meId));if(!me||me.games<MIN_GAMES)return {me:me||null,list:[]};
 const names=new Map((typeof clubDatabase!=='undefined'?clubDatabase:[]).map(p=>[Number(p.id),p.name]));
 const list=[...P.values()].filter(p=>p.id!==me.id&&p.games>=MIN_GAMES&&names.has(p.id))
  .map(p=>({...p,name:names.get(p.id),diff:Math.abs(p.avg-me.avg),same:p.weak===me.weak,score:Math.abs(p.avg-me.avg)+(p.weak===me.weak?0:6)+Math.abs(p.res-me.res)*40}))
  .sort((a,b)=>a.score-b.score).slice(0,3);
 return {me,list};}
window.dpTrainPartner={profile,suggest};
let card=null,loaded=false,busy=false;
function mount(){const crew=$('tr-crew')?.querySelector('.tr-sub-body');if(!crew)return null;if(!card){card=document.createElement('section');card.id='pt-card';card.className='pt-card';card.hidden=true;}if(!card.isConnected)crew.prepend(card);return card;}
async function render(){
 const el=mount();if(!el||busy)return;const meId=window.dartAuth?.playerId;if(meId==null||!window.dartResultsData){el.hidden=true;return;}
 busy=true;try{const games=await window.dartResultsData.load();const {me,list}=suggest(profile(games),meId);
  if(!me||me.games<MIN_GAMES){el.innerHTML=`<h5>🤝 Trainingspartner</h5><p class="pt-sub">Nach ${MIN_GAMES} Vereinsspielen schlagen wir dir hier passende Partner vor.</p>`;el.hidden=false;return;}
  const tip=TIP[me.weak];
  el.innerHTML=`<h5>🤝 Dein Trainingspartner</h5><p class="pt-sub">Deine Baustelle: <b>${tip.t}</b> · Ø ${me.avg.toFixed(1)} <small>(aus ${me.games} Spielen)</small></p>
  <div class="pt-list">${list.map((p,i)=>`<div class="pt-p${i===0?' best':''}"><span class="pt-n">${esc(p.name)}</span><span class="pt-m">Ø ${p.avg.toFixed(1)} · ${p.same?'gleiche Baustelle':TIP[p.weak].t}</span><button type="button" data-tp-add="${p.id}">+ Mitspielen</button></div>`).join('')||'<p class="pt-sub">Noch keine passenden Partner mit genug Spielen.</p>'}</div>
  ${list.length?`<p class="pt-drill">💡 ${tip.drill}</p>`:''}<p class="pt-foot">Geschätzt aus den Vereinsspielen der letzten 12 Monate.</p>`;
  el.hidden=false;loaded=true;}
 catch(_){el.hidden=true;}finally{busy=false;}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tp-add]');if(!b)return;const s=$('tr-member');if(!s)return;const id=b.dataset.tpAdd;
 if(![...s.options].some(o=>o.value===id))return;s.value=id;$('tr-add-member')?.click();b.textContent='✓ Dabei';b.disabled=true;});
const view=$('view-bot');
const kick=()=>{if(view&&view.style.display!=='none'&&!view.hidden&&!loaded)render();};
if(view)new MutationObserver(kick).observe(view,{attributes:true,attributeFilter:['style','hidden','class']});
$('tr-crew')?.addEventListener('toggle',()=>{if(!loaded)render();});
setTimeout(kick,2500);
})();

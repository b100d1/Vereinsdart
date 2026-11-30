/* Partial visits are display-only. A completed visit clears its preview in the same score write. */
(function(){
'use strict';
const $=id=>document.getElementById(id);let tail=Promise.resolve(),draftRef=null,hitDetails=[];
window.dartSubmitting=false;window.dartVisitDarts=3;
function validDraft(m){const v=m?.live_visit;if(!v||m.isFinished||v.turn!==m.turn||v.baseScore!==m['p'+m.turn+'Score']||v.baseDarts!==m['p'+m.turn+'Darts']||v.p1Legs!==m.p1Legs||v.p2Legs!==m.p2Legs||!Number.isInteger(v.darts)||v.darts<0||v.darts>2||!Number.isInteger(v.total)||v.total<0||v.total>120||Date.now()-v.at>120000||v.total>=v.baseScore)return null;return v;}
window.dartDisplay=function(m){const candidate=activeMatch?.id===m.id&&singleDartsThrown.length?activeMatch:m,v=validDraft(candidate);return {p1:m.p1Score-(v?.turn===1?v.total:0),p2:m.p2Score-(v?.turn===2?v.total:0),darts:v?.darts||0,turn:m.turn,preview:!!v,hits:v?.hits||[],total:v?.total||0};};
function remember(){const m=activeMatch;if(!m)return null;return {id:m.id,revision:m.revision,turn:m.turn,baseScore:m['p'+m.turn+'Score'],baseDarts:m['p'+m.turn+'Darts'],p1Legs:m.p1Legs,p2Legs:m.p2Legs};}
function publish(ref,value){if(!ref||!window.dartCanScore())return tail;tail=tail.catch(()=>{}).then(async()=>{
 const error=await window.dartPinPreview(ref,value);
 if(error){$('globalStatus').textContent='⚠ Zwischenstand nicht live übertragen';throw error;}
 });tail.catch(()=>{});return tail;}
function showLocal(){if(activeMatch)updateScorerUI(activeMatch);renderLiveEvaluation();window.dartRenderTV?.();}
// 0.50: Einzelpfeil-Korrektur. Pfeil antippen → nächster Wert ersetzt ihn. Volle Aufnahmen werden kurz gehalten,
// damit man den 3. Pfeil noch korrigieren kann; danach wird automatisch gespeichert.
const HOLD_MS=1800;let editIndex=null,pending=null;
const label=h=>h.base===0?'0':h.base===25?(h.mult===2?'Bull':'25'):(h.mult===3?'T':h.mult===2?'D':'')+h.base;
function evaluate(){
 const start=activeMatch['p'+activeMatch.turn+'Score'];let rest=start,end=-1;
 for(let i=0;i<hitDetails.length;i++){rest-=hitDetails[i].value;if(rest<=1){end=i;break;}}
 return {end,rest};
}
function paintTiles(){
 for(let i=0;i<3;i++){const t=$('sd-'+(i+1));if(!t)continue;const h=hitDetails[i];t.textContent=h&&i<singleDartsThrown.length?label(h):'–';
  const tile=t.parentElement;tile.classList.toggle('sd-editing',editIndex===i);tile.classList.toggle('sd-editable',i<singleDartsThrown.length);}
 $('sd-total').textContent=singleDartsThrown.reduce((a,b)=>a+b,0);
 const hint=$('sd-edit-hint');if(!hint)return;
 if(editIndex!==null){hint.hidden=false;hint.innerHTML=`<span>✏️ Pfeil ${editIndex+1} ändern: neuen Wert antippen (Single/Double/Triple wählen).</span><button type="button" class="btn-sm btn-secondary" data-sd="cancel">Abbrechen</button>`;}
 else if(pending){hint.hidden=false;hint.innerHTML=`<span>⏳ Aufnahme wird gespeichert … Pfeil antippen zum Ändern.</span><button type="button" class="btn-sm btn-primary" data-sd="save">✓ Jetzt speichern</button>`;}
 else if(singleDartsThrown.length){hint.hidden=false;hint.innerHTML='<span>Falscher Pfeil? Einfach antippen und neu eingeben.</span>';}
 else{hint.hidden=true;hint.textContent='';}
}
function clearPending(){if(pending){clearTimeout(pending.timer);pending=null;}}
function finish(){
 // Aufnahme komplett: kurz halten, dann speichern.
 const {end}=evaluate(),sum=singleDartsThrown.reduce((a,b)=>a+b,0),who=activeMatch.turn,rest=activeMatch['p'+who+'Score']-sum;
 $('s-points-'+who).textContent=rest<0||rest===1?activeMatch['p'+who+'Score']:rest;$('s-co-'+who).textContent=rest<0||rest===1?'Überworfen':rest===0?'Checkout':'–';
 clearPending();const id=activeMatch.id;
 pending={id,timer:setTimeout(()=>{if(pending&&activeMatch?.id===id)commit();},editIndex===null?HOLD_MS:0)};
 paintTiles();return end;
}
function commit(){
 clearPending();editIndex=null;
 if(!activeMatch||activeMatch.isFinished||window.dartSubmitting||!singleDartsThrown.length)return Promise.resolve();
 const sum=singleDartsThrown.reduce((a,b)=>a+b,0),last=hitDetails[singleDartsThrown.length-1];
 window.dartVisitDarts=singleDartsThrown.length;
 window.dartVisit={score:sum,darts:singleDartsThrown.length,double:!!last&&last.base!==0&&last.mult===2,hits:hitDetails.slice(0,singleDartsThrown.length)};
 paintTiles();return Promise.resolve(submitFinalTurnScore(sum));
}
function addOrReplace(base){
 const mult=base===0?1:currentSelectedMultiplier,val=base===0?0:base*mult;
 if(editIndex!==null&&editIndex<singleDartsThrown.length){hitDetails[editIndex]={base,mult,value:val};singleDartsThrown[editIndex]=val;editIndex=null;
  // Wenn die Änderung das Leg früher beendet oder überwirft, zählen spätere Pfeile nicht mehr.
  const {end}=evaluate();if(end>=0&&end<singleDartsThrown.length-1){singleDartsThrown.length=end+1;hitDetails.length=end+1;}}
 else{if(!singleDartsThrown.length)hitDetails=[];hitDetails.push({base,mult,value:val});singleDartsThrown.push(val);}
 setMultiplier(1);
}
window.pressSingleDartKey=function(base){
 if(!window.dartCanScore()||!activeMatch||activeMatch.isFinished||window.dartSubmitting)return;
 if(base===25&&currentSelectedMultiplier===3){return;}
 if(pending&&editIndex===null){
  // Nächster Spieler wirft schon: Aufnahme sofort speichern und den Pfeil danach eintragen.
  const mult=currentSelectedMultiplier,id=activeMatch.id;
  commit().then(()=>{if(activeMatch?.id===id&&!activeMatch.isFinished&&!singleDartsThrown.length){setMultiplier(mult);window.pressSingleDartKey(base);}});return;
 }
 if(editIndex===null&&singleDartsThrown.length>=3)return;
 clearPending();addOrReplace(base);
 const {end}=evaluate();
 if(singleDartsThrown.length===3||end>=0){finish();
  // Vorschau mit den ersten Pfeilen bleibt stehen, bis gespeichert ist.
  return;}
 draftRef=remember();const sum=singleDartsThrown.reduce((a,b)=>a+b,0);
 activeMatch.live_visit={...draftRef,darts:singleDartsThrown.length,total:sum,hits:hitDetails.slice(),at:Date.now()};
 publish(draftRef,activeMatch.live_visit);showLocal();paintTiles();
};
function selectDart(i){
 if(!activeMatch||activeMatch.isFinished||window.dartSubmitting||!window.dartCanScore())return;
 if(i>=singleDartsThrown.length)return;
 clearPending();editIndex=editIndex===i?null:i;
 if(editIndex===null&&(singleDartsThrown.length===3||evaluate().end>=0))finish();
 paintTiles();
}
window.dartDartEdit={select:selectDart,commit,editing:()=>editIndex!==null,pending:()=>!!pending};
(function setupTiles(){
 const line=document.querySelector('#inputBoxSingle .dart-history-line');if(!line)return;
 [1,2,3].forEach(n=>{const tile=$('sd-'+n)?.parentElement;if(!tile)return;tile.classList.add('sd-tile');tile.setAttribute('role','button');tile.tabIndex=0;tile.setAttribute('aria-label','Pfeil '+n+' ändern');
  tile.addEventListener('click',()=>selectDart(n-1));tile.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectDart(n-1);}});});
 const hint=document.createElement('div');hint.id='sd-edit-hint';hint.hidden=true;hint.setAttribute('role','status');line.after(hint);
 hint.addEventListener('click',e=>{const b=e.target.closest('[data-sd]');if(!b)return;if(b.dataset.sd==='save')commit();else{editIndex=null;if(singleDartsThrown.length===3||evaluate().end>=0)finish();paintTiles();}});
})();
const oldMode=window.setUserInputModePreference;
window.setUserInputModePreference=function(mode){if(window.dartSubmitting)return;if(singleDartsThrown.length){if(!confirm('Aktuelle Einzelpfeile verwerfen und Eingabemodus wechseln?'))return;resetSingleDartsCurrentTurn();}return oldMode(mode);};
const oldReset=window.resetSingleDartsCurrentTurn;
window.resetSingleDartsCurrentTurn=function(){clearPending();editIndex=null;const ref=draftRef;draftRef=null;oldReset();hitDetails=[];paintTiles();if(activeMatch)activeMatch.live_visit=null;if(!window.dartSubmitting&&ref)publish(ref,null);if(!window.dartSubmitting)showLocal();};
const oldUI=window.updateScorerUI;
window.updateScorerUI=function(m){oldUI(m);const d=dartDisplay(m);
 $('liveMatchTitle').textContent=`Board ${m.board} · ${describeDistance(m.bestOf || getMatchDistance())}`;
 for(let i=1;i<=2;i++){const score=d['p'+i],left=m.turn===i?3-d.darts:3;$('s-points-'+i).textContent=score;$('s-co-'+i).textContent=m.isFinished?'–':dartCheckout(score,left,'double');}
};
const oldSubmit=window.submitFinalTurnScore;
window.submitFinalTurnScore=async function(val){if(window.dartSubmitting||!activeMatch||activeMatch.isFinished)return;
 if(!window.dartVisit){
  if(!dartRules.possible(val,3)){alert('Unmögliche Punktzahl. Bitte Eingabe korrigieren.');return;}
  let darts=3,double=false;
  if(val===activeMatch['p'+activeMatch.turn+'Score']){
   double=confirm('War der letzte Dart ein Doppel oder Bullseye? OK = Ja · Abbrechen = Nein (überworfen).');
   if(double){const entered=prompt('Mit wie vielen Darts hast du ausgecheckt? (1, 2 oder 3)','3');if(entered===null)return;darts=Number(entered);}
  }
  window.dartVisit={score:val,darts,double};
 }
 try{dartRules.apply(activeMatch,window.dartVisit);}catch(e){window.dartVisit=null;alert(e.message);return;}
 window.dartSubmitting=true;
 try{await tail.catch(()=>{});await oldSubmit(val);}
 finally{window.dartVisit=null;window.dartVisitDarts=3;window.dartSubmitting=false;draftRef=null;if(activeMatch){activeMatch.live_visit=null;showLocal();}}
};
const oldClose=window.closeLiveScorer;
window.closeLiveScorer=function(){if(pending&&activeMatch&&!activeMatch.isFinished&&!window.dartSubmitting){const close=window.closeLiveScorer;commit().finally(()=>close());return;}clearPending();editIndex=null;if(window.dartSubmitting&&activeMatch&&!activeMatch.isFinished)return;const ref=draftRef;draftRef=null;if(!window.dartSubmitting&&ref)publish(ref,null);oldClose();singleDartsThrown=[];};
const oldOpen=window.openLiveScorer;
window.openLiveScorer=async function(id){if(window.dartSubmitting)return;if(pending)await commit();clearPending();editIndex=null;if(draftRef){publish(draftRef,null);draftRef=null;}singleDartsThrown=[];hitDetails=[];await oldOpen(id);paintTiles();};
// Background refresh also covers spectators with the full scoreboard open.
let refreshing=false;
async function refresh(){if(refreshing||document.hidden||!navigator.onLine||window.dartSubmitting)return;refreshing=true;
 try{await fetchMatchesFromDb();if(activeMatch&&!singleDartsThrown.length&&!manualInputBuffer&&!window.dartSubmitting){const current=tournamentMatches.find(m=>m.id===activeMatch.id);if(current){current.startScore=activeMatch.startScore;current.bestOf=current.bestOf||activeMatch.bestOf;activeMatch=current;updateScorerUI(current);}}}catch(_){}finally{refreshing=false;}}
setInterval(refresh,3000);window.addEventListener('online',refresh);
})();

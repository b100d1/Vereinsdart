/* Board 1: metadata relay only. Never requests or uploads camera images. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
let enabled=false,busy=false,polling=false,data=null,matchId=null,submittingEpoch=null,choices=new Map(),lastError='',autoStarting=false,retryAfter=0,session=0,lastStatus=0,connectionError='',wakeLock=null,wakePending=false;
const labels=['MISS','25','BULL',...['S','D','T'].flatMap(p=>Array.from({length:20},(_,i)=>p+(i+1)))];
const panel=document.createElement('section');panel.id='cameraBoard1';panel.className='board-section';panel.hidden=true;
panel.innerHTML=`<div class="camera-heading"><span class="camera-eyebrow">BOARD 01</span><span class="camera-live">● KAMERA · 0.16</span></div><div class="camera-actions"><button id="cameraManual">Manuell</button><button id="cameraMode">Kamera</button></div><div id="cameraControls" hidden><div class="camera-hero"><div><span class="camera-eyebrow">DEINE AUFNAHME</span><div id="cameraTotal">0</div></div><div class="camera-progress"><strong id="cameraCount">0 / 3</strong><span>Darts erkannt</span></div></div><p id="cameraStatus" role="status" aria-live="polite"></p><button id="cameraArm">Kameraspiel starten · Board ist leer</button><div id="cameraRows"></div><button id="cameraCommit">Aufnahme bestätigen</button><p class="camera-help">Falsches Feld? Dart antippen und ändern. Einmal die gesamte Aufnahme bestätigen, Pfeile herausziehen – weiter geht’s.</p><small>Bilder und Lernen bleiben auf deinem Kamera-PC.</small></div>`;
const scorer=$('liveScorerOverlay');
scorer.append(panel);
const style=document.createElement('style');style.textContent=`
#liveScorerOverlay> *{flex-shrink:0}
#cameraBoard1{flex:0 0 auto;min-height:min-content;overflow:visible;order:6;margin:0 0 14px;padding:14px;border:1px solid #35424f;border-radius:22px;background:linear-gradient(145deg,#1b2b30,#121b25);box-shadow:0 14px 32px #0003}
#cameraBoard1[hidden],#cameraBoard1 [hidden]{display:none!important}
.camera-heading,.camera-hero{display:flex;justify-content:space-between;align-items:center;gap:12px}
#cameraBoard1 .camera-eyebrow{font-size:11px;letter-spacing:2px;color:#b2c0cd;font-weight:700}
.camera-live{font-size:10px;letter-spacing:1px;color:#b8ef65}
.camera-actions{display:flex;gap:6px;margin:10px 0;background:#0d151d;padding:5px;border-radius:13px}
#cameraBoard1 .camera-actions button{flex:1;margin:0;border:0;border-radius:9px;background:transparent;color:#bdc9d2;font-size:13px}
#cameraBoard1 .camera-actions button.active{background:#b7ed65;color:#142011}
.camera-hero{padding:4px 4px 0}#cameraTotal{font-size:64px;line-height:1.1;font-weight:850;letter-spacing:-4px;color:#b9f36c;font-variant-numeric:tabular-nums}
.camera-progress{display:flex;flex-direction:column;text-align:right;gap:5px}.camera-progress strong{font-size:26px;color:#f2f7fa}.camera-progress span{font-size:12px;color:#9aafbb}
#cameraBoard1 #cameraStatus{margin:10px 0;min-height:0;padding:10px;border-radius:10px;background:#0b141b;color:#e5edf2;font-size:14px;line-height:1.45;border-left:3px solid #b7ed65}
#cameraRows{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}
.camera-row{min-width:0;border:1px solid #3b4c59;border-radius:13px;background:#202d37;padding:10px 8px;text-align:center}
.camera-row strong{display:block;font-size:11px;letter-spacing:1px;color:#b7c6d0;margin-bottom:7px}
#cameraBoard1 .camera-row select{width:100%;min-height:48px;font-size:22px;font-weight:750;border:0;border-radius:8px;background:#131e27;color:#f5f9fb;padding:4px}
.camera-row.empty{opacity:.5}.camera-row .camera-placeholder{font-size:28px;line-height:48px;color:#99acba}
.camera-row.corrected{border-color:#efc768}.camera-row small{display:block;font-size:10px;margin-top:7px;color:#b8c7d2}
.camera-on #cameraBoard1{order:2}
.camera-on #club-history{order:5}
.camera-on .scorer-input-section,.camera-on #starterBox,.camera-on #dg-prematch{display:none!important}
#cameraBoard1 button{min-height:46px;margin-bottom:8px}#cameraBoard1 button:disabled{opacity:.45;cursor:default}
#cameraCommit,#cameraArm{width:100%;border-radius:13px;border:0;background:#b7ed65;color:#17230e;font-weight:750;padding:15px;font-size:17px}
#cameraBoard1 .camera-help{font-size:12px;color:#c1ced7;line-height:1.6;margin:10px 0}#cameraBoard1 small{color:#8fa2af;font-size:10px}
@media(max-width:360px){#cameraBoard1{padding:12px}.camera-row{padding:10px 4px}#cameraBoard1 .camera-row select{font-size:19px}}
`;document.head.append(style);
function message(s){$('cameraStatus').textContent=s;}
function allowed(){return activeMatch&&Number(activeMatch.board)===1&&!activeMatch.isFinished&&window.dartCanScore();}
function mode(on){if(enabled!==on){session++;lastStatus=0;}enabled=on;keepAwake();$('cameraControls').hidden=!on;$('liveScorerOverlay').classList.toggle('camera-on',on);$('cameraMode').classList.toggle('active',on);$('cameraManual').classList.toggle('active',!on);}
function fresh(){return navigator.onLine!==false&&lastStatus>0&&Date.now()-lastStatus<6000;}
async function keepAwake(){
 if(!enabled||document.hidden){const lock=wakeLock;wakeLock=null;if(lock)try{await lock.release();}catch(_){}return;}
 if(!navigator.wakeLock||wakeLock||wakePending)return;
 const generation=session;wakePending=true;
 try{const lock=await navigator.wakeLock.request('screen');
  if(!enabled||document.hidden||session!==generation){await lock.release();return;}
  wakeLock=lock;lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null;});
 }catch(_){}finally{wakePending=false;}
}
function hit(label){if(label==='MISS')return {base:0,mult:1,value:0};if(label==='25')return {base:25,mult:1,value:25};if(label==='BULL')return {base:25,mult:2,value:50};const base=Number(label.slice(1)),mult={S:1,D:2,T:3}[label[0]];return {base,mult,value:base*mult};}
function selected(p,v){return choices.get(p.id)??v.labels[p.id]??p.label??'';}
function draw(){
 const scoring=!!(activeMatch&&!activeMatch.isFinished&&window.dartCanScore());
 const visible=scoring&&Number(activeMatch.board)===1;
 panel.hidden=!visible;
 $('cameraMode').hidden=!visible;
 $('cameraMode').parentElement.hidden=!scoring;
 if(!visible){if(enabled)mode(false);return;}
 if(matchId!==activeMatch.id){matchId=activeMatch.id;mode(false);data=null;choices.clear();}
 if(!enabled)return;
 const v=data?.visit,open=v?.status==='open',predictions=open?v.predictions:[];
 const rows=$('cameraRows'),focused=rows.contains(document.activeElement);
 rows.querySelectorAll('select').forEach(select=>select.disabled=busy||autoStarting);
 $('cameraManual').disabled=busy||autoStarting;$('cameraMode').disabled=busy||autoStarting;
 $('cameraArm').disabled=busy||autoStarting||!fresh()||!data?.online||!data?.state?.ready||open||data?.occupied||(!data?.state?.empty&&data?.state?.phase!=='off');
 // One explicit initial empty reference. Subsequent rounds start from visual evidence.
 $('cameraArm').hidden=!!open||data?.state?.phase!=='off';
 const all=!!open&&predictions.length>0&&predictions.every(p=>labels.includes(selected(p,v)));
 $('cameraCommit').disabled=busy||autoStarting||!fresh()||!all||!data?.online||Number(v?.revision)!==Number(activeMatch.revision);
 const total=predictions.reduce((n,p)=>n+(labels.includes(selected(p,v))?hit(selected(p,v)).value:0),0);
 $('cameraTotal').textContent=String(total);$('cameraCount').textContent=`${predictions.length} / 3`;
 $('cameraCommit').textContent=busy?'Bitte warten …':all?`${total} Punkte bestätigen`:'Aufnahme bestätigen';
 if(!focused){rows.replaceChildren();for(let i=0;i<3;i++){
  const p=predictions[i],row=document.createElement('div');row.className='camera-row'+(!p?' empty':'');
  const title=document.createElement('strong');title.textContent=`DART ${i+1}`;row.append(title);
  if(!p){const placeholder=document.createElement('div');placeholder.className='camera-placeholder';placeholder.textContent='–';row.append(placeholder);}
  else{
   const select=document.createElement('select');select.setAttribute('aria-label',`Tatsächliches Feld für Dart ${i+1}`);select.disabled=busy;
   const blank=document.createElement('option');blank.value='';blank.textContent='?';select.append(blank);
   for(const label of labels){const o=document.createElement('option');o.value=label;o.textContent=label;select.append(o);}
   select.value=selected(p,v);row.classList.toggle('corrected',select.value!==p.label);
   const hint=document.createElement('small');hint.textContent=!select.value?'Feld auswählen':select.value!==p.label?'Korrigiert':'Ändern';
   select.onchange=()=>{choices.set(p.id,select.value);select.blur();draw();};row.append(select,hint);
  }rows.append(row);
 }}
 if(connectionError||!fresh())message(connectionError||'Verbindung wird geprüft. Bitte kurz warten …');
 else if(lastError)message(lastError);
 else if(!data?.online)message('Kamera-PC nicht verbunden. Programm am PC prüfen oder manuell weiterspielen.');
 else if(data.occupied)message('Board 1 ist noch mit einer anderen Aufnahme belegt. Diese zuerst abschließen.');
 else if(open&&Number(v.revision)!==Number(activeMatch.revision))message('Spielstand inzwischen geändert. Auf manuell wechseln und die Kameraaufnahme verwerfen.');
 else if(!data.state?.ready)message('Kamerabilder fehlen oder sind veraltet. Kameras am PC prüfen; vorhandene Würfe bleiben erhalten.');
 else if(open)message(data.state.epoch===v.id?(predictions.length===3?'Drei Darts erkannt. Kurz prüfen und einmal bestätigen.':data.state.message||'Bereit für den nächsten Dart.'):'Aufnahme wird am PC gestartet …');
 else if(data?.state?.phase==='off')message('Zum Start alle Pfeile herausziehen. Danach läuft die Leerboard-Erkennung automatisch.');
 else if(data?.state?.empty)message('Board leer erkannt. Nächste Aufnahme wird vorbereitet …');
 else message('Aufnahme abgeschlossen. Pfeile herausziehen – das leere Board wird automatisch erkannt.');
}
async function autoArm(){if(!document.getElementById('dp-moment')?.hidden)return;
 if(busy||autoStarting||!enabled||!allowed()||Date.now()<retryAfter||document.hidden)return;
 if(!fresh()||!data?.online||!data.state?.ready||!data.state.empty||data.state.phase!=='capture'||data.occupied||data.visit?.status==='open')return;
 // Never arm from a stale pre-commit heartbeat: the PC must have consumed the visit
 // and reached capture with an empty queue. The bridge publishes wait_empty first.
 autoStarting=true;
 try{await window.dartCameraCall('arm',{empty_confirmed:true});choices.clear();lastError='';}
 catch(e){lastError=e.message;retryAfter=Date.now()+5000;}
 finally{autoStarting=false;}
}
async function refresh(){
 if(polling||!enabled||!allowed()||document.hidden)return;
 polling=true;const id=activeMatch.id,generation=session;
 try{const next=await window.dartCameraCall('status');
  if(activeMatch?.id===id&&enabled&&generation===session){
   if(data?.visit?.id!==next.visit?.id)choices.clear();
   data=next;lastStatus=Date.now();connectionError='';draw();await autoArm();
  }
 }catch(e){if(enabled&&activeMatch?.id===id&&generation===session){lastStatus=0;connectionError='Verbindung unterbrochen. Würfe bleiben stehen; bitte Wiederverbindung abwarten. '+e.message;draw();}}
 finally{polling=false;}
}
async function run(fn){if(busy||autoStarting)return;busy=true;lastError='';draw();try{await fn();await refresh();}catch(e){lastError=e.message;message(e.message);}finally{busy=false;draw();}}
$('cameraMode').onclick=()=>run(async()=>{
 if(singleDartsThrown.length||manualInputBuffer)throw Error('Angefangene manuelle Eingabe zuerst abschließen oder zurücksetzen.');
 mode(true);await refresh();
});
$('cameraManual').onclick=()=>run(async()=>{
 // Read before switching: an automatic arm may have succeeded with a lost reply.
 if(enabled){data=await window.dartCameraCall('status');lastStatus=Date.now();connectionError='';}
 if(data?.visit?.status==='open'){
  if(!confirm('Kameraaufnahme verwerfen und diese Aufnahme vollständig manuell eingeben? Sie wird nicht zum Lernen verwendet.'))return;
  await window.dartCameraCall('discard',{epoch:data.visit.id});
 }
 mode(false);data=null;choices.clear();
});
$('cameraArm').onclick=()=>run(async()=>{
 if(!fresh()||!data?.online)throw Error('Bitte erst die Verbindung abwarten.');
 await window.dartCameraCall('arm',{empty_confirmed:true});choices.clear();
});
$('cameraCommit').onclick=()=>run(async()=>{
 if(!fresh()||!data?.online)throw Error('Bitte erst die Verbindung abwarten.');
 const captureMatch=activeMatch.id,captureRevision=activeMatch.revision;
 const assertContext=()=>{if(activeMatch?.id!==captureMatch||Number(activeMatch.revision)!==Number(captureRevision)||!allowed())throw Error('Spiel oder Berechtigung geändert. Aufnahme erneut prüfen.');};
 const v=data?.visit;if(!v||v.status!=='open')throw Error('Keine offene Aufnahme.');
 if(Number(v.revision)!==Number(activeMatch.revision))throw Error('Spielstand geändert. Aufnahme verwerfen.');
 const accepted=v.predictions.map(p=>({id:p.id,label:selected(p,v)}));
 if(accepted.some(p=>!labels.includes(p.label)))throw Error('Bitte bei jedem nicht erkannten Dart das Feld auswählen.');
 const hits=accepted.map(p=>hit(p.label));
 if(!hits.length)throw Error('Kein Dart vorhanden.');
 let rest=activeMatch['p'+activeMatch.turn+'Score'];for(let i=0;i<hits.length;i++){rest-=hits[i].value;if(rest<=1&&i<hits.length-1)throw Error('Nach Checkout oder Überwerfen wurden zusätzliche Darts erfasst. Bitte manuell korrigieren.');}
 if(hits.length<3&&rest>1&&!confirm('Aufnahme wirklich mit weniger als drei Darts abschließen?'))return;
 // The single user click confirms all displayed fields. No labels are learned until score commits.
 for(const p of accepted){assertContext();await window.dartCameraCall('confirm',{epoch:v.id,...p});}
 assertContext();const current=await window.dartCameraCall('status');assertContext();
 if(current.visit?.id!==v.id||current.visit.status!=='open'||current.visit.predictions.length!==accepted.length||accepted.some((p,i)=>current.visit.predictions[i]?.id!==p.id||current.visit.labels[p.id]!==p.label))throw Error('Aufnahme oder Korrektur wurde inzwischen geändert. Bitte erneut prüfen.');
 window.dartVisit={score:hits.reduce((s,h)=>s+h.value,0),darts:hits.length,double:hits.at(-1).mult===2&&hits.at(-1).base>0,hits};window.dartVisitDarts=hits.length;
 submittingEpoch=v.id;try{await window.submitFinalTurnScore(window.dartVisit.score);}finally{submittingEpoch=null;}
});
const member=window.dartMemberCall;
window.dartMemberCall=async function(action,p={}){
 if(action==='score'&&submittingEpoch){return window.dartCameraCall('score',{...p,epoch:submittingEpoch});}
 return member(action,p);
};
const ui=window.updateScorerUI;window.updateScorerUI=function(...args){const r=ui(...args);draw();return r;};
const open=window.openLiveScorer;window.openLiveScorer=async function(...args){if(busy||autoStarting)return;await open(...args);draw();};
const close=window.closeLiveScorer;window.closeLiveScorer=function(...args){if(busy&&!window.dartSubmitting)return;mode(false);return close(...args);};
const pair=document.createElement('button');pair.textContent='Kamera-PC koppeln · Board 1';pair.hidden=true;document.querySelector('.nav-tabs').append(pair);
pair.onclick=async()=>{try{if(!confirm('Neuen sechsstelligen Kopplungscode erstellen? Er ist 5 Minuten gültig. Eine bisherige Kopplung wird ersetzt.'))return;const {data,error}=await supabaseClient.rpc('dart_camera',{action:'pair',p:{}});if(error||data?.error)throw Error(error?.message||data.error);alert('Kopplungscode: '+data.code+'\n\nDiese 6 Ziffern am Kamera-PC unter „Handy-Steuerung“ eingeben.\n5 Minuten gültig, einmal verwendbar.');}catch(e){alert(e.message);}};
function resume(){lastStatus=0;draw();keepAwake();if(!document.hidden)refresh();}
document.addEventListener('visibilitychange',resume);
window.addEventListener('online',resume);
window.addEventListener('offline',()=>{lastStatus=0;connectionError='Handy offline. Bitte Verbindung wiederherstellen; Aufnahme bleibt erhalten.';draw();});
setInterval(()=>{pair.hidden=!isAdmin;draw();if(!busy)refresh();},1500);
window.dartCameraUI={
 hit,
 pauseForCorrection:()=>{mode(false);data=null;lastStatus=0;},
 async releaseForPhone(){
  if(busy||autoStarting)return false;
  if(!enabled)return true;
  await $('cameraManual').onclick();
  return !enabled;
 }
};
})();

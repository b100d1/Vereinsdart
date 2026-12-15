(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const core=window.dartPhoneCore, scorer=$('liveScorerOverlay'), actions=$('cameraManual').parentElement;
  const options=$('scorerOptions'), optionsContent=$('scorerOptionsContent');
  const button=document.createElement('button');
  button.type='button';
  button.textContent='Handykamera';
  $('cameraMode').textContent='Kamera-PC';
  actions.append(button);
  const panel=document.createElement('section');
  panel.id='phone-camera';
  panel.className='board-section';
  panel.hidden=true;
  panel.innerHTML=`
    <header class="phone-camera-toolbar"><h3 id="phone-camera-title">Handykamera</h3><button type="button" id="phone-camera-caller" aria-pressed="false">Caller einschalten</button></header>
    <section id="phone-camera-visit" aria-labelledby="phone-camera-visit-title" hidden>
      <div class="phone-camera-total">
        <div><h4 id="phone-camera-visit-title">Aktuelle Aufnahme</h4><span id="phone-camera-count">0 von 3 Darts</span></div>
        <div class="phone-camera-points"><strong id="phone-camera-total">0</strong><span id="phone-camera-total-label">Punkte</span></div>
      </div>
      <div id="phone-camera-fields"></div><div id="phone-camera-quick" hidden></div><div class="phone-score-main"><small id="phone-score-caption">Spielstand</small><strong id="phone-score-rest"></strong><b id="phone-score-player"></b><small id="phone-score-detail"></small></div><div id="phone-score-players"></div>
      <p id="phone-camera-next-target" hidden></p>
      <p id="phone-camera-last" hidden></p>
    </section>
    <p id="phone-camera-status" role="status"></p><small id="phone-camera-diagnostic"></small>
    <div class="phone-camera-actions" id="phone-camera-live-actions" hidden>
      <button type="button" id="phone-camera-clear">Board ist leer</button>
      <select id="phone-camera-tip-dart" aria-label="Dart für Spitzenkorrektur"><option value="0">Dart 1</option><option value="1">Dart 2</option><option value="2">Dart 3</option></select>
      <button type="button" id="phone-camera-tip">Spitze im Bild korrigieren</button>
    </div>
    <button type="button" id="phone-camera-retry" hidden>Buchung erneut versuchen</button>
    <div class="phone-camera-preview"><video autoplay muted playsinline></video><canvas aria-label="Kalibrierpunkte im Kamerabild setzen"></canvas></div>
    <div class="phone-camera-actions" id="phone-camera-calibration"><button type="button" id="phone-camera-side">Handy seitlich · 4 Punkte</button><button type="button" id="phone-camera-auto">Scheibe automatisch erkennen</button><button type="button" id="phone-camera-back">Punkt zurück</button>
      <label id="phone-camera-zoom" class="phone-camera-zoom" hidden><span>Zoom</span><input type="range" id="phone-camera-zoom-range" min="1" max="2" step="0.1" value="1" aria-describedby="phone-camera-zoom-hint"><output id="phone-camera-zoom-value">1.0×</output><small id="phone-camera-zoom-hint">Scheibe möglichst groß, mit etwas Rand. Danach wird sie neu erkannt.</small></label>
      <button type="button" id="phone-camera-empty" hidden>Board ist leer · Starten</button></div>`;
  scorer.append(panel);
  panel.querySelector(".phone-camera-preview").after($("phone-camera-visit"));
  const tools=document.createElement('section');
  tools.id='phone-camera-tools';
  tools.hidden=true;
  tools.innerHTML=`
    <h3>Handykamera</h3>
    <div class="phone-camera-actions" id="phone-camera-corrections" hidden>
      <button type="button" id="phone-camera-miss">Fehlwurf</button>
      <button type="button" id="phone-camera-add">Dart ergänzen</button>
      <button type="button" id="phone-camera-drop">Letzten Dart entfernen</button>
      <button type="button" id="phone-camera-recalibrate">Neu kalibrieren</button>
    </div>
    <div id="phone-camera-tv-controls"><h4>TV-Livebild</h4>
    <button type="button" class="btn-sm btn-primary" id="phone-camera-share" disabled>Livebild für TV freigeben</button>
    <button type="button" class="btn-sm btn-secondary" id="phone-camera-unshare" hidden>TV-Freigabe beenden</button>
    <p id="phone-camera-tv-code" hidden></p><small id="phone-camera-tv-status" role="status"></small></div>
    <h4>Erkennung · 0.62 · Farbe, Schatten, Selbstlernen & feste Belichtung</h4>
    <label for="phone-camera-sensitivity">Empfindlichkeit</label>
    <select id="phone-camera-sensitivity"><option value="normal">Normal</option><option value="sensitive">Empfindlich · schwache Konturen</option><option value="robust">Robust · unruhiges Bild</option></select>
    <p>Nur bei leerem Board ändern. Danach wird das Referenzbild neu aufgenommen.</p>
    <details id="phone-camera-vision"><summary>Erkennungsbild anzeigen</summary>
    <canvas id="phone-camera-diff" width="384" height="384" aria-label="Erkannte Bildänderungen, gelb markiert"></canvas>
    <small>Gelb: Veränderung seit dem zuletzt erfassten Pfeil. Blau: Schatten, zählt nicht für Pfeilform und Spitze. Ein ruhiger Hintergrund und eine klare Pfeilform sind ideal.</small></details>
    <details><summary>Entzerrte Scheibe · Perspektive prüfen</summary><canvas id="phone-camera-rectified" width="384" height="384" style="width:100%;max-width:384px" aria-label="Perspektivisch entzerrte Scheibe"></canvas>
    <p>Bei seitlicher Kamera vier Punkte auf dem Doppelring setzen: D20, D6, D3, D11. Alle Ringe müssen auf dem grünen Netz liegen. Die Entzerrung gilt für die Scheibenfläche; ein verdeckter Einstichpunkt bleibt unklar.</p></details>
    <h4>Einrichtungs-Check</h4>
    <ul id="phone-camera-setup" class="phone-camera-setup"><li>Nach dem Einrichten des leeren Boards verfügbar.</li></ul>
    <h4>Vereins-KI · Trainingsbeispiele</h4>
    <p>Wir trainieren eine eigene KI, die Pfeilspitzen findet. Dafür braucht sie Beispiele aus echten Würfen.</p>
    <label class="phone-ai-consent"><input type="checkbox" id="phone-ai-consent" data-ai-consent disabled> Ich spende meine Würfe als Trainingsbeispiele.</label>
    <small>Gespeichert wird pro Dart ein kleiner Bildausschnitt der Scheibe (vorher/nachher, 128 × 128 Pixel), die Position der Spitze und das Feld – keine Personen, keine Namen, kein Ton. Nur Vereins-Admins haben Zugriff, ausschließlich zum Training. Am besten lernt die KI, wenn du die Spitze im Bild antippst. Widerruf jederzeit, dabei werden deine Beispiele gelöscht.</small>
    <p id="phone-ai-status" data-ai-status role="status"></p>
    <button type="button" class="btn-sm btn-secondary" id="phone-ai-delete" data-ai-delete disabled>Meine Beispiele löschen</button>
    <h4>Kamera-Lernstand</h4>
    <p id="phone-camera-learning" role="status"></p>
    <button type="button" class="btn-sm btn-secondary" id="phone-learning-refresh">Aktualisieren</button>
    <button type="button" class="btn-sm btn-secondary" id="phone-adapt-reset">Feinjustierung zurücksetzen</button>
    <small>Lernt aus euren Korrekturen (Spitze antippen, Feld ändern, Dart ergänzen/entfernen). Nach dem Umhängen des Handys zurücksetzen.</small>`;
  optionsContent.prepend(tools);
  const tvControls=$('phone-camera-tv-controls');
  const localCamera=document.createElement('section');
  localCamera.hidden=true;
  localCamera.innerHTML=`
    <button type="button" class="btn-sm btn-secondary" data-camera-manual>Manuell spielen</button>
    <details><summary>Optionen</summary><div></div></details>`;
  const localOptions=localCamera.querySelector('details');
  const localOptionsContent=localOptions.querySelector('div');
  const style=document.createElement('style');
  style.textContent=`
    #phone-camera[hidden],#phone-camera [hidden],#phone-camera-tools[hidden],#phone-camera-tools [hidden],
    .local-phone-camera[hidden],.local-camera-on .local-camera-manual,
    #scorerOptionsContent .camera-actions[hidden],.phone-tv-feed[hidden]{display:none!important}
    .local-phone-camera{margin:10px 0}
    .local-phone-camera>details{margin:8px 0}
    .local-phone-camera>details>summary{cursor:pointer}
    .local-phone-camera #phone-camera{overflow:visible;margin:8px 0}
    #phone-camera{order:2;flex:1 1 0;min-height:0;margin:0;padding:12px;overflow:auto}
    #phone-camera h3{margin:0 0 8px}#phone-camera p{line-height:1.45;color:#d6e2eb;margin:8px 0}
    #phone-camera-tools,.phone-tv-control{padding:10px 12px;border:1px solid #435966;border-radius:10px;background:#101b25}
    #phone-camera-tools h3{margin:0 0 6px}
    #phone-camera-tools h4{margin:12px 0 6px}
    #phone-camera-tools p{margin:0 0 6px;color:#d6e2eb;font-size:13px}
    #phone-camera-tools small,.phone-tv-control small{display:block;color:#d6e2eb}
    #phone-camera-tools small:empty,.phone-tv-control small:empty{display:none}
    #phone-camera-status{background:#0e1921;border-left:3px solid #b7ed65;padding:8px 10px;border-radius:8px;font-size:13px}
    #phone-camera button{min-height:44px}#phone-camera button:disabled{opacity:.55}
    .phone-camera-preview{position:relative;width:min(100%,480px);margin:auto}
    .phone-camera-preview video{display:block;width:100%;border-radius:10px;background:#0e1921;max-height:42vh;object-fit:fill}
    .phone-camera-preview canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation}
    .phone-camera-actions{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
    .phone-camera-total{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    .phone-camera-total h4{margin:0;font-size:15px;color:#f4f7f2}
    .phone-camera-total span{font-size:12px;color:#d6e2eb}
    .phone-camera-points{display:grid;justify-items:end}
    .phone-camera-points strong{font-size:clamp(36px,9vw,58px);line-height:1;color:#b7ed65;font-variant-numeric:tabular-nums}
    #phone-camera-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    .phone-dart{position:relative;display:grid;justify-items:center;align-content:center;min-width:0;min-height:86px;
      padding:6px 2px;gap:3px;border:1px solid #435966;border-radius:10px;background:#101b25;text-align:center}
    .phone-dart[data-state=hit]{background:#203427;border-color:#8cb968}
    .phone-dart[data-state=review]{background:#342b1c;border-color:#e6b852}
    .phone-dart:focus-within{outline:2px solid #fff;outline-offset:2px}
    .phone-dart span{font-size:11px;color:#d6e2eb}
    .phone-dart strong{font-size:clamp(21px,7vw,34px);line-height:1.12;color:#f4f7f2}
    .phone-dart[data-state=hit] strong{color:#b7ed65}
    .phone-dart[data-state=review] strong,.phone-dart[data-state=review] .phone-dart-score{color:#ffda8b}
    .phone-dart .phone-dart-score{font-size:12px;font-weight:700}
    .phone-dart select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}
    .phone-dart select:disabled{cursor:default}
    #phone-camera-last{font-size:12px}
    #phone-camera-corrections button{flex:1 1 auto;margin:0;padding:6px;font-size:13px}
    #phone-camera.is-calibrated{padding:8px;background:#101a16;border:1px solid #36483a;border-radius:14px}
    #phone-camera.is-calibrated h3,#phone-camera.is-calibrated #phone-camera-calibration{display:none}
    #phone-camera.is-calibrated #phone-camera-visit{padding:8px;border-radius:10px;background:#16241c}
    #phone-camera.is-calibrated #phone-camera-status{margin:5px 0;background:transparent;border:0;padding:0 4px}
    #phone-camera.is-calibrated .phone-camera-preview{width:min(100%,540px,calc(45dvh * var(--camera-ratio,1.78)));margin:8px auto 0}
    #phone-camera.is-calibrated video{max-height:none}
    #phone-camera.is-calibrated canvas{pointer-events:none}
    #phone-camera.is-calibrated.is-tip-edit .phone-camera-preview canvas:last-child{pointer-events:auto;cursor:crosshair}
    #phone-camera-tools button,#phone-camera-sensitivity{min-height:44px}
    #phone-camera-sensitivity{width:100%;max-width:100%;background:#14202a;color:#f4f7f2;border:1px solid #718395;border-radius:8px;padding:8px}
    #phone-camera-diff{display:block;width:min(100%,384px);height:auto;margin:8px auto;background:#081117}
    #phone-camera-vision summary{padding:10px 0;cursor:pointer}
    .phone-ai-training{margin:8px 0}.phone-ai-training summary{cursor:pointer;padding:6px 0}
    .phone-ai-training p,.phone-ai-training small{display:block;margin:6px 0;font-size:13px}
    .phone-ai-consent{display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-size:14px;color:#f4f7f2}
    .phone-ai-consent input{width:22px;height:22px;flex:none}
    .phone-camera-setup{margin:0 0 6px;padding-left:0;list-style:none;font-size:13px;color:#d6e2eb}
    .phone-camera-setup li{margin:3px 0;padding-left:1.4em;text-indent:-1.4em}
    .phone-camera-setup li[data-ok=true]::before{content:"✓ ";color:#b7ed65}
    .phone-camera-setup li[data-ok=false]::before{content:"⚠ ";color:#ffda8b}
    .phone-camera-setup li[data-ok=null]::before{content:"ℹ ";color:#9fc3d8}
    .phone-camera-zoom{flex:1 1 100%;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px 10px;padding:8px 10px;border:1px solid #435966;border-radius:10px;background:#101b25}
    .phone-camera-zoom input{width:100%;min-height:36px;accent-color:#b7ed65}
    .phone-camera-zoom output{min-width:3.2em;text-align:right;font-weight:800;color:#b7ed65;font-variant-numeric:tabular-nums}
    .phone-camera-zoom small{grid-column:1/-1;color:#b8c8cf;font-size:12px}
    #phone-camera-quick{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 2px}
    #phone-camera-quick>span{font-size:12px;color:#d6e2eb;margin-right:2px}
    #phone-camera-quick button{flex:1 1 0;min-width:58px;min-height:44px;padding:4px 8px;font-size:17px;font-weight:800;border-radius:10px;background:#16241c;border:1px solid #6e8f3c;color:#b7ed65}
    #phone-camera-quick button[data-other]{flex:0 0 auto;font-size:13px;font-weight:600;color:#d6e2eb;border-color:#435966;background:#101b25}
    #phone-camera-diagnostic{display:block;color:#b8c8cf;font-size:12px;overflow-wrap:anywhere;margin:5px 0}
    .phone-tv-control input{width:100%;min-width:0;min-height:44px;padding:6px;color:white;background:#14202a;border:1px solid #718395;border-radius:8px;font:inherit}
    #phone-camera-tv-code{font-weight:800;letter-spacing:.08em}
    .phone-tv-control summary{cursor:pointer;padding:6px 0;font-weight:700}
    .phone-camera-on .scorer-input-section,.phone-camera-on #starterBox{display:none!important}
    .phone-tv-control form{display:flex;gap:8px;align-items:end;flex-wrap:wrap;margin-bottom:6px}
    .phone-tv-control form label{display:grid;gap:4px;flex:1 1 14rem;min-width:0}
    .phone-tv-control input{box-sizing:border-box}
    .phone-tv-feed{display:flex;flex-direction:column;align-items:center;gap:5px;margin:0 0 12px;padding:10px;border:1px solid #435966;border-radius:14px;background:#101b25}
    .phone-tv-feed video{display:block;width:min(100%,640px);max-height:32vh;object-fit:contain;background:#081117}
    .phone-tv-feed figcaption{color:#b7ed65;font-weight:700}
    #view-tv:has(.phone-tv-feed:not([hidden])) #club-tv-boards[data-count="1"] .tv-player>strong{font-size:clamp(56px,10vh,145px)}
    @media(orientation:landscape) and (max-height:600px){
      #phone-camera{margin-top:44px}
    }
    @media(orientation:portrait) and (max-height:740px){
      #phone-camera.is-calibrated .phone-dart{min-height:66px}
      #phone-camera.is-calibrated .phone-camera-points strong{font-size:36px}
    }
  `;
  document.head.append(style);

  const video=panel.querySelector('video'), overlay=panel.querySelector('canvas');
  const marks=overlay.getContext('2d');
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d',{willReadFrequently:true});
  const tracking=window.dartPhoneTracking;
  const cameraSettings=window.dartCameraSettings;
  let cameraLock=null, shadowStats={sum:0,n:0};
  function cameraTrack(){return stream?.getVideoTracks?.()[0]||null;}
  function holdCamera(){
    if (cameraLock || !cameraTrack() || !cameraSettings) return;
    cameraLock={locked:[],restore:[],pending:true};
    cameraSettings.lock(cameraTrack()).then(state=>{
      cameraLock=state;
      // Frames taken while the camera switches modes must not enter the reference.
      settling=Date.now()+900;
      if (referenceFrames) referenceFrames=[];
      renderSetup();
    });
  }
  function releaseCamera(){
    const state=cameraLock;cameraLock=null;
    if (state && cameraTrack()) cameraSettings.unlock(cameraTrack(),state);
  }
  // ---- Training samples for the club's tip model (opt-in) ----
  const samples=window.dartTipSamples;
  const beforeCanvas=document.createElement('canvas'), emptyCanvas=document.createElement('canvas');
  let aiStatus=null, aiBusy=false, aiSent=0;
  function snapshot(target,source=canvas){
    if (!source.width) return;
    if (target.width!==source.width||target.height!==source.height){target.width=source.width;target.height=source.height;}
    target.getContext('2d').drawImage(source,0,0);
  }
  function takeSample(candidate,prediction,position){
    if (!aiStatus?.consent || !samples || !candidate || !position || !Number.isInteger(prediction.tipIndex) || !beforeCanvas.width) return null;
    const tip=calibration.project(...position), tail=calibration.project(...candidate.ends[1-prediction.tipIndex]);
    const box=samples.cropBox([tip,tail],canvas.width,canvas.height);
    return {box,pair:samples.pairCanvas(beforeCanvas,canvas,box),detected:tip,tail,detectedField:prediction.suggestion};
  }
  async function sendSamples(accepted){
    if (!aiStatus?.consent || !samples) return;
    const pxPerMm=cameraSettings?.boardGeometry(calibration.project,1).pxPerMm;
    for (const dart of accepted) {
      const sample=dart.sample;dart.sample=null;
      if (!sample) continue;
      const tapped=dart.learn?.truth;
      const confirmed=!tapped && !dart.learn?.label && dart.certain && dart.label===sample.detectedField;
      if (!tapped && !confirmed) continue; // field changed without a tap: the true tip is unknown
      const meta=samples.record({kind:tapped?'tap':'confirmed',truth:tapped?calibration.project(...tapped):sample.detected,
        detected:sample.detected,tail:sample.tail,field:dart.label,detectedField:sample.detectedField,box:sample.box,pxPerMm,version:'0.59'});
      if (!meta) continue;
      try {if (await samples.upload(supabaseClient,await samples.jpeg(sample.pair),meta)) aiSent++;} catch (_) {}
    }
    renderAi();
  }
  async function refreshAi(){
    if (!samples) return;
    try {aiStatus=await samples.status(supabaseClient);} catch (_) {aiStatus=null;}
    renderAi();
  }
  function renderAi(){
    const text=aiText();
    for (const box of document.querySelectorAll('[data-ai-consent]')) {box.disabled=!aiStatus||aiBusy;box.checked=!!aiStatus?.consent;}
    for (const button of document.querySelectorAll('[data-ai-delete]')) button.disabled=!aiStatus||aiBusy||!aiStatus.samples&&!aiStatus.consent;
    for (const info of document.querySelectorAll('[data-ai-status]')) if (info.textContent!==text) info.textContent=text;
  }
  function aiText(){
    return !aiStatus?'Nur für angemeldete Mitglieder mit Verbindung verfügbar.':
      (aiStatus.consent?'Du spendest Trainingsbeispiele. ':'Du spendest keine Beispiele. ')+
      'Von dir: '+(aiStatus.samples+aiSent)+' · Verein gesamt: '+(aiStatus.total+aiSent)+'.';
  }

  // ---- Zoom (camera zoom where the browser offers it) ----
  const zoomKey='dartpro.phone-camera.zoom';
  let zoomTimer=0;
  function zoomUI(){
    const range=cameraSettings?.zoomRange(cameraTrack());
    $('phone-camera-zoom').hidden=!range;
    if(!range)return null;
    const input=$('phone-camera-zoom-range');
    input.min=range.min;input.max=Math.min(range.max,8);input.step=range.step;input.value=range.value;
    $('phone-camera-zoom-value').textContent=Number(range.value).toFixed(1)+'×';
    return range;
  }
  async function restoreZoom(){
    let saved=NaN;try{saved=Number(localStorage.getItem(zoomKey));}catch(_){}
    if(Number.isFinite(saved)&&saved>0&&cameraSettings?.zoomRange(cameraTrack()))await cameraSettings.setZoom(cameraTrack(),saved);
    zoomUI();
  }
  $('phone-camera-zoom-range').oninput=event=>{
    const value=Number(event.target.value);
    $('phone-camera-zoom-value').textContent=value.toFixed(1)+'×';
    clearTimeout(zoomTimer);
    zoomTimer=setTimeout(async()=>{
      if(!stream||empty||referenceFrames)return;
      const applied=await cameraSettings.setZoom(cameraTrack(),value);
      if(applied===null){message('Zoom konnte nicht eingestellt werden.');return;}
      try{localStorage.setItem(zoomKey,String(applied));}catch(_){}
      // The picture changed: the old calibration no longer fits. Detect the board again.
      const wasSide=sideMode;resetCalibration();sideMode=wasSide;
      setTimeout(()=>{if(stream&&!calibration&&!sideMode)$('phone-camera-auto').click();
        else if(sideMode)message('Zoom '+applied.toFixed(1)+'×. Jetzt die vier Punkte neu setzen: '+anchors[0]+'.');},450);
    },350);
  };

  function renderSetup(){
    const list=$('phone-camera-setup');
    if (!list || !calibration || !empty || !cameraSettings) return;
    const geometry=cameraSettings.boardGeometry(calibration.project,video.videoWidth/Math.max(1,canvas.width));
    const light=cameraSettings.boardLight(empty,calibration.indices,core.size);
    const items=cameraSettings.setupReport({...geometry,...light,noise,
      shadowShare:shadowStats.n?shadowStats.sum/shadowStats.n:NaN,samples:shadowStats.n,
      locked:cameraLock&&!cameraLock.pending?cameraLock.locked:null,
      zoomRoom:(()=>{const z=cameraSettings.zoomRange(cameraTrack());return !!z&&z.value<Math.min(z.max,8)-1e-6;})()});
    list.replaceChildren(...items.map(item=>{const li=document.createElement('li');li.dataset.ok=String(item.ok);li.textContent=item.text;return li;}));
  }
  const analysisCanvas=document.createElement('canvas'),analysisContext=analysisCanvas.getContext('2d',{willReadFrequently:true});
  const trackingCanvas=document.createElement('canvas'), trackingContext=trackingCanvas.getContext('2d',{willReadFrequently:true});
  const stabilized=document.createElement('canvas'), stabilizedContext=stabilized.getContext('2d');
  stabilized.hidden=true;stabilized.style.pointerEvents='none';
  stabilized.setAttribute('aria-label','Stabilisiertes Kamerabild');
  video.after(stabilized);
  let tracker=null, trackingState=null, tipEdit=-1, sideMode=false;
  function clearTracking() {tracker=null;trackingState=null;stabilized.hidden=true;tipEdit=-1;panel.classList.remove('is-tip-edit');}
  function trackingImage() {
    const w=320,h=Math.round(canvas.height/canvas.width*w);
    if(trackingCanvas.width!==w||trackingCanvas.height!==h){trackingCanvas.width=w;trackingCanvas.height=h;}
    trackingContext.drawImage(video,0,0,w,h);
    const rgba=trackingContext.getImageData(0,0,w,h).data;
    return Uint8Array.from({length:w*h},(_,i)=>(rgba[i*4]*77+rgba[i*4+1]*150+rgba[i*4+2]*29)>>8);
  }
  function seedTracking() {
    const image=trackingImage(),scale=canvas.width/trackingCanvas.width;
    tracker=tracking.create(image,trackingCanvas.width,trackingCanvas.height,(x,y)=>{
      const p=calibration.unproject(x*scale,y*scale);
      return Math.hypot(p[0]-192,p[1]-192)<170;
    });
    trackingState=null;
  }
  const status=$('phone-camera-status'), fields=$('phone-camera-fields');
  const anchors=['D20 oben','D6 rechts','D3 unten','D11 links'];
  const modelKey='dartpro.phone-camera.local.v2';
  const legacyModelKey='dartpro.phone-camera.board1.v1';
  let model=core.newModel(), shared=null, sync='pending', reading=false;
  // Self-tuning (tip offset + sensitivity) learned from this device's corrections,
  // with an optional prior shared by all members (numbers only, never images).
  const adaptKey='dartpro.phone-camera.adapt.v1';
  let adapt=core.newAdapt(), sharedAdapt=null, adaptPushed=0, adaptDirty=false, visitEvents={missed:0,falsePositives:0};
  try {const saved=JSON.parse(localStorage.getItem(adaptKey)||'null');if (core.validAdapt(saved)) adapt=saved;} catch (_) {}
  try {
    const saved=JSON.parse(localStorage.getItem(modelKey)||localStorage.getItem(legacyModelKey)||'null');
    if (saved?.weights?.length===5 && saved.weights.every(n=>Number.isFinite(n)&&Math.abs(n)<=5) &&
        Number.isInteger(saved.samples) && Number.isInteger(saved.trained) && Number.isFinite(saved.contrast)) model=saved;
  } catch (_) {}

  let session=null, stream=null, points=[], calibration=null, empty=null, previous=null, acceptedFrame=null;
  let darts=[], lastVisit=null, revision=null, stable=0, clearFrames=0, occupied=false, removed=false, settling=0;
  let referenceFrames=null, noise=0, chromaNoise=0, stableAnchor=null, pendingCandidate=null, manualSync=false;
  let lastVideoTime=-1, lastVideoAt=0;
  let sensitivity='normal';
  try {const saved=localStorage.getItem('dartpro.phone-camera.sensitivity');if (['normal','sensitive','robust'].includes(saved)) sensitivity=saved;} catch (_) {}
  $('phone-camera-sensitivity').value=sensitivity;
  let booking=false, failed=false, pause=false, request=0, wake=null, wakePending=false, saving=null;

  const tournamentAllowed=()=>activeMatch && Number(activeMatch.board)>0 && !activeMatch.isFinished && window.dartCanScore();
  let sessionBoard=0, localMode=null, wasReady=false;
  const localModes=[];
  const allowed=()=>localMode ? !activeMatch && !!localMode.game() : tournamentAllowed();
  const scoringReady=()=>allowed() && (!localMode || localMode.ready()) && $('dp-moment').hidden;
  const currentRevision=()=>localMode ? localMode.revision() : activeMatch?.revision;
  const currentOptions=()=>localMode ? localOptions : options;
  const hitsFor=items=>items.map(dart=>window.dartCameraUI.hit(dart.label));
  function canBook() {
    if (!localMode) return core.canBook(darts,activeMatch?.['p'+activeMatch.turn+'Score']);
    return !!darts.length && darts.every(dart=>dart.label) && localMode.complete(hitsFor(darts));
  }
  function message(text) {
    if(status.textContent!==text) status.textContent=text;
    status.hidden=!text;
  }

  function setCalibrated(ready) {
    panel.classList.toggle('is-calibrated',ready);
    $('phone-camera-visit').hidden=!ready;
    $('phone-camera-corrections').hidden=!ready;
    if (!localMode) {
      if (ready) optionsContent.prepend(actions);
      else if (actions.parentElement!==scorer) scorer.append(actions);
    }
    overlay.setAttribute('aria-label',ready?'Kamerabild mit markierten Darttreffern':'Kalibrierpunkte im Kamerabild setzen');
    panel.scrollTop=0;
  }

  const caller=window.dartCameraCaller;
  const callerButton=$('phone-camera-caller');
  function callerUI(){
    callerButton.disabled=!caller.supported;
    callerButton.setAttribute('aria-pressed',String(caller.enabled));
    callerButton.textContent=!caller.supported?'Caller nicht verfügbar':caller.enabled?'Caller an · Ausschalten':'Caller einschalten';
  }
  callerButton.onclick=()=>{caller.toggle();callerUI();};
  callerUI();
  function scoreboard(){
    const data=localMode ? localMode.scoreboard?.() : activeMatch && {
      turn:activeMatch.turn-1,
      players:[1,2].map(i=>({name:activeMatch['p'+i]?.name||'Spieler '+i,score:activeMatch['p'+i+'Score']})),
      caption:'Restpunkte · gebucht',
      detail:'Leg '+(Number(activeMatch.p1Legs)+Number(activeMatch.p2Legs)+1)
    };
    const player=data?.players?.[data.turn||0];
    $('phone-score-caption').textContent=data?.caption||'Training';
    $('phone-score-rest').textContent=player?.score??'–';
    $('phone-score-player').textContent=player?.name||'Am Wurf';
    $('phone-score-detail').textContent=data?.detail||'';
    const strip=$('phone-score-players');
    strip.replaceChildren();
    for(const [i,p] of (data?.players||[]).entries()){
      const item=document.createElement('div');item.className=i===data.turn?'active':'';
      const score=document.createElement('strong'),name=document.createElement('span');
      score.textContent=p.score;name.textContent=p.name;item.append(score,name);strip.append(item);
    }
  }

  async function keepAwake() {
    if (!session || document.hidden || wake || wakePending || !navigator.wakeLock) return;
    const owner=session;
    wakePending=true;
    try {
      const lock=await navigator.wakeLock.request('screen');
      if (session!==owner || document.hidden) {await lock.release(); return;}
      wake=lock;
      lock.addEventListener('release',()=>{if(wake===lock) wake=null;});
    } catch (_) {} finally {wakePending=false;}
  }

  function stop() {
    if (!session) return;
    request++;
    caller.cancel();
    releaseCamera();
    session=null;
    setCalibrated(false);
    tools.hidden=true;
    currentOptions().open=false;
    if (localMode) {
      localMode.end?.();
      localMode.mount.classList.remove('local-camera-on');
      localCamera.hidden=true;
      scorer.append(panel);
      optionsContent.prepend(tools);
      localCamera.remove();
      tvControls.hidden=false;
      localMode=null;
    }
    window.dartPhoneTV.stop();
    $('phone-camera-tv-code').hidden=true;
    $('phone-camera-tv-code').textContent='';
    $('phone-camera-tv-status').textContent='';
    $('phone-camera-share').hidden=false;
    $('phone-camera-unshare').hidden=true;
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;
    video.srcObject=null;
    const lock=wake;
    wake=null;
    lock?.release().catch(()=>{});
    empty=previous=acceptedFrame=null;
    referenceFrames=null;pendingCandidate=stableAnchor=null;manualSync=false;lastVideoTime=-1;
    calibration=null;clearTracking();
    points=[];
    darts=[];
    lastVisit=null;
    canvas.width=canvas.height=0;
    overlay.width=overlay.height=0;
    pause=failed=false;
    panel.hidden=true;
    button.classList.remove('active');
    scorer.classList.remove('phone-camera-on');
    $('cameraManual').classList.add('active');
  }

  function drawMarks() {
    marks.clearRect(0,0,overlay.width,overlay.height);
    const playing=calibration && empty;
    if (calibration && !empty) {
      marks.strokeStyle='#b7ed65';marks.lineWidth=1.5;
      for (const mm of [6.35,15.9,99,107,162,170]) {
        marks.beginPath();
        for(let k=0;k<=120;k++) {
          const a=k*Math.PI/60, r=mm*151/170;
          const [x,y]=calibration.project(192+r*Math.sin(a),192-r*Math.cos(a));
          if (!k) marks.moveTo(x,y);else marks.lineTo(x,y);
        }
        marks.stroke();
      }
      for(let k=0;k<20;k++) {
        const a=(k+.5)*Math.PI/10;
        marks.beginPath();
        for(const mm of [15.9,170]) {
          const r=mm*151/170,[x,y]=calibration.project(192+r*Math.sin(a),192-r*Math.cos(a));
          if (mm===15.9) marks.moveTo(x,y);else marks.lineTo(x,y);
        }
        marks.stroke();
      }
    }
    const dots=playing ? darts.map(d=>d.position && calibration.project(...d.position)) : points;
    for (const [i,dot] of dots.entries()) {
      if (!dot) continue;
      const [x,y]=dot;
      marks.beginPath();
      marks.arc(x,y,Math.max(6,overlay.width/100),0,2*Math.PI);
      marks.lineWidth=3;
      marks.strokeStyle='#101922';
      marks.stroke();
      marks.fillStyle=playing && !darts[i].label?'#ffda8b':'#b7ed65';
      marks.fill();
      marks.font='bold 19px sans-serif';
      marks.fillText(String(i+1),x+10,y-6);
    }
  }

  const displayField=label=>label==='MISS'?'0':label==='BULL'?'Bull':label;
  // Quick correction: nearest neighbouring fields of the latest camera dart, one tap each.
  let quickKey='';
  function renderQuick(){
    const box=$('phone-camera-quick');
    const index=darts.length-1,dart=darts[index];
    const usable=dart&&Array.isArray(dart.position)&&!booking&&!failed&&!pause&&tipEdit<0;
    const shown=usable?(dart.label||dart.suggestion||''):'';
    const options=usable?core.alternatives(dart.position,shown,3):[];
    const key=usable?index+':'+shown+':'+options.join(','):'';
    box.hidden=!options.length;
    if(key===quickKey)return;quickKey=key;
    box.replaceChildren();
    if(!options.length)return;
    const lead=document.createElement('span');lead.textContent='Dart '+(index+1)+' war:';box.append(lead);
    for(const label of options){
      const b=document.createElement('button');b.type='button';b.dataset.label=label;
      b.textContent=label==='MISS'?'Fehlwurf':label==='BULL'?'Bullseye':label==='25'?'Bull':label;
      b.setAttribute('aria-label','Dart '+(index+1)+' auf '+b.textContent+' korrigieren');
      box.append(b);
    }
    const other=document.createElement('button');other.type='button';other.dataset.other='';other.textContent='Anderes …';box.append(other);
  }
  $('phone-camera-quick').addEventListener('click',event=>{
    const b=event.target.closest('button');if(!b)return;
    const index=darts.length-1,slot=dartSlots[index];if(!slot||!darts[index])return;
    if(b.dataset.other!==undefined){slot.select.focus();slot.select.showPicker?.();return;}
    slot.select.value=b.dataset.label;
    slot.select.dispatchEvent(new Event('change'));
  });
  const dartSlots=Array.from({length:3},(_,i)=>{
    const tile=document.createElement('div');
    tile.className='phone-dart';
    tile.innerHTML='<span>Dart '+(i+1)+'</span><strong></strong><span class="phone-dart-score"></span>';
    const select=document.createElement('select');
    select.setAttribute('aria-label','Feld für Dart '+(i+1)+' korrigieren');
    select.add(new Option('Feld wählen',''));
    for (const item of core.labels) select.add(new Option(item==='MISS'?'Fehlwurf (0)':item==='BULL'?'Bullseye (50)':item,item));
    select.onchange=()=>{
      const dart=darts[i];
      if (!dart) return;
      const oldLabel=dart.label;
      dart.label=select.value;
      dart.checked=!!dart.label;
      if (dart.learn) dart.learn.label=dart.label && dart.label!==dart.learn.auto ? dart.label : '';
      if(dart.label && dart.label!==oldLabel) caller.hit(dart.label,!!oldLabel);
      const position=dart.candidate?.ends[dart.candidate.labels.indexOf(dart.label || dart.suggestion)];
      dart.position=position;
      renderDarts();
      if (canBook() && darts.every(item=>item.label==='MISS' && !item.candidate)) removed=true;
      if (removed && !failed) book();
    };
    tile.append(select);
    fields.append(tile);
    return {tile,select,field:tile.querySelector('strong'),score:tile.querySelector('.phone-dart-score')};
  });

  function renderDarts() {
    update();
    drawMarks();
  }

  function renderLearning() {
    const samples=shared?.samples;
    const total=samples===undefined?'':samples+(samples===1?' geprüfter Treffer':' geprüfte Treffer');
    const sharedStatus=sync==='offline'
      ? total ? total+' (letzter Stand, Verbindung unterbrochen)' : 'Gemeinsamer Lernstand gerade nicht erreichbar'
      : total || 'Gemeinsamer Lernstand wird geladen …';
    const target=$('phone-camera-learning');
    const offset=core.adaptOffset(adapt,sharedAdapt),bias=core.adaptBias(adapt);
    const tune='Feinjustierung: Spitze '+(offset.along>=0?'+':'')+offset.along.toFixed(1)+' px entlang, '+(offset.perp>=0?'+':'')+offset.perp.toFixed(1)+' px quer ('+offset.samples+' Korrekturen'+(sharedAdapt?.users>=3?', Startwert aus '+sharedAdapt.users+' Geräten':'')+') · Empfindlichkeit '+(bias>0?'robuster +'+bias:bias<0?'empfindlicher '+bias:'neutral')+' ('+adapt.misses+' übersehen, '+adapt.falses+' falsch erkannt)';
    const text=sharedStatus+' · Lokal: '+model.trained+' Richtungs-Korrekturen. '+tune+'.';
    if (target.textContent!==text) target.textContent=text;
  }

  function update() {
    scoreboard();
    let total=0;
    const unresolved=darts.some(d=>!d.label);
    const ready=scoringReady();
    const complete=ready && canBook();
    dartSlots.forEach(({tile,select,field,score},i)=>{
      const dart=darts[i], label=dart?.label, suggestion=dart?.suggestion;
      const points=label ? window.dartCameraUI.hit(label).value : 0;
      total+=points;
      tile.dataset.state=label?'hit':dart?'review':'empty';
      field.textContent=label ? String(points) : dart?'?':'–';
      score.textContent=label ? label==='MISS'?'Fehlwurf':displayField(label) : dart?'Prüfen: '+displayField(suggestion||'?'):'Offen';
      select.hidden=!dart;
      select.disabled=booking||failed||pause||!dart;
      select.value=label||'';
    });
    renderQuick();
    $('phone-camera-total').textContent=total;
    $('phone-camera-total-label').textContent=unresolved?'Punkte erfasst':'Punkte';
    $('phone-camera-count').textContent=darts.length+' von 3 Darts';
    const nextTarget=$('phone-camera-next-target');
    const preview=localMode?.nextTarget && ready && darts.length && !unresolved && !complete ? localMode.nextTarget(hitsFor(darts)) : '';
    nextTarget.hidden=!preview;
    nextTarget.textContent=preview;
    const last=$('phone-camera-last');
    last.hidden=!lastVisit;
    last.textContent=lastVisit ? 'Letzte Aufnahme · '+lastVisit.fields.join(' · ')+' = '+lastVisit.total+' geworfen' : '';
    renderLearning();
    $('phone-camera-miss').disabled=!ready||booking||pause||failed||darts.length>=3||complete||unresolved;
    $('phone-camera-retry').hidden=!failed;
    $('phone-camera-retry').disabled=booking;
    $('phone-camera-recalibrate').disabled=booking||failed;
    $('phone-camera-live-actions').hidden=!calibration;
    $('phone-camera-clear').disabled=booking||failed||pause||!ready||!calibration;
    $('phone-camera-tip').disabled=booking||failed||pause||!darts.length||removed;
    $('phone-camera-tip-dart').disabled=booking||failed||pause||!darts.length||removed;
    $('phone-camera-empty').disabled=booking||!calibration||!!referenceFrames;
    $('phone-camera-sensitivity').disabled=booking||failed||pause||!!darts.length||!!referenceFrames;
    $('phone-camera-back').hidden=!!empty||!stream;
    $('phone-camera-back').disabled=!points.length||!!referenceFrames;
    $('phone-camera-drop').disabled=booking||pause||failed||!darts.length;
    $('phone-camera-add').disabled=!ready||booking||pause||failed||darts.length>=3||complete;
    if(localMode===checkMode){
      evaluate.disabled=!empty||!!referenceFrames||pause||failed;
      if(empty&&!referenceFrames&&!pause&&!failed)message(reviewed?'Pfeil herausziehen und bestätigen.':darts.length?'Spitzenmarkierung prüfen und Wurf auswerten.':'Auf '+targets[step]+' werfen und Wurf auswerten.');
      return;
    }
    if (booking) {message('Aufnahme wird gespeichert …'); return;}
    if (failed || pause || !empty || referenceFrames || tipEdit>=0) return;
    if (unresolved) message(removed?'Board leer. Offene Dartkacheln antippen, um die Aufnahme zu buchen.':'Dartkachel antippen und das getroffene Feld wählen.');
    else if (removed && !complete) message('Board ist leer. Fehlwürfe eintragen oder Treffer prüfen.');
    else if (complete) message('Pfeile herausziehen. Das leere Board bestätigt die Aufnahme.');
    else if (!ready) message(localMode ? 'Warte auf die nächste Aufnahme.' : 'Nach der Statistik geht es weiter.');
    else message('Bereit für den nächsten Pfeil.');
  }

  function capture() {
    if(!tracker)seedTracking();
    trackingState=tracker.track(trackingImage());
    if(!trackingState.ok)return null;
    const m=trackingState.pose, scale=canvas.width/trackingCanvas.width, mc=m.c??-m.b,md=m.d??m.a,det=m.a*md-m.b*mc;
    const tx=m.x*scale,ty=m.y*scale;
    context.setTransform(1,0,0,1,0,0);
    context.clearRect(0,0,canvas.width,canvas.height);
    context.setTransform(md/det,-m.b/det,-mc/det,m.a/det,(-md*tx+mc*ty)/det,(m.b*tx-m.a*ty)/det);
    context.drawImage(video,0,0,canvas.width,canvas.height);
    context.setTransform(1,0,0,1,0,0);
    // Never score when the tracked scoring surface leaves the camera image.
    for(let i=0;i<40;i++){
      const t=i*Math.PI/20,p=calibration.project(192+156*Math.sin(t),192+156*Math.cos(t));
      const q=tracking.map({...m,x:tx,y:ty},...p);
      if(q[0]<2||q[1]<2||q[0]>=canvas.width-2||q[1]>=canvas.height-2)return null;
    }
    if(stabilized.width!==canvas.width||stabilized.height!==canvas.height){stabilized.width=canvas.width;stabilized.height=canvas.height;}
    stabilizedContext.drawImage(canvas,0,0);stabilized.hidden=false;drawMarks();
    if(analysisCanvas.width!==canvas.width||analysisCanvas.height!==canvas.height){analysisCanvas.width=canvas.width;analysisCanvas.height=canvas.height;}
    // A small spatial prefilter limits resampling shimmer at wires. The live
    // preview stays sharp; no temporal averaging can absorb arriving darts.
    analysisContext.clearRect(0,0,canvas.width,canvas.height);
    analysisContext.filter='blur('+(canvas.width/800)+'px)';
    analysisContext.drawImage(canvas,0,0);
    const frame=core.rectified(analysisContext.getImageData(0,0,canvas.width,canvas.height).data,calibration);
    const rectified=$('phone-camera-rectified'),rc=rectified.getContext('2d');
    if(rectified.parentElement.open){const img=rc.createImageData(384,384);for(let i=0;i<frame.length;i++){img.data[i*4]=img.data[i*4+1]=img.data[i*4+2]=frame[i];img.data[i*4+3]=255;}rc.putImageData(img,0,0);}
    return frame;
  }

  function resetCalibration() {
    caller.cancel();
    $('phone-camera-diagnostic').textContent='';
    referenceFrames=null;pendingCandidate=stableAnchor=null;manualSync=false;lastVideoTime=-1;lastVideoAt=0;
    points=[];sideMode=false;
    releaseCamera();shadowStats={sum:0,n:0};
    calibration=null;clearTracking();
    empty=previous=acceptedFrame=null;
    darts=[];
    occupied=removed=false;
    pause=false;
    $('phone-camera-empty').hidden=true;
    setCalibrated(false);
    update();
    drawMarks();
    message('Leeres Board einrichten. Außenkante des Doppelrings antippen: '+anchors[0]+'.');
  }

  function addPoint(x,y) {
    if (!stream || empty || points.length===4) return;
    points.push([x,y]);
    if (points.length===4) {
      try {
        calibration=core.calibration(points,canvas.width,canvas.height);
        seedTracking();
        $('phone-camera-empty').hidden=false;
        message((sideMode?'Seitliche Perspektive berechnet. ':'')+'Grünes Netz muss auf allen Ringen und Feldern liegen. Falls nicht: Punkte zurücksetzen. Dann leeres Board starten.');
      } catch (error) {
        points=[];
        message(error.message+' Beginne bei '+anchors[0]+'.');
      }
    } else message('Außenkante des Doppelrings antippen: '+anchors[points.length]+'.');
    drawMarks();
    update();
  }

  $('phone-camera-side').onclick=()=>{
    if(!stream||empty||referenceFrames)return;
    resetCalibration();sideMode=true;
    message('Seitliche Kamera: Mittelpunkt der Außenkante von D20 antippen, danach D6, D3, D11. Die vier Punkte berechnen die Perspektive.');
  };
  $('phone-camera-auto').onclick=()=>{
    if(!stream||empty||referenceFrames||video.readyState<2)return;
    sideMode=false;
    try {
      context.drawImage(video,0,0,canvas.width,canvas.height);
      const found=tracking.autoPoints(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
      const next=core.calibration(found,canvas.width,canvas.height);
      points=found;calibration=next;seedTracking();
      $('phone-camera-empty').hidden=false;
      message('Scheibe automatisch gefunden. 20 muss oben sein. Grünes Netz auf allen Ringen prüfen; bei Abweichungen manuell korrigieren. Dann „Board ist leer · Starten“.');
      drawMarks();update();
    } catch(error){message(error.message);}
  };
  overlay.onclick=event=>{
    const rect=overlay.getBoundingClientRect();
    if(tipEdit>=0){
      const dart=darts[tipEdit];
      if(!dart||booking||failed||pause||removed||!calibration||stabilized.hidden)return;
      const position=calibration.unproject((event.clientX-rect.left)*overlay.width/rect.width,(event.clientY-rect.top)*overlay.height/rect.height);
      const label=core.field(...position);
      if(dart.learn)dart.learn.truth=position;
      dart.position=position;dart.label=dart.suggestion=label;dart.checked=true;dart.manualPosition=true;dart.candidate=null;
      tipEdit=-1;panel.classList.remove('is-tip-edit');caller.hit(label,true);renderDarts();return;
    }
    addPoint((event.clientX-rect.left)*overlay.width/rect.width,(event.clientY-rect.top)*overlay.height/rect.height);
  };
  $('phone-camera-back').onclick=()=>{
    if (referenceFrames) return;
    calibration=null;clearTracking();
    $('phone-camera-empty').hidden=true;
    points.pop();
    message('Außenkante des Doppelrings antippen: '+anchors[points.length]+'.');
    drawMarks();
    update();
  };
  $('phone-camera-recalibrate').onclick=()=>{
    if (darts.length && !confirm('Diese Aufnahme verwerfen und die leere Scheibe neu einrichten?')) return;
    currentOptions().open=false;
    sizePreview();
    resetCalibration();
  };
  $('phone-camera-tip').onclick=()=>{
    if($('phone-camera-tip').disabled)return;
    const index=Number($('phone-camera-tip-dart').value);
    if(!darts[index]){message('Diesen Dart gibt es noch nicht. Einen erfassten Dart auswählen.');return;}
    if(stabilized.hidden){message('Für die Spitzenkorrektur muss die Nachführung die Scheibe wieder finden. Feldkorrektur über die Dartkachel ist weiterhin möglich.');return;}
    if(tipEdit===index){tipEdit=-1;panel.classList.remove('is-tip-edit');update();return;}
    tipEdit=index;panel.classList.add('is-tip-edit');
    message('Bild eingefroren. Dart '+(index+1)+': den Einstichpunkt auf der Scheibe antippen. Erneuter Klick auf den Korrekturknopf bricht ab.');
  };
  $('phone-camera-clear').onclick=()=>{
    if($('phone-camera-clear').disabled||revision!==currentRevision())return;
    if(!confirm(darts.length?'Sind alle Pfeile herausgezogen? Die eingetragenen Treffer bleiben erhalten und werden gebucht, sobald die Aufnahme vollständig ist.':'Ist die Scheibe wirklich leer? Das leere Referenzbild wird neu aufgenommen.'))return;
    tipEdit=-1;panel.classList.remove('is-tip-edit');
    if(darts.length){
      removed=true;occupied=false;clearFrames=0;stable=0;pendingCandidate=stableAnchor=null;
      update();book();
    }else{
      const frame=capture();
      if(!frame){message('Leer bestätigt, aber die Kameraposition ist unklar. Bitte Scheibe wieder ins Bild bringen oder unter Optionen neu kalibrieren.');return;}
      empty=acceptedFrame=previous=frame;referenceFrames=null;stable=clearFrames=0;pendingCandidate=stableAnchor=null;occupied=removed=false;
      snapshot(emptyCanvas);snapshot(beforeCanvas);
      $('phone-camera-empty').hidden=true;setCalibrated(true);renderDarts();renderSetup();
      update();message('Leere Scheibe manuell übernommen. Bereit für den nächsten Pfeil.');
    }
  };
  function beginReference() {
    empty=previous=acceptedFrame=null;
    referenceFrames=[];
    pendingCandidate=stableAnchor=null;
    stable=clearFrames=0;
    occupied=removed=false;
    manualSync=false;
    revision=currentRevision();
    lastVideoTime=-1;
    lastVideoAt=Date.now();
    $('phone-camera-empty').hidden=false;
    setCalibrated(false);
    holdCamera();
    update();
    message('Stabilisierung aktiv. Leeres Board frei lassen · 7 ausgerichtete Referenzbilder …');
  }
  $('phone-camera-empty').onclick=()=>{
    if (!calibration || !scoringReady() || referenceFrames) return;
    beginReference();
  };
  $('phone-camera-sensitivity').onchange=()=>{
    if (darts.length || booking || failed || pause || referenceFrames) {
      $('phone-camera-sensitivity').value=sensitivity;return;
    }
    if (empty && !confirm('Ist das Board leer? Für die neue Empfindlichkeit wird das leere Board erneut aufgenommen.')) {
      $('phone-camera-sensitivity').value=sensitivity;return;
    }
    sensitivity=$('phone-camera-sensitivity').value;
    try {localStorage.setItem('dartpro.phone-camera.sensitivity',sensitivity);} catch (_) {}
    if (empty) beginReference();
  };
  function drawDifference(frame,mask) {
    if (!$('phone-camera-vision').open) return;
    const ctx=$('phone-camera-diff').getContext('2d');
    const image=ctx.createImageData(core.size,core.size);
    for (let i=0;i<frame.length;i++) {
      const changed=mask?.[i], shade=changed===2;
      image.data[i*4]=shade?70:changed?255:frame[i]*.55;
      image.data[i*4+1]=shade?150:changed?210:frame[i]*.55;
      image.data[i*4+2]=shade?255:changed?60:frame[i]*.55;
      image.data[i*4+3]=255;
    }
    ctx.putImageData(image,0,0);
  }
  $('phone-camera-miss').onclick=()=>{
    if ($('phone-camera-miss').disabled) return;
    currentOptions().open=false;
    darts.push({label:'MISS',checked:true});
    caller.hit('MISS');
    if (canBook() && darts.every(dart=>dart.label==='MISS' && !dart.candidate)) removed=true;
    renderDarts();
    if (removed) book();
  };
  $('phone-camera-add').onclick=()=>{
    if ($('phone-camera-add').disabled) return;
    currentOptions().open=false;
    darts.push({label:'',checked:false});
    visitEvents.missed++;
    manualSync=true;pendingCandidate=null;
    renderDarts();
    dartSlots[darts.length-1].select.focus();
  };

  $('phone-camera-drop').onclick=()=>{
    if ($('phone-camera-drop').disabled) return;
    currentOptions().open=false;
    const dropped=darts.pop();
    if (dropped?.candidate || dropped?.learn) visitEvents.falsePositives++;
    else if (dropped && !dropped.candidate && visitEvents.missed) visitEvents.missed--;
    caller.cancel();
    renderDarts();
    if (removed) book();
  };

  function addDart(change, candidate=core.component(change.mask)) {
    const offset=core.adaptOffset(adapt,sharedAdapt);
    const prediction=core.predict(candidate,model,shared,offset);
    const position=candidate && (prediction.position||candidate.ends[prediction.tipIndex??candidate.labels.indexOf(prediction.suggestion)]);
    const learn=candidate&&Number.isInteger(prediction.tipIndex)?{candidate,tipIndex:prediction.tipIndex,offset,auto:prediction.label||prediction.suggestion}:null;
    const sample=takeSample(candidate,prediction,position);
    snapshot(beforeCanvas);
    if (change.area) {shadowStats.sum+=(change.shadow||0)/change.area;shadowStats.n++;}
    if (shadowStats.n%3===0) renderSetup();
    darts.push({...prediction,candidate,position,learn,sample,rawField:prediction.label||prediction.suggestion,rawUncertain:!prediction.label,contrast:change.contrast});
    $('phone-camera-tip-dart').value=String(darts.length-1);
    if(prediction.label) caller.hit(prediction.label);
    renderDarts();
  }

  function analyze() {
    if (!session || booking || failed || pause || tipEdit>=0 || document.hidden || (!empty && !referenceFrames) ||
        video.readyState<2 || Date.now()<settling) return;
    if (Math.abs(video.videoWidth/video.videoHeight-canvas.width/canvas.height)>.015) {
      pause=true;
      update();
      message('Kameraausrichtung geändert. Bitte neu kalibrieren.');
      return;
    }
    if (revision!==currentRevision()) {
      if (darts.length) {
        pause=true;
        message('Der Spielstand wurde auf einem anderen Gerät geändert. Kamera neu kalibrieren oder manuell weiterspielen.');
        update();
        return;
      }
      revision=currentRevision();
      if (localMode) {
        stable=clearFrames=0;stableAnchor=pendingCandidate=null;
        previous=null;
        update();
      }
    }
    if (!scoringReady()) return;
    const diagnostic=$('phone-camera-diagnostic'), now=Date.now();
    // Interval ticks are not necessarily new camera images (frozen/slow stream).
    if (video.currentTime===lastVideoTime) {
      if (now-lastVideoAt>1500) diagnostic.textContent='Kein neues Kamerabild. Kamerastream prüfen.';
      return;
    }
    if (lastVideoAt && now-lastVideoAt>750) {
      stable=clearFrames=0;stableAnchor=pendingCandidate=null;previous=null;
      if (referenceFrames) referenceFrames=[];
    }
    lastVideoTime=video.currentTime;lastVideoAt=now;
    const frame=capture(), {indices}=calibration;
    if(!frame){
      stable=clearFrames=0;stableAnchor=pendingCandidate=null;previous=null;
      if(referenceFrames)referenceFrames=[];
      stabilized.hidden=true;marks.clearRect(0,0,overlay.width,overlay.height);
      diagnostic.textContent='Nachführung sucht Scheibe · Keine Wertung · '+(trackingState?.reason||'Scheibe vollständig ins Bild bringen');
      return;
    }
    if (referenceFrames) {
      if (referenceFrames.length && core.difference(frame,referenceFrames[0],indices,12,false,true,true).area>(trackingState?.ok?220:80)) {
        referenceFrames=[];
        message('Leeres Board frei lassen. Stabilisierung gleicht leichte Bewegung aus; bei Unschärfe kurz warten.');
      }
      referenceFrames.push(frame);
      diagnostic.textContent='Referenzbild '+referenceFrames.length+' / 7 · Noch nicht werfen';
      if (referenceFrames.length<7) return;
      const ref=core.reference(referenceFrames,indices);
      empty=acceptedFrame=previous=ref.frame;noise=ref.noise;chromaNoise=ref.chromaNoise||0;
      snapshot(emptyCanvas);snapshot(beforeCanvas);
      referenceFrames=null;stableAnchor=null;stable=clearFrames=0;
      $('phone-camera-empty').hidden=true;
      setCalibrated(true);renderDarts();renderSetup();
      diagnostic.textContent='Referenz bereit · Rauschen '+noise+' · Schwelle '+core.threshold(model,noise,sensitivity,core.adaptBias(adapt))+(empty.chroma?' · Farbe '+core.chromaThreshold(chromaNoise,sensitivity,core.adaptBias(adapt)):'');
      return;
    }
    const threshold=core.threshold(model,noise,sensitivity,core.adaptBias(adapt));
    const motion=previous ? core.difference(frame,previous,indices,threshold,false,true,true).area : 0;
    const drift=stableAnchor ? core.difference(frame,stableAnchor,indices,threshold,false,true,true).area : 0;
    previous=frame;
    const motionLimit=trackingState?.ok?220:43;
    if (motion>=motionLimit || drift>=motionLimit) {
      stable=0;stableAnchor=frame;pendingCandidate=null;
    } else {stable++;if (!stableAnchor) stableAnchor=frame;}
    diagnostic.textContent='Kamera 0.62 · Stabilisierung aktiv · Restbewegung '+Math.max(motion,drift)+' · Schwelle '+threshold+' · '+(stable<3?'Warte auf ruhiges Bild':'Bild ruhig');
    // Colour separates flights from rings of equal brightness and marks shadows.
    const color={threshold:core.chromaThreshold(chromaNoise,sensitivity,core.adaptBias(adapt))};
    const fromEmpty=core.difference(frame,empty,indices,threshold,true,true,true,color);
    const change=core.difference(frame,acceptedFrame||empty,indices,threshold,true,true,true,color);
    drawDifference(frame,change.mask);
    if (stable<3) {clearFrames=0;return;}
    diagnostic.textContent+=' · Veränderung '+fromEmpty.area+' Pixel'+(fromEmpty.shadow?' (Schatten '+fromEmpty.shadow+')':'');
    if (fromEmpty.area<25) {
      pendingCandidate=null;manualSync=false;
      clearFrames++;
      if (clearFrames>=4 && darts.length && (occupied || canBook()) && !removed) {
        removed=true;occupied=false;
        acceptedFrame=frame;
        // Keep the original empty reference throughout the visit. Do not learn
        // an unrecognized faint dart into the background by refreshing it.
        update();book();
      } else if (removed) book();
      return;
    }
    clearFrames=0;
    if (fromEmpty.area>18000 || change.area>6000) {
      pendingCandidate=null;
      diagnostic.textContent+=' · Board verdeckt / Bild stark verändert';
      return;
    }
    occupied=true;
    if (manualSync) {
      acceptedFrame=frame;manualSync=false;snapshot(beforeCanvas);
      pendingCandidate=stableAnchor=null;stable=0;
      diagnostic.textContent+=' · Manuellen Dart übernommen';
      return;
    }
    if (removed || darts.length>=3 || canBook() || (localMode?.boardCheck && (reviewed || darts.length))) return;
    if (change.area<25) {pendingCandidate=null;return;}
    const prior=core.difference(acceptedFrame||empty,empty,indices,threshold,true,true,true,color);
    const added=core.addition(change,fromEmpty,prior);
    if (!added.plausible) {
      pendingCandidate=null;
      diagnostic.textContent+=' · Entfernung / unklare Änderung – kein neuer Dart';
      return;
    }
    const candidate=core.component(added.mask);
    if (!candidate) {
      pendingCandidate=null;
      diagnostic.textContent+=' · Keine klare Pfeilform – Erkennungsbild unter Optionen prüfen';
      return;
    }
    if (!core.sameCandidate(candidate,pendingCandidate)) {
      pendingCandidate=candidate;
      diagnostic.textContent+=' · Pfeil erkannt, zweites Bild abwarten';
      return;
    }
    acceptedFrame=frame;
    stable=0;stableAnchor=null;pendingCandidate=null;
    addDart(change,candidate);
  }

  function receiveModel(value) {
    if (value?.version!==1 || !Array.isArray(value.weights) || value.weights.length!==3 ||
        value.weights.some(weight=>!Number.isFinite(weight)||Math.abs(weight)>3) ||
        !Number.isInteger(value.samples) || value.samples<0) return false;
    if (!shared || value.samples>=shared.samples) shared=value;
    sync='ready';
    return true;
  }

  async function refreshLearning() {
    if (reading || document.hidden) return;
    pullAdapt();pushAdapt();refreshAi();
    reading=true;
    const refresh=$('phone-learning-refresh');
    refresh.disabled=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),5000);
    try {
      const {data,error}=await supabaseClient.rpc('dart_phone_learning',{action:'model'})
        .abortSignal(controller.signal);
      if (error || data?.error || !receiveModel(data?.model)) throw Error('Lernstand nicht verfügbar.');
    } catch (_) {sync='offline';}
    finally {
      clearTimeout(timeout);
      reading=false;
      refresh.disabled=false;
      renderLearning();
    }
  }

  // Only the matching score request may train, and the server applies it after validation.
  const memberCall=window.dartMemberCall;
  window.dartMemberCall=async (action,p)=>{
    const attempt=saving;
    if (action!=='score' || !attempt || p.match_id!==attempt.id || Number(p.revision)!==attempt.revision) {
      return memberCall(action,p);
    }
    let response;
    if (attempt.feedback.length) {
      const {data,error}=await supabaseClient.rpc('dart_phone_learning',{
        action:'score',p:{...p,camera_feedback:attempt.feedback}
      });
      if (error && ['PGRST202','42883'].includes(error.code)) {
        sync='offline';
        response=await memberCall(action,p);
      } else {
        if (error || !data || data.error) {
          const failure=Error(error?.message||data?.error||'Keine Antwort vom Server.');
          failure.locked=!!data?.locked;
          failure.conflict=!!data?.conflict;
          throw failure;
        }
        receiveModel(data.model);
        response=data;
      }
    } else response=await memberCall(action,p);
    attempt.saved=Number.isInteger(Number(response.revision))&&Number(response.revision)>attempt.revision;
    return response;
  };

  function matchesReceipt(match,attempt) {
    const visit=match?.live_visit;
    return visit?.kind==='completed' && Number(visit.revision)===attempt.revision+1 &&
      Number(match.revision)===Number(visit.revision) && visit.turn===attempt.turn &&
      visit.darts===attempt.visit.darts && visit.score===attempt.visit.score &&
      visit.hits?.length===attempt.visit.hits.length && visit.hits.every((hit,i)=>
        hit.base===attempt.visit.hits[i].base && hit.mult===attempt.visit.hits[i].mult);
  }

  async function bookTournament(hits,score,accepted) {
    const visit={score,darts:hits.length,double:hits.at(-1).mult===2,hits};
    const attempt={id:activeMatch.id,revision:Number(revision),turn:activeMatch.turn,visit,feedback:core.feedback(accepted),saved:false};
    saving=attempt;
    window.dartVisit=visit;
    window.dartVisitDarts=hits.length;
    await window.submitFinalTurnScore(score);
    if (!attempt.saved) {
      await fetchMatchesFromDb();
      const current=tournamentMatches.find(match=>match.id===attempt.id);
      attempt.saved=matchesReceipt(current,attempt);
      if (attempt.saved && attempt.feedback.length) refreshLearning();
      if (current && activeMatch?.id===attempt.id) activeMatch={...current,startScore:activeMatch.startScore};
    }
    if (!attempt.saved) throw Error('Buchung konnte nicht bestätigt werden.');
  }

  function learnFromVisit(accepted) {
    let samples=0;
    for (const dart of accepted) {
      const l=dart.learn;
      if (!l) continue;
      if (l.truth) samples+=core.adaptTip(adapt,l.candidate,l.tipIndex,l.truth)?1:0;
      else if (l.label) samples+=core.adaptField(adapt,l.candidate,l.tipIndex,l.label,l.offset)?1:0;
    }
    core.adaptVisit(adapt,visitEvents);
    visitEvents={missed:0,falsePositives:0};
    try {localStorage.setItem(adaptKey,JSON.stringify(adapt));} catch (_) {}
    if (samples) {adaptDirty=true;pushAdapt();}
    renderLearning();
  }
  async function pullAdapt() {
    try {
      const {data,error}=await supabaseClient.rpc('dart_camera_adapt',{action:'get'});
      if (error || !data || !Number.isFinite(data.along) || !Number.isFinite(data.perp) || !Number.isInteger(data.users)) return;
      sharedAdapt={along:Math.max(-30,Math.min(30,data.along)),perp:Math.max(-12,Math.min(12,data.perp)),users:data.users};
      renderLearning();
    } catch (_) {}
  }
  async function pushAdapt() {
    // Shares only this device's learned numbers. Silent when the server has no such function yet.
    if (!adaptDirty || Date.now()-adaptPushed<60000 || adapt.along.length<3) return;
    adaptPushed=Date.now();
    const own=core.adaptOffset(adapt,null);
    try {
      const {error}=await supabaseClient.rpc('dart_camera_adapt',{action:'push',along:own.along,perp:own.perp,samples:adapt.along.length});
      if (!error) {adaptDirty=false;pullAdapt();}
    } catch (_) {}
  }

  async function book() {
    if (!session || booking || failed || pause || tipEdit>=0 || !removed || !scoringReady() || !canBook() || window.dartSubmitting) return;
    if (revision!==currentRevision()) {pause=true;update();message('Spielstand geändert. Kamera neu kalibrieren.');return;}
    const accepted=darts.slice(), hits=hitsFor(accepted);
    const score=hits.reduce((total,hit)=>total+hit.value,0), owner=session;
    booking=true;
    update();
    try {
      if (localMode) localMode.submit(hits);
      else await bookTournament(hits,score,accepted);
      for (const dart of accepted) core.learn(model,dart);
      try {localStorage.setItem(modelKey,JSON.stringify(model));} catch (_) {}
      learnFromVisit(accepted);
      sendSamples(accepted);
      if (session===owner) lastVisit={fields:accepted.map(dart=>displayField(dart.label)),total:score};
      darts=[];
      revision=currentRevision();
      occupied=removed=false;
      stable=clearFrames=0;
      acceptedFrame=empty;
      snapshot(beforeCanvas,emptyCanvas);
      previous=null;
      stableAnchor=pendingCandidate=null;manualSync=false;
      settling=Date.now()+650;
      if (session) renderDarts();
    } catch (_) {
      failed=true;
      message('Buchung konnte nicht bestätigt werden. Spielstand prüfen und erneut versuchen.');
    } finally {
      saving=null;
      booking=false;
      if (!allowed()) stop();
      else update();
    }
  }
  $('phone-camera-retry').onclick=async ()=>{
    if (!failed||booking) return;
    if (revision!==currentRevision()) {
      failed=false;
      pause=true;
      update();
      message('Spielstand geändert. Aufnahme im Spielverlauf prüfen und Kamera neu kalibrieren.');
      return;
    }
    failed=false;
    await book();
  };

  function sizePreview() {
    const scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=overlay.width=Math.round(video.videoWidth*scale);
    canvas.height=overlay.height=Math.round(video.videoHeight*scale);
    panel.style.setProperty('--camera-ratio',String(canvas.width/canvas.height));
  }

  async function start(mode=null) {
    if (session||booking||window.dartSubmitting||!$('dp-moment').hidden) return;
    const game=mode ? mode.game() : activeMatch?.id;
    if (!game || (mode ? activeMatch || !mode.ready() : !tournamentAllowed())) return;
    if (mode ? mode.hasDraft?.() : singleDartsThrown.length||manualInputBuffer) {
      alert('Angefangene manuelle Eingabe zuerst abschließen.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      alert('Die Handykamera braucht eine HTTPS-Verbindung und einen Browser mit Kamerazugriff.');
      return;
    }
    if (!mode && (!await window.dartCameraUI.releaseForPhone() || !tournamentAllowed() || session || activeMatch.id!==game)) return;
    const id=++request;
    session=game;
    localMode=mode;
    if(mode===checkMode){actual.disabled=false;mode.start();}
    wasReady=scoringReady();
    sessionBoard=mode ? 0 : Number(activeMatch.board);
    $('phone-camera-title').textContent=mode ? 'Handykamera' : 'Handykamera · Board '+sessionBoard;
    if (mode) {
      mode.mount.classList.add('local-camera-on');
      mode.button.after(localCamera);
      localCamera.insertBefore(panel,localOptions);
      localOptionsContent.append(tools);
      if(mode===checkMode)panel.after(checkControls,results);
      localCamera.hidden=false;
      tvControls.hidden=true;
      localOptions.open=false;
    } else {
      scorer.classList.add('phone-camera-on');
      $('cameraManual').classList.remove('active');
      button.classList.add('active');
    }
    const owner=session;
    panel.hidden=false;
    tools.hidden=false;
    panel.scrollTop=0;
    $('phone-camera-share').disabled=true;
    renderLearning();
    message('Kamerazugriff anfragen …');
    try {
      const media=await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:18,max:30}}
      });
      if (id!==request||session!==owner) {media.getTracks().forEach(track=>track.stop());return;}
      stream=media;
      video.srcObject=media;
      await video.play();
      if (id!==request||session!==owner) return;
      if (!video.videoWidth) throw Error('Kein Kamerabild.');
      sizePreview();
      stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{
        if (id!==request) return;
        stop();
        alert('Kamera wurde getrennt. Handykamera erneut öffnen oder manuell spielen.');
      }));
      await restoreZoom();
      if (id!==request||session!==owner) return;
      resetCalibration();
      // Give the camera a moment to settle after a zoom change before detecting the board.
      setTimeout(()=>{if(id===request&&stream&&!calibration)$('phone-camera-auto').click();},350);
      $('phone-camera-share').disabled=false;
      keepAwake();
      refreshLearning();
    } catch (error) {
      if (id!==request) return;
      stop();
      alert('Handykamera konnte nicht geöffnet werden. Kameraberechtigung prüfen. '+error.message);
    }
  }
  button.onclick=()=>start();
  function leaveCamera() {
    if (booking || (darts.length && !confirm('Offene Kameraaufnahme verwerfen?'))) return false;
    stop();
    return true;
  }
  localCamera.className='local-phone-camera';
  localCamera.querySelector('[data-camera-manual]').onclick=leaveCamera;
  const check=document.createElement('details');
  check.innerHTML='<summary>Kamera-Board-Check</summary><p>Wirf einzeln auf S20, T19 und D16. Wähle bei einer Abweichung das tatsächlich getroffene Feld. Prüfe die Markierung im Kamerabild, bevor du den Pfeil herausziehst.</p><div class="check-controls" hidden><label>Getroffenes Feld <select></select></label> <button type="button" class="btn-sm btn-primary">Wurf auswerten</button></div><ol aria-live="polite"></ol>';
  $('tr-setup').append(check);
  const checkControls=check.querySelector('.check-controls'),actual=checkControls.querySelector('select');
  const evaluate=checkControls.querySelector('button'),results=check.querySelector('ol');
  const targets=['S20','T19','D16'];
  for(const label of ['MISS','25','BULL',...['S','D','T'].flatMap(prefix=>Array.from({length:20},(_,i)=>prefix+(i+1)))])actual.add(new Option(label,label));
  let step=0,reviewed=false;
  const checkMode={
    boardCheck:true,mount:check,before:checkControls,manual:[],controls:[],game:()=>check.open&&check.offsetWidth?'camera-check':null,
    ready:()=>true,revision:()=>0,complete:()=>false,
    scoreboard:()=>({turn:0,players:[{name:'Testwurf '+(step+1),score:targets[step]}],caption:'Ziel',detail:'Pfeil einzeln werfen'}),
    start(){step=0;reviewed=false;actual.value=targets[0];results.replaceChildren();checkControls.hidden=false;evaluate.textContent='Wurf auswerten';},
    end(){checkControls.hidden=true;check.append(checkControls,results);}
  };
  evaluate.onclick=()=>{
    if(localMode!==checkMode||!empty||referenceFrames)return;
    if(reviewed){
      if(step===targets.length-1){stop();return;}
      step++;
      actual.value=targets[step];actual.disabled=false;reviewed=false;
      darts=[];lastVisit=null;tipEdit=-1;panel.classList.remove('is-tip-edit');
      beginReference();evaluate.textContent='Wurf auswerten';renderDarts();return;
    }
    const dart=darts[0],observed=dart?.rawField;
    const result=document.createElement('li');
    result.textContent='Geworfen: '+actual.value+' · Kamera: '+(observed||'kein Treffer erkannt')+
      (dart?.rawUncertain?' (unsicher)':'')+' · '+(!observed?'Nicht erkannt':actual.value===observed?'Übereinstimmung':'Abweichung');
    results.append(result);reviewed=true;actual.disabled=true;
    // The thrown field is known here: a good training example (tip tapped, or detected right).
    if (dart?.sample) {
      const thrown={...dart,label:actual.value,learn:dart.learn&&{...dart.learn,label:actual.value!==dart.learn.auto?actual.value:''}};
      dart.sample=null;
      sendSamples([thrown]);
    }
    evaluate.textContent=step===2?'Board-Check beenden':'Pfeil entfernt · Nächster Testwurf';
  };
  for (const mode of [window.dartTrainingUI.camera,window.dartClassicBotCamera,window.dartGrowth.camera,window.dartBermuda?.camera,checkMode].filter(Boolean)) {
    const localButton=document.createElement('button');
    localButton.type='button';
    localButton.className='btn-sm btn-secondary';
    localButton.textContent=mode===checkMode?'Board-Check starten':'Handykamera';
    localButton.hidden=true;
    localButton.onclick=()=>start(mode);
    mode.manual.forEach(element=>element.classList.add('local-camera-manual'));
    mode.mount.insertBefore(localButton,mode.before);
    mode.button=localButton;
    mode.controls.forEach(element=>element.addEventListener('click',event=>{
      if (mode===localMode && !leaveCamera()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },true));
    localModes.push(mode);
  }

  actions.addEventListener('click',event=>{
    if (!session || ![ $('cameraManual'),$('cameraMode') ].includes(event.target)) return;
    if (booking || (darts.length && !confirm('Offene Kameraaufnahme verwerfen und Eingabe wechseln?'))) {
      event.stopImmediatePropagation();
      return;
    }
    stop();
  },true);
  const oldClose=window.closeLiveScorer;
  window.closeLiveScorer=function (...args) {
    if (booking && !activeMatch?.isFinished) return;
    if (!booking && session && darts.length && !confirm('Offene Kameraaufnahme verwerfen?')) return;
    stop();
    return oldClose(...args);
  };
  const oldCorrection=window.dartCameraUI.pauseForCorrection;
  window.dartCameraUI.pauseForCorrection=()=>{stop();oldCorrection();};
  const oldOpen=window.openLiveScorer;
  window.openLiveScorer=async function (...args) {
    if (booking || (session && darts.length && !confirm('Offene Kameraaufnahme verwerfen?'))) return;
    stop();
    return oldOpen(...args);
  };
  const oldUndo=window.undoLastThrow;
  window.undoLastThrow=async function (...args) {
    if (booking || (session && !confirm('Handykamera beenden und letzte Aufnahme korrigieren?'))) return;
    stop();
    return oldUndo(...args);
  };

  $('phone-camera-share').onclick=()=>{
    if (!stream||!sessionBoard) return;
    try {
      const code=window.dartPhoneTV.share(stream,text=>{$('phone-camera-tv-status').textContent=text;},sessionBoard);
      $('phone-camera-tv-code').textContent='TV-Kameracode '+code;
      $('phone-camera-tv-code').hidden=false;
      $('phone-camera-unshare').hidden=false;
      $('phone-camera-share').hidden=true;
    } catch (error) {$('phone-camera-tv-status').textContent=error.message;}
  };
  $('phone-camera-unshare').onclick=()=>{
    window.dartPhoneTV.stop();
    $('phone-camera-tv-code').hidden=true;
    $('phone-camera-tv-status').textContent='';
    $('phone-camera-unshare').hidden=true;
    $('phone-camera-share').hidden=false;
  };
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {
      caller.cancel();
      stable=clearFrames=0;stableAnchor=pendingCandidate=null;
      if (referenceFrames) referenceFrames=[];
      return;
    }
    previous=null;
    settling=Date.now()+650;
    keepAwake();
    if (session) refreshLearning();
  });
  window.addEventListener('online',()=>{if(session)refreshLearning();});
  window.addEventListener('pagehide',stop);
  $('phone-learning-refresh').onclick=refreshLearning;
  async function onAiConsent(event){
    const on=event.target.checked;
    if (on && !confirm('Trainingsbeispiele spenden?\n\nPro Dart wird ein kleiner Bildausschnitt der Scheibe (vorher/nachher) mit Spitzenposition und Feld gespeichert. Nur Vereins-Admins sehen ihn, nur zum Training der Vereins-KI. Widerruf jederzeit unter Optionen; dabei werden deine Beispiele gelöscht.')) {event.target.checked=false;return;}
    if (!on && !confirm('Spende beenden und alle deine Trainingsbeispiele löschen?')) {event.target.checked=true;return;}
    aiBusy=true;renderAi();
    try {if (on) await samples.setConsent(supabaseClient,true); else await samples.deleteOwn(supabaseClient);}
    catch (error) {alert('Konnte nicht gespeichert werden: '+error.message);}
    aiBusy=false;aiSent=0;await refreshAi();
  }
  async function onAiDelete(){
    if (!confirm('Alle deine Trainingsbeispiele löschen und die Spende beenden?')) return;
    aiBusy=true;renderAi();
    try {await samples.deleteOwn(supabaseClient);} catch (error) {alert('Löschen fehlgeschlagen: '+error.message);}
    aiBusy=false;aiSent=0;await refreshAi();
  }
  $('phone-ai-consent').onchange=onAiConsent;
  $('phone-ai-delete').onclick=onAiDelete;
  // Same switch on the training page, usable before the camera is opened.
  const aiTraining=document.createElement('details');
  aiTraining.className='phone-ai-training';
  aiTraining.innerHTML=`<summary>🤖 Vereins-KI · Trainingsbeispiele spenden</summary>
    <p>Mit der Handykamera im Training (auch beim Kamera-Board-Check) kannst du Würfe als Beispiele für unsere eigene Spitzenerkennung spenden.</p>
    <label class="phone-ai-consent"><input type="checkbox" data-ai-consent disabled> Ich spende meine Würfe als Trainingsbeispiele.</label>
    <small>Pro Dart ein kleiner Bildausschnitt der Scheibe (vorher/nachher, 128 × 128 Pixel), Spitzenposition und Feld – keine Personen, keine Namen. Nur Vereins-Admins, nur zum Training. Spitze im Bild antippen hilft am meisten. Widerruf jederzeit, dabei werden deine Beispiele gelöscht.</small>
    <p data-ai-status role="status"></p>
    <button type="button" class="btn-sm btn-secondary" data-ai-delete disabled>Meine Beispiele löschen</button>`;
  aiTraining.querySelector('[data-ai-consent]').onchange=onAiConsent;
  aiTraining.querySelector('[data-ai-delete]').onclick=onAiDelete;
  aiTraining.addEventListener('toggle',()=>{if (aiTraining.open) refreshAi();});
  $('tr-setup')?.append(aiTraining);
  $('phone-adapt-reset').onclick=()=>{
    if (!confirm('Gelernte Feinjustierung dieses Geräts löschen? Der gemeinsame Startwert bleibt.')) return;
    adapt=core.newAdapt();visitEvents={missed:0,falsePositives:0};
    try {localStorage.setItem(adaptKey,JSON.stringify(adapt));} catch (_) {}
    renderLearning();
  };
  renderLearning();
  setInterval(()=>{
    if (session) refreshLearning();
  },30000);
  for (const name of ['pressSingleDartKey','pressManualKey','setMatchStarter']) {
    const original=window[name];
    window[name]=function (...args) {if (!session || localMode) return original(...args);};
  }
  setInterval(()=>{
    button.disabled=booking||window.dartSubmitting;
    for (const mode of localModes) {
      const visible=!activeMatch && mode.game() && mode!==localMode;
      mode.button.hidden=!visible;
      mode.button.disabled=!!session || !visible || !mode.ready();
    }
    if (!session || booking) return;
    if (!allowed() || (localMode ? session!==localMode.game() :
        session!==activeMatch.id || sessionBoard!==Number(activeMatch.board))) {stop();return;}
    const ready=scoringReady();
    if (localMode && ready!==wasReady) {
      wasReady=ready;
      update();
    }
    scoreboard();
    try {analyze();}
    catch (error) {pause=true;update();message('Kamera pausiert. Bitte neu kalibrieren.');$('phone-camera-diagnostic').textContent='Analysefehler: '+error.message;}
  },165);
})();

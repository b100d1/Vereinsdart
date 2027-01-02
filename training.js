(function(){
'use strict';
const C=window.dartTrainingCore,$=id=>document.getElementById(id),esc=escapeHtml;
window.dartTrainingActive=true;
$('tab-bot').textContent='Training';$('tab-practice').hidden=true;
const host=$('view-bot'),old=document.createElement('div');while(host.firstChild)old.append(host.firstChild);old.hidden=true;host.append(old);
const panel=document.createElement('section');panel.id='tr-hub';host.append(panel);
panel.innerHTML=`<div class="view-intro"><h3>Training</h3><p>Allein, mit dem Verein oder gegen Bots.</p></div>
<div id="tr-setup"><h4>Spielmodus wählen</h4><div id="tr-modes" class="tr-modes">${Object.entries(C.modes).map(([k,v],i)=>`<button data-mode="${k}" class="tr-mode" aria-pressed="${i===0}"><span>${({x01:'🎯',clock:'🕘',doubles:'🎯',bobs:'27',cricket:'◎',shanghai:'🏙',high:'⚡',bermuda:'🔺',balloons:'🎈',checkout:'✅',killer:'💀'})[k]||'🎯'}</span><strong>${v[0]}</strong></button>`).join('')}</div>
<details><summary>Gegen mein bestes Leg</summary><p>501 Double Out. Spiele dein erstes Vergleichsleg und speichere es. Danach spielst du Aufnahme für Aufnahme gegen deine persönliche Bestleistung auf diesem Gerät.</p><button id="tr-ghost-start">Vergleichsleg starten</button></details><p id="tr-rules" class="tr-rules"></p><div class="settings-box"><h4>Wer trainiert mit?</h4><p>Gemeinsam am Board: Alle ausgewählten Mitglieder werfen abwechselnd. Bots spielen automatisch.</p><div class="tr-row"><label>Vereinsmitglied<select id="tr-member"><option value="">Spielerliste laden …</option></select></label><button id="tr-add-member">Hinzufügen</button><button id="tr-all">Alle Mitglieder</button><button id="tr-refresh">Liste aktualisieren</button></div><p id="tr-members-status" role="status"></p>
<div class="tr-row"><label>Gastname<input id="tr-guest" maxlength="40" placeholder="Name"></label><button id="tr-add-guest">Gast hinzufügen</button></div>
<section id="tr-botpick" class="tr-botpick"><h5>👥 Wer spielt mit?</h5>
<div id="tr-bot-chips" class="tr-bot-chips" aria-live="polite"></div>
<div class="tr-who-tabs" role="tablist"><button type="button" role="tab" data-who-tab="members" aria-selected="true">👤 Mitglieder</button><button type="button" role="tab" data-who-tab="guest">✍️ Gast</button><button type="button" role="tab" data-who-tab="bot" aria-selected="false">🤖 Bot</button></div>
<div class="tr-who-pane" data-who-pane="members"><p class="tr-botpick-sub">Antippen zum Hinzufügen oder Entfernen. Alle werfen abwechselnd am selben Board.</p><input id="tr-who-search" type="search" placeholder="🔎 Mitglied suchen" autocomplete="off" hidden><div id="tr-who-members" class="tr-who-members"></div><button type="button" class="tr-who-all" id="tr-who-all">Alle Mitglieder dazu</button></div>
<div class="tr-who-pane" data-who-pane="guest" hidden><p class="tr-botpick-sub">Besuch am Board? Namen eingeben – fertig.</p><form id="tr-who-guest" class="tr-who-guest"><input id="tr-who-guest-name" maxlength="40" placeholder="Name des Gastes" autocomplete="off"><button type="submit">Dazu</button></form></div>
<div class="tr-who-pane" data-who-pane="bot" hidden><p class="tr-botpick-sub">Stärke antippen – der Bot ist sofort dabei und wirft automatisch.</p>
<div class="tr-bot-levels"><button type="button" data-bot-level="35" data-bot-name="Anfänger"><span>🐣</span><b>Anfänger</b><small>Ø 35 · zum Reinkommen</small></button><button type="button" data-bot-level="45" data-bot-name="Hobby"><span>🍺</span><b>Hobby</b><small>Ø 45 · Kneipen-Niveau</small></button><button type="button" data-bot-level="55" data-bot-name="Vereinsspieler"><span>🎯</span><b>Verein</b><small>Ø 55 · solider Gegner</small></button><button type="button" data-bot-level="70" data-bot-name="Stark"><span>💪</span><b>Stark</b><small>Ø 70 · Ligaspieler</small></button><button type="button" data-bot-level="85" data-bot-name="Sehr stark"><span>🔥</span><b>Sehr stark</b><small>Ø 85 · fast Profi</small></button><button type="button" data-bot-level="me" data-bot-name="Mein Niveau"><span>🪞</span><b>Wie ich</b><small id="tr-bot-me">so stark wie du</small></button></div>
<details class="tr-bot-custom"><summary>Eigene Stärke einstellen</summary><div class="tr-row"><input id="tr-avg" type="range" min="20" max="120" step="1" value="60" aria-label="Bot-Stärke (Average)"><output id="tr-avg-out">Ø 60</output><button id="tr-add-bot" type="button">Diesen Bot dazu</button></div></details>
<button type="button" class="tr-bot-pros" id="tr-bot-pros">🏆 Lieber gegen echte Dart-Profis? Hier entlang</button><p id="tr-bot-hint" hidden></p></div></section><div id="tr-roster"></div>
<div id="tr-x01" class="tr-row"><label>Start<select id="tr-start"><option>301</option><option selected>501</option><option>701</option><option>1001</option></select></label><label>Finish<select id="tr-finish"><option value="double">Double Out</option><option value="straight">Straight Out</option></select></label><label>Best of<select id="tr-best"><option>1</option><option selected>3</option><option>5</option><option>7</option><option>9</option></select></label></div><div id="tr-hc-box" class="tr-hc"><label class="tr-hc-toggle"><input id="tr-hc" type="checkbox"> <b>Handicap</b> <small>Der Stärkste startet voll, alle anderen mit weniger Punkten – nach Average.</small></label><div id="tr-hc-list"></div></div>
<div id="tr-co" class="tr-row" hidden><label>Checkout-Bereich<select id="tr-range"><option value="mixed">Gemischt 2–170 (steigend)</option><option value="easy">Leicht 2–40</option><option value="mid">Mittel 41–80</option><option value="hard">Schwer 81–170</option></select></label></div>
<p class="tr-note">Reihenfolge wie oben, erster Eintrag beginnt. Trainingsrunden werden auf diesem Gerät fortgesetzt und zählen nicht zur Vereinsrangliste.</p><button id="tr-go" class="btn-block btn-primary">Training starten</button></div>
<details id="tr-classic"><summary>Einzelübungen mit Bestleistungen im Mitgliedskonto</summary><div id="tr-old-practice"></div></details></div>
<section id="tr-arena" hidden><div class="tr-row"><button id="tr-back">Zur Auswahl</button><strong id="tr-game-title"></strong><button id="tr-new">Neues Training</button></div><div id="tr-scores" class="tr-scores"></div><section id="tr-ghost-panel" hidden><strong id="tr-ghost-result"></strong> <button id="tr-ghost-save" hidden>Als Bestleistung speichern</button></section><div id="tr-scene"></div><h3 id="tr-target"></h3><p id="tr-live" role="status" aria-live="polite"></p><div id="tr-visit"></div><section id="tr-end" class="tr-end" aria-label="Spielende" hidden><ol id="tr-end-list"></ol><button type="button" id="tr-again"><b>↻ Nochmal spielen</b><small id="tr-again-sub"></small></button><button type="button" id="tr-end-back">Anderes Spiel auswählen</button></section><div id="tr-input"><div class="tr-row" id="tr-mults">${[1,2,3].map((m,i)=>`<button data-mult="${m}" aria-pressed="${m===1}">${['Single','Double','Triple'][i]}</button>`).join('')}</div><label id="tr-attempt-label"><input id="tr-attempt" type="checkbox"> Dieser Dart war ein Doppelversuch</label><div class="tr-keys">${Array.from({length:20},(_,i)=>i+1).concat([25,0]).map(n=>`<button data-hit="${n}">${n===25?'Bull':n===0?'Miss':n}</button>`).join('')}</div></div><div class="tr-row"><button id="tr-undo">Letzte Eingabe zurück</button><button id="tr-next" class="btn-primary" hidden>Weiter</button><button id="tr-caller" type="button" aria-pressed="false">🔊 Caller</button><button id="tr-resume" hidden>Spiel fortsetzen</button></div><div id="tr-detail"></div><button type="button" id="tr-credit" hidden>Training abschließen und gutschreiben</button><p id="tr-credit-note" role="status"></p></section><p id="tr-error" role="alert"></p>`;
// Keep existing account-backed drills intact inside the same navigation area.
const legacyOpen=document.createElement('button');legacyOpen.textContent='X01-Bot: klassische Aufnahme-Eingabe';$('tr-setup').append(legacyOpen);
const legacyBack=document.createElement('button');legacyBack.textContent='← Zur Trainingsauswahl';legacyBack.className='btn-block btn-secondary';old.prepend(legacyBack);
legacyOpen.onclick=()=>{window.dartTrainingActive=false;old.hidden=false;panel.hidden=true;switchView('bot');};
legacyBack.onclick=()=>{window.dartTrainingActive=true;old.hidden=true;panel.hidden=false;switchView('bot');};
$('tr-old-practice').append($('view-practice'));$('view-practice').style.display='block';
let selectedMode='x01',roster=[{id:'guest:self',name:'Du',bot:false}],state=null,history=[],mult=1,pending=false,last=[],timer=null,screen='setup',owner=null;
function key(){return 'dartpro.training.v020.'+(window.dartAuth?.userId||'guest');}
function bestLeg(){
 try{return JSON.parse(localStorage.getItem(key()+'.best501')||'null');}catch{return null;}
}
// 0.73: Referenz kann auch das beste Vereinsleg vom Server sein (Geister-Duell im Trainer)
function startGhost(ref){
 if(state&&!state.done&&!confirm('Laufendes Training ersetzen?'))return;
 state=C.create('x01',[{id:'guest:self',name:'Du',bot:false}],{start:501,bestOf:1,finish:'double'});
 const local=bestLeg();
 state.ghost={reference:ref&&Array.isArray(ref.visits)&&(!local||ref.darts<local.darts)?ref:local,visits:[]};
 history=[];last=[];pending=false;screen='game';mult=1;
 persist();render();schedule();
}
$('tr-ghost-start').onclick=()=>startGhost(null);
// 0.73: Trainer bereitet Modus, Checkout-Bereich und optional einen Bot vor und startet direkt
function prepare(o={}){
 if(state&&!state.done&&!confirm('Laufendes Training durch die Übung aus dem Trainingsplan ersetzen?'))return false;
 setMode(o.mode||'x01');if(o.range&&$('tr-range'))$('tr-range').value=o.range;
 roster=Array.isArray(o.players)&&o.players.length?o.players.map(p=>({id:p.id!=null?p.id:'guest:'+crypto.randomUUID(),name:String(p.name||'Spieler').slice(0,40),bot:false})):[{id:'guest:self',name:'Du',bot:false}];
 if(o.bot)roster.push({id:crypto.randomUUID(),name:o.botName||'Bot',avg:Math.max(20,Math.min(120,Math.round(o.bot))),bot:true,...(o.prof?{prof:o.prof}:{})});
 renderRoster();
 try{state=C.create(o.mode||'x01',roster,{start:[301,501,701].includes(o.start)?o.start:501,finish:'double',bestOf:o.bestOf||1,range:o.range||'mixed'});if(o.tag)state.tag=o.tag;}catch(e){$('tr-error').textContent=e.message;return false;}
 history=[];pending=false;last=[];screen='game';$('tr-error').textContent='';persist();render();schedule();return true;
}
function ghostDisplay(){
 const ghost=state?.ghost;
 $('tr-ghost-panel').hidden=!ghost;
 if(!ghost)return;
 const count=ghost.visits.length,ref=ghost.reference;
 const own=count?ghost.visits[count-1]:501;
 const other=ref&&count?ref.visits[Math.min(count,ref.visits.length)-1]:501;
 const gap=other-own;
 $('tr-ghost-result').textContent=ref
  ? 'Nach '+count+' Aufnahmen · Du '+own+' / Bestleg '+other+' Rest · '+(state.done?'Dein Leg: '+state.players[0].darts+' Darts · Bestleg: '+ref.darts+' Darts':gap===0?'Gleichstand':Math.abs(gap)+' Punkte '+(gap>0?'vorn':'zurück'))
  : 'Erstes Vergleichsleg · '+count+' Aufnahmen';
 const record=bestLeg();
 $('tr-ghost-save').hidden=!state.done||!!(record&&record.darts<=state.players[0].darts);
}
$('tr-ghost-save').onclick=()=>{
 if(!state?.done||!state.ghost||owner!==key())return;
 const darts=state.players[0].darts,record=bestLeg();
 if(!record||record.darts>darts){
  try{localStorage.setItem(key()+'.best501',JSON.stringify({darts,visits:state.ghost.visits}));}
  catch{$('tr-error').textContent='Bestleistung konnte auf diesem Gerät nicht gespeichert werden.';return;}
 }
 history=[];persist();render();
 $('tr-ghost-result').textContent+=' · Bestleistung gespeichert';
};
const AUTO_NEXT_MS=1800;
// Caller im Training: nutzt dieselbe Ansage-Einstellung wie im Spiel (🔊 Spielstände ansagen) bzw. den Kamera-Caller.
const SPEAK_KEY='dartpro-speak-v1',speakOK='speechSynthesis'in window&&typeof window.SpeechSynthesisUtterance==='function';
function callerOn(){if(!speakOK)return false;try{if(localStorage.getItem(SPEAK_KEY)!=='0')return true;}catch(_){}return !!window.dartCameraCaller?.enabled;}
function setCaller(on){try{localStorage.setItem(SPEAK_KEY,on?'1':'0');}catch(_){}const cam=window.dartCameraCaller;if(!on&&cam?.enabled)cam.toggle();if(on)say('Caller eingeschaltet',true);else try{speechSynthesis.cancel();}catch(_){}callerUI();}
function callerUI(){const b=$('tr-caller');if(!b)return;b.disabled=!speakOK;const on=callerOn();b.setAttribute('aria-pressed',String(on));b.textContent=!speakOK?'🔇 Caller nicht verfügbar':on?'🔊 Caller an':'🔇 Caller aus';}
function say(text,force){if(!text||!speakOK||document.hidden||!force&&!callerOn())return;try{const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';u.rate=1;const v=speechSynthesis.getVoices().find(v=>/^de[-_]/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u);}catch(_){}}
const callWords={180:'Hundertachtzig!',140:'Hundertvierzig',100:'Hundert'};
function announce(who,darts,legsBefore){
 if(!callerOn()||!state)return;
 const p=state.players[who],sum=darts.reduce((a,h)=>a+h.score,0),parts=[];
 const C=window.dartCaller;
 if(C&&C.active()&&C.dartKeys&&['cricket','shanghai','balloons'].includes(state.mode)){
  const keys=[];darts.forEach((h,i)=>{if(i)keys.push('~');keys.push(...C.dartKeys(h));});
  if(state.done){const w=state.players[state.winners[0]];keys.push('~','game_shot_match');const nk=w&&C.nameKey(w.name,w.id);if(nk)keys.push(nk);}
  else if(state.players.length>1){const n=state.players[state.turn];const nk=n&&C.nameKey(n.name,n.id);if(nk)keys.push('~',nk);}
  C.say(keys,state.done?{key:'crowd_match',level:.7,delay:.4,sec:4}:null);return;
 }
 if(C&&C.active()&&(state.mode==='x01'||state.mode==='high')){
  if(state.done&&state.players.length>1){const w=state.players[state.winners[0]];C.call({type:'match',name:w?.name,id:w?.id});}
  else if(state.done&&state.mode==='x01')C.call({type:'leg',name:p.name,id:p.id});
  else if(state.mode==='x01'&&state.message==='Überworfen')C.call({type:'bust'});
  else if(state.mode==='x01'&&p.legs>legsBefore)C.call({type:'leg',name:p.name,id:p.id});
  else C.call({type:'score',value:sum,rest:state.mode==='x01'?p.score:0,name:p.name,id:p.id});
  return;
 }
 if(state.done){parts.push(state.winners.length>1?'Unentschieden.':wins(state));}
 else if(state.mode==='x01'){
  if(state.message==='Überworfen')parts.push('Überworfen.');
  else if(p.legs>legsBefore)parts.push('Leg gewonnen: '+p.name+'.');
  else{parts.push(sum?(callWords[sum]||sum+'.'):'Kein Score.');if(p.score>0&&p.score<=170)parts.push(p.name+', noch '+p.score+'.');}
 }
 else if(state.mode==='clock'||state.mode==='doubles'){const t=p.target===21?(state.mode==='doubles'?'Bullseye':'Bull'):(state.mode==='doubles'?'Doppel ':'')+p.target;parts.push(p.name+', nächstes Ziel '+t+'.');}
 else if(state.mode==='high')parts.push(sum?(callWords[sum]||sum+'.'):'Kein Score.');
 else if(state.mode==='checkout'){parts.push(state.message&&state.message.startsWith('Checkout')?'Checkout! '+p.name+'.':state.message==='Überworfen'?'Überworfen.':'Nicht gecheckt.');if(!state.done){const n=state.checkouts[Math.min(state.round,10)-1];parts.push('Nächster Checkout: '+n+'.');}}
 else if(state.mode==='bermuda')parts.push((state.message==='Halbiert!'?'Halbiert! ':state.message&&state.message[0]==='+'?state.message.slice(1)+'. ':'')+p.name+', '+p.score+' Punkte.');
 else if(state.mode==='killer')parts.push(state.message?state.message+'.':p.name+(p.killer?', Killer.':', noch kein Killer.'));
 else parts.push(p.name+', '+p.score+' Punkte.');
 if(!state.done){const n=state.players[state.turn];if(state.players.length>1&&n)parts.push('Jetzt: '+n.name+'.');}
 say(parts.join(' '));
}
function advance(){clearTimeout(timer);if(!pending||!state||state.done)return;pending=false;last=[];persist();render();schedule();}
function persist(){try{localStorage.setItem(key(),JSON.stringify({state,history:history.slice(-50),pending,last}));}catch(_){$('tr-error').textContent='Gerätespeicher voll: Dieses Spiel kann nach Schließen verloren gehen.';}}
function identity(){const next=key();if(owner===next)return;clearTimeout(timer);owner=next;state=null;history=[];pending=false;last=[];screen='setup';try{const x=JSON.parse(localStorage.getItem(next)||'null');if(x?.state?.version===1&&C.modes[x.state.mode]&&Array.isArray(x.state.players)&&x.state.players.length&&x.state.players.some(p=>!p.bot)){state=x.state;history=Array.isArray(x.history)?x.history.slice(-50):[];pending=!!x.pending;last=x.last||[];}}catch(_){}roster=[{id:'guest:self',name:'Du',bot:false}];renderRoster();render();}
function rosterOptions(){const list=typeof clubDatabase!=='undefined'?clubDatabase:[];const previous=$('tr-member').value;$('tr-member').replaceChildren(new Option('Mitglied wählen', ''));for(const p of list)$('tr-member').add(new Option(p.name,String(p.id)));$('tr-member').value=previous;$('tr-members-status').textContent=list.length?`${list.length} Vereinsmitglieder verfügbar.`:'Noch keine Vereinsmitglieder geladen. Bitte anmelden und Liste aktualisieren.';return list;}
function avgOf(p){if(p.bot)return +p.avg||60;const id=p.id==='guest:self'?window.dartAuth?.playerId:String(p.id).startsWith('member:')?p.id.slice(7):null;const m=id!=null&&typeof clubDatabase!=='undefined'?clubDatabase.find(x=>String(x.id)===String(id)):null;const a=+m?.avg;return a>0?a:null;}
function handicaps(){const start=+$('tr-start').value||501,list=roster.map(p=>({p,avg:avgOf(p)}));const top=Math.max(...list.map(x=>x.avg||0));if(!top)return list.map(x=>({...x,hc:start}));
 return list.map(x=>{const a=x.avg||top;let hc=a>=top?start:Math.round(start*a/top/10)*10;hc=Math.max(101,Math.min(start,hc));return {...x,hc,guess:!x.avg};});}
function renderHc(){const box=$('tr-hc-list');if(!box)return;const on=$('tr-hc').checked&&selectedMode==='x01'&&roster.length>1;box.hidden=!on;if(!on){box.innerHTML='';return;}
 box.innerHTML=handicaps().map(x=>`<span class="tr-hc-chip${x.hc<(+$('tr-start').value||501)?' less':''}"><b>${esc(x.p.name)}</b> ${x.hc}${x.avg?`<small>Ø ${Math.round(x.avg)}</small>`:'<small>Ø ?</small>'}</span>`).join('')+(handicaps().some(x=>x.guess)?'<p class="tr-hc-note">Ø ? = noch kein Average bekannt, startet wie der Stärkste.</p>':'');}
function myAvg(){const id=window.dartAuth?.playerId;const m=id!=null&&typeof clubDatabase!=='undefined'?clubDatabase.find(x=>String(x.id)===String(id)):null;const a=Math.round(+m?.avg||0);return a>=20?Math.min(120,a):null;}
function addBot(avg,label){avg=Math.max(20,Math.min(120,Math.round(avg)));const n=roster.filter(p=>p.bot&&p.name.startsWith('🤖 '+label)).length;roster.push({id:crypto.randomUUID(),name:'🤖 '+label+(n?' '+(n+1):''),avg,bot:true});renderRoster();$('tr-error').textContent='';}
function memberList(){const me=String(window.dartAuth?.playerId??'');return [...$('tr-member').options].filter(o=>o.value&&o.value!==me).map(o=>({id:o.value,name:o.textContent}));}
function renderWhoMembers(){const box=$('tr-who-members');if(!box)return;const list=memberList(),q=($('tr-who-search').value||'').trim().toLowerCase();$('tr-who-search').hidden=list.length<=12;
 const sel=new Set(roster.map(p=>p.id));const shown=list.filter(p=>!q||p.name.toLowerCase().includes(q));
 box.innerHTML=shown.length?shown.map(p=>{const on=sel.has('member:'+p.id),ini=p.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();return `<button type="button" class="tr-who-m${on?' on':''}" data-who-member="${esc(p.id)}" aria-pressed="${on}"><i>${on?'✓':esc(ini)}</i><span>${esc(p.name)}</span></button>`;}).join(''):`<p class="tr-botpick-sub">${list.length?'Kein Treffer.':'Mitgliederliste wird geladen … (dafür anmelden)'}</p>`;
 $('tr-who-all').hidden=list.length<2;}
function whoTab(t){panel.querySelectorAll('[data-who-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.whoTab===t)));panel.querySelectorAll('[data-who-pane]').forEach(p=>p.hidden=p.dataset.whoPane!==t);if(t==='members')renderWhoMembers();if(t==='guest')setTimeout(()=>$('tr-who-guest-name')?.focus(),50);}
function renderBotChips(){renderWhoMembers();const box=$('tr-bot-chips');if(!box)return;const me=myAvg();if($('tr-bot-me'))$('tr-bot-me').textContent=me?'Ø '+me+' · genau dein Niveau':'so stark wie du';
 const list=roster.map((p,i)=>({p,i}));box.innerHTML='<span class="tr-bot-chips-l">Dabei:</span>'+list.map(({p,i})=>`<span class="tr-bot-chip${p.bot?' bot':String(p.id).startsWith('member:')||p.id==='guest:self'?'':' guest'}">${esc(p.bot?p.name:(String(p.id).startsWith('member:')||p.id==='guest:self'?'👤 ':'✍️ ')+p.name)}${p.bot?' <em>Ø '+p.avg+'</em>':''}${roster.length>1?`<button type="button" data-remove="${i}" aria-label="${esc(p.name)} entfernen">✕</button>`:''}</span>`).join('')+(roster.length===1?'<span class="tr-bot-chips-solo">– allein trainieren oder unten jemanden dazuholen</span>':'');}
function renderRoster(){setTimeout(renderBotChips);setTimeout(renderHc);$('tr-roster').innerHTML=roster.map((p,i)=>`<div class="tr-person"><span>${p.bot?'🤖':'👤'} ${esc(p.name)}${p.bot?' · AVG '+p.avg:''}</span><button data-remove="${i}" aria-label="${esc(p.name)} entfernen">Entfernen</button></div>`).join('');}
function setMode(mode){selectedMode=mode;$('tr-rules').textContent=C.modes[mode][1];$('tr-x01').hidden=mode!=='x01';if($('tr-hc-box'))$('tr-hc-box').hidden=mode!=='x01';setTimeout(renderHc);$('tr-co').hidden=mode!=='checkout';panel.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));}
function hint(){const a=Math.max(20,Math.min(120,+$('tr-avg').value||60));if($('tr-avg-out'))$('tr-avg-out').textContent='Ø '+a;$('tr-bot-hint').textContent=`Modellierte Doppel-Trefferchance: ${Math.round(C.doubleRate(a)*100)} % pro gezieltem Dart. X01-AVG ist über viele vollständige Legs kalibriert; einzelne Spiele schwanken. Bei Zielspielen bestimmt der AVG die Treffergenauigkeit.`;}
function addMember(p){if(!p||roster.some(q=>q.id==='member:'+p.id))return;roster.push({id:'member:'+p.id,name:p.name,bot:false});renderRoster();}
$('tr-who-search').oninput=renderWhoMembers;$('tr-who-guest').onsubmit=e=>{e.preventDefault();const n=$('tr-who-guest-name').value.trim();if(!n)return;roster.push({id:crypto.randomUUID(),name:n,bot:false});$('tr-who-guest-name').value='';renderRoster();};
new MutationObserver(renderWhoMembers).observe($('tr-member'),{childList:true});
$('tr-add-member').onclick=()=>addMember((typeof clubDatabase!=='undefined'?clubDatabase:[]).find(p=>String(p.id)===$('tr-member').value));
$('tr-all').onclick=()=>rosterOptions().forEach(addMember);
$('tr-refresh').onclick=async()=>{try{await fetchPlayersFromDb();rosterOptions();}catch(_){$('tr-members-status').textContent='Spielerliste konnte nicht geladen werden. Bitte erneut versuchen.';}};
$('tr-add-guest').onclick=()=>{const name=$('tr-guest').value.trim();if(!name)return;roster.push({id:crypto.randomUUID(),name,bot:false});$('tr-guest').value='';renderRoster();};
$('tr-add-bot').onclick=()=>{const avg=+$('tr-avg').value;if(!Number.isInteger(avg)||avg<20||avg>120){$('tr-error').textContent='Bot-AVG muss zwischen 20 und 120 liegen.';return;}addBot(avg,'Eigener Bot');};$('tr-avg').oninput=hint;
function visible(){return host.style.display!=='none'&&screen==='game'&&window.dartTrainingActive&&!document.hidden;}
const wins=s=>{if(s.players.length===1)return 'Fertig!';const n=s.players[s.winners[0]].name;return n==='Du'?'Du gewinnst!':n+' gewinnt!';};
function target(state){const p=state.players[state.turn];if(state.done)return state.winners.length>1?'Unentschieden':wins(state);if(state.mode==='killer')return p.killer?'💀 KILLER · Gegner-Doppel treffen':'D'+p.num+' treffen → Killer';if(state.mode==='x01')return p.score+' REST';if(state.mode==='checkout')return (state.visit.length?p.rest:state.checkouts[Math.min(state.round,10)-1])+' CHECKOUT';if(['clock','doubles'].includes(state.mode))return p.target===21?(state.mode==='doubles'?'BULLSEYE':'BULL'): (state.mode==='doubles'?'D':'ZIEL ')+p.target;if(state.mode==='bobs')return state.round===21?'BULLSEYE':'D'+state.round;if(state.mode==='balloons')return 'ZIEL '+state.balloons[state.round-1];if(state.mode==='bermuda'){const B=window.dartBermudaCore,r=Math.min(state.round,13),t=B.target(r);return /^\d+$/.test(t)?'ZIEL '+t:t.toUpperCase();}if(state.mode==='shanghai')return 'ZIEL '+state.round;return state.mode==='cricket'?'20 · 19 · 18 · 17 · 16 · 15 · BULL':'JEDER PUNKT ZÄHLT';}
// Cricket: eine Tafel mit Punkten und Marken statt Karten oben und Tabelle unten. Zahlen, die alle zu haben, sind durchgestrichen.
const crMark=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${['<path d="M10 12h4"/>','<path d="M6 18 18 6"/>','<path d="M6 18 18 6M6 6l12 12"/>','<circle cx="12" cy="12" r="9.5"/><path d="m7 17 10-10M7 7l10 10"/>'][n]}</svg>`;
function cricketBoard(s){
 const marks=(q,n)=>Math.min(3,q.marks[n]||0),dead=n=>s.players.every(q=>marks(q,n)===3)?' dead':'';
 return `<table><thead><tr><th scope="col">Cricket</th><th scope="col">Pkt.</th>${C.targets.map(n=>`<th scope="col" class="n${dead(n)}">${n===25?'Bull':n}</th>`).join('')}</tr></thead><tbody>${s.players.map((q,i)=>`<tr class="${!s.done&&i===s.turn?'active':''}"><th scope="row"><span>${esc(q.name)}${q.bot?' 🤖':''}</span><small>${q.darts} Darts</small></th><td class="p">${q.score}</td>${C.targets.map(n=>`<td class="m${marks(q,n)}${dead(n)}" aria-label="${['offen','1 Marke','2 Marken','zu'][marks(q,n)]}">${crMark(marks(q,n))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
// Bei vielen Spielern lässt sich der Spielstand schieben: Wer dran ist, bleibt im Bild.
function showActive(){
 const box=$('tr-scores'),a=box.querySelector('.active');if(!a||!box.clientWidth)return;
 const b=box.getBoundingClientRect(),r=a.getBoundingClientRect(),top=b.top+(box.querySelector('thead')?.offsetHeight||0);
 if(r.left<b.left)box.scrollLeft-=b.left-r.left;else if(r.right>b.right)box.scrollLeft+=r.right-b.right;
 if(r.top<top)box.scrollTop-=top-r.top;else if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom;
}
function render(){
 $('tr-setup').hidden=screen!=='setup';$('tr-arena').hidden=screen!=='game';$('tr-resume').hidden=true;
 let resume=$('tr-setup-resume');if(!resume){resume=document.createElement('button');resume.id='tr-setup-resume';resume.textContent='Laufendes Training fortsetzen';resume.onclick=()=>{screen='game';render();schedule();};$('tr-setup').prepend(resume);}resume.hidden=!state||state.done;
 ghostDisplay();callerUI();renderEnd();
 $('tr-credit').hidden=!rewardEligible()||!!state?.reward?.sent;
 $('tr-credit-note').textContent=state?.reward?.sent?'Für den Kontoabgleich vorgemerkt · Guthaben im Spind.':'';
 if(!state)return;const p=state.players[state.turn];$('tr-game-title').textContent=C.modes[state.mode][0]+' · '+(state.mode==='x01'?'Leg '+state.leg:'Runde '+Math.min(state.round,{bobs:21,shanghai:7,high:10,balloons:10,bermuda:13,checkout:10}[state.mode]||state.round));
 $('tr-scores').innerHTML=state.players.map((q,i)=>`<article class="tr-score ${!state.done&&i===state.turn?'active':''}"><strong>${esc(q.name)}${q.bot?' 🤖':''}${q.hc?` <em class="tr-hc-tag">HC ${q.hc}</em>`:''}</strong><b>${['clock','doubles'].includes(state.mode)?Math.min(21,q.target-1)+'/21':q.score}</b><small>${q.darts} Darts${state.mode==='x01'?' · '+q.legs+' Legs · AVG '+(q.darts?3*q.total/q.darts:0).toFixed(1):''}${state.mode==='checkout'?' · Checkouts '+q.checks+'/'+q.tries+(q.best?' · Bester '+q.best:''):''}${q.attempts?' · Doppel '+q.made+'/'+q.attempts+' ('+Math.round(100*q.made/q.attempts)+' %)':''}</small></article>`).join('');
 if(state.mode==='killer')$('tr-scores').innerHTML=state.players.map((q,i)=>`<article class="tr-score tr-kl ${!state.done&&i===state.turn?'active':''} ${q.lives<=0?'tr-kl-out':''} ${q.killer?'tr-kl-killer':''}"><strong>${esc(q.name)}${q.bot?' 🤖':''}</strong><b class="tr-kl-num">${q.num}</b><span class="tr-kl-lives" aria-label="${q.lives} Leben">${q.lives>0?'❤️'.repeat(q.lives)+'🖤'.repeat(Math.max(0,(state.lives||3)-q.lives)):'☠️ raus'}</span><small>${q.killer?'💀 Killer':'D'+q.num+' fehlt'}${q.kills?' · '+q.kills+' Treffer':''}</small></article>`).join('');
 $('tr-scores').classList.toggle('tr-cr',state.mode==='cricket');if(state.mode==='cricket')$('tr-scores').innerHTML=cricketBoard(state);
 $('tr-target').hidden=state.mode==='cricket'&&!state.done; // die Zahlen stehen schon über der Tabelle
 requestAnimationFrame(showActive);
 $('tr-target').textContent=target(state);$('tr-live').textContent=state.done?'Ergebnis gespeichert auf diesem Gerät.':pending?(state.message?state.message+' · ':'')+'Aufnahme beendet – gleich ist '+state.players[state.turn].name+' dran.':p.name+' ist am Wurf · Dart '+(state.visit.length+1)+'/3';
 $('tr-visit').textContent=(pending||state.done||!state.visit.length?last:state.visit).map(h=>h.label).join('  ·  ')||'–  ·  –  ·  –';
 $('tr-input').hidden=state.done||pending||p.bot;$('tr-next').hidden=!pending||state.done;$('tr-undo').disabled=!history.length;
 $('tr-attempt-label').hidden=state.mode!=='x01'||state.finish!=='double'||!(p.score===50||p.score<=40&&p.score%2===0);
 panel.querySelectorAll('[data-mult]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.mult===mult)));panel.querySelector('[data-hit="25"]').disabled=mult===3;
 $('tr-detail').innerHTML=state.mode==='x01'&&!state.done?esc(dartCheckout(p.score,3-state.visit.length,state.finish)):state.mode==='checkout'&&!state.done?coHint(state):state.mode==='bermuda'&&!state.done?esc(window.dartBermudaCore.rule(Math.min(state.round,13))+' · Kein Treffer in der Aufnahme: Punktestand halbiert.'):'';
 $('tr-scene').innerHTML=state.mode==='checkout'?checkoutStrip(state):state.mode==='bermuda'?bermudaStrip(state):state.mode==='balloons'?`<svg viewBox="0 0 600 190" role="img" aria-label="Ballons mit Zielzahl ${state.balloons[Math.min(state.round-1,9)]}"><path d="M0 150 Q120 80 240 160 T600 120 V190 H0Z" fill="#34353c"/>${[100,230,370,500].map((x,i)=>`<g class="tr-balloon ${state.message==='Ballon geplatzt!'?'tr-pop':''}" style="--delay:${i*.2}s"><path d="M${x} 105 Q${x-15} 145 ${x+8} 180" stroke="#b2c2d1" fill="none"/><ellipse cx="${x}" cy="65" rx="38" ry="48" fill="${['#62d35b','#a5d2df','#efc777','#e8a4bc'][i]}"/><text x="${x}" y="75" text-anchor="middle" fill="#15222c" font-size="30" font-weight="bold">${state.balloons[Math.min(state.round-1,9)]}</text></g>`).join('')}</svg>`:'';
}
// Spielende: Rangliste und „Nochmal spielen“ mit denselben Leuten und Einstellungen; wer anfängt, wechselt dabei reihum.
let endAt=0;
const num=(n,d=0)=>n.toFixed(d).replace('.',',');
function endRows(s){
 const zone=['clock','doubles'].includes(s.mode);
 const key=p=>s.mode==='x01'?p.legs*1000+(p.darts?3*p.total/p.darts:0):zone?p.target:s.mode==='killer'?p.kills||0:p.score;
 const text=p=>s.mode==='x01'?(s.bestOf>1?p.legs+(p.legs===1?' Leg':' Legs')+' · ':'')+'Ø '+num(p.darts?3*p.total/p.darts:0,1):zone?Math.min(21,p.target-1)+' von 21':s.mode==='killer'?(p.kills||0)+' Treffer':p.score+(Math.abs(p.score)===1?' Punkt':' Punkte');
 const list=s.players.map((p,i)=>({p,win:s.winners.includes(i),k:key(p),text:text(p)})).sort((a,b)=>b.win-a.win||b.k-a.k);
 list.forEach((x,i)=>{const q=list[i-1];x.place=x.win?'🏆':s.mode==='killer'?'':q&&!q.win&&q.k===x.k?q.place:i+1+'.';});return list;
}
function renderEnd(){
 const on=!!state?.done,box=$('tr-end');if(on&&box.hidden)endAt=Date.now();box.hidden=!on;if(!on)return;
 const many=state.players.length>1,league=String(state.tag||'').startsWith('ligaday:');
 box.classList.toggle('many',many); $('tr-end-list').hidden=!many;$('tr-end-list').innerHTML=many?endRows(state).map(x=>`<li class="${x.win?'win':''}"><em>${x.place}</em><span>${esc(x.p.name)}</span><b>${x.text}</b></li>`).join(''):'';
 // Ein Liga-Einzel wird nur einmal gespielt: dort keine Wiederholung anbieten.
 $('tr-again').hidden=league;
 const first=state.players[1]?.name;$('tr-again-sub').textContent=many?(first==='Du'?'Diesmal fängst du an':'Diesmal fängt '+first+' an'):'Gleiche Einstellungen, neues Spiel';
}
function playAgain(){
 if(!state?.done||$('tr-again').hidden||Date.now()-endAt<700)return; // Schutz vor Doppeltipp auf die letzte Zahlentaste
 if(rewardEligible()&&!state.reward.sent){$('tr-credit').click();if(!state.reward.sent)return;}
 window.dartStats?.flush(true);
 const old=state;
 if(old.ghost){if(!$('tr-ghost-save').hidden&&confirm('Dieses Leg ist deine neue Bestleistung. Vor dem nächsten Spiel speichern?'))$('tr-ghost-save').click();startGhost(old.ghost.reference);return;}
 // Bots brauchen eine neue Kennung, sonst zählt ein zweiter Sieg gegen denselben Profi nicht.
 const players=old.players.slice(1).concat(old.players[0]).map(p=>({id:p.bot?crypto.randomUUID():p.id,name:p.name,bot:!!p.bot,...(p.bot?{avg:p.avg}:{}),...(p.prof?{prof:p.prof}:{}),...(p.hc?{hc:p.hc}:{})}));
 try{state=C.create(old.mode,players,{start:old.start,finish:old.finish,bestOf:old.bestOf,range:old.range});}catch(e){$('tr-error').textContent=e.message;return;}
 history=[];pending=false;last=[];mult=1;screen='game';$('tr-error').textContent='';persist();render();schedule();
}
$('tr-again').onclick=playAgain;$('tr-end-back').onclick=()=>$('tr-back').click();
// Checkout-Trainer: Weg-Vorschlag und die zehn Checkouts als Leiste
function coHint(s){const p=s.players[s.turn],rest=s.visit.length?p.rest:s.checkouts[Math.min(s.round,10)-1],way=dartCheckout(rest,3-s.visit.length,'double');
 return `<span class="tr-co-way">💡 Weg: <b>${esc(way||'kein Checkout möglich')}</b></span>`;}
function checkoutStrip(s){const cur=Math.min(s.round,10),w=60;const me=s.players[s.turn];
 return `<svg viewBox="0 0 600 84" role="img" aria-label="Checkout-Trainer Runde ${cur} von 10: ${s.checkouts[cur-1]}">${s.checkouts.map((v,i)=>{const n=i+1,x=i*w+2,on=n===cur&&!s.done,past=n<cur||s.done;
  return `<g class="tr-bm-chip"><rect x="${x}" y="${on?4:14}" width="${w-4}" height="${on?76:60}" rx="9" fill="${on?'#62d35b':past?'#1a2530':v>100?'#33241f':'#1f2b36'}" stroke="${on?'#f6f3ef':v>100?'#a8653c':'#3a4a58'}" stroke-width="${on?2:1}"/><text x="${x+(w-4)/2}" y="${on?30:32}" text-anchor="middle" font-size="10" fill="${on?'#15222c':'#8fa3b3'}">R${n}</text><text x="${x+(w-4)/2}" y="${on?62:60}" text-anchor="middle" font-size="20" font-weight="bold" fill="${on?'#15222c':past?'#5d6f7e':'#f4f7f2'}">${v}</text></g>`;}).join('')}</svg>`;}
// Bermuda: the 13 targets as a strip, the current round lit, past rounds dimmed.
function bermudaStrip(s){
 const B=window.dartBermudaCore,cur=Math.min(s.round,13),w=600/13;
 return `<svg viewBox="0 0 600 84" role="img" aria-label="Bermuda Runde ${cur} von 13: ${esc(B.target(cur))}">${B.ROUNDS.map((r,i)=>{const n=i+1,x=i*w+2,on=n===cur&&!s.done,past=n<cur||s.done,special=typeof r.key!=='number';
  return `<g class="tr-bm-chip"><rect x="${x}" y="${on?4:14}" width="${w-4}" height="${on?76:60}" rx="9" fill="${on?'#62d35b':past?'#1a2530':special?'#2b2c33':'#1f2b36'}" stroke="${on?'#f6f3ef':special?'#3a7a40':'#3a4a58'}" stroke-width="${on?2:1}"/><text x="${x+(w-4)/2}" y="${on?30:32}" text-anchor="middle" font-size="10" fill="${on?'#15222c':'#8fa3b3'}">R${n}</text><text x="${x+(w-4)/2}" y="${on?62:60}" text-anchor="middle" font-size="${r.short.length>2?13:20}" font-weight="bold" fill="${on?'#15222c':past?'#5d6f7e':'#f4f7f2'}">${r.short}</text></g>`;}).join('')}</svg>`;
}
function rewardEligible(){
 const r=state?.reward;
 return state?.done&&r&&r.user===window.dartAuth?.userId&&(r.count>=15||r.best);
}
$('tr-credit').onclick=()=>{
 if(!rewardEligible()||state.reward.sent)return;
 const r=state.reward;
 if(!window.dartRewards?.queue({id:r.id,user:r.user,darts:Math.max(r.count,r.best||0),leg:r.best||null,hits:r.bestHits||[]})){
  $('tr-credit-note').textContent='Gutschrift konnte nicht vorgemerkt werden. Bitte erneut versuchen.';return;
 }
 r.sent=true;history=[];persist();render();
};
function trackReward(who,h,gameLeg,finishedLeg,wasStart){
 const user=window.dartAuth?.userId,player=state.players[who];
 if(!user||!window.dartAuth?.playerId||player.bot)return;
 if(player.id!=='guest:self'&&player.id!=='member:'+window.dartAuth.playerId)return;
 if(!state.reward)state.reward={id:crypto.randomUUID(),user,count:0};
 const r=state.reward;if(r.user!==user)return;
 r.count++;
 if(state.mode!=='x01'||state.start!==501||state.finish!=='double')return;
 if(r.leg!==gameLeg){r.leg=gameLeg;r.hits=wasStart?[]:null;r.dartStart=player.darts-(state.message==='Überworfen'?3:1);}
 if(!r.hits)return;
 r.hits.push([h.base,h.mult]);
 if(r.hits.length>2000){r.hits=null;return;}
 if(finishedLeg){const used=player.darts-r.dartStart;
  if(!r.best||used<r.best){r.best=used;r.bestHits=r.hits.slice();}
 }
}
function take(h,bot=false){if(!state||state.done||pending)return;const p=state.players[state.turn];const atDouble=state.finish==='double'&&(p.score===50||p.score<=40&&p.score%2===0),made=atDouble&&h.mult===2&&h.score===p.score;
 if(state.mode==='x01'&&atDouble&&(bot||$('tr-attempt').checked||made)){p.attempts++;if(made)p.made++;}
 const who=state.turn,round=state.round,leg=state.leg,prior=state.visit.slice(),wasStart=p.score===501&&!prior.length,legs=p.legs;C.dart(state,h);trackReward(who,h,leg,p.legs>legs,wasStart);last=[...prior,h];mult=1;$('tr-attempt').checked=false;
 if(state.done||who!==state.turn||round!==state.round||leg!==state.leg){
  pending=true;
  if(state.ghost)state.ghost.visits.push(state.players[who].score);
  announce(who,last,legs);
 }
 if(state.done)recordStats();
}
// 0.64: fertige Spiele des angemeldeten Spielers in die Vereinsstatistik (Bots und andere Mitspieler nie).
function recordStats(){
 if(!state?.done||state.statsSent)return;
 const pid=window.dartAuth?.playerId;if(!pid||!window.dartAuth?.userId||!window.dartStats||!window.dartStatsCore)return;
 const i=state.players.findIndex(p=>!p.bot&&(p.id==='guest:self'||p.id==='member:'+pid));
 state.statsSent=true;
 const summary=i<0?null:window.dartStatsCore.summarize(state,i);
 if(summary)state.statsId=window.dartStats.record(summary);
}
function schedule(){clearTimeout(timer);if(!state||state.done||!visible())return;
 if(pending){timer=setTimeout(()=>{if(visible())advance();},AUTO_NEXT_MS);return;}
 if(!state.players[state.turn].bot)return;timer=setTimeout(()=>{if(!visible()||pending)return;const throws=C.botDarts(state);for(const h of throws){take(h,true);if(pending||state.done)break;}persist();render();schedule();},1000);}
$('tr-hc').onchange=renderHc;$('tr-start').addEventListener('change',renderHc);
$('tr-go').onclick=()=>{if(state&&!state.done&&!confirm('Laufendes Training durch ein neues Spiel ersetzen?'))return;try{const hcOn=$('tr-hc').checked&&selectedMode==='x01'&&roster.length>1,hcs=hcOn?handicaps():null;state=C.create(selectedMode,hcOn?roster.map((p,i)=>({...p,hc:hcs[i].hc})):roster,{start:+$('tr-start').value,finish:$('tr-finish').value,bestOf:+$('tr-best').value,range:$('tr-range').value});history=[];pending=false;last=[];screen='game';$('tr-error').textContent='';persist();render();schedule();}catch(e){$('tr-error').textContent=e.message;}};
$('tr-next').onclick=advance;$('tr-caller').onclick=()=>setCaller(!callerOn());
$('tr-undo').onclick=()=>{if(!history.length)return;clearTimeout(timer);const prev=history.pop(),sentId=state?.statsSent&&state.statsId;state=prev.state;
 // Statistik: noch nicht gesendet → zurückziehen und neu zählen; schon gesendet → nicht ein zweites Mal zählen.
 if(sentId&&!window.dartStats?.withdraw(sentId)){state.statsSent=true;state.statsId=sentId;}
 pending=prev.pending;last=prev.last;mult=1;persist();render();schedule();};
$('tr-back').onclick=()=>{if(state?.done)window.dartStats?.flush(true);screen='setup';clearTimeout(timer);render();};$('tr-new').onclick=$('tr-back').onclick;$('tr-resume').onclick=()=>{screen='game';render();schedule();};
panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.whoTab){whoTab(b.dataset.whoTab);return;}if(b.dataset.whoMember){const id=b.dataset.whoMember,k=roster.findIndex(q=>q.id==='member:'+id);if(k>=0){roster.splice(k,1);renderRoster();}else{const o=memberList().find(m=>m.id===id);addMember((typeof clubDatabase!=='undefined'?clubDatabase:[]).find(p=>String(p.id)===id)||o);}return;}if(b.id==='tr-who-all'){memberList().forEach(m=>addMember((typeof clubDatabase!=='undefined'?clubDatabase:[]).find(p=>String(p.id)===m.id)||m));return;}if(b.dataset.botLevel){const v=b.dataset.botLevel==='me'?(myAvg()||50):+b.dataset.botLevel;addBot(v,b.dataset.botName);b.classList.add('added');setTimeout(()=>b.classList.remove('added'),700);return;}if(b.id==='tr-bot-pros'){const h=document.getElementById('pro-hub');if(h){h.scrollIntoView({behavior:'smooth',block:'start'});h.querySelector('details')?.setAttribute('open','');}return;}if(b.dataset.mode)setMode(b.dataset.mode);if(b.dataset.remove!==undefined){roster.splice(+b.dataset.remove,1);renderRoster();}if(b.dataset.mult){mult=+b.dataset.mult;render();}if(b.dataset.hit!==undefined&&state&&!state.done&&!pending&&!state.players[state.turn].bot){history.push({state:JSON.parse(JSON.stringify(state)),pending,last:last.slice()});history=history.slice(-50);take(C.hit(+b.dataset.hit,mult));persist();render();schedule();}});
const camera={
 scoreboard:()=>({turn:state.turn,players:state.players.map(p=>({name:state.mode==='killer'?p.name+' · '+p.num+(p.killer?' 💀':''):p.name,score:['clock','doubles'].includes(state.mode)?Math.min(21,p.target-1)+'/21':state.mode==='killer'?(p.lives>0?'❤️'.repeat(p.lives):'☠️'):p.score})),caption:state.mode==='x01'?'Restpunkte · gebucht':state.mode==='killer'?'💀 Killer · Leben':'Trainingsstand · gebucht',detail:target(state)}),
 mount:$('tr-arena'),before:$('tr-input'),manual:[$('tr-input').querySelector('.tr-keys'),$('tr-mults')],
 controls:[$('tr-undo'),$('tr-back'),$('tr-new'),legacyOpen],
 game:()=>visible()&&state&&!state.done?state:null,
 ready:()=>!pending&&!state.players[state.turn].bot,
 hasDraft:()=>state.visit.length>0,
 revision:()=>[state.turn,state.round,state.leg,state.visit.length,pending,state.players[state.turn].darts].join(':'),
 nextTarget(hits){
  if(!['clock','doubles','x01'].includes(state.mode))return '';
  const preview=structuredClone(state);
  for(const hit of hits) C.dart(preview,hit);
  return target(preview);
 },
 complete(hits){
  const preview=structuredClone(state);
  for (const [index,hit] of hits.entries()) {
   C.dart(preview,hit);
   if (preview.done||preview.turn!==state.turn||preview.round!==state.round||preview.leg!==state.leg) {
    return index===hits.length-1;
   }
  }
  return false;
 },
 submit(hits){
  history.push({state:structuredClone(state),pending,last:last.slice()});
  history=history.slice(-50);
  for(const hit of hits) take(C.hit(hit.base,hit.mult));
  pending=false;
  persist();render();schedule();
 }
};
const switchOld=window.switchView;window.switchView=function(phase){clearTimeout(timer);const result=switchOld(phase==='practice'?'bot':phase);$('view-practice').style.display='block';if(phase==='bot'||phase==='practice'){identity();rosterOptions();render();schedule();window.dartGrowth?.load(true);}return result;};
document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(!document.hidden){identity();schedule();}});
setInterval(()=>{identity();},1500);
window.dartTrainingUI={getState:()=>state,getRoster:()=>roster,render,camera,prepare,ghost:startGhost};setMode('x01');hint();identity();rosterOptions();
})();

/* Club features: enrolment, profiles, drinks, event history and period rankings. */
(function(){
'use strict';
const $=id=>document.getElementById(id),esc=escapeHtml,attr=escapeAttr;
const state={lobbies:[],entries:[],drinks:[],seasons:[],results:[],busy:false,loading:false,profileDirty:false,avatar:undefined,loaded:false};
const money=c=>(Number(c)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const pid=()=>window.dartAuth?.playerId,own=()=>clubDatabase.find(p=>String(p.id)===String(pid()));
const name=id=>clubDatabase.find(p=>String(p.id)===String(id))?.name||'Ehemaliger Spieler';
function section(id,html,parent){const box=document.createElement('section');box.id=id;box.className='board-section';box.innerHTML=html;parent.append(box);return box;}
function say(text,error=false){$('club-status').textContent=text;$('club-status').style.color=error?'#fb8b87':'#62d35b';}
async function call(action,p={}){const owner=window.dartAuth?.userId;const {data,error}=await supabaseClient.rpc('dart_club',{action,p});if(error)throw Error(error.message);if(!data||data.error)throw Error(data?.error||'Keine Bestätigung vom Server.');if(action==='book_drink'&&owner===window.dartAuth?.userId){const drink=state.drinks.find(d=>d.id===p.drink_id);window.dartNotify?.ownBooking(data,{player_name:name(p.player_id),drink_label:drink?.label||'Getränk',amount:(drink?.price_cents||0)/100});}return data;}
async function all(table){const rows=[];for(let offset=0;;offset+=500){let query=supabaseClient.from(table).select('*');for(const key of (table==='dart_club_entries'?['lobby_id','player_id']:table==='dart_club_results'?['match_id','player_id']:['id']))query=query.order(key);const {data,error}=await query.range(offset,offset+499);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<500)return rows;}}
function addTab(id,title){const b=document.createElement('button');b.id='tab-'+id;b.textContent=title;b.onclick=()=>switchView(id);document.querySelector('.nav-tabs').append(b);const v=document.createElement('div');v.id='view-'+id;v.style.display='none';$('view-groups').parentNode.insertBefore(v,$('view-groups'));return v;}
const hub=addTab('club','Verein'),tv=addTab('tv','TV-Modus');
hub.innerHTML='<div class="view-intro"><h3>Dein Verein. Dein Spiel.</h3><p>Anmelden, mitspielen und dein Profil gestalten.</p></div><p id="club-status" role="status"></p><p id="club-login-hint">Für die Vereinsfunktionen bitte anmelden und dein Spielerprofil einrichten.</p>';
section('club-profile',`<h3>Mein Spielerprofil</h3><div id="club-profile-stats"></div><form id="club-profile-form"><label>Name<input id="club-name" required minlength="2" maxlength="80"></label><label>Dart-Spitzname<input id="club-nickname" maxlength="60"></label><label>Profilbild auswählen<input id="club-photo" type="file" accept="image/png,image/jpeg,image/webp"></label><img id="club-photo-preview" alt="Profilbild" hidden width="80" height="80"><button type="button" data-club="photo-remove" class="btn-sm btn-secondary">Bild entfernen</button><button class="btn-block btn-primary" type="submit">Profil speichern</button></form><p class="club-note">Den höchsten Checkout erfassen wir ab diesem Update. Deine Spiel-PIN änderst du unter „Mein Konto / PIN“.</p>`,hub);
section('club-signups',`<h3>Turnieranmeldungen</h3><form id="club-lobby-form"><label>Neues Turnier<input id="club-lobby-title" placeholder="Zum Beispiel: Freitagsturnier" required minlength="2" maxlength="80"></label><button class="btn-block btn-primary">Anmeldung öffnen</button></form><div id="club-lobbies"></div>`,hub);

section('club-menu-admin',`<h3>Getränkekarte verwalten</h3><form id="club-drink-form"><input id="club-drink-id" type="hidden"><label>Getränk<input id="club-drink-label" required maxlength="60"></label><label>Preis in Euro<input id="club-drink-price" type="number" min="0" max="1000" step="0.01" required value="1.00"></label><button class="btn-block btn-primary">Getränk speichern</button><button class="btn-sm btn-secondary" type="button" data-club="drink-new">Neues Getränk</button></form><div id="club-drinks"></div><p class="club-note">Preisänderungen gelten nur für neue Buchungen.</p>`, $('view-bar'));
section('club-period',`<h3>Monats- und Saisonrangliste</h3><div class="club-row"><label>Wertung<select id="club-period-type"><option value="month">Monat</option><option value="season">Saison</option></select></label><label id="club-month-wrap">Monat<input id="club-month" type="month" required></label><label id="club-season-wrap" hidden>Saison<select id="club-season"></select></label></div><p class="club-note">Erfasst abgeschlossene Turnierspiele ab diesem Update. Bot-Training zählt nicht. Die Gesamtstatistik oben bleibt erhalten. Zeiträume gelten für Europe/Berlin.</p><div id="club-ranking"></div><form id="club-season-form" hidden><h4>Saison anlegen (Admin)</h4><label>Name<input id="club-season-title" required minlength="2" maxlength="80"></label><div class="club-row"><label>Von<input id="club-season-start" type="date" required></label><label>Bis<input id="club-season-end" type="date" required></label></div><button class="btn-block btn-primary">Saison speichern</button></form>`, $('view-stats'));
$('club-month').value=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
// Some locales format month before year; construct the ISO month explicitly.
{const parts=new Intl.DateTimeFormat('en',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit'}).formatToParts(new Date());$('club-month').value=parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;}
tv.innerHTML='<div class="club-tv-head"><h2>DARTPRO · LIVE</h2><div class="tv-controls"><label>Anzeige <select id="club-tv-selection"><option value="all">Alle Boards</option></select></label><button class="btn-sm btn-primary" id="club-fullscreen">Vollbild</button></div></div><p id="club-tv-status"></p><div id="club-tv-boards"></div>';
$('club-tv-selection').onchange=()=>renderTV();
/* 0.76g: Vollbild = nur noch die Boards (Kopfzeile, Knöpfe, Kamera, Status ausgeblendet). Klappt auch auf TV-Browsern ohne Fullscreen-API. */
const tvFull=on=>{tv.classList.toggle('tv-full',on);document.body.classList.toggle('tv-full-on',on);};
const tvExit=document.createElement('button');tvExit.type='button';tvExit.className='tv-full-exit';tvExit.textContent='✕ Vollbild beenden';tvExit.onclick=()=>{tvFull(false);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});};tv.append(tvExit);
$('club-fullscreen').onclick=()=>{if(tv.classList.contains('tv-full')){tvExit.onclick();return;}tvFull(true);tv.requestFullscreen?.().catch(()=>{});};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&tv.classList.contains('tv-full'))tvFull(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tv.classList.contains('tv-full'))tvExit.onclick();});
const history=section('club-history','<details><summary>Würfe und Korrekturen</summary><p class="club-note">Verlauf für beteiligte Spieler und Admins. Korrekturen bleiben nachvollziehbar.</p><div id="club-audit"></div></details>', $('liveScorerOverlay'));
async function load(){if(state.loading||!isMember)return;state.loading=true;const epoch=window.dartAuth?.epoch;try{const values=await Promise.all(['dart_club_lobbies','dart_club_entries','dart_club_drinks','dart_club_seasons','dart_club_results'].map(all));if(epoch!==window.dartAuth?.epoch||!isMember)return;[state.lobbies,state.entries,state.drinks,state.seasons,state.results]=values;state.loaded=true;render();renderBarInterface();}catch(e){say('Vereinsdaten konnten nicht geladen werden: '+e.message,true);}finally{state.loading=false;}}
function render(){
 const member=isMember&&!!pid();$('club-login-hint').hidden=member;$('club-profile').hidden=!member;$('club-signups').hidden=!member;$('club-menu-admin').hidden=!isAdmin;$('club-season-form').hidden=!isAdmin;
 const p=own();if(p&&!state.profileDirty){$('club-name').value=p.name||'';$('club-nickname').value=p.nickname==='The Player'?'':p.nickname||'';if(p.avatar){$('club-photo-preview').src=p.avatar;$('club-photo-preview').hidden=false;}}
 if(p){const best=state.results.filter(r=>String(r.player_id)===String(pid())).reduce((n,r)=>Math.max(n,Number(r.checkout||0)),0);$('club-profile-stats').textContent=`${p.games_played||0} Spiele · ${p.games_won||0} Siege · AVG ${Number(p.avg||0).toFixed(1)} · höchster Checkout ${best||'–'}`;}
 $('club-lobbies').innerHTML=state.lobbies.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,20).map(l=>{const entries=state.entries.filter(e=>e.lobby_id===l.id),joined=entries.some(e=>String(e.player_id)===String(pid())),owner=isAdmin||String(l.owner_player)===String(pid());return `<article class="club-card"><h4>${esc(l.title)}</h4><p>Von ${esc(name(l.owner_player))} · ${entries.length} Teilnehmer · ${l.state==='open'?'Anmeldung offen':l.state==='closed'?'Anmeldung geschlossen':'Gestartet'}</p><p>${entries.map(e=>esc(name(e.player_id))).join(' · ')||'Noch keine Anmeldungen'}</p><div class="club-actions">${l.state==='open'?`<button class="btn-sm btn-primary" data-club="${joined?'leave':'join'}" data-id="${attr(l.id)}">${joined?'Abmelden':'Ich spiele mit'}</button>`:''}${owner&&l.state!=='started'?`<button class="btn-sm btn-secondary" data-club="${l.state==='open'?'lobby_close':'lobby_open'}" data-id="${attr(l.id)}">${l.state==='open'?'Anmeldung schließen':'Wieder öffnen'}</button>${l.state==='closed'?`<button class="btn-sm btn-primary" data-club="prepare" data-id="${attr(l.id)}">Teilnehmer übernehmen & auslosen</button>`:''}`:''}</div></article>`;}).join('')||'<p>Noch keine Turnieranmeldungen.</p>';
 $('club-drinks').innerHTML=state.drinks.map(d=>`<div class="club-card"><strong>${esc(d.label)}</strong> · ${money(d.price_cents)} · ${d.active?'Aktiv':'Ausgeblendet'}<div class="club-actions"><button class="btn-sm btn-secondary" data-club="drink-edit" data-id="${attr(d.id)}">Bearbeiten</button><button class="btn-sm btn-secondary" data-club="drink-toggle" data-id="${attr(d.id)}">${d.active?'Ausblenden':'Aktivieren'}</button></div></div>`).join('');
 const selected=$('club-season').value;$('club-season').innerHTML=state.seasons.map(s=>`<option value="${attr(s.id)}">${esc(s.title)} · ${esc(s.start_date)} – ${esc(s.end_date)}</option>`).join('');if(state.seasons.some(s=>s.id===selected))$('club-season').value=selected;
 renderRanking();renderNext();renderTV();
}
function localDate(value){const parts=new Intl.DateTimeFormat('en',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));return ['year','month','day'].map(t=>parts.find(p=>p.type===t).value).join('-');}
function renderRanking(){const seasonal=$('club-period-type').value==='season';$('club-month-wrap').hidden=seasonal;$('club-season-wrap').hidden=!seasonal;if(!isMember){$('club-ranking').textContent='Bitte anmelden, um Monats- und Saisonwertungen anzusehen.';return;}const season=state.seasons.find(s=>s.id===$('club-season').value),month=$('club-month').value;const totals=new Map();for(const r of state.results){const day=localDate(r.finished_at);if(seasonal?(!season||day<season.start_date||day>season.end_date):!month||day.slice(0,7)!==month)continue;const k=String(r.player_id);if(!totals.has(k))totals.set(k,{id:k,name:name(k),games:0,wins:0,won:0,lost:0,darts:0,score:0,checkout:0});const v=totals.get(k);v.games++;v.wins+=r.legs_won>r.legs_lost?1:0;v.won+=Number(r.legs_won);v.lost+=Number(r.legs_lost);v.darts+=Number(r.darts);v.score+=Number(r.score);v.checkout=Math.max(v.checkout,Number(r.checkout));}
 const rows=[...totals.values()].sort((a,b)=>b.wins-a.wins||(b.won-b.lost)-(a.won-a.lost)||(b.darts?b.score/b.darts:0)-(a.darts?a.score/a.darts:0));$('club-ranking').innerHTML=rows.length?'<div class="club-scroll"><table><thead><tr><th>Platz / Spieler</th><th>Spiele / Siege</th><th>Legs</th><th>AVG</th><th>Checkout</th></tr></thead><tbody>'+rows.map((r,i)=>`<tr><td>${i+1}. ${esc(r.name)}${window.dartRewards?.badge(r.id)||''}</td><td>${r.games} / ${r.wins}</td><td>${r.won}:${r.lost}</td><td>${r.darts?(3*r.score/r.darts).toFixed(1):'0.0'}</td><td>${r.checkout||'–'}</td></tr>`).join('')+'</tbody></table></div>':'Noch keine erfassten Spiele in diesem Zeitraum.';}
function renderNext(){
 const player=own(), action=$('homeMatchAction');
 const ownGames=isMember&&pid()?tournamentMatches.filter(m=>[m.p1.id,m.p2.id].some(id=>String(id)===String(pid()))):[];
 const next=dartTournamentCore.next(ownGames);
 const open=tournamentMatches.filter(m=>!m.isFinished).length;
 $('homeGreeting').textContent=player?'Hallo, '+player.name+'!':'Vereinsabend';
 $('tournamentCreate').hidden=!isMember;
 $('tournamentPlanStatus').textContent=tournamentMatches.length
   ? `${tournamentMatches.length-open} von ${tournamentMatches.length} Partien beendet`:'Derzeit ist kein Turnier angesetzt.';
 delete action.dataset.club;
 delete action.dataset.id;
 action.onclick=null;
 action.disabled=false;
 if(!next){
   $('homeMatchLabel').textContent='Meine Partie';
   $('homeMatchTitle').textContent=isMember?'Gerade keine Partie angesetzt':'Finde dein nächstes Spiel';
   $('homeMatchInfo').textContent=!isMember?'Melde dich an, um deine Partie und dein Board zu sehen.':!pid()?'Verbinde dein Konto mit deinem Spielerprofil.':'Sobald deine Partie angesetzt ist, erscheint sie hier.';
   action.textContent=!isMember?'Anmelden':!pid()?'Spielerprofil einrichten':'Turnierplan öffnen';
   action.onclick=()=>isMember&&pid()?switchView('groups'):window.dartOpenAccount();
   return;
 }
 const live=dartTournamentCore.active(next);
 const pool=window.dartPoolEngine;
 const group=pool.info(next.id);
 const state=group&&pool.state();
 const conflict=dartTournamentCore.conflict(next,tournamentMatches);
 const blocked=!live&&(conflict.board||conflict.player||(state&&state.run===group.run&&pool.blocked(next,state)));
 $('homeMatchLabel').textContent=(live?'Laufende Partie':'Nächste Partie')+' · Board '+next.board;
 $('homeMatchTitle').textContent=next.p1.name+' gegen '+next.p2.name;
 const rules=`${describeDistance(next.bestOf||getMatchDistance())} · ${next.startScore} Double Out`;
 $('homeMatchInfo').textContent=blocked?rules+' · Wartet auf Freigabe':rules;
 action.textContent=blocked?'Zum Turnierplan':live?'Partie fortsetzen':'Partie öffnen';
 if(blocked){action.onclick=()=>switchView('groups');}
 else{action.dataset.club='open-match';action.dataset.id=next.id;}
}
// Live TV: previews never alter recorded results. Completed visits come from the score transaction.
const tvLast=new Map();
window.dartTVHits=function(hits,count,total){
 if(!Array.isArray(hits)||hits.length!==count||hits.length>3)return [];
 const valid=hits.every(h=>h&&Number.isInteger(h.base)&&((h.base>=0&&h.base<=20)||h.base===25)&&[1,2,3].includes(h.mult)&&!(h.base===25&&h.mult===3)&&h.value===h.base*h.mult);
 return valid&&hits.reduce((s,h)=>s+h.value,0)===total?hits:[];
};
function hitLabel(h){return h.base===0?'MISS':h.base===25?(h.mult===2?'BULLSEYE':'BULL'):['','S','D','T'][h.mult]+h.base;}
function dartTiles(hits,count,total,completed=false){const valid=dartTVHits(hits,count,total);return `<div class="tv-darts">${[0,1,2].map(i=>`<div class="tv-dart ${i<count?'thrown':''}"><small>DART ${i+1}</small><b>${valid[i]?hitLabel(valid[i]):i<count?'✓':'–'}</b><span>${valid[i]?valid[i].value+' Punkte':i<count?'erfasst':completed?'nicht benötigt':'offen'}</span></div>`).join('')}</div>`;}
function renderTV(){const CT=window.dpCastTour,TM=CT?CT.matches:tournamentMatches;
 const boards=Array.from({length:(CT?CT.boards:dartTournamentCore.boardCount(TM))},(_,index)=>index+1),now=Date.now(),age=now-(window.dartTVSyncAt||0);
 $('club-tv-status').textContent=CT?'📡 Live vom Handy gestreamt · Stand '+new Date(CT.at).toLocaleTimeString('de-DE'):!navigator.onLine?'Offline · letzter bekannter Spielstand':window.dartTVSyncError||age>15000?'Verbindung wird geprüft · Spielstände können verzögert sein':'Live verbunden · Stand '+new Date(window.dartTVSyncAt).toLocaleTimeString('de-DE');
 for(const m of TM){const v=m.live_visit;if(v?.kind==='completed'&&v.revision===m.revision)tvLast.set(m.id,v);else if(tvLast.has(m.id)&&tvLast.get(m.id).revision!==m.revision)tvLast.delete(m.id);}
 for(const id of tvLast.keys())if(!TM.some(m=>m.id===id))tvLast.delete(id);
 const selector=$('club-tv-selection'),previous=selector.value;
 const options='<option value="all">Alle Boards</option>'+boards.map(b=>`<option value="${b}">Board ${b} · Großansicht</option>`).join('');
 if(selector.innerHTML!==options){selector.innerHTML=options;selector.value=boards.some(b=>String(b)===previous)?previous:'all';}
 const visibleBoards=selector.value==='all'?boards:boards.filter(b=>String(b)===selector.value);
 $('club-tv-boards').dataset.count=String(visibleBoards.length);
 const html=visibleBoards.length?visibleBoards.map(b=>{
 const games=TM.filter(m=>Number(m.board)===b),live=dartTournamentCore.next(games)||games.at(-1);
 if(!live)return `<article class="club-tv-board"><div class="club-tv-label">BOARD ${b} · FREI</div><p>Keine Begegnung zugewiesen.</p></article>`;
 const next=games.find(m=>!m.isFinished&&m.id!==live.id),d=dartDisplay(live),last=tvLast.get(live.id),who=live.turn;
 const recent=games.filter(m=>m.isFinished&&m.live_visit?.kind==='completed'&&now-m.live_visit.at<20000).at(-1);
 const winner=m=>m.p1Legs===m.p2Legs?'Unentschieden':esc(m[m.p1Legs>m.p2Legs?'p1':'p2'].name)+' gewinnt';
 const moment=last?(last.outcome==='bust'?'ÜBERWORFEN':last.outcome==='checkout'?(live.isFinished?'MATCH GEWONNEN':'LEG GEWONNEN'):last.score===180?'180 · MAXIMUM':last.score>=100?'HIGH SCORE · '+last.score:''):'';
 const decider=!live.isFinished && live.bestOf>1 && live.bestOf%2===1 && [live.p1Legs,live.p2Legs].every(n=>Number(n)===Math.floor(live.bestOf/2));
 return `<article class="club-tv-board${decider?' deciding-leg':''}" data-dg-board="${b}"><div class="club-tv-label">BOARD ${b} · ${live.isFinished?'BEENDET':dartTournamentCore.active(live)||d.preview?'LIVE':'BEREIT'} <span class="tv-distance">${decider?'Entscheidungsleg · ':''}${esc(describeDistance(live.bestOf||3))}</span></div>${recent&&recent.id!==live.id?`<div class="tv-moment">${winner(recent)} · ${recent.p1Legs}:${recent.p2Legs}</div>`:''}
 <div class="club-tv-players">${[1,2].map(i=>`<div data-player="${esc(live['p'+i].id)}" ${window.dartFx?.attrs(window.dartRewards?.avatar(live['p'+i].id))||''} data-frame="${window.dartRewards?.frame(live['p'+i].id)||'default'}" class="tv-player ${!live.isFinished&&who===i?'on-throw':''}${window.dartRewards?.avatar(live['p'+i].id)?' has-avatar':''}">${window.dartRewards?.figure(live['p'+i].id)||''}<div class="tv-turn">${live.isFinished?'ENDERGEBNIS':who===i?'● AM WURF':'WARTET'}</div><h3><span class="pname">${esc(live['p'+i].name)}</span>${window.dartRewards?.badge(live['p'+i].id)||''}${window.dartFx?.dart?.(window.dartRewards?.avatar(live['p'+i].id),'tv-dartic')||''}</h3>${window.dartFx?.title(window.dartRewards?.avatar(live['p'+i].id),'tv-title')||''}<strong>${d['p'+i]}</strong><p>${live['p'+i+'Legs']} Legs · AVG ${live['p'+i+'Darts']?(3*live['p'+i+'TotalScore']/live['p'+i+'Darts']).toFixed(1):'0.0'} · ${live['p'+i+'Darts']} Darts</p><div class="tv-checkout">${live.isFinished?'–':esc(dartCheckout(d['p'+i],who===i?3-d.darts:3,'double'))}</div></div>`).join('')}</div>
 ${live.isFinished?`<div class="tv-moment">${winner(live)} · ${live.p1Legs}:${live.p2Legs}</div>`:`<div class="tv-visit"><div class="tv-visit-head"><span>Aktuelle Aufnahme · ${esc(live['p'+who].name)}</span><b>${d.total} Punkte · ${d.darts}/3 Darts</b></div>${dartTiles(d.hits,d.darts,d.total)}</div>`}
 ${last?`<div class="tv-last"><div class="tv-visit-head"><span>Letzte Aufnahme · ${esc(live['p'+last.turn]?.name||'Spieler')}</span><b>${last.outcome==='bust'?'0 gewertet':last.score+' Punkte'}</b></div>${moment?`<div class="tv-moment">${moment}</div>`:''}${last.hits?.length?dartTiles(last.hits,last.darts,last.score,true):'<p>Summeneingabe · keine Einzelpfeile erfasst</p>'}</div>`:''}
 <p>${next?'Danach: '+esc(next.p1.name)+' gegen '+esc(next.p2.name):'Keine weitere Begegnung an diesem Board'}</p></article>`;
 }).join(''):'Noch kein Spielplan vorhanden.';
 if($('club-tv-boards').innerHTML!==html)$('club-tv-boards').innerHTML=html;window.dartGrowth?.tvExtras();window.dpRenderTV=renderTV;
}
window.dartRenderTV=renderTV;window.dartRenderRanking=()=>{try{renderRanking();}catch(_){}};
async function audit(){const id=activeMatch?.id;if(!id||!isMember){history.hidden=true;return;}history.hidden=false;try{const {data,error}=await supabaseClient.from('dart_club_audit').select('*').eq('match_id',id).order('revision',{ascending:false}).limit(30);if(error)throw error;if(activeMatch?.id!==id)return;$('club-audit').innerHTML=(data||[]).map(a=>`<p><strong>${a.kind==='correction'?'↩ Korrektur':'Wurf / Spielstand'}${a.reverted?' · korrigiert':''}</strong> · ${new Date(a.created_at).toLocaleTimeString('de-DE')} · ${esc(a.actor_player?name(a.actor_player):'Admin')}<br>${a.before_state.p1Score}:${a.before_state.p2Score} → ${a.after_state.p1Score}:${a.after_state.p2Score} · Legs ${a.after_state.p1Legs}:${a.after_state.p2Legs}${a.after_state.correction_reason?'<br>Grund: '+esc(a.after_state.correction_reason):''}</p>`).join('')||'Noch kein Verlauf vorhanden oder nur für beteiligte Spieler und Admins sichtbar.';}catch(e){$('club-audit').textContent='Verlauf konnte nicht geladen werden.';}}
async function mutate(fn){if(state.busy)return;state.busy=true;try{await fn();say('Gespeichert.');await load();}catch(e){say(e.message,true);alert(e.message);}finally{state.busy=false;}}
let preparedLobby=null;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-club]');if(!b)return;const a=b.dataset.club,id=b.dataset.id;
 if(a==='open-match'){openLiveScorer(id);return;}if(a==='photo-remove'){state.avatar='';state.profileDirty=true;$('club-photo-preview').hidden=true;return;}
 if(a==='drink-edit'){const d=state.drinks.find(x=>x.id===id);if(d){$('club-drink-id').value=d.id;$('club-drink-label').value=d.label;$('club-drink-price').value=(d.price_cents/100).toFixed(2);}return;}
 if(a==='drink-new'){$('club-drink-form').reset();$('club-drink-id').value='';return;}
 if(a==='prepare'){const l=state.lobbies.find(x=>x.id===id);if(!l||l.state!=='closed')return;selectedPlayers=state.entries.filter(x=>x.lobby_id===id).map(x=>String(x.player_id));preparedLobby=id;renderDatabaseSelection();switchView('setup');alert('Teilnehmer übernommen. Wähle Spielmodus und Boards, dann starte die Auslosung.');return;}
 if(['join','leave','lobby_close','lobby_open'].includes(a))await mutate(()=>call(a,{id}));
 if(a==='drink-toggle'){const d=state.drinks.find(x=>x.id===id);if(d)await mutate(()=>call('drink_save',{id:d.id,label:d.label,price_cents:d.price_cents,active:!d.active}));}
});
$('club-profile-form').addEventListener('input',()=>state.profileDirty=true);
$('club-photo').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024){say('Bitte JPG, PNG oder WebP bis 8 MB wählen.',true);return;}try{const img=await createImageBitmap(file),canvas=document.createElement('canvas');canvas.width=canvas.height=200;const ctx=canvas.getContext('2d'),side=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,200,200);img.close();state.avatar=canvas.toDataURL('image/jpeg',0.82);state.profileDirty=true;$('club-photo-preview').src=state.avatar;$('club-photo-preview').hidden=false;}catch(e){say('Dieses Bild konnte nicht verarbeitet werden.',true);}});
$('club-profile-form').onsubmit=e=>{e.preventDefault();mutate(async()=>{const p={name:$('club-name').value.trim(),nickname:$('club-nickname').value.trim()};if(state.avatar!==undefined)p.avatar=state.avatar;await call('profile_save',p);state.profileDirty=false;state.avatar=undefined;await fetchPlayersFromDb();});};
$('club-lobby-form').onsubmit=e=>{e.preventDefault();mutate(async()=>{await call('lobby_create',{title:$('club-lobby-title').value.trim()});e.target.reset();});};
$('club-drink-form').onsubmit=e=>{e.preventDefault();mutate(async()=>{await call('drink_save',{id:$('club-drink-id').value,label:$('club-drink-label').value.trim(),price_cents:Math.round(Number($('club-drink-price').value)*100)});e.target.reset();$('club-drink-id').value='';});};
$('club-season-form').onsubmit=e=>{e.preventDefault();mutate(async()=>{await call('season_save',{title:$('club-season-title').value.trim(),start_date:$('club-season-start').value,end_date:$('club-season-end').value});e.target.reset();});};
for(const id of ['club-period-type','club-month','club-season'])$(id).onchange=renderRanking;
const oldBar=window.renderBarInterface;window.renderBarInterface=function(){oldBar();$('club-menu-admin').hidden=!isAdmin;if(!isMember||!state.loaded)return;const body=$('barMembersTableBody'),drinks=state.drinks.filter(d=>d.active);body.innerHTML=clubDatabase.map(p=>{const permitted=isMember,tx=barTransactions.filter(t=>String(t.player_id)===String(p.id)),total=tx.filter(t=>t.status==='open').reduce((n,t)=>n+Number(t.amount||0),0);return `<tr><td>${esc(p.name)}</td><td colspan="2">${permitted?tx.filter(t=>t.status==='open').length+' offen':'–'}</td><td>${permitted?money(Math.round(total*100)):'Privat'}</td><td><select aria-label="Getränk für ${attr(p.name)}" data-club-drink-for="${attr(p.id)}">${drinks.map(d=>`<option value="${attr(d.id)}">${esc(d.label)} · ${money(d.price_cents)}</option>`).join('')}</select><button class="btn-sm btn-primary" data-club-book="${attr(p.id)}" ${drinks.length?'':'disabled'}>Hinzufügen</button></td></tr>`;}).join('');
 body.querySelectorAll('[data-club-book]').forEach(b=>b.onclick=async()=>{const id=b.dataset.clubBook,sel=[...body.querySelectorAll('[data-club-drink-for]')].find(s=>s.dataset.clubDrinkFor===id),d=state.drinks.find(d=>d.id===sel.value);if(!d||!confirm(`${d.label} für ${name(id)} buchen? (${money(d.price_cents)})`))return;b.disabled=true;try{await call('book_drink',{player_id:id,drink_id:d.id});const refreshed=await fetchBarTransactionsFromDb();{const msg=`${d.label} für ${name(id)} gebucht (${money(d.price_cents)}).`;if(refreshed&&window.dpBarToast)window.dpBarToast(msg);else alert(msg+(refreshed?'':' Die Anzeige konnte noch nicht aktualisiert werden. Bitte nicht erneut buchen.'));}}catch(e){alert(e.message);}finally{b.disabled=false;}});
 if(isAdmin){const log=$('barLogContainer');log.innerHTML=barTransactions.slice(0,50).map(t=>`<div class="debt-history"><span>${new Date(t.created_at).toLocaleString('de-DE')}</span><strong>${esc(t.player_name)}</strong><span>${esc(t.drink_label||(t.type==='bier'?'Bier':'Alkoholfrei'))} · ${money(Math.round(Number(t.amount)*100))} · ${esc(t.status==='open'?'Offen':'Bezahlt')}</span><button class="btn-sm btn-danger" data-club-delete="${attr(t.id)}">Löschen</button></div>`).join('');log.querySelectorAll('[data-club-delete]').forEach(b=>b.onclick=()=>deleteDrinkTransaction(b.dataset.clubDelete));}
};
const oldSwitch=window.switchView;window.switchView=function(phase){hub.style.display=phase==='club'?'block':'none';tv.style.display=phase==='tv'?'block':'none';const result=oldSwitch(['club','tv'].includes(phase)?'groups':phase);if(['club','tv'].includes(phase)){$('view-groups').style.display='none';document.querySelectorAll('.nav-tabs button').forEach(b=>b.classList.remove('active'));$('tab-'+phase).classList.add('active');}if(phase==='tv')renderTV();if(isMember)load();return result;};
const oldUI=window.updateAdminUI;window.updateAdminUI=function(){oldUI();renderAdminList();if(!isMember){state.lobbies=[];state.entries=[];state.drinks=[];state.results=[];state.seasons=[];state.loaded=false;state.profileDirty=false;state.avatar=undefined;$('club-profile-form').reset();}render();if(isMember)load();};
const oldFetch=window.fetchMatchesFromDb;window.fetchMatchesFromDb=async function(){await oldFetch();renderNext();renderTV();window.dartNotify?.inspectGames();};
const oldOpen=window.openLiveScorer;window.openLiveScorer=async function(id){await oldOpen(id);await audit();};
const oldSync=window.syncMatchToSupabase;window.syncMatchToSupabase=async function(){await oldSync();window.dartNotify?.inspectGames();audit().catch(()=>{});if(activeMatch?.isFinished)await load();};
const oldUndo=window.undoLastThrow;window.undoLastThrow=async function(){if(window.dartSubmitting)return;window.dartCorrection=true;window.dartSubmitting=true;try{return await oldUndo();}finally{window.dartCorrection=false;window.dartSubmitting=false;}};
const oldBuild=window.buildDynamicTournament;window.buildDynamicTournament=async function(){const before=tournamentMatches.map(m=>m.id).join('|'),lobby=preparedLobby;await oldBuild();if(lobby&&tournamentMatches.length&&tournamentMatches.map(m=>m.id).join('|')!==before){try{await call('lobby_started',{id:lobby});preparedLobby=null;await load();}catch(e){alert('Spielplan erstellt; Anmeldung konnte noch nicht als gestartet markiert werden: '+e.message);}}};
setInterval(()=>{if(!document.hidden){renderNext();renderTV();if(isMember)load();if(activeMatch)audit();}},10000);
/* 0.76: für Sprachbuchung – gleiche Server-Buchung wie die Tasten */
window.dpClub={drinks:()=>state.drinks.filter(d=>d.active),money,book:async(playerId,drinkId)=>{const r=await call('book_drink',{player_id:playerId,drink_id:drinkId});return r;},refresh:()=>fetchBarTransactionsFromDb()};
render();
})();

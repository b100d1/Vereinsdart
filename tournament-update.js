(()=>{
'use strict';
const $=id=>document.getElementById(id),esc=escapeHtml;
window.dartBoardHistory=[];let serverReady=false;
try{window.dartBoardHistory=JSON.parse(localStorage.getItem('dartpro.board-history.v1')||'[]');}catch(_){}
window.dartTournamentRefresh=async function(){const rows=[];try{for(let offset=0;;offset+=1000){const {data,error}=await publicClient.from('dart_board_history').select('*').order('run').order('player_id').range(offset,offset+999);if(error)throw error;rows.push(...data);if(data.length<1000)break;}window.dartBoardHistory=rows;serverReady=true;}catch(e){serverReady=false;}
};
function rememberLocal(){if(serverReady)return;const map=new Map(window.dartBoardHistory.map(h=>[h.run+':'+h.player_id,h]));for(const m of tournamentMatches){const run=dartTournamentCore.run(m.id);if(!run||/^gp_\d+_p2_/.test(m.id))continue;for(const p of [m.p1,m.p2]){const key=run+':'+p.id;if(!map.has(key))map.set(key,{run,player_id:p.id,board:m.board,config_id:m.id});}}const runs=[...new Set([...map.values()].map(h=>h.run))].sort().slice(-12);window.dartBoardHistory=[...map.values()].filter(h=>runs.includes(h.run));try{localStorage.setItem('dartpro.board-history.v1',JSON.stringify(window.dartBoardHistory));}catch(_){} }
window.dartResultStats=function(m,checkout){return `<div class="result-table-wrap"><table><thead><tr><th>Matchstatistik</th><th>${esc(m.p1.name)}</th><th>${esc(m.p2.name)}</th></tr></thead><tbody><tr><th>Legs</th><td>${m.p1Legs}</td><td>${m.p2Legs}</td></tr><tr><th>3-Dart-AVG</th><td>${m.p1Darts?(3*m.p1TotalScore/m.p1Darts).toFixed(1):'–'}</td><td>${m.p2Darts?(3*m.p2TotalScore/m.p2Darts).toFixed(1):'–'}</td></tr><tr><th>Darts</th><td>${m.p1Darts}</td><td>${m.p2Darts}</td></tr><tr><th>Punkte</th><td>${m.p1TotalScore}</td><td>${m.p2TotalScore}</td></tr></tbody></table><p>Checkout dieses Legs: <strong>${checkout}</strong> · Werte über das bisherige Match.</p></div>`;};
const overlay=$('liveScorerOverlay'),header=overlay.querySelector('.scorer-header');
const menu=document.createElement('details');menu.id='scorerOptions';menu.innerHTML='<summary>Optionen</summary><div id="scorerOptionsContent"></div>';header.insertBefore(menu,header.lastElementChild);
const content=$('scorerOptionsContent');
for(const node of overlay.querySelectorAll('#starterBox,.undo-bar,#club-history,#dg-prematch,#matchCorrection'))content.append(node);
const cameraActions=$('cameraBoard1')?.querySelector('.camera-actions');if(cameraActions)overlay.append(cameraActions);
const unlock=$('dartPinPanel');
function layout(){for(const node of overlay.querySelectorAll(':scope > #starterBox,:scope > .undo-bar,:scope > #club-history,:scope > #dg-prematch,:scope > #matchCorrection'))content.append(node);const open=overlay.style.display!=='none'&&!!activeMatch;document.body.classList.toggle('scoring-fixed',open);if(unlock)unlock.classList.toggle('unlocked',window.dartCanScore());}
new MutationObserver(layout).observe(overlay,{attributes:true,attributeFilter:['style','class'],childList:true});
const oldUI=window.updateScorerUI;window.updateScorerUI=function(...args){const r=oldUI(...args);layout();return r;};
const oldClose=window.closeLiveScorer;window.closeLiveScorer=function(...args){menu.open=false;const r=oldClose(...args);layout();return r;};
document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
const panel=document.createElement('section');panel.id='tournamentDeparture';panel.className='board-section';panel.innerHTML='<h3>Teilnehmer verlässt das Turnier</h3><p>Abgeschlossene Matches bleiben gewertet. Offene Begegnungen dieses Spielers entfallen. Die übrigen Paarungen werden ohne doppelte Spiele fortgeführt.</p><select id="departurePlayer" aria-label="Teilnehmer"></select><button id="departureButton" class="btn-sm btn-danger">Aus Turnier nehmen</button><p id="departureStatus" role="status"></p>';
$('boardsContainer').after(panel);let busy=false;
function renderDeparture(){
 const runs=[...new Set(tournamentMatches.map(m=>dartTournamentCore.run(m.id)).filter(Boolean))];
 panel.hidden=!isMember||!runs.length;const select=$('departurePlayer'),prior=select.value;select.replaceChildren();
 for(const run of runs){const games=tournamentMatches.filter(m=>dartTournamentCore.run(m.id)===run);if(!isAdmin&&games.some(m=>m.created_by!==window.dartAuth?.userId))continue;
 for(const h of window.dartBoardHistory.filter(h=>h.run===run&&!h.withdrawn_at)){const p=clubDatabase.find(p=>String(p.id)===String(h.player_id));if(!p)continue;const o=document.createElement('option');o.value=run+':'+p.id;o.textContent=p.name+' · Board '+h.board;select.append(o);}}
 if([...select.options].some(o=>o.value===prior))select.value=prior;panel.hidden=panel.hidden||!select.options.length;select.disabled=busy;$('departureButton').disabled=busy||!serverReady;if(!serverReady)$('departureStatus').textContent='Teilnehmer-Ausstieg benötigt noch die Server-Freischaltung. Auslosung und Scoring sind nutzbar.';
}
$('departureButton').onclick=async()=>{
 if(busy||!serverReady||!$('departurePlayer').value)return;const [run,pid]=$('departurePlayer').value.split(':'),player=clubDatabase.find(p=>String(p.id)===pid);if(!player)return;
 busy=true;renderDeparture();try{
 await fetchMatchesFromDb();const games=tournamentMatches.filter(m=>dartTournamentCore.run(m.id)===run),affected=games.filter(m=>[m.p1.id,m.p2.id].some(id=>String(id)===pid)),open=affected.filter(m=>!m.isFinished),partial=open.filter(m=>m.p1Darts+m.p2Darts>0);
 if(!confirm(`${player.name} aus diesem Turnier nehmen?\n\n${affected.length-open.length} abgeschlossene Spiele bleiben gewertet.\n${open.length} offene Partien entfallen.${partial.length?'\nACHTUNG: '+partial.length+' bereits begonnene Partie(n) werden ohne Matchwertung beendet.':''}\nAlle anderen Begegnungen und das Spielerprofil bleiben erhalten.`))return;
 const snapshot=games.map(m=>({id:m.id,revision:m.revision})).sort((a,b)=>a.id.localeCompare(b.id));
 const {data,error}=await supabaseClient.rpc('dart_withdraw_player',{p:{run,player_id:Number(pid),snapshot}});if(error||data?.error)throw Error(error?.message||data.error);
 if(activeMatch&&open.some(m=>m.id===activeMatch.id))closeLiveScorer();
 await fetchMatchesFromDb();$('departureStatus').textContent=`${player.name} ist ausgeschieden. ${data.removed} offene Begegnungen entfernt; fertige Spiele bleiben gewertet.`;
 }catch(e){$('departureStatus').textContent='Nicht geändert: '+e.message;}finally{busy=false;renderDeparture();}
};
const oldFetch=window.fetchMatchesFromDb;let fetching=null;
window.fetchMatchesFromDb=function(){if(fetching)return fetching;fetching=(async()=>{try{await window.dartTournamentRefresh();}catch(e){$('departureStatus').textContent='Teilnehmerstatus nicht verfügbar. Bitte Verbindung prüfen.';panel.hidden=true;throw e;}await oldFetch();rememberLocal();if(!tournamentMatches.length&&window.dartBoardHistory.some(h=>h.active===true&&h.run.startsWith('gp_'))){document.getElementById('tab-groups').disabled=false;renderBoardsOverview({},0);}
 if(activeMatch&&!tournamentMatches.some(m=>m.id===activeMatch.id)){closeLiveScorer();alert('Dieses Spiel wurde aus dem Turnier genommen. Bitte Spielplan prüfen.');}renderDeparture();})().finally(()=>fetching=null);return fetching;};
layout();renderDeparture();
})();

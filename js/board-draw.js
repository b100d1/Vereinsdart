/* Board draw -> round robin per board -> round robin per finishing position.
   Stable match IDs store phase, group, order, starting score and distance across devices. */
(function(){
'use strict';
const $=id=>document.getElementById(id), esc=v=>escapeHtml(v);
let busy=false,visiblePhase=0,lastRun='';
function info(id){const m=/^gp_(\d+)_p([12])_g(\d+)_s(\d+)_x(\d+)_bo(\d+)$/.exec(String(id));return m?{run:m[1],phase:+m[2],group:+m[3],slot:+m[4],start:+m[5],bestOf:+m[6]}:null;}
function lot(run,id){let h=2166136261;for(const c of `${run}:${id}`){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function standings(matches,players,run){
 const map=new Map(players.map(p=>[String(p.id),{p,played:0,points:0,won:0,lost:0,darts:0,score:0,lot:lot(run,p.id)}]));
 for(const m of matches){if(!m.isFinished)continue;const a=map.get(String(m.p1.id)),b=map.get(String(m.p2.id));if(!a||!b)throw Error('Teilnehmer fehlen in der Gruppe.');
  for(const [r,prefix,own,other] of [[a,'p1',+m.p1Legs,+m.p2Legs],[b,'p2',+m.p2Legs,+m.p1Legs]]){r.played++;r.points+=own>other?2:own===other?1:0;r.won+=own;r.lost+=other;r.darts+=Number(m[prefix+'Darts']||0);r.score+=Number(m[prefix+'TotalScore']||0);}
 }
 const rows=[...map.values()];rows.forEach(r=>{r.diff=r.won-r.lost;r.avg=r.darts?r.score/r.darts*3:0;});
 return rows.sort((a,b)=>b.points-a.points||b.diff-a.diff||b.won-a.won||b.avg-a.avg||a.lot-b.lot||String(a.p.id).localeCompare(String(b.p.id)));
}
function participants(matches){return [...new Map(matches.flatMap(m=>[m.p1,m.p2]).map(p=>[String(p.id),p])).values()];}
function state(matches=tournamentMatches){
 const tagged=matches.filter(m=>info(m.id));if(matches.length&&!tagged.length)return null;const activeRoster=(window.dartBoardHistory||[]).filter(h=>h.active===true&&h.run.startsWith('gp_'));if(!tagged.length&&!activeRoster.length)return null;
 const runs=[...new Set(tagged.length?tagged.map(m=>info(m.id).run):activeRoster.map(h=>h.run.slice(3)))].sort();const run=runs[runs.length-1];const all=tagged.filter(m=>info(m.id).run===run),first=all.filter(m=>info(m.id).phase===1),second=all.filter(m=>info(m.id).phase===2);
 const roster=(window.dartBoardHistory||[]).filter(h=>h.run==='gp_'+run);
 const boards=Math.max(1,...first.map(m=>info(m.id).group),...roster.map(h=>h.board));const groups=[];
 for(let g=1;g<=boards;g++){const games=first.filter(m=>info(m.id).group===g).sort((a,b)=>info(a.id).slot-info(b.id).slot);groups.push({group:g,board:g,games,rows:standings(games,[...new Map([...participants(games),...roster.filter(h=>h.board===g).map(h=>({...((typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(h.player_id)))||{id:h.player_id,name:'Spieler'}),withdrawn:!!h.withdrawn_at}))].map(p=>[String(p.id),p])).values()],run)});}
 const ready=first.every(m=>m.isFinished),eligible=groups.map(g=>({...g,rows:g.rows.filter(r=>!r.p.withdrawn)})),ranks=Math.max(...groups.map(g=>g.rows.length),...second.map(m=>info(m.id).group));const finals=[];
 for(let rank=1;rank<=ranks;rank++){const entrants=eligible.filter(g=>g.rows[rank-1]).map(g=>({p:g.rows[rank-1].p,source:g.group}));const games=second.filter(m=>info(m.id).group===rank).sort((a,b)=>info(a.id).slot-info(b.id).slot);finals.push({group:rank,board:(rank-1)%boards+1,entrants,games,rows:standings(games,second.length?participants(games):entrants.map(e=>e.p),run)});}
 return {run,all,first,second,boards,groups,finals,ready,config:info(first[0]?.id||roster[0]?.config_id)};
}
function rowsFor(players,board,group,phase,run,start,bestOf){return createRoundRobinPlan(players,1).map((m,i)=>({id:`gp_${run}_p${phase}_g${group}_s${i+1}_x${start}_bo${bestOf}`,board,p1_id:m.p1.id,p2_id:m.p2.id,p1Score:start,p2Score:start,p1Legs:0,p2Legs:0,p1Darts:0,p2Darts:0,p1TotalScore:0,p2TotalScore:0,turn:1,isFinished:false}));}
function finalRows(s){if(s.second.length)return s.second;if(!s.ready)throw Error('Zuerst alle Vorrundenspiele beenden.');return s.finals.flatMap(g=>rowsFor(g.entrants.map(e=>e.p),g.board,g.group,2,s.run,s.config.start,s.config.bestOf));}
function blocked(match,s){if(match.isFinished||dartTournamentCore.active(match))return false;
 const conflict=dartTournamentCore.conflict(match,s.all);
 if(conflict.board||conflict.player)return true;
 const meta=info(match.id);if(Number(match.board)!==poolBoard(meta,s))return false;return s.all.some(m=>{const x=info(m.id);return x.phase===meta.phase&&m.board===match.board&&!m.isFinished&&(x.group<meta.group||(x.group===meta.group&&x.slot<meta.slot));});}
function poolBoard(meta,s){return meta.phase===1?meta.group:(meta.group-1)%s.boards+1;}
window.dartPoolEngine={poolBoard,info,lot,standings,state,rowsFor,finalRows,blocked};
const oldCounter=window.updateCounter;
window.updateCounter=function(){oldCounter();if($('selectTournamentMode').value!=='boardPlacement')return;const n=selectedPlayers.length,b=Number($('selectBoards').value);$('btnStartManual').textContent='Boards auslosen & Vorrunde starten';$('btnStartManual').disabled=busy||!isMember||b<2||n<2*b;$('tournamentModeHint').textContent=`1. Zufällige Auslosung auf ${b} Boards. 2. Jeder gegen jeden innerhalb der Board-Gruppe. 3. Alle Ersten, alle Zweiten usw. spielen in eigenen Platzierungsgruppen. Mindestens 2 Boards und 2 Spieler pro Board; aktuell ${n} Spieler.`;};
const oldBuild=window.buildDynamicTournament;
window.buildDynamicTournament=async function(){
 if($('selectTournamentMode').value!=='boardPlacement')return oldBuild();if(busy)return;if(!isMember){triggerAdminLogin();return;}if(!$('selectBestOf').reportValidity())return;
 const players=[...new Set(selectedPlayers.map(String))].map(id=>clubDatabase.find(p=>String(p.id)===id)).filter(Boolean),boards=Number($('selectBoards').value);
 if(boards<2||boards>4||players.length<boards*2){alert('Bitte 2 bis 4 Boards und mindestens 2 Spieler pro Board auswählen.');return;}
 busy=true;updateCounter();
 try{
  const previous=await supabaseClient.from('matches').select('id');if(previous.error)throw previous.error;
  if(previous.data?.length&&!confirm('Boards neu auslosen? Der bestehende Spielplan wird durch das neue Turnier ersetzt.'))return;
  await window.dartTournamentRefresh();const buckets=dartTournamentCore.allocate(players,boards,window.dartBoardHistory);
  const run=String(Date.now())+String(Math.floor(Math.random()*1000000)).padStart(6,'0'),start=getSelectedStartScore(),bo=getMatchDistance();
  const rows=buckets.flatMap((ps,i)=>rowsFor(ps,i+1,i+1,1,run,start,bo));const inserted=await supabaseClient.from('matches').insert(rows);if(inserted.error)throw inserted.error;
  if(previous.data?.length){const removed=await supabaseClient.from('matches').delete().in('id',previous.data.map(m=>m.id));if(removed.error)throw Error('Neuer Spielplan ist gespeichert, der alte konnte nicht entfernt werden. Bitte kein weiteres Turnier starten.');}
  visiblePhase=1;switchView('groups');await fetchMatchesFromDb();
 }catch(e){alert('Auslosung konnte nicht abgeschlossen werden: '+e.message);}finally{busy=false;updateCounter();}
};
window.startPlacementRound=async function(){
 if(busy)return;if(!isMember){triggerAdminLogin();return;}busy=true;
 try{
  const r=await supabaseClient.from('matches').select('*');if(r.error)throw r.error;
  const fresh=(r.data||[]).map(m=>({...m,p1:clubDatabase.find(p=>String(p.id)===String(m.p1_id))||{id:m.p1_id,name:'Spieler'},p2:clubDatabase.find(p=>String(p.id)===String(m.p2_id))||{id:m.p2_id,name:'Spieler'}}));
  const s=state(fresh);if(!s)throw Error('Kein Gruppenturnier gefunden.');if(s.second.length){visiblePhase=2;await fetchMatchesFromDb();return;}
  const rows=finalRows(s);if(!confirm('Vorrunde abschließen und Platzierungsgruppen starten? Die Zuordnung folgt den angezeigten Tabellenplätzen.'))return;
  const result=await supabaseClient.from('matches').insert(rows);
  if(result.error&&result.error.code!=='23505')throw result.error;
  // Stable IDs make simultaneous clicks from different devices conflict rather than duplicate matches.
  visiblePhase=2;await fetchMatchesFromDb();
 }catch(e){alert('Platzierungsrunde konnte nicht gestartet werden: '+e.message);}finally{busy=false;render();}
};
function table(rows){return `<div class="gp-table-wrap"><table class="gp-table"><thead><tr><th>#</th><th>Spieler</th><th title="Abgeschlossene Spiele">Sp</th><th>Pkt</th><th>Legs</th><th>±</th><th>AVG</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><span class="gp-rank gp-rank-${Math.min(i+1,4)}">${i+1}</span></td><td>${esc(r.p.name)}${window.dartRewards?.badge(r.p.id)||''}${r.p.withdrawn?' · ausgeschieden':''}</td><td>${r.played}</td><td><strong>${r.points}</strong></td><td>${r.won}:${r.lost}</td><td>${r.diff>0?'+':''}${r.diff}</td><td>${r.avg.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>`;}
function card(g,s,phase){const done=g.games.filter(m=>m.isFinished).length;const upcoming=dartTournamentCore.next(g.games),title=phase===1?`Gruppe ${g.group} · Board ${g.board}`:`${g.group}. Plätze`,subtitle=phase===1?`${g.rows.length} ausgeloste Spieler`:`Board ${g.board} · ${g.entrants.map(e=>'aus Board '+e.source).join(', ')}`;
 return `<article class="gp-card"><div class="gp-card-head"><div><div class="eyebrow">${phase===1?'VORRUNDE':'PLATZIERUNGSGRUPPE'}</div><h4>${title}</h4><p>${subtitle}</p></div><span class="gp-count">${done}/${g.games.length}</span></div>${upcoming&&!blocked(upcoming,s)?dartBoardLive(upcoming):g.games.length&&done===g.games.length?dartBoardLive(g.games[g.games.length-1]):''}${!g.games.length?'<p class="gp-note">Nur ein Teilnehmer auf diesem Platz.</p>'+table(g.rows):`<div class="gp-next"><span>${upcoming?(dartTournamentCore.active(upcoming)?'Läuft an Board '+upcoming.board:blocked(upcoming,s)?'Wartet · Board '+upcoming.board:'Nächstes Spiel · Board '+upcoming.board):'Gruppe abgeschlossen'}</span><strong>${upcoming?esc(upcoming.p1.name)+(window.dartRewards?.badge(upcoming.p1.id)||'')+' <em>gegen</em> '+esc(upcoming.p2.name)+(window.dartRewards?.badge(upcoming.p2.id)||''):'Platz 1: '+esc(g.rows[0]?.p.name||'–')}</strong>${upcoming?`<button class="btn-sm btn-primary" data-gp-match="${esc(upcoming.id)}" ${blocked(upcoming,s)?'disabled':''}>${isMember?'Spiel öffnen':'Live ansehen'}</button>`:''}</div>${table(g.rows)}<details class="gp-games"><summary>Alle ${g.games.length} Begegnungen anzeigen</summary>${g.games.map(m=>`<button class="gp-match" data-gp-match="${esc(m.id)}" ${blocked(m,s)?'disabled':''}><span>${esc(m.p1.name)}<small>${esc(m.p2.name)}</small></span><strong>${m.p1Legs}:${m.p2Legs}</strong><span class="gp-match-state">${m.isFinished?(isAdmin?'Beendet · Korrigieren':'Beendet'):dartTournamentCore.active(m)?'Live · Board '+m.board:blocked(m,s)?'Wartet · Board '+m.board:'Offen · Board '+m.board}</span></button>`).join('')}</details>`}</article>`;
}
function render(){
 const s=state();if(!s)return false;
 if(lastRun!==s.run){lastRun=s.run;visiblePhase=s.second.length?2:1;}if(!visiblePhase)visiblePhase=s.second.length?2:1;
 const finalActive=!!s.second.length,done=s.first.filter(m=>m.isFinished).length;const box=$('liveEvaluationBox');if(box)box.hidden=true;
 const container=$('boardsContainer');container.classList.add('gp-layout');
 container.innerHTML=`<section class="gp-overview"><div class="gp-phases"><button data-gp-phase="1" class="${visiblePhase===1?'selected':''}" aria-pressed="${visiblePhase===1}"><strong>Vorrunde<small>${done}/${s.first.length} Begegnungen beendet</small></strong></button><button data-gp-phase="2" class="${visiblePhase===2?'selected':''}" aria-pressed="${visiblePhase===2}"><strong>Platzierung<small>${finalActive?s.second.filter(m=>m.isFinished).length+'/'+s.second.length+' Begegnungen beendet':s.ready?'Bereit zum Start':'Vorschau der nächsten Phase'}</small></strong></button></div><div class="gp-progress" role="progressbar" aria-label="Vorrundenfortschritt" aria-valuemin="0" aria-valuemax="${s.first.length}" aria-valuenow="${done}"><i style="width:${s.first.length?done/s.first.length*100:100}%"></i></div><p class="gp-note">${finalActive?(s.second.every(m=>m.isFinished)?'Turnier abgeschlossen. Die Abschlusstabellen zeigen die Sieger jeder Platzierungsgruppe.':'Die Platzierungsrunde läuft. Die Vorrundentabelle ist unter „Vorrunde“ verfügbar.'):s.ready?'Vorrunde beendet. Die Platzierungsgruppen sind bereit.':'Jedes Board spielt seine Gruppe unabhängig zu Ende. Danach treffen gleiche Tabellenplätze aufeinander.'}</p>${s.ready&&!finalActive?`<button class="btn-block btn-primary" id="gp-start-finals" ${!isMember||busy?'disabled':''}>${isMember?'Platzierungsrunde starten':'Warten auf Turnierstart'}</button>`:''}</section>`;
 if(visiblePhase===1){container.innerHTML+=`<div class="gp-grid">${s.groups.map(g=>card(g,s,1)).join('')}</div>`;}
 else if(finalActive){container.innerHTML+=`<div class="gp-grid">${s.finals.map(g=>card(g,s,2)).join('')}</div>`;}
 else{container.innerHTML+=`<div class="gp-grid">${s.finals.map(g=>`<article class="gp-card gp-preview"><div class="eyebrow">${s.ready?'ZUORDNUNG STEHT FEST':'VORLÄUFIGE ZUORDNUNG'}</div><h4>Alle ${g.group}. Plätze</h4><p>Spielen an Board ${g.board} · jeder gegen jeden</p>${g.entrants.map(e=>`<div class="gp-entrant"><span class="gp-rank gp-rank-${Math.min(g.group,4)}">${g.group}</span><div><strong>${esc(e.p.name)}</strong><small>Platz ${g.group} aus Board ${e.source}</small></div></div>`).join('')}${g.entrants.length<2?'<p class="gp-note">Ein Teilnehmer – kein Spiel erforderlich.</p>':''}</article>`).join('')}</div>`;}
 container.innerHTML+='<p class="gp-rules">Tabellenwertung: Sieg 2 Punkte · Unentschieden 1 Punkt · Niederlage 0. Bei Gleichstand: Leg-Differenz → gewonnene Legs → Gruppen-AVG → feste Losreihenfolge. Nur abgeschlossene Spiele zählen. Weitere Platzierungsgruppen nutzen die Boards nacheinander.</p>';
 container.querySelectorAll('[data-gp-phase]').forEach(b=>b.onclick=()=>{visiblePhase=Number(b.dataset.gpPhase);render();});
 container.querySelectorAll('[data-gp-match]').forEach(b=>b.onclick=()=>openLiveScorer(b.dataset.gpMatch));const start=$('gp-start-finals');if(start)start.onclick=startPlacementRound;return true;
}
const oldRender=window.renderBoardsOverview;
window.renderBoardsOverview=function(...args){if(render())return;$('boardsContainer').classList.remove('gp-layout');if($('liveEvaluationBox'))$('liveEvaluationBox').hidden=false;return oldRender(...args);};
const oldEval=window.renderLiveEvaluation;
window.renderLiveEvaluation=function(...args){if(render())return;if($('liveEvaluationBox'))$('liveEvaluationBox').hidden=false;return oldEval(...args);};
const oldOpen=window.openLiveScorer;
window.openLiveScorer=async function(id){const meta=info(id);if(meta){const s=state(),m=tournamentMatches.find(m=>m.id===id);if(!s||!m)return;if(blocked(m,s)){alert('Bitte zuerst das vorherige Spiel an diesem Board beenden.');return;}}await oldOpen(id);if(meta&&activeMatch)activeMatch.startScore=meta.start;};
updateCounter();
})();

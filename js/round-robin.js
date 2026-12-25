// v8.4: Global round robin; metadata lives in match IDs for schema compatibility.
(function(){
  function roundInfo(id){
    const m=/^rr_(\d+)_r(\d+)_s(\d+)_b(\d+)(?:_bo\d+)?$/.exec(String(id));
    return m ? {run:m[1],round:Number(m[2]),slot:Number(m[3]),board:Number(m[4])} : null;
  }
  window.createRoundRobinPlan=function(players,boardCount){
    if(players.length<2) return [];
    if(!Number.isInteger(boardCount)||boardCount<1) throw new Error('Ungültige Board-Anzahl');
    const ring=players.slice(), plan=[];
    if(ring.length%2) ring.push(null);
    let slot=0;
    for(let round=1;round<ring.length;round++){
      const pairs=[];
      for(let i=0;i<ring.length/2;i++){
        let a=ring[i],b=ring[ring.length-1-i];
        if(a!==null&&b!==null){ if((round+i)%2===0) [a,b]=[b,a]; pairs.push([a,b]); }
      }
      for(let start=0;start<pairs.length;start+=boardCount){
        slot++;
        pairs.slice(start,start+boardCount).forEach(([p1,p2],i)=>plan.push({p1,p2,round,slot,board:i+1}));
      }
      ring.splice(1,0,ring.pop());
    }
    return plan;
  };
  const oldCounter=window.updateCounter;
  window.updateCounter=function(){
    oldCounter();
    const n=selectedPlayers.length, rr=document.getElementById('selectTournamentMode').value==='roundRobin';
    const hint=document.getElementById('tournamentModeHint');
    hint.textContent=rr ? `Alle spielen einmal gegeneinander: ${n*(n-1)/2} Begegnungen, ${Math.max(0,n-1)} pro Spieler. ${n%2?'Pro Runde hat ein Spieler spielfrei. ':''}Nächster Durchgang startet, sobald alle Spiele des vorherigen beendet sind.` : 'Jeder spielt nur gegen die Teilnehmer seiner Board-Gruppe.';
    document.getElementById('btnStartManual').textContent=rr?'➔ Jeder gegen jeden starten':'➔ Spieler auf Boards aufteilen';
  };
  const oldBuild=window.buildDynamicTournament;
  let creating=false;
  window.buildDynamicTournament=async function(){
    if(creating)return;
    if(!document.getElementById('selectBestOf').reportValidity())return;
    if(!isMember){alert('Bitte zuerst anmelden.');return;}
    creating=true;
    const btn=document.getElementById('btnStartManual'); btn.disabled=true;
    try{
      if(document.getElementById('selectTournamentMode').value!=='roundRobin'){await oldBuild();return;}
      const players=[...new Set(selectedPlayers.map(String))].map(id=>clubDatabase.find(p=>String(p.id)===id)).filter(Boolean);
      if(players.length<2){alert('Bitte mindestens 2 Spieler auswählen.');return;}
      const boards=Number(document.getElementById('selectBoards').value);
      const plan=createRoundRobinPlan(players,boards), stamp=Date.now(),startScore=getSelectedStartScore();
      const rows=plan.map(m=>({id:`rr_${stamp}_r${m.round}_s${m.slot}_b${m.board}_bo${getMatchDistance()}`,board:m.board,p1_id:m.p1.id,p2_id:m.p2.id,p1Score:startScore,p2Score:startScore,p1Legs:0,p2Legs:0,p1Darts:0,p2Darts:0,p1TotalScore:0,p2TotalScore:0,turn:1,isFinished:false}));
      // Read before replacing, insert first so a failed insert preserves the old schedule.
      const previous=await supabaseClient.from('matches').select('id');
      if(previous.error)throw previous.error;
      const ids=(previous.data||[]).map(m=>m.id);
      if(ids.length&&!confirm(`Neuen Spielplan mit ${rows.length} Begegnungen erstellen? Die ${ids.length} bisherigen Begegnungen werden ersetzt.`))return;
      const inserted=await supabaseClient.from('matches').insert(rows);
      if(inserted.error)throw inserted.error;
      if(ids.length){
        const deleted=await supabaseClient.from('matches').delete().in('id',ids);
        if(deleted.error){alert('Neuer Spielplan gespeichert, alte Begegnungen konnten nicht entfernt werden. Bitte kein weiteres Turnier starten: '+deleted.error.message);}
      }
      switchView('groups'); await fetchMatchesFromDb(); renderLiveEvaluation();
    }catch(e){alert('Spielplan konnte nicht erstellt werden: '+(e.message||e));}
    finally{creating=false;updateCounter();}
  };
  const oldRender=window.renderBoardsOverview;
  window.renderBoardsOverview=function(allocation,boards){
    tournamentMatches.sort((a,b)=>(roundInfo(a.id)?.slot||0)-(roundInfo(b.id)?.slot||0)||a.board-b.board);
    oldRender(allocation,boards);
    document.querySelectorAll('[id^="board-matches-"] button').forEach(btn=>{
      const id=btn.dataset.liveMatchId;
      const info=roundInfo(id); if(!info)return;
      const match=tournamentMatches.find(m=>m.id===id);
      const blocked=!match.isFinished&&!dartTournamentCore.active(match)&&Number(match.board)===info.board&&tournamentMatches.some(m=>{const other=roundInfo(m.id);return other&&other.run===info.run&&other.slot<info.slot&&!m.isFinished;});
      const label=document.createElement('div');label.className='mode-pill';label.style.marginBottom='6px';
      label.textContent=`Jeder gegen jeden · Runde ${info.round} · Durchgang ${info.slot}`;
      btn.closest('.match-row').previousElementSibling.before(label);
      if(blocked){btn.disabled=true;btn.textContent='Wartet';btn.title='Vorherigen Durchgang zuerst beenden';}
    });
  };
  const oldOpen=window.openLiveScorer;
  window.openLiveScorer=async function(id){
    const info=roundInfo(id),match=tournamentMatches.find(m=>m.id===id);
    if(info&&Number(match?.board)===info.board&&!match?.isFinished&&!dartTournamentCore.active(match)&&tournamentMatches.some(m=>{const other=roundInfo(m.id);return other&&other.run===info.run&&other.slot<info.slot&&!m.isFinished;})){
      alert('Bitte zuerst alle Spiele des vorherigen Durchgangs beenden.');return;
    }
    return oldOpen(id);
  };
  updateCounter();
})();

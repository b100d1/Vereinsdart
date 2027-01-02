/* DartPro 2026-09-23: shared match rules, independent of UI and storage. */
window.dartRules=(()=>{
 const hits=[0,25,50];for(let i=1;i<=20;i++)hits.push(i,2*i,3*i);
 const sums=[new Set([0])];for(let d=1;d<=3;d++)sums.push(new Set([...sums[d-1]].flatMap(a=>hits.map(b=>a+b))));
 const doubles=[50,...Array.from({length:20},(_,i)=>2*(i+1))];
 function possible(value,darts,double=false){return Number.isInteger(value)&&Number.isInteger(darts)&&darts>=1&&darts<=3&&(double?doubles.some(d=>sums[darts-1].has(value-d)):sums[darts].has(value));}
 function apply(m,v){
  const n=JSON.parse(JSON.stringify(m)),who=Number(m.turn),p='p'+who,rest=Number(m[p+'Score']);
  if(!possible(v.score,v.darts))throw Error('Diese Punktzahl ist mit dieser Dart-Anzahl nicht möglich.');
  if(v.score===rest&&v.double&&!possible(v.score,v.darts,true))throw Error('Dieser Double-Out-Checkout ist nicht möglich.');
  const bust=v.score>rest||rest-v.score===1||(v.score===rest&&!v.double),checkout=!bust&&v.score===rest;
  if(!bust&&!checkout&&v.darts!==3)throw Error('Eine normale Aufnahme besteht aus drei Darts.');
  n[p+'Darts']+=checkout?v.darts:3;
  if(!bust){n[p+'Score']-=v.score;n[p+'TotalScore']+=v.score;}
  if(checkout){
   n[p+'Legs']++;const legs=n.p1Legs+n.p2Legs,bestOf=n.bestOf||3;
   n.isFinished=n[p+'Legs']>=Math.floor(bestOf/2)+1||legs>=bestOf;
   if(!n.isFinished){n.p1Score=n.p2Score=n.startScore;n.turn=1+((n.firstStarter-1+legs)%2);}
  }else n.turn=3-who;
  n.live_visit=null;return {match:n,bust,checkout};
 }
 return {possible,apply};
})();

    const supabaseUrl = 'https://lhqvvajuzzbtepfzwsqm.supabase.co';
    const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxocXZ2YWp1enpidGVwZnp3c3FtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MjMxNzUsImV4cCI6MjA5NzE5OTE3NX0.HeE8XjPqL94WVqJwsL7WkZDP-xZOyZW20A5I1NUIwXg';
    const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

    const publicClient = supabase.createClient(supabaseUrl, supabaseKey, {
        auth: {persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'dartpro-public-reader'}
    });
    const PUBLIC_PLAYER_FIELDS = 'id,name,nickname,avatar,avg,games_played,games_won,legs_won,legs_lost,total_darts,total_score'; 
    let isAdmin = false;
    let isMember = false;
    window.dartCanScore=()=>isAdmin;

    let clubDatabase = [];
    let selectedPlayers = [];
    let tournamentMatches = [];
    let activeMatch = null;
    let barTransactions = [];

    let playerInputPreferences = {};
    let manualInputBuffer = ""; 
    let singleDartsThrown = []; 
    let currentSelectedMultiplier = 1;

    function getCheckoutSuggestion(score) { if (score > 170 || score < 2) return ""; const bogeys = [159, 162, 163, 165, 166, 168, 169]; if (bogeys.includes(score)) return "Kein Checkout"; if (score === 50) return "D-Bullseye"; if (score <= 40 && score % 2 === 0) return "D" + (score / 2); if (score < 40 && score % 2 !== 0) return "S1 + D" + ((score - 1) / 2); const coMap = {41:"S9 D16",42:"S10 D16",43:"S11 D16",44:"S12 D16",45:"S13 D16",46:"S14 D16",47:"S15 D16",48:"S16 D16",49:"S17 D16",50:"DBull",51:"S19 D16",52:"S20 D16",53:"S13 D20",54:"S14 D20",55:"S15 D20",56:"S16 D20",57:"S17 D20",58:"S18 D20",59:"S19 D20",60:"S20 D20",61:"T15 D8",62:"T10 D16",63:"T13 D12",64:"T16 D8",65:"T19 D4",66:"T14 D12",67:"T17 D8",68:"T16 D10",69:"T15 D12",70:"T10 D20",71:"T13 D16",72:"T16 D12",73:"T19 D8",74:"T14 D16",75:"T17 D12",76:"T20 D8",77:"T19 D10",78:"T18 D12",79:"T13 D20",80:"T20 D10",81:"T15 D18",82:"T14 D20",83:"T17 D16",84:"T20 D12",85:"T15 D20",86:"T18 D16",87:"T17 D18",88:"T16 D20",89:"T19 D16",90:"T20 D15",91:"T17 D20",92:"T20 D16",93:"T19 D18",94:"T18 D20",95:"T19 D19",96:"T20 D18",97:"T19 D20",98:"T20 D19",99:"T19 S10 D16",100:"T20 D20",101:"T20 S1 D20",102:"T20 S2 D20",103:"T20 S3 D20",104:"T20 S4 D20",105:"T20 S5 D20",106:"T20 S6 D20",107:"T19 S10 D20",108:"T20 S8 D20",109:"T19 S12 D20",110:"T20 S10 D20",111:"T20 S11 D20",112:"T20 S12 D20",113:"T20 S13 D20",114:"T20 S14 D20",115:"T20 S15 D20",116:"T20 S16 D20",117:"T20 S17 D20",118:"T20 S18 D20",119:"T19 T10 D16",120:"T20 S20 D20",121:"T20 T11 D14",122:"T18 T16 D10",123:"T19 T16 D9",124:"T20 T16 D8",125:"T20 T15 D10",126:"T19 T13 D15",127:"T20 T17 D8",128:"T18 T14 D16",129:"T19 T16 D12",130:"T20 T10 D20",131:"T20 T13 D16",132:"T20 T16 D12",133:"T20 T17 D11",134:"T20 T14 D16",135:"T20 T17 D12",136:"T20 T20 D8",137:"T19 T16 D16",138:"T20 T18 D12",139:"T19 T14 D20",140:"T20 T20 D10",141:"T20 T15 D18",142:"T20 T14 D20",143:"T20 T17 D16",144:"T20 T20 D12",145:"T20 T15 D20",146:"T20 T18 D16",147:"T19 T18 D18",148:"T20 T16 D20",149:"T20 T19 D16",150:"T20 T20 D15",151:"T20 T17 D20",152:"T20 T20 D16",153:"T20 T19 D18",154:"T20 T18 D20",155:"T20 T19 D19",156:"T20 T20 D18",157:"T20 T19 D20",158:"T20 T20 D19",160:"T20 T20 D20",161:"T20 T17 DBull",164:"T20 T18 DBull",167:"T20 T19 DBull",170:"T20 T20 DBull"}; return coMap[score] || ""; }
    
    function triggerAdminLogin() { document.getElementById('dartAuthDialog').showModal(); }
    
    function updateAdminUI() { const badge = document.getElementById('adminBadge'); const toggleBtn = document.getElementById('btnAdminToggle'); const cancelBtn = document.getElementById('btnCancelTournament'); if (isAdmin) { badge.innerText = "🔓 Admin-Modus aktiv"; badge.style.color = "#00adb5"; toggleBtn.innerText = "Abmelden"; document.getElementById('tab-admin').disabled = false; document.getElementById('tab-setup').disabled = false; if (tournamentMatches.length > 0) cancelBtn.style.display = 'block'; } else { badge.innerText = "🔒 Spieler-Modus (Lesezugriff)"; badge.style.color = "#ff2e63"; toggleBtn.innerText = "Admin Login"; document.getElementById('tab-admin').disabled = false; document.getElementById('tab-setup').disabled = true; cancelBtn.style.display = 'none'; } renderBarInterface(); }

    async function fetchPlayersFromDb() {
        await fetchRegisteredDirectory();
        const epoch = window.dartAuth?.epoch;
        const { data, error } = await (isAdmin ? supabaseClient : publicClient).from('players').select(isAdmin ? '*' : PUBLIC_PLAYER_FIELDS);
        if(epoch !== window.dartAuth?.epoch) return;
        if (error) { document.getElementById('globalStatus').innerText = "❌ Fehler beim Laden der DB!"; return; }
        document.getElementById('globalStatus').innerText = "🟢 Daten geladen";
        if (data) {
            clubDatabase = data.map(p => ({
                ...p, phone: p.phone || '', email: p.email || '', games_played: p.games_played || 0, games_won: p.games_won || 0, legs_won: p.legs_won || 0, legs_lost: p.legs_lost || 0, total_darts: p.total_darts || 0, total_score: p.total_score || 0, avg: p.total_darts > 0 ? (p.total_score / p.total_darts) * 3 : (p.avg ?? 0)
            }));
        }
        sanitizeAvatars(); renderAdminList(); renderDatabaseSelection(); renderGlobalStatsTable();
        await fetchBarTransactionsFromDb();
        await fetchMatchesFromDb();
    }

    let barFetchSequence=0;
    window.dartBarState={loaded:false,error:''};
    async function fetchBarTransactionsFromDb() {
        const ticket=++barFetchSequence,epoch=window.dartAuth?.epoch,admin=isAdmin;
        const current=()=>ticket===barFetchSequence&&epoch===window.dartAuth?.epoch&&admin===isAdmin;
        if(!isMember){barTransactions=[];window.dartBarState={loaded:false,error:''};renderBarInterface();return false;}
        try{
            let rows=[];
            if(admin){
                for(let offset=0;;offset+=500){
                    const result=await supabaseClient.from('bar_log').select('*').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);
                    if(result.error)throw result.error;
                    rows.push(...(result.data||[]));
                    if((result.data||[]).length<500)break;
                }
            }else{
                if(!window.dartMemberCall)throw Error('Konto wird noch geladen.');
                const result=await window.dartMemberCall('bar');
                rows=result.rows||[];
            }
            if(!current()||!isMember)return false;
            barTransactions=rows;window.dartBarState={loaded:true,error:''};window.dartNotify?.inspectBar(rows);renderBarInterface();return true;
        }catch(error){
            if(!current()||!isMember)return false;
            window.dartBarState.error='Getränke konnten nicht aktualisiert werden. Bitte erneut laden.';
            document.getElementById('globalStatus').textContent=window.dartBarState.error;
            renderBarInterface();return false;
        }
    }

    function initLiveSync() {
        supabaseClient
            .channel('schema-db-changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => { fetchPlayersFromDb(); })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bar_log' }, () => { fetchBarTransactionsFromDb(); })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, (payload) => {
                fetchMatchesFromDb().then(() => {
                    if (activeMatch && !window.dartSubmitting && !singleDartsThrown.length && payload.new && payload.new.id === activeMatch.id) {
                        let updatedMatch = tournamentMatches.find(m => m.id === activeMatch.id);
                        if (updatedMatch) { updatedMatch.bestOf = updatedMatch.bestOf || activeMatch.bestOf; updatedMatch.startScore = activeMatch.startScore; activeMatch = updatedMatch; updateScorerUI(activeMatch); }
                    }
                });
            })
            .subscribe();
    }

    async function addDrink(playerId, type) {
        const p = clubDatabase.find(x => x.id === playerId);
        if(!p) return;
        if(confirm(`1x ${type.toUpperCase()} für ${p.name} auf den Deckel schreiben?`)) {
            await supabaseClient.from('bar_log').insert([{ player_id: playerId, player_name: p.name, type: type, amount: 1.00, status: 'open' }]);
        }
    }

    async function settleDrinks(playerId, paymentMethod) {
        if(!isAdmin) { alert("Nur Admins dürfen Zahlungen quittieren!"); return; }
        const p = clubDatabase.find(x => x.id === playerId);
        if(!p) return;
        if(confirm(`Möchtest du alle offenen Beträge von ${p.name} als '${paymentMethod.toUpperCase()}' markieren?`)) {
            await supabaseClient.from('bar_log').update({ status: paymentMethod }).eq('player_id', playerId).eq('status', 'open');
        }
    }

    function renderBarInterface() {
        const tbody = document.getElementById('barMembersTableBody');
        const summaryContainer = document.getElementById('barOpenDebtsSummary');
        const logContainer = document.getElementById('barLogContainer');
        if(!tbody) return;
        tbody.innerHTML = "";
        let globalUnpaidList = {};

        clubDatabase.forEach(p => {
            const canReadBalance=isMember;
            let userTrans = barTransactions.filter(t => t.player_id === p.id);
            let biers = userTrans.filter(t => t.type === 'bier' && t.status !== 'storno').length;
            let antis = userTrans.filter(t => t.type === 'anti' && t.status !== 'storno').length;
            let openCost = userTrans.filter(t => t.status === 'open').length * 1.00;

            if(openCost > 0) { globalUnpaidList[p.name] = openCost; }

            let actionHtml = `<div style="display:flex; gap:4px; justify-content: flex-end;"><button class="btn-sm btn-drink-beer" onclick="addDrink(${p.id}, 'bier')">+🍺 Bier</button><button class="btn-sm btn-drink-anti" onclick="addDrink(${p.id}, 'anti')">+🥤 Anti</button></div>`;
            if(isAdmin && openCost > 0) {
                actionHtml += `<div style="display:flex; gap:4px; margin-top:4px; justify-content: flex-end;"><button class="btn-sm" style="background:#28a745; color:white;" onclick="settleDrinks(${p.id}, 'paid')">Bar erhalten</button><button class="btn-sm" style="background:#0070ba; color:white;" onclick="settleDrinks(${p.id}, 'paypal')">PayPal erhalten</button></div>`;
            }

            tbody.innerHTML += `<tr><td><div style="display:flex; align-items:center; gap:6px;"><img src="${escapeAttr(p.avatar)}" class="avatar-table" style="width:24px; height:24px;"><div><strong>${escapeHtml(p.name)}</strong></div></div></td><td style="text-align:center; font-weight:bold; color:#f9d56e;">${canReadBalance?biers:'–'}</td><td style="text-align:center; font-weight:bold; color:#4ca1a3;">${canReadBalance?antis:'–'}</td><td style="text-align:center;"><span class="drink-badge ${openCost > 0 ? 'badge-open' : 'badge-paid'}">${canReadBalance?openCost.toFixed(2)+' €':'Privat'}</span></td><td>${actionHtml}</td></tr>`;
        });

        let unpaidNames = Object.keys(globalUnpaidList);
        if(unpaidNames.length > 0) {
            let summaryHtml = "<ul style='margin:5px 0; padding-left:20px; color:#ff2e63; font-weight:bold;'>";
            unpaidNames.forEach(name => { summaryHtml += `<li>${escapeHtml(name)}: ${globalUnpaidList[name].toFixed(2)} € offen</li>`; });
            summaryHtml += "</ul>";
            summaryContainer.innerHTML = summaryHtml;
        } else {
            summaryContainer.innerHTML = "🎉 Alle Beträge für heute wurden beglichen! Saubere Arbeit.";
        }

        if(barTransactions.length === 0) {
            logContainer.innerHTML = "Keine Buchungen vorhanden.";
        } else {
            logContainer.innerHTML = barTransactions.slice(0, 30).map(t => {
                let dateObj = new Date(t.created_at);
                let timeStr = dateObj.toLocaleTimeString('de-DE', {hour: '2-digit', minute:'2-digit'});
                let dateStr = dateObj.toLocaleDateString('de-DE', {day: '2-digit', month:'2-digit'});
                let statusBadge = `<span class="drink-badge badge-open">Offen</span>`;
                if(t.status === 'paid') statusBadge = `<span class="drink-badge badge-paid">Bezahlt (Bar)</span>`;
                if(t.status === 'paypal') statusBadge = `<span class="drink-badge badge-paypal">PayPal</span>`;
                let itemIcon = t.type === 'bier' ? '🍺 Bier' : '🥤 Anti-Alk';
                return `<div style="padding:4px 0; border-bottom:1px solid #222;">[${dateStr} ${timeStr}] <strong>${escapeHtml(t.player_name)}</strong>: 1x ${itemIcon} (${t.amount.toFixed(2)}€) -> ${statusBadge}</div>`;
            }).join("");
        }
    }

    // Zuletzt bestätigte Spielstände dieses Geräts. Eine Abfrage, die vor dem Speichern gestartet wurde, kann danach
    // noch mit dem alten Stand eintreffen. Der darf den neueren nicht wieder überschreiben.
    const savedMatches = new Map();
    window.dartMatchSaved = function(match) {
        savedMatches.set(match.id, { at: performance.now(), match: { ...match } });
        const index = tournamentMatches.findIndex(m => m.id === match.id);
        if (index >= 0 && tournamentMatches[index].revision < match.revision) tournamentMatches[index] = match;
    };
    function newestMatch(match, readAt) {
        const saved = savedMatches.get(match.id);
        return saved && saved.at > readAt && saved.match.revision > match.revision ? { ...saved.match } : match;
    }

    async function fetchMatchesFromDb() {
        const readAt = performance.now();
        const { data, error } = await supabaseClient.from('matches').select('*');
        if (error) { window.dartTVSyncError=true; return; }
        // Fester Spielplan-Reihenfolge: Postgres liefert geänderte Zeilen sonst in wechselnder Reihenfolge,
        // wodurch TV und Boardübersicht kurz eine andere Begegnung (falscher Name) zeigen konnten.
        if (Array.isArray(data)) data.sort((a, b) => Number(a.board) - Number(b.board) || String(a.id).localeCompare(String(b.id), 'de', { numeric: true }));
        const runs = [...new Set((data || []).map(match => dartTournamentCore.run(match.id)).filter(Boolean))];
        if (runs.length) {
            const boards = await publicClient.from('dart_tournament_boards').select('run,board_count').in('run',runs);
            if (!boards.error) dartTournamentCore.setBoardCounts(boards.data || []);
        } else {
            dartTournamentCore.setBoardCounts([]);
        }
        window.dartTVSyncAt=Date.now();window.dartTVSyncError=false;
        const cancelBtn = document.getElementById('btnCancelTournament');
        if (!data || data.length === 0) {
            tournamentMatches = [];
            if(cancelBtn) cancelBtn.style.display = 'none';
            document.getElementById('boardsContainer').innerHTML = `<div class="board-empty" style="padding: 40px 0; color: #888;">Warten auf Turnierstart durch den Admin...</div>`;
            return;
        }
        tournamentMatches = data.map(m => {
            let player1 = clubDatabase.find(p => p.id === m.p1_id) || { name: "Gelöschter Spieler", id: m.p1_id };
            let player2 = clubDatabase.find(p => p.id === m.p2_id) || { name: "Gelöschter Spieler", id: m.p2_id };
            return { id: m.id, revision:Number(m.revision||0), created_by:m.created_by, board_started:m.board_started===true, live_visit:m.live_visit||null, startScore:Number(m.start_score)||Number(String(m.id).match(/_x(\d+)_/)?.[1])||501, firstStarter:Number(m.first_starter)||1, bestOf: Number(String(m.id).match(/_bo(\d+)$/)?.[1]) || null, board: m.board, p1: player1, p2: player2, p1Score: m.p1Score, p2Score: m.p2Score, p1Legs: m.p1Legs, p2Legs: m.p2Legs, p1Darts: m.p1Darts || 0, p2Darts: m.p2Darts || 0, p1TotalScore: m.p1TotalScore || 0, p2TotalScore: m.p2TotalScore || 0, turn: m.turn || 1, isFinished: m.isFinished || false };
        }).map(m => newestMatch(m, readAt));
        if (isAdmin && cancelBtn) cancelBtn.style.display = 'block';
        
        let boardAllocation = {};
        const maxBoard = dartTournamentCore.boardCount(tournamentMatches);
        tournamentMatches.forEach(m => {
            if (!boardAllocation[m.board]) boardAllocation[m.board] = [];
            if (!boardAllocation[m.board].some(p => p.id === m.p1.id)) boardAllocation[m.board].push(m.p1);
            if (!boardAllocation[m.board].some(p => p.id === m.p2.id)) boardAllocation[m.board].push(m.p2);
        });
        renderBoardsOverview(boardAllocation, maxBoard);
    }

    function sanitizeAvatars() { clubDatabase.forEach(p => { if(typeof p.avatar!=='string' || !/^(https:\/\/|data:image\/(?:png|jpeg|webp);base64,)/i.test(p.avatar.trim())) p.avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(p.name)}&background=random&color=fff&bold=true`; }); }
    const deletingPlayers=new Set();
    async function deletePlayerFromDb(id) {
        if(!isAdmin||deletingPlayers.has(String(id)))return;
        const player=registeredDirectory.find(p=>String(p.id)===String(id))||clubDatabase.find(p=>String(p.id)===String(id));
        if(!player)return;
        if(String(id)===String(window.dartAuth?.playerId)){alert('Dein eigenes Admin-Profil kann nicht gelöscht werden.');return;}
        if(!confirm(`Spieler „${player.name}“ wirklich löschen?\n\nDas Spielerprofil und die Spiel-PIN werden entfernt. Bezahlte Getränkebuchungen bleiben erhalten. Offene Getränke, ausstehende Spiele und Turnieranmeldungen müssen vorher geklärt sein.\n\nDas Anmeldekonto bleibt bestehen; der Nutzer kann später ein neues Spielerprofil einrichten.`))return;
        deletingPlayers.add(String(id));renderAdminList();
        try{
            const {data,error}=await supabaseClient.from('players').delete().eq('id',id).select('id');
            if(error)throw error;
            if(!data?.length)throw Error('Spieler wurde bereits entfernt oder deine Admin-Berechtigung ist nicht mehr gültig.');
            selectedPlayers=selectedPlayers.filter(value=>String(value)!==String(id));
            await fetchPlayersFromDb();
            alert(`Spieler „${player.name}“ wurde gelöscht.`);
        }catch(e){alert('Spieler konnte nicht gelöscht werden: '+e.message);}
        finally{deletingPlayers.delete(String(id));renderAdminList();}
    }
    

    let registeredDirectory=[],directoryLoaded=false,directoryError='',directoryLoading=null;
    async function fetchRegisteredDirectory(){
        if(directoryLoading)return directoryLoading;
        directoryLoading=(async()=>{
            try{
                const rows=[];let offset=0;
                while(true){const {data,error}=await publicClient.from('dartpro_player_directory').select('id,name,nickname,avatar,avg,games_played,games_won').order('name').order('id').range(offset,offset+499);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<500)break;offset+=500;}
                registeredDirectory=rows;directoryLoaded=true;directoryError='';
            }catch(e){directoryError='Spielerliste konnte nicht aktualisiert werden. Bitte Verbindung prüfen.';}
            finally{renderAdminList();}
        })();try{await directoryLoading;}finally{directoryLoading=null;}
    }
    function renderAdminList(){
        const container=document.getElementById('adminPlayerListContainer');if(!container)return;
        const notice=directoryError?`<p role="status">${escapeHtml(directoryError)}</p>`:'';
        if(!directoryLoaded){container.innerHTML=notice||'Spielerliste wird geladen …';return;}
        if(!registeredDirectory.length){container.innerHTML=notice+'<p>Noch keine Spielerprofile registriert. Nach der E-Mail-Bestätigung unter „Mein Konto / PIN“ Spielername und PIN festlegen.</p>';return;}
        container.innerHTML=notice+`<p style="color:#a3afbd;font-size:13px">${registeredDirectory.length} registrierte Spieler</p>`+registeredDirectory.map(p=>{
            const name=String(p.name||'Spieler'),avatar=String(p.avatar||''),safeAvatar=/^(https:\/\/|data:image\/(?:png|jpeg|webp);base64,)/i.test(avatar);
            const picture=safeAvatar?`<img src="${escapeAttr(avatar)}" class="avatar-table" alt="" loading="lazy">`:`<span class="avatar-table" aria-hidden="true" style="display:inline-flex;align-items:center;justify-content:center;background:#33343b;color:#62d35b;font-weight:700;flex-shrink:0">${escapeHtml(name.trim().slice(0,2).toUpperCase())}</span>`;
            return `<div class="player-select-row"><div class="player-row-top"><div class="player-select-left">${picture}<div><strong>${escapeHtml(name)}</strong>${p.nickname&&p.nickname!=='The Player'?`<div style="color:#a3afbd;font-size:12px">${escapeHtml(p.nickname)}</div>`:''}</div></div><div class="db-avg-badge">Ø ${Number(p.avg||0).toFixed(1)}</div></div><div class="player-meta-info">${Number(p.games_played||0)} Spiele · ${Number(p.games_won||0)} Siege</div>${isAdmin?`<button type="button" class="btn-sm btn-danger" data-delete-player="${escapeAttr(p.id)}" ${deletingPlayers.has(String(p.id))||String(p.id)===String(window.dartAuth?.playerId)?'disabled':''}>${deletingPlayers.has(String(p.id))?'Wird gelöscht …':'Spieler löschen'}</button>`:''}</div>`;
        }).join('');
        container.querySelectorAll('[data-delete-player]').forEach(button=>button.onclick=()=>deletePlayerFromDb(button.dataset.deletePlayer));
    }

    function renderDatabaseSelection() { const container = document.getElementById('dbPlayerListContainer'); if(!container) return; container.innerHTML = ""; clubDatabase.forEach(p => { const isChecked = selectedPlayers.includes(p.id) ? 'checked' : ''; container.innerHTML += `<div class="player-select-row" onclick="toggleSelection(${p.id})" style="cursor:pointer;"><div class="player-row-top"><div class="player-select-left"><input type="checkbox" ${isChecked} onclick="event.stopPropagation(); toggleSelection(${p.id})"><strong>${escapeHtml(p.name)}</strong>${window.dartRewards?.badge(p.id)||''}</div><div class="db-avg-badge">Ø ${Number(p.avg).toFixed(1)}</div></div></div>`; }); updateCounter(); }
    function renderGlobalStatsTable() { const tbody = document.getElementById('globalStatsTableBody'); if(!tbody) return; tbody.innerHTML = ""; let sorted = [...clubDatabase].sort((a,b) => b.games_won - a.games_won || b.avg - a.avg); sorted.forEach(p => { tbody.innerHTML += `<tr><td><div style="display:flex; align-items:center; gap:8px;"><img src="${escapeAttr(p.avatar)}" class="avatar-table" style="width:24px; height:24px;"><div><strong>${escapeHtml(p.name)}</strong>${window.dartRewards?.badge(p.id)||''}</div></div></td><td style="text-align:center; font-weight:bold;">${p.games_played} <span style="color:#00adb5;">(${p.games_won})</span></td><td style="text-align:center; color:#ff2e63;">${p.legs_won}:${p.legs_lost}</td><td style="text-align:right; font-weight:bold; color:#00adb5;">${Number(p.avg).toFixed(1)}</td></tr>`; }); }
    function toggleSelection(id) { if(!isMember) return; const idx = selectedPlayers.indexOf(id); if(idx > -1) selectedPlayers.splice(idx, 1); else selectedPlayers.push(id); renderDatabaseSelection(); }
    function updateCounter() { const cnt = document.getElementById('selectionCounter'); if(cnt) cnt.innerText = `${selectedPlayers.length} Spieler ausgewählt`; const btn = document.getElementById('btnStartManual'); if(btn) btn.disabled = selectedPlayers.length < 2 || !isMember; }
    
    async function buildDynamicTournament() { if(!isMember) return; let players = selectedPlayers.map(id => clubDatabase.find(p => p.id === id)); let totalBoards = parseInt(document.getElementById('selectBoards').value); if (players.length < totalBoards) { alert(`Sicherheitshinweis: Zu wenig Spieler.`); return; } players.sort(() => Math.random() - 0.5); let boardAllocation = {}; for (let i = 1; i <= totalBoards; i++) boardAllocation[i] = []; players.forEach((p, idx) => { let targetBoard = (idx % totalBoards) + 1; boardAllocation[targetBoard].push(p); }); await supabaseClient.from('matches').delete().neq('id', 'WIPE_ALL'); let dbMatchesToInsert = []; let matchCounter = 1; for (let b = 1; b <= totalBoards; b++) { let bPlayers = boardAllocation[b]; for (let i = 0; i < bPlayers.length; i++) { for (let j = i + 1; j < bPlayers.length; j++) { dbMatchesToInsert.push({ id: `m_b${b}_${Date.now()}_${matchCounter++}`, board: b, p1_id: bPlayers[i].id, p2_id: bPlayers[j].id, p1Score: 501, p2Score: 501, p1Legs: 0, p2Legs: 0, p1Darts: 0, p2Darts: 0, p1TotalScore: 0, p2TotalScore: 0, turn: 1, isFinished: false }); } } } await supabaseClient.from('matches').insert(dbMatchesToInsert); switchView('groups'); await fetchMatchesFromDb(); }
    
    function renderBoardsOverview(boardAllocation, totalBoards) { const container = document.getElementById('boardsContainer'); if(!container) return; container.innerHTML = ""; for (let b = 1; b <= totalBoards; b++) { let boardMatches = tournamentMatches.filter(m => Number(m.board) === b).sort((a,b)=>Number(dartTournamentCore.active(b))-Number(dartTournamentCore.active(a))); let badgesHtml = ""; if (boardAllocation && boardAllocation[b] && boardAllocation[b].length > 0) { boardAllocation[b].forEach(p => { badgesHtml += `<span class="board-player-badge">👤 ${escapeHtml(p.name)}</span>`; }); } else { badgesHtml = `<span style="color: #555; font-size: 0.8rem;">Keine Spieler</span>`; } let boardHtml = `<div class="board-section"><div class="board-title">🎯 Dartboard ${b}</div><div style="display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #333;">${badgesHtml}</div><div id="board-matches-${b}">`; if(boardMatches.length === 0) { boardHtml += `<div class="board-empty">Keine Begegnungen</div>`; } else { boardMatches.forEach(m => { const finishedClass = m.isFinished ? 'finished' : ''; const btnText = m.isFinished ? (isAdmin?'Korrigieren':'Ansehen') : '🎯 Live'; boardHtml += `${dartBoardLive(m)}<div class="match-row ${finishedClass}" style="border-bottom: none; margin-bottom: 15px;"><div class="m-player-block"><span class="m-name">${escapeHtml(m.p1.name)}${window.dartRewards?.badge(m.p1.id)||''}</span></div><div class="m-score-display" style="font-size: 0.85rem; padding: 2px 6px; background:#303841; border-radius:4px;">B${m.board}</div><div class="m-player-block right"><span class="m-name">${escapeHtml(m.p2.name)}${window.dartRewards?.badge(m.p2.id)||''}</span></div><button class="btn-sm btn-primary" data-live-match-id="${escapeAttr(m.id)}" onclick="openLiveScorer(this.dataset.liveMatchId)" style="margin-left: 8px;">${btnText}</button></div>`; }); } boardHtml += `</div></div>`; container.innerHTML += boardHtml; } }
    
    function setUserInputModePreference(mode) { if (!activeMatch) return; let activePlayerObj = (activeMatch.turn === 1) ? activeMatch.p1 : activeMatch.p2; playerInputPreferences[activePlayerObj.id] = mode; applyInputModeVisuals(mode); }
    function applyInputModeVisuals(mode) { document.getElementById('tabModeSingle').classList.toggle('active', mode === 'single'); document.getElementById('tabModeManual').classList.toggle('active', mode === 'manual'); document.getElementById('inputBoxSingle').style.display = mode === 'single' ? 'flex' : 'none'; document.getElementById('inputBoxManual').style.display = mode === 'manual' ? 'flex' : 'none'; }
    function adaptiveInputFieldsForActivePlayer() { if (!activeMatch) return; let activePlayerObj = (activeMatch.turn === 1) ? activeMatch.p1 : activeMatch.p2; let preferredMode = playerInputPreferences[activePlayerObj.id] || "single"; applyInputModeVisuals(preferredMode); }
    function setMultiplier(m) { currentSelectedMultiplier = m; document.getElementById('mbtn-1').classList.toggle('active-single', m === 1); document.getElementById('mbtn-2').classList.toggle('active-double', m === 2); document.getElementById('mbtn-3').classList.toggle('active-triple', m === 3); }
    
    function pressSingleDartKey(baseValue) { if(!activeMatch || activeMatch.isFinished || singleDartsThrown.length >= 3) return; let calculatedValue = baseValue * currentSelectedMultiplier; if(baseValue === 25) { if(currentSelectedMultiplier === 3) { calculatedValue = 25; } else if(currentSelectedMultiplier === 2) { calculatedValue = 50; } } if(baseValue === 0) calculatedValue = 0; singleDartsThrown.push(calculatedValue); document.getElementById(`sd-${singleDartsThrown.length}`).innerText = calculatedValue; let currentSum = singleDartsThrown.reduce((a, b) => a + b, 0); document.getElementById('sd-total').innerText = currentSum; setMultiplier(1); if(singleDartsThrown.length === 3) { setTimeout(() => { submitFinalTurnScore(currentSum); }, 300); } }
    function resetSingleDartsCurrentTurn() { singleDartsThrown = []; document.getElementById('sd-1').innerText = "-"; document.getElementById('sd-2').innerText = "-"; document.getElementById('sd-3').innerText = "-"; document.getElementById('sd-total').innerText = "0"; setMultiplier(1); }
    function pressManualKey(key) { if(window.dartSubmitting)return; if (key === 'BACK') { manualInputBuffer = manualInputBuffer.slice(0, -1); document.getElementById('touchScoreDisplay').innerText = manualInputBuffer || "-"; } else if (key === 'ENTER') { if (manualInputBuffer !== "") { submitFinalTurnScore(parseInt(manualInputBuffer)); } } else { if (manualInputBuffer.length < 3) { manualInputBuffer += key; document.getElementById('touchScoreDisplay').innerText = manualInputBuffer; } } }
    
    // HIER WAR DER FEHLER: JETZT FUNKTIONIERT DAS ÖFFNEN DES COVERS DIEKT!
    async function openLiveScorer(matchId) { 
        activeMatch = tournamentMatches.find(m => m.id === matchId); 
        if(!activeMatch) return; 
        activeMatch.bestOf = activeMatch.bestOf || getMatchDistance();
        manualInputBuffer = ""; 
        document.getElementById('touchScoreDisplay').innerText = "-"; 
        
        // Header Text befüllen
        document.getElementById('liveMatchTitle').innerText = `Board ${activeMatch.board} · ${describeDistance(activeMatch.bestOf || getMatchDistance())}`; 
        document.getElementById('s-name-1').innerText = activeMatch.p1.name; 
        document.getElementById('s-name-2').innerText = activeMatch.p2.name; 
        
        // Scorer UI initialisieren & einblenden
        updateScorerUI(activeMatch); 
        resetSingleDartsCurrentTurn();
        document.getElementById('liveScorerOverlay').style.display = 'flex'; 
    }
    
    function updateScorerUI(data) { document.getElementById('s-points-1').innerText = data.p1Score; document.getElementById('s-points-2').innerText = data.p2Score; document.getElementById('s-legs-1').innerText = `${data.p1Legs} Legs`; document.getElementById('s-legs-2').innerText = `${data.p2Legs} Legs`; document.getElementById('s-darts-1').innerText = data.p1Darts; document.getElementById('s-darts-2').innerText = data.p2Darts; let co1 = getCheckoutSuggestion(data.p1Score); let co2 = getCheckoutSuggestion(data.p2Score); document.getElementById('s-co-1').innerText = co1 ? "➔ " + co1 : "-"; document.getElementById('s-co-2').innerText = co2 ? "➔ " + co2 : "-"; let avg1 = data.p1Darts > 0 ? (data.p1TotalScore / data.p1Darts) * 3 : 0; let avg2 = data.p2Darts > 0 ? (data.p2TotalScore / data.p2Darts) * 3 : 0; document.getElementById('s-avg-1').innerText = avg1.toFixed(1); document.getElementById('s-avg-2').innerText = avg2.toFixed(1); document.getElementById('scard-1').classList.toggle('active', data.turn === 1 && !data.isFinished); document.getElementById('scard-2').classList.toggle('active', data.turn === 2 && !data.isFinished); adaptiveInputFieldsForActivePlayer(); }
    async function submitFinalTurnScore(val) {
        if (!activeMatch || activeMatch.isFinished) return;
        const result=dartRules.apply(activeMatch,window.dartVisit);
        Object.assign(activeMatch,result.match);
        if(result.bust)window.dartVisuals.bust({...activeMatch,turn:3-activeMatch.turn});
        manualInputBuffer='';document.getElementById('touchScoreDisplay').innerText='-';
        resetSingleDartsCurrentTurn();updateScorerUI(activeMatch);
        await syncMatchToSupabase();
        if(activeMatch?.isFinished)closeLiveScorer();
    }
    async function syncMatchToSupabase() { const {data,error} = await supabaseClient.from('matches').update({ id: activeMatch.id, board: activeMatch.board, p1_id: activeMatch.p1.id, p2_id: activeMatch.p2.id, p1Score: activeMatch.p1Score, p2Score: activeMatch.p2Score, p1Legs: activeMatch.p1Legs, p2Legs: activeMatch.p2Legs, p1Darts: activeMatch.p1Darts, p2Darts: activeMatch.p2Darts, p1TotalScore: activeMatch.p1TotalScore, p2TotalScore: activeMatch.p2TotalScore, turn: activeMatch.turn, isFinished: activeMatch.isFinished,live_visit:null }).eq('id',activeMatch.id).select('id'); if(error || !data?.length){ const message=error?.message || 'Begegnung existiert nicht mehr oder Schreibzugriff fehlt.'; document.getElementById('globalStatus').innerText='⚠ Spielstand nicht gespeichert'; alert('Spielstand nicht gespeichert. Bitte Eingabe stoppen und Verbindung prüfen. '+message); throw new Error(message); } }
    async function commitMatchStatsToDatabase(m) { let playersToUpdate = [ { localObj: m.p1, legsWon: m.p1Legs, legsLost: m.p2Legs, darts: m.p1Darts, score: m.p1TotalScore, won: m.p1Legs > m.p2Legs ? 1 : 0 }, { localObj: m.p2, legsWon: m.p2Legs, legsLost: m.p1Legs, darts: m.p2Darts, score: m.p2TotalScore, won: m.p2Legs > m.p1Legs ? 1 : 0 } ]; for(let data of playersToUpdate) { let dbPlayer = clubDatabase.find(p => p.id === data.localObj.id); if(dbPlayer) { let newPlayed = dbPlayer.games_played + 1; let newWon = dbPlayer.games_won + data.won; let newLegsWon = dbPlayer.legs_won + data.legsWon; let newLegsLost = dbPlayer.legs_lost + data.legsLost; let newDarts = dbPlayer.total_darts + data.darts; let newScore = dbPlayer.total_score + data.score; let newAvg = newDarts > 0 ? (newScore / newDarts) * 3 : dbPlayer.avg; await supabaseClient.from('players').update({ games_played: newPlayed, games_won: newWon, legs_won: newLegsWon, legs_lost: newLegsLost, total_darts: newDarts, total_score: newScore, avg: newAvg }).eq('id', dbPlayer.id); } } fetchPlayersFromDb(); }
    function closeLiveScorer() { document.getElementById('liveScorerOverlay').style.display = 'none'; activeMatch = null; }
    function resetTournament() { if(confirm("Turnier abbrechen?")) { supabaseClient.from('matches').delete().neq('id', 'WIPE_ALL').then(() => { switchView('setup'); }); } }

    function switchView(phase) {
        document.getElementById('view-home').hidden = phase !== 'home';
        document.getElementById('view-admin').style.display = phase === 'admin' ? 'block' : 'none';
        document.getElementById('view-setup').style.display = phase === 'setup' ? 'block' : 'none';
        document.getElementById('view-groups').style.display = phase === 'groups' ? 'block' : 'none';
        document.getElementById('view-stats').style.display = phase === 'stats' ? 'block' : 'none';
        document.getElementById('view-bar').style.display = phase === 'bar' ? 'block' : 'none';
        document.querySelectorAll('.nav-tabs button').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`tab-${phase}`).classList.add('active');
    }

    window.onload = function() { updateAdminUI(); fetchPlayersFromDb(); initLiveSync(); };

(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const panel = byId('tournamentBoards');
  const tools = byId('tournamentBoardTools');
  const controls = byId('tournamentBoardControls');
  const matchSelect = byId('tournamentBoardMatch');
  const boardSelect = byId('tournamentBoardTarget');
  const addButton = byId('tournamentBoardAdd');
  const moveButton = byId('tournamentBoardMove');
  const startButton = byId('tournamentBoardStart');
  const status = byId('tournamentBoardStatus');
  const schedule = dartTournamentCore;
  let busy = false;
  let activeRun = null;

  function option(value, label) {
    const node = document.createElement('option');
    node.value = value;
    node.textContent = label;
    return node;
  }

  function refreshSelect(select, options, preferred) {
    const value = preferred || select.value;
    const changed = options.length !== select.options.length || options.some(
      (item, index) => select.options[index].value !== item.value || select.options[index].text !== item.text
    );
    if (changed) select.replaceChildren(...options);
    if (options.some(item => item.value === value)) select.value = value;
  }

  function render(preferredBoard) {
    const open = tournamentMatches.filter(match => !match.isFinished);
    const owned = open.filter(match => {
      const run = schedule.run(match.id);
      return run && (isAdmin || tournamentMatches.every(
        item => schedule.run(item.id) !== run || item.created_by === window.dartAuth?.userId
      ));
    });
    const boardCount = schedule.boardCount(tournamentMatches);
    panel.hidden = !open.length;
    controls.hidden = tools.hidden = !isMember || !owned.length;

    const boards = Array.from({ length: boardCount }, (_, index) => index + 1);
    const overview = byId('tournamentBoardOverview');
    const labels = boards.map(board => {
      const taken = open.some(match => Number(match.board) === board && schedule.active(match));
      return 'Board ' + board + ' · ' + (taken ? 'belegt' : 'frei');
    });
    if (labels.join('|') !== overview.dataset.labels) {
      overview.replaceChildren(...labels.map(label => {
        const chip = document.createElement('span');
        const [board, availability] = label.split(' · ');
        const title = document.createElement('strong');
        title.textContent = board;
        const state = document.createElement('small');
        state.textContent = availability === 'frei' ? 'Frei' : 'Belegt';
        chip.dataset.state = availability;
        chip.append(title, state);
        return chip;
      }));
      overview.dataset.labels = labels.join('|');
    }

    // Put reassigned games on their physical board, including for other members.
    const pool = window.dartPoolEngine;
    const state = pool.state();
    for (const [index, chip] of [...overview.children].entries()) {
      const games = open.filter(game => {
        if (Number(game.board) !== index + 1) return false;
        const meta = pool.info(game.id);
        const original = meta && state
          ? pool.poolBoard(meta, state)
          : Number(game.id.match(/(?:^m_b|_b)(\d+)/)?.[1]);
        return original > 0 && original !== index + 1;
      });
      const links = games.map(game => {
        const conflict = schedule.conflict(game, open);
        return [game.id, game.p1.name, game.p2.name, !schedule.active(game) && (conflict.board || conflict.player)];
      });
      const signature = JSON.stringify(links);
      if (chip.dataset.games === signature) continue;
      chip.dataset.games = signature;
      chip.querySelectorAll('button').forEach(button => button.remove());
      for (const [id, first, second, waiting] of links) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-sm btn-primary';
        button.textContent = first + ' – ' + second + (waiting ? ' · Wartet' : ' · Partie öffnen');
        button.disabled = waiting;
        button.onclick = () => window.openLiveScorer(id);
        chip.append(button);
      }
    }

    refreshSelect(matchSelect, owned.map(match => option(
      match.id, match.p1.name + ' – ' + match.p2.name + ' · Board ' + match.board + (schedule.active(match) ? ' · läuft' : '')
    )));
    const match = owned.find(item => item.id === matchSelect.value);
    const run = match && schedule.run(match.id);
    if (run !== activeRun && !busy) status.textContent = '';
    activeRun = run;
    if (!match) return;

    const total = schedule.boardCount(tournamentMatches.filter(item => schedule.run(item.id) === run));
    const options = boards.filter(board => board <= total && !open.some(
      item => item.id !== match.id && Number(item.board) === board && schedule.active(item)
    ));
    refreshSelect(boardSelect, options.map(board => option(board, 'Board ' + board)),
      preferredBoard ? String(preferredBoard) : undefined);
    const target = Number(boardSelect.value);
    const current = target === Number(match.board);
    const changing = busy || window.dartSubmitting;
    const occupiedPlayer = schedule.conflict(match, open, target).player;
    matchSelect.disabled = changing;
    boardSelect.disabled = changing || !target;
    addButton.disabled = changing;
    addButton.textContent = 'Board ' + (total + 1) + ' hinzufügen';
    moveButton.disabled = changing || !target || current;
    startButton.textContent = target ? 'An Board ' + target + ' starten' : 'Partie starten';
    startButton.disabled = changing || !target || schedule.active(match) || !!occupiedPlayer;
    byId('tournamentBoardHint').textContent = occupiedPlayer ? 'Einer der Spieler spielt gerade an einer anderen Scheibe.' : '';
  }

  async function submit(action) {
    const match = tournamentMatches.find(item => item.id === matchSelect.value);
    if (busy || window.dartSubmitting || !match || controls.hidden) return;
    const run = schedule.run(match.id);
    const boardCount = schedule.boardCount(tournamentMatches.filter(item => schedule.run(item.id) === run));
    busy = true;
    render();
    status.textContent = 'Wird gespeichert …';
    try {
      const { data, error } = await supabaseClient.rpc('dart_tournament_board', {
        p: { action, match_id: match.id, board: Number(boardSelect.value), revision: match.revision, board_count: boardCount }
      });
      if (error || !data?.board) {
        throw Error(error?.code === 'PGRST202' ? 'Die Board-Funktion muss auf dem Server freigeschaltet werden.' : error?.message || 'Keine Antwort vom Server.');
      }
      const synced = () => action === 'add'
        ? schedule.boardCount(tournamentMatches.filter(item => schedule.run(item.id) === run)) >= Number(data.board)
        : tournamentMatches.some(item => item.id === match.id && item.revision > match.revision && Number(item.board) === Number(data.board));
      await fetchMatchesFromDb();
      if (!synced()) await fetchMatchesFromDb();
      render(data.board);
      status.textContent = action === 'add'
        ? 'Board ' + data.board + ' ist verfügbar.'
        : (action === 'start' ? 'Partie gestartet an Board ' : 'Partie gewechselt auf Board ') + data.board + '.';
      if (!synced()) {
        status.textContent += ' Die Anzeige wird aktualisiert. Bitte die Partie anschließend im Spielplan öffnen.';
      } else if (action === 'start') {
        await openLiveScorer(match.id);
      }
    } catch (error) {
      await fetchMatchesFromDb().catch(() => {});
      status.textContent = error.message;
    } finally {
      busy = false;
      render();
    }
  }

  matchSelect.onchange = () => {
    const match = tournamentMatches.find(item => item.id === matchSelect.value);
    status.textContent = '';
    render(match?.board);
  };
  boardSelect.onchange = () => render();
  addButton.onclick = () => submit('add');
  moveButton.onclick = () => submit('move');
  startButton.onclick = () => submit('start');
  const oldFetch = window.fetchMatchesFromDb;
  window.fetchMatchesFromDb = async (...args) => {
    await oldFetch(...args);
    render();
  };
  const oldAdmin = window.updateAdminUI;
  window.updateAdminUI = (...args) => {
    oldAdmin(...args);
    render();
  };
  const oldOpen = window.openLiveScorer;
  window.openLiveScorer = async id => {
    const match = tournamentMatches.find(item => item.id === id);
    if (isMember && match && !match.isFinished && !schedule.active(match)) {
      const conflict = schedule.conflict(match, tournamentMatches);
      if (conflict.board || conflict.player) {
        alert(conflict.board ? 'Dieses Board ist belegt.' : 'Einer der Spieler spielt gerade an einer anderen Scheibe.');
        return;
      }
    }
    return oldOpen(id);
  };
  render();
})();

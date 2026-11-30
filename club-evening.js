(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const scorer = byId('liveScorerOverlay');
  const label = document.createElement('label');
  label.innerHTML = '<input type="checkbox"> Kioskmodus · Display wach halten und Verlassen bestätigen';
  const kiosk = label.querySelector('input');
  const status = document.createElement('small');
  label.append(status);
  byId('scorerOptionsContent').prepend(label);
  try { kiosk.checked = localStorage.getItem('dartpro.kiosk') === 'on'; } catch {}
  const playing = () => kiosk.checked && !!activeMatch && !activeMatch.isFinished && scorer.style.display !== 'none';
  let lock, requesting = false;
  async function wake() {
    if (!playing() || document.hidden) {
      if (lock) await lock.release().catch(() => {});
      status.textContent = '';
      return;
    }
    if (lock || requesting) return;
    if (!navigator.wakeLock) {
      status.textContent = ' · Display-Wachsperre auf diesem Gerät nicht verfügbar.';
      return;
    }
    requesting = true;
    try {
      const acquired = await navigator.wakeLock.request('screen');
      lock = acquired;
      acquired.addEventListener('release', () => { if (lock === acquired) lock = null; });
      if (!playing() || document.hidden) await acquired.release();
      else status.textContent = ' · Display bleibt wach.';
    } catch { status.textContent = ' · Das Gerät erlaubt die Wachsperre gerade nicht.'; }
    finally { requesting = false; }
  }
  const marker = 'dartproKiosk';
  let removingEntry = false;
  function guard() {
    if (playing() && !history.state?.[marker]) history.pushState({ ...history.state, [marker]: true }, '');
    if (!playing() && history.state?.[marker] && !removingEntry) {
      removingEntry = true;
      history.back();
    }
    wake();
  }
  kiosk.onchange = () => {
    try { localStorage.setItem('dartpro.kiosk', kiosk.checked ? 'on' : 'off'); } catch {}
    guard();
  };
  new MutationObserver(guard).observe(scorer, { attributes: true, attributeFilter: ['style'] });
  document.addEventListener('visibilitychange', wake);
  const leave = () => confirm('Punkteingabe verlassen?');
  scorer.querySelector('.scorer-back').addEventListener('click', event => {
    if (playing() && !leave()) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('popstate', () => {
    if (removingEntry) { removingEntry = false; guard(); return; }
    if (!playing()) return;
    if (leave()) closeLiveScorer();
    if (playing()) guard();
  });
  window.addEventListener('beforeunload', event => {
    if (playing()) { event.preventDefault(); event.returnValue = ''; }
  });

  const estimate = document.createElement('p');
  estimate.setAttribute('aria-live', 'polite');
  byId('tournamentBoardOverview').before(estimate);
  const minute = 60000;
  let sessionRun, clocks = {}, previous = new Map();
  function storeTimes() {
    try { localStorage.setItem('dartpro.phase-clock', JSON.stringify({run:sessionRun,clocks})); } catch {}
  }
  function forecast() {
    const run = tournamentMatches.map(m => dartTournamentCore.run(m.id)).filter(Boolean).sort((a,b)=>Number(a.split('_')[1])-Number(b.split('_')[1])).at(-1);
    if (!run) { estimate.textContent = ''; return; }
    if (sessionRun !== run) {
      sessionRun = run; clocks = {}; previous.clear();
      try { const saved = JSON.parse(localStorage.getItem('dartpro.phase-clock'));
        if (saved?.run === run) clocks = saved.clocks || {};
      } catch {}
    }
    const matches = tournamentMatches.filter(m => dartTournamentCore.run(m.id) === run);
    const now = Date.now();
    let changed = false;
    for (const m of matches) {
      const stage = m.isFinished ? 'done' : dartTournamentCore.active(m) ? 'live' : 'queued';
      const old = previous.get(m.id);
      if (old === 'queued' && stage === 'live' && !clocks[m.id]) {
        clocks[m.id] = {start:now}; changed = true;
      }
      const clock = clocks[m.id];
      if (clock && stage === 'done' && !clock.end) {
        const end = Number(m.live_visit?.at);
        clock.end = end >= clock.start && end <= now ? end : now;
        changed = true;
      } else if (clock && stage !== 'done' && clock.end) { delete clock.end; changed = true; }
      previous.set(m.id,stage);
    }
    if (changed) storeTimes();
    const finals = matches.some(m => dartPoolEngine.info(m.id)?.phase === 2);
    const phase = matches.filter(m => !finals || dartPoolEngine.info(m.id)?.phase === 2);
    const title = finals ? 'Platzierungsrunde' : run.startsWith('gp_') ? 'Gruppenphase' : 'Turnier';
    const open = phase.filter(m => !m.isFinished);
    const durations = matches.filter(m => m.isFinished).map(m => clocks[m.id]).filter(c => c?.end > c?.start).map(c => c.end-c.start).sort((a,b)=>a-b);
    if (!open.length) { estimate.textContent = title+' beendet.'; return; }
    if (!durations.length) {
      estimate.textContent = title+' · Prognose nach der ersten vollständig mitgemessenen Partie.';
      return;
    }
    const mid = Math.floor(durations.length/2);
    const typical = (durations[mid]+durations[Math.floor((durations.length-1)/2)])/2;
    const loads = new Map();
    for (const m of open) {
      const elapsed = clocks[m.id]?.start ? Math.max(0,now-clocks[m.id].start) : 0;
      loads.set(m.board,(loads.get(m.board)||0)+Math.max(typical*.1,typical-elapsed));
    }
    const left = Math.max(...loads.values());
    const end = new Date(now+left).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
    estimate.textContent = title+' voraussichtlich bis '+end+' Uhr · noch ca. '+Math.max(1,Math.round(left/minute))+' Min. · '+durations.length+' gemessene Partien';
  }
  const fetchBefore = window.fetchMatchesFromDb;
  window.fetchMatchesFromDb = async function(...args) {
    const result = await fetchBefore.apply(this,args);
    if (!window.dartTVSyncError) forecast();
    return result;
  };
  const updateBefore = window.updateScorerUI;
  window.updateScorerUI = function(...args) {
    const result = updateBefore.apply(this,args);
    guard();
    return result;
  };
  forecast();
})();

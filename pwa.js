(() => {
  'use strict';
  let installEvent = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const bar = document.createElement('aside');
  bar.className = 'dp-install-bar';
  bar.innerHTML = '<div><strong>DartPro auf deinem Handy</strong><small>Einmal installieren. Direkt losspielen.</small></div><button type="button">Installieren</button>';
  bar.hidden = standalone();
  document.body.prepend(bar);
  const dialog = document.createElement('dialog');
  dialog.id = 'dp-install-dialog';
  dialog.setAttribute('aria-labelledby', 'dp-install-title');
  dialog.innerHTML = '<h2 id="dp-install-title">Dein Verein. Deine App.</h2><p>DartPro direkt vom Startbildschirm öffnen – ohne Browserleiste.</p><button id="dp-install-now" type="button" hidden>Jetzt installieren</button><h3>Android</h3><p>In Chrome öffnen, oben im Menü ⋮ <strong>„App installieren“</strong> oder <strong>„Zum Startbildschirm hinzufügen“</strong> wählen.</p><h3>iPhone / iPad</h3><p>In Safari öffnen, <strong>Teilen → Zum Home-Bildschirm</strong> wählen. Falls angezeigt, <strong>„Als Web-App öffnen“</strong> einschalten und auf <strong>Hinzufügen</strong> tippen.</p><p>Danach das neue DartPro-Symbol öffnen und bei Bedarf anmelden. Live-Spiele und Getränkebuchungen benötigen Internet.</p><p><small>Benachrichtigungen bei geschlossener App sind noch nicht eingerichtet.</small></p><button class="dp-quiet" id="dp-install-close" type="button">Verstanden</button>';
  document.body.append(dialog);
  const installButton = dialog.querySelector('#dp-install-now');
  bar.querySelector('button').onclick = () => dialog.showModal();
  dialog.querySelector('#dp-install-close').onclick = () => dialog.close();
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installEvent = event; installButton.hidden = false;
  });
  installButton.onclick = async () => {
    if (!installEvent) return;
    const pending = installEvent; installEvent = null; installButton.hidden = true;
    try { await pending.prompt(); const result = await pending.userChoice; if (result.outcome === 'accepted') dialog.close(); }
    catch { /* Manual installation instructions remain visible. */ }
  };
  window.addEventListener('appinstalled', () => { bar.hidden = true; dialog.close(); });
  matchMedia('(display-mode: standalone)').addEventListener('change', () => { bar.hidden = standalone(); });

  const guard = document.createElement('section');
  guard.id = 'dp-offline-guard'; guard.hidden = true;
  guard.setAttribute('role', 'alertdialog'); guard.setAttribute('aria-modal', 'true');
  guard.setAttribute('aria-labelledby', 'dp-offline-title');
  guard.innerHTML = '<div><h2 id="dp-offline-title">Verbindung unterbrochen</h2><p>Bitte keine Würfe oder Getränke weiterbuchen. Ohne Internet können Änderungen nicht zuverlässig gespeichert werden.</p><p>Diese Ansicht bleibt geöffnet. Sobald dein Handy wieder online ist, kannst du fortfahren. Prüfe dann den letzten gespeicherten Stand.</p><button type="button">Verbindung prüfen</button></div>';
  document.body.append(guard);
  let lastFocused = null;
  const inertNodes = new Set();
  function connectionChanged() {
    if (!navigator.onLine) {
      if (guard.hidden) lastFocused = document.activeElement;
      guard.hidden = false;
      for (const node of document.body.children) if (node !== guard && !node.inert) { node.inert = true; inertNodes.add(node); }
      guard.querySelector('button').focus();
    } else {
      const wasOffline = !guard.hidden; guard.hidden = true;
      for (const node of inertNodes) node.inert = false;
      inertNodes.clear();
      if (wasOffline) { lastFocused?.focus?.(); document.dispatchEvent(new Event('visibilitychange')); }
    }
  }
  guard.querySelector('button').onclick = connectionChanged;
  window.addEventListener('offline', connectionChanged);
  window.addEventListener('online', connectionChanged);
  connectionChanged();

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(registration => {
      let updateBar;
      function offerUpdate() {
        if (!registration.waiting || updateBar) return;
        updateBar = document.createElement('aside'); updateBar.className = 'dp-install-bar';
        updateBar.innerHTML = '<div><strong>Update verfügbar</strong><small>Erst nach deinem laufenden Spiel neu laden.</small></div><button type="button">Neu laden</button>';
        updateBar.querySelector('button').onclick = () => {
          if (!confirm('Jetzt neu laden? Nicht gespeicherte Eingaben gehen verloren.')) return;
          navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
          registration.waiting?.postMessage({ type: 'ACTIVATE_UPDATE' });
        };
        document.body.prepend(updateBar);
      }
      offerUpdate();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(); });
      });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) registration.update().catch(() => {}); });
    }).catch(error => console.warn('App-Installation: Offline-Hilfe nicht verfügbar', error));
  }
})();

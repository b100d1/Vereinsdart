/* Connection recovery: refresh readable state after missed realtime events. */
(function(){
  let refreshing=false, submitting=false;
  const originalSubmit=window.submitFinalTurnScore;
  window.submitFinalTurnScore=async function(value){
    if(submitting)return;
    submitting=true;
    try{return await originalSubmit(value);}
    catch(error){console.error('DartPro: Spielstand konnte nicht gespeichert werden',error);}
    finally{submitting=false;}
  };
  async function refresh(){
    if(activeMatch || refreshing || submitting || document.hidden || !navigator.onLine || singleDartsThrown.length || manualInputBuffer)return;
    refreshing=true;
    try{
      await fetchPlayersFromDb();
    }catch(error){document.getElementById('globalStatus').textContent='⚠ Aktualisierung fehlgeschlagen';}
    finally{refreshing=false;}
  }
  window.addEventListener('online',refresh);
  window.addEventListener('offline',()=>{document.getElementById('globalStatus').textContent='⚠ Offline – keine Live-Übertragung';});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(refresh,10000);
})();

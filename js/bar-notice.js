(function(){
 const view=document.getElementById('view-bar'),notice=document.createElement('div');
 notice.className='board-section';notice.setAttribute('role','status');view.prepend(notice);
 const oldRender=window.renderBarInterface;
 window.renderBarInterface=function(){
  oldRender();notice.replaceChildren();notice.hidden=!isMember;if(!isMember)return;
  const player=clubDatabase.find(p=>String(p.id)===String(window.dartAuth?.playerId));
  const label=document.createElement('p');
  label.textContent=`Angemeldet als ${player?.name||(isAdmin?'Admin':'Mitglied')} · Alle angemeldeten Mitglieder sehen sämtliche Getränkedeckel. Löschen und Zahlungen bestätigen können nur Admins.`;
  notice.append(label);
  const state=window.dartBarState;
  if(state.error||!state.loaded){
   const message=document.createElement('p');message.textContent=state.error||(isMember?'Getränke werden geladen …':'');notice.append(message);
   if(!state.loaded){document.getElementById('barOpenDebtsSummary').textContent='Getränkedeckel noch nicht geladen.';document.getElementById('barLogContainer').textContent='Buchungen noch nicht geladen.';}
   else if(state.error){const stale=document.createElement('p');stale.textContent='Anzeige: letzter erfolgreich geladener Stand.';notice.append(stale);}
  }
  const refresh=document.createElement('button');refresh.type='button';refresh.className='btn-sm btn-secondary';refresh.textContent='Getränke aktualisieren';refresh.onclick=async()=>{refresh.disabled=true;try{await fetchBarTransactionsFromDb();}finally{refresh.disabled=false;}};notice.append(refresh);
 };
})();

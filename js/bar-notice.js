(function(){
 const view=document.getElementById('view-bar'),notice=document.createElement('div');
 notice.className='board-section';notice.setAttribute('role','status');view.prepend(notice);
 const oldRender=window.renderBarInterface;
 window.renderBarInterface=function(){
  oldRender();notice.replaceChildren();notice.hidden=!isMember;if(!isMember)return;
  const player=clubDatabase.find(p=>String(p.id)===String(window.dartAuth?.playerId));
  const label=document.createElement('p');
  label.className='bar-me075';label.innerHTML=`<span>👤</span> ${String(player?.name||(isAdmin?'Admin':'Mitglied')).replace(/[&<>"']/g,'')}${isAdmin?' <em>Admin</em>':''}`;notice.classList.add('bar-notice075');
  notice.append(label);
  const state=window.dartBarState;
  if(state.error||!state.loaded){
   const message=document.createElement('p');message.textContent=state.error||(isMember?'Getränke werden geladen …':'');notice.append(message);
   if(!state.loaded){document.getElementById('barOpenDebtsSummary').textContent='Getränkedeckel noch nicht geladen.';document.getElementById('barLogContainer').textContent='Buchungen noch nicht geladen.';}
   else if(state.error){const stale=document.createElement('p');stale.textContent='Anzeige: letzter erfolgreich geladener Stand.';notice.append(stale);}
  }
  const refresh=document.createElement('button');refresh.type='button';refresh.className='btn-sm btn-secondary';refresh.textContent='↻ Aktualisieren';refresh.onclick=async()=>{refresh.disabled=true;try{await fetchBarTransactionsFromDb();}finally{refresh.disabled=false;}};notice.append(refresh);
 };
})();

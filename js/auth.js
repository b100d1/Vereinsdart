/* DartPro authentication. All write authorization is independently enforced by RLS. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id), dialog=$('dartAuthDialog');
  let user=null, signup=false, busy=false, sequence=0, verifyPromise=null;
  const state=window.dartAuth={epoch:0,userId:null,playerId:null};
  function status(message,error=false){$('dartAuthStatus').textContent=message;$('dartAuthStatus').dataset.error=String(error);}
  function lockForm(value){busy=value;dialog.querySelectorAll('button,input').forEach(el=>{el.disabled=value;});}
  function clearPrivateData(){
    clubDatabase.forEach(p=>{p.phone='';p.email='';});
    barTransactions=[];window.dartBarState={loaded:false,error:''};selectedPlayers=[];matchUndoStack=[];
    closeLiveScorer();renderAdminList();renderBarInterface();
  }
  function applyControls(){
    const signed=!!user;
    $('btnAdminToggle').textContent=isAdmin?'Abmelden':signed?'Mein Konto':'Anmelden';
    $('adminBadge').textContent=isAdmin?'🔒 Admin angemeldet':signed?'🎯 Mitglied angemeldet':'👁 Zuschauer · nur Lesen';
    $('btnMyPin').hidden=!isMember;
    $('tab-bar').disabled=!isMember;
    $('tab-setup').disabled=!isMember;updateCounter();
    $('dartAuthForm').hidden=signed;$('dartAuthAccount').hidden=!signed;
    $('dartAuthAccountEmail').textContent=user?.email||'';
    document.querySelectorAll('.scorer-input-section,#starterBox,.undo-bar').forEach(el=>{el.hidden=!window.dartCanScore();});
    let notice=$('dartReadOnly');
    if(!notice){notice=document.createElement('div');notice.id='dartReadOnly';notice.textContent='Live-Ansicht · Zum Zählen dieses Handy mit einer Spieler-PIN freigeben.';$('liveScorerOverlay').append(notice);}
    notice.hidden=window.dartCanScore();
    if(window.dartPinControls)window.dartPinControls();
  }
  const oldAdminUI=window.updateAdminUI;
  window.updateAdminUI=function(){oldAdminUI();applyControls();};
  const oldOpen=window.openLiveScorer;
  window.openLiveScorer=async function(...args){await oldOpen(...args);applyControls();};
  const oldSwitch=window.switchView;
  window.switchView=function(phase){
    if(['setup','bar'].includes(phase)&&!isMember){openDialog();return;}
    return oldSwitch(phase);
  };
  function openDialog(){
    applyControls();if(!dialog.open)dialog.showModal();
    if(user)status(isAdmin?'Du bist als Admin freigeschaltet.':'Mitgliedskonto angemeldet. Hier kannst du dein Spielerprofil einrichten oder deine Spiel-PIN ändern.');
    else $('dartAuthEmail').focus();
  }
  window.dartOpenAccount=openDialog;
  function resetMode(){
    $('dartAuthTitle').textContent=signup?'Konto erstellen':'Sicher anmelden';
    $('dartAuthSubmit').textContent=signup?'Konto erstellen':'Anmelden';
    $('dartAuthMode').textContent=signup?'Zur Anmeldung':'Konto erstellen';
    $('dartAuthConfirmWrap').hidden=!signup;$('dartAuthConfirm').required=signup;
    $('dartAuthPassword').minLength=signup?12:1;
    $('dartAuthPassword').autocomplete=signup?'new-password':'current-password';
    $('dartAuthPassword').value='';$('dartAuthConfirm').value='';status('');
  }
  async function verifyAccess(){
    const ticket=++sequence;
    try{
      const {data,error}=await supabaseClient.auth.getUser();
      if(ticket!==sequence)return;
      if(error||!data?.user){
        const hadAccess=!!user||isAdmin;user=null;isAdmin=false;isMember=false;state.userId=null;state.playerId=null;if(window.dartPinClear)window.dartPinClear();state.epoch++;if(hadAccess)clearPrivateData();updateAdminUI();await fetchPlayersFromDb();
        return;
      }
      user=data.user;isMember=!user.is_anonymous;state.userId=isMember?user.id:null;
      if(isMember&&window.dartMemberCall){const profile=await window.dartMemberCall('profile');if(ticket!==sequence)return;state.playerId=profile.player_id;if(profile.name&&!document.getElementById('dartPinName').value)document.getElementById('dartPinName').value=profile.name;}
      const result=await supabaseClient.from('dartpro_admins').select('user_id').eq('user_id',user.id).maybeSingle();
      if(ticket!==sequence)return;
      const permitted=!result.error&&result.data?.user_id===user.id&&!user.is_anonymous;
      const wasAdmin=isAdmin;isAdmin=!!permitted;state.epoch++;
      if(wasAdmin&&!isAdmin){clearPrivateData();switchView('groups');}
      updateAdminUI();
      status(isAdmin?'Anmeldung erfolgreich. Du kannst Vereinsdaten bearbeiten.':result.error?'Die Freischaltung konnte nicht geprüft werden. Bitte erneut versuchen.':'Als Mitglied angemeldet. Zum Zählen wird eine Spieler-PIN benötigt.',!!result.error);
      await fetchPlayersFromDb();
    }catch(error){
      if(ticket!==sequence)return;
      isAdmin=false;isMember=false;state.userId=null;state.playerId=null;state.epoch++;clearPrivateData();updateAdminUI();
      status('Anmeldung konnte nicht geprüft werden. Bitte Verbindung prüfen.',true);
    }
  }
  function verify(){
    if(verifyPromise)return verifyPromise;
    verifyPromise=verifyAccess().finally(()=>{verifyPromise=null;});return verifyPromise;
  }
  async function logout(){
    if(busy)return;lockForm(true);
    try{
      const {error}=await supabaseClient.auth.signOut({scope:'local'});
      if(error){status('Abmelden fehlgeschlagen. Bitte erneut versuchen.',true);openDialog();return;}
      sequence++;state.epoch++;user=null;isAdmin=false;isMember=false;state.userId=null;state.playerId=null;if(window.dartPinClear)window.dartPinClear();clearPrivateData();updateAdminUI();switchView('groups');
      $('dartAuthPassword').value='';$('dartAuthConfirm').value='';status('Abgemeldet.');
      await fetchPlayersFromDb();
    }catch(error){status('Abmelden fehlgeschlagen. Bitte Verbindung prüfen.',true);}
    finally{lockForm(false);}
  }
  window.triggerAdminLogin=function(){if(isAdmin)return logout();openDialog();};
  // UI checks avoid local edits for spectators; database policies enforce the same rule.
  for(const name of ['submitFinalTurnScore','pressSingleDartKey','pressManualKey','setMatchStarter','bullOutStarter','undoLastThrow','syncMatchToSupabase','commitMatchStatsToDatabase','addDrink','resetTournament','savePlayerToDb','deletePlayerFromDb','resetPlayerStats','deleteLastDrinkForPlayer','deleteDrinkTransaction','settleDrinks','buildDynamicTournament']){
    const original=window[name];
    if(typeof original==='function')window[name]=function(...args){const adminOnly=['resetTournament','savePlayerToDb','deletePlayerFromDb','resetPlayerStats','deleteLastDrinkForPlayer','deleteDrinkTransaction','settleDrinks'].includes(name);const memberOnly=['addDrink','buildDynamicTournament'].includes(name);if(adminOnly?!isAdmin:memberOnly?!isMember:!window.dartCanScore()){if(!isMember)openDialog();else window.dartPinControls?.();return;}return original.apply(this,args);};
  }
  $('dartAuthForm').addEventListener('submit',async event=>{
    event.preventDefault();if(busy||!event.target.reportValidity())return;
    const email=$('dartAuthEmail').value.trim(),password=$('dartAuthPassword').value;
    if(signup&&password!==$('dartAuthConfirm').value){status('Die Passwörter stimmen nicht überein.',true);return;}
    lockForm(true);status(signup?'Konto wird angelegt …':'Anmeldung wird geprüft …');
    try{
      const {data,error}=signup?await supabaseClient.auth.signUp({email,password,options:{emailRedirectTo:'https://vereinsdartpro.netlify.app/bestaetigt.html'}}):await supabaseClient.auth.signInWithPassword({email,password});
      if(error){
        const messages={invalid_credentials:'E-Mail oder Passwort ist nicht korrekt.',email_not_confirmed:'Bitte zuerst deine E-Mail-Adresse bestätigen.',over_email_send_rate_limit:'Zu viele Anfragen. Bitte später erneut versuchen.',signup_disabled:'Neue Konten sind derzeit nicht freigegeben.',email_address_not_authorized:'Der E-Mail-Versand für diese Adresse muss zunächst eingerichtet werden.'};
        status(messages[error.code]||'Anmeldung oder Registrierung fehlgeschlagen. Bitte Angaben und Verbindung prüfen.',true);return;
      }
      $('dartAuthPassword').value='';$('dartAuthConfirm').value='';
      if(signup&&!data?.session){signup=false;resetMode();status('Bitte bestätige deine E-Mail über die Nachricht im Postfach. Danach hier anmelden und die Registrierung mit Spielername und Spiel-PIN abschließen.');}
      else{await verify();if(isMember){if(state.playerId||isAdmin){dialog.close();switchView('setup');}else{status('Bitte die Registrierung mit Spielername und Spiel-PIN abschließen.');document.getElementById('dartPinName').focus();}}}
    }catch(error){status('Keine Verbindung zur Anmeldung. Bitte erneut versuchen.',true);}
    finally{lockForm(false);}
  });
  $('dartAuthMode').addEventListener('click',()=>{signup=!signup;resetMode();});
  $('dartAuthClose').addEventListener('click',()=>{dialog.close();$('dartAuthPassword').value='';$('dartAuthConfirm').value='';});
  dialog.addEventListener('close',()=>{$('dartAuthPassword').value='';$('dartAuthConfirm').value='';$('dartOwnPin').value='';$('dartOwnPinConfirm').value='';});
  $('dartAuthLogout').addEventListener('click',logout);
  $('dartAuthRefresh').addEventListener('click',async()=>{if(busy)return;lockForm(true);try{await verify();}finally{lockForm(false);}});
  supabaseClient.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'){
      sequence++;state.epoch++;user=null;isAdmin=false;isMember=false;state.userId=null;state.playerId=null;if(window.dartPinClear)window.dartPinClear();clearPrivateData();updateAdminUI();switchView('groups');
    }
    // Keep Supabase async calls outside its auth callback to avoid auth-lock deadlocks.
    setTimeout(()=>{verify();},0);
  });
  const oldLoad=window.onload;
  window.onload=function(){if(typeof oldLoad==='function')oldLoad();resetMode();applyControls();verify();};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify();});
  setInterval(()=>{if(!document.hidden&&navigator.onLine&&user)verify();},60000);
})();

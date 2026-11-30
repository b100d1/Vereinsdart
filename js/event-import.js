/* Zusagen übernehmen: Wer für den Vereinsabend zugesagt hat, wird im Turnier-Setup ausgewählt. */
(function(){
'use strict';
const counter=document.getElementById('selectionCounter');if(!counter)return;
const btn=document.createElement('button');btn.type='button';btn.className='btn-sm btn-secondary';btn.textContent='📅 Zusagen vom Vereinsabend übernehmen';btn.hidden=true;
const note=document.createElement('p');note.setAttribute('role','status');note.className='club-note';
counter.before(btn,note);
const berlinDay=d=>new Date(d).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
function show(){btn.hidden=!(typeof isAdmin!=='undefined'&&isAdmin);}
setInterval(show,3000);show();
btn.onclick=async()=>{
  btn.disabled=true;note.textContent='Lade Zusagen …';
  try{
    const {data,error}=await supabaseClient.rpc('dart_growth',{action:'overview',p:{}});if(error)throw error;
    const now=Date.now(),events=(data.events||[]).filter(e=>!e.cancelled&&new Date(e.starts_at).getTime()>now-6*3600e3).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
    const today=berlinDay(now),ev=events.find(e=>berlinDay(e.starts_at)===today)||events[0];
    if(!ev){note.textContent='Kein anstehender Vereinsabend gefunden.';return;}
    const ids=(data.attendance||[]).filter(a=>a.event_id===ev.id&&a.response==='yes').map(a=>a.player_id).filter(id=>clubDatabase.some(p=>String(p.id)===String(id)));
    if(!ids.length){note.textContent=`Für „${ev.title}“ gibt es noch keine Zusagen.`;return;}
    const names=ids.map(id=>clubDatabase.find(p=>String(p.id)===String(id)).name);
    if(!confirm(`„${ev.title}“ (${new Date(ev.starts_at).toLocaleString('de-DE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'})}): ${names.length} Zusagen übernehmen?\n\n${names.join(', ')}\n\nDie bisherige Auswahl wird ersetzt.`))return;
    selectedPlayers.length=0;ids.forEach(id=>selectedPlayers.push(clubDatabase.find(p=>String(p.id)===String(id)).id));
    renderDatabaseSelection();note.textContent=`${names.length} Spieler übernommen.`;
  }catch(e){note.textContent='Zusagen konnten nicht geladen werden.';}
  finally{btn.disabled=false;}
};
})();

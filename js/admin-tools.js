/* Admin-Werkzeuge: Schulden-Erinnerung per Push einstellen und eine Sicherung der Vereinsdaten herunterladen. */
(function(){
'use strict';
const form=document.getElementById('paypalSettings');if(!form)return;
const tables=['players','bar_log','dartpro_payment_reports','dart_club_results','dart_tournament_archives','dart_club_seasons','dart_club_drinks','dart_club_lobbies','dart_club_entries','dartpro_members','matches','dart_board_history','dart_tournament_boards','dartpro_payment_settings','dartpro_push_settings'];
const box=document.createElement('section');box.className='admin-tools-box';box.hidden=true;
const title=document.createElement('h4');title.textContent='🔔 Erinnerung und 💾 Backup';
const enabledLabel=document.createElement('label'),enabled=document.createElement('input');enabled.type='checkbox';enabledLabel.append(enabled,' Wöchentliche Schulden-Erinnerung per Push (montags um ca. 18 Uhr)');
const limitLabel=document.createElement('label'),limit=document.createElement('input');limit.type='number';limit.min='1';limit.max='1000';limit.step='1';limitLabel.append('Ab offenem Betrag von ',limit,' €');
const save=document.createElement('button');save.type='button';save.className='btn-sm btn-primary';save.textContent='Erinnerung speichern';
const hint=document.createElement('p');hint.textContent='Erinnert werden nur Spieler mit aktivem Push. Wer eine Zahlung gemeldet hat, wird nicht erinnert.';
const status=document.createElement('p');status.setAttribute('role','status');
const backup=document.createElement('button');backup.type='button';backup.className='btn-sm btn-secondary';backup.textContent='💾 Backup herunterladen';
const backupHint=document.createElement('p');backupHint.textContent='Zusätzlich legt der Server jede Nacht automatisch eine Sicherung an und behält die letzten 14.';
box.append(title,enabledLabel,limitLabel,save,hint,status,backup,backupHint);form.after(box);
let loaded=false,busy=false;
async function load(){
  if(!isAdmin||loaded)return;
  try{const {data,error}=await supabaseClient.from('dartpro_push_settings').select('debt_reminders,debt_threshold_cents').eq('id',1).single();if(error)throw error;
    enabled.checked=!!data.debt_reminders;limit.value=String(Math.round(data.debt_threshold_cents/100));loaded=true;
  }catch(e){status.textContent='Einstellungen konnten nicht geladen werden.';}
}
save.onclick=async()=>{
  if(!isAdmin||busy)return;const euros=Number(limit.value);
  if(!Number.isInteger(euros)||euros<1||euros>1000){status.textContent='Bitte einen ganzen Betrag zwischen 1 und 1000 € eingeben.';return;}
  busy=true;save.disabled=true;
  try{const {data,error}=await supabaseClient.from('dartpro_push_settings').update({debt_reminders:enabled.checked,debt_threshold_cents:euros*100}).eq('id',1).select('id');
    if(error)throw error;if(data?.length!==1)throw Error('Keine Änderung gespeichert. Bitte Admin-Anmeldung prüfen.');
    status.textContent=enabled.checked?`Gespeichert: Erinnerung ab ${euros} € ist an.`:'Gespeichert: Erinnerung ist aus.';
  }catch(e){status.textContent='Speichern fehlgeschlagen: '+(e&&e.message||e);}finally{busy=false;save.disabled=false;}
};
backup.onclick=async()=>{
  if(!isAdmin||busy)return;busy=true;backup.disabled=true;status.textContent='Backup wird erstellt …';
  const out={},missing=[];
  try{
    for(const table of tables){
      const rows=[];let failed=false;
      for(let offset=0;;offset+=1000){
        const {data,error}=await supabaseClient.from(table).select('*').range(offset,offset+999);
        if(error){failed=true;break;}
        rows.push(...(data||[]));if((data||[]).length<1000)break;
      }
      if(failed)missing.push(table);else out[table]=rows;
    }
    const stamp=new Date().toISOString().slice(0,10),blob=new Blob([JSON.stringify({erstellt:new Date().toISOString(),tabellen:out},null,1)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`dartpro-backup-${stamp}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    status.textContent=missing.length?`Backup geladen. Nicht lesbar (fehlen in der Datei): ${missing.join(', ')}.`:`Backup geladen (${Object.keys(out).length} Tabellen).`;
  }catch(e){status.textContent='Backup fehlgeschlagen: '+(e&&e.message||e);}finally{busy=false;backup.disabled=false;}
};
const oldRender=window.renderBarInterface;
window.renderBarInterface=function(...args){const result=oldRender.apply(this,args);box.hidden=!isAdmin;if(isAdmin)load();else loaded=false;return result;};
})();

/* Hall of Fame: Rekorde des Vereins (nur Mitglieder). Daten kommen aus der Datenbankfunktion dartpro_hall_of_fame(). */
(function(){
'use strict';
const host=document.getElementById('view-stats');if(!host)return;
const fmt=iso=>{try{return new Date(iso).toLocaleDateString('de-DE',{timeZone:'Europe/Berlin'});}catch(_){return '';}};
const card=document.createElement('section');card.id='hall-of-fame';card.className='dg-card hof-card';card.hidden=true;
const h=document.createElement('h3');h.textContent='🏆 Hall of Fame';const body=document.createElement('div');card.append(h,body);host.append(card);
const medals=['🥇','🥈','🥉'];
function block(title,rows,line){
  const d=document.createElement('div');d.className='hof-block';const t=document.createElement('h4');t.textContent=title;d.append(t);
  if(!rows||!rows.length){const p=document.createElement('p');p.textContent='Noch keine Daten.';d.append(p);return d;}
  rows.forEach((r,i)=>{const p=document.createElement('p');p.textContent=(medals[i]||'')+' '+line(r);d.append(p);});return d;
}
let loading=false,loadedAt=0;
async function load(){
  const member=typeof isMember!=='undefined'&&isMember;card.hidden=!member;if(!member||loading||Date.now()-loadedAt<60000)return;
  loading=true;
  try{
    const {data,error}=await supabaseClient.rpc('dartpro_hall_of_fame');if(error)throw error;
    body.replaceChildren(
      block('Höchster Besuch (3 Darts)',data.highest_visit,r=>`${r.name}: ${r.score} (${fmt(r.played_at)})`),
      block('180er',data.maximums,r=>`${r.name}: ${r.n}×`),
      block('Höchstes Checkout',data.highest_checkout,r=>`${r.name}: ${r.checkout} (${fmt(r.played_at)})`),
      block('Bester Average (ein Spiel)',data.best_avg,r=>`${r.name}: ${Number(r.avg).toFixed(1)} (${fmt(r.played_at)})`),
      block('Meiste Siege',data.most_wins,r=>`${r.name}: ${r.wins} Siege aus ${r.games} Spielen`));
    loadedAt=Date.now();
  }catch(e){body.textContent='Hall of Fame konnte nicht geladen werden.';}
  finally{loading=false;}
}
const old=window.switchView;
if(typeof old==='function')window.switchView=function(){const r=old.apply(this,arguments);setTimeout(load,50);return r;};
setInterval(load,5000);load();
})();

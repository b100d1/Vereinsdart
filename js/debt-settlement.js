/* Open balances span all dates; settlements target exactly the reviewed booking IDs. */
(function(){
'use strict';
const $=id=>document.getElementById(id),esc=escapeHtml;
const cents=t=>Math.round(Number(t.amount||0)*100),money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const when=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'Datum unbekannt':d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});};
function groups(){const map=new Map();for(const t of barTransactions){if(t.status!=='open')continue;const key=t.player_id!=null?'player:'+t.player_id:'booking:'+t.id;if(!map.has(key))map.set(key,{key,name:clubDatabase.find(p=>String(p.id)===String(t.player_id))?.name||t.player_name||'Ehemaliger Spieler',items:[],total:0});const g=map.get(key);g.items.push(t);g.total+=cents(t);}
return [...map.values()].map(g=>({...g,items:g.items.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at))})).sort((a,b)=>new Date(a.items[0].created_at)-new Date(b.items[0].created_at));}
let settling=false;
async function settle(items,method,name){
 if(!isAdmin){triggerAdminLogin();return;}if(settling||!items.length)return;
 if(!['paid','paypal'].includes(method))throw Error('Ungültige Zahlungsart');
 const total=items.reduce((n,t)=>n+cents(t),0),ids=items.map(t=>t.id);
 if(!confirm(`${name}: ${money(total)} für ${items.length} Buchung(en) als bezahlt markieren?\n${method==='paypal'?'Bitte den tatsächlichen PayPal-Zahlungseingang zuerst prüfen.':'Bitte nur bestätigen, wenn das Geld eingegangen ist.'}`))return;
 settling=true;
 try{
  const {data,error}=await supabaseClient.from('bar_log').update({status:method}).in('id',ids).eq('status','open').select('id');
  if(error)throw error;
  await fetchBarTransactionsFromDb();
  if((data||[]).length!==ids.length)alert('Einige Buchungen wurden zwischenzeitlich geändert. Die offenen Beträge wurden neu geladen.');
 }catch(e){alert('Zahlung konnte nicht vermerkt werden: '+e.message);}finally{settling=false;}
}
window.settleDrinks=async function(playerId,method){const items=barTransactions.filter(t=>t.status==='open'&&String(t.player_id)===String(playerId));return settle(items,method,findPlayerById(playerId)?.name||items[0]?.player_name||'Spieler');};
const oldRender=window.renderBarInterface;
window.renderBarInterface=function(){
 oldRender();if(!isMember)return;const summary=$('barOpenDebtsSummary'),all=groups(),opened=new Set([...summary.querySelectorAll('details[open]')].map(el=>el.dataset.debtGroup));
 summary.innerHTML=all.length?`<div class="debt-total">${money(all.reduce((n,g)=>n+g.total,0))}<small>offen · ${all.length} Personen · alle Tage</small></div>`+all.map((g,i)=>`<article class="debt-card"><div class="debt-head"><strong>${esc(g.name)}</strong><b>${money(g.total)}</b></div><p>Offen seit ${esc(when(g.items[0].created_at))} · ${g.items.length} Buchung(en)</p><details data-debt-group="${esc(g.key)}" ${opened.has(g.key)?'open':''}><summary>Datum und einzelne Buchungen</summary>${g.items.map((t,j)=>`<div class="debt-item"><div><strong>${esc(when(t.created_at))}</strong><small>${t.drink_label?escapeHtml(t.drink_label):(t.type==='bier'?'Bier':'Anti-Alk')} · ${money(cents(t))}</small></div><button type="button" ${isAdmin?'':'hidden'} class="btn-sm btn-secondary" data-debt-person="${i}" data-debt-item="${j}">Bezahlt</button></div>`).join('')}</details><div class="debt-actions" ${isAdmin?'':'style="display:none"'}><button type="button" class="btn-sm btn-primary" data-debt-settle="${i}" data-method="paid">Barzahlung erhalten</button><button type="button" class="btn-sm btn-secondary" data-debt-settle="${i}" data-method="paypal">PayPal-Eingang geprüft</button></div><button type="button" class="btn-sm debt-paypal" data-paypal-cents="${g.total}" ${window.dartPayPal?.url?'':'disabled'}>Mit PayPal bezahlen · ${money(g.total)}</button></article>`).join(''):'Keine offenen Beträge – auch nicht aus früheren Tagen.';
 summary.querySelectorAll('[data-debt-settle]').forEach(b=>b.onclick=()=>{const g=all[Number(b.dataset.debtSettle)];settle(g.items,b.dataset.method,g.name);});
 summary.querySelectorAll('[data-debt-item]').forEach(b=>b.onclick=()=>{const g=all[Number(b.dataset.debtPerson)];settle([g.items[Number(b.dataset.debtItem)]],'paid',g.name);});
 const log=$('barLogContainer');log.innerHTML=barTransactions.length?barTransactions.slice(0,50).map(t=>`<div class="debt-history"><span>${esc(when(t.created_at))}</span><strong>${esc(t.player_name||'Spieler')}</strong><span>${t.drink_label?escapeHtml(t.drink_label):(t.type==='bier'?'Bier':'Anti-Alk')} · ${money(cents(t))}</span><b>${t.status==='open'?'Offen':t.status==='paypal'?'Bezahlt · PayPal':t.status==='paid'?'Bezahlt · Bar':esc(t.status)}</b></div>`).join(''):'Noch keine Buchungen.';
};
window.dartDebtTools={groups};
})();

/* Zahlungsmeldung: Mitglieder melden eine PayPal-Zahlung, Admins bestätigen sie wie bisher. Ein Klick bucht nie automatisch aus. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const cents=t=>Math.round(Number(t.amount||0)*100),money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const when=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});};
let reports=new Map(),loading=false,pending=null,prompting=false,lastSignature='';
const mine=g=>window.dartAuth?.playerId!=null&&g.items.length&&String(g.items[0].player_id)===String(window.dartAuth.playerId);
function groupsNow(){return window.dartDebtTools?.groups?.()||[];}
async function loadReports(){
  if(loading||!isMember||document.hidden)return;loading=true;
  try{
    const {data,error}=await supabaseClient.from('dartpro_payment_reports').select('booking_id,reported_at').order('reported_at',{ascending:false}).limit(1000);
    if(error)throw error;
    const next=new Map((data||[]).map(r=>[String(r.booking_id),r.reported_at])),signature=[...next.keys()].sort().join(',');
    reports=next;
    if(signature!==lastSignature){lastSignature=signature;if(typeof renderBarInterface==='function')renderBarInterface();}
  }catch(_){}finally{loading=false;}
}
async function report(items){
  const ids=items.filter(t=>t.status==='open').map(t=>t.id);if(!ids.length)return;
  try{
    const {error}=await supabaseClient.rpc('dartpro_report_payment',{p_ids:ids});
    if(error)throw error;
    await loadReports();lastSignature='';await loadReports();
  }catch(e){alert('Meldung konnte nicht gesendet werden: '+(e&&e.message||e));}
}
function decorate(){
  const summary=$('barOpenDebtsSummary');if(!summary||!isMember)return;
  const groups=groupsNow(),cards=summary.querySelectorAll('.debt-card');
  if(isAdmin&&groups.length>1&&!summary.querySelector('.debt-top')){
    const top=[...groups].sort((a,b)=>b.total-a.total).slice(0,3),line=document.createElement('p');line.className='debt-top';
    line.textContent='Höchste offene Beträge: '+top.map(g=>`${g.name} ${money(g.total)}`).join(' · ');
    summary.querySelector('.debt-total')?.after(line);
  }
  cards.forEach((card,i)=>{
    const g=groups[i];if(!g||card.querySelector('.pay-report'))return;
    const reported=g.items.filter(t=>reports.has(String(t.id)));
    const unreported=g.items.filter(t=>!reports.has(String(t.id)));
    card.classList.add(g.total>=2000?'debt-level-high':g.total>=500?'debt-level-warn':'debt-level-ok');
    const box=document.createElement('div');box.className='pay-report';
    if(reported.length){
      const at=reported.map(t=>reports.get(String(t.id))).sort().pop();
      const p=document.createElement('p');p.className='pay-reported';p.setAttribute('role','status');
      const sum=reported.reduce((n,t)=>n+cents(t),0);
      p.textContent=isAdmin?`💶 Zahlung gemeldet (${money(sum)}, ${when(at)}) – bitte PayPal-Eingang prüfen und bestätigen.`:`💶 Zahlung gemeldet (${money(sum)}, ${when(at)}) – wartet auf Bestätigung durch einen Admin.`;
      box.append(p);card.classList.add('has-report');
    }
    if(!isAdmin&&mine(g)&&unreported.length){
      const b=document.createElement('button');b.type='button';b.className='btn-sm btn-secondary pay-report-button';
      b.textContent=`✅ Ich habe bezahlt · ${money(unreported.reduce((n,t)=>n+cents(t),0))}`;
      b.onclick=()=>{if(confirm(`Du meldest, dass du ${money(unreported.reduce((n,t)=>n+cents(t),0))} bezahlt hast. Ein Admin prüft den Zahlungseingang und bucht die Getränke dann aus.\n\nZahlung jetzt melden?`))report(unreported);};
      box.append(b);
    }
    if(box.childNodes.length)card.append(box);
  });
}
const oldRender=window.renderBarInterface;
window.renderBarInterface=function(...args){const result=oldRender.apply(this,args);try{decorate();}catch(_){}return result;};
/* Nach dem PayPal-Klick bei der Rückkehr in die App nachfragen, ob die Zahlung abgeschlossen wurde. */
document.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-paypal-cents]');if(!button||button.disabled||!isMember)return;
  const card=button.closest('.debt-card'),cards=[...document.querySelectorAll('#barOpenDebtsSummary .debt-card')];
  const g=groupsNow()[cards.indexOf(card)];
  if(g&&!isAdmin&&mine(g))pending={ids:g.items.filter(t=>!reports.has(String(t.id))).map(t=>String(t.id)),at:Date.now()};
},true);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){return;}
  loadReports();
  if(!pending||prompting||Date.now()-pending.at<4000)return;
  const info=pending;pending=null;
  if(Date.now()-info.at>2*60*60*1000)return;
  const items=barTransactions.filter(t=>t.status==='open'&&info.ids.includes(String(t.id))&&!reports.has(String(t.id)));
  if(!items.length)return;
  prompting=true;
  setTimeout(()=>{
    const total=money(items.reduce((n,t)=>n+cents(t),0));
    if(confirm(`Hast du die PayPal-Zahlung über ${total} abgeschlossen?\n\nMit „OK“ meldest du sie dem Admin. Er prüft den Eingang und bucht deine Getränke aus. Mit „Abbrechen“ passiert nichts.`))report(items);
    prompting=false;
  },400);
});
setInterval(loadReports,20000);window.addEventListener('focus',loadReports);
loadReports();
})();

/* DartPro 0.76 – Getränkekasse mit Monatsabschluss (nur Admin).
   Monat wählen → gebucht / bar bezahlt / PayPal / offen, Top-Getränke, offene Deckel je Mitglied
   mit freundlicher Erinnerung (WhatsApp/Teilen) und CSV für den Kassenwart. Nur Anzeige aus bar_log. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>(Math.round(n*100)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const TZ='Europe/Berlin';
const monthKey=d=>new Date(d).toLocaleDateString('sv-SE',{timeZone:TZ}).slice(0,7);
const monthName=k=>{const [y,m]=k.split('-').map(Number);return new Date(Date.UTC(y,m-1,15)).toLocaleDateString('de-DE',{month:'long',year:'numeric',timeZone:'UTC'});};
const rows=()=>typeof barTransactions!=='undefined'&&Array.isArray(barTransactions)?barTransactions:[];
const pname=r=>(typeof clubDatabase!=='undefined'&&clubDatabase.find(p=>String(p.id)===String(r.player_id))?.name)||r.player_name||'Mitglied';
function summary(list,key){
 const m=list.filter(r=>monthKey(r.created_at)===key),sum=f=>m.filter(f).reduce((n,r)=>n+Number(r.amount||0),0);
 const drinks=new Map();for(const r of m){const k=r.drink_label||'Getränk';drinks.set(k,(drinks.get(k)||0)+1);}
 const people=new Map();for(const r of m){const k=String(r.player_id);const x=people.get(k)||{name:pname(r),total:0,open:0,n:0};x.total+=Number(r.amount||0);x.n++;if(r.status==='open')x.open+=Number(r.amount||0);people.set(k,x);}
 return {key,count:m.length,total:sum(()=>true),cash:sum(r=>r.status==='paid'),paypal:sum(r=>r.status==='paypal'),open:sum(r=>r.status==='open'),
  drinks:[...drinks.entries()].sort((a,b)=>b[1]-a[1]),people:[...people.values()].sort((a,b)=>b.total-a.total),rows:m};}
function openAll(list){const by=new Map();for(const r of list){if(r.status!=='open')continue;const k=String(r.player_id);const x=by.get(k)||{id:k,name:pname(r),open:0,n:0,oldest:r.created_at};x.open+=Number(r.amount||0);x.n++;if(new Date(r.created_at)<new Date(x.oldest))x.oldest=r.created_at;by.set(k,x);}
 return [...by.values()].filter(x=>x.open>0.004).sort((a,b)=>b.open-a.open);}
function reminder(x){const first=String(x.name).split(' ')[0];
 return `Hallo ${first} 👋\nkleine freundliche Erinnerung vom TV 1880 Dart: Auf deinem Getränkedeckel sind noch ${eur(x.open)} offen (${x.n} ${x.n===1?'Buchung':'Buchungen'}).\nDu kannst in der App unter „Getränke“ direkt bezahlen – oder beim nächsten Training bar. Danke dir & gut Darts! 🎯🍻`;}
function share(text){if(navigator.share){navigator.share({text}).catch(()=>{});return;}location.href='https://wa.me/?text='+encodeURIComponent(text);}
function csv(s){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const lines=[['Datum','Mitglied','Getränk','Betrag','Status'].map(q).join(';')].concat(s.rows.slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).map(r=>[new Date(r.created_at).toLocaleString('de-DE',{timeZone:TZ}),pname(r),r.drink_label||'',String(Number(r.amount||0).toFixed(2)).replace('.',','),r.status==='paid'?'bar bezahlt':r.status==='paypal'?'PayPal':'offen'].map(q).join(';')));
 lines.push('',[q('Summe'),'','',q(s.total.toFixed(2).replace('.',',')),''].join(';'));
 const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`Getraenkekasse-${s.key}.csv`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
let sec=null,sel=null,lastSig='';
function mount(){const view=$('view-bar');if(!view)return null;if(!sec){sec=document.createElement('section');sec.id='km-box';sec.className='board-section km-box';sec.hidden=true;}
 if(!sec.isConnected){const log=$('barLogContainer')?.closest('.board-section');if(log)log.before(sec);else view.append(sec);}return sec;}
function render(force){
 const el=mount();if(!el)return;const admin=typeof isAdmin!=='undefined'&&isAdmin;
 if(!admin||!window.dartBarState?.loaded){el.hidden=true;return;}
 const list=rows();const keys=[...new Set(list.map(r=>monthKey(r.created_at)))].sort().reverse();const now=monthKey(Date.now());if(!keys.includes(now))keys.unshift(now);
 if(!sel||!keys.includes(sel))sel=keys[0];
 const sig=list.length+'|'+list[0]?.id+'|'+list.filter(r=>r.status==='open').length+'|'+sel;if(sig===lastSig&&!force)return;lastSig=sig;
 const s=summary(list,sel),open=openAll(list),openSum=open.reduce((n,x)=>n+x.open,0);
 const pct=v=>s.total?Math.round(100*v/s.total):0;
 el.innerHTML=`<div class="board-title">🧾 Kasse · Monatsabschluss</div>
 <div class="km-head"><select id="km-month" aria-label="Monat">${keys.map(k=>`<option value="${k}"${k===sel?' selected':''}>${esc(monthName(k))}${k===now?' (läuft)':''}</option>`).join('')}</select><button type="button" class="btn-sm btn-secondary" id="km-csv"${s.count?'':' disabled'}>⬇ CSV</button></div>
 <div class="km-kpis"><div><small>Gebucht</small><b>${eur(s.total)}</b><em>${s.count} Getränke</em></div><div><small>Bar bezahlt</small><b>${eur(s.cash)}</b><em>${pct(s.cash)} %</em></div><div><small>PayPal</small><b>${eur(s.paypal)}</b><em>${pct(s.paypal)} %</em></div><div class="${s.open>0.004?'warn':''}"><small>Noch offen</small><b>${eur(s.open)}</b><em>${pct(s.open)} %</em></div></div>
 ${s.total?`<div class="km-bar" aria-hidden="true"><i style="width:${pct(s.cash)}%" class="c"></i><i style="width:${pct(s.paypal)}%" class="p"></i><i style="width:${pct(s.open)}%" class="o"></i></div>`:''}
 ${s.drinks.length?`<p class="km-drinks">${s.drinks.slice(0,5).map(([d,n])=>`<span>${esc(d)} <b>${n}×</b></span>`).join('')}</p>`:'<p class="km-empty">In diesem Monat noch keine Buchungen.</p>'}
 <h5 class="km-sub">Offene Deckel · gesamt ${eur(openSum)}</h5>
 ${open.length?`<div class="km-open">${open.map(x=>`<div class="km-row"><span><b>${esc(x.name)}</b><small>${x.n} offen · seit ${new Date(x.oldest).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',timeZone:TZ})}</small></span><strong>${eur(x.open)}</strong><button type="button" data-km-remind="${esc(x.id)}" aria-label="Erinnerung an ${esc(x.name)}">💬 Erinnern</button></div>`).join('')}</div>`:'<p class="km-empty">Alle Deckel bezahlt. 🎉</p>'}`;
 el.hidden=false;}
document.addEventListener('change',e=>{if(e.target.id==='km-month'){sel=e.target.value;render(true);}});
document.addEventListener('click',e=>{
 if(e.target.closest('#km-csv')){csv(summary(rows(),sel));return;}
 const b=e.target.closest('[data-km-remind]');if(b){const x=openAll(rows()).find(o=>o.id===b.dataset.kmRemind);if(x)share(reminder(x));}});
window.dpKasseMonat={summary,openAll,reminder,render};
const old=window.renderBarInterface;
if(typeof old==='function'){window.renderBarInterface=function(){const r=old.apply(this,arguments);try{render();}catch(_){}return r;};}
setInterval(()=>{if(!document.hidden&&$('view-bar')?.style.display!=='none')render();},4000);
})();

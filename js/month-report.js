/* Monatsabrechnung (nur Admin): Getränke pro Spieler und Monat, mit CSV-Download und Druck/PDF. Rechnet im Browser aus den geladenen Buchungen. */
(function(){
'use strict';
const anchor=document.getElementById('paypalSettings');if(!anchor)return;
const box=document.createElement('section');box.className='admin-tools-box month-report';box.hidden=true;
const h=document.createElement('h4');h.textContent='🧾 Monatsabrechnung';
const month=document.createElement('input');month.type='month';month.value=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}).slice(0,7);
const show=document.createElement('button');show.type='button';show.className='btn-sm btn-primary';show.textContent='Anzeigen';
const csv=document.createElement('button');csv.type='button';csv.className='btn-sm btn-secondary';csv.textContent='CSV';
const pr=document.createElement('button');pr.type='button';pr.className='btn-sm btn-secondary';pr.textContent='Drucken / PDF';
const wrap=document.createElement('div');wrap.className='club-actions';wrap.append(month,show,csv,pr);
const out=document.createElement('div');out.className='month-report-out';
box.append(h,wrap,out);anchor.after(box);
const cents=t=>Math.round(Number(t.amount||0)*100);
const eur=c=>(c/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const dec=c=>(c/100).toFixed(2).replace('.',',');
const day=t=>new Date(t.created_at).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}).slice(0,7);
function data(){
  const m=new Map(),T={beer:0,soft:0,sum:0,cash:0,pp:0,open:0};
  for(const t of barTransactions){if(day(t)!==month.value)continue;
    const key=t.player_id!=null?'p'+t.player_id:'b'+t.id;
    if(!m.has(key))m.set(key,{name:clubDatabase.find(p=>String(p.id)===String(t.player_id))?.name||t.player_name||'Ehemaliger Spieler',beer:0,soft:0,sum:0,cash:0,pp:0,open:0});
    const r=m.get(key),c=cents(t);t.type==='bier'?r.beer++:r.soft++;r.sum+=c;
    if(t.status==='paid')r.cash+=c;else if(t.status==='paypal')r.pp+=c;else r.open+=c;}
  const rows=[...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'de'));
  rows.forEach(r=>{for(const k of Object.keys(T))T[k]+=r[k];});return{rows,T};
}
const title=()=>{const[y,mo]=month.value.split('-');return new Date(+y,+mo-1,1).toLocaleDateString('de-DE',{month:'long',year:'numeric'});};
function render(){
  const {rows,T}=data();out.replaceChildren();
  if(!rows.length){out.textContent='Keine Buchungen in diesem Monat.';return;}
  const tbl=document.createElement('table');tbl.className='mini-table';
  const head=['Spieler','Bier','Anti-Alk','Summe','Bar bezahlt','PayPal bezahlt','Offen'];
  const tr0=tbl.createTHead().insertRow();head.forEach(x=>{const th=document.createElement('th');th.textContent=x;tr0.append(th);});
  const tb=tbl.createTBody();
  const add=(r,bold)=>{const tr=tb.insertRow();[r.name,r.beer,r.soft,eur(r.sum),eur(r.cash),eur(r.pp),eur(r.open)].forEach(v=>{const td=tr.insertCell();td.textContent=v;if(bold)td.style.fontWeight='bold';});};
  rows.forEach(r=>add(r));add({name:'Gesamt',...T},true);
  const t=document.createElement('h5');t.textContent='Abrechnung '+title();out.append(t,tbl);
}
show.onclick=render;
csv.onclick=()=>{
  const {rows,T}=data();if(!rows.length){out.textContent='Keine Buchungen in diesem Monat.';return;}
  const q=s=>'"'+String(s).replace(/"/g,'""')+'"';
  const lines=[['Spieler','Bier','Anti-Alk','Summe EUR','Bar bezahlt EUR','PayPal bezahlt EUR','Offen EUR'].map(q).join(';')];
  [...rows,{name:'Gesamt',...T}].forEach(r=>lines.push([q(r.name),r.beer,r.soft,dec(r.sum),dec(r.cash),dec(r.pp),dec(r.open)].join(';')));
  const blob=new Blob(['﻿'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`dartpro-abrechnung-${month.value}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
};
pr.onclick=()=>{render();document.body.classList.add('printing-month-report');const done=()=>{document.body.classList.remove('printing-month-report');window.removeEventListener('afterprint',done);};window.addEventListener('afterprint',done);window.print();};
setInterval(()=>{box.hidden=!(typeof isAdmin!=='undefined'&&isAdmin);},3000);
})();

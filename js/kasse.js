/* Turnierkasse (nur Admin): Startgeld einsammeln, Preisgelder aufteilen und buchen, Kassenstand und CSV. Daten in dartpro_kasse (nur Admins lesbar). */
(function(){
'use strict';
let sec=null,booted=false;
const eur=c=>(c/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const nm=id=>clubDatabase.find(p=>Number(p.id)===Number(id))?.name||'Spieler';
const el=(t,text,cls)=>{const e=document.createElement(t);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
function labeled(text,input){const l=document.createElement('label');l.append(text+' ',input);return l;}
function build(view){
  sec=el('section',null,'dg-card admin-section');sec.append(el('h3','🏆 Turnierkasse'));
  const fee=Object.assign(document.createElement('input'),{type:'number',min:'0',step:'0.5',value:'2',inputMode:'decimal'});
  const names=el('div',null,'kasse-players');
  const quick=el('div',null,'club-actions'),fromSel=el('button','Aus Turnier-Auswahl','btn-sm btn-secondary'),allBtn=el('button','Alle','btn-sm btn-secondary'),noneBtn=el('button','Keine','btn-sm btn-secondary');
  [fromSel,allBtn,noneBtn].forEach(b=>b.type='button');quick.append(fromSel,allBtn,noneBtn);
  const pct=[50,30,20].map(v=>Object.assign(document.createElement('input'),{type:'number',min:'0',max:'100',step:'1',value:String(v)}));
  const pctRow=el('div',null,'club-row');pct.forEach((i,k)=>pctRow.append(labeled(`Platz ${k+1} (%)`,i)));
  const win=[0,1,2].map(()=>document.createElement('select'));
  const winRow=el('div',null,'club-row');win.forEach((s,k)=>winRow.append(labeled(`Platz ${k+1}`,s)));
  const calc=el('p',null,'kasse-calc'),msg=el('p');msg.setAttribute('role','status');
  const bookFee=el('button','Startgeld buchen','btn-sm btn-primary'),bookPrize=el('button','Preisgelder buchen','btn-sm btn-secondary');[bookFee,bookPrize].forEach(b=>b.type='button');
  const acts=el('div',null,'club-actions');acts.append(bookFee,bookPrize);
  const other=el('div',null,'club-row'),oTitle=Object.assign(document.createElement('input'),{type:'text',maxLength:60,placeholder:'z. B. Pokal gekauft'}),oAmt=Object.assign(document.createElement('input'),{type:'number',step:'0.5',placeholder:'+ Einnahme / − Ausgabe'});
  const oBtn=el('button','Buchen','btn-sm btn-secondary');oBtn.type='button';other.append(labeled('Sonstige Buchung',oTitle),oAmt,oBtn);
  const ledger=el('div',null,'kasse-ledger'),csv=el('button','CSV','btn-sm btn-secondary');csv.type='button';
  sec.append(labeled('Startgeld pro Spieler (€)',fee),el('p','Teilnehmer:'),quick,names,calc,el('h4','Preisgelder'),pctRow,winRow,acts,other,msg,el('h4','Kassenbuch'),ledger,csv);
  view.append(sec);
  let rows=[];const checks=new Map();
  function renderNames(){
    names.replaceChildren();checks.clear();
    for(const p of clubDatabase){const l=document.createElement('label');l.className='kasse-player';const c=document.createElement('input');c.type='checkbox';c.onchange=update;checks.set(Number(p.id),c);l.append(c,' '+p.name);names.append(l);}
    for(const s of win){const keep=s.value;s.replaceChildren(new Option('–',''));for(const p of clubDatabase)s.add(new Option(p.name,String(p.id)));s.value=keep;}
  }
  const picked=()=>[...checks].filter(([,c])=>c.checked).map(([id])=>id);
  const cents=v=>Math.round(Number(String(v).replace(',','.'))*100);
  function update(){const n=picked().length,f=cents(fee.value),pot=n*(Number.isFinite(f)?f:0);const sum=pct.reduce((a,i)=>a+(Number(i.value)||0),0);
    calc.textContent=`${n} Teilnehmer · Topf ${eur(pot)} · Aufteilung ${pct.map(i=>eur(Math.round(pot*(Number(i.value)||0)/100))).join(' / ')}${sum>100?' ⚠ Summe über 100 %':''}`;}
  [fee,...pct].forEach(i=>i.oninput=update);
  fromSel.onclick=()=>{const ids=new Set((typeof selectedPlayers!=='undefined'?selectedPlayers:[]).map(Number));checks.forEach((c,id)=>c.checked=ids.has(id));update();};
  allBtn.onclick=()=>{checks.forEach(c=>c.checked=true);update();};noneBtn.onclick=()=>{checks.forEach(c=>c.checked=false);update();};
  async function insert(list){const {error}=await supabaseClient.from('dartpro_kasse').insert(list);if(error)throw error;await load();}
  bookFee.onclick=async()=>{const f=cents(fee.value),ids=picked();if(!ids.length||!(f>0)){msg.textContent='Bitte Startgeld und Teilnehmer wählen.';return;}
    if(!confirm(`Startgeld ${eur(f)} für ${ids.length} Spieler buchen (${eur(f*ids.length)})?`))return;bookFee.disabled=true;
    try{await insert(ids.map(id=>({kind:'startgeld',player_id:id,title:'Startgeld '+today(),amount_cents:f,booked_on:today()})));msg.textContent='Startgeld gebucht.';}catch(e){msg.textContent='Buchen fehlgeschlagen: '+(e&&e.message||e);}finally{bookFee.disabled=false;}};
  bookPrize.onclick=async()=>{const f=cents(fee.value),pot=picked().length*f,sum=pct.reduce((a,i)=>a+(Number(i.value)||0),0);
    if(!(pot>0)){msg.textContent='Bitte zuerst Teilnehmer und Startgeld wählen.';return;}if(sum>100){msg.textContent='Die Prozentsumme darf nicht über 100 liegen.';return;}
    const list=[];win.forEach((s,k)=>{const amt=Math.round(pot*(Number(pct[k].value)||0)/100);if(s.value&&amt>0)list.push({kind:'preis',player_id:Number(s.value),title:`Preisgeld Platz ${k+1} `+today(),amount_cents:-amt,booked_on:today()});});
    if(!list.length){msg.textContent='Bitte Platzierungen wählen.';return;}
    if(!confirm('Preisgelder buchen?\n\n'+list.map(x=>`${nm(x.player_id)}: ${eur(-x.amount_cents)}`).join('\n')))return;bookPrize.disabled=true;
    try{await insert(list);msg.textContent='Preisgelder gebucht.';}catch(e){msg.textContent='Buchen fehlgeschlagen: '+(e&&e.message||e);}finally{bookPrize.disabled=false;}};
  oBtn.onclick=async()=>{const a=cents(oAmt.value),t=oTitle.value.trim();if(!t||!Number.isFinite(a)||a===0){msg.textContent='Bitte Text und Betrag eingeben.';return;}
    try{await insert([{kind:'sonstig',title:t,amount_cents:a,booked_on:today()}]);oTitle.value='';oAmt.value='';msg.textContent='Gebucht.';}catch(e){msg.textContent='Buchen fehlgeschlagen: '+(e&&e.message||e);}};
  async function load(){
    const {data,error}=await supabaseClient.from('dartpro_kasse').select('id,booked_on,kind,player_id,title,amount_cents').order('booked_on',{ascending:false}).order('id',{ascending:false}).limit(500);
    if(error){ledger.textContent='Kassenbuch konnte nicht geladen werden.';return;}rows=data||[];
    const total=rows.reduce((n,r)=>n+r.amount_cents,0);ledger.replaceChildren(el('p','Kassenstand: '+eur(total),'kasse-total'));
    rows.slice(0,15).forEach(r=>{const p=el('p');p.className='kasse-row';p.append(`${r.booked_on.split('-').reverse().join('.')} · ${r.title}${r.player_id?' · '+nm(r.player_id):''} · ${r.amount_cents>0?'+':''}${eur(r.amount_cents)} `);
      const d=el('button','Löschen','btn-sm btn-danger');d.type='button';d.onclick=async()=>{if(!confirm('Buchung löschen?'))return;const {error:e}=await supabaseClient.from('dartpro_kasse').delete().eq('id',r.id);if(e)msg.textContent='Löschen fehlgeschlagen.';else load();};p.append(d);ledger.append(p);});
  }
  csv.onclick=()=>{const q=s=>'"'+String(s).replace(/"/g,'""')+'"';const lines=[['Datum','Art','Spieler','Text','Betrag EUR'].map(q).join(';')];
    rows.forEach(r=>lines.push([q(r.booked_on),q(r.kind),q(r.player_id?nm(r.player_id):''),q(r.title),(r.amount_cents/100).toFixed(2).replace('.',',')].join(';')));
    const blob=new Blob(['﻿'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`dartpro-kasse-${today()}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);};
  sec.refresh=()=>{if(checks.size!==clubDatabase.length)renderNames();update();load();};
  sec.refresh();
}
function tick(){
  const admin=typeof isAdmin!=='undefined'&&isAdmin,view=document.getElementById('view-verwaltung');
  if(!view)return;
  if(admin&&!sec)build(view);
  if(sec){sec.hidden=!admin;if(admin&&!booted){booted=true;}}
}
setInterval(tick,2000);
const old=window.switchView;if(typeof old==='function')window.switchView=function(v){const r=old.apply(this,arguments);if(v==='verwaltung'&&sec){setTimeout(()=>sec.refresh(),80);}return r;};
})();

/* DartPro 0.75c – Getränkeseite neu.
   Statt Tabelle mit Auswahlmenü: eine Karte je Mitglied mit großem Namen, offenem Betrag und einer Taste je Getränk.
   Eine Taste wählt das Getränk im (versteckten) Originalformular und löst dessen Buchung aus – Sicherheitsabfrage,
   Server-Aufruf und Rechte bleiben unverändert. Eigene Karte oben, Suche ab 7 Mitgliedern, Toast statt Hinweisfenster. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const view=$('view-bar'),body=$('barMembersTableBody');if(!view||!body)return;
const ICONS=[[/radler|alster/i,'🍋'],[/weizen|hefe/i,'🍺'],[/bier|pils|export|helles/i,'🍺'],[/wein|rosé|rose/i,'🍷'],[/sekt|prosecco/i,'🥂'],[/kurz|schnaps|korn|jäger|shot|likör/i,'🥃'],[/cola|fanta|sprite|limo|mezzo|spezi/i,'🥤'],[/wasser|sprudel/i,'💧'],[/saft|schorle/i,'🧃'],[/kaffee|espresso|tee/i,'☕'],[/energy|red ?bull/i,'⚡'],[/chips|snack|wurst|brezel/i,'🥨']];
const icon=l=>(ICONS.find(([r])=>r.test(l))||[0,'🍹'])[1];
const table=body.closest('table'),wrap=table?.parentElement,section=table?.closest('.board-section');
const box=document.createElement('div');box.id='bar-cards';box.className='bar-cards';
let q='';
function rows(){
 return [...body.querySelectorAll('tr')].map(tr=>{const sel=tr.querySelector('[data-club-drink-for]'),btn=tr.querySelector('[data-club-book]'),td=tr.querySelectorAll('td');if(!sel||!btn)return null;
  return {id:sel.dataset.clubDrinkFor,name:td[0]?.textContent.trim()||'',open:td[1]?.textContent.trim()||'',amount:td[2]?.textContent.trim()||'',sel,btn,
   drinks:[...sel.options].map(o=>{const [label,price]=o.textContent.split(' · ');return {v:o.value,label:(label||'').trim(),price:(price||'').trim()};})};}).filter(Boolean);
}
let key='';
function render(){
 if(!section)return;
 if(!box.isConnected){wrap.before(box);wrap.classList.add('bar-legacy');section.classList.add('bar-sec075');const debts=$('barOpenDebtsSummary')?.closest('.board-section');if(debts&&debts.parentElement===section.parentElement)debts.before(section);const t=section.querySelector('.board-title');if(t)t.textContent='Getränke buchen';}
 const me=String(window.dartAuth?.playerId??''),list=rows();
 list.sort((a,b)=>(b.id===me)-(a.id===me));
 const k=JSON.stringify([q,me,list.map(r=>[r.id,r.name,r.open,r.amount,r.drinks.map(d=>d.v+d.price),r.btn.disabled])]);if(k===key)return;key=k;
 const shown=list.filter(r=>!q||r.name.toLowerCase().includes(q));
 const cents=s=>{const m=/([\d.,]+)/.exec(s);return m?Math.round(parseFloat(m[1].replace(/\./g,'').replace(',','.'))*100):0;};
 box.innerHTML=(list.length>6?`<div class="bar-search"><span>🔎</span><input type="search" id="bar-q" placeholder="Mitglied suchen" value="${esc(q)}" autocomplete="off"></div>`:'')+
 shown.map(r=>{const c=cents(r.amount),n=parseInt(r.open)||0,isMe=r.id===me;
  return `<article class="bar-card${isMe?' me':''}" data-bar-id="${esc(r.id)}">
   <header><span class="bar-fig">${window.dartRewards?.figure?.(r.id,'bar-figsvg')||esc(r.name.slice(0,1))}</span>
    <div class="bar-who"><b>${esc(r.name)}</b>${isMe?'<em>Du</em>':''}<small>${n?n+' offen':'nichts offen'}</small></div>
    <span class="bar-amt${c?'':' zero'}">${r.amount==='Privat'?'🔒':esc(c?r.amount:'0 €')}</span></header>
   <div class="bar-drinks">${r.drinks.map(d=>`<button type="button" data-bar-book="${esc(r.id)}" data-v="${esc(d.v)}"${r.btn.disabled?' disabled':''}><span>${icon(d.label)}</span><b>${esc(d.label)}</b><small>${esc(d.price)}</small></button>`).join('')||'<p class="bar-none">Noch keine Getränke angelegt.</p>'}</div>
  </article>`;}).join('')+(q&&!shown.length?'<p class="bar-none">Kein Mitglied gefunden.</p>':'');
 const inp=$('bar-q');if(inp&&document.activeElement?.id!=='bar-q'&&q){/* Fokus bleibt erhalten */}
}
box.addEventListener('input',e=>{if(e.target.id!=='bar-q')return;q=e.target.value.trim().toLowerCase();const pos=e.target.selectionStart;render();const i=$('bar-q');if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(_){}}});
box.addEventListener('click',e=>{const b=e.target.closest('[data-bar-book]');if(!b||b.disabled)return;
 const r=rows().find(x=>x.id===b.dataset.barBook);if(!r)return;r.sel.value=b.dataset.v;b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),500);try{navigator.vibrate?.(15)}catch(_){}r.btn.click();});
window.dpBarToast=function(t,icon='🍻'){const el=document.createElement('div');el.className='bar-toast';el.innerHTML=`<span>${esc(icon)}</span>${esc(t)}`;document.body.append(el);requestAnimationFrame(()=>el.classList.add('in'));setTimeout(()=>{el.classList.remove('in');setTimeout(()=>el.remove(),400);},3200);};
new MutationObserver(render).observe(body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
render();
})();

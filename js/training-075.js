/* DartPro 0.75b – schönere Trainingsseite.
   Auswahlseite: Dashboard oben (Wochenplan, Trainingstage, geschlagene Profis) mit Schnellstart-Kacheln,
   Untertitel und Farben je Spielmodus. Spielseite: Dart-Slots für die laufende Aufnahme und Dartscheiben-Tasten.
   Nur Darstellung – die Spiellogik bleibt unverändert. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hub=$('tr-hub');if(!hub)return;
const SUB={x01:'Der Klassiker',clock:'1 bis Bull',doubles:'Doppel-Sicherheit',bobs:'Doppel-Härtetest',cricket:'Taktik-Duell',shanghai:'S · D · T',high:'Punkte sammeln',bermuda:'13 Ziele',checkout:'Finishes üben',balloons:'Für alle Stufen'};
const RING=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];

// ---------- Dashboard ----------
const dash=document.createElement('div');dash.id='tr-dash';dash.className='tr-dash';
function stats(){
 const d=window.dartTrainer?.data?.()||null;let days=0,drills=0;
 if(d&&Array.isArray(d.log)){const w=d.log.filter(l=>l.week===d.week);days=new Set(w.map(l=>new Date(l.at).toDateString())).size;drills=w.length;}
 const planTxt=document.querySelector('.home-trainer .tp-hc-ring b')?.textContent||'';
 const [pd,pa]=planTxt.split('/').map(Number);
 const pros=window.dartPros?.list||[];let beaten=0;try{const s=JSON.parse(localStorage.getItem('dp-pro-'+String(window.dartAuth?.playerId??'guest'))||'{}');beaten=pros.filter(p=>s[p.k]?.w).length;}catch(_){}
 return {days,drills,pd:Number.isFinite(pd)?pd:null,pa:Number.isFinite(pa)?pa:null,beaten,pros:pros.length};
}
let dashKey='';
function renderDash(){
 const intro=hub.querySelector('.view-intro');if(!intro)return;if(!dash.isConnected)intro.after(dash);
 intro.classList.add('tr-intro-075');
 const s=stats(),k=JSON.stringify(s);if(k===dashKey)return;dashKey=k;
 const pct=s.pa?Math.round(100*s.pd/s.pa):0,C=2*Math.PI*26;
 dash.innerHTML=`<div class="trd-tiles">
  <div class="trd-tile trd-plan"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct/100)}"/></svg><b>${s.pa?s.pd+'/'+s.pa:'–'}</b><small>Wochenplan</small></div>
  <div class="trd-tile"><b class="trd-num">${s.days}</b><small>Trainingstage<br>diese Woche</small></div>
  <div class="trd-tile"><b class="trd-num">${s.beaten}<i>/${s.pros||15}</i></b><small>Profis<br>geschlagen</small></div>
 </div>
 <div class="trd-quick">
  <button type="button" data-trq="plan"><span>📋</span><b>Mein Plan</b><small>Profi-Trainer</small></button>
  <button type="button" data-trq="pros"><span>🏆</span><b>Profis</b><small>Littler & Co.</small></button>
  <button type="button" data-trq="ghost"><span>👻</span><b>Bestes Leg</b><small>Gegen dich selbst</small></button>
  <button type="button" data-trq="duel" class="trq-duel"><span>⚔️</span><span class="trq-t"><b>Fernduell</b><small>Gegen jemanden an einem anderen Board – mit Push-Einladung &amp; Sprachchat</small></span><i aria-hidden="true">›</i></button>
  <button type="button" data-trq="team" class="trq-duel"><span>👥</span><span class="trq-t"><b>Team-Duell</b><small>Teams auslosen und gemeinsam an einem Board spielen – ab 3 Leuten</small></span><i aria-hidden="true">›</i></button>
  <button type="button" data-trq="quiz" class="trq-duel"><span>🧠</span><span class="trq-t"><b>Checkout-Quiz</b><small>Wege zum Doppel lernen, auch ohne Board – jeden Tag eine neue Runde</small></span><i aria-hidden="true">›</i></button>
 </div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-trq]');if(!b)return;const a=b.dataset.trq;
 if(a==='plan')window.dartTrainer?.open?.('plan');
 else if(a==='pros'){const h=$('pro-hub');if(h){const head=h.querySelector('[data-pro="toggle"]');if(head&&head.getAttribute('aria-expanded')!=='true')head.click();setTimeout(()=>$('pro-hub')?.scrollIntoView({behavior:'smooth',block:'start'}),60);}}
 else if(a==='duel'){window.dpRemoteDuel?.open?.();}
 else if(a==='quiz'){window.dpCheckoutQuiz?.open?.();}
 else if(a==='team'){window.dpTeamDuel?.open?.();}
 else if(a==='ghost'){const st=$('tr-ghost-start');const det=st?.closest('details');if(det){det.open=true;det.scrollIntoView({behavior:'smooth',block:'center'});}}
});

// ---------- Modus-Kacheln ----------
function decorateModes(){
 const box=$('tr-modes');if(!box)return;
 for(const b of box.querySelectorAll('.tr-mode:not(.tr-arcade)')){const m=b.dataset.mode;if(!m||b.querySelector('.trm-sub'))continue;b.classList.add('trm-'+m);const s=document.createElement('small');s.className='trm-sub';s.textContent=SUB[m]||'';b.append(s);}
 const h=hub.querySelector('#tr-setup>h4');if(h&&!h.classList.contains('tr-h075'))h.classList.add('tr-h075');
 const gd=$('tr-ghost-start')?.closest('details');if(gd&&!gd.classList.contains('tr-sub')){gd.classList.add('tr-sub','tr-ghost075');const sm=gd.querySelector('summary');if(sm&&!sm.textContent.startsWith('👻'))sm.textContent='👻 '+sm.textContent;}
}

// ---------- Spielseite ----------
function decorateKeys(){
 const keys=hub.querySelector('#tr-input .tr-keys');if(!keys||keys.dataset.d075)return;keys.dataset.d075='1';
 for(const b of keys.querySelectorAll('[data-hit]')){const n=+b.dataset.hit;if(n===25)b.classList.add('k-bull');else if(n===0)b.classList.add('k-miss');else{const i=RING.indexOf(n);b.classList.add(i%2?'k-light':'k-dark');}}
}
const slots=document.createElement('div');slots.id='tr-slots';slots.className='tr-slots';slots.setAttribute('aria-hidden','true');
function renderSlots(){
 const v=$('tr-visit');if(!v)return;if(!slots.isConnected)v.before(slots);v.classList.add('tr-visit075');
 const parts=v.textContent.split('·').map(x=>x.trim()).filter(Boolean).slice(0,3);while(parts.length<3)parts.push('–');
 const html=parts.map((p,i)=>{const empty=p==='–';const cls=empty?'':/^T/.test(p)?'t':/^D|Bullseye/.test(p)?'d':/Miss/.test(p)?'m':'s';return `<span class="tr-slot ${cls}${empty?' empty':''}"><i>${i+1}</i><b>${esc(empty?'':p)}</b></span>`;}).join('');
 if(slots.dataset.k!==html){slots.dataset.k=html;slots.innerHTML=html;}
}
function tick(){try{renderDash();decorateModes();decorateKeys();renderSlots();}catch(e){console.warn('Training-Optik:',e.message);}}
new MutationObserver(()=>renderSlots()).observe(hub,{subtree:true,childList:true,characterData:true});
setInterval(()=>{if(!document.hidden)tick();},2000);setTimeout(tick,600);
})();

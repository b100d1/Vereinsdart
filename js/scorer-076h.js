/* DartPro 0.76h – Turnier-Eingabe im neuen Scoring-Design (wie Training): Board-Farben auf den Zahlentasten,
   Single/Double/Triple farbig, Dart-Felder mit Treffer-Farbe, Statuszeile "Rest · am Wurf · Dart n/3".
   Reine Optik – die Zähl-Logik bleibt unverändert. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const RING=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
function tagKeys(){const pad=document.querySelector('#inputBoxSingle .dartboard-keypad');if(!pad||pad.dataset.s076)return;pad.dataset.s076='1';
 for(const b of pad.querySelectorAll('button')){const m=/pressSingleDartKey\(\s*(\d+)/.exec(b.getAttribute('onclick')||'');const n=m?+m[1]:NaN;
  if(n===0||/Fehl/i.test(b.textContent))b.classList.add('k-miss');else if(n===50||/Bull/i.test(b.textContent))b.classList.add('k-bull');else if(n===25||b.textContent.trim()==='25'||b.classList.contains('bull-outer'))b.classList.add('k-25');
  else if(n>=1&&n<=20)b.classList.add(RING.indexOf(n)%2?'k-light':'k-dark');}}
function status(){const ov=$('liveScorerOverlay');if(!ov||getComputedStyle(ov).display==='none')return;tagKeys();
 for(let i=1;i<=3;i++){const t=$('sd-'+i);if(!t)continue;const v=t.textContent.trim(),tile=t.parentElement;
  tile.classList.toggle('sd-t',/^T/i.test(v));tile.classList.toggle('sd-d',/^D|^Bull|^50/i.test(v));tile.classList.toggle('sd-m',/^(0|Miss|M|Fehl)/i.test(v));tile.classList.toggle('sd-s',v!=='–'&&!/^[TD]|^Bull|^50|^(0|Miss|M|Fehl)/i.test(v));}
 let line=$('s076-status');const grid=ov.querySelector('.scorer-grid');if(!grid)return;
 if(!line){line=document.createElement('div');line.id='s076-status';line.className='s076-status';}const sec=ov.querySelector('.scorer-input-section');if(sec&&line.nextElementSibling!==sec)sec.before(line);
 const act=ov.querySelector('.scorer-card.active'),k=act?.id?.slice(-1);const name=k?$('s-name-'+k)?.textContent:'',pts=k?$('s-points-'+k)?.textContent:'';
 const done=[1,2,3].filter(i=>$('sd-'+i)&&$('sd-'+i).textContent.trim()!=='–').length,total=+($('sd-total')?.textContent||0);
 const rest=Number(pts); /* die Karte zieht die geworfenen Pfeile bereits live ab */
 const html=name?`<b>${Number.isFinite(rest)?rest:pts} REST</b><span>${esc(name)} ist am Wurf · Dart ${Math.min(3,done+1)}/3</span>`:'';
 if(line.innerHTML!==html)line.innerHTML=html;}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
setInterval(status,300);document.addEventListener('click',()=>setTimeout(status,20),true);
})();

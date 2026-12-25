/* Admin-Reiter: sammelt alle Admin-Funktionen an einer Stelle und bietet einen Test-Push per Knopfdruck. Nur für angemeldete Admins sichtbar. */
(function(){
'use strict';
const nav=document.querySelector('.nav-tabs'),viewAdmin=document.getElementById('view-admin');if(!nav||!viewAdmin)return;
const tab=document.createElement('button');tab.id='tab-verwaltung';tab.type='button';tab.textContent='🔧 Admin';tab.hidden=true;tab.onclick=()=>switchView('verwaltung');nav.append(tab);
const view=document.createElement('div');view.id='view-verwaltung';view.style.display='none';
view.innerHTML='<div class="view-intro"><h3>Admin</h3><p>Alle Admin-Funktionen an einem Ort.</p></div>';
viewAdmin.after(view);
function section(title){const s=document.createElement('section');s.className='dg-card admin-section';const h=document.createElement('h3');h.textContent=title;s.append(h);view.append(s);return s;}
/* Test-Push */
const test=section('📲 Push testen');
const info=document.createElement('p');info.className='club-note';info.textContent='Schickt eine Test-Meldung, auch zum Prüfen, ob Push bei geschlossener App ankommt.';
const row=document.createElement('div');row.className='club-actions';
const mine=document.createElement('button');mine.type='button';mine.className='btn-sm btn-primary';mine.textContent='An meine Geräte';
const all=document.createElement('button');all.type='button';all.className='btn-sm btn-secondary';all.textContent='An alle Geräte';
const msg=document.createElement('p');msg.setAttribute('role','status');
row.append(mine,all);test.append(info,row,msg);
async function sendTest(scope,button){
  button.disabled=true;msg.textContent='Sende …';
  try{
    const {data}=await supabaseClient.auth.getSession(),token=data?.session?.access_token;if(!token)throw Error('Nicht angemeldet');
    const res=await fetch(String(supabaseClient.supabaseUrl).replace(/\/$/,'')+'/functions/v1/dartpro-push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,apikey:supabaseClient.supabaseKey||''},body:JSON.stringify({kind:'admin_test',scope})});
    const r=await res.json().catch(()=>({}));if(!res.ok)throw Error(r.error||('Fehler '+res.status));
    msg.textContent=!r.geraete?(scope==='me'?'Auf deinen Geräten ist Push noch nicht aktiviert (Start → Push-Meldungen).':'Es ist noch kein Gerät für Push angemeldet.'):`Gesendet an ${r.gesendet} von ${r.geraete} Geräten.`;
  }catch(e){msg.textContent='Test fehlgeschlagen: '+(e&&e.message||e);}
  finally{button.disabled=false;}
}
mine.onclick=()=>sendTest('me',mine);
all.onclick=()=>{if(confirm('Test-Meldung wirklich an ALLE angemeldeten Geräte senden?'))sendTest('all',all);};
/* vorhandene Admin-Bereiche hierher verschieben (Verweise über IDs bleiben gültig) */
let moved=false;
function gather(){
  if(moved)return;
  const tools=document.querySelector('.admin-tools-box:not(.month-report)'),month=document.querySelector('.month-report'),pay=document.getElementById('paypalSettings');
  if(!tools||!month||!pay)return;
  moved=true;
  const st=document.getElementById('paypalSettingsStatus');
  const s1=section('💶 PayPal-Zahlung');s1.append(pay);if(st)s1.append(st);
  const s2=section('🔔 Erinnerung & Backup');s2.append(tools);
  const s3=section('🧾 Monatsabrechnung');s3.append(month);
  for(const[id,t]of[['club-menu-admin','🍺 Getränkekarte'],['club-season-form','🏁 Saison anlegen']]){const el=document.getElementById(id);if(el){const s=section(t);s.append(el);}}
  /* Überschriften der verschobenen Kästen sind jetzt doppelt */
  tools.querySelector('h4')?.remove();month.querySelector('h4')?.remove();
}
function sync(){
  const admin=typeof isAdmin!=='undefined'&&isAdmin;tab.hidden=!admin;gather();
  view.querySelectorAll('.admin-section').forEach(sec=>{sec.hidden=![...sec.children].some(c=>c.tagName!=='H3'&&!c.hidden);});
  if(!admin&&view.style.display!=='none')switchView('groups');
}
const original=window.switchView;
window.switchView=function(phase){
  if(phase==='verwaltung'&&!(typeof isAdmin!=='undefined'&&isAdmin))phase='groups';
  const r=original(phase==='verwaltung'?'home':phase);
  view.style.display=phase==='verwaltung'?'block':'none';
  if(phase==='verwaltung'){document.getElementById('view-home').hidden=true;document.querySelectorAll('.nav-tabs button').forEach(b=>b.classList.remove('active'));tab.classList.add('active');}
  return r;
};
setInterval(sync,1500);sync();
})();

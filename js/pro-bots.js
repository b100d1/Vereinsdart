/* DartPro 0.75 – Gegen die Profis.
   Bots echter Dartprofis (nur zur internen Vereinsnutzung). Jeder Bot hat einen eigenen 3-Dart-Average und eine
   eigene Doppelquote; die Werte sind an öffentlich bekannte Turnier-Statistiken angelehnt (gerundete Richtwerte,
   keine offiziellen Daten). "p" ist der intern kalibrierte Bot-Parameter, damit der Bot im Schnitt wirklich den
   angegebenen Average spielt (Simulation über 6000 Legs 501 Double Out). Siege werden auf diesem Gerät je Spieler
   gespeichert. Keine Datenbank-Änderung. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ENG='🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',WAL='🏴\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}',SCO='🏴\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}';
const PROS=[
 {k:'sherrock',n:'Fallon Sherrock',nick:'Queen of the Palace',f:ENG,avg:85,dbl:.34,p:89.6,tier:1},
 {k:'greaves',n:'Beau Greaves',nick:'Beau',f:ENG,avg:88,dbl:.37,p:92.1,tier:1},
 {k:'pietreczko',n:'Ricardo Pietreczko',nick:'Pikachu',f:'🇩🇪',avg:90,dbl:.36,p:96,tier:1},
 {k:'clemens',n:'Gabriel Clemens',nick:'The German Giant',f:'🇩🇪',avg:91,dbl:.37,p:96.6,tier:1},
 {k:'wright',n:'Peter Wright',nick:'Snakebite',f:SCO,avg:92,dbl:.37,p:98.1,tier:2},
 {k:'schindler',n:'Martin Schindler',nick:'The Wall',f:'🇩🇪',avg:93,dbl:.38,p:98.7,tier:2},
 {k:'smith',n:'Michael Smith',nick:'Bully Boy',f:ENG,avg:95,dbl:.37,p:102,tier:2},
 {k:'cross',n:'Rob Cross',nick:'Voltage',f:ENG,avg:95,dbl:.40,p:100.2,tier:2},
 {k:'bunting',n:'Stephen Bunting',nick:'The Bullet',f:ENG,avg:96,dbl:.40,p:101.4,tier:2},
 {k:'price',n:'Gerwyn Price',nick:'The Iceman',f:WAL,avg:97,dbl:.39,p:103.2,tier:3},
 {k:'rock',n:'Josh Rock',nick:'Rocky',f:'🇬🇧',avg:97,dbl:.38,p:104.2,tier:3},
 {k:'mvg',n:'Michael van Gerwen',nick:'Mighty Mike',f:'🇳🇱',avg:98,dbl:.40,p:103.8,tier:3},
 {k:'humphries',n:'Luke Humphries',nick:'Cool Hand Luke',f:ENG,avg:99,dbl:.41,p:104.9,tier:3},
 {k:'littler',n:'Luke Littler',nick:'The Nuke',f:ENG,avg:101,dbl:.43,p:106.3,tier:3},
 {k:'taylor',n:'Phil Taylor',nick:'The Power · Legende',f:ENG,avg:103,dbl:.46,p:107.1,tier:4}
];
const TIERS={1:'Herausforderer',2:'Top 16',3:'Weltspitze',4:'Legende'};
const initials=n=>n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
const who=()=>String(window.dartAuth?.playerId??'guest');
const store=()=>{try{return JSON.parse(localStorage.getItem('dp-pro-'+who())||'{}')}catch(_){return {}}};
const save=d=>{try{localStorage.setItem('dp-pro-'+who(),JSON.stringify(d))}catch(_){}};
let bo=+(localStorage.getItem('dp-pro-bo')||3);if(![1,3,5,7].includes(bo))bo=3;

// ---------- Bereich im Training ----------
const hub=document.createElement('aside');hub.id='pro-hub';hub.className='pro-hub';hub.setAttribute('aria-label','Gegen die Profis');
function mount(){if(hub.isConnected)return true;const setup=$('tr-setup');if(!setup)return false;const after=setup.querySelector('.tr-start')||$('tr-go');if(after)after.after(hub);else setup.prepend(hub);return true;}
let open=false;
function render(){
 if(!mount())return;const d=store(),beaten=PROS.filter(x=>d[x.k]?.w).length;
 hub.innerHTML=`<button type="button" class="pro-head" data-pro="toggle" aria-expanded="${open}"><span class="pro-trophy">🏆</span><span><b>Gegen die Profis</b><small>${beaten} von ${PROS.length} Profis geschlagen · 501 Double Out</small></span><i>${open?'▲':'▼'}</i></button>
 <div class="pro-body" ${open?'':'hidden'}>
  <div class="pro-bo">Best of ${[1,3,5,7].map(n=>`<button type="button" data-pro="bo" data-n="${n}" class="${n===bo?'on':''}">${n}</button>`).join('')}</div>
  ${[1,2,3,4].map(t=>`<h5 class="pro-tier t${t}">${TIERS[t]}</h5><div class="pro-grid">${PROS.filter(x=>x.tier===t).map(x=>{const r=d[x.k]||{};return `<button type="button" class="pro-card t${t} ${r.w?'won':''}" data-pro="play" data-k="${x.k}">
   <span class="pro-ava">${esc(initials(x.n))}<em>${x.f}</em></span><span class="pro-txt"><b>${esc(x.n)}</b><small>„${esc(x.nick)}“</small><span class="pro-st"><i>Ø ${x.avg}</i><i>Doppel ${Math.round(x.dbl*100)} %</i></span>
   <span class="pro-rec">${r.w?`✅ ${r.w}× geschlagen`:r.l?`${r.l} Niederlage${r.l>1?'n':''}`:'Noch nicht gespielt'}${r.best?` · bestes Ergebnis ${esc(r.best)}`:''}</span></span></button>`;}).join('')}</div>`).join('')}
  <p class="pro-note">Average und Doppelquote sind gerundete Richtwerte nach öffentlich bekannten Turnier-Statistiken. Die Bots streuen wie echte Spieler – an guten Tagen schlägst du jeden. Siege werden auf diesem Gerät gespeichert.</p>
 </div>`;
}
function play(k){
 const x=PROS.find(p=>p.k===k),ui=window.dartTrainingUI;if(!x||!ui)return;
 try{if(typeof switchView==='function')switchView('bot');}catch(_){}
 if(ui.prepare({mode:'x01',bot:x.p,botName:x.n,bestOf:bo,prof:{dbl:x.dbl,pro:x.k}})){try{navigator.vibrate?.(20)}catch(_){}scrollTo({top:0,behavior:'smooth'});}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-pro],[data-tp="pros"]');if(!b)return;
 if(b.dataset.tp==='pros'){try{window.dartTrainer?.close?.()}catch(_){}try{switchView('bot')}catch(_){}const st=$('tr-setup');if(st&&!st.offsetParent)$('tr-back')?.click();open=true;render();setTimeout(()=>hub.scrollIntoView({behavior:'smooth',block:'start'}),250);return;}
 const a=b.dataset.pro;if(a==='toggle'){open=!open;render();}else if(a==='bo'){bo=+b.dataset.n;localStorage.setItem('dp-pro-bo',bo);render();}else if(a==='play')play(b.dataset.k);
});

// ---------- Ergebnis merken ----------
let seen=null;
function check(){
 const s=window.dartTrainingUI?.getState?.();if(!s||!s.done||s.mode!=='x01'||s.players?.length!==2)return;
 const bot=s.players.find(p=>p.bot&&p.prof?.pro),me=s.players.find(p=>!p.bot);if(!bot||!me)return;
 const sig=bot.id+':'+s.leg;if(seen===sig)return;const d=store();d._seen=d._seen||[];if(d._seen.includes(bot.id)){seen=sig;return;}
 seen=sig;d._seen=[...d._seen.slice(-40),bot.id];const r=d[bot.prof.pro]||{w:0,l:0};const mi=s.players.indexOf(me),won=s.winners.length===1&&s.winners[0]===mi;
 if(won){r.w=(r.w||0)+1;const res=me.legs+':'+bot.legs;if(!r.best||me.legs-bot.legs>(+r.best.split(':')[0]-+r.best.split(':')[1]))r.best=res;}else if(s.winners.length===1)r.l=(r.l||0)+1;
 d[bot.prof.pro]=r;save(d);render();
 if(won){const x=PROS.find(p=>p.k===bot.prof.pro);toast(`🏆 Du hast ${x?.n||'den Profi'} geschlagen! ${me.legs}:${bot.legs}`);}
}
function toast(t){const el=document.createElement('div');el.className='pro-toast';el.textContent=t;document.body.append(el);setTimeout(()=>el.classList.add('in'),20);setTimeout(()=>{el.classList.remove('in');setTimeout(()=>el.remove(),400);},4200);}
let lastWho='';setInterval(()=>{if(document.hidden)return;try{if(who()!==lastWho){lastWho=who();render();}else if(!hub.isConnected)render();check();}catch(e){console.warn('Profis:',e.message);}},1500);
setTimeout(render,800);
window.dartPros={list:PROS,play,render};
})();

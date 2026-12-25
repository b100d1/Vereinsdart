/* Quests auf der Startseite: Tages-Quest für das private Training und wöchentlich wechselnde Donnerstags-Quests fürs Vereinstreffen.
   Fortschritt und Belohnungen rechnet der Server (Funktion dart_quests, Prämien über dart_rewards.balance); hier wird nur angezeigt. */
(function(){
'use strict';
const home=document.getElementById('view-home'),links=home&&home.querySelector('.home-links');if(!home||!links)return;
const sec=document.createElement('section');sec.id='home-quests';sec.className='quests-card';sec.hidden=true;
sec.setAttribute('aria-label','Quests');links.before(sec);
const el=(t,text,cls)=>{const e=document.createElement(t);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const fmt=n=>Number.isInteger(n)?String(n):n.toFixed(1).replace('.',',');
const dateDe=iso=>new Date(iso+'T12:00:00').toLocaleDateString('de-DE',{weekday:'long',day:'2-digit',month:'2-digit'});
function bar(progress,target,done,lowerIsBetter){
  const wrap=el('div',null,'quest-bar');const fill=el('span');
  const ratio=lowerIsBetter?(done?1:0):Math.min(1,target?progress/target:0);fill.style.width=Math.round(ratio*100)+'%';wrap.append(fill);if(done)wrap.classList.add('done');return wrap;
}
function row(title,progressText,progress,target,done,reward,lower){
  const r=el('div',null,'quest-row'+(done?' done':''));
  const head=el('div',null,'quest-head');head.append(el('span',(done?'✅ ':'▫️ ')+title,'quest-title'),el('span',reward,'quest-reward'));
  r.append(head,bar(progress,target,done,lower),el('small',progressText,'quest-progress'));return r;
}
const reward=(xp,c)=>`+${xp} XP · +${c} Coins`;
function render(d){
  sec.replaceChildren(el('h2','🎯 Quests'));
  /* Tages-Quest */
  const q=d.daily;
  if(q){
    const lower=q.kind==='best';
    const prog=lower?(q.progress>0?`Bestes Leg heute: ${fmt(Number(q.progress))} Darts (Ziel ≤ ${q.target})`:'Noch kein 501-Leg im Training gutgeschrieben.'):q.kind==='improved'?(q.done?'Geschafft!':'Noch nicht verbessert.'):`${fmt(Number(q.progress))} / ${q.target}`;
    const box=el('div',null,'quest-block');box.append(el('h3','Tages-Quest · Training'),row(q.title,prog,Number(q.progress),q.target,q.done,reward(q.xp,q.coins),lower),el('small','Zählt, sobald du das Training im Bereich „Training“ mit „Gutschrift“ abschließt. Jeden Tag eine neue Aufgabe.','quest-note'));
    sec.append(box);
  }
  /* Donnerstags-Quests */
  const t=d.thursday;
  if(t&&t.quests?.length){
    const box=el('div',null,'quest-block');
    box.append(el('h3',(t.is_today?'🔥 Heute ist Donnerstag · ':'🍻 Donnerstags-Quests · ')+dateDe(t.date)));
    const done=x=>Number(x.progress)>=Number(x.target);
    for(const x of t.quests){
      const isAvg=x.metric==='avg',isDone=done(x);
      const unit=x.metric==='avg'?'Average':x.metric==='checkout'?'Checkout':'';
      const prog=t.is_today||t.past?(isAvg?`Bester Average: ${fmt(Number(x.progress))} / ${x.target}`:`${fmt(Number(x.progress))} / ${x.target}${unit?' '+unit:''}`):'Startet am Donnerstag.';
      box.append(row(x.title,prog,Number(x.progress),Number(x.target),isDone&&(t.is_today||t.past),reward(x.xp,x.coins)));
    }
    const note=t.counts?'Neue Aufgaben jede Woche. Zählt automatisch bei beendeten Turnierpartien am Donnerstag – das Teamziel gilt für alle zusammen.':'Diese Woche noch ohne Belohnung, ab nächster Woche zählt es.';
    box.append(el('small',note,'quest-note'));sec.append(box);
  }
}
let busy=false,at=0;
async function load(force){
  const member=typeof isMember!=='undefined'&&isMember;sec.hidden=!member;if(!member||busy||(!force&&Date.now()-at<25000))return;
  busy=true;
  try{const {data,error}=await supabaseClient.rpc('dart_quests');if(error)throw error;at=Date.now();render(data);}
  catch(_){if(!sec.querySelector('.quest-block')){sec.replaceChildren(el('h2','🎯 Quests'),el('p','Quests konnten nicht geladen werden. Sie brauchen ein Mitgliedskonto mit Spielerprofil.'));}}
  finally{busy=false;}
}
const old=window.switchView;if(typeof old==='function')window.switchView=function(v){const r=old.apply(this,arguments);if(v==='home')setTimeout(()=>load(true),60);return r;};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(true);});
setInterval(()=>{if(!home.hidden)load(false);},10000);setTimeout(()=>load(true),1800);
})();

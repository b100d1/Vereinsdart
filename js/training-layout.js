/* Training-Layout: während einer Trainingsrunde eine feste Seite ohne Scrollen (Menü oben links, Eingabe unten),
   auf der Auswahlseite Nebensächliches in aufklappbaren Untermenüs. Ändert nur die Anordnung, nicht die Spiellogik. */
(function(){
'use strict';
const $=id=>document.getElementById(id),hub=$('tr-hub'),arena=$('tr-arena'),setup=$('tr-setup'),bot=$('view-bot');
if(!hub||!arena||!setup||!bot)return;
function sub(title,id){const d=document.createElement('details');d.className='tr-sub';if(id)d.id=id;const s=document.createElement('summary');s.textContent=title;const b=document.createElement('div');b.className='tr-sub-body';d.append(s,b);return{d,s,b};}

/* ---------- Auswahlseite ---------- */
const settingsBox=setup.querySelector('.settings-box'),modes=$('tr-modes'),x01=$('tr-x01'),go=$('tr-go'),rules=$('tr-rules'),classic=$('tr-classic');
const note=settingsBox&&[...settingsBox.querySelectorAll('.tr-note')][0];
if(settingsBox&&modes&&x01&&go){
  const start=document.createElement('div');start.className='tr-start';start.append(x01);if($('tr-co'))start.append($('tr-co'));start.append(go);
  const pick=$('tr-botpick');if(pick)start.insertBefore(pick,go);
  modes.after(start);
  const rulesSub=sub('📖 Regeln des Modus');rulesSub.b.append(rules);start.after(rulesSub.d);
  const crew=sub('👥 Mitspieler & Bots','tr-crew');
  const heading=settingsBox.querySelector('h4');if(heading)heading.remove();
  crew.b.append(settingsBox);settingsBox.style.background='none';settingsBox.style.border='0';settingsBox.style.padding='0';
  rulesSub.d.after(crew.d);
  const roster=$('tr-roster');
  /* 0.76e: Mitspieler/Gäste/Bots wählt man jetzt oben in "Wer spielt mit?" – hier bleiben Handicap & Partner-Vorschlag */
  [$('tr-member'),$('tr-guest')].forEach(x=>{const r=x?.closest('.tr-row');if(r)r.hidden=true;});roster.hidden=true;
  [...settingsBox.children].filter(c=>c.tagName==='P'&&!c.id).forEach(c=>c.hidden=true);if($('tr-members-status'))$('tr-members-status').hidden=true;
  const label=()=>{crew.s.textContent='⚖️ Handicap & Trainingspartner';};
  new MutationObserver(label).observe(roster,{childList:true,subtree:true,characterData:true});label();
  /* weitere Werkzeuge */
  const tools=sub('🛠 Weitere Übungen & Werkzeuge','tr-tools');
  const extra=[...setup.children].filter(c=>c!==crew.d&&c!==rulesSub.d&&c!==tools.d&&(c===classic||(c.tagName==='BUTTON'&&c.id!=='tr-setup-resume'&&c!==go)||(c.tagName==='DETAILS'&&!c.classList.contains('tr-sub')&&!c.querySelector('#tr-ghost-start'))));
  extra.forEach(c=>tools.b.append(c));
  const fx=$('dp-fx-settings');if(fx)tools.b.append(fx);
  setup.append(tools.d);
  const keep=new Set([crew.d,rulesSub.d,tools.d,start,modes,$('tr-setup-resume')]);
  const tidy=()=>{for(const c of [...setup.children]){if(keep.has(c)||c.tagName==='H4'||(c.tagName==='DETAILS'&&c.querySelector('#tr-ghost-start')))continue;if(c.tagName==='DETAILS'||c.tagName==='BUTTON'||c.tagName==='DIV'||c.tagName==='SECTION')tools.b.append(c);}if(tools.d!==setup.lastElementChild)setup.append(tools.d);};
  new MutationObserver(tidy).observe(setup,{childList:true});setInterval(tidy,2000);tidy();
}

/* ---------- Spielseite: Menü ---------- */
const menu=document.createElement('details');menu.className='tr-menu';
const sum=document.createElement('summary');sum.textContent='☰';sum.setAttribute('aria-label','Menü');
const panel=document.createElement('div');panel.className='tr-menu-panel';
menu.append(sum,panel);
const topRow=arena.querySelector('.tr-row'),back=$('tr-back'),again=$('tr-new');
if(topRow&&back&&again){
  panel.append(back,again);
  topRow.prepend(menu);
  const spacer=document.createElement('span');spacer.style.minWidth='44px';topRow.append(spacer);
  menu.addEventListener('toggle',()=>{if(menu.open){const fx=$('dp-fx-settings');if(fx&&!panel.contains(fx))panel.append(fx);}});
  panel.addEventListener('click',e=>{if(e.target.closest('#tr-back,#tr-new'))menu.open=false;});
}

/* ---------- Umschalten ---------- */
function playing(){
  return !arena.hidden&&getComputedStyle(bot).display!=='none'&&!hub.hidden&&window.dartTrainingActive!==false&&!document.getElementById('liveScorerOverlay')?.offsetParent;
}
function sync(){const on=!!playing();document.body.classList.toggle('tr-playing',on);if(!on)menu.open=false;if(on&&document.scrollingElement)document.scrollingElement.scrollTop=0;}
new MutationObserver(sync).observe(arena,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(sync).observe(bot,{attributes:true,attributeFilter:['style','hidden']});
document.addEventListener('visibilitychange',sync);
setInterval(sync,500);sync();
})();

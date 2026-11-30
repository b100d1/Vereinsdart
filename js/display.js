/* Darstellung (pro Gerät): Dunkel/Hell und Schriftgröße (auch für die TV-Ansicht) sowie ein Offline-Hinweis. */
(function(){
'use strict';
const tk='dartpro-theme-v1',zk='dartpro-zoom-v1',root=document.documentElement;
const get=k=>{try{return localStorage.getItem(k);}catch(_){return null;}},set=(k,v)=>{try{localStorage.setItem(k,v);}catch(_){}};
function apply(){root.classList.toggle('theme-light',get(tk)==='light');const z=Number(get(zk))||1;document.body.style.zoom=z===1?'':String(z);}
apply();
const panel=document.getElementById('dartNotifications');
if(panel){
  const box=document.createElement('div');box.className='dart-display-box';
  const h=document.createElement('h4');h.textContent='🎨 Darstellung (nur dieses Gerät)';
  const theme=document.createElement('select');theme.setAttribute('aria-label','Farbschema');theme.add(new Option('Dunkel','dark'));theme.add(new Option('Hell','light'));theme.value=get(tk)==='light'?'light':'dark';
  const zoom=document.createElement('select');zoom.setAttribute('aria-label','Schriftgröße');[['1','Normal'],['1.15','Groß'],['1.35','Sehr groß'],['1.6','TV (extra groß)']].forEach(([v,t])=>zoom.add(new Option(t,v)));zoom.value=String(Number(get(zk))||1);
  if(![...zoom.options].some(o=>o.value===zoom.value))zoom.value='1';
  const l1=document.createElement('label');l1.append('Farbschema ',theme);const l2=document.createElement('label');l2.append('Schriftgröße ',zoom);
  theme.onchange=()=>{set(tk,theme.value);apply();};zoom.onchange=()=>{set(zk,zoom.value);apply();};
  box.append(h,l1,l2);panel.append(box);
}
/* Offline-Hinweis: Eingaben werden ohne Verbindung nicht gespeichert. */
const bar=document.createElement('div');bar.className='dart-offline-bar';bar.hidden=true;bar.setAttribute('role','alert');
bar.textContent='⚠ Keine Verbindung – Würfe und Buchungen werden jetzt NICHT gespeichert. Bitte erst wieder online gehen.';
document.body.prepend(bar);
const sync=()=>{bar.hidden=navigator.onLine;};
window.addEventListener('online',sync);window.addEventListener('offline',sync);sync();
})();

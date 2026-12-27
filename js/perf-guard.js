/* DartPro 0.75e – Schreibschutz gegen unnötiges Neuzeichnen.
   Viele Takte (alle 0,5–3 s) setzen Werte, die sich gar nicht geändert haben. Jeder solche Schreibvorgang
   kann beim Scrollen ein Bild kosten. Hier wird ein Schreibvorgang übersprungen, wenn der Wert identisch ist.
   Verhalten der App bleibt gleich: Ein identischer Wert hätte ohnehin nichts verändert. */
(function(){
'use strict';
const guardBool=(proto,prop)=>{const d=Object.getOwnPropertyDescriptor(proto,prop);if(!d||!d.set||!d.get)return;
 Object.defineProperty(proto,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set(v){if(d.get.call(this)===!!v)return;d.set.call(this,v);}});};
guardBool(HTMLElement.prototype,'hidden');
for(const C of [HTMLButtonElement,HTMLInputElement,HTMLSelectElement,HTMLTextAreaElement,HTMLFieldSetElement,HTMLOptionElement])guardBool(C.prototype,'disabled');
// Text: nur überspringen, wenn das Element schon genau aus diesem einen Text besteht (keine Unterelemente)
const tc=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
if(tc&&tc.set)Object.defineProperty(Node.prototype,'textContent',{configurable:true,enumerable:tc.enumerable,get:tc.get,set(v){
 if(this.nodeType===1){const s=v==null?'':String(v),c=this.childNodes;
  if((c.length===1&&c[0].nodeType===3&&c[0].data===s)||(c.length===0&&s===''))return;}
 tc.set.call(this,v);}});
})();
/* Statusanzeige: voller Text beim Antippen (die Anzeige selbst bleibt einzeilig) */
document.addEventListener('click',e=>{const s=e.target.closest?.('#globalStatus');document.querySelectorAll('#globalStatus.open').forEach(x=>{if(x!==s)x.classList.remove('open')});if(s)s.classList.toggle('open');});
/* 0.75h – Datums-/Zahlenformatierer wiederverwenden.
   Die App baute im Leerlauf ~40 Formatierer pro Sekunde neu (auf iPhones sehr teuer -> Hänger beim Scrollen).
   Formatierer sind unveränderlich: gleiche Sprache + gleiche Optionen = gleiches Ergebnis. */
(function(){
'use strict';
const cache=(Base)=>{const memo=new Map();
 const key=(l,o)=>{try{return JSON.stringify([l??null,o??null]);}catch(_){return null;}};
 function Cached(locales,options){const k=key(locales,options);if(k===null)return new Base(locales,options);let f=memo.get(k);if(!f){f=new Base(locales,options);if(memo.size<300)memo.set(k,f);}return f;}
 Cached.prototype=Base.prototype;Cached.supportedLocalesOf=Base.supportedLocalesOf.bind(Base);
 return {Cached,get:(l,o)=>Cached(l,o)};};
try{
 const D=cache(Intl.DateTimeFormat),N=cache(Intl.NumberFormat);
 Intl.DateTimeFormat=D.Cached;Intl.NumberFormat=N.Cached;
 const dateOpts={toLocaleDateString:{year:'numeric',month:'numeric',day:'numeric'},toLocaleTimeString:{hour:'numeric',minute:'numeric',second:'numeric'},toLocaleString:{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}};
 const hasDate=o=>o&&['weekday','year','month','day','era','dateStyle'].some(k=>k in o),hasTime=o=>o&&['hour','minute','second','dayPeriod','timeStyle','fractionalSecondDigits'].some(k=>k in o);
 for(const m of Object.keys(dateOpts)){const orig=Date.prototype[m];
  Date.prototype[m]=function(locales,options){if(isNaN(this)||(m==='toLocaleDateString'&&options&&options.timeStyle)||(m==='toLocaleTimeString'&&options&&options.dateStyle))return orig.apply(this,arguments);
   let o=options;
   // Standardfelder ergänzen wie die eingebaute Funktion es tut
   if(m==='toLocaleDateString'&&!hasDate(o)&&!(o&&o.timeStyle))o={...(o||{}),...dateOpts[m]};
   else if(m==='toLocaleTimeString'&&!hasTime(o)&&!(o&&o.dateStyle))o={...(o||{}),...dateOpts[m]};
   else if(m==='toLocaleString'&&!hasDate(o)&&!hasTime(o))o={...(o||{}),...dateOpts[m]};
   try{return D.get(locales,o).format(this);}catch(_){return orig.apply(this,arguments);}};}
 const nOrig=Number.prototype.toLocaleString;
 Number.prototype.toLocaleString=function(locales,options){try{return N.get(locales,options).format(this);}catch(_){return nOrig.apply(this,arguments);}};
}catch(e){console.warn('Formatierer-Cache aus:',e.message);}
})();

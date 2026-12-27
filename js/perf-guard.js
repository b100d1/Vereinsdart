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

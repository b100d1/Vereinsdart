/* DartPro 0.75h – Versteckte Seiten nicht ständig neu aufbauen.
   Die Getränketabelle wurde bei jeder Aktualisierung (alle paar Sekunden) komplett neu gebaut, auch wenn man auf
   der Startseite ist. Jetzt: nur wenn die Getränkeseite sichtbar ist – sonst wird sie beim Öffnen einmal frisch gebaut. */
(function(){
'use strict';
const view=document.getElementById('view-bar');if(!view||typeof window.renderBarInterface!=='function')return;
const shown=()=>view.style.display!=='none'&&view.offsetParent!==null;
const orig=window.renderBarInterface;let dirty=false;
window.renderBarInterface=function(){if(!shown()){dirty=true;return;}dirty=false;return orig.apply(this,arguments);};
const flush=()=>{if(dirty&&shown())window.renderBarInterface();};
new MutationObserver(flush).observe(view,{attributes:true,attributeFilter:['style','hidden','class']});
})();

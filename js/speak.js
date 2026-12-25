/* Spielstände ansagen (optional, pro Gerät): liest nach jedem Wurf die erzielte Punktzahl, den Rest und gewonnene Legs vor. */
(function(){
'use strict';
if(!('speechSynthesis'in window)||typeof window.submitFinalTurnScore!=='function')return;
const key='dartpro-speak-v1';
const on=()=>{try{return localStorage.getItem(key)==='1';}catch(_){return false;}};
function say(text){try{const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';u.rate=1;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(_){}}
const words={180:'Hundertachtzig!',140:'Hundertvierzig',100:'Hundert'};
const original=window.submitFinalTurnScore;
window.submitFinalTurnScore=async function(value){
  const m=typeof activeMatch!=='undefined'?activeMatch:null;
  if(!on()||!m||m.isFinished)return original.apply(this,arguments);
  const before={t1:Number(m.p1TotalScore||0),t2:Number(m.p2TotalScore||0),l1:Number(m.p1Legs||0),l2:Number(m.p2Legs||0)};
  const r=await original.apply(this,arguments);
  try{
    const d1=Number(m.p1TotalScore||0)-before.t1,d2=Number(m.p2TotalScore||0)-before.t2;
    const who=d1>0?m.p1:d2>0?m.p2:null,delta=Math.max(d1,d2);
    const legWon=Number(m.p1Legs||0)>before.l1?m.p1:Number(m.p2Legs||0)>before.l2?m.p2:null;
    const C=window.dartCaller;
    if(C&&C.active()){
      if(m.isFinished){const w=Number(m.p1Legs)>Number(m.p2Legs)?m.p1:m.p2;C.call({type:'match',name:w?.name,id:w?.id});}
      else if(legWon)C.call({type:'leg',name:legWon.name,id:legWon.id});
      else if(delta>0){const rest=who===m.p1?Number(m.p1Score):Number(m.p2Score);C.call({type:'score',value:delta,rest,name:who?.name,id:who?.id});}
      else C.call({type:'bust'});
      return r;
    }
    const parts=[];
    if(m.isFinished){const w=Number(m.p1Legs)>Number(m.p2Legs)?m.p1:m.p2;parts.push(`Spiel gewonnen: ${w?.name||'Sieger'}.`);}
    else if(legWon){parts.push(`Leg gewonnen: ${legWon.name}.`);}
    else if(delta>0){parts.push(words[delta]||String(delta));const rest=who===m.p1?Number(m.p1Score):Number(m.p2Score);if(Number.isFinite(rest)&&rest>0&&rest<=170)parts.push(`${who.name}, noch ${rest}.`);}
    else parts.push('Kein Score.');
    say(parts.join(' '));
  }catch(_){}
  return r;
};
const panel=document.getElementById('dartNotifications');
if(panel){const l=document.createElement('label');l.className='dart-speak';const c=document.createElement('input');c.type='checkbox';c.checked=on();c.onchange=()=>{try{localStorage.setItem(key,c.checked?'1':'0');}catch(_){}if(c.checked)say('Ansage ist eingeschaltet.');};l.append(c,' 🔊 Spielstände ansagen (nur dieses Gerät)');panel.append(l);}
})();

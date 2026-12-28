(function(){
'use strict';
const $=id=>document.getElementById(id), clone=x=>JSON.parse(JSON.stringify(x));
window.getMatchDistance=()=>Math.max(1,Math.min(99,Math.trunc(Number($('selectBestOf').value)||3)));
window.describeDistance=n=>n%2 ? `Best of ${n} · zuerst ${Math.floor(n/2)+1} Legs` : `${n} Legs · Unentschieden möglich`;
window.updateDistanceHint=()=>{$('dp-distance-hint').textContent=describeDistance(getMatchDistance());};
const hits=[{score:0,label:'Miss',double:false}];
for(let n=1;n<=20;n++)for(const [m,p] of [[1,'S'],[2,'D'],[3,'T']])hits.push({score:n*m,label:p+n,double:m===2});
hits.push({score:25,label:'Bull',double:false},{score:50,label:'Bullseye',double:true});
const sums=[new Set([0])];for(let d=1;d<=3;d++)sums.push(new Set([...sums[d-1]].flatMap(a=>hits.map(h=>a+h.score))));
function distribution(avg){let lo=-2,hi=2;for(let k=0;k<55;k++){const t=(lo+hi)/2,weights=hits.map(h=>Math.exp(t*h.score));const z=weights.reduce((a,b)=>a+b,0),mean=weights.reduce((a,w,i)=>a+w*hits[i].score,0)/z;if(mean<avg/3)lo=t;else hi=t;}const w=hits.map(h=>Math.exp((lo+hi)/2*h.score)),z=w.reduce((a,b)=>a+b,0);return w.map(v=>v/z);}
const cache=new Map();
function botVisit(rest,avg,finish,rng=Math.random){return dartTrainingCore.botVisit(rest,avg,finish,rng,game?.startScore||501);}

function applyVisit(game,who,visit){
 const p=game.players[who];p.darts+=visit.bust?3:visit.darts;
 if(!visit.bust){p.score-=visit.score;p.total+=visit.score;}
 let event=null;
 if(p.score===0){
  p.legs++;const legs=game.players[0].legs+game.players[1].legs;
  game.finished=p.legs>=Math.floor(game.bestOf/2)+1||legs>=game.bestOf;
  event=game.finished?(game.players[0].legs===game.players[1].legs?'draw':'match'):'leg';
  if(!game.finished){game.players.forEach(x=>x.score=game.startScore);game.turn=(game.starter+legs)%2;}
 }else game.turn=1-who;
 return event;
}
window.dartBotEngine={hits,sums,botVisit,applyVisit};
let game=null,history=[],timer=null;const storageKey='dartpro.bot.training.v1';
let botInputMode='single',botMultiplier=1,botThrown=[];
function clearBotInput(){botThrown=[];botMultiplier=1;$('bot-score').value='';$('bot-darts').value='3';$('bot-double').checked=false;paintBotInput();}
function paintBotInput(){
 const disabled=!game||game.finished||game.turn!==0;
 $('bot-single-panel').hidden=botInputMode!=='single';$('bot-manual-panel').hidden=botInputMode!=='manual';
 $('bot-score').required=botInputMode==='manual';
 for(const mode of ['single','manual']){$('bot-mode-'+mode).classList.toggle('active',botInputMode===mode);$('bot-mode-'+mode).setAttribute('aria-pressed',String(botInputMode===mode));}
 for(let i=0;i<3;i++)$('bot-dart-'+i).textContent=botThrown[i]?.label||'–';
 const sum=botThrown.reduce((n,d)=>n+d.score,0);$('bot-visit-total').textContent=sum;
 $('bot-visit-rest').textContent=game?game.players[0].score-sum:'–';
 if(game){for(let i=0;i<2;i++){const partial=i===0&&game.turn===0?sum:0,score=game.players[i].score-partial,left=i===0&&game.turn===0?3-botThrown.length:3;$('bot-points-'+i).textContent=score;$('bot-checkout-'+i).textContent=game.finished?'–':dartCheckout(score,left,game.finish);}}
 document.querySelectorAll('[data-bot-mult]').forEach(b=>{const n=Number(b.dataset.botMult);b.classList.toggle('active-single',n===1&&botMultiplier===n);b.classList.toggle('active-double',n===2&&botMultiplier===n);b.classList.toggle('active-triple',n===3&&botMultiplier===n);b.setAttribute('aria-pressed',String(botMultiplier===n));b.disabled=disabled;});
 document.querySelectorAll('[data-bot-hit],[data-bot-key],#bot-clear-darts').forEach(b=>{b.disabled=disabled;});
 $('bot-bull-key').disabled=disabled||botMultiplier===3;$('bot-bull-key').textContent=botMultiplier===2?'Bullseye · 50':'Bull · 25';
}
function finishBotVisit(v){
 $('bot-error').textContent='';history.push(clone(game));if(history.length>30)history.shift();
 botThrown=[];botMultiplier=1;record(0,v);clearBotInput();schedule();
}
function singleBotDart(base){
 if(!game||game.finished||game.turn!==0||botThrown.length>=3)return;
 if(base===25&&botMultiplier===3)return;
 const score=base*botMultiplier,label=base===0?'Miss':base===25?(botMultiplier===2?'Bullseye':'Bull'):['','S','D','T'][botMultiplier]+base;
 const double=botMultiplier===2&&base!==0;botThrown.push({score,label,double});botMultiplier=1;
 const sum=botThrown.reduce((n,d)=>n+d.score,0),rest=game.players[0].score-sum;
 const bust=rest<0||(game.finish==='double'&&(rest===1||(rest===0&&!double)));
 if(bust||rest===0||botThrown.length===3){finishBotVisit({score:bust?0:sum,darts:botThrown.length,bust,thrown:botThrown.map(d=>d.label)});}
 else paintBotInput();
}
for(const mode of ['single','manual'])$('bot-mode-'+mode).addEventListener('click',()=>{
 if(mode===botInputMode)return;if((botThrown.length||$('bot-score').value)&&!confirm('Aktuelle Eingabe verwerfen und Eingabemodus wechseln?'))return;
 botInputMode=mode;clearBotInput();$('bot-error').textContent='';
});
document.querySelectorAll('[data-bot-mult]').forEach(b=>b.addEventListener('click',()=>{botMultiplier=Number(b.dataset.botMult);paintBotInput();}));
document.querySelectorAll('[data-bot-hit]').forEach(b=>b.addEventListener('click',()=>singleBotDart(Number(b.dataset.botHit))));
$('bot-clear-darts').addEventListener('click',()=>{botThrown=[];botMultiplier=1;paintBotInput();});
document.querySelectorAll('[data-bot-key]').forEach(b=>b.addEventListener('click',()=>{
 if(!game||game.finished||game.turn!==0)return;const input=$('bot-score'),key=b.dataset.botKey;
 if(key==='BACK')input.value=input.value.slice(0,-1);else if(input.value.length<3)input.value+=key;
 $('bot-error').textContent='';
}));

function save(){try{localStorage.setItem(storageKey,JSON.stringify({game,history}));}catch(_){}}
function cancel(){clearTimeout(timer);timer=null;}
function render(){
 $('bot-game').hidden=!game;paintBotInput();if(!game)return;
 for(let i=0;i<2;i++){const p=game.players[i];$('bot-player-'+i).textContent=p.name;$('bot-legs-'+i).textContent=p.legs+' Legs';$('bot-points-'+i).textContent=p.score;$('bot-stat-'+i).textContent=`AVG ${p.darts?(p.total/p.darts*3).toFixed(1):'0.0'} · ${p.darts} Darts`;$('bot-card-'+i).classList.toggle('active',!game.finished&&game.turn===i);}
 const tied=game.players[0].legs===game.players[1].legs;
 $('bot-status').textContent=game.finished?(tied?'Unentschieden':(game.players[0].legs>game.players[1].legs?game.players[0].name:'Bot')+' gewinnt')+` · ${game.players[0].legs}:${game.players[1].legs} Legs`:(game.turn===0?'Du bist am Zug':'Bot ist am Zug')+` · ${describeDistance(game.bestOf)} · Ziel-AVG ${game.targetAvg} · ${game.finish==='double'?'Double Out':'Straight Out'}`;
 $('bot-submit').disabled=game.finished||game.turn!==0;$('bot-score').disabled=game.finished||game.turn!==0;$('bot-darts').disabled=game.finished||game.turn!==0;$('bot-double').disabled=game.finished||game.turn!==0;
 $('bot-double-label').hidden=game.finish!=='double';$('bot-undo').disabled=!history.length;paintBotInput();
 $('bot-log').replaceChildren();for(const line of game.log.slice(-10).reverse()){const el=document.createElement('p');el.textContent=line;$('bot-log').append(el);}
}
function showEvent(event,who,visit,checkout){
 const p=game.players[who];
 if(event)window.dartVisuals.present(event,{name:event==='draw'?'Beide gleichauf':p.name,score:`${game.players[0].legs} : ${game.players[1].legs}`,checkout,stats:window.dartResultStats?.({p1:game.players[0],p2:game.players[1],p1Legs:game.players[0].legs,p2Legs:game.players[1].legs,p1Darts:game.players[0].darts,p2Darts:game.players[1].darts,p1TotalScore:game.players[0].total,p2TotalScore:game.players[1].total},checkout)||''});
 else if(visit.bust)window.dartVisuals.bust({turn:1,p1:{name:p.name}});
 else if(visit.score===180)window.dartVisuals.present('maximum',{name:p.name});
}
function record(who,v){if(who===0&&game.rewardUser===window.dartAuth?.userId)game.rewardDarts=(game.rewardDarts||0)+v.darts;
 const before=game.players[who].score;const event=applyVisit(game,who,v);game.log.push(`${game.players[who].name}: ${v.bust?'Überworfen':v.score+' Punkte'} · ${v.darts} Darts${v.thrown?' ('+v.thrown.join(', ')+')':''}${event?' · '+(event==='leg'?'Leg gewonnen':event==='draw'?'Unentschieden':'Match gewonnen'):''}`);game.log=game.log.slice(-60);save();render();showEvent(event,who,v,before);try{const C=window.dartCaller,pl=game.players[who];if(C?.active()){if(event==='match'||event==='draw')C.call({type:'match',name:event==='draw'?'':pl.name});else if(event==='leg')C.call({type:'leg',name:pl.name});else if(v.bust)C.call({type:'bust'});else C.call({type:'score',value:v.score,rest:pl.score,name:who===0?pl.name:''});}}catch(_){}
 if(game.finished&&game.rewardDarts>=15&&game.rewardUser===window.dartAuth?.userId&&game.rewardId)
  window.dartRewards?.queue({id:game.rewardId,user:game.rewardUser,darts:game.rewardDarts});}
function schedule(){cancel();if(window.dartTrainingActive||!game||game.finished||game.turn!==1||$('view-bot').style.display==='none')return;timer=setTimeout(()=>{timer=null;if(!game||game.finished||game.turn!==1)return;if(!$('dp-moment').hidden){schedule();return;}record(1,botVisit(game.players[1].score,game.targetAvg,game.finish));schedule();},1100);}
$('bot-new').addEventListener('click',()=>{
 const avg=Number($('bot-avg').value),distance=Number($('bot-distance').value);
 if(!Number.isInteger(avg)||avg<20||avg>120||!Number.isInteger(distance)||distance<1||distance>99){alert('Bitte Ziel-AVG 20–120 und Leg-Anzahl 1–99 eingeben.');return;}
 if(game&&!game.finished&&!confirm('Laufendes Bot-Training durch ein neues Match ersetzen?'))return;
 cancel();window.dartVisuals.hide();history=[];
 const start=Number($('bot-start').value),starter=Number($('bot-starter').value);
 game={rewardId:crypto.randomUUID(),rewardUser:window.dartAuth?.userId,rewardDarts:0,bestOf:distance,startScore:start,targetAvg:avg,finish:$('bot-finish').value,starter,turn:starter,finished:false,log:[],players:[$('bot-name').value.trim()||'Du',`Bot · AVG ${avg}`].map(name=>({name,score:start,legs:0,darts:0,total:0}))};
 $('bot-error').textContent='';clearBotInput();save();render();schedule();$('bot-game').scrollIntoView({behavior:'smooth',block:'start'});
});
$('bot-entry').addEventListener('submit',event=>{
 event.preventDefault();if(botInputMode!=='manual'||!game||game.finished||game.turn!==0)return;
 const val=Number($('bot-score').value),darts=Number($('bot-darts').value),rest=game.players[0].score,isDouble=$('bot-double').checked;
 const invalid=$('bot-score').value.trim()===''||!Number.isInteger(val)||val<0||val>180||!sums[darts]?.has(val);
 if(invalid){$('bot-error').textContent='Diese Punktzahl ist mit der gewählten Dart-Anzahl nicht möglich.';return;}
 if(val===rest&&game.finish==='double'&&isDouble&&!hits.some(h=>h.double&&sums[darts-1].has(val-h.score))){$('bot-error').textContent='Mit dieser Dart-Anzahl ist kein Double-Out-Checkout möglich.';return;}
 const bust=val>rest||(game.finish==='double'&&(rest-val===1||(val===rest&&!isDouble)));
 if(!bust&&val!==rest&&darts!==3){$('bot-error').textContent='Eine normale Aufnahme besteht aus drei Darts.';return;}
 finishBotVisit({score:bust?0:val,darts,bust});
});
$('bot-undo').addEventListener('click',()=>{if(!history.length)return;cancel();window.dartVisuals.hide();game=history.pop();clearBotInput();$('bot-error').textContent='';save();render();schedule();});
window.dartClassicBotCamera={
 scoreboard:()=>({turn:game.turn,players:game.players.map(p=>({name:p.name,score:p.score})),caption:'Restpunkte · gebucht',detail:'X01 · Botspiel'}),
 mount:$('bot-game'),before:$('bot-entry'),manual:[$('bot-entry')],
 controls:[$('bot-new'),$('bot-undo')],
 game:()=>!window.dartTrainingActive&&$('view-bot').style.display!=='none'&&game&&!game.finished?game:null,
 ready:()=>game.turn===0,
 hasDraft:()=>!!(botThrown.length||$('bot-score').value),
 revision:()=>game.log.length+':'+game.turn+':'+game.players.map(player=>player.darts).join(':'),
 nextTarget(darts){
  return (game.players[0].score-darts.reduce((total,hit)=>total+hit.value,0))+' REST';
 },
 complete(darts){
  let rest=game.players[0].score;
  for(const [index,hit] of darts.entries()){
   rest-=hit.value;
   if(rest<=0||game.finish==='double'&&rest===1)return index===darts.length-1;
  }
  return darts.length===3;
 },
 submit(darts){
  const score=darts.reduce((sum,hit)=>sum+hit.value,0);
  const rest=game.players[0].score-score;
  const bust=rest<0||game.finish==='double'&&(rest===1||rest===0&&darts.at(-1).mult!==2);
  finishBotVisit({score:bust?0:score,darts:darts.length,bust,thrown:darts.map(hit=>dartTrainingCore.hit(hit.base,hit.mult).label)});
 }
};
const oldSwitch=window.switchView;window.switchView=function(phase){cancel();$('view-bot').style.display=phase==='bot'?'block':'none';oldSwitch(phase);if(phase==='bot'){render();schedule();}};
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.game&&Array.isArray(saved.game.players)&&saved.game.players.length===2&&[0,1].includes(saved.game.turn)&&saved.game.bestOf>=1&&saved.game.bestOf<=99&&saved.game.targetAvg>=20&&saved.game.targetAvg<=120&&Array.isArray(saved.game.log)){game=saved.game;history=Array.isArray(saved.history)?saved.history.slice(-30):[];}}catch(_){}
render();
})();

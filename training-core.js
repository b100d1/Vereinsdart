/* Vereinsdart Pro training: deterministic rules, injectable RNG, no backend writes. */
(function(root){
'use strict';
const B=root.dartBermudaCore||(typeof require!=='undefined'?require('./bermuda-core.js'):null);
const targets=[20,19,18,17,16,15,25], ring=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const modes={
 x01:['301 / 501 / 701','Auf exakt null, wahlweise mit Double Out. Überwerfen setzt die ganze Aufnahme zurück. Best of: Mehrheit der Legs gewinnt; spätestens nach der gewählten Leg-Anzahl entscheidet die Leg-Zahl, Gleichstand ist möglich.'],
 clock:['Around the Clock','Nacheinander 1 bis 20, danach Bull (25 oder 50). Single, Double oder Triple zählt jeweils als ein Ziel. Wer zuerst fertig ist, gewinnt.'],
 doubles:['Doppel-Runde','Nacheinander D1 bis D20, danach Bullseye. Nur das geforderte Doppel zählt. Wer zuerst fertig ist, gewinnt.'],
 bobs:['Bob’s 27','Start bei 27. Je drei Darts auf D1 bis D20 und Bullseye. Treffer addieren den Doppelwert; ohne Treffer wird er einmal abgezogen. Trainingsvariante: Auch unter null weiterspielen. Höchster Endstand gewinnt.'],
 cricket:['Cricket','20 bis 15 und Bull mit je drei Marken schließen (Single 1, Double 2, Triple 3). Weitere Marken geben Punkte, solange ein Gegner das Feld noch offen hat. Alles geschlossen und mindestens gleich viele Punkte wie jeder Gegner: Sieg.'],
 shanghai:['Shanghai','Sieben Runden auf 1 bis 7. Nur die Rundenzahl zählt. Single + Double + Triple in derselben Aufnahme gewinnt sofort. Sonst gewinnt nach Runde 7 die höchste Punktzahl.'],
 high:['Highscore','Zehn Runden mit je drei Darts. Alle Punkte zählen. Höchste Summe gewinnt; Gleichstand ist unentschieden.'],
 bermuda:['Bermuda','13 Runden auf 12, 13, 14, ein beliebiges Doppel, 15, 16, 17, ein beliebiges Triple, 18, 19, 20, Bull und Bullseye. Treffer auf das Rundenziel zählen ihren Wert (Bull-Runde: Bull und Bullseye je 25; Bullseye-Runde: nur Bullseye, 50). Ohne Treffer in der Aufnahme wird der Punktestand halbiert (abgerundet). Höchste Summe gewinnt.'],
 checkout:['Checkout-Trainer','Zehn Runden mit Checkouts, für alle dieselben (Bereich wählbar). Jeder hat pro Checkout eine Aufnahme mit drei Darts, Double Out. Gecheckt: der Checkout-Wert zählt als Punkte. Überworfen oder nicht gecheckt: 0 Punkte. Der Weg-Vorschlag zeigt, wie Profis es spielen. Höchste Summe gewinnt.'],
 killer:['Killer','Partyspiel ab 2 Spielern: Jeder bekommt eine eigene Zahl und 3 Leben. Triff das Doppel deiner Zahl, dann bist du Killer. Als Killer kostet jedes Doppel einer Gegner-Zahl diesem Spieler ein Leben. Triffst du als Killer dein eigenes Doppel, verlierst du selbst eins. Wer zuletzt noch Leben hat, gewinnt.'],
 balloons:['Ballon-Challenge','Zehn Runden auf wechselnde, für alle gleiche Ziele. Ein Treffer auf die Zielzahl lässt einen Ballon platzen: Single 1, Double 2, Triple 3 Punkte. Höchste Summe gewinnt.']
};
function hit(base,mult=1){if(!Number.isInteger(base)||![0,25,...ring].includes(base)||![1,2,3].includes(mult)||(base===25&&mult===3))throw Error('Ungültiger Dart');return {base,mult:base?mult:1,score:base*mult,label:!base?'Miss':base===25?(mult===2?'Bullseye':'Bull'):['','S','D','T'][mult]+base};}
const hits=[hit(0),...ring.flatMap(n=>[1,2,3].map(m=>hit(n,m))),hit(25),hit(25,2)];
const doubleRate=avg=>Math.max(.06,Math.min(.65,.06+(avg-20)*.0059));
function aimed(base,mult,avg,rng=Math.random,prof){
 const p=mult===2?(prof&&prof.dbl?prof.dbl:doubleRate(avg)):mult===3?Math.min(.78,.08+(avg-20)*.006):Math.min(.96,.35+(avg-20)*.0061);
 if(rng()<p)return hit(base,mult);
 const r=rng();if(r<.38)return hit(0);if(r<.8)return hit(base,mult===1?1:1);
 if(base===25)return hit(ring[Math.floor(rng()*20)],1);
 const i=ring.indexOf(base);return hit(ring[(i+(rng()<.5?1:19))%20],1);
}
const weightCache=new Map();
function scoring(mean,rng){const k=Math.round(mean*100);let w=weightCache.get(k);if(!w){let lo=-2,hi=2;for(let i=0;i<45;i++){let t=(lo+hi)/2,z=0,s=0;for(const h of hits){const v=Math.exp(t*h.score);z+=v;s+=v*h.score;}if(s/z<mean/3)lo=t;else hi=t;}w=hits.map(h=>Math.exp((lo+hi)/2*h.score));const z=w.reduce((a,b)=>a+b);w=w.map(v=>v/z);weightCache.set(k,w);}let r=rng();for(let i=0;i<w.length;i++){r-=w[i];if(r<=0)return hits[i];}return hits[hits.length-1];}
function xAim(rest,finish){if(finish==='straight'&&rest<=20)return [rest,1];if(rest===50||rest<=40&&rest%2===0)return [rest/2,2];if(rest<62){const n=rest>40?rest-40:(rest%2?1:rest-32);return [Math.max(1,Math.min(20,n)),1];}return null;}
function scoreMean(avg,finish,start=501){const tables=root.dartBotCalibration;const rows=tables?.[finish]?.[start];if(!rows)return Math.min(175,avg*1.25);const low=Math.max(20,Math.min(115,Math.floor(avg/5)*5)),t=(avg-low)/5;return rows[(low-20)/5]*(1-t)+rows[(low-20)/5+1]*t;}
function botVisit(rest,avg,finish,rng=Math.random,start=501,overrideMean,prof){
 avg=Math.max(20,Math.min(120,avg));let remaining=rest,total=0,attempts=0,made=0;const thrown=[],details=[];
 const mean=overrideMean??scoreMean(avg,finish,start); // Fixed skill; never compensate for earlier scores.
 for(let i=0;i<3;i++){const aim=xAim(remaining,finish);const trying=finish==='double'&&aim?.[1]===2&&aim[0]*2===remaining;
 const h=aim?aimed(aim[0],aim[1],avg,rng,prof):scoring(mean,rng);if(trying)attempts++;details.push(h);thrown.push(h.label);remaining-=h.score;
 if(remaining<0||finish==='double'&&(remaining===1||remaining===0&&h.mult!==2))return {score:0,darts:i+1,bust:true,finish:false,thrown,details,attempts,made};
 total+=h.score;if(!remaining){made=trying?1:0;return {score:total,darts:i+1,bust:false,finish:true,thrown,details,attempts,made};}}
 return {score:total,darts:3,bust:false,finish:false,thrown,details,attempts,made};
}
function create(mode,players,options={}){const made=create0(mode,players,options);return mode==='killer'?createKiller(made,options):made;}
function create0(mode,players,options={}){if(!modes[mode]||!players.length||players.every(p=>p.bot))throw Error('Mindestens einen menschlichen Spieler auswählen.');
 if(mode==='killer'&&players.length<2)throw Error('Killer braucht mindestens 2 Spieler – füge Mitspieler, Gäste oder Bots hinzu.');
 const start=[301,501,701,1001].includes(options.start)?options.start:501,bo=Math.max(1,Math.min(99,options.bestOf||3));
 return {version:1,mode,start,bestOf:bo,finish:mode==='checkout'?'double':options.finish==='straight'?'straight':'double',range:RANGES[options.range]?options.range:'mixed',checkouts:mode==='checkout'?checkouts(options.range,options.rng):null,round:1,turn:0,visit:[],done:false,winners:[],message:'',leg:1,
 players:players.map(p=>({...p,avg:Math.max(20,Math.min(120,+p.avg||60)),hc:mode==='x01'&&Number.isInteger(p.hc)&&p.hc>=101&&p.hc<start?p.hc:null,score:mode==='x01'?(Number.isInteger(p.hc)&&p.hc>=101&&p.hc<start?p.hc:start):mode==='bobs'?27:0,target:1,marks:{},darts:0,total:0,legs:0,attempts:0,made:0,checks:0,tries:0,rest:0})),balloons:[3,17,8,20,5,14,11,19,7,16]};}
function createKiller(s,options={}){const rng=options.rng||Math.random,nums=Array.from({length:20},(_,i)=>i+1);for(let i=nums.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[nums[i],nums[j]]=[nums[j],nums[i]];}
 const lives=Math.max(1,Math.min(5,+options.lives||3));s.players.forEach((p,i)=>{p.num=nums[i];p.lives=lives;p.score=lives;p.killer=false;p.kills=0;});s.lives=lives;return s;}
const BOGEY=[159,162,163,165,166,168,169];
const RANGES={easy:[2,40],mid:[41,80],hard:[81,170],mixed:[2,170]};
function checkouts(range,rng=Math.random){const [lo,hi]=RANGES[range]||RANGES.mixed,out=[];
 while(out.length<10){const n=lo+Math.floor(rng()*(hi-lo+1));if(BOGEY.includes(n)||out.includes(n)&&hi-lo>12)continue;if(range==='mixed'&&out.length<3&&n>60)continue;out.push(n);}
 if(range==='mixed')out.sort((a,b)=>a-b);return out;}
function winner(s,indices){s.done=true;s.winners=indices;}
function endRound(s){s.visit=[];s.turn++;if(s.turn===s.players.length){s.turn=0;s.round++;}if(s.mode==='killer'&&!s.done){let g=0;while(s.players[s.turn].lives<=0&&g++<s.players.length){s.turn++;if(s.turn===s.players.length){s.turn=0;s.round++;}}}const max={bobs:21,shanghai:7,high:10,balloons:10,bermuda:13,checkout:10}[s.mode];if(max&&s.round>max){const best=Math.max(...s.players.map(p=>p.score));winner(s,s.players.map((p,i)=>p.score===best?i:-1).filter(i=>i>=0));}}
function dart(s,h){if(s.done)throw Error('Training beendet');h=hit(h.base,h.mult);const p=s.players[s.turn];if(!s.visit.length)s.visitStart=p.score;s.message='';s.visit.push(h);p.darts++;
 if(s.mode==='x01'){const r=p.score-h.score;if(r<0||s.finish==='double'&&(r===1||r===0&&h.mult!==2)){p.score=s.visitStart;p.total-=s.visit.slice(0,-1).reduce((a,b)=>a+b.score,0);p.darts+=3-s.visit.length;s.message='Überworfen';endRound(s);return s;}p.score=r;p.total+=h.score;if(r===0){p.legs++;s.message=p.name+' gewinnt das Leg';if(p.legs>=Math.floor(s.bestOf/2)+1||s.leg>=s.bestOf){const best=Math.max(...s.players.map(p=>p.legs));winner(s,s.players.map((p,i)=>p.legs===best?i:-1).filter(i=>i>=0));}else{s.leg++;s.players.forEach(p=>p.score=p.hc||s.start);s.turn=(s.leg-1)%s.players.length;s.visit=[];}return s;}}
 else if(s.mode==='checkout'){const t=s.checkouts[s.round-1];if(s.visit.length===1)p.rest=t;const r=p.rest-h.score;
  if(r<0||r===1||r===0&&h.mult!==2){p.rest=t;p.tries++;p.lastCo=false;p.darts+=3-s.visit.length;s.message='Überworfen';endRound(s);return s;}
  p.rest=r;if(r===0){p.score+=t;p.checks++;p.tries++;p.lastCo=true;p.best=Math.max(p.best||0,t);s.message='Checkout '+t+'!';endRound(s);return s;}
  if(s.visit.length===3){p.tries++;p.lastCo=false;s.message='Nicht gecheckt';}}
 else if(s.mode==='clock'||s.mode==='doubles'){const n=p.target===21?25:p.target;if(h.base===n&&(s.mode==='clock'||h.mult===2)){p.target++;s.message='Treffer!';if(p.target===22)winner(s,[s.turn]);}}
 else if(s.mode==='cricket'){if(targets.includes(h.base)){const before=p.marks[h.base]||0,extra=Math.max(0,before+h.mult-3);p.marks[h.base]=Math.min(3,before+h.mult);if(s.players.some((q,i)=>i!==s.turn&&(q.marks[h.base]||0)<3))p.score+=extra*h.base;}if(targets.every(n=>p.marks[n]===3)&&s.players.every(q=>q.score<=p.score))winner(s,[s.turn]);}
 else if(s.mode==='killer'){if(h.mult===2){const o=s.players.findIndex(q=>q.num===h.base&&q.lives>0);
  if(o===s.turn){if(!p.killer){p.killer=true;s.message=p.name+' ist jetzt KILLER!';}else{p.lives--;p.score=p.lives;s.message=p.lives?'Eigentor! '+p.name+' verliert ein Leben':'Eigentor! '+p.name+' ist raus';}}
  else if(o>=0){const q=s.players[o];if(p.killer){q.lives--;q.score=q.lives;p.kills++;s.message=q.lives?q.name+' verliert ein Leben':q.name+' ist raus!';}else s.message='Erst D'+p.num+' treffen, dann bist du Killer';}}
  const alive=s.players.map((q,i)=>q.lives>0?i:-1).filter(i=>i>=0);if(alive.length===1){winner(s,alive);return s;}
  if(p.lives<=0){endRound(s);return s;}}
 else if(s.mode==='high')p.score+=h.score;
 else if(s.mode==='balloons'){if(h.base===s.balloons[s.round-1]){p.score+=h.mult;s.message='Ballon geplatzt!';}}
 else if(s.mode==='shanghai'){if(h.base===s.round)p.score+=h.score;if([1,2,3].every(m=>s.visit.some(h=>h.base===s.round&&h.mult===m)))winner(s,[s.turn]);}
 else if(s.mode==='bermuda'&&s.visit.length===3){const r=B.visit(p.score,s.round,s.visit);p.score=r.score;p.lastGain=r.gained;s.message=r.halved?'Halbiert!':r.valid?'+'+r.gained:'Kein Treffer';}
 else if(s.mode==='bobs'&&s.visit.length===3){const n=s.round===21?25:s.round,count=s.visit.filter(h=>h.base===n&&h.mult===2).length;p.score+=count?count*n*2:-n*2;}
 if(!s.done&&s.visit.length===3)endRound(s);return s;}
function botDarts(s,rng=Math.random){const p=s.players[s.turn];if(s.mode==='x01')return botVisit(p.score,p.avg,s.finish,rng,s.start,undefined,p.prof).details;
 if(s.mode==='checkout')return botVisit(s.visit.length?p.rest:s.checkouts[s.round-1],p.avg,'double',rng,501).details.slice(0,3-s.visit.length);
 const temp=JSON.parse(JSON.stringify(s)),out=[];const turn=s.turn,round=s.round;
 while(out.length<3&&!temp.done&&temp.turn===turn&&temp.round===round){const q=temp.players[turn];let base,mult=1;
 if(s.mode==='clock'||s.mode==='doubles'){base=q.target===21?25:q.target;mult=s.mode==='doubles'?2:1;}
 else if(s.mode==='bobs'){base=s.round===21?25:s.round;mult=2;}
 else if(s.mode==='balloons')base=s.balloons[s.round-1];
 else if(s.mode==='killer'){mult=2;if(!q.killer)base=q.num;else{const foes=temp.players.filter((r,i)=>i!==turn&&r.lives>0).sort((a,b)=>a.lives-b.lives||b.kills-a.kills);base=(foes[0]||q).num;}}
 else if(s.mode==='bermuda')[base,mult]=B.aim(s.round);
 else if(s.mode==='shanghai'){base=s.round;mult=[1,2,3].find(m=>!temp.visit.some(h=>h.base===base&&h.mult===m))||3;}
 else if(s.mode==='cricket'){base=targets.find(n=>(q.marks[n]||0)<3)||targets.find(n=>s.players.some(r=>(r.marks[n]||0)<3))||20;mult=base===25?2:3;}
 const h=s.mode==='high'?scoring(p.avg,rng):aimed(base,mult,p.avg,rng);out.push(h);dart(temp,h);}return out;}
root.dartTrainingCore={RANGES,BOGEY,checkouts,modes,targets,hit,hits,doubleRate,aimed,botVisit,create,dart,botDarts,scoring};
if(typeof module!=='undefined')module.exports=root.dartTrainingCore;
})(typeof window!=='undefined'?window:globalThis);

/* Arcade (0.65): Regeln der Arcade-Spiele, deterministisch und ohne DOM.
   Ein Spiel ist vollständig beschrieben durch {game, players, seed, inputs}: Handy und TV
   rechnen daraus denselben Stand (create + replay). dart() liefert Ereignisse für Animationen.
   Jede Aufnahme hat drei Darts; danach ist der nächste Spieler dran. */
(function(root){
'use strict';
const RING=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const GAMES={
 meteor:{title:'Meteorhagel',icon:'☄️',players:[1,6],text:'Meteore mit Zahlen stürzen auf die Stadt. Triff ihre Zahl, um sie abzuschießen: Single 1 Schaden, Double 2, Triple 3. Bull trifft den tiefsten Meteor, Bullseye zerstört ihn. Nach jeder Aufnahme sinken alle Meteore. Was unten ankommt, kostet Schild. Überlebt 10 Runden!'},
 race:{title:'Dart-Rallye',icon:'🏁',players:[1,6],text:'Jede Runde gibt es eine Turbo-Zahl. Turbo-Zahl: Single 2 Felder, Double 4, Triple 6. Bull 3, Bullseye 5. Jeder andere Treffer 1 Feld, ein Fehlwurf 0. Wer am Ende der Runde als Erster über 40 Feldern liegt, gewinnt.'},
 safe:{title:'Tresorknacker',icon:'🔐',players:[1,6],text:'Jeder Tresor hat drei Schlösser mit Zahl und Pflicht-Ring (S, D oder T, höher geht immer). Alle drei offen: Tresor geknackt, nächster wird schwerer. Daneben treffen erhöht den Alarm, bei 100 % ist der Tresor weg. 10 Runden, meiste Beute gewinnt.'}
};
const METEOR_ROWS=6,TRACK=40,ROUNDS=10;
// Weitere Spiele melden sich mit register() an (arcade-core2.js)
const EXT={};
function register(key,def){EXT[key]=def;GAMES[key]=def.info;}

// Zufall mit Startwert (mulberry32), Zustand als Zahl im Spielstand
function rand(s){let t=(s.rng=(s.rng+0x6D2B79F5)>>>0);t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;}
const pick=(s,n)=>Math.floor(rand(s)*n);
function hit(base,mult=1){
 if(!Number.isInteger(base)||!(base===0||base===25||base>=1&&base<=20)||![1,2,3].includes(mult)||base===25&&mult===3)throw Error('Ungültiger Dart');
 return {base,mult:base?mult:1};
}
const label=h=>!h.base?'Miss':h.base===25?(h.mult===2?'Bullseye':'Bull'):['','S','D','T'][h.mult]+h.base;
const score=h=>h.base*h.mult;

function create(game,names,seed=1){
 if(!GAMES[game])throw Error('Unbekanntes Spiel');
 const list=(names||[]).map(n=>String(n||'').trim().slice(0,24)).filter(Boolean);
 const [lo,hi]=GAMES[game].players||[1,6];
 if(list.length<lo||list.length>hi)throw Error(lo===hi?lo+' Spieler':lo+' bis '+hi+' Spieler');
 const s={v:1,game,seed:seed>>>0,rng:seed>>>0,round:1,turn:0,visit:[],done:false,winners:[],ev:0,
  players:list.map((name,i)=>({name,score:0,color:i}))};
 if(game==='meteor'){s.shield=100;s.meteors=[];s.nextId=1;s.saved=false;for(let r=0;r<3;r++)spawnMeteor(s,r);}
 if(game==='race'){s.players.forEach(p=>{p.pos=0;p.boosts=0;});s.turbo=1+pick(s,20);}
 if(game==='safe')s.players.forEach(p=>{p.level=1;p.vaults=0;p.alarm=0;p.vault=newVault(s,1);});
 if(EXT[game])EXT[game].init(s,KIT);
 return s;
}

// ---------- Meteorhagel ----------
function spawnMeteor(s,row=0){
 const used=new Set(s.meteors.map(m=>m.n));
 let n=rand(s)<.08?25:1+pick(s,20);for(let i=0;i<6&&used.has(n);i++)n=1+pick(s,20);
 const r=rand(s),hp=n===25?3:r<.6?1:r<.9?2:3;
 // horizontale Lage: Abstand zu Meteoren derselben Reihe
 let x=.12+rand(s)*.76;for(let i=0;i<6&&s.meteors.some(m=>Math.abs(m.row-row)<=1&&Math.abs(m.x-x)<.14);i++)x=.12+rand(s)*.76;
 const m={id:s.nextId++,n,hp,max:hp,row,x:Math.round(x*1000)/1000};
 s.meteors.push(m);return m;
}
function meteorDart(s,h,ev){
 const p=s.players[s.turn];
 const lowest=list=>list.sort((a,b)=>b.row-a.row||a.id-b.id)[0];
 let target=null,dmg=0;
 if(h.base===25){target=lowest([...s.meteors]);dmg=h.mult===2?99:1;}
 else if(h.base)target=lowest(s.meteors.filter(m=>m.n===h.base)),dmg=h.mult;
 if(!target){ev.push({type:'shot',hit:false,dart:h});return;}
 const before=target.hp;target.hp=Math.max(0,target.hp-dmg);
 let points=(before-target.hp)*5;
 if(!target.hp){points+=target.max*10+(METEOR_ROWS-1-target.row)*3;s.meteors=s.meteors.filter(m=>m!==target);}
 p.score+=points;
 ev.push({type:'shot',hit:true,dart:h,id:target.id,destroyed:!target.hp,points,size:target.max,x:target.x,row:target.row,n:target.n});
 if(!s.meteors.length){const m=spawnMeteor(s,0);ev.push({type:'spawn',id:m.id});} // Himmel nie leer
}
function meteorVisitEnd(s,ev){
 for(const m of s.meteors)m.row++;
 for(const m of s.meteors.filter(m=>m.row>=METEOR_ROWS)){const dmg=m.max*10+(m.n===25?10:0);s.shield=Math.max(0,s.shield-dmg);ev.push({type:'impact',id:m.id,x:m.x,damage:dmg,shield:s.shield});}
 s.meteors=s.meteors.filter(m=>m.row<METEOR_ROWS);
 if(!s.shield)return true;
 const count=Math.min(4,1+Math.floor(s.round/3));
 for(let i=0;i<count;i++){const m=spawnMeteor(s,0);ev.push({type:'spawn',id:m.id});}
 return false;
}

// ---------- Dart-Rallye ----------
function raceDart(s,h,ev){
 const p=s.players[s.turn];let move=0,kind='step';
 if(h.base&&h.base===s.turbo){move=h.mult*2;kind=h.mult>1?'nitro':'turbo';}
 else if(h.base===25){move=h.mult===2?5:3;kind='boost';}
 else if(h.base){move=1;}
 else kind='spin';
 const from=p.pos;p.pos+=move;p.score=p.pos;if(kind!=='step'&&kind!=='spin')p.boosts++;
 ev.push({type:'move',player:s.turn,from,to:p.pos,move,kind,dart:h});
}

// ---------- Tresorknacker ----------
function newVault(s,level){
 const need=level<=1?[1,1,2]:level===2?[1,2,2]:[1,2,3];
 const nums=new Set();while(nums.size<3)nums.add(1+pick(s,20));
 const locks=[...nums].map((n,i)=>({n,need:need[i],open:false}));
 if(level>=4)locks[pick(s,3)]={n:25,need:1,open:false};
 return {locks};
}
function safeDart(s,h,ev){
 const p=s.players[s.turn],locks=p.vault.locks;
 const ok=l=>!l.open&&l.n===h.base&&(h.base===25||h.mult>=l.need);
 const lock=locks.find(ok);
 if(lock){lock.open=true;const pts=10*Math.max(lock.need,h.mult);p.score+=pts;
  ev.push({type:'lock',player:s.turn,index:locks.indexOf(lock),points:pts,dart:h});
  if(locks.every(l=>l.open)){const bonus=50+10*p.level;p.score+=bonus;p.vaults++;p.level++;p.alarm=Math.max(0,p.alarm-30);
   ev.push({type:'vault',player:s.turn,points:bonus,level:p.level});p.vault=newVault(s,p.level);}
  return;
 }
 const near=h.base&&locks.some(l=>!l.open&&l.n===h.base);
 if(near){p.score+=2;ev.push({type:'clink',player:s.turn,dart:h});return;}
 p.alarm=Math.min(100,p.alarm+20);
 ev.push({type:'alarm',player:s.turn,alarm:p.alarm,dart:h});
 if(p.alarm>=100){p.alarm=0;p.score=Math.max(0,p.score-20);p.vault=newVault(s,p.level);ev.push({type:'busted',player:s.turn});}
}

// ---------- Ablauf ----------
function dart(s,h){
 if(s.done)throw Error('Spiel beendet');
 h=hit(h.base,h.mult);const ev=[];
 s.visit.push(h);
 if(s.game==='meteor')meteorDart(s,h,ev);
 if(s.game==='race')raceDart(s,h,ev);
 if(s.game==='safe')safeDart(s,h,ev);
 if(EXT[s.game])EXT[s.game].dart(s,h,ev,KIT);
 if(s.finish){s.visit=[];finish(s,ev);s.ev++;return ev;}
 if(s.visit.length===3)endVisit(s,ev);
 s.ev++;
 return ev;
}
function endVisit(s,ev){
 let over=false;
 if(s.game==='meteor')over=meteorVisitEnd(s,ev);
 const X=EXT[s.game];if(X&&X.visitEnd)over=X.visitEnd(s,ev,KIT)||over;
 s.visit=[];s.turn++;
 if(s.turn>=s.players.length){s.turn=0;s.round++;
  if(s.game==='race'){if(s.players.some(p=>p.pos>=TRACK))over=true;else{s.turbo=1+pick(s,20);ev.push({type:'turbo',n:s.turbo});}}
  if(s.game==='meteor'&&!over&&s.round>ROUNDS){s.saved=true;s.players.forEach(p=>p.score+=100);over=true;}
  if(s.game==='safe'&&s.round>ROUNDS)over=true;
  if(X&&!over)over=X.roundEnd?X.roundEnd(s,ev,KIT):s.round>(X.rounds||ROUNDS);
 }
 if(over)finish(s,ev);
 else ev.push({type:'turn',player:s.turn,round:s.round});
}
function finish(s,ev){
 const X=EXT[s.game];s.done=true;const best=Math.max(...s.players.map(p=>p.score));
 s.winners=X&&X.winners?X.winners(s):s.players.map((p,i)=>p.score===best?i:-1).filter(i=>i>=0);
 ev.push({type:'over',winners:s.winners,saved:!!s.saved});
}
// Stand aus Startwert und Eingaben neu berechnen (für „Zurück“ und den TV)
function replay(game,names,seed,inputs){
 const s=create(game,names,seed);let last=[];
 for(const [b,m] of inputs||[]){if(s.done)break;last=dart(s,{base:b,mult:m});}
 return {state:s,last};
}
const KIT={rand,pick,ROUNDS,RING,score,label};
root.dartArcadeCore={register,KIT,EXT,GAMES,RING,METEOR_ROWS,TRACK,ROUNDS,hit,label,score,create,dart,replay};
if(typeof module!=='undefined')module.exports=root.dartArcadeCore;
})(typeof window!=='undefined'?window:globalThis);

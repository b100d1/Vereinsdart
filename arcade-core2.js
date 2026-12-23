/* Arcade (0.66): acht weitere Spiele. Regeln deterministisch wie in arcade-core.js,
   angemeldet über dartArcadeCore.register(). */
(function(root){
'use strict';
const A=root.dartArcadeCore||(typeof require!=='undefined'?require('./arcade-core.js'):null);
if(!A)return;
const {RING}=A.KIT;
const sc=h=>h.base*h.mult;
const distinct=(s,K,count,avoid=[])=>{const out=[];let guard=0;while(out.length<count&&guard++<200){const n=1+K.pick(s,20);if(!out.includes(n)&&!avoid.includes(n))out.push(n);}return out;};

// ---------- 🐙 Scheiben-Invasion ----------
const DEPTH=4;
function spawnAlien(s,K,dist){
 const free=RING.filter(n=>!s.aliens.some(a=>a.n===n));if(!free.length)return null;
 const n=free[K.pick(s,free.length)],r=K.rand(s),hp=s.round>=6&&r<.25?3:s.round>=3&&r<.6?2:1;
 const a={id:s.nextId++,n,dist,hp,max:hp};s.aliens.push(a);return a;
}
A.register('invasion',{info:{title:'Scheiben-Invasion',icon:'🐙',players:[1,6],tag:'Verteidigt das Bull',
 text:'Aliens krabbeln in ihren Segmenten von außen Ring für Ring Richtung Bull. Triff ihr Segment: Single macht 1 Schaden, Double 2 Schaden und wirft sie einen Ring zurück, Triple vernichtet sie sofort. Bull stößt alle zurück, Bullseye trifft zusätzlich alle. Nach jeder vollen Runde rücken alle einen Ring vor, und es kommen neue. Erreicht ein Alien das Bull, kostet das ein Leben (6 Leben). Überlebt 10 Runden – gemeinsam!'},
 init(s,K){s.lives=6;s.aliens=[];s.nextId=1;s.saved=false;spawnAlien(s,K,4);spawnAlien(s,K,4);spawnAlien(s,K,3);},
 dart(s,h,ev,K){const p=s.players[s.turn];
  const kill=a=>{s.aliens=s.aliens.filter(x=>x!==a);return 20+(DEPTH-a.dist)*5;};
  if(h.base===25){const kills=[];let pts=0;
   for(const a of [...s.aliens]){a.dist=Math.min(DEPTH,a.dist+1);if(h.mult===2){a.hp--;pts+=10;if(a.hp<=0){pts+=kill(a);kills.push(a.id);}}}
   p.score+=pts;ev.push({type:'wave',player:s.turn,bullseye:h.mult===2,kills,points:pts,dart:h});}
  else if(h.base){const a=s.aliens.find(x=>x.n===h.base);
   if(!a)ev.push({type:'zap',hit:false,n:h.base,dart:h});
   else{const dmg=h.mult===3?99:h.mult,before=a.hp;a.hp=Math.max(0,a.hp-dmg);let pts=10*(before-a.hp);const destroyed=!a.hp;
    if(destroyed)pts+=kill(a);else a.dist=Math.min(DEPTH,a.dist+h.mult-1);
    p.score+=pts;ev.push({type:'zap',hit:true,id:a.id,n:a.n,destroyed,points:pts,dart:h});}}
  else ev.push({type:'zap',hit:false,n:0,dart:h});
  if(!s.aliens.length){const a=spawnAlien(s,K,DEPTH);if(a)ev.push({type:'spawn',id:a.id});}
 },
 visitEnd(s,ev,K){
  if(s.turn<s.players.length-1)return false; // Aliens rücken nach jeder vollen Runde vor
  for(const a of s.aliens)a.dist--;
  for(const a of s.aliens.filter(a=>a.dist<=0)){s.lives--;ev.push({type:'breach',id:a.id,n:a.n,lives:Math.max(0,s.lives)});}
  s.aliens=s.aliens.filter(a=>a.dist>0);
  if(s.lives<=0){s.lives=0;return true;}
  const n=s.players.length,count=Math.round((1+s.round/3)*n);for(let i=0;i<count;i++){const a=spawnAlien(s,K,DEPTH);if(a)ev.push({type:'spawn',id:a.id});}
  return false;
 },
 roundEnd(s){if(s.round>A.ROUNDS){s.saved=true;s.players.forEach(p=>p.score+=100);return true;}return false;}
});

// ---------- 🎆 Silvester-Feuerwerk ----------
A.register('fireworks',{info:{title:'Silvester-Feuerwerk',icon:'🎆',players:[1,6],tag:'Zündet den Himmel an',
 text:'Jeder Treffer zündet eine Rakete: Single eine kleine, Double eine Fontäne, Triple eine große Kugelbombe, Bull Goldregen, Bullseye die Mega-Rakete. Punkte = Wurfwert. Treffer auf die Wunschzahl der Runde zählen doppelt. Treffer hintereinander geben Kombo-Bonus (+5 je Kette). Nach 10 Runden kommt das große Finale.'},
 init(s,K){s.wish=1+K.pick(s,20);s.players.forEach(p=>{p.streak=0;p.rockets=0;});},
 dart(s,h,ev){const p=s.players[s.turn];
  if(!h.base){p.streak=0;ev.push({type:'dud',player:s.turn});return;}
  p.streak++;p.rockets++;const wish=h.base===s.wish;let pts=sc(h)*(wish?2:1);const bonus=p.streak>1?(p.streak-1)*5:0;pts+=bonus;p.score+=pts;
  const kind=h.base===25?(h.mult===2?'mega':'gold'):['','small','fountain','shell'][h.mult];
  ev.push({type:'rocket',player:s.turn,kind,points:pts,wish,streak:p.streak,n:h.base,dart:h});
 },
 roundEnd(s,ev,K){if(s.round>A.ROUNDS){ev.push({type:'finale'});return true;}s.wish=1+K.pick(s,20);ev.push({type:'wish',n:s.wish});return false;}
});

// ---------- 🐉 Drachenkampf ----------
A.register('dragon',{rounds:12,info:{title:'Drachenkampf',icon:'🐉',players:[1,6],tag:'Gemeinsam gegen den Boss',
 text:'Alle kämpfen zusammen gegen einen Drachen. Jeder Treffer macht Schaden in Höhe des Wurfwerts. Die leuchtende Schwachstelle (wechselt jede Runde) nimmt doppelten Schaden. Wer in seiner Aufnahme weniger als 25 Schaden macht, bekommt Feuer ab: das Team verliert ein Herz. 5 Herzen, 12 Runden – besiegt den Drachen!'},
 init(s,K){const n=s.players.length;s.hpMax=s.hp=360+240*(n-1);s.hearts=5;s.weak=1+K.pick(s,20);s.visitDmg=0;s.saved=false;},
 dart(s,h,ev){const p=s.players[s.turn];
  if(!h.base){ev.push({type:'whiff',player:s.turn,dart:h});return;}
  const crit=h.base===s.weak;const dmg=Math.min(s.hp,sc(h)*(crit?2:1));s.hp-=dmg;p.score+=dmg;s.visitDmg+=dmg;
  ev.push({type:'strike',player:s.turn,dmg,crit,hp:s.hp,dart:h});
  if(!s.hp){s.saved=true;s.players.forEach(q=>q.score+=50);s.finish=true;ev.push({type:'slain'});}
 },
 visitEnd(s,ev){const d=s.visitDmg;s.visitDmg=0;
  if(d<25){s.hearts--;ev.push({type:'fire',player:s.turn,hearts:Math.max(0,s.hearts)});if(s.hearts<=0){s.hearts=0;return true;}}
  else ev.push({type:'block',player:s.turn,dmg:d});return false;},
 roundEnd(s,ev,K){if(s.round>12)return true;let w=1+K.pick(s,20);if(w===s.weak)w=w%20+1;s.weak=w;ev.push({type:'weak',n:w});return false;}
});

// ---------- 🎣 Tiefsee-Angeln ----------
const FISH={small:{need:1,val:10},big:{need:2,val:25},shark:{need:3,val:50},octo:{need:1,val:40}};
function newFish(s,K){
 const used=s.fish.map(f=>f.n),r=K.rand(s);let type=r<.55?'small':r<.82?'big':r<.95?'shark':'octo';
 if(type==='octo'&&used.includes(25))type='small';
 let n=25;if(type!=='octo'){n=1+K.pick(s,20);for(let i=0;i<20&&used.includes(n);i++)n=n%20+1;}
 const f={id:s.nextId++,n,type,need:FISH[type].need,val:FISH[type].val,age:0,x:Math.round(K.rand(s)*1000)/1000,y:Math.round((.15+K.rand(s)*.75)*1000)/1000,dir:K.rand(s)<.5?-1:1};
 s.fish.push(f);return f;
}
A.register('fishing',{info:{title:'Tiefsee-Angeln',icon:'🎣',players:[1,6],tag:'Fang die dicken Fische',
 text:'Fische mit Zahlen schwimmen vorbei. Triff die Zahl, um sie zu angeln: kleine Fische (10) gehen mit jedem Treffer, große Fische (25) brauchen Double oder Triple, Haie (50) ein Triple. Der Riesenkrake (40) beißt nur bei Bull, Bullseye zählt doppelt. Fische schwimmen nach 4 Aufnahmen weg. 10 Runden, größter Fang gewinnt.'},
 init(s,K){s.fish=[];s.nextId=1;for(let i=0;i<6;i++)newFish(s,K);s.players.forEach(p=>p.catches=0);},
 dart(s,h,ev){const p=s.players[s.turn];
  if(!h.base){ev.push({type:'splash',player:s.turn});return;}
  const f=s.fish.find(x=>x.n===h.base);
  if(!f){ev.push({type:'splash',player:s.turn,n:h.base});return;}
  if(h.base===25||h.mult>=f.need){const pts=h.base===25?f.val*(h.mult===2?2:1):f.val+5*(h.mult-f.need);
   s.fish=s.fish.filter(x=>x!==f);p.score+=pts;p.catches++;ev.push({type:'catch',player:s.turn,id:f.id,fish:f.type,points:pts,n:f.n,x:f.x,y:f.y});}
  else ev.push({type:'escape',player:s.turn,id:f.id,n:f.n,need:f.need});
 },
 visitEnd(s,ev,K){for(const f of s.fish)f.age++;
  for(const f of s.fish.filter(f=>f.age>=4))ev.push({type:'leave',id:f.id});
  s.fish=s.fish.filter(f=>f.age<4);while(s.fish.length<6){const f=newFish(s,K);ev.push({type:'spawn',id:f.id});}return false;}
});

// ---------- 💣 Bombenentschärfer ----------
function newBomb(s,K,level){
 const count=level<3?4:5,nums=distinct(s,K,count);
 const wires=nums.map((n,i)=>({n,need:1,cut:false,color:i}));
 if(level>=3){wires[1+K.pick(s,count-1)].need=2;}
 if(level>=5){const free=wires.filter((w,i)=>i&&w.need===1);if(free.length)free[K.pick(s,free.length)].need=2;}
 return {wires,timer:Math.max(7,13-level),max:Math.max(7,13-level),id:s.nextId++};
}
A.register('bomb',{info:{title:'Bombenentschärfer',icon:'💣',players:[1,6],tag:'Schneid das richtige Kabel',
 text:'Jeder hat eine eigene Bombe. Die Kabel müssen in Reihenfolge durchtrennt werden: triff die Zahl des leuchtenden Kabels (rote Kabel brauchen Double oder Triple). Jeder Dart zählt den Countdown runter, das falsche Kabel kostet 2 Extra-Sekunden. Entschärft = Bonus für die Restzeit, die nächste Bombe ist schwerer. Bei 0 knallt es (−30). 10 Runden.'},
 init(s,K){s.nextId=1;s.players.forEach(p=>{p.level=1;p.defused=0;p.bomb=newBomb(s,K,1);});},
 dart(s,h,ev,K){const p=s.players[s.turn],b=p.bomb,idx=b.wires.findIndex(w=>!w.cut),next=b.wires[idx];
  b.timer--;
  if(h.base&&h.base===next.n&&h.mult>=next.need){next.cut=true;p.score+=15;ev.push({type:'cut',player:s.turn,index:idx,points:15});
   if(b.wires.every(w=>w.cut)){const bonus=40+Math.max(0,b.timer)*10;p.score+=bonus;p.defused++;p.level++;ev.push({type:'defused',player:s.turn,points:bonus,level:p.level});p.bomb=newBomb(s,K,p.level);return;}}
  else if(h.base&&h.base===next.n){ev.push({type:'weak',player:s.turn,index:idx});}
  else if(h.base&&b.wires.some(w=>!w.cut&&w!==next&&w.n===h.base)){b.timer-=2;ev.push({type:'wrong',player:s.turn,index:b.wires.findIndex(w=>!w.cut&&w.n===h.base)});}
  else ev.push({type:'tick',player:s.turn,timer:b.timer});
  if(b.timer<=0){p.score=Math.max(0,p.score-30);ev.push({type:'boom',player:s.turn});p.bomb=newBomb(s,K,p.level);}
 }
});

// ---------- 🗼 Turmbau ----------
A.register('tower',{info:{title:'Turmbau',icon:'🗼',players:[1,6],tag:'Bau am höchsten',
 text:'Jeder Treffer setzt Stockwerke auf deinen Turm. Die drei Kran-Zahlen der Runde bauen groß: Single 2, Double 4, Triple 6 Stockwerke. Bull 3, Bullseye 5. Jeder andere Treffer 1 Stockwerk. Fehlwürfe lassen den Turm wackeln – drei in Folge und die obere Hälfte stürzt ein. 10 Runden, höchster Turm gewinnt.'},
 init(s,K){s.plan=distinct(s,K,3);s.nextId=1;s.players.forEach(p=>{p.height=0;p.blocks=[];p.missRow=0;});},
 dart(s,h,ev){const p=s.players[s.turn];
  if(h.base){p.missRow=0;let floors=1,kind='wood';
   if(h.base===25){floors=h.mult===2?5:3;kind='crystal';}else if(s.plan.includes(h.base)){floors=h.mult*2;kind=['','stone','steel','gold'][h.mult];}
   p.blocks.push({id:s.nextId++,h:floors,kind});p.height+=floors;p.score=p.height*10;ev.push({type:'build',player:s.turn,floors,kind});return;}
  p.missRow++;ev.push({type:'wobble',player:s.turn,n:p.missRow});
  if(p.missRow>=3){const keep=Math.floor(p.height/2),before=p.height;while(p.blocks.length&&p.height>keep){const top=p.blocks[p.blocks.length-1],cut=Math.min(top.h,p.height-keep);top.h-=cut;p.height-=cut;if(!top.h)p.blocks.pop();}
   p.missRow=0;p.score=p.height*10;ev.push({type:'collapse',player:s.turn,lost:before-p.height});}
 },
 roundEnd(s,ev,K){if(s.round>A.ROUNDS)return true;s.plan=distinct(s,K,3);ev.push({type:'plan',plan:s.plan});return false;}
});

// ---------- 🪢 Tauziehen ----------
const TOP=[11,14,9,12,5,20,1,18,4,13],PULL_WIN=8;
A.register('tug',{rounds:15,info:{title:'Tauziehen',icon:'🪢',players:[2,6],tag:'Team Rot gegen Team Blau',
 text:'Spieler 1, 3, 5 sind Team Rot (obere Scheibenhälfte: 11 14 9 12 5 20 1 18 4 13), Spieler 2, 4, 6 Team Blau (untere Hälfte: 6 10 15 2 17 3 19 7 16 8). Treffer auf eigene Zahlen ziehen das Seil: Single 1, Double 2, Triple 3. Bull 2, Bullseye 3 für jedes Team. Wer das Seil 8 Schritte rüberzieht, schickt die anderen in den Schlamm. Sonst entscheidet nach 15 Runden der Stand.'},
 init(s){s.rope=0;s.winTeam=null;s.players.forEach((p,i)=>p.team=i%2);},
 dart(s,h,ev){const p=s.players[s.turn],team=p.team;
  const own=h.base>=1&&h.base<=20&&(team===0)===TOP.includes(h.base);
  const pull=own?h.mult:h.base===25?(h.mult===2?3:2):0;
  if(!pull){ev.push({type:'strain',player:s.turn,team,foreign:h.base>0&&h.base<25});return;}
  s.rope+=team===0?pull:-pull;p.score+=pull;ev.push({type:'pull',player:s.turn,team,pull,rope:s.rope,big:pull>=3});
  if(Math.abs(s.rope)>=PULL_WIN){s.winTeam=team;s.finish=true;ev.push({type:'mud',team:1-team});}
 },
 roundEnd(s){if(s.round>15){s.winTeam=s.rope>0?0:s.rope<0?1:null;return true;}return false;},
 winners(s){return s.players.map((p,i)=>s.winTeam==null||p.team===s.winTeam?i:-1).filter(i=>i>=0);}
});

// ---------- 🚢 Seeschlacht ----------
function placeFleet(s,K){
 const taken=new Set(),fleet=[];
 for(const len of [3,2,2,1]){for(let tries=0;tries<200;tries++){const ring=1+K.pick(s,3),start=K.pick(s,20),cells=[];
   for(let k=0;k<len;k++)cells.push([RING[(start+k)%20],ring]);
   if(cells.some(c=>taken.has(c.join(':'))))continue;cells.forEach(c=>taken.add(c.join(':')));fleet.push({cells,hit:cells.map(()=>false),len});break;}}
 return fleet;
}
A.register('battleship',{rounds:15,info:{title:'Seeschlacht',icon:'🚢',players:[2,2],tag:'Versenkt die Flotte',
 text:'Jeder hat 4 versteckte Schiffe (3, 2, 2 und 1 Feld lang) auf seiner Scheibe – ein Feld ist Zahl plus Ring (Single, Double, Triple), Schiffe liegen nebeneinander im selben Ring. Du wirfst auf die Scheibe des Gegners: Treffer +10, versenkt +30. „Knapp daneben“ heißt: ein Schiff liegt direkt nebenan. Bull ist Radar und zeigt ein Schiffsfeld, Bullseye trifft es direkt. Wer zuerst alles versenkt, gewinnt, sonst nach 15 Runden die meisten Punkte.'},
 init(s,K){s.players.forEach(p=>{p.fleet=placeFleet(s,K);p.shots={};p.seen=[];});},
 dart(s,h,ev,K){const p=s.players[s.turn],q=s.players[1-s.turn];
  const fire=(n,ring,viaRadar)=>{const key=n+':'+ring;
   if(p.shots[key]){ev.push({type:'again',player:s.turn,n,ring});return;}
   const ship=q.fleet.find(sh=>sh.cells.some(c=>c[0]===n&&c[1]===ring));
   if(ship){const ci=ship.cells.findIndex(c=>c[0]===n&&c[1]===ring);ship.hit[ci]=true;p.shots[key]='hit';p.score+=10;
    const sunk=ship.hit.every(Boolean);if(sunk)p.score+=30;ev.push({type:'hit',player:s.turn,n,ring,sunk,ship:q.fleet.indexOf(ship),radar:!!viaRadar});
    if(q.fleet.every(sh=>sh.hit.every(Boolean))){s.finish=true;ev.push({type:'fleetdown',player:s.turn});}}
   else{p.shots[key]='miss';const i=RING.indexOf(n);const near=q.fleet.some(sh=>sh.cells.some(c=>(c[1]===ring&&(c[0]===RING[(i+1)%20]||c[0]===RING[(i+19)%20]))||(c[0]===n&&Math.abs(c[1]-ring)===1)));
    ev.push({type:'miss',player:s.turn,n,ring,near});}};
  if(h.base===25){const open=[];q.fleet.forEach(sh=>sh.cells.forEach((c,ci)=>{if(!sh.hit[ci]&&!p.seen.some(x=>x[0]===c[0]&&x[1]===c[1]))open.push(c);}));
   if(!open.length){ev.push({type:'radar',player:s.turn,cell:null});return;}
   const c=open[K.pick(s,open.length)];if(h.mult===2){fire(c[0],c[1],true);return;}
   p.seen.push(c);ev.push({type:'radar',player:s.turn,cell:c});return;}
  if(!h.base){ev.push({type:'water',player:s.turn});return;}
  fire(h.base,h.mult);
 }
});
if(typeof module!=='undefined')module.exports=A;
})(typeof window!=='undefined'?window:globalThis);

// Arcade-Spiele 0.66: Regeln der acht neuen Spiele
const assert=require('assert');
const A=require('../arcade-core2.js');
let n=0;const t=(name,fn)=>{try{fn();n++;}catch(e){console.error('FEHLER: '+name);throw e;}};
const play=(s,b,m=1)=>A.dart(s,{base:b,mult:m});
const finish=(s,pickDart)=>{let k=0;while(!s.done&&k++<5000)play(s,...pickDart(s));assert.ok(s.done,'Spiel endet');return s;};
const GAMES=['invasion','fireworks','dragon','fishing','bomb','tower','tug','battleship'];

t('alle Spiele angemeldet mit Regeltext',()=>{for(const g of GAMES){assert.ok(A.GAMES[g]&&A.GAMES[g].title&&A.GAMES[g].text.length>80,g);}});
t('gleicher Startwert = gleiches Spiel, für jedes Spiel',()=>{
 const inputs=[[20,3],[5,1],[0,1],[25,2],[7,2],[1,1],[13,3],[25,1],[0,1],[6,2],[11,1],[3,3]];
 for(const g of GAMES){const names=g==='battleship'?['A','B']:['A','B'];
  const a=A.replay(g,names,77,inputs).state,b=A.replay(g,names,77,inputs).state;assert.deepStrictEqual(a,b,g);}
});
t('jedes Spiel endet auch bei nur Fehlwürfen',()=>{for(const g of GAMES){const s=A.create(g,['A','B'],5);finish(s,()=>[0,1]);}});
t('Spielerzahl wird geprüft',()=>{assert.throws(()=>A.create('tug',['A'],1));assert.throws(()=>A.create('battleship',['A','B','C'],1));A.create('tug',['A','B','C'],1);});

t('Invasion: Triple vernichtet, Double wirft zurück',()=>{
 const s=A.create('invasion',['A'],3);const a=s.aliens[0],d=a.dist;
 if(a.hp===1){const b=s.aliens[1];}
 const ev=play(s,a.n,3);assert.ok(ev[0].destroyed);assert.ok(!s.aliens.includes(a));
 const s2=A.create('invasion',['A'],3);const a2=s2.aliens.find(x=>x.hp===1)||s2.aliens[0];a2.hp=2;a2.max=2;a2.dist=3;
 play(s2,a2.n,1);assert.strictEqual(a2.dist,3);assert.strictEqual(a2.hp,1);
 const s3=A.create('invasion',['A'],3);const a3=s3.aliens[0];a3.hp=3;a3.max=3;a3.dist=2;play(s3,a3.n,2);assert.strictEqual(a3.dist,3);assert.strictEqual(a3.hp,1);
});
t('Invasion: Bull stößt alle zurück, Durchbruch kostet Leben',()=>{
 const s=A.create('invasion',['A'],4);const before=s.aliens.map(a=>a.dist);play(s,25,1);s.aliens.forEach((a,i)=>assert.strictEqual(a.dist,Math.min(4,before[i]+1)));
 const s2=A.create('invasion',['A'],4);let lost=false;while(!s2.done){const ev=play(s2,0,1);if(ev.some(e=>e.type==='breach'))lost=true;}assert.ok(lost);assert.strictEqual(s2.lives,0);assert.ok(!s2.saved);
});
t('Invasion: wer jedes Alien trifft, gewinnt',()=>{
 const s=A.create('invasion',['A'],9);finish(s,s=>{const a=[...s.aliens].sort((x,y)=>x.dist-y.dist)[0];return a?[a.n,3]:[0,1];});assert.ok(s.saved);assert.ok(s.lives>0);
});
t('Feuerwerk: Wunschzahl doppelt, Kombo-Bonus, Fehlwurf bricht Kette',()=>{
 const s=A.create('fireworks',['A'],2);const w=s.wish,o=w===20?19:20;
 assert.strictEqual(play(s,w,3)[0].points,w*3*2);
 assert.strictEqual(play(s,o,1)[0].points,o+5);
 const ev=play(s,0,1);assert.strictEqual(s.players[0].streak,0);assert.ok(ev.some(e=>e.type==='dud'));
 const s2=A.create('fireworks',['A'],2);const ev2=[];finish(s2,()=>[1,1]);
});
t('Feuerwerk: Finale am Ende',()=>{const s=A.create('fireworks',['A'],2);const all=[];while(!s.done)all.push(...play(s,5,1));assert.ok(all.some(e=>e.type==='finale'));assert.strictEqual(s.round,11);});
t('Drache: Schwachstelle doppelt, zu wenig Schaden = Feuer',()=>{
 const s=A.create('dragon',['A'],6);const w=s.weak;assert.strictEqual(play(s,w,1)[0].dmg,w*2);
 const s2=A.create('dragon',['A'],6);const ev=[];for(let i=0;i<3;i++)ev.push(...play(s2,0,1));assert.ok(ev.some(e=>e.type==='fire'));assert.strictEqual(s2.hearts,4);
});
t('Drache: starke Spieler besiegen ihn, das Spiel endet sofort',()=>{
 const s=A.create('dragon',['A','B'],6);const ev=[];while(!s.done)ev.push(...play(s,20,3));
 assert.ok(s.saved);assert.strictEqual(s.hp,0);assert.ok(ev.some(e=>e.type==='slain'));assert.ok(s.round<=4);
});
t('Angeln: großer Fisch braucht Double, Hai Triple',()=>{
 const s=A.create('fishing',['A'],1);s.fish=[{id:90,n:7,type:'big',need:2,val:25,age:0,x:.5,y:.5,dir:1},{id:91,n:9,type:'shark',need:3,val:50,age:0,x:.3,y:.3,dir:1}];
 assert.strictEqual(play(s,7,1)[0].type,'escape');assert.strictEqual(play(s,7,2)[0].type,'catch');
 assert.strictEqual(play(s,9,2)[0].type,'escape');
 const s2=A.create('fishing',['A'],1);s2.fish=[{id:91,n:9,type:'shark',need:3,val:50,age:0,x:.3,y:.3,dir:1}];assert.strictEqual(play(s2,9,3)[0].points,50);
 assert.strictEqual(s2.fish.length,0);
});
t('Angeln: Fische schwimmen nach 4 Aufnahmen weg, Becken bleibt voll',()=>{const s=A.create('fishing',['A'],8);const ids=s.fish.map(f=>f.id);for(let i=0;i<12;i++)play(s,0,1);assert.ok(ids.every(id=>!s.fish.some(f=>f.id===id)));assert.strictEqual(s.fish.length,6);});
t('Bombe: richtige Reihenfolge entschärft, falsches Kabel kostet Zeit',()=>{
 const s=A.create('bomb',['A'],4);const b=s.players[0].bomb,w=b.wires;
 const ev=play(s,w[1].n,1);assert.strictEqual(ev[0].type,'wrong');assert.strictEqual(b.timer,b.max-3);
 const s2=A.create('bomb',['A'],4);const ev2=[];for(const x of s2.players[0].bomb.wires)ev2.push(...play(s2,x.n,1));
 assert.ok(ev2.some(e=>e.type==='defused'));assert.strictEqual(s2.players[0].defused,1);assert.strictEqual(s2.players[0].level,2);
});
t('Bombe: Countdown bei 0 = Knall',()=>{const s=A.create('bomb',['A'],4);const ev=[];for(let i=0;i<12;i++)ev.push(...play(s,0,1));assert.ok(ev.some(e=>e.type==='boom'));});
t('Turm: Kran-Zahl baut groß, 3 Fehlwürfe = Einsturz',()=>{
 const s=A.create('tower',['A'],3);const k=s.plan[0];play(s,k,3);assert.strictEqual(s.players[0].height,6);
 const o=[...Array(20).keys()].map(i=>i+1).find(x=>!s.plan.includes(x));
 play(s,o,1);play(s,o,1);
 assert.strictEqual(s.players[0].height,8);
 const ev=[];for(let i=0;i<3;i++)ev.push(...play(s,0,1));assert.ok(ev.some(e=>e.type==='collapse'));assert.strictEqual(s.players[0].height,4);
});
t('Tauziehen: eigene Zahlen ziehen, fremde nicht, Schlamm beendet',()=>{
 const s=A.create('tug',['Rot','Blau'],1);play(s,20,3);assert.strictEqual(s.rope,3);play(s,3,3);assert.strictEqual(s.rope,3);
 play(s,25,1);assert.strictEqual(s.rope,5);
 for(const b of [6,10,15])play(s,b,3);assert.strictEqual(s.rope,-4);
 const s2=A.create('tug',['Rot','Blau','R2'],1);while(!s2.done){const team=s2.players[s2.turn].team;play(s2,team===0?20:3,3);}
 assert.ok(s2.winTeam!==null);assert.deepStrictEqual(s2.winners,s2.players.map((p,i)=>p.team===s2.winTeam?i:-1).filter(i=>i>=0));
});
t('Seeschlacht: Flotte 8 Felder, Treffer, Versenken, Radar',()=>{
 const s=A.create('battleship',['A','B'],12);const fleet=s.players[1].fleet;assert.strictEqual(fleet.reduce((a,f)=>a+f.len,0),8);
 const all=new Set(fleet.flatMap(f=>f.cells.map(c=>c.join(':'))));assert.strictEqual(all.size,8);
 const one=fleet.find(f=>f.len===1).cells[0];const ev=play(s,one[0],one[1]);assert.ok(ev[0].type==='hit'&&ev[0].sunk);assert.strictEqual(s.players[0].score,40);
 assert.strictEqual(play(s,one[0],one[1])[0].type,'again');
 const r=play(s,25,1);assert.ok(r[0].type==='radar'&&r[0].cell);
});
t('Seeschlacht: alles versenkt = Sieg',()=>{
 const s=A.create('battleship',['A','B'],13);
 while(!s.done){const q=s.players[1-s.turn],p=s.players[s.turn];let target=null;for(const f of q.fleet)f.cells.forEach((c,i)=>{if(!f.hit[i]&&!target&&!p.shots[c.join(':')])target=c;});play(s,...(target||[0,1]));}
 assert.ok(s.players.some(p=>p.score===200));
});
console.log('arcade2: '+n+' Tests bestanden');

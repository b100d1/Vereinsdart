// Arcade-Regeln (0.65)
const assert=require('assert');
const A=require('../arcade-core.js');
let n=0;const t=(name,fn)=>{fn();n++;};
const s3=(s,b,m=1)=>{const ev=[];for(let i=0;i<3;i++)ev.push(...A.dart(s,{base:b,mult:m}));return ev;};

t('ungültige Darts werden abgelehnt',()=>{
 for(const [b,m] of [[21,1],[25,3],[-1,1],[5,4],[1.5,1]])assert.throws(()=>A.hit(b,m));
 assert.deepStrictEqual(A.hit(0,3),{base:0,mult:1});
 assert.strictEqual(A.label({base:25,mult:2}),'Bullseye');assert.strictEqual(A.label({base:20,mult:3}),'T20');
});
t('gleicher Startwert = gleiches Spiel (Handy und TV)',()=>{
 const inputs=[[20,3],[5,1],[0,1],[25,2],[7,2],[1,1]];
 for(const g of ['meteor','race','safe']){
  const a=A.replay(g,['A','B'],42,inputs).state,b=A.replay(g,['A','B'],42,inputs).state;
  assert.deepStrictEqual(a,b);
 }
});
t('Meteor: Treffer zerstört Meteor und gibt Punkte',()=>{
 const s=A.create('meteor',['A'],7);const m=s.meteors.find(m=>m.n!==25);const hp=m.hp;
 const ev=A.dart(s,{base:m.n,mult:3});
 assert.ok(ev[0].hit&&ev[0].destroyed);assert.ok(!s.meteors.includes(m));
 assert.ok(s.players[0].score>=hp*5+hp*10);
});
t('Meteor: Bullseye zerstört den tiefsten Meteor',()=>{
 const s=A.create('meteor',['A'],9);const low=[...s.meteors].sort((a,b)=>b.row-a.row||a.id-b.id)[0];
 const ev=A.dart(s,{base:25,mult:2});assert.strictEqual(ev[0].id,low.id);assert.ok(ev[0].destroyed);
});
t('Meteor: Einschläge kosten Schild, Spiel endet bei 0',()=>{
 const s=A.create('meteor',['A'],3);let impacts=0;
 while(!s.done){const ev=s3(s,0);impacts+=ev.filter(e=>e.type==='impact').length;}
 assert.ok(impacts>0);assert.strictEqual(s.shield,0);assert.strictEqual(s.saved,false);
});
t('Meteor: Wer immer trifft, rettet die Stadt nach 10 Runden',()=>{
 const s=A.create('meteor',['A'],11);
 while(!s.done){const low=[...s.meteors].sort((a,b)=>b.row-a.row)[0];if(!low){A.dart(s,{base:0,mult:1});continue;}
  A.dart(s,low.n===25?{base:25,mult:2}:{base:low.n,mult:3});}
 assert.ok(s.saved);assert.strictEqual(s.round,A.ROUNDS+1);assert.ok(s.shield>0);
});
t('Rallye: Turbo, Bull und Fehlwurf',()=>{
 const s=A.create('race',['A','B'],5);const tz=s.turbo,other=tz===20?19:20;
 assert.strictEqual(A.dart(s,{base:tz,mult:3})[0].move,6);
 assert.strictEqual(A.dart(s,{base:25,mult:2})[0].move,5);
 assert.strictEqual(A.dart(s,{base:0,mult:1})[0].move,0);
 assert.strictEqual(s.players[0].pos,11);assert.strictEqual(s.turn,1);
 assert.strictEqual(A.dart(s,{base:other,mult:3})[0].move,1);
});
t('Rallye: Rennen endet nach der Runde, in der jemand 40 erreicht',()=>{
 const s=A.create('race',['A','B'],8);
 while(!s.done){const p=s.turn;s3(s,p===0?s.turbo:0,p===0?3:1);}
 assert.ok(s.players[0].pos>=A.TRACK);assert.deepStrictEqual(s.winners,[0]);assert.strictEqual(s.turn,0);
});
t('Tresor: Schlösser brauchen den richtigen Ring',()=>{
 const s=A.create('safe',['A'],4);const locks=s.players[0].vault.locks;const d=locks.find(l=>l.need===2);
 assert.strictEqual(A.dart(s,{base:d.n,mult:1})[0].type,'clink');
 assert.strictEqual(A.dart(s,{base:d.n,mult:2})[0].type,'lock');assert.ok(d.open);
});
t('Tresor: alle Schlösser offen = Tresor geknackt, Stufe steigt',()=>{
 const s=A.create('safe',['A'],12);const ev=[];
 for(const l of s.players[0].vault.locks)ev.push(...A.dart(s,{base:l.n,mult:3}));
 assert.ok(ev.some(e=>e.type==='vault'));assert.strictEqual(s.players[0].vaults,1);assert.strictEqual(s.players[0].level,2);
 assert.ok(s.players[0].vault.locks.every(l=>!l.open));
});
t('Tresor: Alarm bei 100 % kostet den Tresor',()=>{
 const s=A.create('safe',['A'],13);const free=[...Array(20).keys()].map(i=>i+1).find(n=>!s.players[0].vault.locks.some(l=>l.n===n));
 let ev=[];for(let i=0;i<5;i++)ev.push(...A.dart(s,{base:free,mult:1}));
 assert.ok(ev.some(e=>e.type==='busted'));assert.strictEqual(s.players[0].alarm,0);
});
t('Tresor: Spiel endet nach 10 Runden',()=>{
 const s=A.create('safe',['A','B'],14);let k=0;while(!s.done){A.dart(s,{base:0,mult:1});k++;}
 assert.strictEqual(k,A.ROUNDS*2*3);
});
t('Nach Spielende keine Würfe mehr',()=>{
 const s=A.create('safe',['A'],1);while(!s.done)A.dart(s,{base:0,mult:1});assert.throws(()=>A.dart(s,{base:1,mult:1}));
});
console.log('arcade: '+n+' Tests bestanden');

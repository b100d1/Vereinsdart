/* Team-Duell: Auslosung, Reihenfolge, Überwerfen, Checkouts, Abendtabelle. Aufruf: node verification/team.cjs */
const A=require('assert'),C=require('../js/team-core.js');
const P=(...n)=>n.map((x,i)=>({id:x,name:x,avg:null}));
const mk=(o)=>C.create([P('a','b'),P('x','y','z')],o);
let s=mk({start:301,bestOf:3});
const order=[];for(let i=0;i<6;i++){order.push(C.thrower(s).name);C.total(s,20);}
A.deepEqual(order,['a','x','b','y','a','z']);A.equal(s.teams[0].rest,241);
// bust in der Mitte, Rest bleibt, 3 Darts
s=mk({start:301});C.total(s,180);C.total(s,0);C.total(s,81);C.total(s,0);A.equal(s.teams[0].rest,40);
C.dart(s,{base:20,mult:1});C.dart(s,{base:19,mult:1});A.ok(s.last.bust);A.equal(s.teams[0].rest,40);A.equal(s.turn,1);A.equal(s.teams[0].players[0].darts,6);
C.total(s,0);C.dart(s,{base:20,mult:1});C.dart(s,{base:20,mult:1});A.ok(s.last.bust,'kein Doppel');
C.total(s,0);C.dart(s,{base:20,mult:2});A.ok(s.last.leg);A.equal(s.teams[0].legs,1);A.equal(s.leg,2);A.equal(s.turn,1);A.equal(s.teams[0].rest,301);
A.equal(s.teams[0].players[0].co,40);
// Checkouts
A.equal(C.minDarts(170,'double'),3);A.equal(C.minDarts(159,'double'),0);A.equal(C.minDarts(99,'double'),3);A.equal(C.minDarts(110,'double'),2);A.equal(C.minDarts(1,'double'),0);A.equal(C.minDarts(50,'double'),1);A.equal(C.minDarts(60,'straight'),1);
for(const r of [159,162,163,165,166,168,169])A.equal(C.minDarts(r,'double'),0);
s=mk({start:301,bestOf:1});C.total(s,140);C.total(s,0);C.total(s,2);C.total(s,0);A.ok(C.check(s,159).err);A.deepEqual(C.check(s,158),{ok:true,darts:3});
C.total(s,60);C.total(s,0);A.equal(C.check(s,99).darts,3);C.total(s,59);C.total(s,0);A.deepEqual(C.check(s,40).ask,[1,2,3]);C.total(s,40,1);A.ok(s.done);A.equal(s.winner,0);A.throws(()=>C.dart(s,{base:1,mult:1}));
A.throws(()=>C.create([P('a'),[]]));A.throws(()=>C.dart(mk(),{base:25,mult:3}));A.ok(C.check(mk(),179).err);
// Rest 1 -> bust per Gesamteingabe
s=mk({start:301});C.total(s,180);C.total(s,0);C.total(s,120);A.ok(s.last.bust);
// Auslosung
for(let n=3;n<=12;n++)for(let r=0;r<40;r++){const pl=Array.from({length:n},(_,i)=>({id:i,name:'p'+i,avg:i%4===3?0:25+Math.random()*50}));const t=C.draw(pl,r%2===0);A.equal(t[0].length+t[1].length,n);A.ok(Math.abs(t[0].length-t[1].length)<=1);A.equal(new Set([...t[0],...t[1]].map(p=>p.id)).size,n);}
let fd=0,zd=0,same=0,prev='';for(let r=0;r<300;r++){const pl=[70,65,60,40,35,30,28,25].map((a,i)=>({id:i,avg:a}));let t=C.draw(pl,true,Math.random,prev);const k=C.sideKey(...t);if(k===prev)same++;prev=k;fd+=Math.abs(C.strength(t[0])-C.strength(t[1]));t=C.draw(pl,false);zd+=Math.abs(C.strength(t[0])-C.strength(t[1]));}
console.log('Ø-Abstand fair',(fd/300).toFixed(2),'zufall',(zd/300).toFixed(2),'gleich',same);A.ok(fd<zd/3);A.equal(same,0);
// Zufallsspiele enden immer, Summen stimmen
for(let g=0;g<500;g++){s=mk({start:501,bestOf:5,finish:g%2?'double':'straight',starter:g%3%2});let i=0;while(!s.done&&i++<200000)C.dart(s,Math.random()<.5?{base:20,mult:3}:{base:1+Math.floor(Math.random()*20),mult:1+Math.floor(Math.random()*3)});A.ok(s.done);for(const t of s.teams){A.equal(t.total,t.players.reduce((n,p)=>n+p.total,0));A.equal(t.darts,t.players.reduce((n,p)=>n+p.darts,0));}}
A.deepEqual(C.table([{w:P('a'),l:P('b')},{w:P('b'),l:P('a')},{w:P('a','c'),l:P('b')}]).map(r=>[r.id,r.wins,r.games]),[['a',2,3],['c',1,1],['b',1,3]]);
console.log('alles ok');

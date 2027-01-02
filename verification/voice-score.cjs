/* Spracheingabe: angesagte Gesamtpunkte müssen im Training immer eine vollständige Aufnahme ergeben. */
const assert=require('assert/strict'),fs=require('fs'),path=require('path'),C=require('../training-core.js');
const src=fs.readFileSync(path.join(__dirname,'../js/voice-score.js'),'utf8');
let g=null,tests=0;
function test(name,fn){fn();console.log('PASS',name);tests++;}
// gleiche Regeln wie die Kamera-Schnittstelle in training.js, ohne Oberfläche
const camera={game:()=>g,hasDraft:()=>g.visit.length>0,submit(hits){for(const h of hits)C.dart(g,h);},
 complete(hits){const p=structuredClone(g);for(const [i,h] of hits.entries()){C.dart(p,h);if(p.done||p.turn!==g.turn||p.round!==g.round||p.leg!==g.leg)return i===hits.length-1;}return false;}};
const win={dartTrainingUI:{camera},dartTrainingCore:C},el=()=>({append(){},addEventListener(){}});
new Function('window','document','localStorage','setInterval','getComputedStyle',src)(win,{getElementById:()=>null,createElement:el,body:el(),addEventListener(){}},{getItem:()=>null},()=>{},()=>({}));
const V=win.dpVoiceScore,names=[{name:'A'},{name:'B'}];
const sums=new Set();for(const a of C.hits)for(const b of C.hits)for(const c of C.hits)sums.add(a.score+b.score+c.score);

for(const finish of ['double','straight'])test('Jede Punktzahl bei jedem Rest ergibt eine volle Aufnahme ('+finish+')',()=>{
 for(let rest=finish==='double'?2:1;rest<=501;rest++)for(const total of sums){
  g=C.create('x01',names,{finish,bestOf:3,start:501});const p=g.players[0];p.score=rest;
  let r=V.apply({total});const info=[finish,rest,total,r];
  if(total===rest){if(r.err)continue; // ohne möglichen Checkout gibt es eine Meldung
   if(r.ask){assert.equal(p.darts,0,info);for(const n of r.ask){g=C.create('x01',names,{finish,bestOf:3,start:501});g.players[0].score=rest;r=V.apply({total},n);assert(!r.err,info);assert.equal(g.players[0].darts,n,info);assert.equal(g.players[0].legs,1,info);}}
   else{assert.equal(p.legs,1,info);assert.equal(p.darts,3,info);}continue;}
  // Einzige Ausnahme: 180 bei Rest 60/120 ohne Double Out, da ist der erste bzw. zweite T20 schon der Checkout.
  if(finish==='straight'&&total===180&&(rest===60||rest===120))continue;
  const bust=total>rest||finish==='double'&&rest-total===1;
  assert(!r.err,info);assert.equal(p.legs,0,info);assert.equal(g.turn,1,info);assert.equal(p.darts,3,info);assert.equal(p.score,bust?rest:rest-total,info);
 }});
test('60 sind drei Pfeile, Checkout 40 ist ein Pfeil',()=>{assert.deepEqual(V.split(60,false,501).map(V.label),['20','20','20']);assert.deepEqual(V.split(40,true,40).map(V.label),['D20']);});
test('Checkout fragt nur nach möglichen Dartzahlen',()=>{
 const ask=(score,finish='double')=>{g=C.create('x01',names,{finish});g.players[0].score=score;return V.apply({total:score});};
 assert.deepEqual(ask(40).ask,[1,2,3]);assert.deepEqual(ask(41).ask,[2,3]);assert.deepEqual(ask(100).ask,[2,3]);assert(ask(170).ok);assert(ask(169).err);assert.deepEqual(ask(60,'straight').ask,[1,2,3]);
 ask(41);assert(V.apply({total:41},1).err);assert.equal(g.players[0].darts,0);});
test('Gesamtzahl wird bei angefangener Aufnahme abgelehnt',()=>{g=C.create('x01',names,{});C.dart(g,C.hit(20,3));assert(V.apply({total:60}).err);assert.equal(g.players[0].score,441);});
test('Einzelne Pfeile bleiben einzelne Pfeile',()=>{g=C.create('x01',names,{});V.apply(V.parse('Triple 20'));assert.equal(g.turn,0);assert.equal(g.visit.length,1);V.apply(V.parse('5, 1'));assert.equal(g.turn,1);assert.equal(g.players[0].score,435);});
console.log(tests+' tests passed');

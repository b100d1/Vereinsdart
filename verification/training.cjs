const assert=require('assert/strict'),C=require('../training-core.js');require('../bot-calibration.js');let tests=0;
function test(name,fn){fn();console.log('PASS',name);tests++;}
const players=[{name:'A'},{name:'B'}],h=C.hit;
test('invalid darts rejected',()=>{assert.throws(()=>h(25,3));assert.throws(()=>h(21));});
test('clock sequential, bull and winner',()=>{const s=C.create('clock',[players[0]]);for(let n=1;n<=20;n++)C.dart(s,h(n));C.dart(s,h(25));assert(s.done);assert.equal(s.players[0].darts,21);});
test('doubles reject singles',()=>{const s=C.create('doubles',players);C.dart(s,h(1));assert.equal(s.players[0].target,1);C.dart(s,h(1,2));assert.equal(s.players[0].target,2);});
test('Bob scoring, misses and 21 rounds',()=>{const s=C.create('bobs',[players[0]]);[h(1,2),h(1,2),h(0)].forEach(x=>C.dart(s,x));assert.equal(s.players[0].score,31);for(let i=0;i<60;i++)C.dart(s,h(0));assert(s.done);assert.equal(s.players[0].score,31-418-50);});
test('Cricket overflow and closed opponents',()=>{const s=C.create('cricket',players);C.dart(s,h(20,3));C.dart(s,h(20,3));assert.equal(s.players[0].score,60);s.players[1].marks[20]=3;C.dart(s,h(20,3));assert.equal(s.players[0].score,60);});
test('Cricket requires score lead',()=>{const s=C.create('cricket',players);s.players[0].marks=Object.fromEntries(C.targets.map(n=>[n,3]));s.players[1].score=100;C.dart(s,h(0));assert(!s.done);});
test('Shanghai instant win only matching round',()=>{const s=C.create('shanghai',players);[1,2,3].forEach(m=>C.dart(s,h(1,m)));assert(s.done);});
test('Highscore equal turns and tie',()=>{const s=C.create('high',players);for(let i=0;i<60;i++)C.dart(s,h(20));assert(s.done);assert.deepEqual(s.winners,[0,1]);assert.equal(s.players[0].score,600);});
test('Balloon target and multipliers',()=>{const s=C.create('balloons',players);C.dart(s,h(3,3));C.dart(s,h(20,3));assert.equal(s.players[0].score,3);});
test('X01 bust restores visit total, counts 3 darts',()=>{const s=C.create('x01',players);s.players[0].score=40;C.dart(s,h(20));C.dart(s,h(20));assert.equal(s.players[0].score,40);assert.equal(s.players[0].total,0);assert.equal(s.players[0].darts,3);assert.equal(s.turn,1);});
test('X01 double finish and best of 3',()=>{const s=C.create('x01',players);s.players[0].score=40;C.dart(s,h(20,2));assert(!s.done);assert.equal(s.turn,1);s.turn=0;s.players[0].score=32;C.dart(s,h(16,2));assert(s.done);assert.deepEqual(s.winners,[0]);});
test('no all-bot game',()=>assert.throws(()=>C.create('high',[{name:'Bot',bot:true}])));
test('Bots finish all modes with valid darts',()=>{for(const mode of Object.keys(C.modes)){const s=C.create(mode,[{name:'A',avg:90},{name:'Bot',bot:true,avg:90}],{bestOf:1});let n=0;while(!s.done&&n++<20000){for(const d of C.botDarts(s)){C.dart(s,d);if(s.done)break;}}assert(s.done,mode);}});
const validation=require('./bot-validation.json');test('Complete-leg average within 4 points on independent seed',()=>{for(const r of validation)assert(Math.abs(r.avg-r.target)<4,JSON.stringify(r));});
console.log(tests+' tests passed');

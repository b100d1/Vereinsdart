'use strict';
// Bermuda rules (0.61): core, standings, board turn order, training integration.
const assert=require('node:assert/strict');
const B=require('../bermuda-core.js'),C=require('../training-core.js');
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
const h=(base,mult=1)=>({base,mult}),miss=h(0);

test('13 rounds in the article order',()=>{
  assert.deepEqual(B.ROUNDS.map(r=>r.label),['12','13','14','Doppel','15','16','17','Triple','18','19','20','Bull','Bullseye']);
});
test('number rounds count single, double and triple of the target only',()=>{
  assert.equal(B.points(1,h(12)),12);assert.equal(B.points(1,h(12,2)),24);assert.equal(B.points(1,h(12,3)),36);
  assert.equal(B.points(1,h(20,3)),0,'T20 is worth nothing in the 12 round');
  assert.equal(B.points(6,h(16,2)),32);assert.equal(B.points(6,h(16,3)),48);
});
test('double round: any numbered double, not the bullseye',()=>{
  assert.equal(B.points(4,h(10,2))+B.points(4,h(16,2))+B.points(4,h(20,2)),92,'article: D10 D16 D20 = 92');
  assert.equal(B.points(4,h(25,2)),0);assert.equal(B.points(4,h(20,1)),0);assert.equal(B.points(4,h(20,3)),0);
});
test('triple round: any triple; single and double do not count',()=>{
  assert.equal(B.points(8,h(19,3)),57);assert.equal(B.points(8,h(19,2)),0);assert.equal(B.points(8,h(19)),0);
});
test('bull round: outer and inner 25 each; bullseye round: only inner, 50',()=>{
  assert.equal(B.points(12,h(25)),25);assert.equal(B.points(12,h(25,2)),25);
  assert.equal(B.points(13,h(25,2)),50);assert.equal(B.points(13,h(25)),0,'outer bull is a miss in round 13');
});
test('a visit without a valid hit halves the score, rounded down; 0 stays 0',()=>{
  assert.deepEqual(B.visit(180,5,[miss,miss,miss]),{score:90,gained:0,halved:true,lost:90,valid:false});
  assert.equal(B.visit(90,6,[miss,h(1),h(20,3)]).score,45);
  assert.equal(B.visit(75,1,[miss,miss,miss]).score,37,'75 -> 37');
  const zero=B.visit(0,1,[miss,miss,miss]);assert.equal(zero.score,0);assert.equal(zero.halved,false);
  assert.equal(B.visit(180,6,[h(16),miss,miss]).score,196,'one valid hit prevents halving');
});
test('article example: 36, 18, 74, 106, 53 after five rounds',()=>{
  let s=0;const visits=[[h(12,3),miss,miss],[miss,miss,miss],[h(14,3),h(14),miss],[h(16,2),miss,miss],[miss,miss,miss]];
  const seen=visits.map((v,i)=>s=B.visit(s,i+1,v).score);
  assert.deepEqual(seen,[36,18,74,106,53]);
});
test('theoretical maximum is 1821',()=>{
  let s=0;for(let r=1;r<=13;r++){const k=B.ROUNDS[r-1].key,[b,m]=typeof k==='number'?[k,3]:B.aim(r);s=B.visit(s,r,[h(b,m),h(b,m),h(b,m)]).score;}
  assert.equal(s,1821);assert.equal(B.MAX,1821);
});
test('invalid darts are refused',()=>{
  assert.throws(()=>B.visit(0,1,[h(25,3)]));assert.throws(()=>B.visit(0,1,[h(21)]));assert.throws(()=>B.visit(0,1,[h(0,2)]));
  assert.throws(()=>B.visit(0,1,[miss,miss,miss,miss]));
});
const players=[{key:'a',name:'Anna',board:1},{key:'b',name:'Ben',board:1},{key:'c',name:'Cem',board:2}];
test('standings: score, place, ties share a place, rounds counted',()=>{
  const v=[{player:'a',round:1,hits:[h(12,3),miss,miss]},{player:'b',round:1,hits:[h(12,3),miss,miss]},{player:'c',round:1,hits:[h(12),miss,miss]},
    {player:'a',round:2,hits:[miss,miss,miss]}];
  const s=B.standings(players,v);
  assert.deepEqual(s.map(r=>[r.key,r.score,r.place]),[['b',36,1],['a',18,2],['c',12,3]]);
  assert.equal(s.find(r=>r.key==='a').halvings,1);
  const tie=B.standings(players,v.slice(0,2));assert.deepEqual(tie.slice(0,2).map(r=>r.place),[1,1]);
});
test('standings ignore a visit for a skipped round',()=>{
  const s=B.standings(players,[{player:'a',round:2,hits:[h(13),miss,miss]}]);
  assert.equal(s.find(r=>r.key==='a').score,0);
});
test('board turn order: round by round, players in their order; boards independent',()=>{
  assert.equal(B.turn(players,[],1).player.key,'a');
  assert.equal(B.turn(players,[{player:'a',round:1}],1).player.key,'b');
  const t=B.turn(players,[{player:'a',round:1},{player:'b',round:1}],1);assert.equal(t.round,2);assert.equal(t.player.key,'a');
  assert.equal(B.turn(players,[{player:'a',round:1}],2).player.key,'c');
  const all=[];for(let r=1;r<=13;r++)all.push({player:'c',round:r});
  assert.equal(B.turn(players,all,2).finished,true);assert.equal(B.turn(players,[],3),null);
});
test('training: Bermuda plays 13 rounds, halves without a hit, highest wins',()=>{
  const s=C.create('bermuda',[{name:'Anna'},{name:'Ben'}]);
  assert.equal(C.modes.bermuda[0],'Bermuda');
  const play=v=>v.forEach(x=>C.dart(s,x));
  play([h(12,3),miss,miss]);play([h(12),miss,miss]);
  play([miss,miss,miss]);assert.equal(s.message,'Halbiert!');assert.equal(s.players[0].score,18);
  play([h(13),miss,miss]);
  for(let r=3;r<=13;r++){play([miss,miss,miss]);play(r===13?[h(25,2),miss,miss]:[miss,miss,miss]);}
  assert.equal(s.done,true);assert.deepEqual(s.winners,[1]);
});
test('training bots aim at the round target and finish a game',()=>{
  let seed=7;const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  const s=C.create('bermuda',[{name:'Du'},{name:'Bot',bot:true,avg:80}]);
  for(let i=0;i<60&&!s.done;i++)for(const x of C.botDarts(s,rng))C.dart(s,x);
  assert.equal(s.done,true);assert(s.players.every(p=>p.score>=0&&p.score<=1821));
});
console.log(passed+' Bermuda tests passed.');

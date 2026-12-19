'use strict';
// Statistik & Entwicklung (0.64): Average-Quellen, Trend, Wochenwerte, Rangliste, Trainings-Zusammenfassung.
const assert=require('node:assert/strict');
const S=require('../stats-core.js'),C=require('../training-core.js');
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
const DAY=S.DAY,now=Date.UTC(2026,11,19,12);
const game=(daysAgo,a,b)=>({at:now-daysAgo*DAY,a,b});
const side=(id,darts,score)=>({id,darts,score,won:0,lost:0,checkout:0});

test('average: tournament and training combined, weighted by darts',()=>{
  const e=S.avgEntries(1,[game(2,side(1,60,900),side(2,60,600))],[{player:1,mode:'x01',darts:30,value:60,t:now-DAY},{player:1,mode:'bermuda',darts:39,value:300,t:now}]);
  assert.equal(e.length,2,'Bermuda points are not an average');
  assert.equal(S.sum(e).avg,(900+600)/90*3,'45 + 60 Ø weighted: (900+600) points over 90 darts');
  assert.deepEqual(e.map(x=>x.src),['turnier','training']);
});
test('trend: up, down, steady and too few darts',()=>{
  const mk=(prev,recent)=>[{t:now-45*DAY,darts:60,points:prev*20,src:'turnier'},{t:now-5*DAY,darts:60,points:recent*20,src:'turnier'}];
  assert.equal(S.trend(mk(40,43.5),now).verdict,'up');assert.equal(S.trend(mk(40,43.5),now).delta,3.5);
  assert.equal(S.trend(mk(40,38),now).verdict,'down');
  assert.equal(S.trend(mk(40,40.6),now).verdict,'steady');
  const few=[{t:now-45*DAY,darts:30,points:400,src:'turnier'},{t:now-5*DAY,darts:60,points:900,src:'turnier'}];
  assert.equal(S.trend(few,now).verdict,'few');assert.equal(S.trend(few,now).delta,null);
});
test('weekly values: oldest first, sources separated, empty weeks have no average',()=>{
  const e=[{t:now-1*DAY,darts:30,points:500,src:'turnier'},{t:now-1*DAY,darts:30,points:300,src:'training'},{t:now-15*DAY,darts:30,points:400,src:'training'}];
  const w=S.weekly(e,4,now);
  assert.equal(w.length,4);assert(w[0].from<w[3].from);
  assert.equal(w[3].turnier.avg,50);assert.equal(w[3].training.avg,30);assert.equal(w[3].all.avg,40);
  assert.equal(w.filter(x=>x.all.avg===null).length,2);
});
test('training volume: statistics sessions, older credits only before the statistics started',()=>{
  const since=now-3*DAY;
  const tr=[{player:1,mode:'x01',darts:90,value:40,t:now-DAY}];
  const vol=[{player:1,darts:120,t:now-10*DAY},{player:1,darts:90,t:now-DAY},{player:2,darts:50,t:now-DAY}];
  assert.equal(S.trainingDarts(1,tr,vol,since,now-30*DAY,now+DAY),210,'the credit after the start is not counted twice');
  const v=S.volumeWeekly(1,tr,vol,since,4,now);assert.equal(v.reduce((a,b)=>a+b.darts,0),210);
});
test('ranking: by improvement, ties share a place, too-few-data players listed separately',()=>{
  const g=[],players=[{id:1,name:'Anna'},{id:2,name:'Ben'},{id:3,name:'Cem'},{id:4,name:'Dana'}];
  const add=(id,daysAgo,avg)=>g.push(game(daysAgo,side(id,60,avg*20),side(99,60,0)));
  add(1,45,40);add(1,5,45);add(2,45,50);add(2,5,48);add(3,45,30);add(3,5,35);add(4,5,60);
  const r=S.ranking(players,g,[],[],null,now);
  assert.deepEqual(r.ranked.map(x=>[x.name,x.delta,x.place]),[['Anna',5,1],['Cem',5,1],['Ben',-2,3]]);
  assert.deepEqual(r.rest.map(x=>x.name),['Dana']);
  assert.equal(r.ranked[0].weeks.length,12);
});
test('mode summary: best, last and change between first and second half',()=>{
  const tr=[10,12,15,20].map((v,i)=>({player:1,mode:'bermuda',darts:39,value:v*10,t:now-(10-i)*DAY}));
  const [m]=S.modeSummary(1,tr);
  assert.equal(m.label,'Bermuda');assert.equal(m.best,200);assert.equal(m.last,200);assert.equal(m.change,65);
});
test('training summary from a finished game: X01 average, Bermuda points, clock hit rate',()=>{
  const s=C.create('x01',[{id:'guest:self',name:'Du'}],{start:501,bestOf:1,finish:'straight'});
  for(let i=0;i<8;i++)C.dart(s,C.hit(20,3));C.dart(s,C.hit(7,3));
  assert.equal(s.done,true);
  const x=S.summarize(s,0);assert.equal(x.mode,'x01');assert.equal(x.darts,9);assert.equal(x.value,167);assert.equal(x.extra.won,true);
  const b=C.create('bermuda',[{name:'Du'}]);for(let r=1;r<=13;r++)for(let i=0;i<3;i++)C.dart(b,C.hit(0));
  assert.equal(S.summarize(b,0).value,0);assert.equal(S.summarize(b,0).darts,39);
  const c=C.create('clock',[{name:'Du'}]);for(let n=1;n<=20;n++)C.dart(c,C.hit(n));C.dart(c,C.hit(25));
  assert.equal(c.done,true);assert.equal(S.summarize(c,0).value,100);
  assert.equal(S.summarize({...b,done:false},0),null,'unfinished games are not recorded');
  const bot=C.create('high',[{name:'Du'},{name:'Bot',bot:true,avg:50}]);bot.done=true;bot.players[1].darts=30;
  assert.equal(S.summarize(bot,1),null,'bots are never recorded');
});
console.log(passed+' statistics tests passed.');

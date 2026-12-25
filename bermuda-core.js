/* Bermuda Darts (Bermuda-Dreieck): rules shared by training, Bermuda tournament and TV.
   13 rounds: 12, 13, 14, any double, 15, 16, 17, any triple, 18, 19, 20, Bull, Bullseye.
   - Number round: single, double and triple of that number count (value x multiplier).
   - Double round: any of the 20 numbered doubles (not the bullseye).
   - Triple round: any triple.
   - Bull round: outer bull and inner bullseye count 25 each.
   - Bullseye round: only the inner bullseye counts, 50.
   A visit of three darts without a valid hit halves the score, rounded down; 0 stays 0.
   Highest score after round 13 wins. Theoretical maximum: 1821. */
(function(root){
'use strict';
const ROUNDS=[
 {key:12,label:'12',short:'12'},{key:13,label:'13',short:'13'},{key:14,label:'14',short:'14'},
 {key:'D',label:'Doppel',short:'D'},
 {key:15,label:'15',short:'15'},{key:16,label:'16',short:'16'},{key:17,label:'17',short:'17'},
 {key:'T',label:'Triple',short:'T'},
 {key:18,label:'18',short:'18'},{key:19,label:'19',short:'19'},{key:20,label:'20',short:'20'},
 {key:'B25',label:'Bull',short:'Bull'},{key:'B50',label:'Bullseye',short:'Eye'}];
const COUNT=ROUNDS.length, MAX=1821;
const isHit=h=>h&&Number.isInteger(h.base)&&Number.isInteger(h.mult)&&
 ((h.base>=0&&h.base<=20)||h.base===25)&&[1,2,3].includes(h.mult)&&!(h.base===25&&h.mult===3)&&!(h.base===0&&h.mult!==1);
// Points one dart earns in round r (1-based); 0 when it does not count.
function points(r,h){
 const key=ROUNDS[r-1]?.key;if(key===undefined||!isHit(h)||!h.base)return 0;
 if(typeof key==='number')return h.base===key?key*h.mult:0;
 if(key==='D')return h.mult===2&&h.base<=20?h.base*2:0;
 if(key==='T')return h.mult===3?h.base*3:0;
 if(key==='B25')return h.base===25?25:0;
 if(key==='B50')return h.base===25&&h.mult===2?50:0;
 return 0;
}
// Result of a complete visit: new score, points gained, whether the score was halved.
function visit(score,r,hits){
 if(!Array.isArray(hits)||hits.length>3||!hits.every(isHit))throw Error('Ungültige Aufnahme');
 const gained=hits.reduce((s,h)=>s+points(r,h),0),valid=hits.some(h=>points(r,h)>0);
 const after=valid?score+gained:Math.floor(score/2);
 return {score:after,gained,halved:!valid&&score>0,lost:valid?0:score-after,valid};
}
const target=r=>ROUNDS[r-1]?.label??'';
// What counts this round, in words for the board and the caller.
function rule(r){const k=ROUNDS[r-1]?.key;
 return typeof k==='number'?'Single, Doppel und Triple der '+k:k==='D'?'Jedes Doppel 1–20':k==='T'?'Jedes Triple':k==='B25'?'Bull und Bullseye je 25':k==='B50'?'Nur Bullseye, 50':'';}
// Best field to aim at in round r (for bots and hints).
function aim(r){const k=ROUNDS[r-1]?.key;
 return typeof k==='number'?[k,1]:k==='D'?[20,2]:k==='T'?[20,3]:k==='B25'?[25,1]:k==='B50'?[25,2]:[20,1];}
// Standings from a game's players and its visits ([{player,round,hits}]), ties share a place.
function standings(players,visits){
 const rows=players.map((p,order)=>({...p,order,score:0,rounds:0,halvings:0,best:0,last:null,history:[]}));
 const by=new Map(rows.map(r=>[String(r.key),r]));
 for(const v of [...visits].sort((a,b)=>a.round-b.round)){
  const row=by.get(String(v.player));if(!row||v.round!==row.rounds+1)continue;
  const res=visit(row.score,v.round,v.hits);
  row.score=res.score;row.rounds=v.round;row.halvings+=res.halved?1:0;row.best=Math.max(row.best,res.gained);
  row.last={round:v.round,hits:v.hits,...res};row.history.push(res.score);
 }
 rows.sort((a,b)=>b.score-a.score||b.rounds-a.rounds||a.halvings-b.halvings||a.order-b.order);
 rows.forEach((r,i)=>{r.place=i&&rows[i-1].score===r.score&&rows[i-1].rounds===r.rounds?rows[i-1].place:i+1;});
 return rows;
}
// Whose turn on a board: players of that board in their order, round by round.
function turn(players,visits,board){
 const list=players.filter(p=>Number(p.board)===Number(board));if(!list.length)return null;
 const done=new Map(list.map(p=>[String(p.key),0]));
 for(const v of visits)if(done.has(String(v.player)))done.set(String(v.player),Math.max(done.get(String(v.player)),v.round));
 const round=Math.min(...done.values())+1;
 if(round>COUNT)return {finished:true,round:COUNT,player:null};
 const player=list.find(p=>done.get(String(p.key))<round);
 return {finished:false,round,player};
}
const label=h=>!h.base?'Miss':h.base===25?(h.mult===2?'Bullseye':'Bull'):['','S','D','T'][h.mult]+h.base;
root.dartBermudaCore={ROUNDS,COUNT,MAX,isHit,points,visit,target,rule,aim,standings,turn,label};
if(typeof module!=='undefined')module.exports=root.dartBermudaCore;
})(typeof window!=='undefined'?window:globalThis);

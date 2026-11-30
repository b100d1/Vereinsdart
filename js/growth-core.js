/* Pure rules shared by UI and regression tests. */
window.dartGrowthCore=(()=>{
'use strict';
const finishes=[40,32,24,50,60,52,64,80,100,121];
function training(mode,hits=[]){
 if(!['clock','doubles','checkout'].includes(mode))throw Error('Unbekanntes Training');
 const s={mode,target:1,darts:0,successes:0,round:0,used:0,rest:40,done:false,last:''};
 for(const h of hits){
  if(s.done)throw Error('Training ist beendet');
  if(!Number.isInteger(h.base)||!(h.base>=0&&h.base<=20||h.base===25)||![1,2,3].includes(h.mult)||h.base===25&&h.mult===3)throw Error('Ungültiger Dart');
  s.darts++;const value=h.base*h.mult;s.last='';
  if(mode==='clock'){
   if(h.base===(s.target===21?25:s.target)){s.successes++;s.target++;s.last='Treffer!';}
   s.done=s.target===22||s.darts===300;
  }else if(mode==='doubles'){
   if(h.base===s.target&&h.mult===2){s.successes++;s.target=s.target%20+1;s.last='Doppel getroffen!';}s.done=s.darts===30;
  }else{
   s.used++;
   if(value===s.rest&&h.mult===2){s.successes++;s.round++;s.used=0;s.last='Checkout!';}
   else if(s.rest-value<=1||s.used===3){s.round++;s.used=0;s.last=s.rest-value<=1?'Überworfen · nächste Aufgabe':'Nächste Aufgabe';}
   else s.rest-=value;
   s.done=s.round===10;if(!s.used&&!s.done)s.rest=finishes[s.round];
  }
 }
 return s;
}
function comparison(rows){const result={games:rows.length,wins:0,losses:0,draws:0,legs:0,otherLegs:0,avg:0,otherAvg:0,best:null};let darts=0,score=0,od=0,os=0;
 for(const r of rows){result.wins+=r.legs_won>r.legs_lost?1:0;result.losses+=r.legs_won<r.legs_lost?1:0;result.draws+=r.legs_won===r.legs_lost?1:0;result.legs+=Number(r.legs_won);result.otherLegs+=Number(r.legs_lost);darts+=Number(r.darts);score+=Number(r.score);od+=Number(r.opponent_darts);os+=Number(r.opponent_score);if(!result.best||(r.darts?3*r.score/r.darts:0)>(result.best.darts?3*result.best.score/result.best.darts:0))result.best=r;}
 result.avg=darts?3*score/darts:0;result.otherAvg=od?3*os/od:0;return result;
}
function matchpoint(m,display){const d=display||{p1:m.p1Score,p2:m.p2Score,darts:0};const who=m.turn,rest=d['p'+who],best=Number(m.bestOf)||3;
 return !m.isFinished&&best%2===1&&m['p'+who+'Legs']===Math.floor(best/2)&&!!window.dartCheckout(rest,3-(d.darts||0),'double');
}
return {training,comparison,matchpoint,finishes};
})();

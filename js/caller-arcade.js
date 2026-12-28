/* DartPro 0.76c – TV-Caller auch in den Arcade-Spielen: "Let's play darts!" zum Start, jeder Dart wird angesagt
   ("Treble – Twenty"), der Spielerwechsel mit Namen und am Ende "Game shot, and the match" + Sieger. */
(function(){
'use strict';
function boot(){const A=window.dartArcade,C=window.dartCaller;if(!A?.hooks||!C){setTimeout(boot,800);return;}
 const S=A.state;let lastTurn=null;
 A.hooks.start.push(()=>{lastTurn=null;if(!S.tv)C.say(['w_letsplay']);});
 A.hooks.dart.push(()=>{if(S.tv)return;const s=S.state,inp=S.inputs[S.inputs.length-1];if(!s||!inp)return;
  if(s.done){const ps=s.players||[];const w=ps.length>1&&s.winners?.length===1?ps[s.winners[0]]:null;
   C.say(['game_shot_match',w?C.nameKey(w.name,w.id):null].filter(Boolean),{key:'crowd_match',level:.7,delay:.4,sec:4});lastTurn=null;return;}
  const keys=C.dartKeys({base:inp[0],mult:inp[1]});
  if(s.players.length>1&&s.turn!==lastTurn&&s.visit.length===0&&lastTurn!==null){const nk=C.nameKey(s.players[s.turn].name,s.players[s.turn].id);if(nk)keys.push('~',nk);}
  lastTurn=s.turn;C.say(keys);});}
boot();
})();

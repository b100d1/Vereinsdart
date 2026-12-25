/* Pure planning helpers shared by UI and tests. */
(function(root){
'use strict';
function run(id){const a=/^(gp|rr)_(\d+)_/.exec(id);if(a)return a[1]+'_'+a[2];const b=/^m_b\d+_(\d+)_/.exec(id);return b?'m_'+b[1]:null;}
function shuffle(a,rng){for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function allocate(players,boards,history=[],rng=Math.random){
 if(boards<1||players.length<boards*2)throw Error('Mindestens zwei Spieler pro Board.');
 const runs=[...new Set(history.map(x=>x.run))].sort((a,b)=>b.slice(b.indexOf('_')+1).localeCompare(a.slice(a.indexOf('_')+1))).slice(0,12);
 const weights=new Map(),pairs=new Map();
 for(let i=0;i<runs.length;i++){const rows=history.filter(x=>x.run===runs[i]);for(const h of rows){const k=String(h.player_id)+':'+h.board;weights.set(k,(weights.get(k)||0)+(i===0?100:12/(i+1)));}
 for(let a=0;a<rows.length;a++)for(let b=a+1;b<rows.length;b++)if(rows[a].board===rows[b].board){const k=[String(rows[a].player_id),String(rows[b].player_id)].sort().join(':');pairs.set(k,(pairs.get(k)||0)+6/(i+1));}}
 function cost(buckets){let n=0;for(let b=0;b<boards;b++){for(const p of buckets[b])n+=weights.get(String(p.id)+':'+(b+1))||0;for(let a=0;a<buckets[b].length;a++)for(let c=a+1;c<buckets[b].length;c++)n+=pairs.get([String(buckets[b][a].id),String(buckets[b][c].id)].sort().join(':'))||0;}return n;}
 let best,score=Infinity;
 for(let attempt=0;attempt<240;attempt++){const a=shuffle([...players],rng),buckets=Array.from({length:boards},()=>[]);a.forEach((p,i)=>buckets[i%boards].push(p));let c=cost(buckets);
 // Local swaps make avoidance reliable even with larger groups.
 for(let k=0;k<players.length*3;k++){const b=Math.floor(rng()*boards),d=Math.floor(rng()*boards);if(b===d)continue;const i=Math.floor(rng()*buckets[b].length),j=Math.floor(rng()*buckets[d].length);[buckets[b][i],buckets[d][j]]=[buckets[d][j],buckets[b][i]];const next=cost(buckets);if(next<=c)c=next;else [buckets[b][i],buckets[d][j]]=[buckets[d][j],buckets[b][i]];}
 if(c<score){score=c;best=buckets;}}
 return best;
}
const boardCounts = new Map();
function setBoardCounts(rows) {
  boardCounts.clear();
  for (const row of rows) boardCounts.set(row.run, Number(row.board_count));
}
function boardCount(matches) {
  return matches.reduce((count, match) => Math.max(count, Number(match.board), boardCounts.get(run(match.id)) || 0), 0);
}
function active(match) {
  return !!match && !match.isFinished && (
    match.board_started || [match.p1Darts, match.p2Darts, match.p1Legs, match.p2Legs].some(value => Number(value) > 0)
    || (match.live_visit?.kind !== 'completed' && match.live_visit?.darts > 0 && Date.now() - match.live_visit?.at <= 120000)
  );
}
function conflict(match, matches, board = match.board, checkPlayer = true) {
  const live = matches.filter(item => item.id !== match.id && active(item));
  const players = [String(match.p1.id), String(match.p2.id)];
  return {
    board: live.some(item => Number(item.board) === Number(board)),
    player: checkPlayer && live.some(item => [item.p1, item.p2].some(player => players.includes(String(player.id))))
  };
}
function next(matches) {
  return matches.find(active) || matches.find(match => !match.isFinished);
}
root.dartTournamentCore={run,allocate,setBoardCounts,boardCount,active,conflict,next};
if(typeof module!=='undefined')module.exports=root.dartTournamentCore;
})(typeof window==='undefined'?globalThis:window);

/* Gemeinsame Datenbasis für Statistik-Funktionen: lädt die erfassten Turnierspiele und fasst je Spiel beide Seiten zusammen. Bot-Training ist nicht enthalten. */
(function(){
'use strict';
let cache=null,at=0,pending=null;
async function fetchRows(){const rows=[];for(let o=0;;o+=500){const {data,error}=await supabaseClient.from('dart_club_results').select('match_id,player_id,legs_won,legs_lost,darts,score,checkout,finished_at').order('match_id').order('player_id').range(o,o+499);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<500)return rows;}}
function build(rows){
  const by=new Map();
  for(const r of rows){if(!by.has(r.match_id))by.set(r.match_id,[]);by.get(r.match_id).push(r);}
  const side=r=>({id:Number(r.player_id),won:Number(r.legs_won),lost:Number(r.legs_lost),darts:Number(r.darts),score:Number(r.score),checkout:Number(r.checkout)||0});
  const games=[];
  for(const [id,list] of by){if(list.length!==2||list[0].player_id===list[1].player_id)continue;
    const a=side(list[0]),b=side(list[1]),when=list[0].finished_at;
    games.push({id,at:new Date(when).getTime(),iso:when,a,b,winner:a.won>b.won?a.id:b.won>a.won?b.id:null});}
  games.sort((x,y)=>x.at-y.at);return games;
}
const avg=s=>s.darts?3*s.score/s.darts:0;
async function load(force){
  if(!force&&cache&&Date.now()-at<60000)return cache;
  if(pending)return pending;
  pending=(async()=>{try{cache=build(await fetchRows());at=Date.now();return cache;}finally{pending=null;}})();
  return pending;
}
/* Elo: Startwert 1000, K=32, Reihenfolge nach Spielende. Liefert Wertung je Spieler samt Verlauf. */
function elo(games){
  const rating=new Map(),hist=new Map(),count=new Map();
  const get=id=>rating.get(id)??1000;
  for(const g of games){
    if(g.winner==null)continue;
    const ra=get(g.a.id),rb=get(g.b.id),ea=1/(1+Math.pow(10,(rb-ra)/400)),sa=g.winner===g.a.id?1:0;
    const na=ra+32*(sa-ea),nb=rb+32*((1-sa)-(1-ea));
    rating.set(g.a.id,na);rating.set(g.b.id,nb);
    for(const [id,v] of [[g.a.id,na],[g.b.id,nb]]){if(!hist.has(id))hist.set(id,[]);hist.get(id).push(v);count.set(id,(count.get(id)||0)+1);}
  }
  return{rating,hist,count};
}
window.dartResultsData={load,elo,avg};
})();

window.dartCheckout=(function(){
 const doubles=[20,16,18,12,10,8,4,2,1,6,14,15,17,19,11,9,7,5,3,13].map(n=>({v:n*2,label:'D'+n}));doubles.push({v:50,label:'Bullseye'});
 const singles=Array.from({length:20},(_,i)=>({v:20-i,label:'S'+(20-i)}));singles.push({v:25,label:'Bull'});
 const triples=Array.from({length:20},(_,i)=>({v:(20-i)*3,label:'T'+(20-i)}));const memo=new Map();
 // Familiar double-out routes. The search below also handles shorter visits and straight out.
 const routes = {
  3:'1 D1',5:'1 D2',7:'3 D2',9:'1 D4',11:'3 D4',13:'5 D4',15:'7 D4',17:'1 D8',19:'3 D8',
  21:'5 D8',23:'7 D8',25:'9 D8',27:'11 D8',29:'13 D8',31:'15 D8',33:'1 D16',35:'3 D16',37:'5 D16',39:'7 D16',
  41:'9 D16',42:'10 D16',43:'11 D16',44:'12 D16',45:'13 D16',46:'6 D20',47:'15 D16',48:'16 D16',49:'9 D20',
  51:'19 D16',52:'20 D16',53:'13 D20',54:'14 D20',55:'15 D20',56:'16 D20',57:'17 D20',58:'18 D20',59:'19 D20',60:'20 D20',
  61:'T15 D8',62:'T10 D16',63:'T13 D12',64:'T16 D8',65:'T19 D4',66:'T10 D18',67:'T17 D8',68:'T20 D4',69:'T19 D6',70:'T18 D8',
  71:'T13 D16',72:'T16 D12',73:'T19 D8',74:'T14 D16',75:'T17 D12',76:'T20 D8',77:'T19 D10',78:'T18 D12',79:'T13 D20',80:'T20 D10',
  81:'T19 D12',82:'BULL D16',83:'T17 D16',84:'T20 D12',85:'T15 D20',86:'T18 D16',87:'T17 D18',88:'T16 D20',89:'T19 D16',90:'T18 D18',
  91:'T17 D20',92:'T20 D16',93:'T19 D18',94:'T18 D20',95:'T19 D19',96:'T20 D18',97:'T19 D20',98:'T20 D19',100:'T20 D20',
  101:'T17 BULL',104:'T18 BULL',107:'T19 BULL',110:'T20 BULL',121:'T20 T11 D14',124:'T20 T16 D8',130:'T20 T20 D5',
  132:'25 T19 BULL',135:'25 T20 BULL',140:'T20 T20 D10',141:'T20 T19 D12',144:'T20 T20 D12',
  150:'T20 T18 D18',151:'T20 T17 D20',152:'T20 T20 D16',153:'T20 T19 D18',154:'T20 T18 D20',155:'T20 T19 D19',
  156:'T20 T20 D18',157:'T20 T19 D20',158:'T20 T20 D19',160:'T20 T20 D20',161:'T20 T17 BULL',164:'T20 T18 BULL',167:'T20 T19 BULL',170:'T20 T20 BULL'
 };
 return function(score,left=3,finish='double'){
  if(!Number.isInteger(score)||score<1||left<1)return '';
  const route=finish==='double'&&routes[score];
  if(route&&route.split(' ').length<=left)return route.replaceAll(' ',' · ');
  const key=score+':'+left+':'+finish;if(memo.has(key))return memo.get(key);
  const endings=finish==='double'?doubles:[...singles,...doubles,...triples];
  function search(rest,n){if(n===1)return endings.find(h=>h.v===rest)?.label||null;const choices=rest<=60?[...singles,...triples,...doubles]:[...triples,...singles,...doubles];for(const h of choices){if(h.v>=rest)continue;const path=search(rest-h.v,n-1);if(path)return h.label+' → '+path;}return null;}
  let path=null;if(score<=left*60)for(let n=1;n<=left&&!path;n++)path=search(score,n);
  const result=path?path.replaceAll(' → ',' · ').replace(/S(?=\d)/g,'').replaceAll('Bullseye','BULL').replaceAll('Bull','25'):'';memo.set(key,result);return result;
 };
})();
window.dartBoardLive=function(m){if(!m)return '';const d=window.dartDisplay?dartDisplay(m):{p1:m.p1Score,p2:m.p2Score,darts:0,turn:m.turn,preview:false};
return `<div class="dp-board-live" aria-label="Aktueller Spielstand"><div class="dp-live-caption"><span class="dp-live-dot"></span>${m.isFinished?'Endstand':d.preview?'Laufende Aufnahme · '+d.darts+'/3 Darts':(m.p1Darts+m.p2Darts)>0?'Aktueller Spielstand':'Startstand'}</div><div class="dp-live-pair">${[1,2].map(i=>`<div class="${!m.isFinished&&d.turn===i?'on-throw':''}"><span>${escapeHtml(m['p'+i].name)}</span><strong>${d['p'+i]}</strong><small>${m['p'+i+'Legs']} Legs${!m.isFinished&&d.turn===i?' · Am Wurf':''}</small></div>`).join('')}</div></div>`;};

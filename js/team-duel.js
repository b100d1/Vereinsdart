/* DartPro 0.78 – Team-Duell: zwei ausgeloste Teams spielen 301/501/701 an einem Board.
   Ablauf: Wer ist dabei? → Teams auslosen (fair nach Average oder Zufall) → spielen → Auswertung und Abendtabelle.
   Alles bleibt auf diesem Gerät (localStorage), nichts geht in die Vereinsstatistik. Spiellogik: js/team-core.js.
   Spracheingabe und „Auf TV“ laufen über camera (voice-score.js, tv-cast.js). */
(function(){
'use strict';
const C=window.dartTeamCore;if(!C)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='dartpro.teamduell.v1',TEAM=['Team Grün','Team Gold'],SHORT=['Grün','Gold'];
const f1=n=>Number(n||0).toFixed(1).replace('.',',');

/* ---------- Gespeicherter Stand ---------- */
const S={crew:[],cfg:{start:501,bestOf:3,finish:'double',fair:true,starter:'los'},teams:null,game:null,hist:[],evening:{day:'',games:[]}};
try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&typeof x==='object'){
 if(Array.isArray(x.crew))S.crew=x.crew.filter(p=>p&&p.id&&p.name).slice(0,C.MAX);
 Object.assign(S.cfg,x.cfg||{});
 const two=t=>Array.isArray(t)&&t.length===2;
 if(two(x.teams))S.teams=x.teams;
 if(x.game?.version===1&&two(x.game.teams))S.game=x.game;
 if(S.game&&Array.isArray(x.hist))S.hist=x.hist;
 if(Array.isArray(x.evening?.games))S.evening=x.evening;}}catch(_){}
function save(){try{localStorage.setItem(KEY,JSON.stringify({...S,hist:S.hist.slice(-40)}));}catch(_){}}
/* Der Vereinsabend geht auch mal über Mitternacht: Der Tag wechselt erst um 5 Uhr früh. */
const today=()=>new Date(Date.now()-5*3600e3).toLocaleDateString('sv-SE');
function evening(){if(S.evening.day!==today())S.evening={day:today(),games:[]};return S.evening;}

let root=null,screen=S.game?'game':'crew',mult=1,mode='single',typed='',ask=null,reveal=false,lock=null,query='';
try{mode=localStorage.getItem('dartpro.duel.mode')==='manual'?'manual':'single';}catch(_){}

/* ---------- Mitglieder ---------- */
function members(){try{return (typeof clubDatabase!=='undefined'?clubDatabase:[]).filter(p=>p&&p.name&&!p.is_guest&&!/^test\b/i.test(p.name)).map(p=>({id:'member:'+p.id,name:p.name,avg:+p.avg>0?+p.avg:null})).sort((a,b)=>a.name.localeCompare(b.name,'de'));}catch(_){return [];}}
function refreshAvg(){const m=new Map(members().map(p=>[p.id,p]));S.crew=S.crew.map(p=>m.get(p.id)||p);}
const inCrew=id=>S.crew.some(p=>p.id===id);
function toggle(p){if(inCrew(p.id))S.crew=S.crew.filter(x=>x.id!==p.id);else if(S.crew.length>=C.MAX){toast('Höchstens '+C.MAX+' Leute an einem Board.');return;}else S.crew.push(p);save();render();}
function addGuest(name){name=name.trim().slice(0,30);if(!name)return;const id='guest:'+name.toLowerCase();if(inCrew(id)||S.crew.some(p=>p.name.toLowerCase()===name.toLowerCase())){toast(name+' ist schon dabei.');return;}toggle({id,name,avg:null});}

/* ---------- Teams ---------- */
function drawTeams(){refreshAvg();const prev=S.teams?C.sideKey(S.teams[0],S.teams[1]):'';S.teams=C.draw(S.crew,S.cfg.fair,Math.random,prev);screen='teams';reveal=true;save();render();reveal=false;}
function swap(t,i){if(S.teams[t].length<2){toast('Ein Team braucht mindestens einen Spieler.');return;}const [p]=S.teams[t].splice(i,1);S.teams[1-t].push(p);save();render();}
function start(starter){
 const st=starter!=null?starter:S.cfg.starter==='los'?(Math.random()<.5?0:1):+S.cfg.starter;
 try{S.game=C.create(S.teams,{...S.cfg,starter:st});}catch(e){toast(e.message);return;}
 S.hist=[];typed='';mult=1;ask=null;screen='game';save();render();wake();
 const p=C.thrower(S.game);call({type:'gameon',name:p.name,id:p.id});
 if(starter==null&&S.cfg.starter==='los')toast('🎲 Los: '+TEAM[st]+' fängt an');
}
function endGame(){S.game=null;S.hist=[];ask=null;typed='';save();}

/* ---------- Eingabe ---------- */
function call(e){try{const K=window.dartCaller;if(K?.active?.())K.call(e);}catch(_){}}
function act(fn){
 const g=S.game;if(!g||g.done)return;const before=JSON.parse(JSON.stringify(g));
 try{fn(g);}catch(e){S.game=before;toast(e.message);render();return;}
 S.hist.push(before);S.hist=S.hist.slice(-40);mult=1;typed='';ask=null;
 if(!g.visit.length){const l=g.last;
  if(g.done){recordEvening(g);call({type:'match',name:l.name,id:l.id});}
  else if(l.leg)call({type:'leg',name:l.name,id:l.id});
  else if(l.bust)call({type:'bust'});
  else call({type:'score',value:l.total,rest:l.rest,name:l.name,id:l.id});
  if(navigator.vibrate)try{navigator.vibrate(l.leg?[40,40,80]:20);}catch(_){}}
 save();render();if(g.done)wake();
}
function enterTotal(n){const c=C.check(S.game,n);if(c.err){toast(c.err);typed='';render();return;}if(c.ask){ask={n,list:c.ask};render();return;}act(g=>C.total(g,n,c.darts));}
function undo(){const prev=S.hist.pop();if(!prev)return;const id=S.game?.id;if(S.game?.done){const e=evening();e.games=e.games.filter(x=>x.id!==id);}S.game=prev;mult=1;typed='';ask=null;save();render();wake();}
function recordEvening(g){const e=evening(),list=t=>g.teams[t].players.map(p=>({id:p.id,name:p.name}));e.games=e.games.filter(x=>x.id!==g.id);e.games.push({id:g.id,w:list(g.winner),l:list(1-g.winner)});}

/* ---------- Ansichten ---------- */
function ensure(){if(root)return;root=document.createElement('div');root.id='td-app';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Team-Duell');document.body.append(root);
 root.addEventListener('click',onClick);root.addEventListener('submit',e=>{e.preventDefault();const i=$('td-guest');if(i){const v=i.value;i.value='';addGuest(v);$('td-guest')?.focus();}});
 root.addEventListener('input',e=>{if(e.target.id==='td-search'){query=e.target.value;const b=$('td-members');if(b)b.innerHTML=memberChips();}});}
const visible=()=>!!root&&!root.hidden;
const head=(title,back)=>`<header class="td-head">${back?`<button type="button" class="td-ic" data-td="${back}" aria-label="Zurück">‹</button>`:''}<h2>${title}</h2><button type="button" class="td-ic" data-td="close" aria-label="Schließen">✕</button></header>`;
function memberChips(){const all=members(),q=query.trim().toLowerCase(),list=all.filter(p=>!q||p.name.toLowerCase().includes(q));
 return list.map(p=>`<button type="button" class="td-chip${inCrew(p.id)?' on':''}" data-member="${esc(p.id)}" aria-pressed="${inCrew(p.id)}"><i>${inCrew(p.id)?'✓':'+'}</i>${esc(p.name)}</button>`).join('')||`<p class="td-note">${all.length?'Niemand gefunden.':'Die Mitgliederliste ist noch nicht da. Namen kannst du unten einfach eintippen.'}</p>`;}
function crewView(){
 const n=S.crew.length,guests=S.crew.filter(p=>!p.id.startsWith('member:')),all=members(),miss=C.MIN-n,c=S.cfg;
 // Mitglieder, die nicht (mehr) in der Liste stehen, trotzdem zum Entfernen anzeigen
 const lost=S.crew.filter(p=>p.id.startsWith('member:')&&!all.some(m=>m.id===p.id));
 const opt=(k,v,t)=>`<button type="button" data-cfg="${k}" data-v="${v}" aria-pressed="${String(c[k])===String(v)}">${t}</button>`;
 return head('Team-Duell')+`<div class="td-body"><p class="td-lead">Alle an ein Board: Teams auslosen und gemeinsam auf null spielen. Anfänger und Starke werden gemischt.</p>
 <section class="td-card"><div class="td-ch"><h3>Wer ist dabei?</h3><b class="td-count">${n}</b></div>
 ${all.length>12?`<input id="td-search" type="search" placeholder="Mitglied suchen" aria-label="Mitglied suchen" autocomplete="off" value="${esc(query)}">`:''}
 <div class="td-chips td-members" id="td-members">${memberChips()}</div>
 <form class="td-guest"><input id="td-guest" maxlength="30" autocomplete="off" placeholder="Gast: Name eintippen" aria-label="Name des Gastes"><button type="submit">Dazu</button></form>
 ${guests.length+lost.length?`<div class="td-chips">${guests.concat(lost).map(p=>`<button type="button" class="td-chip on" data-out="${esc(p.id)}" aria-label="${esc(p.name)} entfernen">${esc(p.name)}<i>✕</i></button>`).join('')}</div>`:''}</section>
 <section class="td-card"><h3>Spiel</h3>
 <div class="td-opt"><span>Punkte</span><div class="td-seg">${C.STARTS.map(v=>opt('start',v,v)).join('')}</div></div>
 <div class="td-opt"><span>Best of</span><div class="td-seg">${C.BEST.map(v=>opt('bestOf',v,v)).join('')}</div></div>
 <div class="td-opt"><span>Ende</span><div class="td-seg">${opt('finish','double','Mit Doppel')}${opt('finish','straight','Egal wie')}</div></div>
 <div class="td-opt"><span>Auslosung</span><div class="td-seg">${opt('fair','true','Fair gemischt')}${opt('fair','false','Zufall')}</div></div>
 <p class="td-note">${c.fair?'Fair gemischt: Beide Teams sind nach Average möglichst gleich stark.':'Zufall: Das Los entscheidet, egal wie stark jemand ist.'}</p></section>${eveningCard()}</div>
 <footer class="td-foot"><button type="button" class="td-main" data-td="draw"${miss>0?' disabled':''}>${miss>0?`Noch ${miss} ${miss===1?'Person':'Leute'} auswählen`:'Teams auslosen'}</button></footer>`;}
function teamsView(){
 const a=C.strength(S.teams[0],S.teams.flat()),b=C.strength(S.teams[1],S.teams.flat()),share=a+b?Math.round(100*a/(a+b)):50,st=S.cfg.starter;
 const col=t=>`<section class="td-team t${t}"><h3>${TEAM[t]}</h3><ol>${S.teams[t].map((p,i)=>`<li${reveal?` class="td-in" style="animation-delay:${(i*2+t)*110}ms"`:''}><button type="button" data-swap="${t}:${i}" aria-label="${esc(p.name)} ins andere Team"><span>${esc(p.name)}</span><small>${p.avg?'Ø '+f1(p.avg):'neu'}</small><i aria-hidden="true">${t?'←':'→'}</i></button></li>`).join('')}</ol></section>`;
 return head('Die Teams','crew')+`<div class="td-body"><div class="td-teams">${col(0)}${col(1)}</div>
 ${a+b?`<div class="td-bal" aria-label="Stärke der Teams"><div><b>Ø ${f1(a)}</b><span>Stärke</span><b>Ø ${f1(b)}</b></div><i><u style="width:${share}%"></u></i></div>`:''}
 <p class="td-note">Geworfen wird in dieser Reihenfolge, immer abwechselnd Grün und Gold. Ein Tipp auf einen Namen schickt ihn ins andere Team.${S.teams[0].length!==S.teams[1].length?' Ungleiche Teams gehen auch: Im kleineren Team ist jeder öfter dran.':''}</p>
 <section class="td-card"><div class="td-opt"><span>Es beginnt</span><div class="td-seg">${[['los','Los'],['0','Grün'],['1','Gold']].map(([v,t])=>`<button type="button" data-cfg="starter" data-v="${v}" aria-pressed="${String(st)===v}">${t}</button>`).join('')}</div></div></section></div>
 <footer class="td-foot"><button type="button" class="td-sec" data-td="draw">Neu auslosen</button><button type="button" class="td-main" data-td="start">Spiel starten</button></footer>`;}
function eveningCard(){const e=evening(),t=C.table(e.games);if(!t.length)return '';
 return `<section class="td-card"><div class="td-ch"><h3>Heute Abend</h3><span>${e.games.length} ${e.games.length===1?'Spiel':'Spiele'}</span></div><ol class="td-eve">${t.slice(0,12).map((r,i)=>`<li><em>${i&&t[i-1].wins===r.wins&&t[i-1].games===r.games?'':i+1+'.'}</em><span>${esc(r.name)}</span><b>${r.wins} ${r.wins===1?'Sieg':'Siege'}</b><small>aus ${r.games}</small></li>`).join('')}</ol></section>`;}

/* Spielansicht: Gerüst bleibt stehen (die Spracheingabe hängt sich bei #td-voice ein), nur die Inhalte wechseln */
function gameShell(){root.innerHTML=`<header class="td-head td-ghead"><h2 id="td-title"></h2><button type="button" class="td-ic" data-td="close" aria-label="Schließen, das Spiel bleibt gespeichert">✕</button></header>
 <div class="td-game"><div class="td-score" id="td-score"></div><div class="td-now" id="td-now" role="status"></div><div id="td-voice"></div><div class="td-pad" id="td-pad"></div>
 <div class="td-tools"><button type="button" data-td="undo" id="td-undo">↩ Zurück</button>${window.dpCast?'<button type="button" data-td="tv">📺 Auf TV</button>':''}<button type="button" data-td="quit">Beenden</button></div></div>`;}
function gameView(){
 const g=S.game;if(!$('td-score'))gameShell();
 const sum=C.drawn(g),p=C.thrower(g),T=g.teams[g.turn],rest=T.rest-sum,next=C.thrower(g,1-g.turn);
 $('td-title').textContent=`${g.start} · Leg ${g.leg} · Best of ${g.bestOf}`;
 $('td-score').innerHTML=[0,1].map(t=>{const x=g.teams[t],on=t===g.turn;return `<section class="td-side t${t}${on?' on':''}"><h3>${TEAM[t]}</h3><strong>${on?rest:x.rest}</strong><div class="td-legs" aria-label="${x.legs} Legs gewonnen">${Array.from({length:C.need(g)},(_,i)=>`<i class="${i<x.legs?'w':''}"></i>`).join('')}<small>Ø ${f1(C.avg(x))}</small></div><p class="td-order">${x.players.map((q,i)=>`<span class="${i===x.idx?'cur':''}">${esc(q.name)}</span>`).join('')}</p></section>`;}).join('');
 // Aktuellen Werfer in langen Teams sichtbar halten
 for(const o of root.querySelectorAll('.td-order')){const c=o.querySelector('.cur');if(c)o.scrollLeft=Math.max(0,c.offsetLeft-o.offsetLeft-20);}
 let way='';try{way=window.dartCheckout?.(rest,3-g.visit.length,g.finish)||'';}catch(_){}
 const l=g.last;
 $('td-now').className='td-now t'+g.turn;
 $('td-now').innerHTML=`<div><b>${esc(p.name)}</b><span>${way?'Weg: '+esc(way):'wirft · danach '+esc(next.name)}</span></div><small>${l?esc(l.name)+'<br>'+(l.leg?'holt das Leg!':l.bust?'überworfen':l.total+' Punkte'):'Viel<br>Spaß!'}</small>`;
 const single=mode==='single';
 const keys=Array.from({length:20},(_,i)=>`<button type="button" data-hit="${i+1}">${i+1}</button>`).join('')+'<button type="button" data-hit="25" class="k-25">25</button><button type="button" data-hit="50" class="k-bull">Bull</button><button type="button" data-hit="0" class="k-miss">Fehlwurf</button>';
 $('td-pad').innerHTML=`<div class="td-seg td-mode"><button type="button" data-mode="single" aria-pressed="${single}">Einzelne Darts</button><button type="button" data-mode="manual" aria-pressed="${!single}">Ganze Aufnahme</button></div>`
 +(ask?`<div class="td-ask"><b>Checkout ${ask.n}! Mit wie vielen Darts?</b><div>${ask.list.map(n=>`<button type="button" data-darts="${n}">${n}</button>`).join('')}</div><button type="button" class="td-link" data-td="noask">Abbrechen</button></div>`
 :single?`<div class="td-slots">${[0,1,2].map(i=>{const h=g.visit[i];return `<span class="${h?(h.mult===3?'t':h.mult===2?'d':h.base?'s':'m'):''}">${h?C.label(h):'Dart '+(i+1)}</span>`;}).join('')}<b>${sum}</b></div>
  <div class="td-mult">${[[1,'Single'],[2,'Double'],[3,'Triple']].map(([m,t])=>`<button type="button" data-mult="${m}" aria-pressed="${mult===m}">${t}</button>`).join('')}</div><div class="td-keys">${keys}</div>`
 :g.visit.length?`<p class="td-note td-mid">In dieser Aufnahme sind schon einzelne Darts eingetragen. Trag sie zu Ende ein oder geh mit „Zurück“ einen Schritt zurück.</p>`
 :`<div class="td-disp" aria-live="polite">${typed||'–'}</div><div class="td-num">${[1,2,3,4,5,6,7,8,9].map(n=>`<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="del" aria-label="Löschen">⌫</button><button type="button" data-k="0">0</button><button type="button" data-k="ok" class="ok"${typed?'':' disabled'}>OK</button></div>`);
 $('td-undo').disabled=!S.hist.length;
 try{window.dpVoiceScore?.place?.();}catch(_){}
}
function endView(){
 const g=S.game,w=g.winner,rows=g.teams.flatMap((t,i)=>t.players.map(p=>({...p,t:i,a:C.avg(p)}))).sort((a,b)=>b.a-a.a),top=rows[0];
 return head('Ergebnis')+`<div class="td-body"><section class="td-win t${w}"><span>🏆</span><h3>${TEAM[w]} gewinnt</h3><p>${g.teams[w].players.map(p=>esc(p.name)).join(' · ')}</p><b>${g.teams[w].legs} : ${g.teams[1-w].legs}</b><small>Letzter Wurf: ${esc(g.last.name)} mit Checkout ${g.last.total}</small></section>
 <section class="td-card"><div class="td-ch"><h3>Wer hat was geworfen?</h3></div><table class="td-tab"><thead><tr><th>Spieler</th><th>Ø</th><th>Beste</th><th>180</th><th>Finish</th></tr></thead><tbody>${rows.map(p=>`<tr><th><i class="t${p.t}"></i>${esc(p.name)}${p===top&&p.a>0?' ⭐':''}</th><td>${p.darts?f1(p.a):'–'}</td><td>${p.best||'–'}</td><td>${p.s180||'–'}</td><td>${p.co||'–'}</td></tr>`).join('')}</tbody></table></section>
 ${eveningCard()}<div class="td-two"><button type="button" class="td-sec" data-td="undo"${S.hist.length?'':' disabled'}>↩ Vertippt</button><button type="button" class="td-sec" data-td="share">Ergebnis teilen</button></div><button type="button" class="td-link" data-td="crew">Spieler oder Einstellungen ändern</button></div>
 <footer class="td-foot"><button type="button" class="td-sec" data-td="rematch">Revanche</button><button type="button" class="td-main" data-td="redraw">Neue Teams</button></footer>`;}
let shown='';
function render(){if(!visible()){tile();return;}
 if(screen==='teams'&&!S.teams||screen==='game'&&!S.game)screen='crew';
 const now=screen==='game'&&S.game.done?'end':screen,body=root.querySelector('.td-body'),keep=shown===now&&body?body.scrollTop:0;
 root.dataset.screen=now;
 if(now==='game')gameView();
 else{const m=$('td-members'),ms=m?m.scrollTop:0;root.innerHTML=now==='crew'?crewView():now==='teams'?teamsView():endView();root.querySelector('.td-body').scrollTop=keep;if($('td-members'))$('td-members').scrollTop=ms;}
 shown=now;tile();}

/* ---------- Bedienung ---------- */
function onClick(e){
 const b=e.target.closest('button');if(!b||b.disabled||b.type==='submit')return;const d=b.dataset,g=S.game;
 if(d.member){const p=members().find(x=>x.id===d.member);if(p)toggle(p);return;}
 if(d.out){S.crew=S.crew.filter(p=>p.id!==d.out);save();render();return;}
 if(d.cfg){S.cfg[d.cfg]=d.cfg==='fair'?d.v==='true':['start','bestOf'].includes(d.cfg)?+d.v:d.v;save();render();return;}
 if(d.swap){const [t,i]=d.swap.split(':').map(Number);swap(t,i);return;}
 if(d.mode){mode=d.mode;typed='';ask=null;try{localStorage.setItem('dartpro.duel.mode',mode);}catch(_){}render();return;}
 if(d.mult){mult=+d.mult;render();return;}
 if(d.hit!=null){const n=+d.hit,h=n===50?{base:25,mult:2}:n===25||n===0?{base:n,mult:1}:{base:n,mult};act(x=>C.dart(x,h));return;}
 if(d.darts){const n=ask.n;act(x=>C.total(x,n,+d.darts));return;}
 if(d.k){if(d.k==='del')typed=typed.slice(0,-1);else if(d.k==='ok'){if(typed)enterTotal(+typed);return;}else if(typed.length<3)typed=String(+(typed+d.k));render();return;}
 switch(d.td){
  case 'close':close();break;
  case 'crew':if(g?.done)endGame();screen='crew';render();break;
  case 'draw':if(S.crew.length>=C.MIN)drawTeams();break;
  case 'start':start();break;
  case 'undo':undo();break;
  case 'noask':ask=null;typed='';render();break;
  case 'tv':try{window.dpCast.open();}catch(_){toast('Die TV-Verbindung klappt gerade nicht.');}break;
  case 'quit':if(confirm('Das Spiel wirklich beenden? Der Spielstand geht verloren.')){endGame();screen='teams';wake();render();}break;
  case 'rematch':{const st=1-g.starter;start(st);break;}
  case 'redraw':S.crew=g.teams.flatMap(t=>t.players.map(p=>({id:p.id,name:p.name,avg:p.avg})));endGame();drawTeams();break;
  case 'share':share();break;}
}
function summary(){const g=S.game,w=g.winner,n=t=>g.teams[t].players.map(p=>p.name).join(', '),top=g.teams.flatMap(t=>t.players).sort((a,b)=>C.avg(b)-C.avg(a))[0];
 return `🎯 Team-Duell ${g.start}\n🏆 ${TEAM[w]} (${n(w)}) ${g.teams[w].legs}:${g.teams[1-w].legs} ${TEAM[1-w]} (${n(1-w)})\n⭐ Bester Average: ${top.name} mit ${f1(C.avg(top))}`;}
async function share(){const t=summary();try{if(navigator.share){await navigator.share({text:t});return;}}catch(_){return;}try{await navigator.clipboard.writeText(t);toast('Ergebnis kopiert');}catch(_){prompt('Ergebnis kopieren:',t);}}
let tt=null;function toast(t){let el=$('td-toast');if(!el){el=document.createElement('div');el.id='td-toast';el.setAttribute('role','status');document.body.append(el);}el.textContent=t;el.hidden=false;clearTimeout(tt);tt=setTimeout(()=>{el.hidden=true;},2600);}

/* Bildschirm bleibt während des Spiels an – das Handy liegt meist neben dem Board. */
async function wake(){const on=visible()&&screen==='game'&&S.game&&!S.game.done&&!document.hidden;
 try{if(on&&!lock&&navigator.wakeLock){const l=await navigator.wakeLock.request('screen');if(lock){l.release();return;}lock=l;l.addEventListener('release',()=>{if(lock===l)lock=null;});}else if(!on&&lock){const l=lock;lock=null;await l.release();}}catch(_){}}
document.addEventListener('visibilitychange',wake);

function open(){ensure();if(S.game)screen='game';root.hidden=false;document.documentElement.classList.add('td-open');shown='';root.innerHTML='';render();wake();root.querySelector('button')?.focus({preventScroll:true});}
function close(){if(!root)return;if(S.game?.done){endGame();screen='crew';}root.hidden=true;root.innerHTML='';document.documentElement.classList.remove('td-open');wake();tile();}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&visible()&&!$('dp-cast-sheet'))close();});

/* ---------- Spracheingabe und TV ---------- */
const camera={
 game(){const g=S.game;return g&&!g.done&&visible()&&screen==='game'?{mode:'x01',finish:g.finish,turn:g.turn,players:g.teams.map(t=>({score:t.rest}))}:null;},
 ready:()=>!ask,
 hasDraft:()=>S.game.visit.length>0,
 complete(hits){const g=JSON.parse(JSON.stringify(S.game));for(const [i,h] of hits.entries()){C.dart(g,h);if(!g.visit.length)return i===hits.length-1;}return false;},
 submit(hits){for(const h of hits){if(!S.game||S.game.done)break;act(g=>C.dart(g,h));if(!S.game.visit.length)break;}},
 get before(){return $('td-voice');},
 scoreboard(){const g=S.game;if(!g)return null;const p=C.thrower(g),n=C.thrower(g,1-g.turn);
  return {turn:g.done?g.winner:g.turn,caption:`${g.start} · Leg ${g.leg} · Legs ${g.teams[0].legs}:${g.teams[1].legs}`,
   detail:g.done?TEAM[g.winner]+' gewinnt!':`${p.name} wirft · danach ${n.name}`,
   players:g.teams.map((t,i)=>({name:SHORT[i]+' · '+C.thrower(g,i).name,score:t.rest-(i===g.turn?C.drawn(g):0)}))};}
};

/* ---------- Einstieg auf der Startseite ---------- */
const ICON='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c0-4 2.4-6 5.5-6s5.5 2 5.5 6M15.5 14.5c3.3-.6 6 1.3 6 5"/></svg>';
function tile(){const links=document.querySelector('#view-home .home-links');if(!links)return;let b=$('td-home');
 if(!b){b=document.createElement('button');b.type='button';b.id='td-home';b.innerHTML=`<span class="club-icon" aria-hidden="true">${ICON}</span><strong>Team-Duell</strong><span></span>`;b.onclick=open;links.append(b);}
 b.lastElementChild.textContent=S.game&&!S.game.done?'Spiel läuft · weiter':'Teams auslosen & los';}
tile();setTimeout(tile,1500);
window.dpTeamDuel={open,close,camera,state:()=>S,summary};
})();

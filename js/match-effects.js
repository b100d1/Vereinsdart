/* Visual feedback only. Existing match engine owns points, legs and writes. */
(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const overlay=byId('dp-moment'),dismiss=byId('dp-dismiss-effect'),toggle=byId('dp-effects-enabled');
  const key='dartpro.matchEffects.v1';
  let timer=null,toastTimer=null,returnFocus=null,locked=[],submissionPending=false;
  try{toggle.checked=localStorage.getItem(key)!=='off';}catch(_){}
  const icons={
    leg:'<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="32" stroke="currentColor" stroke-width="2" opacity=".3"/><circle cx="40" cy="40" r="23" stroke="currentColor" stroke-width="2"/><path d="m28 40 8 8 18-19" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    match:'<svg viewBox="0 0 80 80" fill="none"><path d="M24 12h32v18c0 12-7 21-16 21s-16-9-16-21V12Z" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="3"/><path d="M24 18H13v8c0 11 7 16 16 16m27-24h11v8c0 11-7 16-16 16M40 51v13m-14 5h28M31 64h18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="m40 21 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z" fill="currentColor"/></svg>',
    maximum:'<svg viewBox="0 0 80 80" fill="none"><path d="m46 7-29 39h21l-5 27 30-40H42l4-26Z" stroke="currentColor" stroke-width="3" fill="currentColor" fill-opacity=".16" stroke-linejoin="round"/></svg>'
  };
  function hide(){
    clearTimeout(timer);timer=null;
    overlay.hidden=true;byId('dp-particles').replaceChildren();
    locked.forEach(([el,prior])=>{el.inert=prior;});locked=[];
    const target=returnFocus;returnFocus=null;
    if(target?.isConnected&&!target.closest('[inert]')&&target.getClientRects().length)target.focus({preventScroll:true});
  }
  function toast(title,detail,tone='bust'){
    clearTimeout(toastTimer);
    byId('dp-toast-title').textContent=title;byId('dp-toast-detail').textContent=detail;
    const el=byId('dp-toast');el.dataset.tone=tone;el.hidden=false;
    toastTimer=setTimeout(()=>{el.hidden=true;},2800);
  }
  function present(kind,data={},demo=false){
    const resultMoment=!demo&&['leg','match','draw'].includes(kind);
    overlay.dataset.confirm=String(resultMoment);
    overlay.querySelector('.dp-moment-hint').textContent=resultMoment?'Statistik bleibt bis zur Bestätigung geöffnet.':'Schließt automatisch · mit Esc überspringen';
    if(resultMoment&&byId('scorerOptions'))byId('scorerOptions').open=false;
    if(kind==='bust'){
      hide();toast(demo?'Vorschau · Überworfen!':'Überworfen!',demo?'Beispiel: Die Aufnahme zählt nicht.':`${data.name||'Spieler'} · Punkte bleiben unverändert.`);return;
    }
    const title={leg:'LEG GEWONNEN',match:'MATCH GEWONNEN',draw:'UNENTSCHIEDEN',maximum:'180!'}[kind];
    if(!title)return;
    if(!toggle.checked&&!demo&&!resultMoment){
      hide();toast(title,`${data.name||'Spieler'}${data.score?' · '+data.score+' Legs':''}`,'success');return;
    }
    hide();clearTimeout(toastTimer);byId('dp-toast').hidden=true;
    overlay.dataset.kind=kind;overlay.dataset.demo=String(demo);
    byId('dp-moment-kicker').textContent=demo?'VORSCHAU · KEINE SPIELWERTUNG':kind==='maximum'?'DARTPRO · MAXIMUM':'DARTPRO · MATCH MOMENT';
    byId('dp-moment-title').textContent=title;
    byId('dp-moment-name').textContent=data.name||'Spieler';
    byId('dp-moment-detail').textContent=kind==='draw'?'Gleich viele Legs. Starkes Duell!':kind==='maximum'?'Dreimal Triple 20. Volle Punktzahl!':kind==='match'?`Stark gespielt. Das Match gehört dir!${data.checkout>=100?' Finish mit '+data.checkout+' Punkten.':''}`:`${data.checkout>=100?'High Finish · '+data.checkout+' Punkte. ':'Sauber ausgecheckt. '}Auf ins nächste Leg!`;
    byId('dp-moment-icon').innerHTML=icons[kind]||icons.leg;
    const score=byId('dp-moment-score');score.hidden=!data.score||kind==='maximum';score.textContent=data.score||'';
    dismiss.textContent=demo?'Vorschau schließen':kind==='match'||kind==='draw'?'Bestätigen · Spielübersicht':'Bestätigen · Weiter';
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(!reduced){
      for(let i=0;i<(kind==='match'?34:18);i++){
        const p=document.createElement('i');
        const colors=kind==='match'?['#efc777','#fff2cd','#62d35b']:kind==='maximum'?['#a5d2df','#f4f6f8','#62d35b']:['#62d35b','#edeae6','#888581'];
        p.style.setProperty('--x',((i*37+11)%100)+'%');p.style.setProperty('--particle',colors[i%3]);
        p.style.setProperty('--time',(1.8+(i%7)*.17)+'s');p.style.setProperty('--delay',((i%5)*.09)+'s');
        p.style.setProperty('--drift',((i%2?1:-1)*(20+i%6*13))+'px');p.style.setProperty('--spin',((i%2?1:-1)*270)+'deg');byId('dp-particles').append(p);
      }
    }
    returnFocus=document.activeElement;
    [...document.body.children].filter(el=>el!==overlay&&el.id!=='dp-toast'&&!['SCRIPT','STYLE'].includes(el.tagName)).forEach(el=>{locked.push([el,el.inert]);el.inert=true;});
    overlay.hidden=false;dismiss.focus({preventScroll:true});
    if(!resultMoment)timer=setTimeout(hide,1900);
    let stats=byId('dp-result-stats');if(!stats){stats=document.createElement('div');stats.id='dp-result-stats';dismiss.before(stats);}stats.innerHTML=resultMoment&&data.stats?data.stats:'';
  }
  dismiss.addEventListener('click',hide);
  overlay.addEventListener('click',event=>{if(event.target===overlay&&overlay.dataset.confirm!=='true')hide();});
  overlay.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();if(overlay.dataset.confirm!=='true')hide();}
    if(event.key==='Tab'){event.preventDefault();dismiss.focus();}
  });
  toggle.addEventListener('change',()=>{try{localStorage.setItem(key,toggle.checked?'on':'off');}catch(_){}if(!toggle.checked)hide();});
  byId('dp-preview-effect').addEventListener('click',()=>present(byId('dp-effect-preview').value,{name:'Spieler 1',score:'3 : 1',checkout:120},true));
  window.dartVisuals={
    present, hide,
    bust(match){const turn=match?.turn===2?2:1;present('bust',{name:match?.['p'+turn]?.name});}
  };
  const oldSubmit=window.submitFinalTurnScore;
  window.submitFinalTurnScore=async function(value){
    if(submissionPending||!activeMatch||activeMatch.isFinished)return;
    const match=activeMatch,turn=match.turn===2?2:1,prefix='p'+turn;
    const before={legs:Number(match[prefix+'Legs']),total:Number(match[prefix+'TotalScore']),score:Number(match[prefix+'Score'])};
    const name=match[prefix]?.name||'Spieler';
    submissionPending=true;
    try{
      await oldSubmit(value);
      const after=activeMatch?.id===match.id?activeMatch:match;
      if(Number(after[prefix+'Legs'])>before.legs){
        present(after.isFinished?(after.p1Legs===after.p2Legs?'draw':'match'):'leg',{name:after.isFinished&&after.p1Legs===after.p2Legs?'Beide gleichauf':name,score:`${after.p1Legs} : ${after.p2Legs}`,checkout:before.score,stats:(window.dartResultStats?.(after,before.score)||'')+(after.isFinished?'<p>Beide Spieler · +40 XP und +15 Dart-Coins</p>':'')});
      }else if(Number(value)===180&&Number(after[prefix+'TotalScore'])-before.total===180){
        present('maximum',{name});
      }
    }finally{submissionPending=false;}
  };
  // Dismiss a celebration before undoing it or opening another match.
  for(const name of ['undoLastThrow','openLiveScorer']){
    const original=window[name];
    window[name]=function(...args){hide();return original.apply(this,args);};
  }
})();

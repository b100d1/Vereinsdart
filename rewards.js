(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const A = window.dartAvatar;
  // Ersatzkatalog, falls der Server (noch) keinen Katalog liefert. Maßgeblich ist immer der Server.
  const FALLBACK = [
    ['default','frame','Standard',0,1],['club','frame','Vereinsrahmen',0,2],['mint','frame','Mintlinie',30,1],
    ['retro','frame','Retro-Oche',60,1],['flood','frame','Flutlicht',100,1]
  ].map(([item,slot,label,price,level])=>({item,slot,label,price,level}));
  const TABS = [['new','✨ Neu'],['frame','🖼️ Rahmen'],['skin','🙂 Haut'],['body','🧍 Figur'],['hair','💇 Frisur'],['hat','🎩 Kopf'],['face','🕶️ Gesicht'],['top','👕 Oberteil'],['pants','👖 Hose & Rock'],['shoes','👟 Schuhe'],['extra','🍺 In der Hand'],['pet','🐶 Haustier'],['bg','🏟️ Hintergrund'],['title','🏷️ Titel'],['namecolor','🎨 Namensfarbe'],['sound','🔊 Walk-on & Einlaufmusik'],['callerline','🎙️ Caller-Spruch'],['dart','🎯 Pfeil-Design'],['cheer','🎉 Siegerjubel'],['fx180','💥 180-Effekt']];
  const REMOVABLE=['hat','face','extra','pet','bg','title','namecolor','sound','cheer','fx180','callerline','dart'];
  const WEAR=['frame','bg','title','namecolor','sound','cheer','fx180','callerline','dart'],PLAYABLE=['sound','cheer','fx180','callerline'];
  const SEASON_ICON={xmas:'🎄',karneval:'🎭',sommer:'☀️'};
  const fmtMd=md=>md?String(md%100).padStart(2,'0')+'.'+String(Math.floor(md/100)).padStart(2,'0')+'.':'';
  const VIEW = {pet:'-4 50 128 150',frame:null,skin:'0 -6 120 100',body:'8 62 104 84',hair:'8 -16 104 96',hat:'4 -18 112 100',face:'20 18 80 64',top:'6 60 108 92',pants:'18 108 84 90',shoes:'26 156 68 40',extra:'40 40 80 110'};
  const account = () => window.dartAuth?.userId;
  const member = () => isMember && account() && window.dartAuth?.playerId;
  const levelStart = level => (level-1)*(100+25*(level-2));
  function levelFor(xp) {
    let level=1;
    while(levelStart(level+1)<=xp) level++;
    return level;
  }
  let identity, data, frames={}, avatars={}, levels={}, boardState, tab='frame', selected=null, version=0, busy=false, lastRead=0, lastBoardRead=0, lastLevelRead=0, syncing=false, trial={};
  const catalog = () => (data?.catalog?.length ? data.catalog : FALLBACK);
  const KNOWN_FRAMES=['default','club','mint','wood','retro','camo','neon','checker','flood','ice','bull','gold','fire','rainbow'];
  const frameIds = () => new Set(catalog().filter(c=>c.slot==='frame').map(c=>c.item).concat(KNOWN_FRAMES));
  const home=document.createElement('button');
  home.className='btn-sm btn-secondary';home.hidden=true;
  $('homeGreeting').after(home);
  const box=document.createElement('section');
  box.className='board-section rw-panel';box.hidden=true;
  box.innerHTML='<h3>Mein Spind</h3><p class="rw-total"></p><progress aria-label="Fortschritt zum nächsten Level"></progress><p class="rw-next"></p><h4>Meine Quests</h4><p class="rw-quests"></p><p class="rw-mission"></p>'
    +'<h4>Vereinsshop</h4><p class="rw-hint">Tippe ein Teil an, um es anzuprobieren. Gekauft wird erst nach Bestätigung.</p>'
    +'<div class="rw-stage"><div class="rw-preview"><div class="rw-figure"></div><div class="rw-id"><small>Vorschau</small><strong></strong><span class="rw-ptitle"></span><span class="rw-sub"></span></div></div></div>'
    +'<p class="rw-offer" hidden></p><div class="rw-tabs" role="tablist"></div><div class="rw-items"></div>'
    +'<div class="rw-buttons"><button type="button" class="btn-sm btn-primary rw-action"></button><button type="button" class="btn-sm btn-secondary rw-play" hidden>▶ Vorführen</button><button type="button" class="btn-sm btn-secondary rw-remove" hidden>Ablegen</button><button type="button" class="btn-sm btn-secondary rw-reset" hidden>Anprobe zurücksetzen</button></div><p role="status" class="rw-status"></p>';
  $('club-profile').after(box);
  const el=selector=>box.querySelector(selector);
  const message=t=>{el('.rw-status').textContent=t;};
  home.onclick=()=>{switchView('club');box.scrollIntoView({block:'start'});};
  const mission=document.createElement('span');mission.className='rw-tv-mission';
  $('view-tv').querySelector('.club-tv-head h2').append(mission);
  const tabs=el('.rw-tabs');
  TABS.forEach(([id,label])=>{const b=document.createElement('button');b.type='button';b.className='btn-sm btn-secondary';b.textContent=label;b.dataset.tab=id;b.setAttribute('role','tab');
    b.onclick=()=>{tab=id;selected=null;message('');render();};tabs.append(b);});
  el('.rw-items').addEventListener('click',e=>{const b=e.target.closest('[data-item]');if(!b)return;selected=b.dataset.item;const c=catalog().find(x=>x.item===selected);if(c&&c.slot!=='frame')trial[c.slot]=c.item;message('');render();if(c)demo(c);});
  function demo(c){
    if(!window.dartFx)return;
    if(c.slot==='sound'||c.slot==='callerline'){window.dartFx.unlock();window.dartFx.stopMusic?.();window.dartFx.play(c.item,{max:c.slot==='sound'?8:0});}
    else if(c.slot==='cheer')window.dartFx.effect(c.item,el('.rw-preview'),{duration:3500,text:'🏆 Sieg!'});
    else if(c.slot==='fx180')window.dartFx.effect(c.item,el('.rw-preview'),{duration:3000});
  }
  el('.rw-play').onclick=()=>{const c=catalog().find(x=>x.item===(selected||equippedItem(tab)));if(c)demo(c);};
  box.addEventListener('click',e=>{const b=e.target.closest('[data-offer]');if(!b)return;const c=catalog().find(x=>x.item===b.dataset.offer);if(!c)return;tab=c.slot;selected=c.item;if(c.slot!=='frame')trial[c.slot]=c.item;render();demo(c);el('.rw-stage').scrollIntoView({block:'start',behavior:'smooth'});});
  el('.rw-reset').onclick=()=>{trial={};selected=null;message('');render();};

  // Jeder Spieler hat sofort einen Avatar: Grundlook wird aus der Spieler-ID abgeleitet, gekaufte Teile überschreiben ihn.
  const AUTO_SKIN=['skin_1','skin_2','skin_3','skin_4','skin_5'],AUTO_HAIR=['hair_short','hair_blond','hair_long','hair_curly','hair_bald','hair_grey'];
  function autoLook(id){const n=Math.abs(Number(id))||0;return {skin:AUTO_SKIN[(n*7+3)%AUTO_SKIN.length],hair:AUTO_HAIR[(n*5+1)%AUTO_HAIR.length],top:'top_club',pants:'pants_jeans',shoes:'shoes_sneaker'};}
  const validId=id=>id!==undefined&&id!==null&&id!==''&&Number.isFinite(Number(id));
  const lookFor=id=>validId(id)?{...autoLook(id),...(avatars[String(id)]||{})}:null;
  const ownLook=()=>({...autoLook(window.dartAuth?.playerId),...(data?.avatar||{})});
  const owned=c=>c.item==='default'||data.owned.includes(c.item)||(c.price===0&&(data.level||levelFor(data.xp))>=c.level);
  const dealOf=c=>(data?.deals||[]).find(d=>d.item===c.item)||(data?.offer?.item===c.item?{pct:30,price:data.offer.price,reason:'Angebot der Woche'}:null);
  const priceOf=c=>dealOf(c)?.price??c.price;
  // Varianten/Katalog-Motive: eigene Katalogdaten + was andere Spieler tragen (vom Server).
  let boardItems={};
  function meta(){const m={...boardItems};for(const c of (data?.catalog||[]))if(c.art||c.base||/^title_auto_/.test(c.item))m[c.item]={slot:c.slot,label:c.label,art:c.art,base:c.base,color:c.color};return m;}
  const visible=c=>c.available!==false||data.owned.includes(c.item);
  const equippedItem=slot=>slot==='frame'?data.equipped:(data.avatar?.[slot]||ownLook()[slot]||null);
  function thumb(c){
    if(c.slot==='frame')return `<span class="rw-swatch" data-frame="${esc(c.item)}"><span>Aa</span></span>`;
    if(c.slot==='bg')return `<span class="rw-swatch rw-bgswatch" data-bg="${esc(c.item)}"></span>`;
    if(c.slot==='title')return `<span class="rw-titlechip">${esc(c.label)}</span>`;
    if(c.slot==='namecolor')return `<span class="rw-swatch" data-nc="${esc(c.item)}"><span class="pname">Name</span></span>`;
    if(c.slot==='dart')return `<span class="rw-dartthumb">${window.dartFx?.dart?.(c.item,'rw-dartic')||'🎯'}</span>`;
    if(PLAYABLE.includes(c.slot))return `<span class="rw-icon">${window.dartFx?.ICONS[c.item]||'✨'}</span>`;
    const look={...ownLook(),[c.slot]:c.item};
    if(c.slot!=='hat'&&c.slot!=='extra')delete look.hat;
    if(c.slot==='face')delete look.extra;
    return A?A.svg(look,{view:VIEW[c.slot],items:meta()}):'';
  }
  // Startseite: eigener Avatar neben „Hallo, …!“ (Antippen öffnet den Spind)
  const homeFig=document.createElement('button');homeFig.type='button';homeFig.id='homeAvatar';homeFig.hidden=true;homeFig.setAttribute('aria-label','Mein Spind öffnen');
  $('homeMatch')?.append(homeFig);homeFig.onclick=()=>home.click();
  function renderHome(){
    const id=window.dartAuth?.playerId,ok=!!(member()&&A&&id);
    homeFig.hidden=!ok;$('homeMatch')?.classList.toggle('has-home-avatar',ok);
    if(!ok)return;
    const look={...ownLook()},key=JSON.stringify(look)+(data?.equipped||'')+Object.keys(meta()).length;
    if(homeFig.dataset.key===key)return;homeFig.dataset.key=key;
    homeFig.dataset.frame=frameIds().has(data?.equipped)?data.equipped:'default';
    window.dartFx?.decorate(homeFig,look);
    homeFig.innerHTML=A.svg(look,{items:meta(),label:'Mein Avatar'});
  }
  function render() {
    renderHome();
    const allowed=!!member();home.hidden=box.hidden=!allowed;
    if(!allowed)return;
    if(!data){home.textContent='Mein Spind';el('.rw-total').textContent='Belohnungen werden geladen …';el('.rw-action').disabled=true;return;}
    const level=data.level||levelFor(data.xp), next=levelStart(level+1),name=clubDatabase.find(p=>String(p.id)===String(window.dartAuth.playerId))?.name||'Mein Spieler';
    home.textContent='Level '+level+' · '+data.coins+' Dart-Coins · Spind öffnen';
    el('.rw-total').textContent='Level '+level+' · '+data.xp+' XP · '+data.coins+' Dart-Coins';
    el('progress').max=next-levelStart(level);el('progress').value=data.xp-levelStart(level);
    el('.rw-next').textContent='Noch '+(next-data.xp)+' XP bis Level '+(level+1);
    el('.rw-quests').textContent='Warmwerfen · '+Math.min(data.today,1)+'/1 Training heute (+15 XP, +5 Coins)  |  Dranbleiber · '+Math.min(3,data.week)+'/3 Trainingstage diese Woche (+80 XP, +30 Coins)';
    el('.rw-mission').textContent=boardState?'Mission Klein Ilsede · '+Math.min(20,boardState.count)+'/20 Aufnahmen ab 60 Punkten heute · 15 Coins für jeden Teilnehmer mit beendeter Turnierpartie.':'';
    const hasAvatars=catalog().some(c=>c.slot!=='frame');
    const anyNew=catalog().some(c=>c.isnew&&visible(c));if(tab==='new'&&!anyNew)tab='frame';
    for(const b of tabs.children){b.hidden=(b.dataset.tab!=='frame'&&!hasAvatars)||(b.dataset.tab==='new'&&!anyNew);b.setAttribute('aria-selected',String(b.dataset.tab===tab));}
    const items=catalog().filter(c=>(tab==='new'?c.isnew:c.slot===tab)&&visible(c));
    const ob=el('.rw-offer');
    const deals=data.deals||[],groups={};
    deals.forEach(d=>{const k=/^(Donnerstags|Wochenend)/.test(d.reason)?d.reason:d.reason+'|'+d.item;(groups[k]=groups[k]||[]).push(d);});
    const lines=Object.entries(groups).map(([k,list])=>{const d=list[0],c=catalog().find(x=>x.item===d.item),icon=/Tagesdeal/.test(d.reason)?'⚡':/Donnerstag/.test(d.reason)?'🍻':/Wochenend/.test(d.reason)?'🛍️':'🔥';
      if(list.length>1||/^(Donnerstags|Wochenend)/.test(d.reason))return `<span>${icon} <b>${esc(d.reason)}</b> · −${d.pct} %${/Donnerstag/.test(d.reason)?' auf alles · nur heute':' · bis Sonntag'}</span>`;
      return c?`<span>${icon} <b>${esc(d.reason)}:</b> ${esc(c.label)} für <b>${d.price}</b> statt ${c.price} Coins <button type="button" class="btn-sm btn-primary" data-offer="${esc(c.item)}">Ansehen</button></span>`:'';}).filter(Boolean);
    ob.hidden=!lines.length;ob.innerHTML=lines.join('');
    const current=selected&&items.find(c=>c.item===selected)||(tab==='new'?null:items.find(c=>c.item===equippedItem(tab)))||null;
    const slotNow=current?.slot||tab;
    // Vorschau: angezogener Look + Anprobe, Rahmen = Auswahl oder angelegt
    const previewFrame=tab==='frame'&&current?current.item:data.equipped;
    const preview=el('.rw-preview');preview.dataset.frame=frameIds().has(previewFrame)?previewFrame:'default';
    const shown={...ownLook(),...trial};
    el('.rw-figure').innerHTML=A&&hasAvatars?A.svg(shown,{label:name,items:meta()}):'';
    window.dartFx?.decorate(preview,shown);el('.rw-ptitle').innerHTML=(window.dartFx?.title(shown,'p-title')||'')+(window.dartFx?.dart?.(shown,'rw-pdart')||'');
    el('.rw-figure').hidden=!(A&&hasAvatars);
    preview.querySelector('strong').innerHTML='<span class="pname">'+esc(name)+'</span> <span class="lv-badge">Lv '+level+'</span>';
    el('.rw-items').innerHTML=items.map(c=>{
      const own=owned(c),on=equippedItem(c.slot)===c.item,locked=level<c.level,pr=priceOf(c),deal=pr!==c.price;
      const state=on?(WEAR.includes(c.slot)?'✓ Aktiv':'✓ Angezogen'):own?(c.price?'Im Spind':'Gratis'):locked?'🔒 Ab Level '+c.level:(deal?`<s>${c.price}</s> ${pr} Coins`:pr+' Coins');
      const tag=deal&&!own?`<em class="rw-tag rw-deal">−${dealOf(c).pct} %</em>`:c.isnew&&!own?'<em class="rw-tag rw-new">NEU</em>':c.season&&!own?`<em class="rw-tag">${SEASON_ICON[c.season]||'⏳'} bis ${fmtMd(c.until)}</em>`:'';
      return `<button type="button" class="rw-item${on?' is-on':''}${locked&&!own?' is-locked':''}" data-item="${esc(c.item)}" aria-pressed="${String(current?.item===c.item)}">${tag}<span class="rw-thumb">${thumb(c)}</span><b>${esc(c.label)}</b><small>${state}</small></button>`;
    }).join('');
    const action=el('.rw-action'),remove=el('.rw-remove');
    el('.rw-reset').hidden=!Object.keys(trial).length;
    if(!current){action.textContent='Teil auswählen';action.disabled=true;}
    else{
      const own=owned(current),on=equippedItem(current.slot)===current.item,locked=level<current.level,pr=priceOf(current);
      const wear=WEAR.includes(current.slot),what=wear?'Aktivieren':'Anziehen';
      el('.rw-sub').textContent=current.label+(on?' · aktiv':own?' · in deinem Spind':locked?' · ab Level '+current.level:' · '+pr+' Coins');
      action.textContent=on?(wear?'Aktiv':'Angezogen'):own?what:locked?'Ab Level '+current.level:pr+' Coins · Kaufen & '+(wear?'aktivieren':'anziehen');
      action.disabled=busy||on||(!own&&(locked||data.coins<pr));
      if(!own&&!locked&&data.coins<pr)el('.rw-sub').textContent+=' · dir fehlen '+(pr-data.coins)+' Coins';
    }
    remove.hidden=!(REMOVABLE.includes(slotNow)&&data.avatar?.[slotNow]);remove.disabled=busy;
    el('.rw-play').hidden=!(current&&PLAYABLE.includes(current.slot));
  }
  async function rpc(action,payload={}) {
    const {data:value,error}=await supabaseClient.rpc('dart_rewards_account',{action,payload});
    if(error)throw Error(error.message);return value;
  }
  function accept(value,old) {
    data=value;if(window.dartAuth?.playerId&&value)levels[String(window.dartAuth.playerId)]=value.level||levelFor(value.xp);render();
    if(old&&value.xp>old.xp){
      const level=levelFor(value.xp),delta=value.coins-old.coins;
      message('+'+(value.xp-old.xp)+' XP'+(delta>0?' · +'+delta+' Coins':'')+(level>levelFor(old.xp)?' · Level '+level+' erreicht!':''));
    }
  }
  el('.rw-action').onclick=async()=>{
    if(!member()||identity!==account()||!data||busy)return;
    const user=account(),c=catalog().find(x=>x.item===(selected||equippedItem(tab)));if(!c)return;
    const own=owned(c);
    if(!own&&!confirm(c.label+' für '+priceOf(c)+' Dart-Coins kaufen?'))return;
    busy=true;++version;render();
    try {
      let result=own?null:await rpc('buy',{item:c.item});
      result=await rpc('equip',{item:c.item});
      if(user===account()){delete trial[c.slot];accept(result);message(own?(c.slot==='frame'?'Rahmen angelegt.':c.label+' angezogen.'):c.label+' gekauft und '+(c.slot==='frame'?'angelegt.':'angezogen.'));lastBoardRead=0;boards().catch(()=>{});}
    }catch(e){if(user===account())message(e.message);}
    finally{busy=false;render();}
  };
  el('.rw-remove').onclick=async()=>{
    if(!member()||!data||busy)return;const user=account(),slot=catalog().find(x=>x.item===selected)?.slot||tab;
    busy=true;render();
    try{const result=await rpc('unequip',{slot});if(user===account()){delete trial[slot];selected=null;accept(result);message('Abgelegt.');lastBoardRead=0;boards().catch(()=>{});}}
    catch(e){if(user===account())message(e.message);}
    finally{busy=false;render();}
  };
  const prefix=user=>'dartpro.reward.receipt.'+user+'.';
  function queue(receipt) {
    if(!member()||receipt.user!==account())return false;
    try{localStorage.setItem(prefix(receipt.user)+receipt.id,JSON.stringify(receipt));}
    catch{return false;}
    lastRead=0;refresh();return true;
  }
  async function refresh(){
    const user=member()?account():null;
    if(identity!==user){identity=user;data=null;selected=null;trial={};tab='frame';lastRead=0;++version;message('');render();}
    if(!user||busy||syncing||Date.now()-lastRead<12000)return;
    const ticket=++version;syncing=true;lastRead=Date.now();
    try{
      const old=data;
      for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix(user)))){
        if(user!==account())return;
        const receipt=JSON.parse(localStorage.getItem(key));
        if(!receipt)continue;
        await rpc('training',receipt);localStorage.removeItem(key);
      }
      const value=await rpc('read');
      if(ticket===version&&user===account())accept(value,old);
    }catch(e){if(user===account()){message('Abgleich ausstehend · '+e.message);}}
    finally{syncing=false;}
  }
  function decorateScorer(match){
    if(!match)return;
    for(const i of [1,2]){
      const card=$('scard-'+i),id=match['p'+i]?.id;if(!card)continue;
      card.dataset.frame=window.dartRewards.frame(id);
      const name=$('s-name-'+i);let lv=card.querySelector('.lv-badge');
      if(!lv&&name){lv=document.createElement('span');lv.className='lv-badge';name.after(lv);}
      const level=window.dartRewards.level(id);if(lv){lv.textContent=level?'Lv '+level:'';lv.hidden=!level;}
      const full=lookFor(id);window.dartFx?.decorate(card,full);
      let tt=card.querySelector('.scard-title');const th=window.dartFx?.title(full,'scard-title')||'';
      if(th){if(!tt){lv?.insertAdjacentHTML('afterend',th);}else if(tt.outerHTML!==th)tt.outerHTML=th;}else tt?.remove();
      let fig=card.querySelector('.scard-avatar');
      const look=lookFor(id);
      if(look&&A){if(!fig){fig=document.createElement('div');fig.className='scard-avatar';fig.setAttribute('aria-hidden','true');card.append(fig);}
        const key=JSON.stringify(look)+Object.keys(boardItems).length;if(fig.dataset.look!==key){fig.dataset.look=key;fig.innerHTML=A.svg(look,{items:meta()});}}
      else fig?.remove();
    }
  }
  let boardsBusy=false;
  async function boards(){
    if(boardsBusy||Date.now()-lastBoardRead<12000)return;
    boardsBusy=true;lastBoardRead=Date.now();
    try{const {data:value,error}=await publicClient.rpc('dart_rewards_boards');if(error||!value)return;
      const reached=boardState?.day===value.day&&boardState.count<20&&value.count>=20;
      frames=value.frames||{};avatars=value.avatars||{};boardItems=value.items||{};boardState=value;
      if(activeMatch)decorateScorer(activeMatch);
      mission.textContent=(value.count>=20?'Mission geschafft':'Mission Klein Ilsede')+' · '+Math.min(value.count,20)+'/20';
      if(reached){mission.animate?.([{opacity:.3,transform:'scale(.94)'},{opacity:1,transform:'scale(1)'}],{duration:800,iterations:3});}
      if($('view-tv').style.display==='block')window.dartRenderTV?.();
      render();
    }finally{boardsBusy=false;}
  }
  let levelsBusy=false;
  async function loadLevels(force){
    if(levelsBusy||(!force&&Date.now()-lastLevelRead<60000))return;
    levelsBusy=true;lastLevelRead=Date.now();
    try{const {data:value,error}=await publicClient.rpc('dart_rewards_levels');if(error||!value)return;
      const before=JSON.stringify(levels);levels={...value};
      if(data&&window.dartAuth?.playerId)levels[String(window.dartAuth.playerId)]=data.level||levelFor(data.xp);
      if(JSON.stringify(levels)!==before){
        try{window.renderGlobalStatsTable?.();window.renderDatabaseSelection?.();window.dartRenderRanking?.();}catch(_){}
        if(activeMatch)decorateScorer(activeMatch);
        if($('view-tv').style.display==='block')window.dartRenderTV?.();
        try{if(typeof tournamentMatches!=='undefined'&&tournamentMatches.length)window.fetchMatchesFromDb?.();}catch(_){}
      }
    }finally{levelsBusy=false;}
  }
  const originalScorer=window.updateScorerUI;
  window.updateScorerUI=function(match,...rest){
    const value=originalScorer.call(this,match,...rest);
    decorateScorer(match);
    if(match&&!boardState)boards().catch(()=>{});
    return value;
  };
  function tick(){if(document.hidden)return;refresh();if(member()||activeMatch||$('view-tv').style.display==='block')boards().catch(()=>{});loadLevels().catch(()=>{});}
  window.dartRewards={
    queue,
    frame:id=>frameIds().has(frames[id])?frames[id]:'default',
    avatar:id=>A?lookFor(id):null,
    level:id=>Number(levels[String(id)])||0,
    progress:()=>{if(!data||data.xp==null)return null;const xp=Number(data.xp)||0,level=data.level||levelFor(xp),start=levelStart(level),next=levelStart(level+1);return {xp,level,into:xp-start,need:next-start,left:Math.max(0,next-xp),next:level+1};},
    badge:id=>{const l=Number(levels[String(id)])||0;return l?`<span class="lv-badge" title="Level ${l}">Lv ${l}</span>`:'';},
    figure:(id,cls='tv-avatar')=>{const look=lookFor(id);return look&&A?`<div class="${cls}" aria-hidden="true">${A.svg(look,{items:meta()})}</div>`:'';},
    label:item=>meta()[item]?.label||catalog().find(c=>c.item===item)?.label||'',
    refresh:()=>{lastRead=0;tick();}
  };
  document.addEventListener('visibilitychange',tick);window.addEventListener('online',()=>window.dartRewards.refresh());
  setInterval(tick,2500);tick();
})();

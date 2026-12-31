/* TV-Caller (0.67/0.68): Ansagen im Stil der TV-Übertragung mit einer KI-Stimme.
   0.68: Ein fertiges Sprachpaket („Tyler – Arena Announcer“, ElevenLabs) liegt der App unter /caller/tyler/ bei.
   Ein im Admin-Bereich selbst erzeugtes Paket (Supabase) hat Vorrang.
   Ein Admin erzeugt die Sprachdateien einmalig mit ElevenLabs (eigener API-Schlüssel, wird nicht gespeichert)
   und lädt sie in den Supabase-Speicher (Bucket "dart-caller"). Alle Geräte laden das Sprachpaket von dort,
   speichern es offline und spielen es mit Hallen-Hall und Publikum ab.
   Ohne Sprachpaket bleibt alles wie bisher (Handy-Stimme). */
(function(){
'use strict';
const BUCKET='dart-caller',MANIFEST='pack/manifest.json',CACHE='dartpro-caller-v1',BUNDLE='/caller/tyler/manifest.json';
const SPEAK_KEY='dartpro-speak-v1',VOICE_KEY='dartpro-caller-voice',HALL_KEY='dartpro-caller-hall',VOL_KEY='dartpro-caller-vol',MAN_KEY='dartpro-caller-manifest';
const get=k=>{try{return localStorage.getItem(k);}catch(_){return null;}},set=(k,v)=>{try{localStorage.setItem(k,v);}catch(_){}};
const IMPOSSIBLE=new Set([169,168,166,165,163,162,159]);
const client=()=>window.publicClient||(typeof publicClient!=='undefined'?publicClient:null)||window.supabaseClient||(typeof supabaseClient!=='undefined'?supabaseClient:null);
const publicUrl=path=>{const c=client();return c?c.storage.from(BUCKET).getPublicUrl(path).data.publicUrl:null;};
// Mitgeliefertes Paket liegt direkt bei der App (manifest.base), selbst erzeugte Pakete im Supabase-Speicher
const fileUrl=path=>manifest&&manifest.base?new URL(manifest.base+path,location.href).href:publicUrl(path);
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9äöüß ]/g,'').replace(/\s+/g,' ');

// ---------------- Texte ----------------
const EN1=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const EN10=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function en(n){if(n<20)return EN1[n];if(n<100)return EN10[Math.floor(n/10)]+(n%10?'-'+EN1[n%10]:'');const r=n%100;return 'one hundred'+(r?' and '+en(r):'');}
const DE1=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn'];
const DE10=['','','zwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig'];
function de(n){if(n<20)return DE1[n];if(n<100){const u=n%10;return (u?(u===1?'ein':DE1[u])+'und':'')+DE10[Math.floor(n/10)];}const r=n%100;return 'hundert'+(r?(r===1?'eins':de(r)):'');}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function scoreText(n,lang){
 if(n===0)return lang==='de'?'Kein Score!':'No score!';
 const w=cap(lang==='de'?de(n):en(n));
 if(n===180)return lang==='de'?'Hundert… und achtzig!':'One hundred… and eighty!';
 return w+(n>=100?'!':'.');
}
const FIXED={
 en:{game_on:'Game on!',game_shot:'Game shot!',game_shot_match:'Game shot, and the match!',you_require:'you require',to_throw_first:'to throw first. Game on!',leg:'and the leg!'},
 de:{game_on:'Game on!',game_shot:'Game shot!',game_shot_match:'Game shot, und das Match!',you_require:'du brauchst',to_throw_first:'beginnt. Game on!',leg:'und das Leg!'}
};
const SFX={crowd_180:{text:'Huge darts arena crowd erupts cheering and roaring after a maximum score, indoor arena, excited',sec:4},
 crowd_cheer:{text:'Darts arena crowd cheering and clapping, short burst, indoor arena',sec:2.5},
 crowd_match:{text:'Darts arena crowd celebrating a match win, loud cheering, applause and whistles, indoor arena',sec:5}};
function phraseList(lang,names){
 const list=[];for(let n=0;n<=180;n++)list.push({key:'n'+n,text:scoreText(n,lang)});
 for(const [k,t] of Object.entries(FIXED[lang]))list.push({key:k,text:t});
 (names||[]).forEach(p=>list.push({key:'name_'+p.id,text:p.name+(lang==='de'?'':',')}));
 return list;
}

// ---------------- Abspielen ----------------
let ctx=null,master=null,wet=null,manifest=null,loading=null;const buffers=new Map();
try{manifest=JSON.parse(get(MAN_KEY)||'null');}catch(_){manifest=null;}
function audio(){
 if(ctx)return ctx;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 ctx=new AC();const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3.5;comp.attack.value=.004;comp.release.value=.2;
 master=ctx.createGain();master.gain.value=Number(get(VOL_KEY)||1);master.connect(comp).connect(ctx.destination);
 // Hallen-Hall: künstliche Impulsantwort (2,4 s, stereo)
 const len=Math.floor(ctx.sampleRate*2.4),ir=ctx.createBuffer(2,len,ctx.sampleRate);
 for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,3.2)*(i<ctx.sampleRate*.012?0:1);}}
 const conv=ctx.createConvolver();conv.buffer=ir;wet=ctx.createGain();wet.gain.value=get(HALL_KEY)==='0'?0:.28;conv.connect(wet).connect(master);
 audio.send=conv;return ctx;
}
['pointerdown','keydown','touchend'].forEach(t=>addEventListener(t,()=>{const c=audio();if(c&&c.state==='suspended')c.resume();},{passive:true}));
function route(node,dry=1,send=1){const g=ctx.createGain();g.gain.value=dry;node.connect(g).connect(master);if(send){const s=ctx.createGain();s.gain.value=send;node.connect(s).connect(audio.send);}}
async function cachedFetch(url){
 let res=null;
 try{const cache=await caches.open(CACHE);res=await cache.match(url);if(!res){const r=await fetch(url,{mode:'cors'});if(!r.ok)throw Error(r.status);await cache.put(url,r.clone());res=r;}}
 catch(e){const r=await fetch(url,{mode:'cors'});if(!r.ok)throw Error('HTTP '+r.status);res=r;}
 return res.arrayBuffer();
}
async function buffer(key){
 if(buffers.has(key))return buffers.get(key);if(!manifest||!manifest.files||!manifest.files[key]||!audio())return null;
 const p=(async()=>{try{const url=fileUrl(manifest.files[key]);const data=await cachedFetch(url);return await ctx.decodeAudioData(data);}catch(e){buffers.delete(key);return null;}})();
 buffers.set(key,p);return p;
}
function useManifest(m){if(manifest?.version!==m.version){buffers.clear();try{caches.delete(CACHE);}catch(_){}}manifest=m;set(MAN_KEY,JSON.stringify(m));}
async function fetchJson(url){const r=await fetch(url,{cache:'no-store'});if(!r.ok){const e=Error('HTTP '+r.status);e.status=r.status;throw e;}return r.json();}
async function loadManifest(){
 // 1. Ein im Admin-Bereich selbst erzeugtes Paket (Supabase) hat Vorrang
 let own=false;const url=publicUrl(MANIFEST);
 if(url){try{const m=await fetchJson(url+'?t='+Date.now());if(m&&m.files){useManifest(m);own=true;}}catch(e){if(!e.status&&manifest){renderSettings();return manifest;}}}
 // 2. Sonst das mitgelieferte TV-Caller-Paket der App
 if(!own){try{const m=await fetchJson(BUNDLE);if(m&&m.files){m.base=m.base||BUNDLE.replace(/manifest\.json$/,'');useManifest(m);}}catch(e){if(e.status){manifest=null;set(MAN_KEY,'');}}}
 renderSettings();return manifest;
}
function preload(){if(!manifest||loading)return loading;loading=(async()=>{const keys=Object.keys(manifest.files);for(let i=0;i<keys.length;i+=6)await Promise.all(keys.slice(i,i+6).map(buffer));})().finally(()=>{loading=null;});return loading;}
// synthetisches Publikum als Ersatz, falls keine Publikums-Datei erzeugt wurde
function fakeCrowd(at,dur,level){const c=ctx,len=Math.floor(c.sampleRate*dur),b=c.createBuffer(2,len,c.sampleRate);
 for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let last=0;for(let i=0;i<len;i++){const t=i/len,env=Math.min(1,t*6)*Math.pow(1-t,1.4),w=Math.random()*2-1;last=last*.86+w*.14;d[i]=(last*1.8+(Math.random()<.0009?w*3:0))*env;}}
 const s=c.createBufferSource();s.buffer=b;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=1200;f.Q.value=.6;s.connect(f);route(f,level,.6);s.start(at);}
let queueEnd=0,token=0;
async function play(keys,crowd){
 const c=audio();if(!c)return false;if(c.state==='suspended')try{await c.resume();}catch(_){}
 const my=++token,bufs=await Promise.all(keys.map(k=>k&&k!=='~'?buffer(k):null));if(my!==token)return true;
 let t=Math.max(c.currentTime+.05,queueEnd>c.currentTime+3?c.currentTime+.05:queueEnd);
 const start=t;
 bufs.forEach((b,i)=>{if(keys[i]==='~'){t+=.35;return;}if(!b)return;const s=c.createBufferSource();s.buffer=b;route(s,1,1);s.start(t);t+=b.duration+(keys[i]&&keys[i].startsWith('name_')?.05:.12);});
 queueEnd=t;
 if(crowd){const cb=await buffer(crowd.key);const at=start+(crowd.delay??.25);
  if(cb){const s=c.createBufferSource();s.buffer=cb;const g=c.createGain();g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(crowd.level??.6,at+.25);s.connect(g);route(g,1,.35);s.start(at);}
  else fakeCrowd(at,crowd.sec||2.5,(crowd.level??.6)*.5);}
 return true;
}

// ---------------- Ansage-Logik ----------------
const speakOn=()=>get(SPEAK_KEY)!=='0'; /* 0.76c: Caller standardmäßig an, überall */
const voice=()=>get(VOICE_KEY)||'tv';
function nameKey(name,id){if(!manifest)return null;if(id!=null)id=String(id).replace(/^member:/,'');if(id!=null&&manifest.files['name_'+id])return 'name_'+id;const k=manifest.names&&manifest.names[norm(name)];return k&&manifest.files[k]?k:null;}
const Caller={
 get available(){return !!(manifest&&manifest.files);},
 active(){return speakOn()&&voice()==='tv'&&this.available&&!!audio();},
 manifest:()=>manifest,
 /* e: {type:'score'|'bust'|'leg'|'match'|'gameon', value, rest, name, id} */
 call(e){
  if(!this.active()||document.hidden)return false;
  const nm=nameKey(e.name,e.id),keys=[];let crowd=null;
  if(e.type==='score'){const v=Math.max(0,Math.min(180,Math.round(e.value||0)));keys.push('n'+v);
   if(v===180)crowd={key:'crowd_180',level:.75,delay:.15,sec:4};else if(v>=140)crowd={key:'crowd_cheer',level:.45,delay:.35,sec:2.2};
   const r=Math.round(e.rest||0);if(r>1&&r<=170&&!IMPOSSIBLE.has(r)){keys.push('~');if(nm)keys.push(nm);if(manifest.files['r'+r])keys.push('r'+r);else keys.push('you_require','n'+r);}}
  else if(e.type==='bust')keys.push('n0');
  else if(e.type==='leg'){keys.push(manifest.files.game_shot_leg?'game_shot_leg':'game_shot');if(nm)keys.push(nm);crowd={key:'crowd_cheer',level:.55,delay:.5,sec:2.5};}
  else if(e.type==='match'){keys.push('game_shot_match');if(nm)keys.push(nm);crowd={key:'crowd_match',level:.75,delay:.4,sec:5};}
  else if(e.type==='gameon'){if(nm){keys.push(nm,'to_throw_first');}else keys.push('game_on');}
  else return false;
  play(keys.filter(k=>k!==null),crowd);return true;
 },
 test(){const c=audio();if(c&&c.state==='suspended')c.resume();return play(['n180'],{key:'crowd_180',level:.75,delay:.15,sec:4});},
 reload:loadManifest,preload
};
window.dartCaller=Caller;
/* 0.76b: Alle übrigen Ansagen der App (Training, Kamera-Einzeldarts, Bermuda, Ein-/Ausschalten) laufen über das
   TV-Caller-Paket statt über die Roboter-Stimme des Handys. Nur wer "📱 Handy-Stimme" wählt, hört weiter die Gerätestimme. */
const WORDS={hundertachtzig:180,hundertvierzig:140,hundert:100};
function nameIn(txt){if(!manifest?.names)return null;const n=norm(txt);let best=null;for(const [k,v] of Object.entries(manifest.names)){if(manifest.files[v]&&(n===k||n.startsWith(k+' ')||n.endsWith(' '+k)||n.includes(' '+k+' ')||n.startsWith(k+','))){if(!best||k.length>best[0].length)best=[k,v];}}return best?best[1]:null;}
const has=k=>!!manifest?.files?.[k];
function num(n){n=Math.round(n);return n>=0&&n<=180&&has('n'+n)?'n'+n:null;}
function mapText(text){
 const keys=[],out=k=>{if(k&&(k==='~'||has(k)))keys.push(k);};
 for(let part of String(text||'').split(/(?<=[.!?])\s+/)){part=part.trim().replace(/^Korrektur:\s*/i,'');if(!part)continue;const low=part.toLowerCase();let m;
  if(/caller eingeschaltet|ansage ist eingeschaltet|eingeschaltet/.test(low)){out(has('w_letsplay')?'w_letsplay':'game_on');continue;}
  if((m=/^(single|double|doppel|triple|treble)\s+(\d{1,2})\.?$/i.exec(part))){const w=/^s/i.test(m[1])?'w_single':/^t/i.test(m[1])?'w_treble':'w_double';out(w);out(num(+m[2]));continue;}
  if(/^bullseye|^bull\b/i.test(part)){out(has('w_bull')?'w_bull':'n50');continue;}
  if(/^single bull/i.test(part)){out('n25');continue;}
  if(/^fehlwurf/i.test(low)){out(has('w_miss')?'w_miss':'n0');continue;}
  if(/^kein score|^überworfen/.test(low)){out('n0');continue;}
  if((m=/^checkout!?\s*(.*?)\.?$/i.exec(part))){out('game_shot');out(nameIn(m[1]));continue;}
  if(/^nicht gecheckt/.test(low)){out('n0');continue;}
  if((m=/^nächster checkout:?\s*(\d+)/i.exec(part))){const r=+m[1];if(has('r'+r))out('r'+r);else{out('you_require');out(num(r));}continue;}
  if((m=/^jetzt:?\s*(.+?)\.?$/i.exec(part))){out('~');out(nameIn(m[1]));continue;}
  if((m=/^(leg|spiel) gewonnen:\s*(.+?)\.?$/i.exec(part))){out(m[1].toLowerCase()==='leg'?(has('game_shot_leg')?'game_shot_leg':'game_shot'):'game_shot_match');out(nameIn(m[2]));continue;}
  if((m=/^(.+?) gewinnt!?$/i.exec(part))){out('game_shot_match');out(nameIn(m[1]));continue;}
  if((m=/^(.+?),\s*noch\s+(\d+)\.?$/i.exec(part))){out('~');out(nameIn(m[1]));const r=+m[2];if(has('r'+r))out('r'+r);else{out('you_require');out(num(r));}continue;}
  if((m=/^(.+?),\s*nächstes ziel\s+(.+?)\.?$/i.exec(part))){out(nameIn(m[1]));const t=m[2];const d=/^doppel\s+(\d+)/i.exec(t);if(/bull/i.test(t))out(has('w_bull')?'w_bull':'n50');else if(d){out('w_double');out(num(+d[1]));}else out(num(parseInt(t,10)));continue;}
  if((m=/^halbiert!?\s*(.*)$/i.exec(part))){out(nameIn(m[1]));out('n0');continue;}
  if((m=/^(.+?),\s*(\d+)\s*punkte?\.?$/i.exec(part))){out(nameIn(m[1]));out(num(+m[2]));continue;}
  const w=WORDS[low.replace(/[^a-zäöü]/g,'')];if(w){out(num(w));continue;}
  if((m=/^(\d{1,3})[.!]?$/.exec(part))){out(num(+m[1]));continue;}
  const nk=nameIn(part.replace(/[.!?,]+$/,''));if(nk)out(nk);
 }
 while(keys[0]==='~')keys.shift();return keys;}
Caller.mapText=mapText;
/* Einzeldart ansagen: {base,mult} → "Treble – Twenty", "Bullseye!", "Miss" */
Caller.dartKeys=h=>{const b=Number(h?.base),m=Number(h?.mult)||1;if(!b)return [has('w_miss')?'w_miss':'n0'];if(b===25)return m===2?[has('w_bull')?'w_bull':'n50']:['n25'];
 return [m===3?'w_treble':m===2?'w_double':'w_single',num(b)].filter(k=>k&&has(k));};
Caller.dart=function(h){if(!this.active()||document.hidden)return false;const k=this.dartKeys(h);if(k.length)play(k,null);return true;};
Caller.say=function(keys,crowd){if(!this.active()||document.hidden)return false;keys=keys.filter(k=>k==='~'||has(k));if(keys.length)play(keys,crowd||null);return true;};
Caller.nameKey=(name,id)=>nameKey(name,id);
if('speechSynthesis' in window){const synth=window.speechSynthesis,real=synth.speak.bind(synth);
 synth.speak=function(u){
  if(voice()!=='tv'||!Caller.available||!audio())return real(u);
  try{const keys=mapText(u&&u.text);if(keys.length){const big=keys.includes('n180')?{key:'crowd_180',level:.75,delay:.15,sec:4}:keys.includes('game_shot_match')?{key:'crowd_match',level:.75,delay:.4,sec:5}:null;play(keys,big);}}catch(_){}
  /* bewusst keine Roboter-Stimme mehr, wenn der TV-Caller aktiv ist */
 };}

// Match-Start: „Peter, to throw first. Game on!“
if(typeof window.openLiveScorer==='function'){const old=window.openLiveScorer;window.openLiveScorer=async function(id){const r=await old.apply(this,arguments);try{const m=typeof activeMatch!=='undefined'?activeMatch:null;
 if(m&&!m.isFinished&&!Number(m.p1Darts)&&!Number(m.p2Darts)){const p=m.turn===2?m.p2:m.p1;Caller.call({type:'gameon',name:p?.name,id:p?.id});}}catch(_){}return r;};}

// ---------------- Einstellungen (pro Gerät) ----------------
let box=null;
function renderSettings(){
 const panel=document.getElementById('dartNotifications');if(!panel)return;
 if(!box){box=document.createElement('div');box.className='dart-display-box dart-caller-box';panel.append(box);}
 if(!manifest){box.innerHTML='<h4>🎙️ TV-Caller</h4><p class="club-note">Noch kein Sprachpaket vorhanden – ein Admin kann es im Admin-Bereich erzeugen. Bis dahin sagt die Handy-Stimme an.</p>';return;}
 box.innerHTML=`<h4>🎙️ TV-Caller</h4>
  <label>Stimme <select data-c="voice"><option value="tv">🎙️ TV-Caller (${manifest.lang==='de'?'Deutsch':'Englisch'})</option><option value="device">📱 Handy-Stimme</option></select></label>
  <label class="chk"><input type="checkbox" data-c="hall"> Hallen-Hall</label>
  <label>Lautstärke <input type="range" min="0.2" max="1.6" step="0.1" data-c="vol"></label>
  <div class="club-actions"><button type="button" class="btn-sm btn-secondary" data-c="test">▶️ Probe: 180</button><button type="button" class="btn-sm btn-secondary" data-c="dl">⬇️ Offline speichern</button></div>
  <small data-c="msg">Ansagen laufen, wenn „Spielstände ansagen“ eingeschaltet ist.</small><small style="display:block;opacity:.6">Stimme erzeugt mit ElevenLabs</small>`;
 const q=s=>box.querySelector(`[data-c=${s}]`);
 q('voice').value=voice();q('hall').checked=get(HALL_KEY)!=='0';q('vol').value=get(VOL_KEY)||'1';
 q('voice').onchange=e=>set(VOICE_KEY,e.target.value);
 q('hall').onchange=e=>{set(HALL_KEY,e.target.checked?'1':'0');if(wet)wet.gain.value=e.target.checked?.28:0;};
 q('vol').oninput=e=>{set(VOL_KEY,e.target.value);if(master)master.gain.value=Number(e.target.value);};
 q('test').onclick=()=>Caller.test();
 q('dl').onclick=async()=>{q('msg').textContent='Lade Sprachpaket …';await preload();q('msg').textContent='✅ Sprachpaket ist offline gespeichert.';};
}

const style=document.createElement('style');style.textContent=`
#caller-admin label,.dart-caller-box label{display:block;margin:.55rem 0}
#caller-admin label.chk,.dart-caller-box label.chk{display:flex;align-items:center;gap:.5rem}
#caller-admin input[type=checkbox],.dart-caller-box input[type=checkbox]{width:20px;height:20px;min-height:0;margin:0;flex:none}
#caller-admin input[type=range],.dart-caller-box input[type=range]{width:100%}
#caller-admin select,#caller-admin input[type=password]{width:100%;margin-top:.25rem}
#caller-admin small{opacity:.75}`;document.head.append(style);
// ---------------- Admin: Sprachpaket erzeugen ----------------
const API='https://api.elevenlabs.io/v1';
const DEFAULT_VOICE='onwK4e9ZLuTAKqWW03F9';// „Daniel“ (britischer Sprecher, Standardstimme bei ElevenLabs)
function adminUI(){
 const view=document.getElementById('view-verwaltung');if(!view||document.getElementById('caller-admin'))return;
 const s=document.createElement('section');s.className='dg-card admin-section';s.id='caller-admin';
 s.innerHTML=`<h3>🎙️ TV-Caller erzeugen</h3>
 <p class="club-note">Erzeugt alle Ansagen (0–180, „You require …“, „Game shot“, Spielernamen) und Publikums-Jubel mit einer KI-Stimme von ElevenLabs und speichert sie für alle Geräte. Du brauchst ein ElevenLabs-Konto und dort einen API-Schlüssel (Profil → API Keys). Der Schlüssel wird <b>nicht</b> gespeichert und nur an ElevenLabs geschickt.</p>
 <label>API-Schlüssel <input type="password" autocomplete="off" data-a="key" placeholder="sk_…"></label>
 <div class="club-actions"><button type="button" class="btn-sm btn-secondary" data-a="voices">Stimmen laden</button></div>
 <label>Stimme <select data-a="voice"><option value="${DEFAULT_VOICE}">Daniel (britisch, empfohlen)</option></select></label>
 <label>Sprache <select data-a="lang"><option value="en">Englisch – wie im Fernsehen</option><option value="de">Deutsch</option></select></label>
 <label class="chk"><input type="checkbox" data-a="names" checked> Spielernamen ansagen (Namen aus der Spielerliste)</label>
 <label class="chk"><input type="checkbox" data-a="crowd" checked> Publikums-Jubel erzeugen</label>
 <label>Ausdruck <small>(ruhig ↔ dramatisch)</small><input type="range" min="0" max="1" step="0.05" value="0.55" data-a="style"></label>
 <p data-a="cost" class="club-note"></p>
 <div class="club-actions"><button type="button" class="btn-sm btn-secondary" data-a="sample">▶️ Probe anhören</button><button type="button" class="btn-sm btn-primary" data-a="go">🎙️ Sprachpaket erzeugen</button></div>
 <progress data-a="bar" max="1" value="0" hidden style="width:100%"></progress>
 <p data-a="msg" role="status"></p>`;
 view.append(s);
 const q=k=>s.querySelector(`[data-a=${k}]`),msg=t=>q('msg').textContent=t;
 const names=()=>q('names').checked&&(()=>{const db=typeof clubDatabase!=='undefined'?clubDatabase:window.clubDatabase;return Array.isArray(db)?db:[];})().filter(p=>p&&p.id!=null&&p.name).map(p=>({id:p.id,name:String(p.name).trim()}));
 const cost=()=>{const l=phraseList(q('lang').value,names());const chars=l.reduce((a,p)=>a+p.text.length,0);q('cost').textContent=`${l.length} Ansagen, ca. ${chars.toLocaleString('de-DE')} Zeichen${q('crowd').checked?' + 3 Publikums-Geräusche':''}. Das kostenlose ElevenLabs-Konto hat 10.000 Zeichen im Monat.`;};
 ['lang','names','crowd'].forEach(k=>q(k).addEventListener('change',cost));cost();
 const settings=()=>({stability:.32,similarity_boost:.8,style:Number(q('style').value),use_speaker_boost:true});
 async function tts(text,key){
  for(let attempt=0;attempt<5;attempt++){
   const r=await fetch(`${API}/text-to-speech/${encodeURIComponent(q('voice').value)}?output_format=mp3_44100_128`,{method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json',Accept:'audio/mpeg'},body:JSON.stringify({text,model_id:'eleven_multilingual_v2',voice_settings:settings()})});
   if(r.ok)return r.blob();
   if(r.status===429||r.status>=500){await new Promise(res=>setTimeout(res,1500*(attempt+1)));continue;}
   let detail='';try{const j=await r.json();detail=j?.detail?.message||j?.detail?.status||'';}catch(_){}
   throw Error(r.status===401?'API-Schlüssel ungültig.':r.status===402||/quota/i.test(detail)?'Zeichen-Kontingent bei ElevenLabs aufgebraucht.':'ElevenLabs-Fehler '+r.status+(detail?': '+detail:''));
  }
  throw Error('ElevenLabs ist gerade überlastet. Bitte später erneut versuchen – bereits Erzeugtes bleibt erhalten.');
 }
 async function sfx(spec,key){
  const r=await fetch(`${API}/sound-generation`,{method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json',Accept:'audio/mpeg'},body:JSON.stringify({text:spec.text,duration_seconds:spec.sec,prompt_influence:.5})});
  if(!r.ok)throw Error('Geräusch-Fehler '+r.status);return r.blob();
 }
 const keyOrAsk=()=>{const k=q('key').value.trim();if(!k){q('key').focus();msg('Bitte zuerst den API-Schlüssel eintragen.');}return k;};
 q('voices').onclick=async()=>{const key=keyOrAsk();if(!key)return;msg('Lade Stimmen …');
  try{const r=await fetch(`${API}/voices`,{headers:{'xi-api-key':key}});if(!r.ok)throw Error(r.status===401?'API-Schlüssel ungültig.':'Fehler '+r.status);const j=await r.json();
   const sel=q('voice'),cur=sel.value;sel.innerHTML='';(j.voices||[]).forEach(v=>{const l=v.labels||{};sel.add(new Option(`${v.name}${l.accent?' · '+l.accent:''}${l.gender?' · '+l.gender:''}`,v.voice_id));});
   if(![...sel.options].some(o=>o.value===cur))sel.add(new Option('Daniel (britisch, empfohlen)',DEFAULT_VOICE),0);sel.value=[...sel.options].some(o=>o.value===cur)?cur:sel.options[0].value;msg(`${sel.options.length} Stimmen geladen. Tipp: „Probe anhören“ kostet nur ca. 25 Zeichen.`);}
  catch(e){msg('❌ '+(e.message==='Failed to fetch'?'ElevenLabs nicht erreichbar (Internet prüfen).':e.message));}};
 q('sample').onclick=async()=>{const key=keyOrAsk();if(!key)return;msg('Erzeuge Probe …');
  try{const b=await tts(scoreText(180,q('lang').value),key);const c=audio();if(c.state==='suspended')await c.resume();const buf=await c.decodeAudioData(await b.arrayBuffer());const src=c.createBufferSource();src.buffer=buf;route(src,1,1);src.start();fakeCrowd(c.currentTime+.15,3.5,.35);msg('▶️ So klingt die Stimme (mit Hallen-Hall).');}
  catch(e){msg('❌ '+(e.message==='Failed to fetch'?'ElevenLabs nicht erreichbar (Internet prüfen).':e.message));}};
 q('go').onclick=async()=>{
  const key=keyOrAsk();if(!key)return;
  if(typeof isAdmin!=='undefined'&&!isAdmin){msg('Nur angemeldete Admins dürfen das Sprachpaket speichern.');return;}
  const lang=q('lang').value,ppl=names(),list=phraseList(lang,ppl),voiceId=q('voice').value;
  const sig=JSON.stringify([lang,voiceId,q('style').value]);let prog;try{prog=JSON.parse(get('dartpro-caller-progress')||'null');}catch(_){prog=null;}
  if(!prog||prog.sig!==sig)prog={sig,version:'v'+Date.now(),done:{}};
  const store=supabaseClient.storage.from(BUCKET),base='pack/'+prog.version+'/';
  const jobs=list.map(p=>({key:p.key,run:()=>tts(p.text,key)}));
  if(q('crowd').checked)for(const [k,spec] of Object.entries(SFX))jobs.push({key:k,run:()=>sfx(spec,key),optional:true});
  const bar=q('bar');bar.hidden=false;bar.max=jobs.length;let doneCount=Object.keys(prog.done).length;bar.value=doneCount;q('go').disabled=true;
  const failedOptional=[];
  try{
   let i=0;const worker=async()=>{while(i<jobs.length){const j=jobs[i++];if(prog.done[j.key])continue;
     try{const blob=await j.run();const path=base+j.key+'.mp3';const {error}=await store.upload(path,blob,{contentType:'audio/mpeg',upsert:true,cacheControl:'31536000'});if(error)throw Error('Speichern fehlgeschlagen: '+error.message);
      prog.done[j.key]=path;set('dartpro-caller-progress',JSON.stringify(prog));bar.value=++doneCount;msg(`Erzeuge … ${doneCount} von ${jobs.length}`);}
     catch(e){if(j.optional){failedOptional.push(j.key);continue;}throw e;}}};
   await Promise.all([worker(),worker()]);
   const files={},nameMap={};for(const [k,p] of Object.entries(prog.done))files[k]=p;
   ppl.forEach(p=>{if(files['name_'+p.id])nameMap[norm(p.name)]='name_'+p.id;});
   const m={version:prog.version,lang,voice:voiceId,created:new Date().toISOString(),files,names:nameMap};
   const {error}=await store.upload(MANIFEST,new Blob([JSON.stringify(m)],{type:'application/json'}),{contentType:'application/json',upsert:true,cacheControl:'0'});
   if(error)throw Error('Speichern fehlgeschlagen: '+error.message);
   set('dartpro-caller-progress','');await loadManifest();
   msg(`✅ Fertig! ${Object.keys(files).length} Ansagen gespeichert.${failedOptional.length?' (Publikums-Geräusche nicht verfügbar – es wird ein eingebauter Jubel benutzt.)':''} Alle Geräte nutzen ab jetzt den TV-Caller.`);
  }catch(e){msg('❌ '+(e.message==='Failed to fetch'?'Verbindung unterbrochen. Einfach nochmal drücken – es geht dort weiter, wo es aufgehört hat.':e.message+' – nochmal drücken setzt fort.'));}
  finally{q('go').disabled=false;}
 };
}
adminUI();renderSettings();
if(document.readyState==='complete')loadManifest();else addEventListener('load',()=>setTimeout(loadManifest,800));
// Neue Namen nachziehen: beim Öffnen des Admin-Bereichs Kosten neu berechnen
})();

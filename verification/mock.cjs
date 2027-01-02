/* Gemeinsame Test-Attrappe: kleiner Webserver, nachgestellte Supabase-Verbindung und Browserseite.
   Kein echter Server, keine echten Konten. Nutzung siehe scorer-sync.cjs und README.txt.

   const {start,player,match}=require('./mock.cjs');
   const t=await start({admin:true,players:[…],matches:[…],latency:20});
   const page=await t.open();            // oder t.open({path:'/?tv=1',viewport:{width:1920,height:1080}})
   t.errors                              // gesammelte pageerror-Meldungen
   await t.stop();
   In der Seite liegt alles unter window.__mock: db (Tabellen), calls (RPC-Aufrufe), latency (ms je Strecke),
   hold(tabelle) hält die nächste Leseantwort dieser Tabelle fest, bis release() aufgerufen wird. */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.json':'application/json','.mp3':'audio/mpeg','.svg':'image/svg+xml'};

const player=(id,name,extra={})=>({id,name,nickname:'',avatar:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',avg:0,games_played:0,games_won:0,legs_won:0,legs_lost:0,total_darts:0,total_score:0,...extra});
const match=(id,board,p1,p2,extra={})=>{const s=extra.start_score||501;return {id,board,p1_id:p1,p2_id:p2,p1Score:s,p2Score:s,p1Legs:0,p2Legs:0,p1Darts:0,p2Darts:0,p1TotalScore:0,p2TotalScore:0,turn:1,isFinished:false,revision:0,start_score:s,first_starter:1,board_started:false,live_visit:null,created_by:'test-user',...extra};};

// Läuft in der Seite und ersetzt /vendor/supabase-*.js.
function browserMock(cfg){
  const clone=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),wait=ms=>new Promise(r=>setTimeout(r,ms));
  const mock=window.__mock={db:{players:cfg.players||[],matches:cfg.matches||[],dartpro_admins:cfg.admin?[{user_id:'test-user'}]:[],...(cfg.tables||{})},calls:[],latency:cfg.latency??5,rpc:{},holds:{},listeners:[]};
  mock.hold=table=>{let release;const gate=new Promise(r=>release=r);const h={gate,release,reached:null};h.reached=new Promise(r=>h.hit=r);mock.holds[table]=h;return h;};
  const user=cfg.signedIn===false?null:{id:'test-user',email:'test@example.invalid',is_anonymous:false};
  const rows=t=>t==='dartpro_player_directory'?mock.db.players:(mock.db[t]||(mock.db[t]=[]));
  mock.notify=(table,row)=>{for(const l of mock.listeners)if(l.table===table)setTimeout(()=>l.fn({new:clone(row)}),mock.latency);};
  const same=(a,b)=>String(a)===String(b);
  function query(table){
    const q={op:'select',filters:[],orders:[],from:0,to:Infinity,one:false,body:null};
    async function run(){
      await wait(mock.latency);
      const all=rows(table),hit=r=>q.filters.every(f=>f(r));let out;
      if(q.op==='insert'||q.op==='upsert'){const add=[].concat(q.body).map(r=>({...(table==='matches'?{revision:0,start_score:Number(/_x(\d+)_/.exec(r.id)?.[1])||r.p1Score,first_starter:1,live_visit:null,created_by:'test-user'}:{}),...clone(r)}));all.push(...add);out=add;}
      else if(q.op==='update'){out=all.filter(hit);out.forEach(r=>{Object.assign(r,clone(q.body));if(table==='matches')r.revision++;});}
      else if(q.op==='delete'){out=all.filter(hit);mock.db[table]=all.filter(r=>!hit(r));}
      else{out=all.filter(hit);for(const [k,up] of [...q.orders].reverse())out=[...out].sort((a,b)=>(a[k]>b[k]?1:a[k]<b[k]?-1:0)*(up?1:-1));out=out.slice(q.from,q.to+1);}
      if(q.op!=='select')mock.notify(table,out[0]);
      const data=clone(out),h=q.op==='select'&&mock.holds[table];
      if(h){delete mock.holds[table];h.hit();await h.gate;}
      await wait(mock.latency);
      return {data:q.one?data[0]||null:data,error:null,count:data.length};
    }
    const api=new Proxy({},{get(_,key){
      if(key==='then'){const p=run();return p.then.bind(p);}
      return (...a)=>{
        if(['insert','upsert','update','delete'].includes(key)){q.op=key;q.body=a[0];}
        else if(key==='eq')q.filters.push(r=>same(r[a[0]],a[1]));
        else if(key==='neq')q.filters.push(r=>!same(r[a[0]],a[1]));
        else if(key==='in')q.filters.push(r=>a[1].some(v=>same(v,r[a[0]])));
        else if(key==='gte')q.filters.push(r=>r[a[0]]>=a[1]);
        else if(key==='lte')q.filters.push(r=>r[a[0]]<=a[1]);
        else if(key==='order')q.orders.push([a[0],a[1]?.ascending!==false]);
        else if(key==='range'){q.from=a[0];q.to=a[1];}
        else if(key==='limit')q.to=a[0]-1;
        else if(key==='single'||key==='maybeSingle')q.one=true;
        return api;
      };
    }});
    return api;
  }
  // Nur die Serverteile, die der Turnier-Scorer braucht. Weitere per mock.rpc.name=(action,p)=>… ergänzen.
  mock.rpc.dart_member=(action,p)=>{
    if(action==='profile')return {player_id:cfg.playerId??mock.db.players[0]?.id??null,name:mock.db.players[0]?.name||''};
    if(action==='bar')return {rows:clone(rows('bar_log'))};
    if(action==='unlock')return {token:'token-'+p.match_id,expires_at:new Date(Date.now()+43200000).toISOString()};
    if(action==='release')return {ok:true};
    const m=rows('matches').find(x=>x.id===p.match_id);
    if((action==='score'||action==='preview')&&(!m||m.revision!==p.revision))return {error:'Der Spielstand wurde inzwischen geändert.',conflict:true};
    if(action==='preview'){m.live_visit=clone(p.visit);mock.notify('matches',m);return {ok:true};}
    if(action==='score'){const turn=m.turn;Object.assign(m,clone(p.score));if(!(m.p1Darts+m.p2Darts))m.first_starter=m.turn;m.revision++;
      m.live_visit=p.visit?{...clone(p.visit),kind:'completed',turn,revision:m.revision,at:Date.now()}:null;mock.notify('matches',m);return {revision:m.revision};}
    return {};
  };
  function rpc(name,args){
    const go=async()=>{await wait(mock.latency);mock.calls.push({name,action:args?.action,p:clone(args?.p)});
      const data=mock.rpc[name]?clone(mock.rpc[name](args?.action,args?.p||{})):null;await wait(mock.latency);
      return mock.rpc[name]?{data,error:null}:{data:null,error:{message:'In der Attrappe nicht vorhanden: '+name,code:'PGRST202'}};};
    const api=new Proxy({},{get:(_,key)=>key==='then'?(p=>p.then.bind(p))(go()):()=>api});return api;
  }
  const channel=()=>{const c={on:(type,o,fn)=>{if(type==='postgres_changes')mock.listeners.push({table:o.table,fn});return c;},subscribe:fn=>{setTimeout(()=>fn?.('SUBSCRIBED'),0);return c;},unsubscribe:async()=>{},send:async()=>'ok',track:async()=>{},presenceState:()=>({})};return c;};
  window.supabase={createClient:()=>({from:query,rpc,channel,removeChannel:async()=>{},
    functions:{invoke:async()=>({data:null,error:{message:'Attrappe'}})},storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}}),upload:async()=>({error:{message:'Attrappe'}})})},
    auth:{getUser:async()=>({data:{user},error:user?null:{message:'nicht angemeldet'}}),getSession:async()=>({data:{session:user?{user,access_token:'x'}:null},error:null}),
      onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({error:null}),signInWithPassword:async()=>({data:{},error:{code:'invalid_credentials'}}),signUp:async()=>({data:{},error:{code:'signup_disabled'}}),resend:async()=>({error:null})}})};
}

async function start(cfg={}){
  const {chromium}=require('playwright');
  const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(req.url.split('?')[0]),file=path.join(ROOT,name==='/'?'index.html':name);
    if(/^\/vendor\/supabase-.*\.js$/.test(name)){res.writeHead(200,{'Content-Type':TYPES['.js']});return res.end(`(${browserMock})(${JSON.stringify(cfg).replace(/</g,'\\u003c')});`);}
    if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch(),errors=[];
  return {base,browser,errors,
    async open({path:url='/',viewport={width:390,height:844},scale=1,storage={}}={}){
      const context=await browser.newContext({viewport,deviceScaleFactor:scale,serviceWorkers:'block',locale:'de-DE'});
      await context.route(u=>u.origin!==base,r=>r.abort());
      await context.addInitScript(s=>{for(const k in s)if(localStorage.getItem(k)===null)localStorage.setItem(k,s[k]);},storage);
      const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
      page.dialogs=[];page.on('dialog',d=>{page.dialogs.push(d.message());d.accept(d.defaultValue()).catch(()=>{});});
      await page.goto(base+url);await page.waitForTimeout(1200);return page;
    },
    async stop(){await browser.close();await new Promise(r=>server.close(r));}};
}
module.exports={start,player,match};

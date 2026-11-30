/* Supabase Broadcast exchanges connection metadata. WebRTC carries the live video. */
(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const tv=byId('view-tv');
  const control=document.createElement('details');
  control.className='phone-tv-control';
  control.open=true;
  control.innerHTML='<summary>Boardkamera verbinden</summary><form><label>Kameracode vom Handy <input autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" required></label><button type="submit" class="btn-sm btn-primary">Verbinden</button><button type="button" class="btn-sm btn-secondary" disabled>Trennen</button></form><small role="status"></small>';
  byId('club-tv-status').before(control);
  const input=control.querySelector('input'), status=control.querySelector('small');
  const disconnectButton=control.querySelector('button[type=button]');
  const feed=document.createElement('figure');
  feed.className='phone-tv-feed';
  feed.hidden=true;
  feed.innerHTML='<video autoplay muted playsinline></video><figcaption>Board 1 · Livekamera</figcaption>';
  byId('club-tv-boards').before(feed);
  const video=feed.querySelector('video');
  let source=null, viewer=null, viewerCode='', checkAfter=0;

  function code() {
    const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>chars[n&31]).join('');
  }

  function displayCode(value) {return value.match(/.{4}/g).join('-');}

  function relay(key, receive, ready) {
    // The random topic is shared only with the chosen TV. No SDP is persisted by the app.
    const channel=publicClient.channel('dartpro-phone-tv-'+key,{config:{broadcast:{ack:false,self:false}}});
    let subscribed=false;
    channel.on('broadcast',{event:'signal'}, ({payload})=>receive(payload)).subscribe(state=>{
      subscribed=state==='SUBSCRIBED';
      ready(state);
    });
    return {
      send(message) {if(subscribed) channel.send({type:'broadcast',event:'signal',payload:message}).catch(()=>{});},
      close() {subscribed=false; publicClient.removeChannel(channel).catch(()=>{});}
    };
  }

  function peer() {
    // ICE can use the local network or discover a direct route through STUN.
    return new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  }

  function gathered(pc) {
    if (pc.iceGatheringState==='complete') return Promise.resolve();
    return new Promise(resolve=>{
      const done=()=>{
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange',changed);
        resolve();
      };
      const changed=()=>{if(pc.iceGatheringState==='complete') done();};
      const timer=setTimeout(done,3600);
      pc.addEventListener('icegatheringstatechange',changed);
    });
  }

  function stop() {
    if (!source) return;
    const s=source;
    source=null;
    s.signal.send({kind:'off',sender:s.id,receiver:s.receiver});
    s.connection?.close();
    s.signal.close();
  }

  function share(stream, notify, board=1) {
    if (typeof RTCPeerConnection!=='function') throw Error('Dieser Browser unterstützt kein Livevideo.');
    stop();
    const s={id:code(),key:code(),connection:null,receiver:null,lastSeen:0,offering:false};
    source=s;
    s.signal=relay(s.key,async msg=>{
      if (source!==s || !msg || !/^[A-Z2-9]{16}$/.test(msg.sender||'')) return;
      if (msg.kind==='watch') {
        const now=Date.now();
        if (s.receiver && s.receiver!==msg.sender && now-s.lastSeen<20000) return;
        s.lastSeen=now;
        if (s.offering) return;
        if (s.receiver===msg.sender && s.connection?.connectionState==='connected') return;
        s.receiver=msg.sender;
        s.connection?.close();
        s.connection=null;
        s.offering=true;
        try {
          const connection=peer();
          s.connection=connection;
          for (const track of stream.getVideoTracks()) connection.addTrack(track,stream);
          connection.onconnectionstatechange=()=>{
            if (source!==s || s.connection!==connection) return;
            if (connection.connectionState==='connected') notify('TV verbunden.');
            if (connection.connectionState==='failed') notify('TV-Verbindung getrennt. Neuer Versuch läuft.');
          };
          await connection.setLocalDescription(await connection.createOffer());
          await gathered(connection);
          if(source===s && s.connection===connection) s.signal.send({kind:'offer',sender:s.id,receiver:s.receiver,board,sdp:connection.localDescription.sdp});
        } catch (_) {
          if (source===s) notify('Livevideo konnte nicht verbunden werden.');
        } finally {s.offering=false;}
      } else if (msg.kind==='answer' && msg.sender===s.receiver && msg.receiver===s.id &&
                 s.connection?.signalingState==='have-local-offer' && typeof msg.sdp==='string' && msg.sdp.length<16000) {
        try {await s.connection.setRemoteDescription({type:'answer',sdp:msg.sdp});} catch (_) {}
      } else if (msg.kind==='leave' && msg.sender===s.receiver && msg.receiver===s.id) {
        s.connection?.close();
        s.connection=null;
        s.receiver=null;
        notify('Bereit zum Verbinden.');
      }
    },state=>{
      if(source!==s) return;
      notify(state==='SUBSCRIBED'?'Bereit zum Verbinden.':'TV-Verbindung wird aufgebaut. Bei Bedarf WLAN prüfen.');
    });
    return displayCode(s.key);
  }

  function disconnect() {
    if (!viewer) return;
    const v=viewer;
    viewer=null;
    v.signal.send({kind:'leave',sender:v.id,receiver:v.sender});
    v.connection?.close();
    v.signal.close();
    video.srcObject=null;
    feed.hidden=true;
  }

  function watch(key) {
    if (typeof RTCPeerConnection!=='function') {
      status.textContent='Dieser TV-Browser unterstützt kein Livevideo.';
      return;
    }
    disconnect();
    status.textContent='Warte auf die Handykamera …';
    const v={id:code(),connection:null,sender:null,answering:false,lastAsk:Date.now()};
    viewer=v;
    const request=()=>{v.lastAsk=Date.now();v.signal.send({kind:'watch',sender:v.id});};
    v.request=request;
    v.signal=relay(key,async msg=>{
      if (viewer!==v || !msg || msg.receiver!==v.id || !/^[A-Z2-9]{16}$/.test(msg.sender||'')) return;
      if (msg.kind==='off' && msg.sender===v.sender) {
        v.connection?.close();
        v.connection=null;
        video.srcObject=null;
        status.textContent='Kamera wurde beendet.';
      } else if (msg.kind==='offer' && !v.answering && typeof msg.sdp==='string' && msg.sdp.length<16000) {
        v.answering=true;
        v.sender=msg.sender;
        v.board=Number.isSafeInteger(msg.board)&&msg.board>0?msg.board:1;
        feed.querySelector('figcaption').textContent='Board '+v.board+' · Livekamera';
        v.connection?.close();
        v.connection=null;
        video.srcObject=null;
        try {
          const connection=peer();
          v.connection=connection;
          connection.ontrack=({track})=>{
            if (viewer!==v || v.connection!==connection) return;
            video.srcObject=new MediaStream([track]);
            video.play().catch(()=>{});
          };
          connection.onconnectionstatechange=()=>{
            if (viewer!==v || v.connection!==connection) return;
            status.textContent=connection.connectionState==='connected'?'Board '+v.board+' live verbunden.':'Warte auf die Handykamera …';
            if (connection.connectionState==='failed') video.srcObject=null;
          };
          await connection.setRemoteDescription({type:'offer',sdp:msg.sdp});
          await connection.setLocalDescription(await connection.createAnswer());
          await gathered(connection);
          if(viewer===v && v.connection===connection) v.signal.send({kind:'answer',sender:v.id,receiver:v.sender,sdp:connection.localDescription.sdp});
        } catch (_) {
          if(viewer===v) status.textContent='Verbindung wird erneut versucht.';
        } finally {v.answering=false;}
      }
    },state=>{
      if(viewer!==v) return;
      if(state==='SUBSCRIBED') request();
      else if(state==='CHANNEL_ERROR'||state==='TIMED_OUT') status.textContent='TV-Verbindung fehlgeschlagen. WLAN und Kameracode prüfen.';
    });
  }

  control.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const key=input.value.toUpperCase().replace(/[\s-]/g,'');
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(key)) {
      status.textContent='Bitte den vollständigen Kameracode vom Handy eingeben.';
      return;
    }
    viewerCode=key;
    checkAfter=0;
    watch(key);
    disconnectButton.disabled=!viewer;
  };
  disconnectButton.onclick=()=>{
    viewerCode='';
    input.value='';
    disconnect();
    disconnectButton.disabled=true;
    status.textContent='';
  };
  setInterval(()=>{
    const selected=byId('club-tv-selection').value;
    const visible=tv.style.display==='block' && !byId('club-tv-boards').hidden;
    if (!visible) {
      disconnect();
      return;
    }
    if (viewerCode && !viewer && Date.now()>=checkAfter) {
      checkAfter=Date.now()+10000;
      watch(viewerCode);
    }
    const connected=viewer?.connection?.connectionState==='connected';
    feed.hidden=!(connected && video.srcObject && (selected==='all'||Number(selected)===viewer.board));
    if (viewer && Date.now()-viewer.lastAsk>(connected?12000:10000) && !viewer.answering) viewer.request();
  },500);
  setInterval(()=>{
    const s=source;
    if (!s?.receiver || Date.now()-s.lastSeen<30000) return;
    s.connection?.close();
    s.connection=null;
    s.receiver=null;
  },10000);
  window.addEventListener('pagehide',()=>{stop();disconnect();});
  window.dartPhoneTV={share,stop};
  if (new URLSearchParams(location.search).get('tv')==='1') {
    window.addEventListener('load',()=>switchView('tv'),{once:true});
  }
})();

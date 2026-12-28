(() => {
  'use strict';
  const synth=window.speechSynthesis;
  const supported=!!synth && typeof window.SpeechSynthesisUtterance==='function';
  let enabled=false;
  try { enabled=localStorage.getItem('dartpro.camera.caller')!=='off'; } catch (_) {}
  function cancel(){if(supported)synth.cancel();}
  function say(text){
    if(!supported||!enabled||document.hidden)return;
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang='de-DE';utterance.rate=1;
    const voice=synth.getVoices().find(v=>/^de[-_]/i.test(v.lang));
    if(voice)utterance.voice=voice;
    synth.speak(utterance);
  }
  window.dartCameraCaller={
    supported,get enabled(){return supported&&enabled;},cancel,
    toggle(){enabled=!enabled;try{localStorage.setItem('dartpro.camera.caller',enabled?'on':'off');}catch(_){}cancel();if(enabled)say('Caller eingeschaltet');},
    hit(label,correction=false){
      let text=label==='MISS'?'Fehlwurf':label==='BULL'?'Bullseye':label==='25'?'Single Bull':null;
      const match=/^([SDT])(\d+)$/.exec(label);
      if(match)text=({'S':'Single','D':'Double','T':'Triple'})[match[1]]+' '+match[2];
      if(text){if(correction)cancel();say((correction?'Korrektur: ':'')+text);}
    }
  };
})();

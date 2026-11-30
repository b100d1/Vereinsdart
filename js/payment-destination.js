/* Shared payment destination; database policies restrict edits to approved admins. */
(function(){
'use strict';
const $=id=>document.getElementById(id),form=$('paypalSettings'),input=$('paypalLink'),status=$('paypalSettingsStatus');
let dirty=false,saving=false,reading=false,revision=0;
const state=window.dartPayPal={url:null};
function normalize(value){
 const u=new URL(value.trim());
 if(u.protocol!=='https:'||!['paypal.me','www.paypal.me'].includes(u.hostname)||u.port||u.username||u.password||u.search||u.hash||!/^\/[A-Za-z0-9]+\/?$/.test(u.pathname))throw Error('Bitte einen gültigen PayPal.Me-Profillink ohne Betrag eingeben.');
 return 'https://www.paypal.me/'+u.pathname.split('/')[1];
}
function sync(){
 form.hidden=!isAdmin;
 if(!dirty)input.value=state.url||'';
 $('paypalSave').disabled=!isAdmin||saving||!state.url;
 document.querySelectorAll('[data-paypal-cents]').forEach(b=>{b.disabled=!state.url;b.onclick=()=>{
  if(!isMember||!state.url)return;
  const n=Number(b.dataset.paypalCents);if(!Number.isSafeInteger(n)||n<=0)return;
  window.open(state.url+'/'+(n/100).toFixed(2)+'EUR','_blank','noopener,noreferrer');
 };});
}
async function refresh(){
 if(reading||saving||document.hidden)return;reading=true;const version=revision;
 try{const {data,error}=await publicClient.from('dartpro_payment_settings').select('paypal_url').eq('id',1).single();if(error)throw error;
 if(version!==revision)return;state.url=normalize(data.paypal_url);if(!dirty)status.textContent='Aktueller Empfänger: '+state.url;sync();
 }catch(e){if(version===revision){state.url=null;status.textContent='PayPal-Link konnte nicht geladen werden. Bitte Verbindung prüfen.';sync();}}finally{reading=false;}
}
input.addEventListener('input',()=>{dirty=true;});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!isAdmin||saving)return;
 let url;try{url=normalize(input.value);}catch(e){status.textContent=e.message;return;}
 saving=true;revision++;sync();status.textContent='Wird gespeichert …';
 try{const {data,error}=await supabaseClient.from('dartpro_payment_settings').update({paypal_url:url}).eq('id',1).eq('paypal_url',state.url).select('paypal_url');
 if(error)throw error;if(data?.length!==1)throw Error('Keine Änderung gespeichert. Bitte aktuellen Link neu laden und Admin-Anmeldung prüfen.');
 state.url=normalize(data[0].paypal_url);dirty=false;status.textContent='Gespeichert für alle Geräte: '+state.url;
 }catch(e){status.textContent='Speichern fehlgeschlagen: '+e.message;}finally{saving=false;sync();}
});
const oldRender=window.renderBarInterface;
window.renderBarInterface=function(){oldRender();if(!isAdmin){dirty=false;input.value='';}sync();};
setInterval(refresh,5000);window.addEventListener('online',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
refresh();sync();
})();

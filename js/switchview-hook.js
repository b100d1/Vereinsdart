(function(){
const original=window.switchView;
window.switchView=function(phase){const result=original(phase);if(phase==='admin')fetchRegisteredDirectory();return result;};
setInterval(()=>{if(!document.hidden&&navigator.onLine&&document.getElementById('view-admin').style.display!=='none')fetchRegisteredDirectory();},10000);
})();

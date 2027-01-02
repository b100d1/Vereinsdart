/* Turnier-Scorer: Der Spielstand darf nie von selbst zurückspringen. Läuft im Browser mit der Attrappe aus mock.cjs. */
'use strict';
const assert=require('assert/strict'),{start,player,match}=require('./mock.cjs');
const A='m_b1_1_1_bo3',B='m_b2_1_2_bo1';
const config={admin:true,players:[player(1,'Anna <b>&'),player(2,'Bernd'),player(3,'Cleo'),player(4,'Dora')],
  matches:[match(A,1,1,2),match(B,2,3,4,{start_score:701})]};
// Gespeicherter Stand, offenes Spiel und Karten auf dem Bildschirm
const view=(p,id)=>p.evaluate(id=>{const f=m=>m&&[m.p1Score,m.p2Score,m.turn,m.revision].join(),t=id=>document.getElementById(id).textContent;
  return {db:f(__mock.db.matches.find(m=>m.id===id)),open:f(activeMatch),list:f(tournamentMatches.find(m=>m.id===id)),cards:t('s-points-1')+':'+t('s-points-2')};},id);
const shows=(s,a,b,turn,rev)=>{const x=[a,b,turn,rev].join();assert.deepEqual(s,{db:x,open:x,list:x,cards:a+':'+b});};
const open=(p,id)=>p.evaluate(id=>openLiveScorer(id),id);
const visit=(p,v)=>p.evaluate(async v=>{await submitFinalTurnScore(v);dartVisuals.hide();},v);
// Hintergrund-Abfrage starten und ihre (alte) Antwort zurückhalten
const oldRead=async p=>{await p.evaluate(async()=>{window.held=__mock.hold('matches');window.read=fetchMatchesFromDb();await held.reached;});};
const arrive=p=>p.evaluate(async()=>{held.release();await read;});

const tests={
  'alte Antwort nach dem Speichern':async p=>{
    await open(p,A);await oldRead(p);await visit(p,60);await arrive(p);
    shows(await view(p,A),441,501,2,1);await visit(p,45);shows(await view(p,A),441,456,1,2);
    assert.deepEqual(p.dialogs,[]);
  },
  'alte Antwort landet sofort im offenen Spiel':async p=>{
    await open(p,A);
    await p.evaluate(async()=>{window.held=__mock.hold('matches');await held.reached;}); // Abfrage der App selbst
    await visit(p,60);await p.evaluate(()=>held.release());await p.waitForTimeout(150);
    shows(await view(p,A),441,501,2,1);await visit(p,45);shows(await view(p,A),441,456,1,2);
    assert.deepEqual(p.dialogs,[]);
  },
  'alte Antwort während des Speicherns':async p=>{
    await open(p,A);await oldRead(p);
    await p.evaluate(async()=>{const s=submitFinalTurnScore(60);held.release();await read;await s;});
    shows(await view(p,A),441,501,2,1);
  },
  'neuer Stand von einem anderen Gerät kommt weiter an':async p=>{
    await open(p,A);await visit(p,60);
    await p.evaluate(async id=>{const m=__mock.db.matches.find(m=>m.id===id);Object.assign(m,{p2Score:401,p2Darts:3,p2TotalScore:100,turn:1,revision:2});__mock.notify('matches',m);await new Promise(r=>setTimeout(r,500));},A);
    shows(await view(p,A),441,401,1,2);
  },
  '701: beide stehen auf 501':async p=>{
    await open(p,B);for(const v of [100,100,100,100])await visit(p,v);
    shows(await view(p,B),501,501,1,4);
  },
  'beendetes Spiel bleibt beendet':async p=>{
    await p.evaluate(id=>{Object.assign(__mock.db.matches.find(m=>m.id===id),{p1Score:40,p1Darts:15,p1TotalScore:661});return fetchMatchesFromDb();},B);
    await open(p,B);await oldRead(p);
    await p.evaluate(async()=>{dartVisit={score:40,darts:1,double:true};const s=submitFinalTurnScore(40);await new Promise(r=>setTimeout(r,60));held.release();await read;await s;});
    const r=await p.evaluate(id=>[__mock.db.matches.find(m=>m.id===id).isFinished,tournamentMatches.find(m=>m.id===id).isFinished,activeMatch],B);
    assert.deepEqual(r,[true,true,null]);
  }
};
(async()=>{
  const t=await start(config);let failed=0;
  try{await Promise.all(Object.entries(tests).map(async([name,run])=>{
    const page=await t.open();
    try{await run(page);console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+e.message.split('\n').slice(0,14).join('\n  '));}
  }));if(t.errors.length){failed++;console.log('FAIL Seitenfehler',t.errors);}}finally{await t.stop();}
  console.log(failed?failed+' Scorer-Tests fehlgeschlagen':Object.keys(tests).length+' Scorer-Tests bestanden');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

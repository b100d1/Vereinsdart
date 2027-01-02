/* Checkout-Quiz: Rechenlogik (immer) und einmal komplett im Browser (mit mock.cjs, braucht Playwright).
   node verification/checkout-quiz.cjs            alles
   node verification/checkout-quiz.cjs --logik    nur die Rechenlogik */
'use strict';
const assert=require('assert/strict'),path=require('path'),fs=require('fs');
global.window=globalThis;
new Function(fs.readFileSync(path.join(__dirname,'../js/checkout.js'),'utf8'))();
const C=require('../js/checkout-quiz-core.js'),way=r=>window.dartCheckout(r),judge=(r,w,h)=>C.judge(r,w===null?null:C.parse(w),way(r),h);
const logic={
 'Die sieben Zahlen ohne Checkout':()=>{assert.deepEqual(C.NOT,[159,162,163,165,166,168,169]);assert.equal(C.YES.length,162);assert.equal(C.can(171),false);assert.equal(C.can(1),false);},
 'Empfohlener Weg stimmt für jede Zahl':()=>{for(const r of C.YES){const b=C.bestWay(r,way(r));assert.ok(C.valid(r,b),r+': '+C.text(b));assert.equal(judge(r,C.text(b)).grade,2,'Zahl '+r);assert.ok(C.quality(r,b)>=.6,r+' '+C.text(b));}},
 'Der Weg aus der App ist nie falsch':()=>{for(const r of C.YES)assert.equal(judge(r,way(r)).grade,2,r+' '+way(r));},
 'Jeder gültige Weg gilt, alles andere nicht':()=>{for(const r of [40,57,81,101,122,170])for(const a of C.ALL)for(const b of [null,...C.ALL]){const w=b?[a,b]:[a],sum=w.reduce((s,h)=>s+C.val(h),0),ok=sum===r&&w[w.length-1].mult===2;assert.equal(C.valid(r,w),ok);if(ok)assert.ok(C.judge(r,w,way(r)).grade>0);else assert.equal(C.judge(r,w,way(r)).grade,0);}},
 'Gleich gute Wege sind grün':()=>{for(const [r,w] of [[56,'20 · D18'],[81,'T15 · D18'],[61,'25 · D18'],[110,'T20 · 10 · D20']])assert.equal(judge(r,w).grade,2,r+' '+w);},
 'Umständliche Wege sind gelb':()=>{for(const [r,w,why] of [[32,'16 · D8','longer'],[40,'8 · D16','longer'],[60,'10 · BULL','bull'],[57,'19 · D19','odd']]){const j=judge(r,w);assert.deepEqual([j.grade,j.why],[1,why],r+' '+w);}},
 'Gründe bei Fehlern':()=>{for(const [r,w,why] of [[40,'T20','bust'],[20,'19','one'],[60,'T20','nodouble'],[100,'1 · 1 · 1','short'],[170,null,'possible'],[169,'T20 · T20 · 1','trapmiss'],[169,'T20 · T20 · T20','trapmiss']]){const j=judge(r,w);assert.deepEqual([j.grade,j.why],[0,why],r+' '+w);}assert.equal(judge(169,null).grade,2);},
 'Mit Tipp höchstens gelb':()=>{assert.equal(judge(40,'D20',true).grade,1);assert.equal(judge(169,null,true).grade,1);assert.equal(judge(40,'D19',true).grade,0);},
 'Runde des Tages: gleich für alle, aufsteigend, ohne Doppelte':()=>{const seen=new Set();let traps=0;for(let i=0;i<400;i++){const d=new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),q=C.daily(d);assert.deepEqual(q,C.daily(d));assert.equal(new Set(q).size,10);assert.deepEqual(q,[...q].sort((a,b)=>a-b));assert.equal(q.filter(x=>x<=40).length,3);assert.equal(q.filter(x=>x>40&&x<81).length,3);const t=q.filter(x=>C.NOT.includes(x)).length;assert.ok(t<2);traps+=t;seen.add(q.join());}assert.ok(seen.size>395);assert.ok(traps>140&&traps<260,String(traps));},
 'Üben bleibt im Bereich, Fehler kommen wieder':()=>{for(const l of ['easy','mid','hard'])for(let i=0;i<50;i++){const q=C.practice(l),[a,b]=C.LEVELS[l];assert.equal(q.length,10);assert.equal(new Set(q).size,10);assert.ok(q.every(x=>x>=a&&x<=b));}
  assert.deepEqual(C.repeat({}),[]);assert.deepEqual(C.repeat({40:0,50:2,60:1}).sort(),[40,60]);},
 'Serie':()=>{let s=C.streak(null,'2026-12-30');s=C.streak(s,'2026-12-31');s=C.streak(s,'2027-01-01');assert.equal(s.n,3);assert.equal(C.streak(s,'2027-01-01'),s);s=C.streak(s,'2027-01-03');assert.deepEqual([s.n,s.best],[1,3]);assert.equal(C.dayBefore('2027-03-01'),'2027-02-28');},
 'Punkte und Rückfall':()=>{assert.equal(C.points([{g:2},{g:1},{g:0}]),5);assert.deepEqual(C.fallback(81,C.parse('T19 · D12')),{single:19,rest:62,can:true});assert.equal(C.fallback(40,C.parse('D20')),null);}
};
const KEY='dartpro.coquiz.v1';
const tap=async(p,h)=>{const b=await p.locator('.cq-stage svg').boundingBox(),[x,y]=await p.evaluate(([n,m])=>{const C=dartQuizCore;if(n===25)return m===2?[0,0]:[17,0];const r=m===3?56:m===2?91:73,a=C.BOARD.indexOf(n)*18*Math.PI/180;return [r*Math.sin(a),-r*Math.cos(a)];},[h.base,h.mult]);const k=Math.min(b.width,b.height)/238;await p.mouse.click(b.x+b.width/2+x*k,b.y+b.height/2+y*k);};
const rest=p=>p.evaluate(()=>{const s=dpCheckoutQuiz.state().runs,r=s.daily&&document.querySelector('#cq-app h2').textContent==='Runde des Tages'?s.daily:s.practice;return r.q[r.a.length];});
const solve=async p=>{const r=await rest(p),b=C.bestWay(r,way(r));if(!b.length)await p.click('[data-cq=no]');for(const h of b)await tap(p,h);return r;};
const fits=p=>p.evaluate(()=>{const a=document.getElementById('cq-app'),out=[...a.querySelectorAll('button,p,h2,h3,strong,small,b')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1||(!e.closest('.cq-body')&&(r.bottom>innerHeight+1||r.top<-1)));}).map(e=>e.className+':'+e.textContent.slice(0,30));
 for(const f of a.querySelectorAll('.cq-foot,.cq-slots span'))if(f.scrollHeight>f.clientHeight+1)out.push('läuft über: '+f.textContent.slice(0,60));return out;});
const browser={
 'Runde des Tages durchspielen, neu laden, teilen':async p=>{
  await p.evaluate(()=>{navigator.share=async d=>{window.shared=d.text;};});
  await p.click('#cq-home');assert.deepEqual(await fits(p),[]);await p.click('[data-cq=daily]');
  for(let i=0;i<10;i++){assert.deepEqual(await fits(p),[]);await solve(p);assert.ok(await p.locator('.cq-fb.g2').count(),'Zahl '+i);assert.deepEqual(await fits(p),[]);
   if(i===4){await p.reload();await p.waitForTimeout(900);await p.click('#cq-home');assert.match(await p.locator('[data-cq=daily]').innerText(),/Zahl 6/i);await p.click('[data-cq=daily]');}else await p.click('#cq-next');}
  assert.match(await p.locator('.cq-win').innerText(),/30\s*von 30/);await p.evaluate(()=>{navigator.share=async d=>{window.shared=d.text;};});await p.click('[data-cq=share]');
  const t=await p.evaluate(()=>shared);assert.match(t,/30 von 30/);assert.equal((t.match(/🟩/gu)||[]).length,10);
  await p.click('[data-cq=close]');assert.match(await p.locator('#cq-home').innerText(),/Heute 30 von 30/);
  await p.click('#cq-home');await p.click('[data-cq=daily]');assert.match(await p.locator('.cq-win').innerText(),/30/); // kein zweiter Versuch
 },
 'Tipp, Zurück, überworfen, Geht nicht, Fehler wiederholen':async p=>{
  await p.evaluate(()=>{dartQuizCore.practice=()=>[40,57,32,100,169,170,20];dpCheckoutQuiz.open();});await p.click('[data-level=easy]');
  await tap(p,{base:20,mult:1});assert.equal(await p.locator('.cq-rest strong').innerText(),'20');await p.click('[data-cq=undo]');assert.equal(await p.locator('.cq-rest strong').innerText(),'40');
  await p.click('[data-cq=hint]');assert.match(await p.locator('.cq-help').innerText(),/D20/);await tap(p,{base:20,mult:2});assert.ok(await p.locator('.cq-fb.g1').count());
  const go=async(list,g,re)=>{await p.click('#cq-next');for(const h of list||[])await tap(p,h);if(!list)await p.click('[data-cq=no]');assert.match(await p.locator('.cq-fb').innerText(),re);assert.ok(await p.locator('.cq-fb.g'+g).count());assert.deepEqual(await fits(p),[]);};
  await go([{base:19,mult:1},{base:19,mult:2}],1,/ungerade/);await go([{base:20,mult:3}],0,/Überworfen/i);await go([{base:1,mult:1},{base:1,mult:1},{base:1,mult:1}],0,/97 übrig/);
  await go(null,2,/Gut aufgepasst/i);await go(null,0,/Doch, das geht/i);await go([{base:19,mult:1}],0,/Rest 1/i);
  await tap(p,{base:20,mult:1});assert.equal(await p.locator('.cq-fb').count(),1); // nach der Auflösung zählt kein Tipp mehr
  await p.click('#cq-next');assert.match(await p.locator('.cq-win').innerText(),/7\s*von 21/);await p.click('[data-cq=hub]');
  assert.match(await p.locator('button[data-level=repeat]').innerText(),/6 Zahlen/);await p.click('button[data-level=repeat]');assert.equal(await p.locator('.cq-dots i').count(),6);
  await solve(p);await p.click('#cq-next');await p.click('.cq-head [data-cq=hub]');assert.match(await p.locator('[data-cq=resume]').innerText(),/Zahl 2 von 6/);
 },
 'Finger schieben, außerhalb loslassen, Tastatur':async p=>{
  await p.evaluate(()=>{dartQuizCore.practice=()=>[100,40];dpCheckoutQuiz.open();});await p.click('[data-level=mid]');
  const b=await p.locator('.cq-stage svg').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,k=Math.min(b.width,b.height)/238;
  await p.mouse.move(x,y);await p.mouse.down();assert.match(await p.locator('.cq-slots .aim').innerText(),/BULL/);await p.mouse.move(x,y-56*k);assert.match(await p.locator('.cq-slots .aim').innerText(),/T20/);await p.mouse.move(x,y-118*k);await p.mouse.up();
  assert.equal(await p.locator('.cq-rest strong').innerText(),'100');assert.equal(await p.locator('.hot').count(),0);
  await p.locator('[data-f="20:3"]').focus();await p.keyboard.press('Enter');assert.equal(await p.locator('.cq-rest strong').innerText(),'40');
  await p.keyboard.press('Escape');assert.equal(await p.locator('#cq-app').isVisible(),false);
 },
 'Jede Auflösung passt ins Bild':async p=>{
  await p.evaluate(()=>{dartQuizCore.practice=()=>dartQuizCore.ALL_RESTS.slice();dpCheckoutQuiz.open();});await p.click('[data-level=easy]');
  const out=await p.evaluate(()=>{const bad=[];for(let i=0;i<169;i++){const q=dartQuizCore.ALL_RESTS[i];if(i%2)document.querySelector('[data-cq=hint]').click();document.querySelector('[data-cq=no]').click();const f=document.querySelector('.cq-foot');if(f.scrollHeight>f.clientHeight+1)bad.push(q);document.querySelector('#cq-next').click();}return bad;});assert.deepEqual(out,[]);
 },
 'Karte zum Nachschlagen':async p=>{
  await p.evaluate(()=>dpCheckoutQuiz.open());await p.click('[data-cq=map]');assert.equal(await p.locator('.cq-map button').count(),169);
  await p.click('.cq-map [data-look="81"]');assert.match(await p.locator('.cq-look').innerText(),/T19 · D12/);assert.deepEqual(await fits(p),[]);await p.click('.cq-map [data-look="169"]');assert.match(await p.locator('.cq-look').innerText(),/Geht nicht/);assert.deepEqual(await fits(p),[]);
 },
 'Kaputter Speicher und alter Tag':async p=>{
  for(const v of ['{kaputt','[]','{"seen":{"40":9,"41":2},"runs":{"daily":{"q":[40],"a":[{"g":7}]}},"done":{"q":["<img>"],"a":[]},"streak":5}','{"runs":{"daily":{"day":"2020-01-01","q":[40,41],"a":[{"g":2}]}},"done":{"day":"2020-01-01","q":[40],"a":[{"g":2,"w":"<img src=x>"}]},"streak":{"n":9,"last":"2020-01-01","best":9}}']){
   await p.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,v]);await p.reload();await p.waitForTimeout(700);await p.click('#cq-home');assert.match(await p.locator('.cq-day').innerText(),/Los geht/i);assert.doesNotMatch(await p.locator('.cq-day').innerText(),/🔥/u);await p.click('[data-cq=close]');}
 },
 'Einstieg über Training und Link, Rest der App läuft':async p=>{
  await p.evaluate(()=>switchView('bot'));await p.waitForTimeout(2300);await p.click('[data-trq=quiz]');assert.ok(await p.locator('#cq-app').isVisible());await p.click('[data-cq=close]');
  await p.evaluate(()=>switchView('groups'));await p.waitForTimeout(200);await p.evaluate(()=>switchView('home'));
  await p.evaluate(()=>{location.hash='#quiz';});await p.waitForTimeout(200);assert.ok(await p.locator('#cq-app').isVisible());
 }
};
(async()=>{
 let bad=0,n=0;const run=async(name,fn)=>{n++;try{await fn();console.log('PASS '+name);}catch(e){bad++;console.log('FAIL '+name+'\n  '+String(e.message).split('\n').slice(0,12).join('\n  '));}};
 for(const [k,f] of Object.entries(logic))await run(k,f);
 if(!process.argv.includes('--logik')){const {start,player}=require('./mock.cjs'),t=await start({players:[player(1,'Anna'),player(2,'Bernd')]});
  try{for(const viewport of [{width:390,height:844},{width:360,height:640}])for(const [k,f] of Object.entries(browser)){const p=await t.open({viewport});await run(k+' ('+viewport.width+')',()=>f(p));await p.context().close();}
   await run('Keine Seitenfehler',()=>assert.deepEqual(t.errors,[]));}finally{await t.stop();}}
 console.log(bad?bad+' Quiz-Tests fehlgeschlagen':n+' Quiz-Tests bestanden');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

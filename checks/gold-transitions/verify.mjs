import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const out=new URL('./evidence/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
const resizeOnly=process.argv.includes('--resize-only');
const staleOnly=process.argv.includes('--stale-only');
try{
 for(const viewport of resizeOnly?[]:[{width:320,height:568},{width:375,height:667},{width:1280,height:800}])for(const reducedMotion of ['no-preference','reduce'])for(const mode of staleOnly?['stale']:['complete','reinforce','stale']){
  const context=await browser.newContext({viewport,reducedMotion}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));await page.route(/https:\/\//,r=>r.abort());
  await page.addInitScript(()=>{
   localStorage.setItem('quantia.studyReader.prefs.v1',JSON.stringify({theme:location.search.includes('reinforce')?'dark':location.search.includes('direct')?'sepia':'light'}));
   window.feedbackTrace=[];let clicked=null;
   document.addEventListener('pointerdown',e=>{const b=e.target.closest('button.gold-action');if(b)clicked={button:b,at:performance.now(),rect:b.getBoundingClientRect().toJSON()};},true);
   new MutationObserver(()=>{if(clicked?.button.dataset.pending==='true'){
    window.feedbackTrace.push({latency:Math.round(performance.now()-clicked.at),before:clicked.rect,after:clicked.button.getBoundingClientRect().toJSON(),busy:clicked.button.getAttribute('aria-busy')});clicked=null;
   }}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-pending']});
   window.frameTrace=[];
   const sample=()=>{const el=document.elementFromPoint(innerWidth/2,Math.min(220,innerHeight/2));const pending=[...document.querySelectorAll('[role="status"]')].some(n=>n.textContent==='Abriendo el apartado…');const reader=document.querySelector('.study-reader');const target=reader?.querySelector('[id="T01-E01-R001"]')?.closest('h2,h3,p');const top=target&&!pending?Math.round(target.getBoundingClientRect().top):null;
    const pendingEl=[...document.querySelectorAll('[role="status"]')].find(n=>n.textContent==='Abriendo el apartado…');
    const result=document.querySelector('[data-testid="gold-result-layout"]')?.closest('section'),nav=document.querySelector('nav[aria-label="Opciones del bloque GOLD"]'),practice=document.querySelector('.gold-practice-surface');
    window.frameTrace.push({stage:pending?'pending':reader?'manual':el?.closest('.q-study-library')?'catalog':document.querySelector('[data-fixture-view]')?.getAttribute('data-fixture-view'),top,pendingBackground:pendingEl?getComputedStyle(pendingEl).backgroundColor:null,resultHeight:result?.getBoundingClientRect().height,navTop:nav?.getBoundingClientRect().top,practiceOpacity:practice?Number(getComputedStyle(practice).opacity):null,wrongSession:document.body.innerText.includes('Vuelve a tu itinerario para recuperar la recomendación actual.')});requestAnimationFrame(sample);};requestAnimationFrame(sample);
  });
  await page.goto('http://127.0.0.1:4178/checks/gold-transitions/?'+mode);
  await page.getByRole('button',{name:'Empezar lectura'}).click();
  const confirm=page.getByRole('button',{name:/He revisado el apartado/});await expect(confirm).toBeEnabled();
  await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${mode}-${reducedMotion}-manual.png`,out))});
  await confirm.click();await page.getByText('Pregunta sintética 1',{exact:true}).waitFor();
  const motion=await page.locator('.gold-practice-surface').evaluate(el=>({animation:getComputedStyle(el).animationName,duration:getComputedStyle(el).animationDuration,transform:getComputedStyle(el).transform}));
  if(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)!==(reducedMotion==='reduce'))throw Error('Incorrect browser motion preference');
  if(motion.transform!=='none'||(reducedMotion==='reduce'?motion.animation!=='none':motion.duration!=='0.16s'))throw Error('Incorrect motion: '+JSON.stringify(motion));
  await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${mode}-${reducedMotion}-practice.png`,out))});
  for(let i=1;i<=3;i++){
   await page.getByRole('button',{name:/Correcta/,exact:false}).first().click();
   await page.getByRole('button',{name:i===3?/^Finalizar( test)?$/:/^Siguiente$/}).filter({visible:true}).first().click();
  }
  await page.getByText('Guardando respuestas…').waitFor();
  await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${mode}-${reducedMotion}-saving.png`,out))});
  const next=page.getByRole('button',{name:mode==='stale'?'Volver a mi aprendizaje':mode==='reinforce'?'Reforzar este conocimiento':'Continuar aprendiendo',exact:true});
  await next.waitFor();
  await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${mode}-${reducedMotion}-saved.png`,out))});
  if(mode!=='stale'){
   await next.click();
   if(mode==='reinforce')await page.getByText('Refuerzo alternativo',{exact:true}).waitFor();else await page.getByRole('button',{name:'Empezar lectura'}).waitFor();
  }else if(await page.getByRole('button',{name:'Continuar aprendiendo',exact:true}).count())throw Error('Stale session offered unsafe continuation');
  const trace=await page.evaluate(()=>window.frameTrace);
  if(trace.some(f=>f.stage==='catalog'||(mode!=='stale'&&f.wrongSession)))throw Error('Intermediate screen: '+JSON.stringify(trace));
  if(mode==='stale'&&!trace.some(f=>f.wrongSession))throw Error('Recovery safeguard missing');
  const visible=trace.filter(f=>f.stage==='manual'&&f.top!==null);
  if(!visible.length||Math.max(...visible.map(f=>f.top))-Math.min(...visible.map(f=>f.top))>2)throw Error('Anchor jumped: '+JSON.stringify(visible));
  if(errors.length)throw Error(errors.join('; '));
  const saved=trace.filter(f=>f.stage==='results'&&f.resultHeight),resultHeightDelta=Math.max(...saved.map(f=>f.resultHeight))-Math.min(...saved.map(f=>f.resultHeight));
  const navDelta=Math.max(...saved.map(f=>f.navTop))-Math.min(...saved.map(f=>f.navTop));
  if(!saved.length||resultHeightDelta>1||navDelta>1)throw Error('Saving moved the result card or its options: '+JSON.stringify({resultHeightDelta,navDelta,saved}));
  const opacity=trace.filter(f=>f.practiceOpacity!==null).map(f=>f.practiceOpacity),animated=opacity.filter(n=>n>0.65&&n<1);
  if(reducedMotion==='no-preference'?(animated.length<2||Math.max(...animated)-Math.min(...animated)<0.05):opacity.some(n=>n!==1))throw Error('Normal/reduced animation did not run as expected: '+JSON.stringify(opacity));
  const feedback=await page.evaluate(()=>window.feedbackTrace);
  if(feedback.length!==(mode==='stale'?2:3)||feedback.some(f=>f.latency>200||f.busy!=='true'||['x','y','width','height'].some(k=>Math.abs(f.before[k]-f.after[k])>1)))throw Error('Action feedback shifted or delayed: '+JSON.stringify(feedback));
  const backgrounds=[...new Set(trace.filter(f=>f.pendingBackground).map(f=>f.pendingBackground))];
  if(backgrounds.some(c=>c!==(mode==='reinforce'?'rgb(15, 23, 42)':'rgb(255, 255, 255)')))throw Error('Loading flashed wrong theme: '+backgrounds);
  results.push({viewport,mode,reducedMotion,frames:trace.length,stages:[...new Set(trace.map(f=>f.stage))],anchorTop:visible[0].top,feedbackLatencyMs:feedback.map(f=>f.latency),buttonGeometryStable:true,resultHeightDelta,navDelta,animatedFrames:animated.length,motion,pendingBackground:backgrounds,browserErrors:errors.length});
  await fs.writeFile(new URL(`${viewport.width}-${mode}-${reducedMotion}-frames.json`,out),JSON.stringify(trace));
  if(mode==='complete'){
   await page.goto('http://127.0.0.1:4178/checks/gold-transitions/?direct#temario/1/manual?ancla=T01-E01-R001');
   await page.getByRole('button',{name:/He revisado el apartado/}).waitFor();
   const direct=await page.evaluate(()=>window.frameTrace);
   if(direct.some(f=>['coach','catalog','practice','results'].includes(f.stage)))throw Error('Direct route flashed another screen: '+JSON.stringify(direct));
   if(direct.some(f=>f.pendingBackground&&f.pendingBackground!=='rgb(247, 242, 231)'))throw Error('Direct route flashed wrong theme');
   results.push({viewport,mode:'direct-manual',reducedMotion,frames:direct.length,stages:[...new Set(direct.map(f=>f.stage))],pendingTheme:'sepia',browserErrors:errors.length});
  }
  await context.close();
 }
 for(const reducedMotion of staleOnly?[]:['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width:375,height:667},reducedMotion}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/https:\/\//,r=>r.abort());
  await page.goto('http://127.0.0.1:4178/checks/gold-transitions/?direct#temario/1/manual?ancla=T01-E01-R001');
  await expect(page.getByRole('button',{name:/He revisado el apartado/})).toBeEnabled();
  const heading=page.locator('.study-prose h2').filter({hasText:'Apartado de destino'});
  const inset=()=>heading.evaluate(el=>el.getBoundingClientRect().top-el.closest('[data-study-reader-scroll]').getBoundingClientRect().top);
  const resizes=[];
  for(const viewport of [{width:1280,height:800},{width:768,height:600},{width:375,height:800},{width:375,height:667}]){
   await page.setViewportSize(viewport);await expect.poll(async()=>Math.abs(await inset()-16)).toBeLessThan(2);resizes.push({viewport,inset:await inset()});
  }
  // Use a middle paragraph so the bottom of the document cannot clamp the viewport.
  const paragraphs=page.locator('.study-prose p[data-b]');const middle=paragraphs.nth(38);
  await middle.evaluate(el=>{const scroller=el.closest('[data-study-reader-scroll]');scroller.scrollTop+=el.getBoundingClientRect().top-scroller.getBoundingClientRect().top-16;});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const currentId=await middle.getAttribute('data-b');
  for(const viewport of [{width:1280,height:800},{width:375,height:667}]){
   await page.setViewportSize(viewport);await expect.poll(async()=>Math.abs(await middle.evaluate(el=>el.getBoundingClientRect().top-el.closest('[data-study-reader-scroll]').getBoundingClientRect().top)-16)).toBeLessThan(2);
  }
  if(errors.length)throw Error(errors.join('; '));
  await page.screenshot({path:fileURLToPath(new URL(`reader-resize-${reducedMotion}.png`,out))});
  results.push({mode:'reader-resize',reducedMotion,resizes,preservedScrolledBlock:currentId,browserErrors:errors.length});await context.close();
 }
 await fs.writeFile(new URL(staleOnly?'stale-results.json':resizeOnly?'resize-results.json':'results.json',out),JSON.stringify({fixture:'Real GOLD panels, library, reader, practice and results; synthetic RPCs/data; delays; no external writes',results},null,2));console.log(JSON.stringify({passed:true,results}));
}finally{await browser.close();}

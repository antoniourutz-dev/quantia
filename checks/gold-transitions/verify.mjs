import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const out=new URL('./evidence/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
try{
 for(const viewport of [{width:375,height:667},{width:1280,height:800}])for(const mode of ['complete','reinforce']){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));await page.route(/https:\/\//,r=>r.abort());
  await page.addInitScript(()=>{
   window.frameTrace=[];
   const sample=()=>{const el=document.elementFromPoint(innerWidth/2,Math.min(220,innerHeight/2));const pending=[...document.querySelectorAll('[role="status"]')].some(n=>n.textContent==='Abriendo el apartado…');const reader=document.querySelector('.study-reader');const target=reader?.querySelector('[id="T01-E01-R001"]')?.closest('h2,h3,p');const top=target&&!pending?Math.round(target.getBoundingClientRect().top):null;
    window.frameTrace.push({stage:pending?'pending':reader?'manual':el?.closest('.q-study-library')?'catalog':document.querySelector('[data-fixture-view]')?.getAttribute('data-fixture-view'),top,wrongSession:document.body.innerText.includes('Vuelve a tu itinerario para recuperar la recomendación actual.')});requestAnimationFrame(sample);};requestAnimationFrame(sample);
  });
  await page.goto('http://127.0.0.1:4178/checks/gold-transitions/?'+mode);
  await page.getByRole('button',{name:'Empezar lectura'}).click();
  const confirm=page.getByRole('button',{name:/He revisado el apartado/});await confirm.waitFor();await confirm.isEnabled();
  await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${mode}-manual.png`,out))});
  await confirm.click();await page.getByRole('button',{name:'Terminar bloque sintético'}).click();
  await page.getByRole('button',{name:mode==='reinforce'?'Reforzar este conocimiento':'Continuar aprendiendo',exact:true}).click();
  if(mode==='reinforce')await page.getByText('Refuerzo alternativo',{exact:true}).waitFor();else await page.getByRole('button',{name:'Empezar lectura'}).waitFor();
  const trace=await page.evaluate(()=>window.frameTrace);
  if(trace.some(f=>f.stage==='catalog'||f.wrongSession))throw Error('Intermediate screen: '+JSON.stringify(trace));
  const visible=trace.filter(f=>f.stage==='manual'&&f.top!==null);
  if(!visible.length||Math.max(...visible.map(f=>f.top))-Math.min(...visible.map(f=>f.top))>2)throw Error('Anchor jumped: '+JSON.stringify(visible));
  if(errors.length)throw Error(errors.join('; '));
  results.push({viewport,mode,frames:trace.length,stages:[...new Set(trace.map(f=>f.stage))],anchorTop:visible[0].top,browserErrors:errors.length});
  await fs.writeFile(new URL(`${viewport.width}-${mode}-frames.json`,out),JSON.stringify(trace));
  if(mode==='complete'){
   await page.goto('http://127.0.0.1:4178/checks/gold-transitions/?direct#temario/1/manual?ancla=T01-E01-R001');
   await page.getByRole('button',{name:/He revisado el apartado/}).waitFor();
   const direct=await page.evaluate(()=>window.frameTrace);
   if(direct.some(f=>['coach','catalog','practice','results'].includes(f.stage)))throw Error('Direct route flashed another screen: '+JSON.stringify(direct));
   results.push({viewport,mode:'direct-manual',frames:direct.length,stages:[...new Set(direct.map(f=>f.stage))],browserErrors:errors.length});
  }
  await context.close();
 }
 await fs.writeFile(new URL('results.json',out),JSON.stringify({fixture:'Real GOLD panels, library and reader; synthetic RPCs and practice destination; delays; no external writes',results},null,2));console.log(JSON.stringify({passed:true,results}));
}finally{await browser.close();}

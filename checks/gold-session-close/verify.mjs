import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const out=new URL('./evidence/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
try{
 for(const viewport of [{width:375,height:667},{width:390,height:844},{width:1280,height:800}]){
  const context=await browser.newContext({viewport});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Synthetic APIs and annotations only; no external service is contacted.
  await page.route(/https:\/\//,r=>r.abort());
  for(const state of ['success','reinforce','partial','syncing','sync-error','empty','error','stale','reading','closed','advance-error','loading']){
   await page.goto('http://127.0.0.1:4176/checks/gold-session-close/?state='+state);
   await page.addStyleTag({content:'*, *::before, *::after { animation: none !important; transition: none !important; }'});
   const coach=page.getByRole('region',{name:'Tu sesión de hoy'});await coach.waitFor();
   const waiting=['loading','syncing'].includes(state);
   if(waiting)await page.getByText(state==='loading'?'Preparando tu itinerario…':'Guardando las respuestas antes de decidir el siguiente paso…').waitFor();
   else await coach.getByRole('button').first().waitFor();
   if(errors.length)throw Error('Browser errors: '+errors.join('; '));
   let box=null;
   if(!waiting){box=await coach.getByRole('button').first().boundingBox();if(!box||box.y+box.height>viewport.height)throw Error('CTA below fold: '+JSON.stringify({state,viewport,box}));}
   if(await page.locator('details[open]').count())throw Error('Details open initially');
   if(await page.getByRole('button',{name:'Volver a test',exact:true}).count())throw Error('Conventional menu visible');
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
   if(overflow)throw Error('Horizontal overflow: '+state);
   const axe=await new AxeBuilder({page}).analyze();
   if(axe.violations.length)throw Error('Accessibility: '+JSON.stringify(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));
   await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${state}.png`,out)),fullPage:true});
   if(state==='success'){
    await page.getByText('Ver resultado del bloque',{exact:true}).click();
    if(!await page.getByText(/3\/3 aciertos ·/).isVisible())throw Error('Result data lost');
    await page.getByText('Ver resultado del bloque',{exact:true}).click();
    await page.getByRole('button',{name:'Revisar respuestas',exact:true}).click();
    await page.getByRole('heading',{name:'Revisión de preguntas'}).waitFor();
    await page.getByRole('button',{name:'Ver explicación'}).click();
    await page.getByText('Explicación sintética',{exact:true}).waitFor();
    const reviewAxe=await new AxeBuilder({page}).analyze();
    if(reviewAxe.violations.length)throw Error('Review accessibility: '+JSON.stringify(reviewAxe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))));
    await page.getByRole('button',{name:'Cerrar revisión',exact:true}).click();
    await page.evaluate(()=>scrollTo(0,0));
    await page.getByRole('button',{name:'Continuar aprendiendo',exact:true}).click();
    await page.getByText('Destino simulado: GOLD',{exact:true}).waitFor();
   }
   if(state==='reinforce'){
    await page.getByRole('button',{name:'Reforzar este conocimiento',exact:true}).click();
    await page.getByText('Destino simulado: Manual',{exact:true}).waitFor();
   }
   if(state==='sync-error'){
    await page.getByRole('button',{name:'Reintentar sincronización',exact:true}).click();
    await page.getByRole('button',{name:'Continuar aprendiendo',exact:true}).waitFor();
    if(await page.getByText('Destino simulado: GOLD',{exact:true}).count())throw Error('Advanced before confirmation');
   }
   if(state==='advance-error'){
    await page.getByRole('button',{name:'Continuar aprendiendo',exact:true}).click();
    await page.getByRole('alert').waitFor();
    await page.getByRole('button',{name:'Reintentar',exact:true}).click();
    await page.getByRole('button',{name:'Continuar aprendiendo',exact:true}).waitFor();
   }
   results.push({viewport,state,ctaBottom:box?box.y+box.height:null,overflow,axeViolations:axe.violations.length,browserErrors:errors.length});
  }
  await context.close();
 }
 await fs.writeFile(new URL('results.json',out),JSON.stringify({fixture:'Synthetic session; real PostTestStats + GoldPilotCoach; mocked journey API and annotations; no database writes',results},null,2));
 console.log(JSON.stringify({scenarios:results.length,passed:true}));
}finally{await browser.close();}

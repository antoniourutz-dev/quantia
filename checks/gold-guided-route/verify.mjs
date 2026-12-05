import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const out=new URL('./evidence/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
try{
 for(const viewport of [{width:375,height:667},{width:390,height:844},{width:1280,height:800}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/https:\/\//,r=>r.abort());
  for(const state of ['initial','extra','partial','error-pending','checked','review','waiting','long-title','unavailable','loading']){
   await page.goto('http://127.0.0.1:4177/checks/gold-guided-route/?state='+state);
   const coach=page.getByRole('region',{name:'Tu sesión de hoy'});await coach.waitFor();
   if(state==='loading')await page.getByText('Preparando tu itinerario…').waitFor();else await coach.getByRole('button').first().waitFor();
   let box=null;
   if(state!=='loading'){box=await coach.getByRole('button').first().boundingBox();if(!box||box.y+box.height>viewport.height)throw Error('CTA below fold: '+JSON.stringify({state,viewport,box}));}
   if(await page.locator('details[open]').count())throw Error('Open by default');
   if(!['loading','unavailable'].includes(state)){
    await page.getByText('Ver mi progreso',{exact:true}).click();
    const progress=page.getByRole('region',{name:'Tu progreso de aprendizaje'});await progress.waitFor();
    if(await progress.locator('dt').count()!==2)throw Error('Progress must have two rows');
    if(/GOLD-PLANNER|familias|minutos|No requerido|Fases|Reparto|dominado/.test(await coach.innerText()))throw Error('Planner internals exposed');
    const expanded=await new AxeBuilder({page}).analyze();if(expanded.violations.length)throw Error('Expanded accessibility: '+JSON.stringify(expanded.violations.map(v=>v.id)));
    await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${state}-progress.png`,out)),fullPage:true});
    await page.getByText('Ver mi progreso',{exact:true}).click();
   }
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
   const axe=await new AxeBuilder({page}).analyze();if(overflow||axe.violations.length||errors.length)throw Error(JSON.stringify({state,overflow,violations:axe.violations.map(v=>v.id),errors}));
   await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${state}.png`,out)),fullPage:true});
   if(['initial','extra','partial','error-pending','checked','waiting','long-title'].includes(state)){
    await coach.getByRole('button').first().click();
    const rule=state==='checked'?'R002':'R001';await page.getByText('Destino simulado: Manual · Tema 1 · T01-E01-'+rule,{exact:true}).waitFor();
   }
   results.push({viewport,state,ctaBottom:box?box.y+box.height:null,overflow,axeViolations:axe.violations.length,browserErrors:errors.length});
  }
  await context.close();
 }
 await fs.writeFile(new URL('results.json',out),JSON.stringify({fixture:'Synthetic, real sequential adapter and coach; no learner session or database writes',results},null,2));console.log(JSON.stringify({scenarios:results.length,passed:true}));
}finally{await browser.close();}

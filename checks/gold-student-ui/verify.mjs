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
 for(const state of ['extra','practice','study','reading','ready','practicing','feedback','error','loading','empty','waiting','complete']){
  await page.goto('http://127.0.0.1:4175/checks/gold-student-ui/?state='+state);
  const coach=page.getByRole('region',{name:'Tu sesión de hoy'});
  await coach.waitFor();
  if(state==='loading')await page.getByText('Preparando tu itinerario…').waitFor();
  else if(state==='error')await page.getByRole('button',{name:'Reintentar'}).waitFor();
  else await page.getByText('Ver mi progreso',{exact:true}).waitFor();
  const primary=coach.locator('button').first();
  let box=null;
  if(!['loading','error'].includes(state)){
   box=await primary.boundingBox();
   if(!box||box.y+box.height>viewport.height)throw Error('CTA below fold: '+JSON.stringify({state,viewport,box}));
   if(await coach.locator('details[open]').count())throw Error('Progress/settings open by default');
   if(await coach.getByRole('list',{name:'Fases de tu itinerario'}).isVisible())throw Error('Phases visible');
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(overflow)throw Error('Horizontal overflow: '+state);
  const axe=await new AxeBuilder({page}).analyze();
  if(axe.violations.length)throw Error('Accessibility: '+JSON.stringify(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));
  await page.screenshot({path:fileURLToPath(new URL(`${viewport.width}-${state}.png`,out)),fullPage:true});
  if(state==='extra'){
   await page.getByText('Ver mi progreso',{exact:true}).click();
   await page.getByText(/Reparto y recorrido por los 34 temas/).click();
   if(await page.getByRole('list',{name:'Estado de los 34 temas'}).getByRole('listitem').count()!==34)throw Error('Missing topics');
   await page.getByText('Objetivo diario',{exact:true}).click();
   await page.getByRole('combobox',{name:'Tiempo del plan diario'}).selectOption('30');
   if(await page.getByRole('combobox',{name:'Tiempo del plan diario'}).inputValue()!=='30')throw Error('Goal cannot change');
   const expanded=await new AxeBuilder({page}).analyze();
   if(expanded.violations.length)throw Error('Expanded accessibility: '+JSON.stringify(expanded.violations.map(v=>v.id)));
  }
  results.push({viewport,state,ctaBottom:box?box.y+box.height:null,overflow,axeViolations:axe.violations.length});
 }
 await context.close();
}
await fs.writeFile(new URL('results.json',out),JSON.stringify({fixture:'synthetic; no real learner session; actual GoldPilotCoach with mocked API; no writes',results},null,2));
console.log(JSON.stringify({scenarios:results.length,results}));
}finally{await browser.close();}

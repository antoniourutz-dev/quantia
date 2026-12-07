// Timing-only regression for the real UI components with the existing isolated
// service fixture. No student accounts, production writes, or external traffic.
import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';
const output=new URL('./evidence/performance.json',import.meta.url);
const browser=await chromium.launch({headless:true}),samples=[];
const viewports=[{name:'desktop',width:1280,height:800},{name:'mobile',width:375,height:667}];
try{
 for(const {name,width,height} of viewports)for(const mode of ['complete','reinforce'])for(let iteration=0;iteration<5;iteration++){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/https:\/\//,r=>r.abort());
  await page.addInitScript(()=>{
   window.goldTiming={start:performance.now(),click:null};
   document.addEventListener('pointerdown',e=>{if(e.target.closest('button'))window.goldTiming.click=performance.now();},true);
  });
  const button=(name)=>page.getByRole('button',{name,exact:typeof name==='string'});
  const reading=button('Empezar lectura'),confirm=button(/He revisado el apartado/);
  const mark=async(transition,initial=false)=>{
   const ms=await page.evaluate(initial=>performance.now()-(initial?window.goldTiming.start:window.goldTiming.click),initial);
   if(!Number.isFinite(ms)||ms<0)throw Error('Missing timing origin: '+transition);
   samples.push({viewport:name,mode,iteration,transition,ms:Math.round(ms)});
  };
  await page.goto('http://127.0.0.1:4178/checks/gold-transitions/?'+mode);
  await expect(reading).toBeEnabled();await mark('coach_ready',true);
  await reading.click();await expect(confirm).toBeEnabled();await mark('manual_ready');
  await confirm.click();await page.getByText('Pregunta sintética 1',{exact:true}).waitFor();await mark('practice_ready');
  for(let i=1;i<=3;i++){
   await button(/Correcta/).first().click();
   await button(i===3?/^Finalizar( test)?$/:/^Siguiente$/).filter({visible:true}).first().click();
  }
  const next=button(mode==='reinforce'?'Reforzar este conocimiento':'Continuar aprendiendo');
  await expect(next).toBeEnabled();await mark('result_confirmed');
  await next.click();
  if(mode==='reinforce'){
   await expect(confirm).toBeEnabled();
  }else await expect(reading).toBeEnabled();
  await mark(mode==='reinforce'?'repair_ready':'next_objective_ready');
  if(errors.length)throw Error('Browser errors: '+errors.join('; '));
  console.log('SAMPLE '+JSON.stringify(samples.slice(-5)));
  await context.close();
 }
 const grouped={};
 for(const s of samples)(grouped[s.viewport+'/'+s.transition]??=[]).push(s.ms);
 const summary=Object.entries(grouped).map(([name,values])=>{
  values.sort((a,b)=>a-b);const q=p=>values[Math.max(0,Math.ceil(p*values.length)-1)];
  return {name,n:values.length,p50:q(.5),p95:q(.95),max:values.at(-1)};
 });
 await fs.mkdir(new URL('./evidence/',import.meta.url),{recursive:true});
 await fs.writeFile(output,JSON.stringify({fixture:'Real UI, synthetic service responses (180ms RPC, 350ms catalog/manual, 800ms save); isolated Vite dev server; cold context per sample; no production timing',samples,summary},null,2));
 console.log('GOLD_PERFORMANCE '+JSON.stringify({runs:samples.length/5,samples:samples.length,summary}));
}finally{await browser.close();}

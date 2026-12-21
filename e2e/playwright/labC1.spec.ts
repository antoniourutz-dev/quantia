import { test,expect,type Page } from '@playwright/test';

// The lab HTML is deliberately absent from the production build.
test.skip(process.env.VERCEL_ENV!=='preview','Run with VERCEL_ENV=preview and the Playwright Supabase fixture');
const curriculum='gv_adm_c1_2026';
const topics=Array.from({length:34},(_,n)=>({id:'topic-'+n,topic_number:n+1,title:'Materia '+(n+1),
  study_documents:['manual','repaso'].map((kind,i)=>({kind,title:kind+' C1',sort_order:i,
    study_document_versions:[{id:kind+n,status:'published',version:'1'},{id:'draft',status:'draft',version:'2'}]}))}));
const theory=Array.from({length:2545},(_,i)=>({id:String(i+1),topicId:topics[i%34].id,number:i+1,origin:'own',sectionKey:'one'}));
const cases=Array.from({length:33},(_,i)=>({case:{id:'case-'+i,case_number:i+1,title:'Trámite '+(i+1),
  statement:'Supuesto largo de ensayo. Gestiona un expediente.',curriculum_key:curriculum},
  questionIds:Array.from({length:i<11?6:5},(_,n)=>String(2546+Math.min(i,11)*6+Math.max(0,i-11)*5+n))}));
const mockUser={id:'pilot-id',role:'authenticated',email:'lab@example.invalid',app_metadata:{},user_metadata:{}};
const question=(id:string)=>({id:Number(id),numero:Number(id),pregunta:'Decide la opción válida del ejercicio '+id,
  opcion_a:'Correcta',opcion_b:'Segunda',opcion_c:'Tercera',opcion_d:'Cuarta',
  respuesta_correcta:'A',explicacion:'Regla del ejercicio',explicacion_editorial:null,question_origin:'own',
  ley_referencia:'Referencia de prueba',curriculum_key:curriculum,audit_status:'approved',private_owner_user_id:null});
async function prepare(page:Page,grant=true){
  const unexpected:string[]=[],crashes:string[]=[];
  const methods:string[]=[];
  page.on('pageerror',e=>crashes.push(e.message));
  await page.route('https://*.supabase.co/**',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname,verb=req.method();
    const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS',
      'access-control-allow-headers':req.headers()['access-control-request-headers']||'*'};
    const reply=(json:unknown)=>route.fulfill({headers,json});
    if(verb==='OPTIONS')return reply({});
    methods.push(verb+' '+path);
    if(path==='/auth/v1/token'&&verb==='POST')return reply({access_token:'pilot-mock',refresh_token:'pilot-refresh',expires_in:3600,token_type:'bearer',user:mockUser});
    if(path==='/auth/v1/user'&&verb==='GET')return reply(mockUser);
    if(path==='/auth/v1/logout'&&url.searchParams.get('scope')==='local')return reply({});
    if(path.endsWith('/rpc/student_access_scope')&&verb==='POST')return reply({manager:false,keys:grant?[curriculum]:[]});
    if(path.endsWith('/rpc/get_c1_personal_coach_bootstrap')&&verb==='POST')return reply({topics,theory,cases,
      activity:[{questionId:'1',sessionId:'cloud-only',isCorrect:false,answeredAt:new Date(Date.now()-3600000).toISOString()}]});
    if(verb==='GET'&&path.endsWith('/study_topics'))return reply(topics);
    if(verb==='GET'&&path.endsWith('/study_document_versions')&&url.searchParams.get('status')==='eq.published')
      return reply({body_md:'# Texto de ensayo '+url.searchParams.get('id')+'\n\n| Plazo | Estado |\n|---|---|\n| Siete | Cierre |'});
    if(verb==='GET'&&path.endsWith('/c1_aptitude_results'))return reply([]);
    if(verb==='GET'&&path.endsWith('/preguntas')&&url.searchParams.get('audit_status')==='eq.approved'&&url.searchParams.get('private_owner_user_id')==='is.null'){
      const id=url.searchParams.get('id')||'';
      if(id.startsWith('gt.')){
        const start=Number(id.slice(3));
        return reply(Array.from({length:Math.min(1000,2721-start)},(_,i)=>({id:start+i+1})));
      }
      if(id.startsWith('in.'))return reply(id.slice(4,-1).split(',').reverse().map(question));
    }
    unexpected.push(verb+' '+path);
    return route.fulfill({status:403,headers,json:{}});
  });
  const signIn=async()=>{
    await page.goto('/laboratorio-c1.html');
    await page.locator('input[name="username"]').fill('lab@example.invalid');
    await page.locator('input[name="password"]').fill('fixture-only');
    await page.getByRole('button',{name:'Entrar en el laboratorio'}).click();
  };
  await signIn();
  return {methods,unexpected,crashes,signIn};
}
async function width(page:Page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
}
test('C1 piloto · deniega cualquier lectura del catálogo sin asignación',async({page})=>{
  const result=await prepare(page,false);
  await expect(page.getByRole('alert')).toContainText('Necesitas una cuenta');
  expect(result.methods.filter(m=>m.includes('/rest/')&&!m.endsWith('student_access_scope'))).toEqual([]);
  expect(result.unexpected).toEqual([]);
});
test('C1 piloto · historial opcional, práctica, revisión, aprendizaje local y borrado',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await expect(page.locator('.k3-hero h1')).toContainText('Recupera lo que fallaste');
  await width(page);
  await click('Opciones');
  await expect(page.locator('.lab-settings')).toContainText('2545 preguntas');
  await expect(page.locator('.lab-settings')).toContainText('33 casos con 176 preguntas');
  await page.getByRole('checkbox').first().uncheck();
  await expect(page.locator('.k3-hero h1')).toContainText('Sitúa tu punto');
  await click('Cerrar');
  await click('10 minutos');
  await click('Empezar sesión');
  await expect(page.locator('.qa-options button')).toHaveCount(4);
  await click('Marcar duda');
  await page.locator('.qa-options button').first().click();
  await click('Siguiente');
  await click('Dejar en blanco');
  for(let i=2;i<10;i++){
    await page.locator('.qa-options button').nth(i===2?1:0).click();
    await click(i===9?'Finalizar':'Siguiente');
  }
  await click('Confirmar entrega');
  await expect(page.locator('.k3-session h1')).toContainText('8 de 10');
  await page.locator('#result-2 summary').click();
  await page.locator('#result-2').getByRole('button',{name:'No lo sabía'}).click();
  await click('Ver mi nuevo plan');
  await expect(page.locator('.lab-reasons')).toContainText('No lo sabía');
  await click('Mi progreso');
  await expect(page.locator('.lab-outlook')).toBeVisible();
  await width(page);
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));
  expect(saved).toContain('kuantia.lab.v1.');
  expect(saved).not.toMatch(/Decide la opción|pilot-mock|cloud-only|fixture-only|Regla del ejercicio/);
  await result.signIn();
  await expect(page.locator('.lab-reasons')).toContainText('No lo sabía');
  await click('Opciones');
  await click('Borrar datos de prueba');
  await click('Confirmar borrado local');
  await expect(page.locator('.k3-hero h1')).toContainText('Recupera lo que fallaste');
  await click('Salir');
  await expect(page.locator('[name=username]')).toBeVisible();
  expect(result.unexpected).toEqual([]);
  expect(result.crashes).toEqual([]);
});
test('C1 piloto · fecha del examen, descanso y cambio de horario',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Fijar examen');
  const input=page.locator('input[type=date]');
  await input.fill((await input.getAttribute('min'))!);
  await click('Listo');
  await expect(page.locator('.kp-scheduled h1')).toContainText('Día del examen');
  await expect(page.locator('.kp-scheduled .kp-cta')).toHaveCount(0);
  await click('Examen hoy');await click('Quitar fecha');await click('Listo');
  await click('Organizar');
  await page.locator('.kp-fields select').first().selectOption('0');
  await click('Guardar semana');
  await expect(page.locator('.kp-scheduled h1')).toContainText('Descanso');
  await click('Organizar');
  await page.locator('.kp-fields select').first().selectOption('30');
  await click('Guardar semana');
  await expect(page.locator('.k3-hero p')).toContainText('30 preguntas');
  expect(result.unexpected).toEqual([]);
  expect(result.crashes).toEqual([]);
});
test('C1 piloto · lectura, supuesto, psicotécnico y simulacro de 100 sin escrituras',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await page.locator('.k3-grid button').first().click();
  await click('Leer tema');
  await expect(page.locator('article')).toContainText('Texto de ensayo eq.manual0');
  await click('Repaso');
  await expect(page.locator('article')).toContainText('Texto de ensayo eq.repaso0');
  await width(page);
  await click('Volver');
  await click('Entrenar');
  await page.getByRole('button',{name:/Trámite 1 6 preguntas/}).first().click();
  await expect(page.locator('.lab-case')).toContainText('Gestiona un expediente');
  await width(page);
  await click('Salir sin guardar');await click('Descartar bloque');
  await click('Entrenar');
  await page.getByRole('button',{name:/Psicotécnicos y competencias/}).first().click();
  await click('Empezar serie');
  await expect(page.locator('.qa-options button')).toHaveCount(4);
  await click('Salir sin guardar');await click('Descartar bloque');
  await click('Examinarme');
  await page.getByRole('button',{name:/100 preguntas/}).first().click();
  await click('Empezar simulacro');
  await expect(page.locator('.qa-studio strong').first()).toContainText('1 / 100');
  await page.locator('.qa-options button').first().click();
  await expect(page.getByText('Regla del ejercicio')).toHaveCount(0);
  await page.locator('.lab-jump summary').click();
  await page.locator('.lab-jump button').last().click();
  await width(page);
  await click('Finalizar');
  await click('Confirmar entrega');
  await expect(page.locator('.k3-session h1')).toContainText('1 de 100');
  await expect(page.locator('#result-0')).toContainText('Regla del ejercicio');
  expect(result.unexpected).toEqual([]);
  expect(result.crashes).toEqual([]);
});

test('C1 piloto · al volver distingue fallo repetido, duda y omisión, y después reactiva el repaso',async({page})=>{
  const start=Date.now();
  const advance=async(minutes:number)=>{
    await page.clock.setFixedTime(new Date(start+minutes*60000));
    await result.signIn();
    await expect(page.locator('.lab-reasons')).toBeVisible();
  };
  await page.clock.setFixedTime(new Date(start));
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  const run=async(first:boolean)=>{
    await click('10 minutos');await click('Empezar sesión');
    for(let i=0;i<10;i++){
      if(first&&i===1)await click('Marcar duda');
      if(first&&i===2){await click('Dejar en blanco');continue;}
      await page.locator('.qa-options button').nth(first&&i===0?1:0).click();
      await click(i===9?'Finalizar':'Siguiente');
    }
    if(first)await click('Confirmar entrega');
    await click('Ver mi nuevo plan');
  };
  await run(true);
  const choices=page.locator('.lab-reasons li');
  await advance(9);
  await expect(choices.first()).toContainText('Otra del mismo apartado');
  await advance(10);
  await expect(choices.nth(0)).toContainText('Fallo repetido');
  await expect(choices.nth(1)).toContainText('En blanco');
  await expect(choices.nth(2)).toContainText('Acierto con duda');
  await run(false);
  await expect(page.locator('.lab-impact')).toContainText('recuperado 3 preguntas');
  await advance(24*60+11);
  await expect(choices.first()).toContainText('Repaso espaciado');
  await click('Mi progreso');
  await expect(page.locator('.lab-outlook')).toBeVisible();
  expect(result.unexpected).toEqual([]);
  expect(result.crashes).toEqual([]);
});

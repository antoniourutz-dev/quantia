import { test,expect,type Page } from '@playwright/test';

// The lab HTML is deliberately absent from the production build.
test.skip(process.env.VERCEL_ENV!=='preview','Run with VERCEL_ENV=preview and the Playwright Supabase fixture');
const curriculum='gv_adm_c1_2026';
const topics=Array.from({length:34},(_,n)=>({id:'topic-'+n,topic_number:n+1,title:'Materia '+(n+1),
  study_documents:['manual','repaso'].map((kind,i)=>({kind,title:kind+' C1',sort_order:i,
    study_document_versions:[{id:kind+n,status:'published',version:n===0&&kind==='manual'?'1.5':'1'},{id:'draft',status:'draft',version:'2'}]}))}));
const theory=Array.from({length:2545},(_,i)=>({id:String(i+1),topicId:topics[i%34].id,number:i+1,origin:'own',sectionKey:i%34===0?'2.1':'one'}));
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
  let memory=false;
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
    if(verb==='GET'&&url.searchParams.get('user_id')==='eq.pilot-id'&&url.searchParams.get('question_id')?.startsWith('in.')){
      const first=url.searchParams.get('question_id')?.startsWith('in.(1,');
      if(path.endsWith('/user_notes'))return reply(first?[{question_id:1,content:'Nota anterior de teoría'},{question_id:99999,content:'Nota de otra oposición'}]:[]);
      if(path.endsWith('/user_highlights_v2'))return reply(first?[{question_id:1,content_type:'question',spans:[{start_index:0,end_index:6}]}]:[]);
    }
    if(verb==='GET'&&url.searchParams.get('user_id')==='eq.pilot-id'&&url.searchParams.get('document_id')?.startsWith('in.')){
      if(path.endsWith('/user_study_progress'))return reply([]);
      if(path.endsWith('/user_study_annotations'))return reply(url.searchParams.get('document_id')?.includes('manual0')?
        [{id:'from-account',documentId:'manual0',versionId:'manual0',kind:'note',color:null,spans:[],anchorBlock:null,
          quote:null,note:'Mi nota de Kuantia',sectionAnchor:null,sectionTitle:null,createdAt:'2026-02-01',updatedAt:'2026-02-01'}]:[]);
    }
    if(verb==='GET'&&path.endsWith('/study_audio_topic_links')&&url.searchParams.get('study_audio_episodes.status')==='eq.published'
      &&url.searchParams.get('study_topics.curriculum_key')==='eq.'+curriculum&&url.searchParams.get('study_topics.status')==='eq.published')
      return reply([0,1,2,3,17,29,100].map(n=>({topic_id:'topic-'+n,study_audio_episodes:{
        id:'audio'+n,title:'Explicación '+(n+1),episode_number:1,duration_seconds:60,object_path:'c1/tema/voz'+n+'.m4a',version:'1',
      }})));
    if(verb==='GET'&&path.endsWith('/user_audio_progress')&&url.searchParams.get('user_id')==='eq.pilot-id')return reply([]);
    if(verb==='POST'&&path.endsWith('/rpc/kuantia_feature_enabled')&&req.postDataJSON().p_feature_key==='memory_learning')return reply(memory);
    const audio='/object/sign/kuantia-audio/c1/tema/voz0.m4a';
    if(verb==='POST'&&path==='/storage/v1'+audio)return reply({signedURL:audio+'?token=short-lived'});
    if(verb==='GET'&&path==='/storage/v1'+audio&&url.searchParams.get('token')==='short-lived'){
      // One minute of silence. Exercise native decoding, playback and seeking without using a real file.
      const bytes=8000*60;
      const body=Buffer.alloc(44+bytes,128);
      body.write('RIFF',0);body.writeUInt32LE(36+bytes,4);body.write('WAVEfmt ',8);
      body.writeUInt32LE(16,16);body.writeUInt16LE(1,20);body.writeUInt16LE(1,22);
      body.writeUInt32LE(8000,24);body.writeUInt32LE(8000,28);body.writeUInt16LE(1,32);
      body.writeUInt16LE(8,34);body.write('data',36);body.writeUInt32LE(bytes,40);
      return route.fulfill({headers,contentType:'audio/wav',body});
    }
    if(verb==='GET'&&path.endsWith('/study_document_versions')&&url.searchParams.get('status')==='eq.published')
      return reply({body_md:'# Texto de ensayo '+url.searchParams.get('id')+'\n\n| Plazo | Estado |\n|---|---|\n| Siete | Cierre |\n\n## Ejemplo de aplicación\n\nUna actividad de prueba.'+
        (url.searchParams.get('id')?.includes('repaso')?'\n\n## Las 2 reglas esenciales\n\n### Primer grupo\n\n1. **Garantías:** Respeta el orden.\n2. **Deberes:**\n   - Primer paso\n   - Segundo paso\n\n## Otra sección\n3. **Fuera:** No incluir.':'')});
    if(verb==='GET'&&path.endsWith('/c1_aptitude_results'))return reply([]);
    if(verb==='GET'&&path.endsWith('/preguntas')&&url.searchParams.get('audit_status')==='eq.approved'&&url.searchParams.get('private_owner_user_id')==='is.null'){
      const id=url.searchParams.get('id')||'';
      if(url.searchParams.get('pregunta')==='ilike.%ejercicio%')return reply([{id:1},{id:2546},{id:8888}]);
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
  return {methods,unexpected,crashes,signIn,setMemory:(enabled:boolean)=>{memory=enabled;}};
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
  const compact=page.getByRole('combobox',{name:'Ir a un apartado'});
  // The headings are indexed after the article mounts. Wait for the responsive controls.
  await expect(page.locator('.ft-reader-jump:visible,.ft-toc nav:visible').first()).toBeVisible();
  if(await compact.isVisible())await compact.selectOption('1');
  else await page.locator('.ft-toc nav button').last().click();
  await expect(page.getByRole('heading',{name:'Ejemplo de aplicación'})).toBeFocused();
  await click('Repaso');
  await expect(page.locator('article')).toContainText('Texto de ensayo eq.repaso0');
  await width(page);
  await click('Volver');
  await click('Entrenar');
  await page.locator('.ft-switch [data-mode=cases]').click();
  await page.getByRole('button',{name:/Trámite 1 6 preguntas/}).first().click();
  await click('Empezar caso');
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

test('C1 libre · combina temas, respeta filtros, guarda y corrige al terminar',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await expect(page.locator('.ft-shortcuts button')).toHaveCount(5);
  await click('Crear mi test');
  await expect(page.locator('.ft-switch [data-mode=custom]')).toHaveAttribute('aria-pressed','true');
  await page.getByRole('combobox',{name:'Origen',exact:true}).selectOption('external');
  await expect(page.locator('.ft-start')).toBeDisabled();
  await page.getByRole('combobox',{name:'Origen',exact:true}).selectOption('own');
  const topics=page.locator('.ft-rows button');
  await topics.nth(1).click();await topics.nth(4).click();
  await expect(page.locator('.ft-available')).toContainText('150 preguntas');
  if(await page.locator('.ft-mobile').isVisible()){
    await page.locator('.ft-mobile').click();
    await expect(page.locator('.ft-config')).toBeFocused();
  }
  await page.getByRole('combobox',{name:'Orden',exact:true}).selectOption('number');
  await click('5');await click('Al terminar');
  await page.getByRole('combobox',{name:'Por fallo',exact:true}).selectOption('third');
  await click('Guardar configuración');
  await expect(page.locator('.ft-config')).toContainText('Configuración guardada');
  await click('Empezar test');
  await expect(page.locator('.ft-question h2')).toHaveText('Decide la opción válida del ejercicio 2');
  await expect(page.getByRole('timer')).toHaveCount(0);
  await click('Marcar duda');
  await page.locator('.qa-options button').nth(1).click();
  await expect(page.getByText('Regla del ejercicio')).toHaveCount(0);
  await click('Siguiente');
  await expect(page.locator('.ft-question h2')).toHaveText('Decide la opción válida del ejercicio 5');
  await page.locator('.qa-options button').first().click();
  await click('Entregar');await click('Confirmar entrega');
  await expect(page.locator('.ft-results h1')).toContainText('1 de 5');
  await click('Fallos · 1');
  await expect(page.locator('.ft-detail details:visible')).toHaveCount(1);
  await click('En blanco · 3');
  await expect(page.locator('.ft-detail details:visible')).toHaveCount(3);
  await click('Dudas · 1');
  await expect(page.locator('#result-0')).toBeVisible();
  await click('Preparar otro test');
  await expect(page.locator('.ft-rows [aria-pressed=true]')).toHaveCount(2);
  await result.signIn();await click('Entrenar');
  await expect(page.locator('.ft-available')).toContainText('150 preguntas');
  await expect(page.getByRole('combobox',{name:'Por fallo',exact:true})).toHaveValue('third');
  await page.locator('.ft-switch [data-mode=errors]').click();
  await expect(page.locator('.ft-available')).toContainText('2 preguntas');
  await page.getByRole('combobox',{name:'Último intento',exact:true}).selectOption('blank');
  await expect(page.locator('.ft-available')).toContainText('3 preguntas');
  await click('Opciones');await click('Borrar datos de prueba');await click('Confirmar borrado local');
  await expect(page.locator('.ft-shortcuts')).toBeVisible();
  expect(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('kuantia.lab.c1.setup.')))).toBe(false);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 libre · acota un tema, recupera un fallo individual y añade un caso íntegro al desafío',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await page.locator('.ft-shortcuts [data-mode=topics]').click();
  await expect(page.locator('.ft-start')).toBeDisabled();
  await page.getByRole('searchbox').fill('Materia 34');
  await page.locator('.ft-rows button').click();
  await click('Otra cantidad');
  const amount=page.locator('.ft-quantity input');
  await amount.fill('101');
  await expect(page.locator('.ft-start')).toBeDisabled();
  await amount.fill('1');
  await click('Empezar test');
  await expect(page.locator('.ft-monitor')).toContainText('Tema 34 · 1 / 1');
  await page.locator('.qa-options button').first().click();
  await expect(page.locator('.ft-coach')).toContainText('Regla del ejercicio');
  await click('Finalizar');await click('Ver mi nuevo plan');
  await page.locator('.ft-shortcuts [data-mode=errors]').click();
  await click('50');
  await expect(page.locator('.ft-summary')).toContainText('única pregunta');
  await click('Empezar test');
  await expect(page.locator('.ft-question h2')).toHaveText('Decide la opción válida del ejercicio 1');
  await page.locator('.qa-options button').first().click();await click('Finalizar');
  await click('Preparar otro test');
  await expect(page.locator('.ft-start')).toBeDisabled();
  await page.locator('.ft-switch [data-mode=challenge]').click();
  await page.getByRole('checkbox',{name:/Añadir un caso/}).check();
  await click('5');await click('Al terminar');
  await page.getByRole('combobox',{name:'Tiempo',exact:true}).selectOption('45');
  await expect(page.locator('.ft-summary')).toContainText('11 preguntas');
  await click('Continuar desafío');
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.locator('.lab-case')).toHaveCount(0);
  await page.locator('.lab-jump summary').click();
  await page.locator('.lab-jump button').nth(5).click();
  await expect(page.locator('.lab-case')).toContainText('Gestiona un expediente');
  await expect(page.locator('.ft-question h2')).toHaveText('Decide la opción válida del ejercicio 2546');
  await click('Anterior');await expect(page.locator('.lab-case')).toHaveCount(0);
  await click('Salir sin guardar');await click('Descartar bloque');
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 libre · usa el ancho disponible en portátil, escritorio y pantalla ultraancha',async({page},info)=>{
  test.skip(info.project.name!=='desktop-chromium','Redimensiona una ventana de escritorio');
  const result=await prepare(page);
  const check=async(selector:string,min:number)=>{
    const part=page.locator(selector);
    await expect(part).toBeVisible();
    await width(page);
    const sizes=await part.evaluate(el=>({fraction:el.getBoundingClientRect().width/window.innerWidth,
      cols:getComputedStyle(el).gridTemplateColumns.split(' ').length}));
    expect(sizes.fraction).toBeGreaterThan(.89);expect(sizes.cols).toBeGreaterThanOrEqual(min);
  };
  for(const w of [320,390,768,814,820,1024,1280,1440,1920,2048,2560,3440]){
    await page.setViewportSize({width:w,height:930});
    await check('.ft-home',w>=2560?4:w>=1280?3:w>=820?2:1);
    // 814 CSS px leaves 765.16 px after 3% gutters on each side.
    if(w===814||w===820){
      const responsive=await page.locator('.ft-home').evaluate(el=>({
        width:el.getBoundingClientRect().width,columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,
      }));
      expect(responsive.columns).toBe(responsive.width>765?2:1);
    }
  }
  await page.locator('.ft-shortcuts [data-mode=custom]').click();
  for(const w of [320,820,1024,1280,1440,2048,3440]){
    await page.setViewportSize({width:w,height:900});
    await check('.ft-layout',w>=1440?3:w>=820?2:1);
  }
  await page.locator('.ft-start').click();
  for(const w of [2048,1280,820,375,320]){
    await page.setViewportSize({width:w,height:840});
    await check('.ft-session',w>=1440?3:w>=1024?2:1);
  }
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 recursos · audio publicado, posición local, pausa al practicar y limpieza',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Audios');
  await expect(page.locator('.q-audio-page')).toContainText('6 temas · 6 episodios');
  await page.locator('.q-resource-card').first().click();
  await click('Escuchar Explicación 1');
  await expect(page.locator('audio')).toHaveJSProperty('paused',false);
  await page.getByLabel('Velocidad de reproducción').selectOption('1.5');
  await expect(page.locator('audio')).toHaveJSProperty('playbackRate',1.5);
  await click('Avanzar 15 segundos');
  await expect.poll(()=>page.locator('audio').evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeGreaterThan(14);
  await width(page);
  await click('Practicar tema 1');
  await expect(page.locator('.qa-options')).toBeVisible();
  await expect(page.locator('audio')).toHaveJSProperty('paused',true);
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));
  expect(saved).toContain('kuantia.audio.v1:lab.c1.pilot-id:audio0');
  expect(saved).not.toMatch(/short-lived|voz0.m4a/);
  await click('Salir sin guardar');await click('Descartar bloque');
  await click('Audios');
  await expect(page.getByLabel('Continuar última escucha')).toContainText('Explicación 1');
  await click('Opciones');await click('Borrar datos de prueba');await click('Confirmar borrado local');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('kuantia.audio.v1:lab.c1.');
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 recursos · tarjetas, repetición y comprobación sin acreditar por autoevaluación',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Memorizar');
  await page.getByLabel('Tema de las tarjetas').selectOption('1');
  await expect(page.locator('.learn-face')).toContainText('Garantías');
  await expect(page.locator('.learn-face')).not.toContainText('Respeta el orden');
  await click('Ver respuesta');await expect(page.locator('.learn-answer')).toContainText('Respeta el orden');
  await click('Volver a ver');await click('Ver respuesta');
  await expect(page.locator('.learn-answer')).toContainText('Segundo paso');
  await click('Lo recordé');await expect(page.locator('.learn-face')).toContainText('1 de 2');
  await click('Repetir pendientes · 1');
  await expect(page.locator('.learn-face')).toContainText('Garantías');
  await click('Ver respuesta');await click('Lo recordé');
  await width(page);
  const local=await page.evaluate(()=>JSON.stringify(localStorage));
  expect(local).toContain('kuantia.lab.cards.lab.c1.pilot-id');
  expect(local).not.toMatch(/Garantías|Respeta el orden|kuantia.lab.v1.pilot-id/);
  await click('Test breve');
  await expect(page.getByRole('progressbar',{name:'Respondidas'})).toHaveAttribute('max','5');
  await expect(page.locator('.ft-monitor')).toContainText('Tema 1 · 1 / 5');
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 recursos · permiso de Memoria legislativa, seis herramientas y revocación',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Memorizar');await click('Memoria legislativa');
  await expect(page.getByText(/requieren acceso individual/)).toBeVisible();
  await expect(page.locator('.q-memory-page')).toHaveCount(0);
  result.setMemory(true);
  await click('Volver a comprobar acceso');
  const nav=page.getByRole('navigation',{name:'Secciones de Memoria'});
  for(const name of ['Academia','Calculadora','Diccionario','Atlas de leyes','Entrenamiento','Plazos']){
    const option=nav.getByRole('button',{name,exact:true});
    await option.click();
    await expect(option).toHaveAttribute('aria-current','page');
    await width(page);
  }
  result.setMemory(false);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(page.getByText(/requieren acceso individual/)).toBeVisible();
  await expect(page.locator('.q-memory-page')).toHaveCount(0);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 recursos · banco filtrado y lectura con marcas locales',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Banco');
  await expect(page.locator('.learn-grid details')).toHaveCount(8);
  await page.getByLabel('Número o enunciado').fill('ejercicio');await click('Buscar');
  await expect(page.locator('.learn-grid details')).toHaveCount(1);
  await page.locator('.learn-grid summary').click();await expect(page.locator('.learn-grid')).toContainText('Regla del ejercicio');
  await width(page);
  await page.locator('.learn-grid .k3-link').first().click();
  await click('Lector con notas y subrayados');
  await expect(page.locator('[data-study-reader-scroll]')).toContainText('Una actividad de prueba');
  await width(page);
  await page.getByRole('button',{name:/Mis marcas: subrayados/}).click();
  await click('Añadir nota en este apartado');
  await page.locator('#sr-general-note').fill('Revisar el plazo de cierre');
  await click('Guardar');
  await expect.poll(()=>page.evaluate(()=>JSON.stringify(localStorage))).toContain('Revisar el plazo de cierre');
  await page.keyboard.press('Escape');
  if(await page.locator('.study-reader').isVisible())await page.getByRole('button',{name:'Volver al temario',exact:true}).click();
  await click('Volver');await click('Mis marcas');
  await expect(page.locator('.learn-marks')).toContainText('Revisar el plazo de cierre');
  await expect(page.locator('.learn-marks')).toContainText('Mi nota de Kuantia');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('Mi nota de Kuantia');
  await click('Opciones');
  const before=result.methods.length;
  await page.getByRole('checkbox').first().uncheck();
  await click('Cerrar');
  await expect(page.locator('.learn-marks')).not.toContainText('Mi nota de Kuantia');
  await expect(page.locator('.learn-marks')).toContainText('Revisar el plazo de cierre');
  await page.locator('.learn-marks .k3-row').click();
  await expect(page.locator('.study-reader')).toBeVisible();
  expect(result.methods.slice(before).filter(m=>/user_study_|user_audio_progress/.test(m))).toEqual([]);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 recursos · acceso y distribución desde 320 hasta 3440 px',async({page},info)=>{
  test.skip(info.project.name!=='desktop-chromium','Redimensiona escritorio');
  const result=await prepare(page);
  for(const [name,selector] of [['Memorizar','.learn-deck'],['Audios','.q-resource-card'],['Banco','.learn-grid'],['Mis marcas','.learn-marks']]){
    await page.locator('.learn-shelf').getByRole('button',{name}).click();
    await expect(page.locator(selector).first()).toBeVisible();
    for(const w of [320,375,390,768,820,1024,1440,2048,2560,3440]){
      await page.setViewportSize({width:w,height:820});
      await width(page);
      const overflow=await page.locator('.learn-shelf button').evaluateAll(nodes=>nodes.some(n=>n.scrollWidth>n.clientWidth+1));
      expect(overflow).toBe(false);
    }
  }
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 recursos · del apartado del manual a sus preguntas comprobadas',async({page})=>{
  const result=await prepare(page);
  await page.locator('.k3-grid button').first().click();
  await page.getByRole('button',{name:'Lector con notas y subrayados'}).click();
  await page.getByTestId('manual-practice-tab').click();
  const popover=page.getByTestId('manual-practice-popover');
  await popover.getByLabel('Apartado del manual').selectOption({index:1});
  await expect(popover).toContainText('Igualdad y no discriminación');
  await popover.getByRole('button',{name:'Practicar (10)'}).click();
  await expect(page.locator('.ft-monitor')).toContainText('Igualdad y no discriminación');
  await expect(page.getByRole('progressbar',{name:'Respondidas'})).toHaveAttribute('max','10');
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · títulos, rango, lectura y cuaderno sin puntuar',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Estudiar');
  await page.getByLabel('Buscar tema o apartado').fill('Materia 34');
  await expect(page.locator('.ft-catalog .k3-topic')).toHaveCount(1);
  await expect(page.locator('.ft-catalog .k3-topic')).toContainText('Responsabilidad administrativa');
  await page.locator('.ft-catalog .k3-topic').click();
  await page.getByText('Enunciado oficial',{exact:true}).click();
  await expect(page.locator('.ft-topic-page')).toContainText('Materia 34');
  await width(page);
  await click('Banco');
  await page.getByLabel('Desde el número').fill('14');await page.getByLabel('Hasta el número').fill('16');
  await expect(page.locator('.learn-grid h2')).toHaveCount(3);
  await click('Leer sin puntuar');
  await click('Siguiente');
  await page.locator('.lab-study summary').click();await click('Anotar y subrayar');
  await page.locator('.lab-notebook textarea').fill('Contrastar la regla con el supuesto');
  await page.getByLabel('Revisar posible errata').check();
  await width(page);await click('Volver');await click('Reanudar lectura');
  await expect(page.locator('.lab-study h2')).toContainText('ejercicio 15');
  await click('Volver');await click('Mis marcas');
  await expect(page.locator('.lab-question-marks')).toContainText('Contrastar la regla');
  await page.locator('.lab-question-marks .k3-row').click();
  await expect(page.locator('.lab-study h2')).toContainText('ejercicio 15');
  await click('Volver');
  await click('Consultar anotaciones de mi cuenta');
  await expect(page.locator('.lab-question-marks')).toContainText('Nota anterior de teoría');
  await expect(page.locator('.lab-question-marks')).not.toContainText('Nota de otra oposición');
  await page.getByText('Nota anterior de teoría',{exact:true}).click();
  await page.locator('.lab-study summary').click();
  await expect(page.locator('.lab-study mark')).toHaveText('Decide');
  const raw=await page.evaluate(()=>JSON.stringify(localStorage));
  expect(raw).not.toMatch(/Decide la opción|Regla del ejercicio|kuantia.lab.v1\.|Nota anterior de teoría/);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · seguridad, recuperación sin pistas, reanudación, test reciente y repetición',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Crear mi test');
  await page.getByText('Rango y antigüedad',{exact:true}).click();
  await page.getByLabel('Desde el número').fill('11');await page.getByLabel('Hasta el número').fill('12');
  await page.getByRole('combobox',{name:'Orden',exact:true}).selectOption('number');
  await expect(page.locator('.ft-available')).toContainText('2 preguntas');
  await click('Empezar test');await click('Recordar sin pistas');
  await expect(page.locator('.qa-options')).toHaveCount(0);await click('Con seguridad');await click('Mostrar opciones');
  await page.locator('.qa-options button').nth(1).click();
  await expect(page.locator('.ft-coach')).toContainText('Te parecía segura');
  await click('Siguiente');await click('Guardar y salir');
  await expect(page.locator('.lab-return')).toContainText('2 / 2');
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));
  expect(saved).not.toMatch(/Decide la opción|Regla del ejercicio|correctAnswer|fixture-only/);
  await result.signIn();await click('Reanudar test');
  await expect(page.locator('.ft-question h2')).toContainText('ejercicio 12');
  await click('Al azar');await page.locator('.qa-options button').first().click();await click('Finalizar');
  await expect(page.locator('.ft-debrief')).toContainText('1 fallo con alta seguridad');
  await expect(page.locator('.ft-debrief')).toContainText('1 acierto con duda');
  await click('Repetir fallos y blancos · 1');
  await expect(page.locator('.ft-question h2')).toContainText('ejercicio 11');
  await click('Salir sin guardar');await click('Descartar bloque');
  await page.locator('.ft-switch [data-mode=errors]').click();
  await page.getByText('Rango y antigüedad',{exact:true}).click();
  await page.getByRole('combobox',{name:'Actividad',exact:true}).selectOption('1');
  await expect(page.locator('.ft-available')).toContainText('1 pregunta disponible');
  await click('Mi progreso');await expect(page.locator('.lab-return')).toHaveCount(0);
  await expect(page.locator('.lab-insights').first()).toContainText('1 / 1 · 100 %');
  await expect(page.locator('.lab-simulator')).toContainText('Simulador de nota neta');
  await width(page);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · serie de casos completa, lectura, cambio de enunciado y lectura sin resultados',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await page.locator('.ft-shortcuts [data-mode=cases]').click();
  await click('Todos los casos visibles · 33');
  await expect(page.locator('.ft-summary')).toContainText('176 preguntas');
  await click('Estudiar sin puntuar');
  await expect(page.locator('.lab-study h2').first()).toContainText('Trámite 1');
  await page.locator('.lab-study select').selectOption({label:'7'});
  await expect(page.locator('.lab-study h2').first()).toContainText('Trámite 2');
  await width(page);await click('Practicar este bloque');
  await expect(page.locator('.lab-case')).toContainText('Trámite 1');
  await click('Guardar y salir');await click('Reanudar test');
  await expect(page.locator('.ft-monitor')).toContainText('1 / 176');
  await click('Salir sin guardar');await click('Descartar bloque');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toMatch(/Gestiona un expediente|Regla del ejercicio|kuantia.lab.v1\./);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · la pausa del simulacro mantiene el plazo y la corrección diferida',async({page})=>{
  const start=Date.now();
  await page.clock.setFixedTime(new Date(start));
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Examinarme');await page.getByRole('button',{name:/50 preguntas/}).first().click();
  await click('Empezar simulacro');
  await page.locator('.qa-options button').first().click();
  await expect(page.locator('.lab-notebook')).toHaveCount(0);
  await click('Guardar · el reloj sigue');
  await page.clock.setFixedTime(new Date(start+76*60000));
  await click('Reanudar test');await expect(page.locator('.ft-debrief h1')).toContainText('1 de 50');
  await click('Ver mi nuevo plan');await expect(page.locator('.lab-return')).toHaveCount(0);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · elegir accesos y consultar pistas sin acreditar dominio',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Opciones');
  await page.getByText('Preferencias de estudio y examen',{exact:true}).click();
  await page.locator('.lab-settings').getByRole('button',{name:'Desafío',exact:true}).click();
  await page.getByLabel('Ofrecer mis notas en A tu medida').check();
  await width(page);await click('Cerrar');
  await expect(page.locator('.ft-shortcuts button')).toHaveCount(4);
  await click('Banco');
  await page.locator('.learn-grid summary').first().click();
  await click('Anotar y subrayar');
  await page.locator('.learn-grid textarea').first().fill('Regla personal de prueba');
  await click('Entrenar');await page.locator('.ft-switch [data-mode=custom]').click();
  await page.getByText('Rango y antigüedad',{exact:true}).click();
  await page.getByLabel('Hasta el número').fill('1');
  await click('Empezar test');await click('Mis pistas · Requiere repaso');
  await expect(page.locator('.ft-question')).toContainText('Regla personal de prueba');
  await page.locator('.qa-options button').first().click();
  await click('Finalizar');await expect(page.locator('.ft-debrief')).toContainText('1 acierto con duda');
  await click('Ver mi nuevo plan');
  await expect(page.locator('.lab-impact')).toContainText('1 con duda');
  await click('Opciones');await click('Borrar datos de prueba');await click('Confirmar borrado local');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toMatch(/Regla personal de prueba|kuantia.lab.prefs|kuantia.lab.notebook/);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · cobertura de las vistas nuevas entre 320 y 3440 px',async({page},testInfo)=>{
  test.skip(testInfo.project.name!=='desktop-chromium','El propio recorrido cambia el tamaño de pantalla');
  test.setTimeout(80000);
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  const responsive=async()=>{
    for(const w of [320,375,430,768,820,1024,1280,1440,1920,2560,3440]){
      await page.setViewportSize({width:w,height:820});
      await width(page);
      const icon=page.locator('.lab-landscape button svg');
      if(await icon.count()){
        const bounds=await icon.evaluate(el=>{
          const box=el.getBoundingClientRect(),button=el.closest('button')!.getBoundingClientRect();
          return box.height<=24&&box.x>=button.x&&box.right<=button.right&&box.y>=button.y&&box.bottom<=button.bottom;
        });
        expect(bounds).toBe(true);
      }
    }
  };
  await click('Opciones');await page.getByText('Preferencias de estudio y examen',{exact:true}).click();await responsive();await click('Cerrar');
  for(const name of ['Estudiar','Entrenar','Examinarme','Mi progreso']){
    await click(name);await expect(page.locator('.lab-landscape')).toBeVisible();await responsive();
  }
  await click('Entrenar');await click('Bloque corto · 5 preguntas');
  await click('Letra grande');await click('Enfocar');await responsive();
  await page.locator('.qa-options button').first().click();
  await click('Anotar y subrayar');await responsive();
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · series avanzadas, borrador aislado y reflexión privada',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Entrenar');await page.getByRole('button',{name:/Psicotécnicos y competencias/}).first().click();
  await click('Abrir series avanzadas');await width(page);
  await click('Competencias');await page.getByRole('button',{name:/Estilo de trabajo/}).click();
  await click('Iniciar bloque');await expect(page.locator('.lab-series')).toContainText('Respuestas privadas');
  await page.locator('.qa-options button').first().click();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toMatch(/kuantia.lab.series|reflection/);
  await page.locator('.lab-series .qa-back').first().click();await click('Descartar');
  await click('Psicotécnicos');await click('A contrarreloj');await click('Iniciar bloque');
  await page.locator('.qa-options button').first().click();await click('Guardar y salir');
  await expect(page.locator('.lab-series')).toContainText('Bloque guardado');
  await click('Continuar bloque');await expect(page.locator('.lab-series [role=timer]')).toBeVisible();
  await width(page);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

test('C1 3.5 · segunda vuelta sin anclaje, una sola entrega y ganancia neta',async({page})=>{
  const result=await prepare(page);
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).first().click();
  await click('Examinarme');await page.getByRole('button',{name:/50 preguntas/}).first().click();
  await click('Empezar simulacro');await click('Marcar duda');
  await page.locator('.qa-options button').nth(1).click();
  await click('Siguiente');await click('Segunda vuelta a ciegas · 1');
  await expect(page.locator('.qa-options [aria-pressed=true]')).toHaveCount(0);
  await expect(page.locator('.lab-signal')).toContainText('sin ver tu elección');
  await expect(page.getByText('Regla del ejercicio')).toHaveCount(0);
  await page.locator('.qa-options button').first().click();
  await click('Guardar · el reloj sigue');await click('Reanudar test');
  await click('Entregar');await click('Confirmar entrega');
  await expect(page.locator('.ft-debrief')).toContainText('Segunda vuelta a ciegas · +0,25 puntos sobre 10');
  const log=await page.evaluate(()=>JSON.parse(localStorage.getItem('kuantia.lab.v1.pilot-id')||'{}'));
  expect(log.trials.length).toBe(50);expect(log.sessions.length).toBe(1);
  expect(result.unexpected).toEqual([]);expect(result.crashes).toEqual([]);
});

import { expect,test, type Page } from '@playwright/test';
import { MOCK_QUESTIONS, setupMockQuantia } from './quantiaFixture';

async function open(page:Page){
  await setupMockQuantia(page,false,'gv_adm_c1_2026');
  let loads=0;
  await page.route('**/rpc/get_c1_personal_coach_bootstrap',route=>{
    loads++;
    return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{
      topics:[{id:'one',topic_number:1,title:'Constitución de prueba'},{id:'two',topic_number:2,title:'Solo manual'}],
      theory:[{id:'101',topicId:'one',number:1,origin:'own'}],
      cases:[],activity:[{eventId:'first',sessionId:'s1',questionId:'101',answeredAt:new Date(Date.now()-3600000).toISOString(),isCorrect:false}],
    }});
  });
  await page.route('**/rest/v1/preguntas?**',route=>route.request().method()==='GET'?route.fulfill({headers:{'access-control-allow-origin':'*'},json:[{...MOCK_QUESTIONS[0],pregunta:'Contenido de ensayo para C1',curriculum:'gv_adm_c1_2026',curriculum_key:'gv_adm_c1_2026',audit_status:'approved',question_origin:'own'}]}):route.fallback());
  await page.goto('/');
  const root=page.locator('.k3');
  await expect(root.getByRole('button',{name:/Tema 1 · Constitución de prueba · Reforzar/})).toBeVisible();
  return {root,loads:()=>loads};
}
test('Kuantia 3 · C1 conserva el contexto al cambiar de duración y conecta mapa, repaso y expediente',async({page})=>{
  const {root,loads}=await open(page);
  const initial=loads();
  for(const name of ['10 minutos','30 minutos','60 minutos']){
    const option=root.getByRole('button',{name,exact:true});
    await option.click();
    await expect(option).toHaveAttribute('aria-pressed','true');
  }
  expect(loads()).toBe(initial);
  await expect(root.locator('.k3-grid button')).toHaveCount(34);
  await root.locator('.k3-grid button').first().click();
  await expect(root.getByRole('button',{name:/Practicar tema/})).toBeVisible();
  await root.getByText('← Todos los temas').click();
  await root.getByRole('textbox').fill('constitucion');
  await expect(root.locator('.k3-topic')).toHaveCount(1);
  await root.getByRole('button',{name:'Mi progreso',exact:true}).click();
  await expect(root.getByText('Mi expediente')).toBeVisible();
  await expect(root.locator('.k3-metric').nth(1).locator('b')).toHaveText('0 %');
  await root.getByRole('button',{name:/Laboratorio de fallos/}).click();
  await expect(root.getByRole('button',{name:/Corregir 1/})).toBeVisible();
  expect(await root.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await root.getByRole('button',{name:/Relojes/}).click();
  await expect(page.locator('.qa-cards button[aria-pressed=true]')).toContainText('Relojes');
});
test('Kuantia 3 · el simulacro elegido abre la configuración sin arrancar el reloj',async({page})=>{
  const {root}=await open(page);
  await root.getByRole('button',{name:'Examinarme'}).click();
  await root.getByRole('button',{name:/100 preguntas/}).click();
  await expect(page.getByText(/Tiempo límite: 150 min/)).toBeVisible();
  await expect(page.getByText('Aceptar e iniciar')).toHaveCount(0);
});

test('Kuantia 3 · desde la sesión diaria hasta el expediente con preguntas hidratadas',async({page})=>{
  const {root}=await open(page);
  await root.getByRole('button',{name:'Empezar sesión'}).click();
  await expect(page.getByText('Contenido de ensayo para C1',{exact:true}).first()).toBeVisible();
  await page.getByText(/La libertad, la justicia, la igualdad y el pluralismo/).first().click();
  await page.getByRole('button',{name:/^Finalizar( test)?$/}).first().click();
  await expect(page.getByText('Bloque completado',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Ver mi expediente/}).click();
  await expect(root.getByRole('heading',{name:'Mi expediente'})).toBeVisible();
});

test('Mi semana C1 · respeta descanso, fecha y simulacro sin arrancar el reloj',async({page})=>{
  const {root}=await open(page);
  const week=root.locator('.kp-week');
  await expect(week.locator('.kp-days button')).toHaveCount(7);
  const edit=week.getByRole('button',{name:'Organizar'});
  const save=week.getByRole('button',{name:'Guardar semana'});
  const row=week.locator('.kp-fields').first();
  await edit.click();
  await row.locator('select').first().selectOption('0');
  await expect(row.locator('select').last()).toBeDisabled();
  await save.click();
  await expect(root.locator('.kp-scheduled h1')).toHaveText('Descanso');
  let release!:()=>void;
  const waitForChoice=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/rpc/get_my_exam_target',async route=>{
    await waitForChoice;
    await route.fulfill({headers:{'access-control-allow-origin':'*'},json:{
      curriculum:'gv_adm_c1_2026',exam_date:new Date(Date.now()+84*86400000).toISOString().slice(0,10),
      daily_review_capacity:20,daily_new_capacity:10,updated_at:new Date().toISOString(),
    }});
  });
  const returnToPlan=root.getByRole('button',{name:'Volver a mi plan semanal'});
  try{
    await page.reload();
    await expect(root.locator('.kp-scheduled h1')).toHaveText('Descanso');
    await root.getByRole('button',{name:'Practicar por mi cuenta'}).click();
    await expect(returnToPlan).toBeVisible();
  }finally{release();}
  await expect(root.getByRole('button',{name:/días para el examen/})).toBeVisible();
  await expect(returnToPlan).toBeVisible();
  await edit.click();
  await row.locator('select').first().selectOption('150');
  await row.locator('select').last().selectOption('exam');
  await save.click();
  await expect(root.locator('.kp-scheduled h1')).toHaveText('Simulacro');
  await root.locator('.kp-scheduled').getByRole('button',{name:'Preparar simulacro'}).click();
  await expect(page.getByText(/Tiempo límite: 150 min/)).toBeVisible();
  const pace=page.locator('.kp-exam-guide');
  await pace.locator('summary').click();
  await expect(pace.locator('li').last()).toContainText('15:00');
  await pace.getByRole('slider').press('Home');
  await expect(pace.locator('li').last()).toContainText('00:00');
  await expect(page.getByText(/Tiempo límite: 150 min/)).toBeVisible();
  await expect(page.getByText('Aceptar e iniciar')).toHaveCount(0);
});

test('Del fallo a la semana · ofrece una técnica, permite borrarla y conserva datos mínimos',async({page})=>{
  const {root}=await open(page);
  await root.getByRole('button',{name:'Empezar sesión'}).click();
  await page.getByText(/La solidaridad, la legalidad y la seguridad/).first().click();
  await page.getByRole('button',{name:/^Finalizar( test)?$/}).first().click();
  await page.locator('.kp-picks button').first().click();
  const reason=page.locator('.kp-reason');
  await reason.getByText('Confundí dos opciones').click();
  await expect(reason.getByRole('status')).toContainText('Compara las dos opciones');
  const data=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('kuantia.plan.v1.')).map(k=>JSON.parse(localStorage[k])));
  expect(data).toHaveLength(1);
  expect(Object.keys(data[0].entries[0]).sort()).toEqual(['day','question','reason','session']);
  await page.getByRole('button',{name:'Ajustar mi semana'}).click();
  await expect(root.locator('.kp-tip')).toContainText('Confundí dos opciones');
  await root.getByText('Borrar mis motivos guardados').click();
  await expect(root.locator('.kp-tip')).toHaveCount(0);
});

test('La oposición general comparte navegación, preferencias y acceso a la fecha',async({page})=>{
  await setupMockQuantia(page);
  await page.goto('/');
  const week=page.locator('.kp-week');
  await expect(page.getByTestId('today-plan-strip')).toHaveAttribute('data-hydrated','true');
  await expect(page.locator('.kp-route button').first()).toHaveAttribute('aria-current','page');
  await expect(week.locator('.kp-days button')).toHaveCount(7);
  await week.getByText('Organizar',{exact:true}).click();
  await expect(week.locator('option[value="aptitude"], option[value="case"]')).toHaveCount(0);
  await week.getByRole('button',{name:'Cerrar',exact:true}).click();
  await expect(week.locator('.kp-days')).toBeVisible();
  await week.locator('.kp-days button').first().click();
  await week.getByRole('button',{name:'Fecha de examen'}).click();
  await expect(page.locator('#settings-exam-date')).toBeFocused();
});

test('Asteko ordutegia eta praktika mistoa euskaraz',async({page})=>{
  await setupMockQuantia(page,false,'goi_teknikaria');
  await page.goto('/');
  const week=page.getByRole('region',{name:'Nire astea'});
  await expect(week.locator('.kp-days button')).toHaveCount(7);
  for(const name of await week.locator('.kp-days button>span:first-child').allTextContents())expect(['Gaur','Al','Ar','Az','Og','Or','Lr','Ig']).toContain(name);
  await week.getByRole('button',{name:'Antolatu'}).click();
  const day=week.locator('.kp-fields').first();
  await day.locator('select').first().selectOption('30');
  await day.locator('select').last().selectOption('mixed');
  await week.getByRole('button',{name:'Astea gorde'}).click();
  await expect(page.locator('.kp-scheduled h1')).toHaveText('Praktika mistoa');
  await page.locator('.kp-scheduled .kp-cta').click();
  await expect(page.locator('.q-practice-answer-count').first()).toContainText('erantzunda');
});

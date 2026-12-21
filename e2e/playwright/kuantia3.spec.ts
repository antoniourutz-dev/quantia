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
  await page.getByRole('button',{name:'Finalizar',exact:true}).first().click();
  await expect(page.getByText('Bloque completado',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Ver mi expediente/}).click();
  await expect(root.getByRole('heading',{name:'Mi expediente'})).toBeVisible();
});

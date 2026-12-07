import {expect,test,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function audit(page:Page){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const axe=await new AxeBuilder({page}).analyze();
 expect(axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
}
test.beforeEach(async({page})=>{
 await page.route(/https:\/\//,route=>route.abort());
});
test('GL-TEMA-QA — hierarchy, evidence map, calendar, persisted scope and exact review',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/checks/gold-guided-route/?state=thematic');
 const coach=page.getByRole('region',{name:'Tu sesión de hoy'});
 const primary=coach.getByRole('button',{name:'Estudiar este apartado'});
 await expect(primary).toBeVisible();
 const box=await primary.boundingBox();expect(box).not.toBeNull();expect(box!.y+box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
 const topic=page.getByRole('combobox',{name:'¿Qué quieres estudiar? · Recorrido de estudio'});
 await expect(topic.locator('optgroup option')).toHaveCount(34);
 await audit(page);
 const selectorBox=await topic.boundingBox();expect(selectorBox).not.toBeNull();expect(selectorBox!.y).toBeLessThan(box!.y);
 await topic.selectOption('30');
 const startTopic=coach.getByRole('button',{name:'Estudiar tema 30'});
 await expect(startTopic).toBeEnabled();
 expect(await page.getByText('Más opciones de estudio',{exact:true}).evaluate(el=>el.closest('details')?.open)).toBe(false);
 await expect(page.getByRole('combobox',{name:'Apartado de estudio'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Activar modo repaso'})).toHaveCount(0);
 await page.getByText('Más opciones de estudio',{exact:true}).click();
 await page.getByRole('combobox',{name:'Apartado de estudio'}).selectOption('E01');
 await expect(page.getByRole('combobox',{name:'Conocimiento concreto'})).toBeEnabled();
 expect(await page.getByText('Más opciones de estudio',{exact:true}).evaluate(el=>el.closest('details')?.open)).toBe(true);
 await page.getByRole('combobox',{name:'Conocimiento concreto'}).selectOption('T30-E01-R002');
 await expect(primary).toBeEnabled();
 await page.evaluate(()=>window.scrollTo(0,0));
 const detailBox=await primary.boundingBox();expect(detailBox).not.toBeNull();expect(detailBox!.y).toBeGreaterThanOrEqual(0);expect(detailBox!.y+detailBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
 await page.getByText('Mapa de conocimientos',{exact:true}).click();
 const map=page.getByRole('region',{name:'Mapa de conocimientos GOLD'});
 await expect(map.getByRole('heading',{name:'Tema 30 · Apartados y conocimientos'})).toBeVisible();
 await map.getByRole('combobox',{name:'Filtrar mapa de conocimientos'}).selectOption('difficulty');
 await map.getByText('Concepto y requisitos · 2 familias',{exact:true}).click();
 await expect(map.getByRole('button',{name:'Estudiar conocimiento: Requisitos del acto administrativo'})).toBeVisible();
 await expect(map.getByRole('button',{name:'Estudiar conocimiento: Concepto del acto'})).toHaveCount(0);
 await audit(page);
 await page.getByText('Mapa de conocimientos',{exact:true}).click();
 await page.getByText('Calendario de repasos',{exact:true}).click();
 const input=page.getByLabel('Fecha de examen',{exact:true});
 await input.fill('2026-12-10');
 await page.getByRole('button',{name:'Guardar fecha'}).click();
 await expect(page.getByText(/Días hasta el examen: 5/)).toBeVisible();
 await expect(input).toHaveValue('2026-12-10');
 await page.getByRole('button',{name:'Activar modo repaso'}).click();
 await expect(page.getByRole('button',{name:'Comenzar repaso'})).toBeEnabled();
 await page.reload();
 await expect(page.getByRole('combobox',{name:'¿Qué quieres estudiar? · Recorrido de estudio'})).toHaveValue('30');
 await page.getByText('Más opciones de estudio',{exact:true}).click();
 await expect(page.getByRole('combobox',{name:'Conocimiento concreto'})).toHaveValue('T30-E01-R002');
 await expect(page.getByRole('button',{name:'Volver al aprendizaje'})).toBeVisible();
 await page.getByText('Calendario de repasos',{exact:true}).click();
 await expect(input).toHaveValue('2026-12-10');
 await audit(page);
 await page.getByRole('button',{name:'Comenzar repaso'}).click();
 await expect(page.getByText('Destino simulado: Práctica · 3003',{exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
test('GL-TEMA-QA — active assignment stays resumable after choosing a different topic and review mode',async({page})=>{
 await page.goto('/checks/gold-guided-route/?state=thematic-active');
 const resume=page.getByRole('button',{name:'Retomar lectura'});
 await expect(resume).toBeEnabled();
 await page.getByRole('combobox',{name:'¿Qué quieres estudiar? · Recorrido de estudio'}).selectOption('30');
 await page.getByText('Más opciones de estudio',{exact:true}).click();
 await page.getByRole('button',{name:'Activar modo repaso'}).click();
 await expect(page.getByText(/Próximo bloque: repaso/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Comenzar repaso'})).toHaveCount(0);
 await expect(resume).toBeEnabled();
 await audit(page);
 await resume.click();
 await expect(page.getByText('Destino simulado: Manual · Tema 1 · T01-E01-R001',{exact:true})).toBeVisible();
});

test('GOLD simple topic entry — select Tema 30 and start without advanced decisions',async({page})=>{
 await page.goto('/checks/gold-guided-route/?state=thematic-fresh');
 const selector=page.getByRole('combobox',{name:'¿Qué quieres estudiar? · Recorrido de estudio'});
 await selector.selectOption('30');
 const start=page.getByRole('button',{name:'Estudiar tema 30'});
 await expect(start).toBeEnabled();
 await expect(page.getByRole('combobox',{name:'Apartado de estudio'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Activar modo repaso'})).toHaveCount(0);
 await start.click();
 await expect(page.getByText('Destino simulado: Manual · Tema 30 · T30-E01-R001',{exact:true})).toBeVisible();
});

test('GOLD simple topic entry — continue the selected topic with its due review',async({page})=>{
 await page.goto('/checks/gold-guided-route/?state=thematic');
 const selector=page.getByRole('combobox',{name:'¿Qué quieres estudiar? · Recorrido de estudio'});
 await selector.selectOption('30');
 const start=page.getByRole('button',{name:'Estudiar tema 30'});
 await expect(start).toBeEnabled();
 await expect(page.getByRole('heading',{name:'Repasamos lo anterior'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Activar modo repaso'})).toHaveCount(0);
 await start.click();
 await expect(page.getByText('Destino simulado: Práctica · 3001',{exact:true})).toBeVisible();
});

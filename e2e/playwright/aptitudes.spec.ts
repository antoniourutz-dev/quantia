import { test, expect, type Page } from '@playwright/test';
import { setupMockQuantia } from './quantiaFixture';

const c1='gv_adm_c1_2026';
const open = async(page:Page)=>{
  await setupMockQuantia(page,false,c1);
  await page.goto('/');
  await page.getByRole('button',{name:/Psicotécnicos y competencias/}).first().click();
  await expect(page.getByText('Prueba las ocho aptitudes')).toBeVisible();
};
const fits=async(page:Page)=>{
  expect(await page.locator('.qa-studio').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
};
test('C1 · realiza ocho familias, guarda, corrige y sincroniza sin duplicar intentos',async({page})=>{
  const writes:unknown[][]=[];
  page.on('request',req=>{
    if(req.url().includes('c1_aptitude_results')&&req.method()==='POST')writes.push(req.postDataJSON());
  });
  await open(page);
  await fits(page);
  await page.getByRole('button',{name:'Iniciar bloque'}).click();
  const studio=page.locator('.qa-studio');
  for(let i=0;i<8;i++){
    const buttons=studio.locator('.qa-options button');
    await expect(buttons).toHaveCount(4);
    await fits(page);
    await buttons.first().click();
    await expect(studio.locator('.qa-note')).toBeVisible();
    if(i===2){
      await studio.getByText('Guardar y salir').click();
      await page.reload();
      await page.getByRole('button',{name:/Psicotécnicos y competencias/}).first().click();
      await studio.getByText('Continuar bloque').click();
      await expect(studio.locator('.qa-note')).toBeVisible();
    }
    await studio.getByText(i===7?'Finalizar':'Siguiente',{exact:true}).click();
  }
  await expect(studio.getByText('Corrección explicada')).toBeVisible();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0]).toHaveLength(8);
  await studio.getByText('Volver al entrenamiento').click();
  await studio.getByRole('button',{name:'Progreso'}).click();
  await expect(studio.locator('.qa-score')).toHaveCount(8);
});
test('C1 · respuestas de reflexión solo en memoria',async({page})=>{
  const writes:string[]=[];
  page.on('request',r=>{if(r.url().includes('c1_aptitude_results')&&r.method()==='POST')writes.push(r.url());});
  await open(page);
  const el=page.locator('.qa-studio');
  await el.getByText('Competencias',{exact:true}).click();
  await el.getByText('Estilo de trabajo',{exact:true}).click();
  await el.getByText('Iniciar bloque').click();
  for(let i=0;i<16;i++){
    await el.locator('.qa-options button').first().click();
    await el.getByText(i===15?'Finalizar':'Siguiente',{exact:true}).click();
  }
  await el.getByText('Cerrar y borrar respuestas').click();
  expect(writes).toEqual([]);
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.aptitudes.')).map(k=>localStorage.getItem(k)).join(''))).not.toContain('reflection');
});
test('Otras oposiciones · búsqueda de secciones y aislamiento de C1',async({page})=>{
  await setupMockQuantia(page);
  await page.goto('/');
  await expect(page.getByTestId('original-home')).toBeVisible();
  await expect(page.getByText('Psicotécnicos y competencias')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  const dialog=page.getByRole('dialog',{name:'Ir a una sección'});
  await dialog.getByRole('searchbox').fill('psicotecnicos');
  await expect(dialog.getByRole('status')).toBeVisible();
  await dialog.getByRole('searchbox').fill('ajustes');
  await dialog.getByRole('searchbox').press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('original-home')).toHaveCount(0);
});

test('C1 · el reloj vence aunque el bloque esté cerrado y se pueden recuperar omisiones',async({page})=>{
  await open(page);
  const el=page.locator('.qa-studio');
  await el.getByText('Relojes',{exact:true}).click();
  await el.getByText('A contrarreloj',{exact:true}).click();
  await el.getByText('Iniciar bloque').click();
  await expect(el.getByRole('timer')).toBeVisible();
  await el.locator('.qa-options button').first().click();
  await expect(el.locator('.qa-note')).toHaveCount(0);
  await el.getByText('Guardar y salir').click();
  await page.evaluate(()=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith('kuantia.c1.aptitudes.'))!;
    const book=JSON.parse(localStorage.getItem(key)!);
    book.draft.deadline=Date.now()-4000;
    localStorage.setItem(key,JSON.stringify(book));
  });
  await page.reload();
  await page.getByRole('button',{name:/Psicotécnicos y competencias/}).first().click();
  await el.getByText('Ver resultado').click();
  await expect(el.getByText(/4 sin responder/)).toBeVisible();
  await el.getByText(/Repetir pendientes/).click();
  await expect(el.getByText('Ver pista')).toBeVisible();
});

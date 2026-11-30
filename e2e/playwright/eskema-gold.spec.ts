import { expect,test } from '@playwright/test';
test('GOLD overview, timeline, recall and targeted retry',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Constitución · estructura del Tema 01'})).toBeVisible();
 await page.getByRole('button',{name:/Ampliar Derechos y libertades/}).first().click();
 await page.getByRole('button',{name:/Libertad personal: tiempo y garantías/}).click();
 await expect(page.getByRole('heading',{name:/Detención preventiva ordinaria/})).toBeVisible();
 await expect(page.getByText('≤ 72 horas',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Practicar de memoria'}).click();
 await expect(page.getByRole('heading',{name:/Las 72 horas/})).toBeVisible();
 await page.getByRole('textbox').fill('Tiempo estrictamente necesario');
 await page.getByRole('button',{name:'Comprobar respuesta'}).click();
 await expect(page.getByText('Respuesta de referencia')).toBeVisible();
 await page.getByRole('button',{name:'Necesito repasar'}).click();
 for(let i=0;i<2;i++){await page.getByRole('button',{name:'Comprobar respuesta'}).click();await page.getByRole('button',{name:'Lo recordé'}).click();}
 await expect(page.getByText('Ronda terminada')).toBeVisible();
 await page.getByRole('button',{name:'Repetir las falladas (1)'}).click();
 await expect(page.getByRole('heading',{name:/Las 72 horas/})).toBeVisible();
 await expect(page.getByText('Respuesta de referencia')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(2);
 expect(errors).toEqual([]);
});

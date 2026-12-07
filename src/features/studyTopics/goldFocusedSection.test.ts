import {describe,it,expect} from 'vitest';
import {goldFocusedSection} from './goldFocusedSection';
const a='T01-E01-R004',b='T01-E01-R005';
const title=(id:string,label:string)=>'### '+label+' <a id="'+id+'"></a>';
describe('GOLD focused manual',()=>{
 it('extracts exactly the assigned section and keeps its subheadings and tables',()=>{
  const md=['## Tema anterior','No incluir',title(a,'1.4 Derechos'),'Texto asignado','#### Detalle','| A | B |','|---|---|','| 1 | 2 |',title(b,'1.5 Otros derechos'),'No incluir tampoco'].join('\n');
  const part=goldFocusedSection(md,a);
  expect(part).toContain('Texto asignado');expect(part).toContain('#### Detalle');expect(part).toContain('| 1 | 2 |');expect(part).not.toContain('No incluir');expect(part).not.toContain(b);
 });
 it('supports standalone bold titles and stops at the next exact anchor',()=>{
  const md=['**Derechos** <a id="'+a+'"></a> `R004`','Lectura propia','**Siguiente** <a id="'+b+'"></a>','Otro contenido'].join('\n');
  const part=goldFocusedSection(md,a);
  expect(part).toContain('**Derechos** <a id="'+a+'"></a>');expect(part).toContain('Lectura propia');expect(part).not.toContain('Otro contenido');
 });
 it('never falls back to the full manual for a missing, duplicated or fenced target',()=>{
  expect(goldFocusedSection('Manual completo',a)).toBeNull();
  expect(goldFocusedSection([title(a,'A'),title(a,'B')].join('\n'),a)).toBeNull();
  expect(goldFocusedSection(['~~~',title(a,'A'),'~~~'].join('\n'),a)).toBeNull();
 });
});

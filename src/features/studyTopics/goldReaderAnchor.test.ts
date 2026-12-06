import {afterEach,describe,it,expect,vi} from 'vitest';
import {createElement} from 'react';
import {cleanup,render} from '@testing-library/react';
import MarkdownBody from './MarkdownBody';
import {applyMarks,clearMarks} from './annotationDom';
import {goldReaderHeading,locateGoldReaderHeading} from './goldReaderAnchor';
afterEach(cleanup);
function reader(){
 const container=document.createElement('div'),root=document.createElement('article');
 container.append(root);root.innerHTML='<h3 id="T01-E03-R022">Artículo 9</h3><h3 id="T01-E03-R023">Otro apartado</h3>';
 return {container,root};
}
describe('GOLD reader exact anchor',()=>{
 it('uses only the exact anchored heading and never a similar section',()=>{
  const {root}=reader();expect(goldReaderHeading(root,'T01-E03-R022')?.textContent).toBe('Artículo 9');
  expect(goldReaderHeading(root,'T01-E03-R024')).toBeNull();
 });
 it('supports an anchor nested in a heading and rejects duplicate or unanchored content',()=>{
  const {root}=reader();root.innerHTML='<h3><a id="T01-E03-R022"></a>Artículo 9</h3>';
  expect(goldReaderHeading(root,'T01-E03-R022')?.tagName).toBe('H3');
  root.insertAdjacentHTML('beforeend','<h3 id="T01-E03-R022">Duplicado</h3>');expect(goldReaderHeading(root,'T01-E03-R022')).toBeNull();
  root.innerHTML='<p id="T01-E03-R022">Texto</p>';expect(goldReaderHeading(root,'T01-E03-R022')).toBeNull();
 });
 it.each([
  ['T33-E01-R069','Art.59 Ley3/2022 — actos y recursos (nueva regla R069)',''],
  ['T33-E02-R070','Tramitación de revisión (apoyo didáctico, R070)',''],
  ['T33-E02-R071','Funcionamiento consultivo (Ley9/2004, arts.26–27, R071)',''],
  ['T34-E02-R073','Acción de regreso: garantías de decisión (R073)','`R073`'],
 ])('finds published bold title %s after the real Markdown renderer', (anchor,title,code)=>{
  const body='## Apartado anterior\n\n**'+title+'** <a id="'+anchor+'"></a>'+code+'\n\nContenido del apartado.';
  const {container}=render(createElement('article',{},createElement(MarkdownBody,{body})));
  const root=container.querySelector('article')!,target=goldReaderHeading(root,anchor)!;
  expect(target?.tagName).toBe('P');expect(target.querySelector('strong')?.textContent).toBe(title);
  expect(target.querySelector('a')?.id).toBe(anchor);
  applyMarks(root,[{id:'saved-highlight',spans:[{b:target.dataset.b!,s:0,e:target.textContent!.length}],className:'sr-hl-yellow'}]);
  expect(target.querySelector('mark[data-ann]')).not.toBeNull();
  expect(goldReaderHeading(root,anchor)).toBe(target);
  container.scrollTop=100;
  container.getBoundingClientRect=()=>({top:120} as DOMRect);
  target.getBoundingClientRect=()=>({top:520} as DOMRect);
  const focus=vi.spyOn(target,'focus');
  expect(locateGoldReaderHeading(root,container,anchor,true)).toBe(true);
  expect(container.scrollTop).toBe(484);
  expect(focus).toHaveBeenCalledWith({preventScroll:true});
  expect(target.tabIndex).toBe(-1);
  clearMarks(root);expect(goldReaderHeading(root,anchor)).toBe(target);
 });
 it('rejects generic paragraphs, inline emphasis, empty titles, links and mismatched codes',()=>{
  const {root}=reader(),anchor='T34-E02-R073',tag='<a id="'+anchor+'"></a>';
  for(const body of ['Texto '+tag,'Texto <strong>Título</strong> '+tag,'<strong>Título</strong> '+tag+' texto',
   '<strong> </strong>'+tag,'<strong>Título</strong>'+tag+'<code>R072</code>',
   '<strong>Título</strong><a id="'+anchor+'" href="#otro"></a>',
   '<strong>Título</strong><a id="'+anchor+'">enlace</a>',tag+'<strong>Título</strong>']){
   root.innerHTML='<p>'+body+'</p>';
   expect(goldReaderHeading(root,anchor)).toBeNull();
  }
  root.innerHTML='<p><strong>Título</strong>'+tag+'</p><h3 id="'+anchor+'">Duplicado</h3>';
  expect(goldReaderHeading(root,anchor)).toBeNull();
 });
 it('does not turn a bold sentence within a larger Markdown paragraph into a heading',()=>{
  const anchor='T34-E02-R073',body='**Título** <a id="'+anchor+'"></a>\nTexto de la misma frase.';
  const {container}=render(createElement('article',{},createElement(MarkdownBody,{body})));
  expect(goldReaderHeading(container.querySelector('article')!,anchor)).toBeNull();
 });
 it('aligns the reading container without scrolling the outer page',()=>{
  const {container,root}=reader();container.scrollTop=100;
  const target=goldReaderHeading(root,'T01-E03-R022')!;
  container.getBoundingClientRect=()=>({top:120} as DOMRect);
  target.getBoundingClientRect=()=>({top:520} as DOMRect);
  expect(locateGoldReaderHeading(root,container,'T01-E03-R022')).toBe(true);
  expect(container.scrollTop).toBe(484);
  expect(locateGoldReaderHeading(root,container,'T01-E03-R024')).toBe(false);expect(container.scrollTop).toBe(484);
 });
});

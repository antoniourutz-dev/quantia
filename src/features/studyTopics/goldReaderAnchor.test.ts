import {describe,it,expect} from 'vitest';
import {goldReaderHeading,locateGoldReaderHeading} from './goldReaderAnchor';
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

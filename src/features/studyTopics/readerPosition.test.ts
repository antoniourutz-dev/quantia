import {afterEach,describe,expect,it,vi} from 'vitest';
import {preserveReaderPosition} from './readerPosition';

afterEach(()=>{document.body.replaceChildren();vi.unstubAllGlobals();});

function fixture(){
 const container=document.createElement('div'),root=document.createElement('article');
 root.innerHTML='<h3 data-b="one">Apartado</h3><p data-b="two">Texto que el alumno está leyendo</p>';
 container.append(root);document.body.append(container);
 let width=1000,height=600,top=100,scale=1,resize!:()=>void,disconnected=false;
 vi.stubGlobal('ResizeObserver',class {constructor(callback:()=>void){resize=callback;}observe(){}disconnect(){disconnected=true;}});
 Object.defineProperties(container,{clientWidth:{get:()=>width},clientHeight:{get:()=>height}});
 Object.defineProperties(root,{clientWidth:{get:()=>width},scrollHeight:{get:()=>6000*scale}});
 container.getBoundingClientRect=()=>({top,bottom:top+height} as DOMRect);
 const blocks=Array.from(root.children) as HTMLElement[];
 blocks.forEach((block,i)=>{block.getBoundingClientRect=()=>{
  const y=top+(i?1500:1000)*scale-container.scrollTop,h=(i?200:40)*scale;
  return {top:y,bottom:y+h,height:h} as DOMRect;
 };});
 return {container,root,blocks,resize:()=>resize(),resizeTo:(w:number,s:number)=>{width=w;scale=s;},moveHeader:()=>{top=180;height=520;},disconnected:()=>disconnected};
}

describe('reader position through reflow',()=>{
 it('keeps the guided heading at the same reading inset despite an early resize scroll event',()=>{
  const f=fixture();f.container.scrollTop=984;const stop=preserveReaderPosition(f.root,f.container);
  f.resizeTo(375,3);f.container.dispatchEvent(new Event('scroll'));f.resize();
  expect(f.container.scrollTop).toBe(2984);expect(f.blocks[0].getBoundingClientRect().top).toBe(116);
  stop();expect(f.disconnected()).toBe(true);expect(f.container.style.overflowAnchor).toBe('');
 });
 it('preserves where the learner scrolled instead of returning to the original heading',()=>{
  const f=fixture();f.container.scrollTop=984;const stop=preserveReaderPosition(f.root,f.container);
  f.container.scrollTop=1484;f.container.dispatchEvent(new Event('scroll'));
  f.resizeTo(375,3);f.resize();
  expect(f.container.scrollTop).toBe(4484);expect(f.blocks[1].getBoundingClientRect().top).toBe(116);
  stop();
 });
 it('keeps the place within a partially visible paragraph and handles height-only changes',()=>{
  const f=fixture();f.container.scrollTop=1584;const stop=preserveReaderPosition(f.root,f.container);
  f.resizeTo(375,2);f.resize();expect(f.container.scrollTop).toBe(3184);
  const visibleFraction=(116-f.blocks[1].getBoundingClientRect().top)/f.blocks[1].getBoundingClientRect().height;
  expect(visibleFraction).toBe(0.5);f.moveHeader();f.resize();expect(f.container.scrollTop).toBe(3184);
  stop();
 });
});

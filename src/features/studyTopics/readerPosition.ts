import {BLOCK_ATTR} from './annotationDom';

type Bookmark={node:HTMLElement;fraction:number;top:number};

/** Preserve the visible text block through reflow, rather than a scroll percentage
 * or the original GOLD recommendation (the learner may have read further). */
export function preserveReaderPosition(root:HTMLElement,container:HTMLElement):()=>void{
 if(typeof ResizeObserver==='undefined')return ()=>{};
 const size=()=>[container.clientWidth,container.clientHeight,root.clientWidth,root.scrollHeight].join(':');
 let dimensions=size();
 const capture=():Bookmark|null=>{
  const viewport=container.getBoundingClientRect(),line=viewport.top+16;
  const article=root.getBoundingClientRect();
  const hit=root.ownerDocument.elementFromPoint?.(article.left+article.width/2,line)?.closest<HTMLElement>(`[${BLOCK_ATTR}]`);
  // Hit testing avoids scanning a long manual on every scroll. White gaps
  // between blocks fall back to the next visible block.
  const candidates=hit&&root.contains(hit)?[hit]:root.querySelectorAll<HTMLElement>(`[${BLOCK_ATTR}]`);
  for(const node of candidates){
   const rect=node.getBoundingClientRect();
   if(rect.height<=0||rect.bottom<=line||rect.top>=viewport.bottom)continue;
   return rect.top<line?{node,fraction:(line-rect.top)/rect.height,top:16}:{node,fraction:0,top:rect.top-viewport.top};
  }
  return null;
 };
 let bookmark=capture();
 const previousAnchoring=container.style.overflowAnchor;
 container.style.overflowAnchor='none';
 const onScroll=()=>{
  // A resize can emit a scroll before its observer callback. Keep the bookmark
  // captured in the old layout until that callback has restored it.
  if(size()===dimensions)bookmark=capture();
 };
 const observer=new ResizeObserver(()=>{
  const next=size();
  if(next===dimensions)return;
  dimensions=next;
  if(bookmark&&root.contains(bookmark.node)){
   const rect=bookmark.node.getBoundingClientRect();
   container.scrollTop+=rect.top+rect.height*bookmark.fraction-container.getBoundingClientRect().top-bookmark.top;
  }
  bookmark=capture();
 });
 observer.observe(container);observer.observe(root);
 container.addEventListener('scroll',onScroll,{passive:true});
 return ()=>{
  observer.disconnect();container.removeEventListener('scroll',onScroll);
  container.style.overflowAnchor=previousAnchoring;
 };
}

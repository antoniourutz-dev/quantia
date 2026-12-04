/** Resolve only the exact published heading, never a similar title or another section. */
export function goldReaderHeading(root:HTMLElement,anchor:string):HTMLElement|null{
 if(!/^T\d{2}-E\d{2}-R\d{3}$/.test(anchor))return null;
 const matches=Array.from(root.querySelectorAll<HTMLElement>('[id]')).filter(node=>node.id===anchor);
 if(matches.length!==1)return null;
 const heading=matches[0].closest<HTMLElement>('h1,h2,h3,h4,h5,h6');
 return heading&&root.contains(heading)?heading:null;
}
/** Scroll the reader itself, not the page or a parent dialog. */
export function locateGoldReaderHeading(root:HTMLElement,container:HTMLElement,anchor:string,focus=false):boolean{
 const heading=goldReaderHeading(root,anchor);
 if(!heading||!container.contains(heading))return false;
 if(focus){heading.tabIndex=-1;heading.focus({preventScroll:true});}
 container.scrollTop=Math.max(0,container.scrollTop+heading.getBoundingClientRect().top-container.getBoundingClientRect().top-16);
 return true;
}

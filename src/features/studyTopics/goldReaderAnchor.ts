// Reader annotations wrap text with mark[data-ann] without changing the title.
const titleText=(node:Node):boolean=>node.nodeType===Node.TEXT_NODE||
 node instanceof HTMLElement&&node.tagName==='MARK'&&node.hasAttribute('data-ann')&&Array.from(node.childNodes).every(titleText);

/** Resolve only the exact published heading or standalone bold title. */
export function goldReaderHeading(root:HTMLElement,anchor:string):HTMLElement|null{
 if(!/^T\d{2}-E\d{2}-R\d{3}$/.test(anchor))return null;
 const matches=Array.from(root.querySelectorAll<HTMLElement>('[id]')).filter(node=>node.id===anchor);
 if(matches.length!==1)return null;
 const heading=matches[0].closest<HTMLElement>('h1,h2,h3,h4,h5,h6');
 if(heading&&root.contains(heading))return heading;
 // Four immutable published titles use **Title** <a id="…"></a>, with an
 // optional matching rule code. Ordinary paragraphs must never become targets.
 const target=matches[0],paragraph=target.parentElement;
 if(target.tagName!=='A'||target.hasAttribute('href')||target.childNodes.length||paragraph?.tagName!=='P'||!root.contains(paragraph))return null;
 const parts=Array.from(paragraph.childNodes).filter(node=>!titleText(node)||!!node.textContent?.trim());
 if(parts.length<2||parts.length>3||parts[1]!==target)return null;
 const title=parts[0];
 if(!(title instanceof HTMLElement)||title.tagName!=='STRONG'||!title.textContent?.trim()||
  !Array.from(title.childNodes).every(titleText))return null;
 const code=parts[2];
 if(code&&(!(code instanceof HTMLElement)||code.tagName!=='CODE'||code.textContent!==anchor.slice(-4)||
  !Array.from(code.childNodes).every(titleText)))return null;
 return paragraph;
}
/** Scroll the reader itself, not the page or a parent dialog. */
export function locateGoldReaderHeading(root:HTMLElement,container:HTMLElement,anchor:string,focus=false):boolean{
 const heading=goldReaderHeading(root,anchor);
 if(!heading||!container.contains(heading))return false;
 if(focus){heading.tabIndex=-1;heading.focus({preventScroll:true});}
 container.scrollTop=Math.max(0,container.scrollTop+heading.getBoundingClientRect().top-container.getBoundingClientRect().top-16);
 return true;
}

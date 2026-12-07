import {hasGoldManualAnchor} from '../../lib/goldCoachPlan';
import {buildStudentViewContext,toStudentView} from './studentView';

/** Exact slice of an immutable published source, never the entire topic as a fallback. */
export function goldFocusedSection(body:string,anchor:string):string|null{
 if(!hasGoldManualAnchor(body,anchor))return null;
 const lines=body.replace(/\r\n/g,'\n').split('\n');
 const tag='<a id="'+anchor+'"></a>';
 let fence:{char:string;length:number}|null=null,start=-1,level=0,end=lines.length;
 for(let i=0;i<lines.length;i++){
   const line=lines[i],mark=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
   if(fence){if(mark&&mark[1][0]===fence.char&&mark[1].length>=fence.length&&!mark[2].trim())fence=null;continue;}
   if(mark){fence={char:mark[1][0],length:mark[1].length};continue;}
   const heading=line.match(/^(#{1,6})\s/);
   if(start<0){if(line.includes(tag)&&hasGoldManualAnchor(line,anchor)){start=i;level=heading?.[1].length??4;}continue;}
   const other=line.match(/<a id="(T\d{2}-E\d{2}-R\d{3})"><\/a>/);
   if((other&&hasGoldManualAnchor(line,other[1]))||(heading&&heading[1].length<=level)){end=i;break;}
 }
 if(start<0)return null;
 const title=lines[start].replace(new RegExp('\\s+`'+anchor.slice(-4)+'`\\s*$'),'');
 const display=[title,...lines.slice(start+1,end)].join('\n').trim();
 return display?toStudentView(display,buildStudentViewContext(anchor.slice(0,3),body,null),'manual'):null;
}

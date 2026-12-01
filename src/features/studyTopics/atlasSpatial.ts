/** Data-only spatial diagram: no HTML, arbitrary SVG, URLs or executable input. */
export type SpatialScene = 'office-workstation-v1';
export type SpatialPoint = {
 id:string; label:string; x:number; y:number; article:string; anchor:string;
 rule:string; guidance?:string; prompt:string; casePrompt:string; caseFeedback:string;
};
export interface SpatialVisual {
 type:'spatial'; heading:string; note:string; scene:SpatialScene;
 points:SpatialPoint[];
}
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=1500;
const coord=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=6&&x<=94;
export function validSpatialVisual(value:unknown):value is SpatialVisual{
 if(!obj(value)||value.type!=='spatial'||value.scene!=='office-workstation-v1'||!text(value.heading)||!text(value.note)||!Array.isArray(value.points)||value.points.length<2||value.points.length>12)return false;
 const seen=new Set<string>();
 return value.points.every(p=>{
  if(!obj(p)||!text(p.id)||!/^[a-z0-9-]{1,40}$/.test(p.id)||seen.has(p.id)||!coord(p.x)||!coord(p.y)||!text(p.label)||!text(p.article)||!text(p.anchor)||!/^T\d{2}-E\d{2}-R\d{3}$/.test(p.anchor)||!text(p.rule)||!text(p.prompt)||!text(p.casePrompt)||!text(p.caseFeedback)||(p.guidance!==undefined&&!text(p.guidance)))return false;
  seen.add(p.id);return true;
 });
}

import { validSpatialVisual, type SpatialVisual } from './atlasSpatial';
/** Additive presentation metadata for atlas 1.2.0. Original blocks remain the accessible fallback. */
export interface NormativeContext {
 notice: string;
 recall_policy: 'contextual' | 'study-only';
 regimes: { label:string; effective_from?:string; effective_until?:string; detail:string }[];
}
export interface ComparisonVisual {
 type:'comparison'; heading:string; note:string; unit:string;
 segments:{label:string; tone:'first'|'second'|'third'|'fourth'}[];
 rows:{label:string; values:number[]; total:number}[];
}
export interface ClocksVisual {
 type:'clocks'; heading:string; note:string;
 columns:string[];
 clocks:{label:string; start:string; durations:string[]; condition:string}[];
}
export interface AtlasMotorPresentation {
 normative?:NormativeContext;
 visuals?: (ComparisonVisual|ClocksVisual|SpatialVisual)[];
}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=2000;
const arr=(v:unknown,max:number,p:(x:unknown)=>boolean):v is unknown[]=>Array.isArray(v)&&v.length>0&&v.length<=max&&v.every(p);
const date=(v:unknown):v is string=>{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;
};
function norm(v:unknown):boolean{
 return obj(v)&&str(v.notice)&&['contextual','study-only'].includes(String(v.recall_policy))
 &&arr(v.regimes,8,r=>obj(r)&&str(r.label)&&str(r.detail)
 &&(r.effective_from===undefined||date(r.effective_from))&&(r.effective_until===undefined||date(r.effective_until))
 &&(!(typeof r.effective_from==='string'&&typeof r.effective_until==='string')||r.effective_from<=r.effective_until));
}
function comparison(v:Record<string,unknown>):boolean{
 if(!str(v.unit)||!arr(v.segments,4,s=>obj(s)&&str(s.label)&&['first','second','third','fourth'].includes(String(s.tone))))return false;
 const n=v.segments.length;
 return arr(v.rows,12,r=>{
 if(!obj(r)||!str(r.label)||!Array.isArray(r.values)||r.values.length!==n||!r.values.every(x=>typeof x==='number'&&Number.isInteger(x)&&x>=0&&x<=10000))return false;
 const total=r.values.reduce((a:number,b:number)=>a+b,0);return total>0&&r.total===total;
 });
}
function clocks(v:Record<string,unknown>):boolean{
 if(!arr(v.columns,6,str))return false;
 const n=v.columns.length;
 return arr(v.clocks,8,c=>obj(c)&&str(c.label)&&str(c.start)&&str(c.condition)&&Array.isArray(c.durations)&&c.durations.length===n&&c.durations.every(str));
}
export function validMotorPresentation(v:unknown):boolean{
 if(!obj(v)||(v.normative===undefined&&v.visuals===undefined))return false;
 return (v.normative===undefined||norm(v.normative))&&(v.visuals===undefined||arr(v.visuals,4,x=>obj(x)&&str(x.heading)&&str(x.note)&&(x.type==='comparison'?comparison(x):x.type==='clocks'?clocks(x):x.type==='spatial'?validSpatialVisual(x):false)));
}

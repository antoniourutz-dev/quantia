import type { AtlasBlock, AtlasSheet } from './atlas';

export type RecallKind = 'question' | 'enumeration' | 'article' | 'contrast';
export type RecallTask = {id:string; kind:RecallKind; prompt:string; reference:string[]; exactArticle?:string};
export type RecallFilter = 'all' | RecallKind;
export type RecallRating = 'remembered' | 'review' | 'revealed';
const clean=(s:string)=>s.trim().replace(/\s+/g,' ');
const key=(s:string)=>clean(s).toLocaleLowerCase('es');
const distinct=(items:string[])=>new Set(items.map(key)).size===items.length;
const articlePattern=/^\d+(?:\.\d+)?(?:\.[a-z])?$/i;
const articleHead=(s:string)=>/^(art\.|artículo)$/i.test(clean(s));
const matterHead=(s:string)=>/^(derecho o materia|principio rector|objeto)$/i.test(clean(s));

/** Derives study tasks exclusively from the current sheet, without changing its
 * persisted identity. No legal inference, guessed references or semantic grading. */
export function buildRecallTasks(sheet:AtlasSheet):RecallTask[]{
 const tasks:RecallTask[]=sheet.recall.map((item,i)=>({id:'q-'+i,kind:'question',prompt:item.question,reference:[item.answer]}));
 // Documentary material is not a recall source. Dated regimes require editorially
 // contextualized prompts; derived tasks might strip their legal qualifiers.
 if(sheet.motor?.normative?.recall_policy==='study-only')return [];
 if(sheet.motor?.normative?.recall_policy==='contextual')return tasks;
 const addList=(id:string,title:string,items:string[])=>{
  if(items.length<2||items.length>20||!distinct(items))return;
  tasks.push({id,kind:'enumeration',prompt:title,reference:[...items]});
 };
 const addTable=(b:Extract<AtlasBlock,{type:'table'}>,prefix:string)=>{
  // Restrict bidirectional associations to explicit article/matter columns and
  // unique, individual references. Never invert an arbitrary question or range.
  if(b.columns.length>=2&&articleHead(b.columns[0])&&matterHead(b.columns[1])){
   const rows=b.rows.filter(r=>articlePattern.test(clean(r[0])));
   for(const [i,row] of rows.entries()){
    if(rows.filter(r=>key(r[0])===key(row[0])).length!==1||rows.filter(r=>key(r[1])===key(row[1])).length!==1)continue;
    const context=row.slice(2).join(' · ');
    tasks.push({id:prefix+'-r'+i+'-a',kind:'article',prompt:'¿Qué artículo o apartado corresponde a «'+row[1]+'» en esta lámina?',reference:[row[0]],exactArticle:clean(row[0])});
    tasks.push({id:prefix+'-r'+i+'-m',kind:'article',prompt:'Artículo '+row[0]+': ¿qué materia recoge en esta lámina?',reference:[row[1]+(context?' — '+context:'')]});
   }
  }
  if(b.columns.length===2&&((key(b.columns[0])==='concepto'&&key(b.columns[1])==='distinción')||(key(b.columns[0])==='situación'&&key(b.columns[1])==='principio que ayuda a identificarla'))){
   b.rows.forEach((r,i)=>tasks.push({id:prefix+'-r'+i,kind:'contrast',prompt:r[0],reference:[r[1]]}));
  }
 };
 sheet.blocks.forEach((b,i)=>{
  const prefix='b-'+i;
  if(b.type==='ordered_list')addList(prefix,b.heading,b.items);
  if(b.type==='concept_flow')b.stages.forEach((stage,j)=>addList(prefix+'-s'+j,b.heading+' · '+stage.label,stage.items));
  if(b.type==='table')addTable(b,prefix);
 });
 return tasks;
}
export function recallQueue(tasks:RecallTask[],filter:RecallFilter='all'):string[]{
 return tasks.filter(t=>filter==='all'||t.kind===filter).map(t=>t.id);
}
export function missedRecall(queue:string[],ratings:Record<string,RecallRating>):string[]{
 return queue.filter(id=>ratings[id]==='review'||ratings[id]==='revealed');
}
export function articleMatches(answer:string,expected:string):boolean{
 const normalize=(s:string)=>clean(s).replace(/^art(?:ículo|\.)?\s*/i,'').replace(/\.$/,'').toLowerCase();
 return normalize(answer)===normalize(expected);
}

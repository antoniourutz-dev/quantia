import type { PracticalCase } from './practicalCases';
import type { CaseProgress } from './c1CaseProgress';

// Editorial grouping verified against the published C1 case IDs and linked
// official topic numbers (2026-11-30). Never infer a category from a case number
// or source PDF name. New cases without reviewed links remain visible in Otros.
const definitions = [
  {id:'presupuesto',label:'Gestión presupuestaria',ids:[
    'ba9dd8b0-c665-5261-811f-60cd753d41fb','dad14879-1787-5a4f-a5a2-d4e21b354bf6',
    'aee691ae-17c7-53ae-bb96-341c2aecfe88','a8470438-7284-5b34-9af2-82e6c1f5b340','9265ce68-0cf9-5ad8-a6a1-b405869337b8']},
  {id:'empleo',label:'Empleo público',ids:['56f8a424-062b-51c0-90f7-c0697c578f70','ff7bf2f9-ac4b-51fd-864e-7b19367e62f2','70d0baa3-7eeb-5ad0-ac0e-6c9247af3ae7']},
  {id:'electronica',label:'Administración electrónica y registros',ids:['d6692175-08b1-51ca-a5c2-799c037a4197','6c06df4c-cc07-506e-aa38-44b04ea36bb1','1ea973e2-d533-5079-b648-0ab93918e13e']},
  {id:'archivos',label:'Archivos y acceso a la documentación',ids:['ba9f6e1c-2e51-5c1f-b3cb-174688732a8d','b12eecb7-a78a-5294-836c-58046b4dc9db','6e893152-28bf-5cf7-9a2c-cb93e1328d3f']},
  {id:'procedimiento',label:'Procedimiento administrativo y recursos',ids:['616be717-97b2-5336-9925-ea3ad1d15a2d','4374dffb-3ef1-5e21-bd2f-c4e73cdd241a','b7581b38-7c62-5070-9a64-24387521fe15','f5916e7c-19f3-5c63-95fa-8415c53b8759']},
] as const;
export type PracticalCategory = {id:string;label:string;cases:PracticalCase[]};
export function groupC1PracticalCases(cases:PracticalCase[]):PracticalCategory[]{
 const groups:PracticalCategory[]=definitions.map(d=>({id:d.id,label:d.label,cases:[]}));
 const other:PracticalCategory={id:'otros',label:'Otros casos',cases:[]};
 const membership=new Map<string,string>(definitions.flatMap(d=>d.ids.map(id=>[id,d.id] as [string,string])));
 for(const c of cases){
   const group=c.curriculum_key==='gv_adm_c1_2026'?groups.find(g=>g.id===membership.get(c.id)):undefined;
   (group??other).cases.push(c);
 }
 return [...groups,other].filter(g=>g.cases.length).map(g=>({...g,cases:[...g.cases].sort((a,b)=>a.case_number-b.case_number)}));
}
export function practicalCardStatus(progress:CaseProgress|undefined):string|null{
 if(!progress)return null;
 if(progress.latestCompleteScore!==null)return 'Último resultado: '+Math.round(progress.latestCompleteScore*100)+'%';
 return progress.answeredQuestions>0?'En curso':'Sin empezar';
}

import type { C1CoachBootstrapPayload } from '../../lib/c1TrainingProgressApi';
import type { ScoredActivity } from '../../lib/c1CaseProgress';
import { summarizeC1Cases } from '../../lib/c1CaseProgress';
import { groupC1TopicStudySections } from '../../lib/c1TopicSections';
import type { Context } from '../kuantia3/record';
import type { Question } from '../../types';

import { shortStudyTopicTitle } from '../../lib/studyTopicTitles';

export const curriculum='gv_adm_c1_2026';
export const short=(t:{number:number;title:string})=>shortStudyTopicTitle(curriculum,t.number,t.title);
export type Resource={id:string; kind:string; title:string; version:string; documentId?:string;
  words?:number; date?:string; sources?:string; note?:string};
export type Topic={id:string;code?:string;number:number;title:string;resources:Resource[]};
export type Catalogue={topics:Topic[];bank:Context};

export function withActivity(bank:Context,activity:ScoredActivity[]):Context{
  const cases=new Map(bank.cases.map(item=>[item.case.id,item]));
  const progress=summarizeC1Cases(bank.cases.map(({case:c,questionIds})=>({
    id:c.id,title:c.title,caseNumber:c.case_number,questionIds,
  })),activity);
  return {...bank,activity,cases:progress.map(p=>({...cases.get(p.id)!,progress:p}))};
}

// The coach RPC can also contain previews and private questions. Intersect with
// the independent, RLS-visible index of shared, approved questions before planning.
export function catalogue(payload:C1CoachBootstrapPayload,topics:Topic[],allowed:Set<string>,userId:string):Catalogue{
  const byId=new Map(topics.map(t=>[t.id,t]));
  const used=new Set<string>();
  const cases=payload.cases.flatMap(({case:c,questionIds})=>{
    const ids=questionIds.map(String);
    if(c.curriculum_key!==curriculum||!ids.length||new Set(ids).size!==ids.length||
      ids.some(id=>!allowed.has(id)||used.has(id)))return [];
    ids.forEach(id=>used.add(id));
    const [progress]=summarizeC1Cases([{id:c.id,title:c.title,caseNumber:c.case_number,questionIds:ids}],[]);
    return [{case:c,questionIds:ids,progress}];
  });
  const grouped=new Map<number,Question[]>();
  for(const row of payload.theory){
    const id=String(row.id),topic=byId.get(String(row.topicId));
    if(!topic||used.has(id)||!allowed.has(id))continue;
    used.add(id);
    const list=grouped.get(topic.number)??[];
    // Planner metadata only. Never displayed or scored until hydrated.
    list.push({id,number:row.number??null,text:'',options:[],correctAnswer:'a',explanation:'',
      category:'Tema '+topic.number+'. '+short(topic),syllabus:'specific',questionScope:'specific',
      studySectionKey:row.sectionKey,studyLawReference:row.lawRef,originLabel:row.origin==='own'?'Kuantia':'Externo'});
    grouped.set(topic.number,list);
  }
  const questions=[...grouped.values()].flat();
  if(!questions.length)throw Error('No se pudo validar el banco autorizado de Administrativo C1.');
  const concepts=topics.flatMap(t=>groupC1TopicStudySections(t.number,grouped.get(t.number)??[])
    .filter(g=>g.id!=='unclassified'&&!g.id.startsWith('editorial:'))
    .map(g=>({...g,id:t.id+':'+g.id,topicNumber:t.number})));
  const activity=payload.activity.filter(a=>used.has(String(a.questionId))&&typeof a.isCorrect==='boolean')
    .map(a=>({sessionId:String(a.sessionId),questionId:String(a.questionId),isCorrect:a.isCorrect,answeredAt:a.answeredAt}));
  const bank=withActivity({userId,questions,questionsAreStubs:true,concepts,activity:[],cases,
    topicTitles:topics.map(t=>({number:t.number,title:short(t),official:t.title})),
    practicalUnavailable:!!payload.practicalUnavailable||cases.length!==payload.cases.length},activity);
  return {topics,bank};
}

export type Row={id:string;numero:number|null;pregunta:string;opcion_a:string;opcion_b:string;opcion_c:string;opcion_d:string;
  respuesta_correcta:string;explicacion:string;explicacion_editorial:string|null;ley_referencia:string|null;question_origin:string;
  audit_status:string;curriculum_key:string;private_owner_user_id:string|null};
export function hydrate(row:Row|undefined,stub?:Question):Question{
  const keys=['a','b','c','d'] as const;
  const key=String(row?.respuesta_correcta??'').trim().toLowerCase();
  const correctAnswer=keys.find((id,i)=>key===id||key===String(i+1));
  if(!row||row.audit_status!=='approved'||row.curriculum_key!==curriculum||row.private_owner_user_id!==null||
    !correctAnswer||!row.pregunta?.trim()||keys.some(id=>!row[('opcion_'+id) as 'opcion_a'|'opcion_b'|'opcion_c'|'opcion_d']?.trim()))
    throw Error('Una pregunta ha cambiado o ya no está disponible. Vuelve a cargar el catálogo.');
  const texts=[row.opcion_a,row.opcion_b,row.opcion_c,row.opcion_d];
  return {...stub,category:stub?.category??null,id:String(row.id),number:row.numero,text:row.pregunta,options:keys.map((id,i)=>({id,text:texts[i]})),
    correctAnswer,explanation:row.explicacion_editorial?.trim()||row.explicacion||'',syllabus:'specific',
    questionScope:'specific',studyLawReference:row.ley_referencia,originLabel:row.question_origin==='own'?'Kuantia':'Externo'};
}

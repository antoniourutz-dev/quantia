import { loadC1PracticalQuestionIds } from './c1QuestionKind';
import { supabase } from './supabaseClient';
import { mapQuestion } from './quantiaMappers';
import { allowedQuestionOrigins, getQuestionOriginContext, type QuestionOriginPreference } from './questionOriginPreference';
import type { Question, OptionKey } from '../types';

export const isC1TopicCurriculum = (curriculum: string) =>
  ['gv-adm-c1-2026','gv-administrativo-c1-2026'].includes(curriculum.toLowerCase().replace(/_/g,'-'));

export type C1Topic = { id: string; topic_number: number; title: string };
export const c1TopicLabel = (topic: C1Topic) => 'Tema ' + topic.topic_number + '. ' + topic.title;

export function mapApprovedTopicQuestions(rows: Record<string, unknown>[], topic: C1Topic): Question[] {
  const seen = new Set<string>();
  return rows.flatMap(row => {
    if (row.study_topic_id !== topic.id || !['own','academy','official'].includes(String(row.question_origin)) || row.audit_status !== 'approved') return [];
    const question = mapQuestion(row);
    if (!question || question.correctAnswer == null || seen.has(question.id)) return [];
    seen.add(question.id);
    return [{...question, studySectionKey:typeof row.study_section_key==='string'?row.study_section_key:null, studyLawReference:typeof row.ley_referencia==='string'?row.ley_referencia:null, category:c1TopicLabel(topic), originLabel:row.question_origin === 'own' ? 'Kuantia' : 'Externo'}];
  });
}

// Shared source for both the topic chooser and reader. Private preview rows are
// read under their existing owner-only RLS and never copied to the public bank.
async function loadApprovedRows(preference: QuestionOriginPreference, topicId?: string) {
  const practicalIds = await loadC1PracticalQuestionIds();
  const rows: Record<string,unknown>[] = [];
  const pageSize=500;
  for(let offset=0;;offset+=pageSize) {
    let query=supabase.from('preguntas').select('*').eq('curriculum_key','gv_adm_c1_2026').in('question_origin',allowedQuestionOrigins(preference)).eq('audit_status','approved');
    if(topicId)query=query.eq('study_topic_id',topicId);
    const {data,error}=await query.order('numero').order('id').range(offset,offset+pageSize-1);
    if(error)throw error;
    const page=data??[];
    rows.push(...page);
    if(page.length<pageSize)break;
  }
  return rows.filter(row => !practicalIds.has(String(row.id)));
}

type ExternalRow = { origin_item_key: string; topic_number: number; original_number: number | null; question_text: string; option_a: string; option_b: string; option_c: string; option_d: string; answer: string; explanation: string | null; law_reference: string | null };

async function loadExternalRows(topicNumber?: number): Promise<ExternalRow[]> {
  const rows: ExternalRow[]=[];
  for(let offset=0;;offset+=500){
    let query=supabase.from('external_question_preview').select('origin_item_key,topic_number,original_number,question_text,option_a,option_b,option_c,option_d,answer,explanation,law_reference');
    if(topicNumber!==undefined)query=query.eq('topic_number',topicNumber);
    const {data,error}=await query.order('topic_number').order('original_number').order('origin_item_key').range(offset,offset+499);
    if(error)throw error;
    const page=(data??[]) as ExternalRow[];
    rows.push(...page);
    if(page.length<500)break;
  }
  return rows;
}

export function mapExternalTopicQuestions(rows: ExternalRow[],topic:C1Topic):Question[]{
  const seen=new Set<string>();
  return rows.flatMap(row=>{
    if(row.topic_number!==topic.topic_number || seen.has(row.origin_item_key))return [];
    const answer=row.answer.trim().toLowerCase();
    if(!['a','b','c','d'].includes(answer))return [];
    seen.add(row.origin_item_key);
    return [{id:'external-preview:'+row.origin_item_key,studyLawReference:row.law_reference,number:row.original_number,text:row.question_text,
      options:[{id:'a',text:row.option_a},{id:'b',text:row.option_b},{id:'c',text:row.option_c},{id:'d',text:row.option_d}],
      correctAnswer:answer as OptionKey,explanation:[row.explanation,row.law_reference].filter(Boolean).join('\n\n'),
      syllabus:'specific',category:c1TopicLabel(topic),questionScope:'specific',originLabel:'Externo'}];
  });
}

function combineTopicRows(rows:Record<string,unknown>[], external:ExternalRow[],topic:C1Topic){
  const imported = new Set(rows.filter(row=>row.study_topic_id===topic.id).map(row=>row.origin_item_key));
  return [...mapApprovedTopicQuestions(rows,topic),...mapExternalTopicQuestions(external.filter(row=>!imported.has(row.origin_item_key)),topic)];
}
export async function loadC1TopicQuestions(topic: C1Topic) {
  const {preference}=await getQuestionOriginContext();
  const [rows,external]=await Promise.all([loadApprovedRows(preference,topic.id),preference==='own'?Promise.resolve([]):loadExternalRows(topic.topic_number)]);
  return combineTopicRows(rows,external,topic);
}
export async function loadC1Topics() {
  const {preference}=await getQuestionOriginContext();
  const [catalog,rows,external]=await Promise.all([
    supabase.from('study_topics').select('id,topic_number,title').eq('curriculum_key','gv_adm_c1_2026').order('topic_number'),
    loadApprovedRows(preference),
    preference==='own'?Promise.resolve([]):loadExternalRows(),
  ]);
  if(catalog.error)throw catalog.error;
  return ((catalog.data??[]) as C1Topic[]).map(topic=>({...topic,questions:combineTopicRows(rows,external,topic)}));
}

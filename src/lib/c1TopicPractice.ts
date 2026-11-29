import { supabase } from './supabaseClient';
import { mapQuestion } from './quantiaMappers';
import type { Question } from '../types';

export const isC1TopicCurriculum = (curriculum: string) =>
  ['gv-adm-c1-2026','gv-administrativo-c1-2026'].includes(curriculum.toLowerCase().replace(/_/g,'-'));

export type C1Topic = { id: string; topic_number: number; title: string };
export const c1TopicLabel = (topic: C1Topic) => 'Tema ' + topic.topic_number + '. ' + topic.title;

export function mapApprovedTopicQuestions(rows: Record<string, unknown>[], topic: C1Topic): Question[] {
  const seen = new Set<string>();
  return rows.flatMap(row => {
    if (row.study_topic_id !== topic.id || row.question_origin !== 'own' || row.audit_status !== 'approved') return [];
    const question = mapQuestion(row);
    if (!question || question.correctAnswer == null || seen.has(question.id)) return [];
    seen.add(question.id);
    return [{...question, category:c1TopicLabel(topic), originLabel:'Kuantia'}];
  });
}

// Shared source for both the topic chooser and the reader. Externally sourced
// preview rows have no approved persistent identity and cannot enter this flow.
async function loadApprovedRows(topicId?: string) {
  const rows: Record<string,unknown>[] = [];
  const pageSize=500;
  for(let offset=0;;offset+=pageSize) {
    let query=supabase.from('preguntas').select('*').eq('curriculum_key','gv_adm_c1_2026').eq('question_origin','own').eq('audit_status','approved');
    if(topicId)query=query.eq('study_topic_id',topicId);
    const {data,error}=await query.order('numero').order('id').range(offset,offset+pageSize-1);
    if(error)throw error;
    const page=data??[];
    rows.push(...page);
    if(page.length<pageSize)break;
  }
  return rows;
}

export async function loadC1TopicQuestions(topic: C1Topic) {
  return mapApprovedTopicQuestions(await loadApprovedRows(topic.id),topic);
}

export async function loadC1Topics() {
  const [catalog,rows]=await Promise.all([
    supabase.from('study_topics').select('id,topic_number,title').eq('curriculum_key','gv_adm_c1_2026').order('topic_number'),
    loadApprovedRows(),
  ]);
  if(catalog.error)throw catalog.error;
  return ((catalog.data??[]) as C1Topic[]).map(topic=>({...topic,questions:mapApprovedTopicQuestions(rows,topic)}));
}

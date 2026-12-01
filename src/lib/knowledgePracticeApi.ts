import { supabase } from './supabaseClient';
import type { Question } from '../types';
import type { KnowledgeLearningStage } from './knowledgePractice';
import { isKnowledgePilotCurriculum, selectKnowledgeReview, spaceKnowledgeFamilies } from './knowledgePractice';

/** Read metadata only for already-selected, authorized questions.
 * No privilege changes. On any failure, retain the original selection and order.
 */
export async function prepareKnowledgePractice(
  curriculum: string,
  questions: Question[],
  mode: 'review' | 'spacing' | 'metadata',
  limit: number = questions.length,
): Promise<Question[]> {
  const original = () => questions.slice(0, limit);
  if (!isKnowledgePilotCurriculum(curriculum) || questions.length === 0) return original();
  const ids = [...new Set(questions.filter(q => q.correctAnswer != null && !q.auditIncident && !q.officialMetadata).map(q => q.id).filter(id => /^[1-9]\d*$/.test(id)))];
  if (!ids.length) return original();
  try {
    const metadata = new Map<string, { family: string; stage: KnowledgeLearningStage | null }>();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      for (let offset = 0; offset < ids.length; offset += 100) {
        const { data, error } = await supabase.from('preguntas')
          .select('id,knowledge_family_key,learning_stage')
          .eq('curriculum_key', 'gv_adm_c1_2026')
          .eq('audit_status', 'approved')
          .in('id', ids.slice(offset, offset + 100))
          .abortSignal(controller.signal);
        if (error) return original();
        for (const row of data ?? []) {
          const family = typeof row.knowledge_family_key === 'string' ? row.knowledge_family_key.trim() : '';
          if (!family) continue;
          const stage = row.learning_stage === 'memorizar' || row.learning_stage === 'comprender' || row.learning_stage === 'aplicar' ? row.learning_stage : null;
          metadata.set(String(row.id), { family, stage });
        }
      }
    } finally { clearTimeout(timer); }
    if (!metadata.size) return original();
    const enriched = questions.map(q => {
      const m = metadata.get(q.id);
      return m ? { ...q, knowledgeFamilyKey: m.family, knowledgeLearningStage: m.stage } : q;
    });
    if (mode === 'metadata') return enriched.slice(0, limit);
    return mode === 'review' ? selectKnowledgeReview(enriched, limit) : spaceKnowledgeFamilies(enriched.slice(0, limit));
  } catch { return original(); }
}

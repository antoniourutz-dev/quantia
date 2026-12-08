import type { Question } from '../types';
import { supabase } from './supabaseClient';
import {
  canLoadEnrichedExplanation,
  readPublishedQuestionExplanation,
  type PublishedQuestionExplanation,
} from './publishedQuestionExplanation';

const SELECT = 'id,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,respuesta_correcta,explicacion,explicacion_editorial,curriculum_key,audit_status,question_origin,private_owner_user_id,qa_explanation:audit_metadata->qa_aleatoriedad_004';

/** Query only when an explanation is opened. Existing RLS is authoritative.
 *  Do not prefetch drafts, change question selection, or store them locally. */
export async function loadPublishedQuestionExplanation(
  question: Question,
  curriculum: string | null,
  signal: AbortSignal,
): Promise<PublishedQuestionExplanation | null> {
  if (!canLoadEnrichedExplanation(question, curriculum) || signal.aborted) return null;
  try {
    const { data, error } = await supabase.from('preguntas')
      .select(SELECT)
      .eq('id', Number(question.id))
      .eq('curriculum_key', curriculum!)
      .eq('audit_status', 'approved')
      .in('question_origin', ['own', 'academy'])
      .is('private_owner_user_id', null)
      .eq('audit_metadata->qa_aleatoriedad_004->>status', 'approved')
      .abortSignal(signal)
      .maybeSingle();
    if (error || signal.aborted || !data) return null;
    return readPublishedQuestionExplanation(data, question, curriculum);
  } catch {
    // Offline, cancelled, or unavailable: leave the original explanation intact.
    return null;
  }
}

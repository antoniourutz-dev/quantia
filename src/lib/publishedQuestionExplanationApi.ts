import type { Question } from '../types';
import { supabase } from './supabaseClient';
import { canLoadEnrichedExplanation, readPublishedQuestionExplanation, type PublishedQuestionExplanation } from './publishedQuestionExplanation';

export async function loadPublishedQuestionExplanations(questions: readonly Question[], curriculum: string | null, signal: AbortSignal): Promise<Map<string, PublishedQuestionExplanation>> {
  const result = new Map<string, PublishedQuestionExplanation>();
  const eligible = questions.filter(q => canLoadEnrichedExplanation(q, curriculum));
  if (!eligible.length || eligible.length > 100 || signal.aborted) return result;
  try {
    const { data, error } = await supabase.rpc('qa_editorial_published', {p_ids: eligible.map(q => Number(q.id))}).abortSignal(signal);
    if (error || signal.aborted || !Array.isArray(data)) return result;
    for (const q of eligible) {
      const row = data.find(r => String(r?.id) === q.id);
      const published = readPublishedQuestionExplanation(row, q, curriculum);
      if (published) result.set(q.id, published);
    }
  } catch { /* No grant, network or missing migration: fail closed. */ }
  return result;
}
export async function loadPublishedQuestionExplanation(question: Question, curriculum: string | null, signal: AbortSignal): Promise<PublishedQuestionExplanation | null> {
  return (await loadPublishedQuestionExplanations([question], curriculum, signal)).get(question.id) ?? null;
}

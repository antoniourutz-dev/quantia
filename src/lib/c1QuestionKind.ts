import { supabase } from './supabaseClient';
export async function loadC1PracticalQuestionIds(): Promise<Set<string>> {
  const { data, error } = await supabase.rpc('c1_practical_question_ids');
  if (error || !Array.isArray(data) || data.some(id => typeof id !== 'string' || !/^[1-9]\d*$/.test(id))) {
    throw new Error('No se ha podido verificar la separación entre teoría y casos prácticos. Vuelve a intentarlo.');
  }
  return new Set(data);
}
export function filterC1QuestionKind<T extends { id: string }>(questions: T[], practicalIds: ReadonlySet<string>, kind: 'theory' | 'practical'): T[] {
  return questions.filter(question => practicalIds.has(question.id) === (kind === 'practical'));
}

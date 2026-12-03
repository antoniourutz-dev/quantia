import { supabase } from './supabaseClient';

const PRACTICAL_IDS_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPracticalIds: { ids: Set<string>; expiresAt: number } | null = null;
let practicalIdsInFlight: Promise<Set<string>> | null = null;

export function clearC1PracticalQuestionIdsCache() {
  cachedPracticalIds = null;
  practicalIdsInFlight = null;
}

export async function loadC1PracticalQuestionIds(options?: { fresh?: boolean }): Promise<Set<string>> {
  const fresh = options?.fresh ?? false;
  const now = Date.now();
  if (!fresh && cachedPracticalIds && cachedPracticalIds.expiresAt > now) {
    return new Set(cachedPracticalIds.ids);
  }
  if (practicalIdsInFlight) {
    return practicalIdsInFlight.then((ids) => new Set(ids));
  }

  const task = (async () => {
    const { data, error } = await supabase.rpc('c1_practical_question_ids');
    if (error || !Array.isArray(data) || data.some(id => typeof id !== 'string' || !/^[1-9]\d*$/.test(id))) {
      throw new Error('No se ha podido verificar la separación entre teoría y casos prácticos. Vuelve a intentarlo.');
    }
    const ids = new Set(data);
    cachedPracticalIds = { ids, expiresAt: Date.now() + PRACTICAL_IDS_CACHE_TTL_MS };
    return ids;
  })().finally(() => {
    practicalIdsInFlight = null;
  });

  practicalIdsInFlight = task;
  return task.then((ids) => new Set(ids));
}

export function filterC1QuestionKind<T extends { id: string }>(questions: T[], practicalIds: ReadonlySet<string>, kind: 'theory' | 'practical'): T[] {
  return questions.filter(question => practicalIds.has(question.id) === (kind === 'practical'));
}

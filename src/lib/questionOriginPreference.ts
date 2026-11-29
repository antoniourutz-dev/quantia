import { supabase } from './supabaseClient';

export type QuestionOriginPreference = 'all' | 'own' | 'external';
export const isOriginManagedCurriculum = (curriculum: string) =>
  ['gv-adm-c1-2026','gv-administrativo-c1-2026'].includes(curriculum.toLowerCase().replace(/_/g,'-'));
const key = (userId: string) => 'quantia.question-origin.c1.v1:' + userId;
export function readQuestionOriginPreference(userId: string): QuestionOriginPreference {
  try {
    const value = localStorage.getItem(key(userId));
    return value === 'own' || value === 'external' ? value : 'all';
  } catch { return 'all'; }
}
export function writeQuestionOriginPreference(userId: string, preference: QuestionOriginPreference) {
  localStorage.setItem(key(userId), preference);
}
export function allowedQuestionOrigins(preference: QuestionOriginPreference): string[] {
  return preference === 'own' ? ['own'] : preference === 'external' ? ['academy','official'] : ['own','academy','official'];
}
export async function getQuestionOriginContext() {
  try {
    const {data} = await supabase.auth.getSession();
    const userId = data.session?.user.id ?? '';
    return {userId, preference:readQuestionOriginPreference(userId)};
  } catch { return {userId:'',preference:'all' as const}; }
}
export function matchesQuestionOrigin(origin: unknown, preference: QuestionOriginPreference) {
  return allowedQuestionOrigins(preference).includes(String(origin));
}

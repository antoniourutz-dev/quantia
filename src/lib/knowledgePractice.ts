/** KM-07: purely functional helpers. No history or database mutations. */
export type KnowledgeLearningStage = 'memorizar' | 'comprender' | 'aplicar';
export type KnowledgeQuestion = { id: string; knowledgeFamilyKey?: string | null };
export type KnowledgeAnswer = { questionId: string; selectedOption: string | null; isCorrect: boolean };

export const isKnowledgePilotCurriculum = (curriculum: string): boolean =>
  curriculum.trim().toLowerCase().replace(/_/g, '-') === 'gv-adm-c1-2026';

const familyOf = (q: KnowledgeQuestion): string | null => q.knowledgeFamilyKey?.trim() || null;

/** Keep the first priority; space repeated families when the available pool permits. */
export function spaceKnowledgeFamilies<T extends KnowledgeQuestion>(questions: readonly T[]): T[] {
  const pending = [...questions];
  const result: T[] = [];
  let previous: string | null = null;
  while (pending.length) {
    const index = previous === null ? 0 : pending.findIndex(q => familyOf(q) !== previous);
    const [next] = pending.splice(index < 0 ? 0 : index, 1);
    result.push(next);
    previous = familyOf(next);
  }
  return result;
}

/** Preserve first-occurrence priority, choose distinct families before repeats.
 * Unclassified items remain independent candidates; no extra questions are invented.
 */
export function selectKnowledgeReview<T extends KnowledgeQuestion>(candidates: readonly T[], limit: number): T[] {
  const count = Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : 0;
  if (!count) return [];
  const seenIds = new Set<string>();
  const seenFamilies = new Set<string>();
  const distinct: T[] = [];
  const repeats: T[] = [];
  for (const q of candidates) {
    if (seenIds.has(q.id)) continue;
    seenIds.add(q.id);
    const family = familyOf(q);
    if (family !== null && seenFamilies.has(family)) repeats.push(q);
    else {
      distinct.push(q);
      if (family !== null) seenFamilies.add(family);
    }
  }
  return spaceKnowledgeFamilies([...distinct, ...repeats].slice(0, count));
}

/** Session evidence, not mastery. Unanswered questions are not evidence. */
export function summarizeKnowledgeSession(questions: readonly KnowledgeQuestion[], answers: readonly KnowledgeAnswer[]) {
  const byId = new Map(questions.map(q => [q.id, q]));
  const finalById = new Map(answers.map(a => [a.questionId, a]));
  const observations = new Map<string, { correct: number; incorrect: number }>();
  let classifiedAnswered = 0;
  let unclassifiedAnswered = 0;
  for (const answer of finalById.values()) {
    const q = byId.get(answer.questionId);
    if (!q || !answer.selectedOption || typeof answer.isCorrect !== 'boolean') continue;
    const family = familyOf(q);
    if (!family) { unclassifiedAnswered++; continue; }
    classifiedAnswered++;
    const state = observations.get(family) ?? { correct: 0, incorrect: 0 };
    if (answer.isCorrect) state.correct++; else state.incorrect++;
    observations.set(family, state);
  }
  const families = [...observations.values()];
  return {
    familiesWorked: families.length,
    familiesWithoutError: families.filter(f => f.correct > 0 && f.incorrect === 0).length,
    familiesToReinforce: families.filter(f => f.incorrect > 0).length,
    classifiedAnswered,
    unclassifiedAnswered,
  };
}

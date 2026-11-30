import { selectAdaptiveQuestions, type AdaptiveQuestionActivity } from './adaptiveQuestionSelection';
export function selectC1ChallengeQuestions<T extends { id: string }>(
  questions: T[], count: number, seenIds: Iterable<string>, activity: AdaptiveQuestionActivity[],
): T[] {
  const unique = [...new Map(questions.map(q => [q.id, q])).values()];
  const target = Math.min(unique.length, Math.max(0, Math.trunc(count)));
  const seen = new Set(seenIds);
  for (const event of activity) seen.add(event.questionId);
  const fresh = unique.filter(q => !seen.has(q.id));
  const review = unique.filter(q => seen.has(q.id));
  const reviewCount = Math.min(review.length, Math.max(0, Math.round(target * 0.4)));
  const newCount = Math.min(fresh.length, target - reviewCount);
  const selected = [
    ...selectAdaptiveQuestions({ questions: review, count: reviewCount, activity }),
    ...selectAdaptiveQuestions({ questions: fresh, count: newCount, activity }),
  ];
  const selectedIds = new Set(selected.map(q => q.id));
  return [...selected, ...selectAdaptiveQuestions({
    questions: unique.filter(q => !selectedIds.has(q.id)), count: target - selected.length, activity,
  })];
}

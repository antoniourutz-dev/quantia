import type { ActivePracticeSession, Question, TestAnswer } from '../types';

export type DailyPracticeGroup = {
  kind: 'review' | 'focus' | 'practice';
  total: number;
  answered: number;
  correct: number;
};

/** Count actual scorable questions and answers, not intended allocation or mastery. */
export function summarizeDailyPractice(
  origins: ActivePracticeSession['dailyPractice'],
  questions: Pick<Question, 'id' | 'correctAnswer'>[],
  answers: Pick<TestAnswer, 'questionId' | 'selectedOption' | 'isCorrect'>[],
): DailyPracticeGroup[] {
  if (!origins) return [];
  const review = new Set(origins.reviewQuestionIds);
  const focus = new Set(origins.focusQuestionIds);
  const answerMap = new Map(answers.map((answer) => [answer.questionId, answer]));
  const groups: DailyPracticeGroup[] = [
    {kind:'review',total:0,answered:0,correct:0},
    {kind:'focus',total:0,answered:0,correct:0},
    {kind:'practice',total:0,answered:0,correct:0},
  ];
  const seen = new Set<string>();
  for (const question of questions) {
    if (question.correctAnswer == null || seen.has(question.id)) continue;
    seen.add(question.id);
    const group = groups[review.has(question.id) ? 0 : focus.has(question.id) ? 1 : 2];
    group.total += 1;
    const answer = answerMap.get(question.id);
    if (!answer || answer.selectedOption == null) continue;
    group.answered += 1;
    if (answer.isCorrect) group.correct += 1;
  }
  return groups.filter((group) => group.total > 0);
}

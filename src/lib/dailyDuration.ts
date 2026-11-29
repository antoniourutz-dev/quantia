export const DAILY_DURATION_OPTIONS = [10, 20, 30, 60] as const;
export type DailyDuration = (typeof DAILY_DURATION_OPTIONS)[number];

/**
 * Scale the existing coach's question/minute estimate, not its pedagogical action.
 * Bound by the SRS plan's existing maximum. This is an estimate, not a timer.
 */
export function estimateDailyQuestionCount(
  minutes: DailyDuration,
  recommendedQuestions?: number | null,
  recommendedMinutes?: number | null,
): number {
  const rate =
    typeof recommendedQuestions === 'number' &&
    Number.isFinite(recommendedQuestions) &&
    recommendedQuestions > 0 &&
    typeof recommendedMinutes === 'number' &&
    Number.isFinite(recommendedMinutes) &&
    recommendedMinutes > 0
      ? recommendedQuestions / recommendedMinutes
      : 1;
  return Math.max(5, Math.min(50, Math.round(minutes * rate)));
}

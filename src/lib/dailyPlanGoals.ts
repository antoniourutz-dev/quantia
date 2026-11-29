import type { DailySrsPlan } from './srsEngine';
import type { AppLocale } from './locale';

export type DailyPlanGoal = {
  kind: 'review' | 'focus' | 'mixed';
  count: number;
  title: string;
  description: string;
};

/** Describe planned slots, never imply that questions are already loaded or mastered. */
export function buildDailyPlanGoals(
  plan: DailySrsPlan | null | undefined,
  locale: AppLocale = 'es',
): DailyPlanGoal[] {
  if (!plan) return [];
  const eu = locale === 'eu';
  const goals: DailyPlanGoal[] = [];
  const review = Math.max(0, Math.min(plan.targetCount, plan.srsDueTarget, plan.dueQuestionIds.length));
  const remaining = Math.max(0, plan.targetCount - review);
  if (review > 0) {
    goals.push({
      kind: 'review',
      count: review,
      title: eu ? 'Ezagutzak berreskuratu' : 'Recuperar conocimientos',
      description: eu ? 'Aurretik landutako eta berrikusteko unea iritsi zaien galderak.' : 'Preguntas ya trabajadas cuyo repaso toca ahora.',
    });
  }
  if (remaining > 0) {
    goals.push(plan.topRoiTopic ? {
      kind: 'focus',
      count: remaining,
      title: eu ? 'Lehentasunezko gaia sendotu' : 'Reforzar tu materia prioritaria',
      description: plan.topRoiTopic.label,
    } : {
      kind: 'mixed',
      count: remaining,
      title: eu ? 'Praktika osagarria' : 'Ampliar la práctica',
      description: eu ? 'Oposizio honetako beste galdera batzuk.' : 'Otras preguntas de tu oposición.',
    });
  }
  return goals;
}

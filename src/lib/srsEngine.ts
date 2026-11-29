import type { AppLocale } from './locale';
import type { TopicRoiItem } from './netScore';
import type { SyllabusType } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const INITIAL_EASE = 2.3;
const MIN_EASE = 1.3;
const MAX_EASE = 2.7;
const MAX_INTERVAL_DAYS = 60;
const LAPSE_INTERVAL_DAYS = 0.25; // 6 hours so lapsed questions return promptly the same/next day

export interface SrsAttemptEvent {
  ts: number;
  isCorrect: boolean;
}

export interface SrsCardState {
  questionId: string;
  repetitions: number;
  lapses: number;
  easeFactor: number;
  intervalDays: number;
  lastAnsweredMs: number;
  dueAtMs: number;
  overdueDays: number;
  isDue: boolean;
  isDueSoon: boolean;
  isRelearning: boolean;
  isMastered: boolean;
  retrievability: number;
  urgencyScore: number;
}

export interface SrsQueueSummary {
  trackedCount: number;
  dueNowCount: number;
  dueSoonCount: number;
  relearningCount: number;
  masteredCount: number;
  dueQuestionIds: string[];
  nextDueAt: string | null;
}

export interface DailySrsPlan {
  targetCount: number;
  srsDueCount: number;
  srsDueTarget: number;
  roiTarget: number;
  dueQuestionIds: string[];
  topRoiTopic: {
    label: string;
    scope: SyllabusType;
    potentialBase10Gain: number;
  } | null;
  badgeLabel: string;
  sessionTitle: string;
}

export const computeSrsCardState = (
  questionId: string,
  rawEvents: SrsAttemptEvent[],
  nowMs: number = Date.now(),
): SrsCardState | null => {
  const validEvents = rawEvents
    .filter((event) => Number.isFinite(event.ts) && event.ts > 0)
    .sort((a, b) => a.ts - b.ts);

  if (validEvents.length === 0) return null;

  let repetitions = 0;
  let lapses = 0;
  let easeFactor = INITIAL_EASE;
  let intervalDays = 0;
  let lastAnsweredMs = validEvents[0].ts;

  for (const event of validEvents) {
    lastAnsweredMs = event.ts;
    if (event.isCorrect) {
      repetitions += 1;
      if (repetitions === 1) {
        intervalDays = 1;
      } else if (repetitions === 2) {
        intervalDays = 3;
      } else if (repetitions === 3) {
        intervalDays = 7;
      } else {
        intervalDays = Math.min(
          MAX_INTERVAL_DAYS,
          Math.max(intervalDays + 1, Math.round(intervalDays * easeFactor)),
        );
      }
      easeFactor = Math.min(MAX_EASE, Number((easeFactor + 0.08).toFixed(3)));
    } else {
      lapses += 1;
      repetitions = 0;
      easeFactor = Math.max(MIN_EASE, Number((easeFactor - 0.25).toFixed(3)));
      intervalDays = LAPSE_INTERVAL_DAYS;
    }
  }

  const dueAtMs = lastAnsweredMs + intervalDays * DAY_MS;
  const elapsedDays = Math.max(0, (nowMs - lastAnsweredMs) / DAY_MS);
  const overdueDays = Math.max(0, (nowMs - dueAtMs) / DAY_MS);
  const isDue = nowMs >= dueAtMs;
  const isDueSoon = !isDue && dueAtMs - nowMs <= 2 * DAY_MS;
  const isRelearning = lapses > 0 && repetitions === 0;
  const isMastered = repetitions >= 4 && intervalDays >= 14;

  // Exponential forgetting curve R(t) = exp(-t / S), bounded in [0, 1]
  const stabilityDays = Math.max(0.5, intervalDays * 1.44);
  const retrievability = Math.max(0, Math.min(1, Math.exp(-elapsedDays / stabilityDays)));

  // Higher urgencyScore = should be reviewed sooner
  const overdueRatio = overdueDays / Math.max(0.5, intervalDays);
  const urgencyScore =
    (isDue ? 100 : 0) +
    (isRelearning ? 45 : 0) +
    Math.min(40, lapses * 10) +
    Math.min(50, overdueRatio * 20) +
    (1 - retrievability) * 35;

  return {
    questionId,
    repetitions,
    lapses,
    easeFactor,
    intervalDays,
    lastAnsweredMs,
    dueAtMs,
    overdueDays,
    isDue,
    isDueSoon,
    isRelearning,
    isMastered,
    retrievability,
    urgencyScore,
  };
};

export const buildSrsSummary = (
  byQuestion: Map<string, SrsAttemptEvent[]>,
  nowMs: number = Date.now(),
  maxDueIds = 80,
): SrsQueueSummary => {
  const dueCards: SrsCardState[] = [];
  let trackedCount = 0;
  let dueSoonCount = 0;
  let relearningCount = 0;
  let masteredCount = 0;
  let nextDueMs: number | null = null;

  for (const [questionId, events] of byQuestion.entries()) {
    if (!questionId) continue;
    const card = computeSrsCardState(questionId, events, nowMs);
    if (!card) continue;
    trackedCount += 1;

    if (card.isRelearning) relearningCount += 1;
    if (card.isMastered) masteredCount += 1;

    if (card.isDue) {
      dueCards.push(card);
    } else {
      if (card.isDueSoon) dueSoonCount += 1;
      if (nextDueMs == null || card.dueAtMs < nextDueMs) {
        nextDueMs = card.dueAtMs;
      }
    }
  }

  dueCards.sort(
    (a, b) =>
      b.urgencyScore - a.urgencyScore ||
      b.overdueDays - a.overdueDays ||
      a.questionId.localeCompare(b.questionId),
  );

  return {
    trackedCount,
    dueNowCount: dueCards.length,
    dueSoonCount,
    relearningCount,
    masteredCount,
    dueQuestionIds: dueCards.slice(0, Math.max(1, maxDueIds)).map((card) => card.questionId),
    nextDueAt: dueCards.length === 0 && nextDueMs != null ? new Date(nextDueMs).toISOString() : null,
  };
};

export const buildDailySrsPlan = (params: {
  srsSummary: SrsQueueSummary | null | undefined;
  roiTopics: TopicRoiItem[];
  targetCount?: number;
  dailyReviewCapacity?: number | null;
  reviewShare?: number;
  locale?: AppLocale;
}): DailySrsPlan | null => {
  const { srsSummary, roiTopics, locale = 'es' } = params;
  const dueCount = srsSummary?.dueNowCount ?? 0;
  const topRoi = roiTopics[0] ?? null;

  if (dueCount === 0 && !topRoi) return null;

  const targetCount = Math.max(5, Math.min(50, Math.round(params.targetCount ?? 20)));
  const maxReviews =
    typeof params.dailyReviewCapacity === 'number' && params.dailyReviewCapacity > 0
      ? Math.min(targetCount, Math.round(params.dailyReviewCapacity))
      : targetCount;

  // Preserve the default allocation when no exam-horizon strategy is supplied.
  const reviewShare = typeof params.reviewShare === 'number' && Number.isFinite(params.reviewShare)
    ? Math.max(0.2, Math.min(0.9, params.reviewShare)) : 0.65;
  const reviewCapWithRoi = topRoi
    ? Math.max(1, Math.min(maxReviews, Math.round(targetCount * reviewShare)))
    : maxReviews;

  const srsDueTarget = Math.min(dueCount, reviewCapWithRoi, srsSummary?.dueQuestionIds.length ?? 0);
  const roiTarget = Math.max(0, targetCount - srsDueTarget);
  const dueQuestionIds = (srsSummary?.dueQuestionIds ?? []).slice(0, srsDueTarget);

  const isBasque = locale === 'eu';
  let badgeLabel: string;
  if (srsDueTarget > 0 && topRoi && roiTarget > 0) {
    badgeLabel = isBasque
      ? `${srsDueTarget} SRS errepaso + ${roiTarget} ROI altukoak`
      : `${srsDueTarget} repasos SRS + ${roiTarget} de alto ROI`;
  } else if (srsDueTarget > 0) {
    badgeLabel = isBasque
      ? `${srsDueTarget} SRS errepaso gaur`
      : `${srsDueTarget} repasos SRS vencidos hoy`;
  } else if (topRoi) {
    badgeLabel = isBasque
      ? `ROI altuena: ${topRoi.label}`
      : `Foco ROI: ${topRoi.label}`;
  } else {
    badgeLabel = '';
  }

  const sessionTitle =
    srsDueTarget > 0 && topRoi && roiTarget > 0
      ? isBasque
        ? 'Gaurko plana · SRS + ROI'
        : 'Plan de hoy · SRS + ROI'
      : srsDueTarget > 0
        ? isBasque
          ? 'Gaurko SRS errepasoa'
          : 'Repaso SRS de hoy'
        : isBasque
          ? `ROI fokua · ${topRoi?.label ?? ''}`
          : `Foco ROI · ${topRoi?.label ?? ''}`;

  return {
    targetCount,
    srsDueCount: dueCount,
    srsDueTarget,
    roiTarget,
    dueQuestionIds,
    topRoiTopic: topRoi
      ? {
          label: topRoi.label,
          scope: topRoi.scope,
          potentialBase10Gain: topRoi.potentialBase10Gain,
        }
      : null,
    badgeLabel,
    sessionTitle,
  };
};

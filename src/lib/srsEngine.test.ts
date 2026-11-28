import { describe, expect, it } from 'vitest';
import { buildDailySrsPlan, buildSrsSummary, computeSrsCardState } from './srsEngine';
import type { TopicRoiItem } from './netScore';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);

describe('srsEngine', () => {
  it('grows intervals across consecutive correct answers (1d -> 3d -> 7d -> scaled)', () => {
    const c1 = computeSrsCardState('q1', [{ ts: NOW - 2 * DAY_MS, isCorrect: true }], NOW);
    expect(c1?.repetitions).toBe(1);
    expect(c1?.intervalDays).toBe(1);
    expect(c1?.isDue).toBe(true);

    const c2 = computeSrsCardState(
      'q1',
      [
        { ts: NOW - 4 * DAY_MS, isCorrect: true },
        { ts: NOW - 1 * DAY_MS, isCorrect: true },
      ],
      NOW,
    );
    expect(c2?.repetitions).toBe(2);
    expect(c2?.intervalDays).toBe(3);
    expect(c2?.isDue).toBe(false);
    expect(c2?.isDueSoon).toBe(true);

    const c4 = computeSrsCardState(
      'q1',
      [
        { ts: NOW - 20 * DAY_MS, isCorrect: true },
        { ts: NOW - 18 * DAY_MS, isCorrect: true },
        { ts: NOW - 14 * DAY_MS, isCorrect: true },
        { ts: NOW - 5 * DAY_MS, isCorrect: true },
      ],
      NOW,
    );
    expect(c4?.repetitions).toBe(4);
    expect(c4?.intervalDays).toBeGreaterThanOrEqual(14);
    expect(c4?.isMastered).toBe(true);
    expect(c4?.isDue).toBe(false);
  });

  it('resets repetitions and schedules prompt relearning on lapse', () => {
    const lapsed = computeSrsCardState(
      'q-lapse',
      [
        { ts: NOW - 10 * DAY_MS, isCorrect: true },
        { ts: NOW - 7 * DAY_MS, isCorrect: true },
        { ts: NOW - 0.5 * DAY_MS, isCorrect: false },
      ],
      NOW,
    );
    expect(lapsed?.lapses).toBe(1);
    expect(lapsed?.repetitions).toBe(0);
    expect(lapsed?.isRelearning).toBe(true);
    expect(lapsed?.isDue).toBe(true);
    expect(lapsed?.easeFactor).toBeLessThan(2.3);
  });

  it('orders due questions by urgency (lapsed & most overdue first)', () => {
    const map = new Map([
      ['q-fresh-ok', [{ ts: NOW - 0.1 * DAY_MS, isCorrect: true }]],
      ['q-overdue-mild', [{ ts: NOW - 1.5 * DAY_MS, isCorrect: true }]],
      [
        'q-lapsed-urgent',
        [
          { ts: NOW - 5 * DAY_MS, isCorrect: false },
          { ts: NOW - 2 * DAY_MS, isCorrect: false },
        ],
      ],
    ]);

    const summary = buildSrsSummary(map, NOW);
    expect(summary.trackedCount).toBe(3);
    expect(summary.dueNowCount).toBe(2);
    expect(summary.relearningCount).toBe(1);
    expect(summary.dueQuestionIds[0]).toBe('q-lapsed-urgent');
    expect(summary.dueQuestionIds[1]).toBe('q-overdue-mild');
  });

  it('builds a hybrid SRS + ROI daily plan honoring 65/35 split and bilingual labels', () => {
    const srsSummary = {
      trackedCount: 40,
      dueNowCount: 25,
      dueSoonCount: 5,
      relearningCount: 6,
      masteredCount: 10,
      dueQuestionIds: Array.from({ length: 25 }, (_, i) => `q-${i + 1}`),
      nextDueAt: null,
    };
    const roiTopics: TopicRoiItem[] = [
      {
        id: 'common:tema-1',
        label: 'Tema 1 · Constitución Española',
        scope: 'common',
        questionCount: 80,
        weightPct: 20,
        coveragePct: 30,
        currentAccuracyPct: 55,
        fragileCount: 12,
        unseenCount: 56,
        potentialBase10Gain: 0.9,
        effortScore: 45,
        roiScore: 1.34,
        reason: 'high_error_weight',
      },
    ];

    const planEs = buildDailySrsPlan({ srsSummary, roiTopics, targetCount: 20, locale: 'es' });
    expect(planEs?.srsDueTarget).toBe(13);
    expect(planEs?.roiTarget).toBe(7);
    expect(planEs?.dueQuestionIds).toHaveLength(13);
    expect(planEs?.badgeLabel).toBe('13 repasos SRS + 7 de alto ROI');
    expect(planEs?.sessionTitle).toBe('Plan de hoy · SRS + ROI');

    const planEu = buildDailySrsPlan({ srsSummary, roiTopics, targetCount: 20, locale: 'eu' });
    expect(planEu?.badgeLabel).toBe('13 SRS errepaso + 7 ROI altukoak');
    expect(planEu?.sessionTitle).toBe('Gaurko plana · SRS + ROI');
  });
});

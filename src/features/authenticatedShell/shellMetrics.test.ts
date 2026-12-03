import { describe, expect, it } from 'vitest';
import type { DashboardBundle } from '../../lib/quantiaApi';
import { computeGamification } from './shellMetrics';

const buildBundle = (overrides: {
  recentSessions?: DashboardBundle['practiceState']['recentSessions'];
  scopedDaily?: NonNullable<DashboardBundle['statsTelemetry']>['scopedDaily'];
  observedPracticeSummary?: DashboardBundle['observedPracticeSummary'];
} = {}): DashboardBundle =>
  ({
    practiceState: {
      recentSessions: overrides.recentSessions ?? [],
    },
    statsTelemetry: overrides.scopedDaily
      ? {
          scopedDaily: overrides.scopedDaily,
        }
      : null,
    observedPracticeSummary: overrides.observedPracticeSummary ?? null,
  }) as unknown as DashboardBundle;

describe('computeGamification', () => {
  it('returns neutral defaults when bundle is null', () => {
    expect(computeGamification(null, new Date(2026, 11, 3, 10, 0))).toEqual({
      xp: 0,
      level: 1,
      streak: 0,
      activeToday: false,
    });
  });

  it('ignores empty sessions with total === 0 when calculating daily streak', () => {
    const bundle = buildBundle({
      recentSessions: [
        {
          id: 'empty-today',
          mode: 'standard',
          title: 'Abandonado sin responder',
          startedAt: new Date(2026, 11, 3, 9, 0).toISOString(),
          finishedAt: new Date(2026, 11, 3, 9, 1).toISOString(),
          score: 0,
          total: 0,
        },
        {
          id: 'valid-yesterday',
          mode: 'standard',
          title: 'Test ayer',
          startedAt: new Date(2026, 11, 2, 18, 0).toISOString(),
          finishedAt: new Date(2026, 11, 2, 18, 10).toISOString(),
          score: 4,
          total: 5,
        },
      ],
    });

    const result = computeGamification(bundle, new Date(2026, 11, 3, 12, 0));
    expect(result.streak).toBe(1);
    expect(result.activeToday).toBe(false);
  });

  it('counts active days from statsTelemetry.scopedDaily even when missing from recentSessions', () => {
    const bundle = buildBundle({
      recentSessions: [
        {
          id: 's-today',
          mode: 'standard',
          title: 'Hoy',
          startedAt: new Date(2026, 11, 3, 11, 0).toISOString(),
          finishedAt: new Date(2026, 11, 3, 11, 5).toISOString(),
          score: 3,
          total: 3,
        },
      ],
      scopedDaily: {
        '2026-12-02': {
          common: { questions: 2, correct: 2 },
          specific: { questions: 0, correct: 0 },
        },
        '2026-12-01': {
          common: { questions: 0, correct: 0 },
          specific: { questions: 4, correct: 3 },
        },
        '2026-11-30': {
          common: { questions: 0, correct: 0 },
          specific: { questions: 0, correct: 0 },
        },
      },
    });

    const result = computeGamification(bundle, new Date(2026, 11, 3, 15, 0));
    expect(result.streak).toBe(3);
    expect(result.activeToday).toBe(true);
  });

  it('combines server observedPracticeSummary.streak with local streak via Math.max', () => {
    const serverLonger = buildBundle({
      recentSessions: [
        {
          id: 's-today',
          mode: 'standard',
          title: 'Hoy',
          startedAt: new Date(2026, 11, 3, 11, 0).toISOString(),
          finishedAt: new Date(2026, 11, 3, 11, 5).toISOString(),
          score: 5,
          total: 5,
        },
      ],
      observedPracticeSummary: {
        totalFailed: 0,
        recovered: 0,
        recovering: 0,
        pending: 0,
        reincident: 0,
        streak: 14,
      },
    });
    expect(computeGamification(serverLonger, new Date(2026, 11, 3, 12, 0))).toMatchObject({
      streak: 14,
      activeToday: true,
    });

    const localAhead = buildBundle({
      recentSessions: [
        {
          id: 's-today',
          mode: 'custom',
          title: 'Parcial local hoy',
          startedAt: new Date(2026, 11, 3, 11, 0).toISOString(),
          finishedAt: new Date(2026, 11, 3, 11, 2).toISOString(),
          score: 1,
          total: 1,
        },
        {
          id: 's-yesterday',
          mode: 'standard',
          title: 'Ayer',
          startedAt: new Date(2026, 11, 2, 11, 0).toISOString(),
          finishedAt: new Date(2026, 11, 2, 11, 5).toISOString(),
          score: 5,
          total: 5,
        },
      ],
      observedPracticeSummary: {
        totalFailed: 0,
        recovered: 0,
        recovering: 0,
        pending: 0,
        reincident: 0,
        streak: 1,
      },
    });
    expect(computeGamification(localAhead, new Date(2026, 11, 3, 12, 0))).toMatchObject({
      streak: 2,
      activeToday: true,
    });
  });
});

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import type { DashboardBundle } from '../../lib/quantiaApi';
import type { ShellView } from './shellTypes';
import { useDashboardBundleLoader } from './useDashboardBundleLoader';

const loadDashboardPrimaryBundleMock = vi.fn();
const hydrateDashboardBundleMock = vi.fn();
const getRecentSessionsForHomeMock = vi.fn();
const computeSharedCommonOverrideMock = vi.fn();
const retryPendingPracticeSessionsInCloudMock = vi.fn();

vi.mock('../../lib/quantiaApi', async () => {
  const actual = await vi.importActual<typeof import('../../lib/quantiaApi')>('../../lib/quantiaApi');
  return {
    ...actual,
    loadDashboardPrimaryBundle: (...args: unknown[]) => loadDashboardPrimaryBundleMock(...args),
    hydrateDashboardBundle: (...args: unknown[]) => hydrateDashboardBundleMock(...args),
    getRecentSessionsForHome: (...args: unknown[]) => getRecentSessionsForHomeMock(...args),
    computeSharedCommonOverride: (...args: unknown[]) => computeSharedCommonOverrideMock(...args),
    retryPendingPracticeSessionsInCloud: (...args: unknown[]) =>
      retryPendingPracticeSessionsInCloudMock(...args),
  };
});

const createSession = (): Session =>
  ({
    user: {
      id: 'user-stats-test',
      email: 'test@kuantia.app',
      app_metadata: {},
      user_metadata: { current_username: 'tester' },
    },
  }) as unknown as Session;

const createPrimaryBundle = (): DashboardBundle => ({
  identity: {
    user_id: 'user-stats-test',
    current_username: 'tester',
    is_admin: false,
    player_mode: 'advanced',
    previous_usernames: [],
  },
  practiceState: {
    recentSessions: [],
    learningDashboard: null,
    learningDashboardV2: null,
    examTarget: null,
    pressureInsights: null,
    pressureInsightsV2: null,
  },
  activitySessions: [],
  questionsCount: 120,
  weakCategories: [],
  questionBlocks: [],
  hydrationStatus: 'primary',
  telemetryError: null,
});

const createHydratedBundle = (): DashboardBundle => ({
  ...createPrimaryBundle(),
  practiceState: {
    ...createPrimaryBundle().practiceState,
    learningDashboardV2: {
      totalQuestions: 120,
      seenQuestions: 30,
      coverageRate: 0.25,
      observedAccuracyRate: 0.8,
      observedAccuracyAvailable: true,
      observedAccuracyN: 30,
      observedAccuracyCiLow: 0.65,
      observedAccuracyCiHigh: 0.9,
      observedAccuracySampleOk: true,
      retentionSeenRate: 0.78,
      retentionSeenN: 30,
      retentionSeenConfidenceFlag: 'medium',
      unseenPriorRate: 0.25,
      examReadinessRate: 0.72,
      examReadinessAvailable: true,
      examReadinessCiLow: 0.62,
      examReadinessCiHigh: 0.82,
      examReadinessConfidenceFlag: 'medium',
      backlogOverdueCount: 3,
      fragileCount: 5,
      consolidatingCount: 7,
      solidCount: 10,
      masteredCount: 8,
      recommendedReviewCount: 3,
      recommendedNewCount: 10,
      recommendedTodayCount: 13,
      recommendedMode: 'mixed',
      focusMessage: 'Buen ritmo',
      lawBreakdown: [],
      topicBreakdown: [],
    },
  },
  hydrationStatus: 'ready',
  telemetryError: null,
});

const mockSessions = [
  {
    id: 'sess-1',
    mode: 'standard' as const,
    title: 'Test tema 1',
    startedAt: '2026-12-01T10:00:00.000Z',
    finishedAt: '2026-12-01T10:15:00.000Z',
    score: 16,
    total: 20,
  },
];

const t = (es: string) => es;

describe('useDashboardBundleLoader — stats reliability', () => {
  beforeEach(() => {
    window.localStorage.clear();
    loadDashboardPrimaryBundleMock.mockReset();
    hydrateDashboardBundleMock.mockReset();
    getRecentSessionsForHomeMock.mockReset();
    computeSharedCommonOverrideMock.mockReset();
    retryPendingPracticeSessionsInCloudMock.mockReset();

    loadDashboardPrimaryBundleMock.mockResolvedValue(createPrimaryBundle());
    hydrateDashboardBundleMock.mockResolvedValue(createHydratedBundle());
    getRecentSessionsForHomeMock.mockResolvedValue(mockSessions);
    computeSharedCommonOverrideMock.mockResolvedValue(null);
    retryPendingPracticeSessionsInCloudMock.mockResolvedValue({ synced: 0, pending: 0 });
  });

  it('loads and hydrates stats bundle when a manager/admin opens Estadísticas', async () => {
    const session = createSession();
    const { result, rerender } = renderHook(
      ({ currentView }: { currentView: ShellView }) =>
        useDashboardBundleLoader({
          session,
          curriculum: 'gv_adm_c1_2026',
          currentView,
          hasManagementAccess: true,
          t,
        }),
      { initialProps: { currentView: 'admin-dashboard' as ShellView } },
    );

    expect(result.current.bundle).toBeNull();
    expect(loadDashboardPrimaryBundleMock).not.toHaveBeenCalled();

    rerender({ currentView: 'stats' });

    await waitFor(() => {
      expect(result.current.bundle?.hydrationStatus).toBe('ready');
    });

    expect(loadDashboardPrimaryBundleMock).toHaveBeenCalledWith('gv_adm_c1_2026');
    expect(hydrateDashboardBundleMock).toHaveBeenCalled();
    expect(result.current.bundle?.practiceState.recentSessions).toHaveLength(1);
    expect(result.current.bundle?.practiceState.learningDashboardV2?.seenQuestions).toBe(30);
    expect(result.current.dashboardSecondaryHydrating).toBe(false);
  });

  it('preserves already-hydrated student data without wiping to empty bundle when opening Estadísticas', async () => {
    const session = createSession();
    let resolveSecondPrimary!: (value: DashboardBundle) => void;

    const { result, rerender } = renderHook(
      ({ currentView }: { currentView: ShellView }) =>
        useDashboardBundleLoader({
          session,
          curriculum: 'administrativo',
          currentView,
          hasManagementAccess: false,
          t,
        }),
      { initialProps: { currentView: 'test-selection' as ShellView } },
    );

    await waitFor(() => {
      expect(result.current.bundle?.hydrationStatus).toBe('ready');
    });
    expect(result.current.bundle?.practiceState.recentSessions).toHaveLength(1);

    // Pause the background refresh triggered on entering stats and verify existing data stays intact
    loadDashboardPrimaryBundleMock.mockImplementationOnce(
      () =>
        new Promise<DashboardBundle>((resolve) => {
          resolveSecondPrimary = resolve;
        }),
    );

    rerender({ currentView: 'stats' });

    expect(result.current.bundle?.practiceState.learningDashboardV2?.seenQuestions).toBe(30);
    expect(result.current.bundle?.practiceState.recentSessions).toHaveLength(1);

    await act(async () => {
      resolveSecondPrimary(createPrimaryBundle());
    });

    await waitFor(() => {
      expect(result.current.dashboardSecondaryHydrating).toBe(false);
    });
    expect(result.current.bundle?.practiceState.learningDashboardV2?.seenQuestions).toBe(30);
    expect(result.current.bundle?.practiceState.recentSessions).toHaveLength(1);
  });

  it('surfaces errors during silent retry while on stats instead of swallowing them', async () => {
    const session = createSession();
    const { result } = renderHook(() =>
      useDashboardBundleLoader({
        session,
        curriculum: 'administrativo',
        currentView: 'stats',
        hasManagementAccess: false,
        t,
      }),
    );

    await waitFor(() => {
      expect(result.current.bundle?.hydrationStatus).toBe('ready');
    });

    loadDashboardPrimaryBundleMock.mockRejectedValueOnce(new Error('Network timeout'));

    await act(async () => {
      await result.current.refreshDashboardSilently();
    });

    expect(result.current.dataError).toBe('Network timeout');
    expect(result.current.bundle?.telemetryError).toBe('Network timeout');
    expect(result.current.bundle?.hydrationStatus).toBe('error');
  });
});

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  applySharedCommonOverrideToLearningV2,
  computeSharedCommonOverride,
  getRecentSessionsForHome,
  hydrateDashboardBundle,
  loadDashboardPrimaryBundle,
  retryPendingPracticeSessionsInCloud,
  type DashboardBundle,
} from '../../lib/quantiaApi';
import {
  createHomeLoadTrace,
  markHomeCtaVisible,
  markHomeHeroFinalReady,
  markHomeHeroVisible,
  markHomeHydrated,
  markHomeLcpNodeMounted,
  markHomePrimaryReady,
  type HomeLoadTrace,
} from '../../lib/homeLoadMetrics';
import {
  homeFirstPaintStorageKey,
  readHomeFirstPaintCache,
  type HomeFirstPaintModel,
} from './homeFirstPaintStorage';
import { cancelIdle, requestIdle, type IdleHandle } from './shellIdle';
import { isGoiTeknikariaCurriculum, type HomeHeroFinalModel } from './shellMetrics';
import type { ShellView as View } from './shellTypes';

import { getRestrictedCurriculumForIdentity } from './restrictedCurriculum';

export function useDashboardBundleLoader(params: {
  session: Session;
  assignedKeys?: string[];
  curriculum: string;
  currentView: View;
  hasManagementAccess: boolean;
  t: (es: string, eu: string) => string;
}) {
  const { session, assignedKeys, curriculum, currentView, hasManagementAccess, t } = params;

  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const restrictedCurriculum = assignedKeys
    ? null
    : getRestrictedCurriculumForIdentity(session, bundle?.identity ?? null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dashboardSecondaryHydrating, setDashboardSecondaryHydrating] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [homeFirstPaintCache, setHomeFirstPaintCache] = useState<Record<string, HomeFirstPaintModel>>(
    () => readHomeFirstPaintCache(session.user.id),
  );
  const [homeHeroFinalModel, setHomeHeroFinalModel] = useState<HomeHeroFinalModel | null>(null);

  const dashboardLoadCycleRef = useRef(0);
  const bundleCurriculumRef = useRef<string | null>(null);
  const hydratedCurriculumRef = useRef<string | null>(null);
  const silentHydrationInFlightRef = useRef<string | null>(null);
  const homeLoadTraceRef = useRef<HomeLoadTrace | null>(null);
  const homeHeroMarkedRef = useRef(false);
  const homeCtaMarkedRef = useRef(false);
  const homeHeroFinalCycleRef = useRef<string | null>(null);
  const homeLcpNodeMarkedRef = useRef(false);
  const recentSessionsAttemptedKeyRef = useRef<string | null>(null);
  const pendingIdleHandlesRef = useRef<Set<IdleHandle>>(new Set());
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;

  const cancelAllPendingIdle = useCallback(() => {
    for (const handle of pendingIdleHandlesRef.current) {
      cancelIdle(handle);
    }
    pendingIdleHandlesRef.current.clear();
  }, []);

  const scheduleTrackedIdle = useCallback((fn: () => void, idleTimeoutMs: number) => {
    let handle: IdleHandle | null = null;
    handle = requestIdle(() => {
      if (handle != null) pendingIdleHandlesRef.current.delete(handle);
      fn();
    }, idleTimeoutMs);
    pendingIdleHandlesRef.current.add(handle);
  }, []);

  useEffect(() => cancelAllPendingIdle, [cancelAllPendingIdle]);

  const refreshDashboard = useCallback(async () => {
    if (!session) return;
    if (restrictedCurriculum && !isGoiTeknikariaCurriculum(curriculum)) return;

    cancelAllPendingIdle();
    const loadCycle = ++dashboardLoadCycleRef.current;
    recentSessionsAttemptedKeyRef.current = null;
    hydratedCurriculumRef.current = curriculum;
    const trace = createHomeLoadTrace(curriculum);
    homeLoadTraceRef.current = trace;
    homeHeroMarkedRef.current = false;
    homeCtaMarkedRef.current = false;
    homeHeroFinalCycleRef.current = null;
    homeLcpNodeMarkedRef.current = false;
    setHomeHeroFinalModel(null);

    const hadSameCurriculumBundle = bundleCurriculumRef.current === curriculum;
    if (!hadSameCurriculumBundle) {
      setDataLoading(true);
    }
    setDashboardSecondaryHydrating(true);
    setDataError(null);
    try {
      const primaryBundle = await loadDashboardPrimaryBundle(curriculum);
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      bundleCurriculumRef.current = curriculum;
      setBundle((prev) => (hadSameCurriculumBundle && prev ? prev : primaryBundle));
      setDataLoading(false);
      setDashboardSecondaryHydrating(true);
      markHomePrimaryReady(trace);

      const isImmediateHydrationView =
        currentViewRef.current === 'stats' || currentViewRef.current === 'test-selection';
      const schedule = (fn: () => void, idleTimeoutMs: number) => {
        if (isImmediateHydrationView) {
          fn();
        } else {
          scheduleTrackedIdle(fn, idleTimeoutMs);
        }
      };

      let resolveRecentSessions: (sessions: DashboardBundle['practiceState']['recentSessions'] | null) => void = () => undefined;
      const recentSessionsPromise = new Promise<DashboardBundle['practiceState']['recentSessions'] | null>((resolve) => {
        resolveRecentSessions = resolve;
      });

      schedule(() => {
        void getRecentSessionsForHome(curriculum)
          .then((recentSessions) => {
            resolveRecentSessions(recentSessions);
            if (dashboardLoadCycleRef.current !== loadCycle) return;
            setBundle((prev) => {
              if (!prev || bundleCurriculumRef.current !== curriculum) return prev;
              return {
                ...prev,
                practiceState: {
                  ...prev.practiceState,
                  recentSessions,
                },
              };
            });
          })
          .catch(() => {
            resolveRecentSessions(null);
          });
      }, 400);
      schedule(() => {
        void (async () => {
          try {
            const nextBundle = await hydrateDashboardBundle(primaryBundle, curriculum, {
              skipSharedCommonOverride: true,
            });
            if (dashboardLoadCycleRef.current !== loadCycle) return;

            const resolvedRecentSessions = isImmediateHydrationView ? await recentSessionsPromise : null;
            if (dashboardLoadCycleRef.current !== loadCycle) return;

            setBundle((prev) => {
              const recentSessions =
                resolvedRecentSessions?.length
                  ? resolvedRecentSessions
                  : prev?.practiceState.recentSessions?.length
                    ? prev.practiceState.recentSessions
                    : nextBundle.practiceState.recentSessions;
              return {
                ...nextBundle,
                practiceState: {
                  ...nextBundle.practiceState,
                  recentSessions,
                },
              };
            });
            setDashboardSecondaryHydrating(false);
            markHomeHydrated(trace);

            schedule(() => {
              void (async () => {
                const sharedOverride = await computeSharedCommonOverride(
                  curriculum,
                  nextBundle.questionBlocks,
                ).catch(() => null);
                if (!sharedOverride) return;
                if (dashboardLoadCycleRef.current !== loadCycle) return;
                setBundle((prev) => {
                  if (!prev?.practiceState.learningDashboardV2) return prev;
                  return {
                    ...prev,
                    practiceState: {
                      ...prev.practiceState,
                      learningDashboardV2: applySharedCommonOverrideToLearningV2(
                        prev.practiceState.learningDashboardV2,
                        sharedOverride,
                        prev.questionsCount,
                      ),
                    },
                  };
                });
              })();
            }, 2500);
          } catch (error) {
            if (dashboardLoadCycleRef.current !== loadCycle) return;
            setDashboardSecondaryHydrating(false);
            setBundle((prev) =>
              prev
                ? {
                    ...prev,
                    hydrationStatus: 'error',
                    telemetryError:
                      error instanceof Error
                        ? error.message
                        : t(
                            'No se ha podido cargar la telemetría detallada.',
                            'Ezin izan da telemetria zehatza kargatu.',
                          ),
                  }
                : prev,
            );
          }
        })();
      }, 1200);
    } catch (error) {
      if (dashboardLoadCycleRef.current !== loadCycle) return;
      hydratedCurriculumRef.current = null;
      setDashboardSecondaryHydrating(false);
      setDataError(
        error instanceof Error ? error.message : t('No se ha podido cargar el panel.', 'Ezin izan da panela kargatu.'),
      );
    } finally {
      if (dashboardLoadCycleRef.current === loadCycle) {
        setDataLoading(false);
      }
    }
  }, [cancelAllPendingIdle, curriculum, restrictedCurriculum, scheduleTrackedIdle, session, t]);

  const refreshDashboardSilently = useCallback(async () => {
    if (!session) return;
    if (restrictedCurriculum && !isGoiTeknikariaCurriculum(curriculum)) return;

    cancelAllPendingIdle();
    const loadCycle = ++dashboardLoadCycleRef.current;
    recentSessionsAttemptedKeyRef.current = null;
    hydratedCurriculumRef.current = curriculum;
    silentHydrationInFlightRef.current = curriculum;
    setDashboardSecondaryHydrating(true);
    setDataError(null);

    const hadSameCurriculumBundle = bundleCurriculumRef.current === curriculum;
    if (bundleCurriculumRef.current !== null && !hadSameCurriculumBundle) {
      bundleCurriculumRef.current = null;
      setBundle(null);
    }

    try {
      const recentSessionsPromise = getRecentSessionsForHome(curriculum)
        .then((recentSessions) => {
          if (dashboardLoadCycleRef.current !== loadCycle) return null;
          setBundle((prev) => {
            if (!prev || bundleCurriculumRef.current !== curriculum) return prev;
            return {
              ...prev,
              practiceState: {
                ...prev.practiceState,
                recentSessions,
              },
            };
          });
          return recentSessions;
        })
        .catch(() => null);

      const primaryBundle = await loadDashboardPrimaryBundle(curriculum);
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      bundleCurriculumRef.current = curriculum;
      setBundle((prev) => (hadSameCurriculumBundle && prev ? prev : primaryBundle));

      const nextBundle = await hydrateDashboardBundle(primaryBundle, curriculum, { skipSharedCommonOverride: true });
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      const resolvedRecentSessions = await recentSessionsPromise;
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      bundleCurriculumRef.current = curriculum;
      setDataError(null);
      setBundle((prev) => {
        const recentSessions =
          resolvedRecentSessions?.length
            ? resolvedRecentSessions
            : prev && bundleCurriculumRef.current === curriculum && prev.practiceState.recentSessions?.length
              ? prev.practiceState.recentSessions
              : nextBundle.practiceState.recentSessions;
        return {
          ...nextBundle,
          practiceState: {
            ...nextBundle.practiceState,
            recentSessions,
          },
        };
      });
      setDashboardSecondaryHydrating(false);

      scheduleTrackedIdle(() => {
        void (async () => {
          const sharedOverride = await computeSharedCommonOverride(
            curriculum,
            nextBundle.questionBlocks,
          ).catch(() => null);
          if (!sharedOverride) return;
          if (dashboardLoadCycleRef.current !== loadCycle) return;
          setBundle((prev) => {
            if (!prev?.practiceState.learningDashboardV2 || bundleCurriculumRef.current !== curriculum) return prev;
            return {
              ...prev,
              practiceState: {
                ...prev.practiceState,
                learningDashboardV2: applySharedCommonOverrideToLearningV2(
                  prev.practiceState.learningDashboardV2,
                  sharedOverride,
                  prev.questionsCount,
                ),
              },
            };
          });
        })();
      }, 2500);
    } catch (error) {
      if (dashboardLoadCycleRef.current === loadCycle) {
        hydratedCurriculumRef.current = null;
        setDashboardSecondaryHydrating(false);
        if (currentViewRef.current === 'stats') {
          const message =
            error instanceof Error
              ? error.message
              : t(
                  'No se ha podido cargar la telemetría detallada.',
                  'Ezin izan da telemetria zehatza kargatu.',
                );
          setDataError(message);
          setBundle((prev) =>
            prev
              ? {
                  ...prev,
                  hydrationStatus: 'error',
                  telemetryError: message,
                }
              : prev,
          );
        }
      }
    } finally {
      if (dashboardLoadCycleRef.current === loadCycle) {
        silentHydrationInFlightRef.current = null;
      }
    }
  }, [cancelAllPendingIdle, curriculum, restrictedCurriculum, scheduleTrackedIdle, session, t]);

  const resetBundleForCurriculumChange = useCallback(() => {
    cancelAllPendingIdle();
    dashboardLoadCycleRef.current += 1;
    recentSessionsAttemptedKeyRef.current = null;
    bundleCurriculumRef.current = null;
    hydratedCurriculumRef.current = null;
    silentHydrationInFlightRef.current = null;
    setBundle(null);
    setDataError(null);
  }, [cancelAllPendingIdle]);

  useEffect(() => {
    if (!session?.user?.id) return;
    let disposed = false;
    const userId = session.user.id;

    const drainPendingSessions = () => {
      void retryPendingPracticeSessionsInCloud(userId).then((result) => {
        if (disposed || result.synced === 0) return;
        void refreshDashboardSilently();
      });
    };

    drainPendingSessions();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', drainPendingSessions);
    }

    return () => {
      disposed = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', drainPendingSessions);
      }
    };
  }, [refreshDashboardSilently, session?.user?.id]);

  useEffect(() => {
    if (!session) return;
    if (hasManagementAccess && currentView === 'dashboard') {
      void refreshDashboard();
      return;
    }
    if (currentView === 'stats') {
      if (silentHydrationInFlightRef.current === curriculum) {
        return;
      }
      if (bundleCurriculumRef.current === curriculum) {
        void refreshDashboardSilently();
      } else {
        void refreshDashboard();
      }
      return;
    }
    if (!hasManagementAccess) {
      if (
        hydratedCurriculumRef.current !== curriculum &&
        silentHydrationInFlightRef.current !== curriculum
      ) {
        void refreshDashboardSilently();
      }
    }
  }, [curriculum, currentView, hasManagementAccess, refreshDashboard, refreshDashboardSilently, session]);

  const hasBundle = Boolean(bundle);
  const recentSessionsCount = bundle?.practiceState.recentSessions.length ?? 0;

  useEffect(() => {
    if (currentView !== 'stats') return;
    if (!hasBundle || recentSessionsCount > 0) return;
    const attemptKey = `${curriculum}:${dashboardLoadCycleRef.current}`;
    if (recentSessionsAttemptedKeyRef.current === attemptKey) return;
    recentSessionsAttemptedKeyRef.current = attemptKey;

    let cancelled = false;
    const expectedCycle = dashboardLoadCycleRef.current;

    void getRecentSessionsForHome(curriculum)
      .then((recentSessions) => {
        if (cancelled) return;
        if (dashboardLoadCycleRef.current !== expectedCycle) return;
        if (bundleCurriculumRef.current !== curriculum) return;
        if (recentSessions.length === 0) return;
        setBundle((prev) => {
          if (!prev || bundleCurriculumRef.current !== curriculum) return prev;
          return {
            ...prev,
            practiceState: {
              ...prev.practiceState,
              recentSessions,
            },
          };
        });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [curriculum, currentView, hasBundle, recentSessionsCount]);

  useEffect(() => {
    if (currentView !== 'dashboard') return;
    if (homeHeroMarkedRef.current) return;
    const trace = homeLoadTraceRef.current;
    if (!trace) return;

    const frame = window.requestAnimationFrame(() => {
      markHomeHeroVisible(trace);
      homeHeroMarkedRef.current = true;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [currentView]);

  useEffect(() => {
    if (currentView !== 'dashboard') return;
    if (homeCtaMarkedRef.current) return;
    const trace = homeLoadTraceRef.current;
    if (!trace) return;

    const frame = window.requestAnimationFrame(() => {
      markHomeCtaVisible(trace);
      homeCtaMarkedRef.current = true;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [currentView]);

  useEffect(() => {
    if (currentView !== 'dashboard') return;
    if (homeLcpNodeMarkedRef.current) return;
    const trace = homeLoadTraceRef.current;
    if (!trace) return;

    let rafId = 0;
    const check = () => {
      const node = document.querySelector('[data-home-lcp-title="true"]');
      if (node) {
        markHomeLcpNodeMounted(trace);
        homeLcpNodeMarkedRef.current = true;
        return;
      }
      rafId = window.requestAnimationFrame(check);
    };
    rafId = window.requestAnimationFrame(check);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentView, homeHeroFinalModel]);

  const persistHomeFirstPaintModel = useCallback(
    (nextModel: HomeFirstPaintModel) => {
      setHomeFirstPaintCache((prev) => {
        const current = prev[curriculum];
        if (
          current &&
          current.coachLabel === nextModel.coachLabel &&
          current.coachTitle === nextModel.coachTitle &&
          current.coachDescription === nextModel.coachDescription &&
          current.coachCtaLabel === nextModel.coachCtaLabel &&
          current.primaryCardTitle === nextModel.primaryCardTitle &&
          current.primaryCardDescription === nextModel.primaryCardDescription &&
          current.primaryCardCtaLabel === nextModel.primaryCardCtaLabel
        ) {
          return prev;
        }
        const updated = { ...prev, [curriculum]: nextModel };
        try {
          window.localStorage.setItem(homeFirstPaintStorageKey(session.user.id), JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    },
    [curriculum, session.user.id],
  );

  const commitHomeHeroFinalModel = useCallback((model: HomeHeroFinalModel) => {
    const trace = homeLoadTraceRef.current;
    if (!trace) return () => undefined;
    if (homeHeroFinalCycleRef.current === trace.cycleId) return () => undefined;

    setHomeHeroFinalModel(model);
    homeHeroFinalCycleRef.current = trace.cycleId;
    const frame = window.requestAnimationFrame(() => markHomeHeroFinalReady(trace));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return {
    bundle,
    setBundle,
    restrictedCurriculum,
    dataLoading,
    dashboardSecondaryHydrating,
    dataError,
    setDataError,
    homeFirstPaintModel: homeFirstPaintCache[curriculum] ?? null,
    homeHeroFinalModel,
    refreshDashboard,
    refreshDashboardSilently,
    resetBundleForCurriculumChange,
    persistHomeFirstPaintModel,
    commitHomeHeroFinalModel,
  };
}

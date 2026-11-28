import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Session } from '@supabase/supabase-js';
import ClipboardList from 'lucide-react/dist/esm/icons/clipboard-list';
import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap';
import LayoutDashboard from 'lucide-react/dist/esm/icons/layout-dashboard';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import LogOut from 'lucide-react/dist/esm/icons/log-out';
import Database from 'lucide-react/dist/esm/icons/database';
import Menu from 'lucide-react/dist/esm/icons/menu';
import Settings from 'lucide-react/dist/esm/icons/settings';
import Users from 'lucide-react/dist/esm/icons/users';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import BookOpen from 'lucide-react/dist/esm/icons/book-open';
import Flame from 'lucide-react/dist/esm/icons/flame';
import Star from 'lucide-react/dist/esm/icons/star';
import Trophy from 'lucide-react/dist/esm/icons/trophy';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import Check from 'lucide-react/dist/esm/icons/check';
import X from 'lucide-react/dist/esm/icons/x';
import CheckCircle2 from 'lucide-react/dist/esm/icons/check-circle-2';
import AlertTriangle from 'lucide-react/dist/esm/icons/alert-triangle';
import { orderTopicQuestions } from '../../lib/challenge';
import TopicReviewAction from '../TopicReviewAction';
import type { TopicPracticeContext } from '../../types';
import type { TestSelectionStateSnapshot } from '../TestSelection';
import {
  GOI_TEKNIKARIA_FALLBACK_OPTION,
  getCurriculumAccessPolicyForIdentity,
  getRestrictedCurriculumForIdentity,
  filterCurriculumOptionsByAllowedKeys,
  readAllowedCurriculumKeys,
} from '../../features/authenticatedShell/restrictedCurriculum';
import { readHomeFirstPaintCache, homeFirstPaintStorageKey, type HomeFirstPaintModel } from '../../features/authenticatedShell/homeFirstPaintStorage';
import { cancelIdle, requestIdle, type IdleHandle } from '../../features/authenticatedShell/shellIdle';
import { startOfDay } from '../../features/authenticatedShell/shellDateUtils';
import type { ShellView as View, TestReturnTarget } from '../../features/authenticatedShell/shellTypes';
import StudySubNav from '../StudySubNav';
import { fetchStudyTopicsAvailable, setStudyTopicsAvailable } from '../../features/studyTopics/availability';
import { isStudyHash } from '../../features/studyTopics/route';
import MobileTabBar from '../MobileTabBar';
import MobileTopBar from '../MobileTopBar';
import Dashboard from '../dashboard/Dashboard';
import TodayPlanStrip from '../TodayPlanStrip';
import { createId } from '../../lib/id';
import {
  buildFallbackCurriculumOptions,
  DEFAULT_CURRICULUM,
  formatCurriculumLabel,
  getAvailableCurriculums,
  getCurriculumCategoryGroupLabel,
  getCurriculumCategoryOptions,
  getPublishedGeneralLawBlocks,
  getPublishedGeneralLaws,
  getPracticeBatchByCategory,
  getCustomPracticeBatch,
  getMostFailedPracticeBatch,
  getRandomPracticeBatch,
  getRecentSessionsForHome,
  getQuestionsByNumberRange,
  getStudyData,
  getStudyQuestionsSlice,
  applySharedCommonOverrideToLearningV2,
  computeSharedCommonOverride,
  hydrateDashboardBundle,
  invalidateCloudStatsCaches,
  loadDashboardPrimaryBundle,
  recordPracticeSessionInCloud,
  retryPendingPracticeSessionsInCloud,
  signOut,
  getQuantiaManagementPermissions,
  updateMyExamTarget,
  type CurriculumOption,
  type DashboardBundle,
  type StudyQuestionData,
} from '../../lib/quantiaApi';
import type { MistakeReviewPeriod } from '../../lib/questionBlockStats';
import { useGeneralLawArticles } from '../../hooks/useGeneralLawArticles';
import { useGeneralLawTrainingSelection } from '../../hooks/useGeneralLawTrainingSelection';
import type { CustomPracticeConfig } from '../../domain/customPractice/customPracticeTypes';
import { buildCoachPlanV2, buildExecutableSessionPlanFromCoach } from '../../lib/coach';
import { getContinuityLine } from '../../lib/continuity';
import {
  createHomeLoadTrace,
  markHomeHeroVisible,
  markHomeHeroFinalReady,
  markHomeLcpNodeMounted,
  markHomeCtaVisible,
  markHomeHydrated,
  markHomePrimaryReady,
  type HomeLoadTrace,
} from '../../lib/homeLoadMetrics';
import { trackDecisionOnce, trackEffect } from '../../lib/telemetry';
import { calculateActiveDayStreak } from '../../lib/practiceStatistics';
import { readVisibleCurriculumIds } from '../../lib/curriculumVisibility';
import {
  readVisiblePracticeModeIds,
  type PracticeModeVisibilityId,
} from '../../lib/practiceModeVisibility';
import {
  readCustomPracticeSupport,
} from '../../lib/customPracticePreferences';
import {
  readPenaltyRule,
  type PenaltyRuleId,
} from '../../lib/netScore';
import {
  fetchCloudUserPreferences,
  saveUserPreferences,
} from '../../lib/userPreferencesApi';
import { getBalancedMixedPracticeBatch } from '../../lib/mixedPracticeBatch';
import {
  buildPracticeEmptyStateModel,
  resolveEmptyStateReason,
  type PracticeEmptyStateAction,
  type PracticeEmptyStateModel,
} from '../../lib/practiceEmptyState';

const loadTestSelection = () => import('../TestSelection');
const loadTestInterface = () => import('../TestInterface');
const loadStudyInterface = () => import('../StudyInterface');
const loadPostTestStats = () => import('../PostTestStats');
const loadStudyExplorer = () => import('../StudyExplorer');
const loadSettingsPanel = () => import('../SettingsPanel');
const loadStatsDashboard = () => import('../StatsDashboard');
const loadStudyQuestionBank = () => import('../StudyQuestionBank');
const loadMyNotesAndHighlights = () => import('../MyNotesAndHighlights');
const loadStudyTopicsLibrary = () => import('../../features/studyTopics/StudyTopicsLibrary');
const loadTelemetryDebugPanel = () => import('../TelemetryDebugPanel');
const loadAdminQuestions = () => import('../admin/AdminQuestions');
const loadAdminDashboard = () => import('../admin/AdminDashboard');
const loadAdminStudents = () => import('../admin/AdminStudents');
const loadAdminCatalogs = () => import('../admin/AdminCatalogs');
const loadAdminQuality = () => import('../admin/AdminQuality');

const TestSelection = lazy(loadTestSelection);
const TestInterface = lazy(loadTestInterface);
const StudyInterface = lazy(loadStudyInterface);
const PostTestStats = lazy(loadPostTestStats);
const StudyExplorer = lazy(loadStudyExplorer);
const SettingsPanel = lazy(loadSettingsPanel);
const StatsDashboard = lazy(loadStatsDashboard);
const StudyQuestionBank = lazy(loadStudyQuestionBank);
const MyNotesAndHighlights = lazy(loadMyNotesAndHighlights);
const StudyTopicsLibrary = lazy(loadStudyTopicsLibrary);
const StudyTopicNotes = lazy(() => import('../../features/studyTopics/StudyTopicNotes'));
const TelemetryDebugPanel = lazy(loadTelemetryDebugPanel);
const AdminQuestions = lazy(loadAdminQuestions);
const AdminDashboard = lazy(loadAdminDashboard);
const AdminStudents = lazy(loadAdminStudents);
const AdminCatalogs = lazy(loadAdminCatalogs);
const AdminQuality = lazy(loadAdminQuality);
import {
  buildCoachCopySeed,
  buildHeaderStatusCopy,
  buildWeakAreaCopy,
  buildWeeklyDeltaLabel,
  getSurfaceCopy,
  resolveCoachSurfaceState,
} from '../../lib/coachCopyV2';
import {
  LocaleProvider,
  getLocaleForCurriculum,
  getWeekdayLabels,
  isLawSelectionCurriculum as hasLawSelection,
  isSingleScopeCurriculum,
} from '../../lib/locale';
import {
  ActivePracticeSession,
  FinishedTestPayload,
  GeneralLaw,
  GeneralLawBlock,
  GeneralLawTrainingSelection,
  PracticeFilters,
  PracticeMode,
  Question,
  SyllabusType,
  TestResult,
  formatModeLabel,
  formatSyllabusLabel,
} from '../../types';

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
  };
};

type HomeHeroFinalModel = {
  label: string;
  title: string;
  description: string;
  ctaLabel: string;
};
const toLocalDayKey = (value: string | null | undefined) => {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const curriculumHasActivity = (option: CurriculumOption) =>
  (option.sessionCount ?? 0) > 0 ||
  (option.answeredCount ?? 0) > 0 ||
  Boolean(option.lastStudiedAt);
const normalizeCurriculumId = (value: string | null | undefined) =>
  String(value ?? '').trim().toLowerCase().replace(/_/g, '-');
const isGoiTeknikariaCurriculum = (value: string | null | undefined) => {
  const normalized = normalizeCurriculumId(value);
  return normalized === 'goi-teknikaria' || normalized.startsWith('goi-teknikaria-');
};

const CURRICULUM_STORAGE_KEY = 'quantia_curriculum';
const LEGACY_CURRICULUM_STORAGE_KEY = 'osakitest_curriculum';

type AuthenticatedAppShellProps = {
  assignedKeys?: string[];
  session: Session;
};

export default function AuthenticatedAppShell({ session, assignedKeys }: AuthenticatedAppShellProps) {
  const [selectedCurriculum, setCurriculum] = useState<string>(() => {
    try {
      return (
        window.localStorage.getItem(CURRICULUM_STORAGE_KEY) ||
        window.localStorage.getItem(LEGACY_CURRICULUM_STORAGE_KEY) ||
        DEFAULT_CURRICULUM
      );
    } catch {
      // ignore
    }
    return DEFAULT_CURRICULUM;
  });
  const curriculum = assignedKeys && !assignedKeys.some(key => normalizeCurriculumId(key) === normalizeCurriculumId(selectedCurriculum))
    ? assignedKeys[0] : selectedCurriculum;
  const [curriculumOptions, setCurriculumOptions] = useState<CurriculumOption[]>(() =>
    buildFallbackCurriculumOptions(curriculum),
  );
  const [curriculumOptionsLoading, setCurriculumOptionsLoading] = useState(false);
  const [selectedVisibleCurriculumIds, setSelectedVisibleCurriculumIds] = useState<string[] | null>(() =>
    readVisibleCurriculumIds(session.user.id),
  );
  const [visiblePracticeModeIds, setVisiblePracticeModeIds] = useState<PracticeModeVisibilityId[]>(() =>
    readVisiblePracticeModeIds(session.user.id),
  );
  const [customPracticeSupport, setCustomPracticeSupport] = useState(() =>
    readCustomPracticeSupport(session.user.id),
  );
  const [penaltyRule, setPenaltyRule] = useState<PenaltyRuleId>(() =>
    readPenaltyRule(session.user.id),
  );

  useEffect(() => {
    let active = true;
    setSelectedVisibleCurriculumIds(readVisibleCurriculumIds(session.user.id));
    setVisiblePracticeModeIds(readVisiblePracticeModeIds(session.user.id));
    setCustomPracticeSupport(readCustomPracticeSupport(session.user.id));
    setPenaltyRule(readPenaltyRule(session.user.id));

    void fetchCloudUserPreferences(session.user.id).then((cloud) => {
      if (!active || !cloud) return;
      if (cloud.visibleCurriculumIds !== null) {
        setSelectedVisibleCurriculumIds(cloud.visibleCurriculumIds);
      }
      setVisiblePracticeModeIds(cloud.visiblePracticeModeIds);
      setCustomPracticeSupport(cloud.customSupportMode);
      setPenaltyRule(cloud.penaltyRule);
    });

    return () => {
      active = false;
    };
  }, [session.user.id]);
  const [curriculumMenuOpen, setCurriculumMenuOpen] = useState(false);
  const [curriculumMenuStyle, setCurriculumMenuStyle] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [hasStudyTopics, setHasStudyTopics] = useState(false);
  const [testSelectionState, setTestSelectionState] = useState<TestSelectionStateSnapshot | null>(null);
  const [testReturnTarget, setTestReturnTarget] = useState<TestReturnTarget | null>(null);
  const [selectedSyllabus, setSelectedSyllabus] = useState<SyllabusType | null>(null);
  const [selectedLawFilter, setSelectedLawFilter] = useState<string | null>(null);
  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dashboardSecondaryHydrating, setDashboardSecondaryHydrating] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [practiceEmptyState, setPracticeEmptyState] = useState<PracticeEmptyStateModel | null>(null);
  const [syncingSession, setSyncingSession] = useState(false);
  const [activeSession, setActiveSession] = useState<ActivePracticeSession | null>(null);
  const [activeTestSupport, setActiveTestSupport] = useState<{
    supportMode: { showMarks: boolean; showNotes: boolean };
    studyData: StudyQuestionData;
  } | null>(null);
  const [lastTestPayload, setLastTestPayload] = useState<FinishedTestPayload | null>(null);
  const [activeStudySession, setActiveStudySession] = useState<ActivePracticeSession | null>(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [discoveredLawOptions, setDiscoveredLawOptions] = useState<string[]>([]);
  const [discoveredLawOptionsLoading, setDiscoveredLawOptionsLoading] = useState(false);
  const [generalLawOptions, setGeneralLawOptions] = useState<GeneralLaw[]>([]);
  const [activeGeneralLawId, setActiveGeneralLawId] = useState<string | null>(null);
  const [generalLawBlocks, setGeneralLawBlocks] = useState<GeneralLawBlock[]>([]);
  const [generalLawBlocksLoading, setGeneralLawBlocksLoading] = useState(false);
  const [officialArticleCounts, setOfficialArticleCounts] = useState<Record<string, number>>({});
  const [generalLawBlockSelectionError, setGeneralLawBlockSelectionError] = useState<string | null>(null);
  const [mobileChromeCompact, setMobileChromeCompact] = useState(false);
  const curriculumMenuRef = useRef<HTMLDivElement | null>(null);
  const curriculumTriggerRef = useRef<HTMLButtonElement | null>(null);
  const curriculumMenuPanelRef = useRef<HTMLDivElement | null>(null);
  const preferredCurriculumAppliedRef = useRef<string | null>(null);
  const dashboardLoadCycleRef = useRef(0);
  const bundleCurriculumRef = useRef<string | null>(null);
  const hydratedCurriculumRef = useRef<string | null>(null);
  const silentHydrationInFlightRef = useRef<string | null>(null);
  const homeLoadTraceRef = useRef<HomeLoadTrace | null>(null);
  const homeHeroMarkedRef = useRef(false);
  const homeCtaMarkedRef = useRef(false);
  const homeHeroFinalCycleRef = useRef<string | null>(null);
  const homeLcpNodeMarkedRef = useRef(false);
  const recentSessionsFetchInFlightRef = useRef(false);
  const [homeFirstPaintCache, setHomeFirstPaintCache] = useState<Record<string, HomeFirstPaintModel>>(
    () => readHomeFirstPaintCache(session.user.id),
  );
  const [homeHeroFinalModel, setHomeHeroFinalModel] = useState<HomeHeroFinalModel | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const locale = getLocaleForCurriculum(curriculum);
  const isBasque = locale === 'eu';
  const t = useCallback((es: string, eu: string) => (isBasque ? eu : es), [isBasque]);
  const weekdayLabels = useMemo(() => getWeekdayLabels(locale), [locale]);
  const isLawSelectionCurriculum = useMemo(() => hasLawSelection(curriculum), [curriculum]);
  const isSingleScopePracticeCurriculum = useMemo(() => isSingleScopeCurriculum(curriculum), [curriculum]);
  const restrictedCurriculum = useMemo(
    () => assignedKeys ? null : getRestrictedCurriculumForIdentity(session, bundle?.identity ?? null),
    [assignedKeys, bundle?.identity, session],
  );
  const curriculumAccessPolicy = useMemo(
    () => assignedKeys ? null : getCurriculumAccessPolicyForIdentity(session, bundle?.identity ?? null),
    [assignedKeys, bundle?.identity, session],
  );
  const allowedCurriculumKeys = useMemo(() => readAllowedCurriculumKeys(session), [session]);
  const effectiveAllowedCurriculumKeys = useMemo(
    () => assignedKeys ??
      Array.from(
        new Set([
          ...allowedCurriculumKeys,
          ...(Array.isArray(curriculumAccessPolicy?.allowedCurriculumKeys)
            ? curriculumAccessPolicy.allowedCurriculumKeys
            : []),
        ]),
      ),
    [assignedKeys, allowedCurriculumKeys, curriculumAccessPolicy],
  );
  const preferredCurriculumId = curriculumAccessPolicy?.preferredCurriculumId ?? null;
  const [isManagementOwner, setIsManagementOwner] = useState(false);
  const [managementPermissions, setManagementPermissions] = useState<Record<string, boolean> | null>(null);
  useEffect(() => {
    let active = true;
    setManagementPermissions(null);
    setIsManagementOwner(false);
    void getQuantiaManagementPermissions()
      .then(({ permissions, isOwner }) => { if (active) { setManagementPermissions(permissions); setIsManagementOwner(isOwner); } })
      .catch(() => { if (active) setManagementPermissions(null); });
    return () => { active = false; };
  }, [session.user.id]);
  const hasManagementAccess = Object.values(managementPermissions ?? {}).some(Boolean);
  const canManageQuestions = managementPermissions?.['questions.manage'] === true;
  const canManageCatalogs = managementPermissions?.['catalogs.manage'] === true;
  const canManageUsers = managementPermissions?.['users.manage'] === true;
  const canReadStatistics = managementPermissions?.['statistics.read'] === true;
  const canManageQuality = managementPermissions?.['quality.manage'] === true;
  useEffect(() => {
    if (managementPermissions === null) return;
    if (!hasManagementAccess) {
      if (
        currentView === 'dashboard' ||
        currentView === 'admin-questions' ||
        currentView === 'admin-dashboard' ||
        currentView === 'admin-students' ||
        currentView === 'admin-catalogs' ||
        currentView === 'admin-quality'
      ) {
        setCurrentView('test-selection');
      }
      return;
    }

    if (currentView === 'dashboard') {
      setCurrentView('admin-dashboard');
    }
    if (hasManagementAccess && currentView === 'admin-questions' && !canManageQuestions) setCurrentView('admin-dashboard');
    if (hasManagementAccess && currentView === 'admin-catalogs' && !canManageCatalogs) setCurrentView('admin-dashboard');
    if (hasManagementAccess && currentView === 'admin-students' && !canManageUsers) setCurrentView('admin-dashboard');
    if (hasManagementAccess && currentView === 'admin-quality' && !canManageQuality) setCurrentView('admin-dashboard');
  }, [currentView, hasManagementAccess, canManageQuestions, canManageCatalogs, canManageUsers, canManageQuality, managementPermissions]);
  const accessibleCurriculumOptions = useMemo(() => {
    const limitedOptions = assignedKeys
      ? assignedKeys.map(id => curriculumOptions.find(option => normalizeCurriculumId(option.id) === normalizeCurriculumId(id))
          ?? buildFallbackCurriculumOptions(id).find(option => option.id === id)!)
      : filterCurriculumOptionsByAllowedKeys(curriculumOptions, effectiveAllowedCurriculumKeys);
    const preferredMatches = preferredCurriculumId
      ? limitedOptions.filter((option) => normalizeCurriculumId(option.id) === normalizeCurriculumId(preferredCurriculumId))
      : [];
    const orderedOptions =
      preferredMatches.length > 0
        ? [
            ...preferredMatches,
            ...limitedOptions.filter(
              (option) => normalizeCurriculumId(option.id) !== normalizeCurriculumId(preferredCurriculumId),
            ),
          ]
        : limitedOptions;
    if (!restrictedCurriculum) return orderedOptions;

    const matches = orderedOptions.filter((option) => isGoiTeknikariaCurriculum(option.id));
    if (matches.length === 0) {
      return [GOI_TEKNIKARIA_FALLBACK_OPTION];
    }

    const scored = [...matches].sort((left, right) => {
      const score = (option: CurriculumOption) =>
        (typeof option.questionCount === 'number' && option.questionCount > 0 ? 4 : 0) +
        (curriculumHasActivity(option) ? 2 : 0) +
        (isGoiTeknikariaCurriculum(option.id) ? 1 : 0);
      return score(right) - score(left);
    });

    return [scored[0]];
  }, [assignedKeys, curriculumOptions, effectiveAllowedCurriculumKeys, preferredCurriculumId, restrictedCurriculum]);
  const visibleCurriculumOptions = useMemo(() => {
    if (!selectedVisibleCurriculumIds) return accessibleCurriculumOptions;
    const selected = new Set(selectedVisibleCurriculumIds.map(normalizeCurriculumId));
    const filtered = accessibleCurriculumOptions.filter((option) => selected.has(normalizeCurriculumId(option.id)));
    return filtered.length > 0 ? filtered : accessibleCurriculumOptions;
  }, [accessibleCurriculumOptions, selectedVisibleCurriculumIds]);

  useEffect(() => {
    let cancelled = false;
    void fetchStudyTopicsAvailable(curriculum).then((value) => {
      if (cancelled) return;
      setHasStudyTopics(value);
      setStudyTopicsAvailable(value);
      if (!value) setCurrentView((view) => (view === 'study-topics' ? 'study-bank' : view));
      // Enlace directo a un tema (#temario/28/manual): abre el Temario.
      else if (isStudyHash(window.location.hash)) setCurrentView('study-topics');
    });
    return () => {
      cancelled = true;
    };
  }, [curriculum]);

  useEffect(() => {
    if (!hasStudyTopics) return;
    const onHash = () => {
      if (isStudyHash(window.location.hash)) setCurrentView('study-topics');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [hasStudyTopics]);

  useEffect(() => {
    if (currentView === 'test-active' || currentView === 'study-active') {
      setSidebarOpen(false);
    }
  }, [currentView]);

  useEffect(() => {
    if (!session) return;
    const shouldWarmup = hasManagementAccess ? currentView === 'dashboard' : currentView === 'test-selection';
    if (!shouldWarmup) return;
    if (import.meta.env.DEV) return;

    const connection =
      typeof navigator !== 'undefined' ? (navigator as NavigatorWithConnection).connection : undefined;
    if (connection?.saveData) return;

    let secondaryHandle: IdleHandle | null = null;
    let primaryHandle: IdleHandle | null = null;
    let warmupStarted = false;
    let warmupTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleWarmup = () => {
      if (warmupStarted) return;
      warmupStarted = true;

      primaryHandle = requestIdle(() => {
        void Promise.allSettled([
          loadTestSelection(),
          loadStudyQuestionBank(),
          loadSettingsPanel(),
        ]);

        secondaryHandle = requestIdle(() => {
          void Promise.allSettled([
            loadStudyInterface(),
            loadTestInterface(),
            loadPostTestStats(),
          ]);
        }, 6500);
      }, 3500);
    };

    const handleUserIntent = () => {
      scheduleWarmup();
    };

    warmupTimer = setTimeout(scheduleWarmup, 3500);
    window.addEventListener('pointerdown', handleUserIntent, { passive: true, once: true });
    window.addEventListener('keydown', handleUserIntent, { once: true });

    return () => {
      if (warmupTimer) clearTimeout(warmupTimer);
      window.removeEventListener('pointerdown', handleUserIntent);
      window.removeEventListener('keydown', handleUserIntent);
      cancelIdle(primaryHandle);
      cancelIdle(secondaryHandle);
    };
  }, [currentView, hasManagementAccess, session]);

  const telemetryEnabled = useMemo(() => {
    if (bundle?.identity.is_admin) return true;
    try {
      if (window.localStorage.getItem('quantia.debug.telemetry') === '1') return true;
    } catch {
      void 0;
    }
    try {
      return new URLSearchParams(window.location.search).get('telemetry') === '1';
    } catch {
      return false;
    }
  }, [bundle?.identity.is_admin]);

  useEffect(() => {
    if (currentView !== 'telemetry') return;
    if (telemetryEnabled) return;
    setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
  }, [currentView, telemetryEnabled, hasManagementAccess]);

  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;

  const refreshDashboard = useCallback(async () => {
    if (!session) return;
    if (restrictedCurriculum && !isGoiTeknikariaCurriculum(curriculum)) return;

    const loadCycle = ++dashboardLoadCycleRef.current;
    hydratedCurriculumRef.current = curriculum;
    const trace = createHomeLoadTrace(curriculum);
    homeLoadTraceRef.current = trace;
    homeHeroMarkedRef.current = false;
    homeCtaMarkedRef.current = false;
    homeHeroFinalCycleRef.current = null;
    homeLcpNodeMarkedRef.current = false;
    setHomeHeroFinalModel(null);

    setDataLoading(true);
    setDashboardSecondaryHydrating(false);
    setDataError(null);
    try {
      const primaryBundle = await loadDashboardPrimaryBundle(curriculum);
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      bundleCurriculumRef.current = curriculum;
      setBundle(primaryBundle);
      setDataLoading(false);
      setDashboardSecondaryHydrating(true);
      markHomePrimaryReady(trace);

      const isStatsActive = currentViewRef.current === 'stats';
      const schedule = (fn: () => void, idleTimeoutMs: number) => {
        if (isStatsActive) {
          fn();
        } else {
          requestIdle(fn, idleTimeoutMs);
        }
      };

      schedule(() => {
        void getRecentSessionsForHome(curriculum)
          .then((recentSessions) => {
            if (dashboardLoadCycleRef.current !== loadCycle) return;
            setBundle((prev) => {
              if (!prev) return prev;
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
            void 0;
          });
      }, 400);
      schedule(() => {
        void (async () => {
          try {
            const nextBundle = await hydrateDashboardBundle(primaryBundle, curriculum, {
              skipSharedCommonOverride: true,
            });
            if (dashboardLoadCycleRef.current !== loadCycle) return;

            setBundle((prev) => {
              const recentSessions =
                prev?.practiceState.recentSessions?.length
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
      setDashboardSecondaryHydrating(false);
      setDataError(
        error instanceof Error ? error.message : t('No se ha podido cargar el panel.', 'Ezin izan da panela kargatu.'),
      );
    } finally {
      if (dashboardLoadCycleRef.current === loadCycle) {
        setDataLoading(false);
      }
    }
  }, [curriculum, restrictedCurriculum, session, t]);

  const refreshDashboardSilently = useCallback(async () => {
    if (!session) return;
    if (restrictedCurriculum && !isGoiTeknikariaCurriculum(curriculum)) return;

    const loadCycle = ++dashboardLoadCycleRef.current;
    hydratedCurriculumRef.current = curriculum;
    silentHydrationInFlightRef.current = curriculum;
    setDashboardSecondaryHydrating(true);

    const hadSameCurriculumBundle = bundleCurriculumRef.current === curriculum;
    if (bundleCurriculumRef.current !== null && !hadSameCurriculumBundle) {
      bundleCurriculumRef.current = null;
      setBundle(null);
    }

    try {
      const primaryBundle = await loadDashboardPrimaryBundle(curriculum);
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      bundleCurriculumRef.current = curriculum;
      setBundle((prev) => (hadSameCurriculumBundle && prev ? prev : primaryBundle));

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

      const nextBundle = await hydrateDashboardBundle(primaryBundle, curriculum, { skipSharedCommonOverride: true });
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      const resolvedRecentSessions = await recentSessionsPromise;
      if (dashboardLoadCycleRef.current !== loadCycle) return;

      bundleCurriculumRef.current = curriculum;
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

      requestIdle(() => {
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
    } catch {
      if (dashboardLoadCycleRef.current === loadCycle) {
        hydratedCurriculumRef.current = null;
        setDashboardSecondaryHydrating(false);
      }
      void 0;
    } finally {
      if (dashboardLoadCycleRef.current === loadCycle) {
        silentHydrationInFlightRef.current = null;
      }
    }
  }, [curriculum, restrictedCurriculum, session]);

  useEffect(() => {
    if (!session?.user?.id) return;
    let disposed = false;

    void retryPendingPracticeSessionsInCloud(session.user.id).then((result) => {
      if (disposed || result.synced === 0) return;
      void refreshDashboardSilently();
    });

    return () => {
      disposed = true;
    };
  }, [refreshDashboardSilently, session?.user?.id]);

  useEffect(() => {
    if (!session) return;

    let disposed = false;
    requestIdle(() => {
      if (disposed) return;
      setCurriculumOptionsLoading(true);

      getAvailableCurriculums(curriculum)
        .then((options) => {
          if (disposed) return;
          setCurriculumOptions(options);
        })
        .catch(() => {
          if (disposed) return;
          setCurriculumOptions(buildFallbackCurriculumOptions(curriculum));
        })
        .finally(() => {
          if (!disposed) {
            setCurriculumOptionsLoading(false);
          }
        });
    }, 2000);

    return () => {
      disposed = true;
    };
  }, [curriculum, session]);

  const bundleLawOptions = useMemo(() => {
    const labels = (bundle?.practiceState.learningDashboardV2?.lawBreakdown ?? [])
      .map((item) => getCurriculumCategoryGroupLabel(curriculum, item.ley_referencia))
      .map((value) => String(value ?? '').trim())
      .filter(Boolean);

    return Array.from(new Set(labels)).sort((a, b) => a.localeCompare(b, locale === 'eu' ? 'eu' : 'es'));
  }, [bundle, curriculum, locale]);

  const lawOptions = useMemo(() => {
    const labels = [...bundleLawOptions, ...discoveredLawOptions]
      .map((value) => value.trim())
      .filter(Boolean);

    return Array.from(new Set(labels)).sort((a, b) => a.localeCompare(b, locale === 'eu' ? 'eu' : 'es'));
  }, [bundleLawOptions, discoveredLawOptions, locale]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum) {
      setDiscoveredLawOptions([]);
      setDiscoveredLawOptionsLoading(false);
      return;
    }

    let disposed = false;
    setDiscoveredLawOptionsLoading(true);

    getCurriculumCategoryOptions(curriculum)
      .then((options) => {
        if (disposed) return;
        setDiscoveredLawOptions(options);
      })
      .catch(() => {
        if (disposed) return;
        setDiscoveredLawOptions([]);
      })
      .finally(() => {
        if (!disposed) {
          setDiscoveredLawOptionsLoading(false);
        }
      });

    return () => {
      disposed = true;
    };
  }, [curriculum, isLawSelectionCurriculum, session]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum) {
      setGeneralLawOptions([]);
      setActiveGeneralLawId(null);
      setGeneralLawBlocks([]);
      setGeneralLawBlockSelectionError(null);
      return;
    }

    let disposed = false;
    getPublishedGeneralLaws(curriculum)
      .then((laws) => {
        if (disposed) return;
        setGeneralLawOptions(laws);
        setActiveGeneralLawId((current) =>
          current && laws.some((law) => law.id === current) ? current : laws[0]?.id ?? null,
        );
      })
      .catch(() => {
        if (disposed) return;
        setGeneralLawOptions([]);
        setActiveGeneralLawId(null);
      });

    return () => {
      disposed = true;
    };
  }, [curriculum, isLawSelectionCurriculum, session]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum || !activeGeneralLawId) {
      setGeneralLawBlocks([]);
      setOfficialArticleCounts({});
      setGeneralLawBlocksLoading(false);
      return;
    }

    let disposed = false;
    setGeneralLawBlocksLoading(true);
    setGeneralLawBlockSelectionError(null);

    getPublishedGeneralLawBlocks(activeGeneralLawId, { curriculumKey: curriculum })
      .then((blocks) => {
        if (disposed) return;
        setGeneralLawBlocks(blocks);
      })
      .catch((error) => {
        if (disposed) return;
        setGeneralLawBlocks([]);
        setGeneralLawBlockSelectionError(
          error instanceof Error
            ? error.message
            : t('No se han podido cargar los bloques de la ley.', 'Ezin izan dira legearen blokeak kargatu.'),
        );
      })
      .finally(() => {
        if (!disposed) {
          setGeneralLawBlocksLoading(false);
        }
      });

    return () => {
      disposed = true;
    };
  }, [activeGeneralLawId, curriculum, isLawSelectionCurriculum, session, t]);

  useEffect(() => {
    if (!session || !isLawSelectionCurriculum || !activeGeneralLawId) {
      setOfficialArticleCounts({});
      return;
    }
    let disposed = false;
    import('../../repositories/officialPastQuestionsRepository')
      .then(({ getOfficialArticleCounts }) => getOfficialArticleCounts(activeGeneralLawId))
      .then((counts) => {
        if (!disposed) setOfficialArticleCounts(counts);
      })
      .catch(() => {
        if (!disposed) setOfficialArticleCounts({});
      });
    return () => {
      disposed = true;
    };
  }, [activeGeneralLawId, isLawSelectionCurriculum, session]);

  useEffect(() => {
    const userId = String(session?.user?.id ?? '').trim();
    if (!userId) return;
    if (!preferredCurriculumId) return;

    const preferredOption = visibleCurriculumOptions.find(
      (option) => normalizeCurriculumId(option.id) === normalizeCurriculumId(preferredCurriculumId),
    );
    const nextCurriculum = preferredOption?.id ?? preferredCurriculumId;
    const applyKey = `${userId}:${normalizeCurriculumId(nextCurriculum)}`;
    if (preferredCurriculumAppliedRef.current === applyKey) return;

    preferredCurriculumAppliedRef.current = applyKey;
    if (curriculum !== nextCurriculum) {
      setCurriculum(nextCurriculum);
    }
    try {
      window.localStorage.setItem(CURRICULUM_STORAGE_KEY, nextCurriculum);
      window.localStorage.setItem(LEGACY_CURRICULUM_STORAGE_KEY, nextCurriculum);
    } catch {
      // ignore
    }
  }, [curriculum, preferredCurriculumId, session?.user?.id, visibleCurriculumOptions]);

  useEffect(() => {
    if (restrictedCurriculum && !isGoiTeknikariaCurriculum(curriculum)) {
      const nextCurriculum = visibleCurriculumOptions[0]?.id ?? restrictedCurriculum;
      if (!nextCurriculum) return;
      setCurriculum(nextCurriculum);
      try {
        window.localStorage.setItem(CURRICULUM_STORAGE_KEY, nextCurriculum);
        window.localStorage.setItem(LEGACY_CURRICULUM_STORAGE_KEY, nextCurriculum);
      } catch {
        // ignore
      }
      return;
    }

    if (effectiveAllowedCurriculumKeys.length > 0) {
      const allowed = visibleCurriculumOptions.find((opt) => opt.id === curriculum);
      if (!allowed) {
        const nextCurriculum =
          visibleCurriculumOptions.find(
            (option) => preferredCurriculumId && normalizeCurriculumId(option.id) === normalizeCurriculumId(preferredCurriculumId),
          )?.id ?? visibleCurriculumOptions[0]?.id;
        if (nextCurriculum && nextCurriculum !== curriculum) {
          setCurriculum(nextCurriculum);
          try {
            window.localStorage.setItem(CURRICULUM_STORAGE_KEY, nextCurriculum);
            window.localStorage.setItem(LEGACY_CURRICULUM_STORAGE_KEY, nextCurriculum);
          } catch {
            // ignore
          }
        }
        return;
      }
    }

    if (curriculumOptionsLoading) return;
    if (visibleCurriculumOptions.length === 0) return;
    const currentOption = visibleCurriculumOptions.find((option) => option.id === curriculum);
    const availableOption =
      visibleCurriculumOptions.find(
        (option) => typeof option.questionCount === 'number' && option.questionCount > 0,
      ) ??
      visibleCurriculumOptions.find((option) => curriculumHasActivity(option)) ??
      visibleCurriculumOptions[0];

    if (
      currentOption &&
      (
        currentOption.questionCount == null ||
        currentOption.questionCount > 0 ||
        curriculumHasActivity(currentOption)
      )
    ) {
      return;
    }

    const nextCurriculum = availableOption?.id;
    if (!nextCurriculum) return;
    if (nextCurriculum === curriculum) return;

    setCurriculum(nextCurriculum);
    try {
      window.localStorage.setItem(CURRICULUM_STORAGE_KEY, nextCurriculum);
      window.localStorage.setItem(LEGACY_CURRICULUM_STORAGE_KEY, nextCurriculum);
    } catch {
      // ignore
    }
  }, [
    curriculum,
    curriculumOptionsLoading,
    effectiveAllowedCurriculumKeys.length,
    preferredCurriculumId,
    restrictedCurriculum,
    visibleCurriculumOptions,
  ]);

  useEffect(() => {
    if (!session) return;
    if (hasManagementAccess && currentView === 'dashboard') {
      void refreshDashboard();
      return;
    }
    if (!hasManagementAccess && currentView === 'stats') {
      void refreshDashboard();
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

  const coachPlan = useMemo(() => {
    if (!bundle) return null;

    const totalBatches = Math.max(1, Math.ceil(Math.max(bundle.questionsCount, 1) / 20));
    return buildCoachPlanV2({
      learningDashboard: bundle.practiceState.learningDashboard,
      learningDashboardV2: bundle.practiceState.learningDashboardV2,
      pressureInsights: bundle.practiceState.pressureInsights,
      pressureInsightsV2: bundle.practiceState.pressureInsightsV2,
      examTarget: bundle.practiceState.examTarget,
      recentSessions: bundle.practiceState.recentSessions,
      recommendedBatchNumber: 1,
      totalBatches,
      batchSize: 20,
      locale,
    });
  }, [bundle, locale]);
  const todayPlanSessionMeta = useMemo(() => {
    const targetQuestions = coachPlan?.sessionSpec.targetQuestions;
    const targetMinutes = coachPlan?.sessionSpec.targetMinutes;
    if (!targetQuestions && !targetMinutes) return null;
    const parts: string[] = [];
    if (targetQuestions) {
      parts.push(isBasque ? `${targetQuestions} gald.` : `${targetQuestions} preg.`);
    }
    if (targetMinutes) {
      parts.push(`~${targetMinutes} min`);
    }
    return parts.join(' · ');
  }, [coachPlan?.sessionSpec.targetMinutes, coachPlan?.sessionSpec.targetQuestions, isBasque]);
  const coachSurfaceState = useMemo(
    () => resolveCoachSurfaceState(coachPlan, bundle),
    [bundle, coachPlan],
  );
  const coachExecutablePlan = useMemo(() => {
    if (!coachPlan) return null;
    return buildExecutableSessionPlanFromCoach(coachPlan, {
      defaultQuestionCount: 20,
      syllabus: null,
      dominantState: coachSurfaceState,
    });
  }, [coachPlan, coachSurfaceState]);
  const coachCopySeed = useMemo(
    () =>
      buildCoachCopySeed({
        curriculum,
        username: bundle?.identity.current_username,
        state: coachSurfaceState,
        extra: coachPlan?.primaryAction ?? 'base',
      }),
    [bundle?.identity.current_username, coachPlan?.primaryAction, coachSurfaceState, curriculum],
  );
  const heroCopy = useMemo(
    () =>
      getSurfaceCopy({
        state: coachSurfaceState,
        surface: 'homeHero',
        locale,
        seed: `${coachCopySeed}:hero`,
      }),
    [coachCopySeed, coachSurfaceState, locale],
  );
  const homeCardCopy = useMemo(
    () =>
      getSurfaceCopy({
        state: coachSurfaceState,
        surface: 'homeCard',
        locale,
        seed: `${coachCopySeed}:home-card`,
      }),
    [coachCopySeed, coachSurfaceState, locale],
  );
  const statsSurfaceCopy = useMemo(
    () =>
      getSurfaceCopy({
        state: coachSurfaceState,
        surface: 'statsSummary',
        locale,
        seed: `${coachCopySeed}:stats`,
      }),
    [coachCopySeed, coachSurfaceState, locale],
  );
  const continuityLine = useMemo(() => getContinuityLine(locale, curriculum), [curriculum, locale]);
  const homeFirstPaintModel = homeFirstPaintCache[curriculum] ?? null;

  useEffect(() => {
    if (!bundle) return;
    const nextModel: HomeFirstPaintModel = {
      coachLabel: heroCopy.eyebrow ?? t('Sugerencia de hoy', 'Gaurko proposamena'),
      coachTitle: heroCopy.line1,
      coachDescription: `${continuityLine ? `${continuityLine} ` : ''}${heroCopy.line2 ?? ''}`.trim(),
      coachCtaLabel: heroCopy.cta ?? t('Practicar ahora', 'Orain praktikatu'),
      primaryCardTitle: homeCardCopy.line1,
      primaryCardDescription: homeCardCopy.line2 ?? '',
      primaryCardCtaLabel: homeCardCopy.cta ?? t('Seguir por aqui', 'Hemendik jarraitu'),
    };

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
  }, [
    session.user.id,
    bundle,
    continuityLine,
    curriculum,
    heroCopy.cta,
    heroCopy.eyebrow,
    heroCopy.line1,
    heroCopy.line2,
    homeCardCopy.cta,
    homeCardCopy.line1,
    homeCardCopy.line2,
    t,
  ]);

  useEffect(() => {
    if (currentView !== 'dashboard') return;
    if (!bundle) return;
    const trace = homeLoadTraceRef.current;
    if (!trace) return;
    if (homeHeroFinalCycleRef.current === trace.cycleId) return;

    const label = heroCopy.eyebrow ?? t('Sugerencia de hoy', 'Gaurko proposamena');
    const title = heroCopy.line1 || t('Preparando tu siguiente paso', 'Zure hurrengo pausoa prestatzen');
    const description = `${continuityLine ? `${continuityLine} ` : ''}${heroCopy.line2 ?? ''}`.trim();
    const ctaLabel = heroCopy.cta ?? t('Practicar ahora', 'Orain praktikatu');

    setHomeHeroFinalModel({
      label,
      title,
      description,
      ctaLabel,
    });

    homeHeroFinalCycleRef.current = trace.cycleId;
    const frame = window.requestAnimationFrame(() => markHomeHeroFinalReady(trace));
    return () => window.cancelAnimationFrame(frame);
  }, [bundle, continuityLine, currentView, heroCopy.cta, heroCopy.eyebrow, heroCopy.line1, heroCopy.line2, t]);

  useEffect(() => {
    if (!bundle) return;
    const confidence =
      bundle.practiceState.learningDashboardV2?.examReadinessConfidenceFlag ??
      bundle.practiceState.pressureInsightsV2?.confidenceFlag ??
      null;

    if (currentView === 'dashboard' || currentView === 'test-selection') {
      trackDecisionOnce(
        `home:${curriculum}:${coachSurfaceState}:${coachPlan?.primaryAction ?? ''}:${heroCopy.cta ?? ''}`,
        {
          surface: 'home',
          curriculum,
          dominantState: coachSurfaceState,
          primaryAction: coachPlan?.primaryAction ?? null,
          tone: coachPlan?.tone ?? null,
          visibleCta: heroCopy.cta ?? null,
          confidence,
        },
      );
    }

    if (currentView === 'stats') {
      trackDecisionOnce(
        `stats:${curriculum}:${coachSurfaceState}:${coachPlan?.primaryAction ?? ''}`,
        {
          surface: 'stats',
          curriculum,
          dominantState: coachSurfaceState,
          primaryAction: coachPlan?.primaryAction ?? null,
          tone: coachPlan?.tone ?? null,
          visibleCta: t('Hacer sesion recomendada', 'Gomendatutako saioa egin'),
          confidence,
        },
      );
    }
  }, [bundle, coachPlan?.primaryAction, coachPlan?.tone, coachSurfaceState, currentView, curriculum, heroCopy.cta, t]);

  const statsResults = useMemo<TestResult[]>(() => {
    if (!bundle) return [];
    return bundle.practiceState.recentSessions.map((sessionSummary) => ({
      id: sessionSummary.id,
      date: toLocalDayKey(sessionSummary.finishedAt || sessionSummary.startedAt || ''),
      score: sessionSummary.score,
      total: sessionSummary.total,
      mode: sessionSummary.mode,
      label: formatModeLabel(sessionSummary.mode, locale),
    }));
  }, [bundle, locale]);

  const dashboardMetrics = useMemo(() => {
    if (!bundle) {
      return {
        commonProgress: null as number | null,
        specificProgress: null as number | null,
        weeklyQuestions: 0,
        accuracyRate: null as number | null,
        weakAreasBadge: undefined as string | undefined,
        weeklyInsightData: weekdayLabels.map((label) => ({ name: label, questions: 0 })),
        weeklyInsightSummary: t(
          'Todavia no hay movimiento suficiente para sacar una lectura util de la semana.',
          'Oraindik ez dago nahikoa mugimendurik astearen irakurketa erabilgarria egiteko.',
        ),
        weeklyInsightDelta: t('Semana por arrancar', 'Astea hasteko dago'),
      };
    }

    const topicBreakdown = bundle.practiceState.learningDashboardV2?.topicBreakdown ?? [];
    const buildScopeProgress = (scope: SyllabusType) => {
      let total = 0;
      let seen = 0;
      for (const topic of topicBreakdown) {
        if (topic.scope !== scope) continue;
        const questionCount = topic.questionCount ?? 0;
        const unseenCount = topic.unseenCount ?? 0;
        total += questionCount;
        seen += Math.max(0, questionCount - unseenCount);
      }
      if (total > 0) return Math.round((seen / total) * 100);
      return (bundle.questionsCount ?? 0) > 0 ? 0 : null;
    };

    const now = new Date();
    const startToday = startOfDay(now);
    const startLast7 = new Date(startToday);
    startLast7.setDate(startLast7.getDate() - 6);
    const startPrev7 = new Date(startLast7);
    startPrev7.setDate(startPrev7.getDate() - 7);

    const recentSessions = bundle.practiceState.recentSessions;
    const perDay = weekdayLabels.map((label) => ({ name: label, questions: 0 }));
    let currentWeekQuestions = 0;
    let previousWeekQuestions = 0;

    for (const sessionSummary of recentSessions) {
      const rawDate = sessionSummary.finishedAt || sessionSummary.startedAt;
      const sessionDate = rawDate ? new Date(rawDate) : null;
      if (!sessionDate || Number.isNaN(sessionDate.getTime())) continue;

      const dayStart = startOfDay(sessionDate);
      if (dayStart >= startLast7 && dayStart <= startToday) {
        currentWeekQuestions += sessionSummary.total;
        perDay[sessionDate.getDay()].questions += sessionSummary.total;
      } else if (dayStart >= startPrev7 && dayStart < startLast7) {
        previousWeekQuestions += sessionSummary.total;
      }
    }

    const learningV2 = bundle.practiceState.learningDashboardV2;
    const pressureV2 = bundle.practiceState.pressureInsightsV2;
    const observedOk = Boolean(learningV2?.observedAccuracySampleOk) && (learningV2?.observedAccuracyN ?? 0) >= 15;
    const pressureOk = Boolean(pressureV2?.sampleOk) && (pressureV2?.learningQuestionN ?? 0) >= 15;

    const accuracyRate =
      observedOk && learningV2
        ? Math.round((learningV2.observedAccuracyRate ?? 0) * 100)
        : pressureOk && pressureV2?.learningAccuracy != null
          ? Math.round(pressureV2.learningAccuracy * 100)
          : null;

    return {
      commonProgress: buildScopeProgress('common'),
      specificProgress: buildScopeProgress('specific'),
      weeklyQuestions: currentWeekQuestions,
      accuracyRate,
      weakAreasBadge:
        bundle.weakCategories.length > 0
          ? t(`${bundle.weakCategories.length} temas`, `${bundle.weakCategories.length} gai`)
          : undefined,
      weeklyInsightData: perDay,
      weeklyInsightSummary: [statsSurfaceCopy.line1, statsSurfaceCopy.line2].filter(Boolean).join(' '),
      weeklyInsightDelta: buildWeeklyDeltaLabel({
        locale,
        currentWeekQuestions,
        previousWeekQuestions,
      }),
    };
  }, [bundle, locale, statsSurfaceCopy.line1, statsSurfaceCopy.line2, t, weekdayLabels]);

  const weakCategory = bundle?.weakCategories[0] ?? null;
  const weakCategoryLabel = useMemo(
    () => getCurriculumCategoryGroupLabel(curriculum, weakCategory?.category) ?? weakCategory?.category ?? null,
    [curriculum, weakCategory?.category],
  );
  const activeGeneralLaw = useMemo(
    () => generalLawOptions.find((law) => law.id === activeGeneralLawId) ?? null,
    [activeGeneralLawId, generalLawOptions],
  );
  const generalLawArticleCountParams = useMemo(
    () => ({
      oppositionId: '5a8841a0-5d52-4302-b17d-d5594bb370b2',
      curriculum,
      curriculumKey: 'leyes_generales',
      grupo: 'especifico',
      questionScopeKey: 'specific' as const,
    }),
    [curriculum],
  );
  const {
    articles: generalLawArticles,
    loading: generalLawArticlesLoading,
    error: generalLawArticlesError,
  } = useGeneralLawArticles({
    lawId: activeGeneralLawId,
    enabled: Boolean(session && isLawSelectionCurriculum && activeGeneralLawId),
    countParams: generalLawArticleCountParams,
  });
  const generalLawTrainingSelection = useGeneralLawTrainingSelection({
    userId: session?.user?.id ?? null,
    curriculum,
    generalLawId: activeGeneralLawId,
    blocks: generalLawBlocks,
    articles: generalLawArticles,
    enabled: Boolean(session && isLawSelectionCurriculum && activeGeneralLawId),
  });
  const selectedGeneralLawBlockIds = generalLawTrainingSelection.selection.selectedBlockIds;
  const selectedGeneralLawArticleIds = generalLawTrainingSelection.selection.selectedArticleIds;
  const activeGeneralLawPracticeFilters = useMemo<PracticeFilters | null>(() => {
    if (!isLawSelectionCurriculum || !activeGeneralLawId) return null;
    const baseFilters: PracticeFilters = {
      oppositionId: '5a8841a0-5d52-4302-b17d-d5594bb370b2',
      curriculum,
      curriculumKey: 'leyes_generales',
      grupo: 'especifico',
      questionScopeKey: 'specific',
      generalLawId: activeGeneralLawId,
    };
    if (generalLawTrainingSelection.selection.mode === 'articles') {
      return {
        ...baseFilters,
        generalLawArticleIds: selectedGeneralLawArticleIds,
      };
    }
    if (generalLawTrainingSelection.selection.mode === 'scope' || generalLawTrainingSelection.selection.mode === 'official') {
      return {
        ...baseFilters,
        generalLawScopeId: generalLawTrainingSelection.selection.selectedScopeId ?? null,
      };
    }
    return {
      ...baseFilters,
      generalLawBlockIds: selectedGeneralLawBlockIds,
    };
  }, [
    activeGeneralLawId,
    curriculum,
    generalLawTrainingSelection.selection.mode,
    generalLawTrainingSelection.selection.selectedScopeId,
    isLawSelectionCurriculum,
    selectedGeneralLawArticleIds,
    selectedGeneralLawBlockIds,
  ]);
  const toggleGeneralLawBlock = useCallback((blockId: string) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.toggleBlock(blockId);
  }, [generalLawTrainingSelection]);
  const selectAllGeneralLawBlocks = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectAllBlocks();
  }, [generalLawTrainingSelection]);
  const clearGeneralLawBlocks = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearBlocks();
  }, [generalLawTrainingSelection]);
  const selectOnlyGeneralLawBlock = useCallback((blockId: string) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectOnlyBlock(blockId);
  }, [generalLawTrainingSelection]);
  const selectGeneralLawBlockGroup = useCallback((blockIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectBlockIds(blockIds);
  }, [generalLawTrainingSelection]);
  const clearGeneralLawBlockGroup = useCallback((blockIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearBlockIds(blockIds);
  }, [generalLawTrainingSelection]);
  const setGeneralLawSelectionMode = useCallback((mode: GeneralLawTrainingSelection['mode']) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.setMode(mode);
  }, [generalLawTrainingSelection]);
  const toggleGeneralLawArticle = useCallback((articleId: string) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.toggleArticle(articleId);
  }, [generalLawTrainingSelection]);
  const selectAllGeneralLawArticles = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectAllArticlesWithQuestions();
  }, [generalLawTrainingSelection]);
  const clearGeneralLawArticles = useCallback(() => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearArticles();
  }, [generalLawTrainingSelection]);
  const selectGeneralLawArticleGroup = useCallback((articleIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.selectArticleIds(articleIds);
  }, [generalLawTrainingSelection]);
  const clearGeneralLawArticleGroup = useCallback((articleIds: string[]) => {
    setGeneralLawBlockSelectionError(null);
    generalLawTrainingSelection.clearArticleIds(articleIds);
  }, [generalLawTrainingSelection]);
  const handleStartOfficialPractice = useCallback((questions: Question[], title: string) => {
    if (questions.length === 0) return;
    setDataError(null);
    setPracticeEmptyState(null);
    setActiveTestSupport(null);
    const practiceSession: ActivePracticeSession = {
      id: createId(),
      mode: 'standard',
      title,
      startedAt: new Date().toISOString(),
      questions,
      batchNumber: 1,
      totalBatches: 1,
      batchStartIndex: null,
      nextStandardBatchStartIndex: null,
      source: 'manual',
    };
    setActiveSession(practiceSession);
    setCurrentView('test-active');
  }, []);
  const weakAreaCopy = useMemo(
    () =>
      buildWeakAreaCopy({
        locale,
        category: weakCategoryLabel,
        state: coachSurfaceState,
        seed: `${coachCopySeed}:weak`,
      }),
    [coachCopySeed, coachSurfaceState, locale, weakCategoryLabel],
  );

  const captureTestReturnTarget = useCallback(() => {
    if (currentView === 'test-selection') {
      setTestReturnTarget({
        view: 'test-selection',
        selectionState: testSelectionState,
        selectedSyllabus,
        selectedLawFilter,
      });
      return;
    }

    if (currentView === 'test-results' && activeSession && lastTestPayload) {
      setTestReturnTarget({
        view: 'test-results',
        session: activeSession,
        payload: lastTestPayload,
        selectedSyllabus,
        selectedLawFilter,
      });
      return;
    }

    setTestReturnTarget({ view: 'dashboard' });
  }, [activeSession, currentView, lastTestPayload, selectedLawFilter, selectedSyllabus, testSelectionState]);

  const handleStartChallenge = useCallback((questions: Question[], title: string, topicPractice?: TopicPracticeContext) => {
    if (currentView !== 'test-results' || !topicPractice) captureTestReturnTarget();
    setDataError(null);
    setPracticeEmptyState(null);
    setActiveTestSupport(null);
    setActiveSession({
      id: createId(),
      mode: 'custom',
      title,
      startedAt: new Date().toISOString(),
      questions,
      topicPractice,
      batchNumber: 1,
      totalBatches: 1,
      batchStartIndex: null,
      nextStandardBatchStartIndex: null,
      source: 'manual',
    });
    setCurrentView('test-active');
  }, [captureTestReturnTarget, currentView]);

  const handleStartTest = useCallback(
    async (
      mode: PracticeMode,
      syllabus?: SyllabusType,
      count?: number,
      coachContext?: ActivePracticeSession['coach'] | null,
      mistakeReviewPeriod?: MistakeReviewPeriod,
    ) => {
      captureTestReturnTarget();
      setSelectedSyllabus(syllabus ?? null);
      setSelectedLawFilter(null);
      setDataError(null);
      setPracticeEmptyState(null);
      setActiveTestSupport(null);

      try {
        let questions: Question[] = [];
        const resolvedMode = mode;
        let reviewPriority: ActivePracticeSession['reviewPriority'] = null;
        const frictionByQuestionId: ActivePracticeSession['frictionByQuestionId'] = null;
        const selectedScopeLabel =
          syllabus
            ? formatSyllabusLabel(syllabus, locale, { curriculum })
            : isSingleScopePracticeCurriculum
              ? null
              : t('Mixto', 'Mistoa');
        let resolvedTitle =
          mode === 'simulacro'
            ? selectedScopeLabel
              ? `${t('Simulacro', 'Simulakroa')} (${selectedScopeLabel})`
              : t('Simulacro', 'Simulakroa')
            : mode === 'quick_five'
              ? t('Test rapido', 'Test azkarra')
              : mode === 'review'
                ? t('Repaso de fallos', 'Akatsen errepasoa')
                : selectedScopeLabel
                  ? `${t('Test', 'Testa')}: ${selectedScopeLabel}`
                  : t('Test', 'Testa');
        const batchSize =
          count ?? (mode === 'simulacro' ? 50 : mode === 'quick_five' ? 5 : 20);
        const scope = syllabus ?? 'all';

        if (mode === 'review') {
          questions = await getMostFailedPracticeBatch({
            curriculum,
            batchSize,
            questionScope: scope,
            mistakeReviewPeriod,
          });
          if (questions.length === 0) {
            const request = {
              kind: 'test' as const,
              mode,
              syllabus: syllabus ?? null,
              count: batchSize,
            };
            const kind = resolveEmptyStateReason({
              request,
              bundleQuestionsCount:
                typeof bundle?.questionsCount === 'number' ? bundle.questionsCount : null,
            });
            setPracticeEmptyState(buildPracticeEmptyStateModel({ locale, kind, request }));
            trackEffect({
              surface: 'test',
              curriculum,
              action: 'session_abandoned',
              context: { reason: kind, requestedMode: mode, syllabus: syllabus ?? null, count: batchSize },
            });
            return;
          }
          reviewPriority = 'most_problematic';
          resolvedTitle =
            mistakeReviewPeriod?.type === 'recent_tests'
              ? t(`Fallos de los últimos ${mistakeReviewPeriod.count} tests`, `Azken ${mistakeReviewPeriod.count} testen akatsak`)
              : mistakeReviewPeriod?.type === 'last_day'
                ? t('Fallos del último día', 'Azken eguneko akatsak')
                : t('Corregir fallos', 'Hutsegiteak zuzendu');
        } else if (!syllabus && !isSingleScopePracticeCurriculum) {
          questions = await getBalancedMixedPracticeBatch({
            count: batchSize,
            loadScope: (questionScope, requestedCount) =>
              getRandomPracticeBatch(
                requestedCount,
                curriculum,
                questionScope,
                null,
                mode === 'simulacro' ? 'simulacro' : 'adaptive',
              ),
          });
        } else if (mode === 'simulacro') {
          questions = await getRandomPracticeBatch(batchSize, curriculum, scope, null, 'simulacro');
        } else {
          questions = await getRandomPracticeBatch(batchSize, curriculum, scope);
        }

        if (questions.length === 0) {
          const request = {
            kind: 'test' as const,
            mode,
            syllabus: syllabus ?? null,
            count: batchSize,
          };
          const kind = resolveEmptyStateReason({
            request,
            bundleQuestionsCount:
              typeof bundle?.questionsCount === 'number' ? bundle.questionsCount : null,
          });
          const model = buildPracticeEmptyStateModel({
            locale,
            kind,
            request,
          });
          setPracticeEmptyState(model);
          trackEffect({
            surface: 'test',
            curriculum,
            action: 'session_abandoned',
            context: { reason: kind, requestedMode: mode, syllabus: syllabus ?? null, count: batchSize },
          });
          return;
        }

        trackEffect({
          surface: 'test',
          curriculum,
          action: 'session_started',
          context: { mode: resolvedMode, syllabus: syllabus ?? null, count: batchSize },
        });

        const activePracticeSession: ActivePracticeSession = {
          id: createId(),
          mode: resolvedMode,
          title: resolvedTitle,
          startedAt: new Date().toISOString(),
          questions,
          batchNumber: 1,
          totalBatches: 1,
          batchStartIndex: null,
          nextStandardBatchStartIndex: null,
        };
        activePracticeSession.reviewPriority = reviewPriority;
        activePracticeSession.frictionByQuestionId = frictionByQuestionId;
        if (coachContext) {
          activePracticeSession.source = 'coach';
          activePracticeSession.coach = coachContext;
        }

        setActiveSession(activePracticeSession);
        setCurrentView('test-active');
      } catch (error) {
        const request = {
          kind: 'test' as const,
          mode,
          syllabus: syllabus ?? null,
          count: count ?? null,
        };
        const model = buildPracticeEmptyStateModel({
          locale,
          kind: 'error',
          request,
          errorMessage: error instanceof Error ? error.message : null,
        });
        setPracticeEmptyState(model);
      }
    },
    [
      bundle?.questionsCount,
      captureTestReturnTarget,
      curriculum,
      isSingleScopePracticeCurriculum,
      locale,
      session?.user?.id,
      t,
    ],
  );

  const handleStartLawTest = useCallback(
    async (
      law: string,
      count = 20,
      filters?: PracticeFilters | null,
    ) => {
      const normalizedLaw = law.trim();
      if (!normalizedLaw) {
        setDataError(
          t('Selecciona una ley para iniciar el test.', 'Hautatu lege bat testa hasteko.'),
        );
        return;
      }

      captureTestReturnTarget();
      setSelectedSyllabus(null);
      setSelectedLawFilter(normalizedLaw);
      setDataError(null);
      setPracticeEmptyState(null);
      setActiveTestSupport(null);

      try {
        const normalizedFilters = filters?.generalLawId ? filters : null;
        const hasLawSelection =
          Boolean(normalizedFilters?.generalLawBlockIds?.length) ||
          Boolean(normalizedFilters?.generalLawArticleIds?.length);
        if (normalizedFilters && !hasLawSelection) {
          const emptyArticleSelection = Array.isArray(normalizedFilters.generalLawArticleIds);
          setGeneralLawBlockSelectionError(
            emptyArticleSelection
              ? t('Selecciona al menos un artículo para empezar el test.', 'Hautatu gutxienez artikulu bat testa hasteko.')
              : t('Selecciona al menos un bloque para iniciar el test.', 'Hautatu gutxienez bloke bat testa hasteko.'),
          );
          return;
        }
        const questions = normalizedFilters
          ? await getRandomPracticeBatch(count, curriculum, 'specific', normalizedFilters)
          : await getPracticeBatchByCategory(count, curriculum, normalizedLaw);
        if (questions.length === 0) {
          const request = { kind: 'law' as const, law: normalizedLaw, count };
          const kind = resolveEmptyStateReason({
            request,
            bundleQuestionsCount:
              typeof bundle?.questionsCount === 'number' ? bundle.questionsCount : null,
          });
          const model = buildPracticeEmptyStateModel({
            locale,
            kind,
            request,
          });
          setPracticeEmptyState(model);
          trackEffect({
            surface: 'test',
            curriculum,
            action: 'session_abandoned',
          context: { reason: kind, law: normalizedLaw, count },
          });
          return;
        }

        const session: ActivePracticeSession = {
          id: createId(),
          mode: 'standard',
          title: `${t('Test por ley', 'Lege bidezko testa')}: ${normalizedLaw}`,
          startedAt: new Date().toISOString(),
          questions,
          batchNumber: 1,
          totalBatches: 1,
          batchStartIndex: null,
          nextStandardBatchStartIndex: null,
        };

        setActiveSession(session);
        setCurrentView('test-active');
      } catch (error) {
        const request = { kind: 'law' as const, law: normalizedLaw, count };
        const model = buildPracticeEmptyStateModel({
          locale,
          kind: 'error',
          request,
          errorMessage: error instanceof Error ? error.message : null,
        });
        setPracticeEmptyState(model);
      }
    },
    [bundle?.questionsCount, captureTestReturnTarget, curriculum, locale, t],
  );

  const handleStartCoachSession = useCallback(async () => {
    if (!coachExecutablePlan) {
      await handleStartTest('standard', undefined, 20);
      return;
    }
    await handleStartTest(
      coachExecutablePlan.mode,
      coachExecutablePlan.syllabus ?? undefined,
      coachExecutablePlan.questionCount ?? undefined,
      {
        primaryAction: coachExecutablePlan.primaryAction,
        tone: coachExecutablePlan.tone,
        confidence: coachExecutablePlan.confidence,
        reasons: coachExecutablePlan.reasons,
        dominantState: coachExecutablePlan.dominantState ?? null,
      },
    );
  }, [coachExecutablePlan, handleStartTest]);

  const handleRunFollowUp = useCallback(
    async (trigger: 'recommended' | 'clean' | 'errors') => {
      const { resolveFollowUpSession } = await import('../../lib/followUpSession');
      const action = resolveFollowUpSession({
        trigger,
        executablePlan: coachExecutablePlan,
        weakCategory: weakCategory?.category ?? null,
        fallbackCount: 20,
      });

      await handleStartTest(
        action.mode,
        coachExecutablePlan?.syllabus ?? undefined,
        action.count ?? undefined,
        coachExecutablePlan
          ? {
              primaryAction: coachExecutablePlan.primaryAction,
              tone: coachExecutablePlan.tone,
              confidence: coachExecutablePlan.confidence,
              reasons: coachExecutablePlan.reasons,
              dominantState: coachExecutablePlan.dominantState ?? null,
            }
          : null,
      );
    },
    [coachExecutablePlan, handleStartTest, weakCategory?.category],
  );

  const handleStartCustomTest = useCallback(
    async (params: { from: number; to: number; randomize: boolean; syllabus?: SyllabusType | null }) => {
      captureTestReturnTarget();
      setSelectedSyllabus(null);
      setDataError(null);
      setPracticeEmptyState(null);
      setActiveTestSupport(null);
      try {
        const questions = await getQuestionsByNumberRange({
          curriculum,
          from: params.from,
          to: params.to,
          randomize: params.randomize,
          syllabus: params.syllabus ?? null,
        });

        if (questions.length === 0) {
          const request = { kind: 'custom' as const, from: params.from, to: params.to, randomize: params.randomize };
          const kind = resolveEmptyStateReason({
            request,
            bundleQuestionsCount:
              typeof bundle?.questionsCount === 'number' ? bundle.questionsCount : null,
          });
          const model = buildPracticeEmptyStateModel({
            locale,
            kind,
            request,
          });
          setPracticeEmptyState(model);
          trackEffect({
            surface: 'test',
            curriculum,
            action: 'session_abandoned',
            context: { reason: kind, from: params.from, to: params.to, randomize: params.randomize },
          });
          return;
        }

        const session: ActivePracticeSession = {
          id: createId(),
          mode: 'custom',
          title: t(
            `Test personalizado (${params.from}–${params.to})${params.randomize ? ' • aleatorio' : ''}`,
            `Test pertsonalizatua (${params.from}–${params.to})${params.randomize ? ' • ausazkoa' : ''}`,
          ),
          startedAt: new Date().toISOString(),
          questions,
          batchNumber: 1,
          totalBatches: 1,
          batchStartIndex: null,
          nextStandardBatchStartIndex: null,
        };

        setActiveSession(session);
        setCurrentView('test-active');
      } catch (error) {
        const request = { kind: 'custom' as const, from: params.from, to: params.to, randomize: params.randomize };
        const model = buildPracticeEmptyStateModel({
          locale,
          kind: 'error',
          request,
          errorMessage: error instanceof Error ? error.message : null,
        });
        setPracticeEmptyState(model);
      }
    },
    [bundle?.questionsCount, captureTestReturnTarget, curriculum, locale, t],
  );

  const handleStartCustomPractice = useCallback(
    async (config: CustomPracticeConfig) => {
      captureTestReturnTarget();
      setDataError(null);
      setPracticeEmptyState(null);
      setSelectedLawFilter(null);
      setActiveTestSupport(null);

      const { buildExecutableSessionPlanFromCustomPractice } = await import('../../lib/customPracticePlan');
      const plan = buildExecutableSessionPlanFromCustomPractice(config);
      setSelectedSyllabus(plan.syllabus ?? null);

      try {
        const loadCustomScope = (syllabus: SyllabusType, limit: number) =>
          getCustomPracticeBatch({
            curriculum: plan.curriculum,
            limit,
            syllabus,
            topicId: plan.topicId,
            randomize: plan.randomize,
          });
        const questions =
          config.contentScope === 'common_and_specific'
            ? await getBalancedMixedPracticeBatch({
                count: plan.sessionLength,
                randomizeStart: plan.randomize,
                loadScope: loadCustomScope,
              })
            : await getCustomPracticeBatch({
                curriculum: plan.curriculum,
                limit: plan.sessionLength,
                syllabus: plan.syllabus,
                topicId: plan.topicId,
                randomize: plan.randomize,
              });

        if (questions.length === 0) {
          const request = {
            kind: 'test' as const,
            mode: 'custom' as const,
            syllabus: plan.syllabus,
            count: plan.sessionLength,
          };
          const kind = resolveEmptyStateReason({
            request,
            bundleQuestionsCount: typeof bundle?.questionsCount === 'number' ? bundle.questionsCount : null,
          });
          const model = buildPracticeEmptyStateModel({ locale, kind, request });
          setPracticeEmptyState(model);
          return;
        }

        if (plan.supportMode.showMarks || plan.supportMode.showNotes) {
          const studyData = await getStudyData(questions.map((q) => q.id));
          setActiveTestSupport({ supportMode: plan.supportMode, studyData });
        }

        const topicLabel = plan.topicId ? ` · ${plan.topicId}` : '';
        const title = t(`A tu medida${topicLabel}`, `Zure neurrira${topicLabel}`);

        const activePracticeSession: ActivePracticeSession = {
          id: createId(),
          mode: plan.mode,
          title,
          startedAt: new Date().toISOString(),
          questions,
          batchNumber: 1,
          totalBatches: 1,
          batchStartIndex: null,
          nextStandardBatchStartIndex: null,
        };

        setActiveSession(activePracticeSession);
        setCurrentView('test-active');
      } catch (error) {
        const request = {
          kind: 'test' as const,
          mode: 'custom' as const,
          syllabus: plan.syllabus,
          count: plan.sessionLength,
        };
        const model = buildPracticeEmptyStateModel({
          locale,
          kind: 'error',
          request,
          errorMessage: error instanceof Error ? error.message : null,
        });
        setPracticeEmptyState(model);
      }
    },
    [bundle?.questionsCount, captureTestReturnTarget, locale, t],
  );

  const handlePracticeEmptyStateAction = useCallback(
    (action: PracticeEmptyStateAction) => {
      setPracticeEmptyState(null);
      setDataError(null);
      if (action.type === 'start_recommended') {
        void handleStartCoachSession();
        return;
      }
      if (action.type === 'start_test') {
        void handleStartTest(
          action.mode,
          action.syllabus ?? undefined,
          action.count ?? undefined,
        );
        return;
      }
      if (action.type === 'start_law') {
        void handleStartLawTest(action.law, action.count ?? 20);
        return;
      }
      if (action.type === 'start_custom') {
        void handleStartCustomTest({ from: action.from, to: action.to, randomize: action.randomize });
        return;
      }
      if (action.type === 'go_test_selection') {
        setSelectedSyllabus(null);
        setSelectedLawFilter(null);
        setCurrentView('test-selection');
        return;
      }
      setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
    },
    [handleStartCoachSession, handleStartCustomTest, handleStartLawTest, handleStartTest, hasManagementAccess],
  );

  const handleFinishTest = useCallback(
    async (payload: FinishedTestPayload) => {
      if (!activeSession) return;

      setSyncingSession(true);
      setLastTestPayload(payload);
      setCurrentView('test-results');
      setDataError(null);

      // Defer side effects to prioritize UI transition
      setTimeout(() => {
        void (async () => {
          try {
            trackEffect({
              surface: 'session_end',
              curriculum,
              action: 'session_completed',
              context: {
                mode: activeSession.mode,
                score: payload.score,
                total: activeSession.questions.filter((question) => question.correctAnswer != null).length,
                finishedAt: new Date().toISOString(),
                coachPrimaryAction: activeSession.coach?.primaryAction ?? null,
              },
            });
            await recordPracticeSessionInCloud(
              activeSession,
              payload.answers,
              curriculum,
              session.user.id,
            );
            await refreshDashboardSilently();
          } catch (error) {
            console.error('Session sync failed:', error);
            setDataError(
              error instanceof Error
                ? error.message
                : t('No se ha podido sincronizar la sesion con kuantia.', 'Ezin izan da saioa kuantiarekin sinkronizatu.'),
            );
          } finally {
            setSyncingSession(false);
          }
        })();
      }, 0);
    },
    [activeSession, curriculum, refreshDashboardSilently, session.user.id, t],
  );

  const handleBackFromTestResults = useCallback(() => {
    const resetScroll = () => {
      const node = mainScrollRef.current;
      if (node) {
        if (typeof node.scrollTo === 'function') {
          node.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        } else {
          node.scrollTop = 0;
        }
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    };

    if (!testReturnTarget || testReturnTarget.view === 'dashboard') {
      setActiveSession(null);
      setLastTestPayload(null);
      setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
      return;
    }

    if (testReturnTarget.view === 'test-selection') {
      setSelectedSyllabus(testReturnTarget.selectedSyllabus);
      setSelectedLawFilter(testReturnTarget.selectedLawFilter);
      setTestSelectionState(testReturnTarget.selectionState);
      setActiveSession(null);
      setLastTestPayload(null);
      setCurrentView('test-selection');
      return;
    }

    setSelectedSyllabus(testReturnTarget.selectedSyllabus);
    setSelectedLawFilter(testReturnTarget.selectedLawFilter);
    setActiveSession(testReturnTarget.session);
    setLastTestPayload(testReturnTarget.payload);
    resetScroll();
  }, [testReturnTarget, hasManagementAccess]);

  const handleLogout = useCallback(async () => {
    await signOut();
    setBundle(null);
    setTestReturnTarget(null);
    setTestSelectionState(null);
    setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
  }, []);

  const headerStatus = useMemo(() => {
    const learningV2 = bundle?.practiceState.learningDashboardV2;
    const pressureV2 = bundle?.practiceState.pressureInsightsV2;
    const readiness = learningV2?.examReadinessRate != null ? Math.round(learningV2.examReadinessRate * 100) : null;
    const backlogOverdueCount = learningV2?.backlogOverdueCount ?? 0;
    let weeklyQuestions = 0;
    if (bundle) {
      const now = new Date();
      const startToday = startOfDay(now);
      const startLast7 = new Date(startToday);
      startLast7.setDate(startLast7.getDate() - 6);
      for (const sessionSummary of bundle.practiceState.recentSessions) {
        const rawDate = sessionSummary.finishedAt || sessionSummary.startedAt;
        const sessionDate = rawDate ? new Date(rawDate) : null;
        if (!sessionDate || Number.isNaN(sessionDate.getTime())) continue;
        const dayStart = startOfDay(sessionDate);
        if (dayStart >= startLast7 && dayStart <= startToday) {
          weeklyQuestions += sessionSummary.total;
        }
      }
    }

    const observedOk =
      Boolean(learningV2?.observedAccuracySampleOk) || Boolean(bundle?.practiceState.pressureInsightsV2?.sampleOk);
    const observedAccuracy =
      learningV2?.observedAccuracyRate != null ? Math.round(learningV2.observedAccuracyRate * 100) : null;
    const pressureGapPct = pressureV2?.pressureGapRaw == null ? null : Math.round(pressureV2.pressureGapRaw * 100);
    const confidence =
      learningV2?.observedAccuracySampleOk && (learningV2?.observedAccuracyN ?? 0) >= 15
        ? learningV2.retentionSeenConfidenceFlag ?? 'medium'
        : pressureV2?.confidenceFlag ?? 'low';

    const dotClass =
      confidence === 'high'
        ? 'bg-emerald-500'
        : confidence === 'medium'
          ? 'bg-amber-500'
          : 'bg-rose-500';
    const headerCopy = buildHeaderStatusCopy({
      locale,
      readiness,
      hasReliableReading:
        Boolean(learningV2?.observedAccuracySampleOk) || Boolean(pressureV2?.sampleOk),
      confidence,
      backlogOverdueCount,
      weeklyQuestions,
      observedOk,
      observedAccuracy,
      pressureGapPct,
    });

    return {
      readiness,
      readingLabel: headerCopy.readingLabel,
      readinessLabel: headerCopy.readinessLabel,
      dotClass,
      sessions: bundle?.practiceState.recentSessions.length ?? 0,
    };
  }, [bundle, locale]);

  const activeCurriculumLabel = useMemo(
    () =>
      visibleCurriculumOptions.find((option) => option.id === curriculum)?.label ??
      formatCurriculumLabel(curriculum),
    [curriculum, visibleCurriculumOptions],
  );

  useEffect(() => {
    if (currentView === 'test-selection') {
      void loadTestInterface();
    } else if (currentView === 'test-active') {
      void loadPostTestStats();
    }
  }, [currentView, loadPostTestStats, loadTestInterface]);

  useEffect(() => {
    if (!curriculumMenuOpen) return;

    const updatePosition = () => {
      const el = curriculumTriggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const desiredWidth = Math.min(400, Math.max(240, window.innerWidth - 24));
      const maxLeft = Math.max(12, window.innerWidth - desiredWidth - 12);
      const desiredHeight = 420;
      const belowTop = rect.bottom + 12;
      const belowSpace = Math.max(0, window.innerHeight - belowTop - 12);
      const aboveSpace = Math.max(0, rect.top - 24);
      const openUpwards = belowSpace < 220 && aboveSpace > belowSpace;
      const maxHeight = Math.min(desiredHeight, openUpwards ? aboveSpace : belowSpace);
      const top = openUpwards ? Math.max(12, rect.top - 12 - maxHeight) : belowTop;

      setCurriculumMenuStyle({
        top,
        left: Math.min(rect.left, maxLeft),
        width: desiredWidth,
        maxHeight: Math.max(200, maxHeight),
      });
    };

    updatePosition();
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const container = curriculumMenuRef.current;
      const panel = curriculumMenuPanelRef.current;
      if (!container) return;
      if (event.target instanceof Node && container.contains(event.target)) return;
      if (panel && event.target instanceof Node && panel.contains(event.target)) return;
      setCurriculumMenuOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCurriculumMenuOpen(false);
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('touchstart', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [curriculumMenuOpen]);

  const handleChangePenaltyRule = useCallback(
    (nextRule: PenaltyRuleId) => {
      setPenaltyRule(nextRule);
      void saveUserPreferences(session.user.id, { penaltyRule: nextRule });
    },
    [session.user.id],
  );

  const handleSaveExamTarget = useCallback(
    async (next: {
      examDate: string | null;
      dailyReviewCapacity: number;
      dailyNewCapacity: number;
      visibleCurriculumIds: string[];
      visiblePracticeModeIds: PracticeModeVisibilityId[];
      customSupportMode: { showMarks: boolean; showNotes: boolean };
      penaltyRule: PenaltyRuleId;
    }) => {
      setSettingsSaving(true);
      setSettingsNotice(null);
      try {
        await updateMyExamTarget({
          curriculum,
          examDate: next.examDate,
          dailyReviewCapacity: next.dailyReviewCapacity,
          dailyNewCapacity: next.dailyNewCapacity,
        });
        await saveUserPreferences(session.user.id, {
          visibleCurriculumIds: next.visibleCurriculumIds,
          visiblePracticeModeIds: next.visiblePracticeModeIds,
          customSupportMode: next.customSupportMode,
          penaltyRule: next.penaltyRule,
        });
        setSelectedVisibleCurriculumIds(next.visibleCurriculumIds);
        setVisiblePracticeModeIds(next.visiblePracticeModeIds);
        setCustomPracticeSupport(next.customSupportMode);
        setPenaltyRule(next.penaltyRule);
        await refreshDashboard();
        setSettingsNotice({ kind: 'success', text: t('Ajustes guardados.', 'Doikuntzak gorde dira.') });
      } catch (error) {
        setSettingsNotice({
          kind: 'error',
          text:
            error instanceof Error
              ? error.message
              : t('No se han podido guardar los ajustes.', 'Ezin izan dira doikuntzak gorde.'),
        });
      } finally {
        setSettingsSaving(false);
      }
    },
    [curriculum, refreshDashboard, session.user.id, t],
  );

  const handleStartStudy = useCallback(
    async (params: { mode?: string; scope: 'all' | SyllabusType; topic: string; count: number; range?: [number, number]; resumeId?: string }) => {
      const { mode, scope, topic, count, range, resumeId } = params;

      let selected: Question[] = [];
      const filters = activeGeneralLawPracticeFilters;
      if (
        isLawSelectionCurriculum &&
        filters?.generalLawId &&
        !filters.generalLawBlockIds?.length &&
        !filters.generalLawArticleIds?.length
      ) {
        const emptyArticleSelection = Array.isArray(filters.generalLawArticleIds);
        setGeneralLawBlockSelectionError(
          emptyArticleSelection
            ? t('Selecciona al menos un artículo para iniciar el estudio.', 'Hautatu gutxienez artikulu bat ikasketa hasteko.')
            : t('Selecciona al menos un bloque para iniciar el estudio.', 'Hautatu gutxienez bloke bat ikasketa hasteko.'),
        );
        throw new Error(
          emptyArticleSelection
            ? t('Selecciona al menos un artículo para iniciar el estudio.', 'Hautatu gutxienez artikulu bat ikasketa hasteko.')
            : t('Selecciona al menos un bloque para iniciar el estudio.', 'Hautatu gutxienez bloke bat ikasketa hasteko.'),
        );
      }

      if (mode === 'range' && range) {
        const MAX_RANGE_QUESTIONS = 300;
        const fromValue = Math.trunc(Number(range[0]));
        const toValue = Math.trunc(Number(range[1]));
        if (!Number.isFinite(fromValue) || !Number.isFinite(toValue) || fromValue <= 0 || toValue <= 0) {
          throw new Error(t('Introduce un rango válido.', 'Sartu tarte egoki bat.'));
        }
        const computedCount = Math.abs(toValue - fromValue) + 1;
        if (computedCount > MAX_RANGE_QUESTIONS) {
          throw new Error(
            t(
              `Rango demasiado grande (máx. ${MAX_RANGE_QUESTIONS} preguntas).`,
              `Tarte handiegia da (gehienez ${MAX_RANGE_QUESTIONS} galdera).`,
            ),
          );
        }
        const filtered = await getQuestionsByNumberRange({ curriculum, from: fromValue, to: toValue, randomize: false, filters });
        if (filtered.length === 0) {
          throw new Error(t('No hay preguntas disponibles en ese rango numérico.', 'Ez dago galderarik tarte horretan.'));
        }
        selected = filtered;
      } else {
        const pool = await getStudyQuestionsSlice(500, 0, curriculum, filters);
        const normalizedTopic = topic.trim().toLowerCase();
        const filtered = pool.filter((q) => {
          if (scope !== 'all' && q.syllabus !== scope) return false;
          if (normalizedTopic && !(q.category ?? '').toLowerCase().includes(normalizedTopic)) return false;
          return true;
        });

        if (filtered.length === 0) {
          throw new Error(
            t(
              'No hay preguntas disponibles para ese temario/tema en este momento.',
              'Une honetan ez dago galderarik eskuragarri temario/gai horretarako.',
            ),
          );
        }

        const shuffled = [...filtered];
        for (let i = shuffled.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        selected = shuffled.slice(0, Math.max(1, Math.min(count, shuffled.length)));
      }

      if (resumeId) {
        const pool = await getStudyQuestionsSlice(1000, 0, curriculum, filters);
        const target = pool.find(q => q.id === resumeId);
        if (target) {
          const others = selected.filter(q => q.id !== resumeId);
          selected = [target, ...others.slice(0, count - 1)];
        }
      }

      const session: ActivePracticeSession = {
        id: createId(),
        mode: 'standard',
        title: t('Estudio guiado', 'Ikasketa gidatua'),
        startedAt: new Date().toISOString(),
        questions: selected,
        batchNumber: 1,
        totalBatches: 1,
        batchStartIndex: null,
        nextStandardBatchStartIndex: null,
      };

      setActiveStudySession(session);
      setCurrentView('study-active');
    },
    [activeGeneralLawPracticeFilters, curriculum, isLawSelectionCurriculum, t],
  );

  const handleCurriculumChange = useCallback(
    (next: string) => {
      setCurriculum(next);
      try {
        window.localStorage.setItem(CURRICULUM_STORAGE_KEY, next);
        window.localStorage.setItem(LEGACY_CURRICULUM_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      bundleCurriculumRef.current = null;
      hydratedCurriculumRef.current = null;
      silentHydrationInFlightRef.current = null;
      setBundle(null);
      setDataError(null);
      setLastTestPayload(null);
      setActiveSession(null);
      setActiveStudySession(null);
      setSelectedSyllabus(null);
      setSelectedLawFilter(null);
      setTestSelectionState(null);
      setTestReturnTarget(null);
      setSidebarOpen(false);
      setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
    },
    [hasManagementAccess],
  );

  const gamification = useMemo(() => {
    if (!bundle) return { xp: 0, level: 1, streak: 0 };

    const recentSessions = bundle.practiceState.recentSessions;
    let totalQuestions = 0;
    let totalScore = 0;

    for (const s of recentSessions) {
      totalQuestions += s.total;
      totalScore += s.score;
    }

    // XP Logic: 10 XP per correct answer + 2 XP per attempt
    const xp = totalScore * 10 + totalQuestions * 2;
    const level = Math.floor(Math.sqrt(xp / 100)) + 1;

    // Streak Logic: consecutive days with sessions
    const sessionDays = new Set<string>();
    for (const s of recentSessions) {
      const dateStr = toLocalDayKey(s.finishedAt || s.startedAt || '');
      if (dateStr) sessionDays.add(dateStr);
    }

    const streak = calculateActiveDayStreak(sessionDays);

    return { xp, level, streak };
  }, [bundle]);

  useEffect(() => {
    if (currentView !== 'stats') return;
    if (!bundle) return;
    if (bundle.practiceState.recentSessions.length > 0) return;
    if (recentSessionsFetchInFlightRef.current) return;
    recentSessionsFetchInFlightRef.current = true;

    void getRecentSessionsForHome(curriculum)
      .then((recentSessions) => {
        setBundle((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            practiceState: {
              ...prev.practiceState,
              recentSessions,
            },
          };
        });
      })
      .finally(() => {
        recentSessionsFetchInFlightRef.current = false;
      });
  }, [bundle, curriculum, currentView]);

  const activeQuestions = activeSession?.questions ?? [];
  const activeStudyQuestions = activeStudySession?.questions ?? [];
  const isTesting = currentView === 'test-active' || currentView === 'study-active';
  const isTestSelectionView = currentView === 'test-selection';
  const isAdminView =
    currentView === 'admin-dashboard' ||
    currentView === 'admin-students' ||
    currentView === 'admin-questions' ||
    currentView === 'admin-catalogs' ||
    currentView === 'admin-quality';
  const isStudyView =
    currentView === 'study' ||
    currentView === 'study-bank' ||
    currentView === 'study-notes' ||
    currentView === 'study-topics';
  const studyHomeView: View = hasStudyTopics ? 'study-topics' : 'study-bank';
  const showMobileTopBar = !isTesting && !isAdminView && currentView !== 'telemetry';
  const showMobileBottomNav = showMobileTopBar && currentView !== 'test-results';
  const activeMobileTab = (() => {
    if (currentView === 'test-selection' || currentView === 'test-results') return 'test-selection';
    if (currentView === 'stats') return 'stats';
    if (isStudyView) return 'study';
    if (currentView === 'settings') return 'settings';
    return hasManagementAccess ? 'dashboard' : 'test-selection';
  })();

  const mobileTitle =
    currentView === 'dashboard'
      ? t('Inicio', 'Hasiera')
      : isStudyView
        ? t('Estudio', 'Ikasketa')
        : currentView === 'test-selection'
          ? t('Test', 'Test')
          : currentView === 'stats'
            ? t('Stats', 'Stats')
            : currentView === 'test-results'
              ? t('Análisis', 'Analisia')
              : currentView === 'settings'
                ? t('Ajustes', 'Doikuntzak')
                : isAdminView
                  ? t('Admin', 'Admin')
                  : t('kuantia', 'kuantia');
  const mobileSubtitle = useMemo(() => {
    if (currentView === 'dashboard') {
      return t('Direccion clara y siguiente paso', 'Norabide argia eta hurrengo pausoa');
    }
    if (currentView === 'study-bank') return t('Banco de preguntas', 'Galdera-bankua');
    if (currentView === 'study') return t('Sesiones de estudio', 'Ikasketa-saioak');
    if (currentView === 'study-notes') return t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak');
    if (currentView === 'study-topics') return t('Temario', 'Gai-zerrenda');
    if (currentView === 'test-selection') {
      return t('Prepara el bloque exacto que quieres hacer', 'Prestatu egin nahi duzun bloke zehatza');
    }
    if (currentView === 'stats') {
      return t('Lectura ejecutiva de tu avance', 'Zure aurrerapenaren irakurketa exekutiboa');
    }
    if (currentView === 'test-results') {
      return t('Cierre util antes del siguiente paso', 'Itxiera erabilgarria hurrengo pausoaren aurretik');
    }
    if (currentView === 'settings') {
      return t('Ajusta el plan real que puedes sostener', 'Doitu benetan eutsi diezaiokezun plana');
    }
    return headerStatus.readingLabel;
  }, [currentView, headerStatus.readingLabel, t]);
  const mobileStatusLabel =
    currentView === 'dashboard' || currentView === 'stats' ? headerStatus.readingLabel : null;

  useEffect(() => {
    if (!showMobileTopBar) {
      setMobileChromeCompact(false);
      return;
    }

    const node = mainScrollRef.current;
    if (!node) return;

    const threshold = currentView === 'dashboard' ? 28 : 18;
    let frame = 0;

    const syncCompact = () => {
      const nextCompact = node.scrollTop > threshold;
      setMobileChromeCompact((prev) => (prev === nextCompact ? prev : nextCompact));
    };

    syncCompact();

    const handleScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        syncCompact();
      });
    };

    node.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      node.removeEventListener('scroll', handleScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [currentView, showMobileTopBar]);

  useEffect(() => {
    const node = mainScrollRef.current;
    const resetScroll = () => {
      if (node) {
        if (typeof node.scrollTo === 'function') {
          node.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        } else {
          node.scrollTop = 0;
        }
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    };

    resetScroll();
    const frame = window.requestAnimationFrame(resetScroll);
    return () => window.cancelAnimationFrame(frame);
  }, [currentView]);

  const screenLoader = (
    <div className="flex min-h-[40vh] items-center justify-center py-16 text-slate-500">
      <Loader2 className="h-7 w-7 animate-spin" />
    </div>
  );

  return (
    <LocaleProvider locale={locale}>
      <div className="flex h-[100svh] bg-slate-50 text-slate-900 font-sans overflow-hidden">
      {!isTesting && (
        <>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className={`lg:hidden fixed inset-0 z-40 bg-black/40 transition-opacity ${
              sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
            aria-hidden="true"
          />
          <aside
            className={`w-72 bg-[#0a0a1a] text-white flex flex-col p-8 [@media(max-height:800px)]:p-5 shadow-2xl border-r border-white/5 fixed lg:relative inset-y-0 left-0 z-50 lg:z-20 transition-transform duration-300 ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            } lg:translate-x-0 overflow-y-auto`}
          >
          <div className="lg:hidden flex items-center justify-end mb-4 px-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all"
            >
              <X className="h-5 w-5 text-white" />
            </button>
          </div>
          <div ref={curriculumMenuRef} className="relative z-50 mb-12 [@media(max-height:800px)]:mb-6 px-2">
            <button
              ref={curriculumTriggerRef}
              type="button"
              onClick={() => setCurriculumMenuOpen((prev) => !prev)}
              disabled={curriculumOptionsLoading}
              className="w-full flex items-center justify-between gap-4 group text-left rounded-3xl px-3 py-2.5 outline-none transition-all hover:bg-white/5 focus:bg-white/5 disabled:opacity-60 disabled:hover:bg-transparent"
              aria-label={t('Cambiar oposición', 'Oposizioa aldatu')}
              aria-haspopup="true"
              aria-expanded={curriculumMenuOpen}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="bg-gradient-to-br from-indigo-500 to-emerald-500 p-2.5 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-500 shrink-0">
                  <GraduationCap className="text-white w-7 h-7" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-black text-2xl tracking-tighter">kuantia</span>
                    <span className="text-slate-500 font-black text-xs">•</span>
                  </div>
                  <div className="mt-1 text-xs font-bold leading-snug text-slate-200 break-words">
                    <span className="block text-[10px] uppercase tracking-wide text-slate-400">{t('Oposición activa', 'Oposizio aktiboa')}</span>
                    {activeCurriculumLabel}
                  </div>
                </div>
              </div>

              {curriculumOptionsLoading ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : (
                <ChevronDown className={`h-4 w-4 transition-transform shrink-0 ${curriculumMenuOpen ? 'rotate-180' : ''}`} />
              )}
            </button>

            {curriculumMenuOpen
              ? createPortal(
                  <div
                    ref={curriculumMenuPanelRef}
                    className="fixed z-[9999] overflow-hidden rounded-3xl border border-white/10 bg-[#0b1024]/95 shadow-2xl backdrop-blur-xl flex flex-col"
                    style={
                      curriculumMenuStyle
                        ? {
                            top: curriculumMenuStyle.top,
                            left: curriculumMenuStyle.left,
                            width: curriculumMenuStyle.width,
                            maxHeight: curriculumMenuStyle.maxHeight,
                          }
                        : undefined
                    }
                  >
                    <div className="px-5 py-4 border-b border-white/10 shrink-0">
                      <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        {t('Oposicion', 'Oposizioa')}
                      </div>
                      <div className="mt-1 text-sm font-black text-white break-words">{activeCurriculumLabel}</div>
                      <div className="mt-2 text-[10px] font-bold text-slate-400 leading-relaxed">
                        {t(
                          'Estadisticas y progreso independientes por oposicion.',
                          'Oposizio bakoitzak bere estatistikak eta aurrerapena ditu.',
                        )}
                      </div>
                    </div>

                    <div className="p-2 flex-1 overflow-y-auto">
                      {visibleCurriculumOptions.map((opt) => {
                        const unavailable =
                          (opt.questionCount === 0 || opt.questionCount == null) &&
                          !curriculumHasActivity(opt);
                        const selected = opt.id === curriculum;
                        const subtitle = unavailable
                          ? t('Disponibilidad por comprobar', 'Erabilgarritasuna egiaztatzeko')
                          : null;

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (selected) {
                                setCurriculumMenuOpen(false);
                                setSidebarOpen(false);
                                return;
                              }
                              handleCurriculumChange(opt.id);
                              setCurriculumMenuOpen(false);
                              setSidebarOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-left transition-all ${
                              unavailable
                                ? 'opacity-70 hover:bg-white/5 active:bg-white/10'
                                : 'hover:bg-white/5 active:bg-white/10'
                            } ${selected ? 'bg-white/10' : ''}`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-black leading-snug text-white break-words">{opt.label}</div>
                              {subtitle ? (
                                <div className="mt-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                  {subtitle}
                                </div>
                              ) : null}
                            </div>
                            {selected ? (
                              <div className="w-8 h-8 rounded-2xl bg-emerald-500/15 border border-emerald-400/20 flex items-center justify-center">
                                <Check className="h-4 w-4 text-emerald-300" />
                              </div>
                            ) : (
                              <div className="w-8 h-8 rounded-2xl bg-white/5 border border-white/10" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="border-t border-white/10 p-3">
                      <button type="button" onClick={() => { setCurriculumMenuOpen(false); setSidebarOpen(false); setCurrentView('settings'); }} className="w-full rounded-xl px-4 py-3 text-left text-sm font-bold text-indigo-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300">
                        {t('Gestionar oposiciones visibles', 'Ikusgai dauden oposizioak kudeatu')}
                      </button>
                    </div>
                  </div>,
                  document.body,
                )
              : null}
          </div>

          {/* Gamification Sidebar Block - Enhanced */}
          {bundle && (
            <div className="mb-12 [@media(max-height:800px)]:mb-6 [@media(max-height:700px)]:mb-4 p-5 [@media(max-height:800px)]:p-4 [@media(max-height:700px)]:p-3 bg-white/5 rounded-[2rem] border border-white/10 backdrop-blur-md relative overflow-hidden group shrink-0 [@media(max-height:650px)]:hidden">
              <div className="absolute top-0 right-0 -mt-4 -mr-4 w-20 h-20 bg-indigo-500 rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity"></div>
              
              <div className="flex items-center justify-between mb-6 [@media(max-height:800px)]:mb-3 relative z-10">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[9px] font-black text-indigo-300 uppercase tracking-widest truncate">
                    {t('Racha diaria', 'Eguneko bolada')}
                  </span>
                  <div className="flex items-center gap-2">
                    <Flame size={16} className="text-amber-500 fill-amber-500/20 animate-pulse shrink-0" />
                    <span className="text-xl [@media(max-height:800px)]:text-lg font-black truncate">
                      {gamification.streak} {t('días', 'egun')}
                    </span>
                  </div>
                </div>
                <div className="w-10 h-10 [@media(max-height:800px)]:w-8 [@media(max-height:800px)]:h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  <Star size={16} className="text-indigo-400 fill-indigo-400/20" />
                </div>
              </div>

            </div>
          )}

          <nav className="flex-1 space-y-3 [@media(max-height:800px)]:space-y-2 [@media(max-height:700px)]:space-y-1.5">
            {hasManagementAccess ? (
              <>
                <button
                  onClick={() => {
                    setCurrentView('admin-dashboard');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    currentView === 'admin-dashboard'
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <LayoutDashboard size={22} className={currentView === 'admin-dashboard' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Admin', 'Admin')}</span>
                </button>
                <button
                  onClick={() => {
                    setCurrentView('admin-students');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    currentView === 'admin-students'
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Users size={22} className={currentView === 'admin-students' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Alumnos', 'Ikasleak')}</span>
                </button>
                <button
                  onClick={() => {
                    setCurrentView('admin-questions');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    currentView === 'admin-questions'
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Database size={22} className={currentView === 'admin-questions' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Preguntas', 'Galderak')}</span>
                </button>
                <button
                  onClick={() => {
                    setCurrentView('admin-catalogs');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    currentView === 'admin-catalogs'
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <GraduationCap size={22} className={currentView === 'admin-catalogs' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Catálogos', 'Katalogoak')}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setCurrentView('test-selection');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    currentView === 'test-selection' || currentView === 'test-results'
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <ClipboardList size={22} className={currentView === 'test-selection' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Realizar test', 'Testa egin')}</span>
                </button>
                <button
                  onClick={() => {
                    setCurrentView('stats');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    currentView === 'stats' 
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]' 
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <TrendingUp size={22} className={currentView === 'stats' ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Estadisticas', 'Estatistikak')}</span>
                </button>
                <button
                  onClick={() => {
                    setCurrentView(studyHomeView);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-4 [@media(max-height:800px)]:gap-3 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 group ${
                    isStudyView
                      ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-950/50 font-bold scale-[1.02]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <BookOpen size={22} className={isStudyView ? 'text-white' : 'group-hover:text-indigo-400 transition-colors'} />
                  <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Estudio', 'Ikasketa')}</span>
                </button>
              </>
            )}
          </nav>

          <div className="pt-8 [@media(max-height:800px)]:pt-6 [@media(max-height:700px)]:pt-4 border-t border-white/5 space-y-3 [@media(max-height:700px)]:space-y-2">
            <button
              onClick={() => {
                setCurrentView('settings');
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-4 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 ${
                currentView === 'settings'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Settings size={22} />
              <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Ajustes', 'Doikuntzak')}</span>
            </button>
            {canManageQuestions ? (
              <button
                onClick={() => {
                  setCurrentView('admin-questions');
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-4 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl transition-all duration-300 ${
                  currentView === 'admin-questions'
                    ? 'bg-white/10 text-white'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Database size={22} />
                <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm">{t('Gestión BD', 'BD kudeaketa')}</span>
              </button>
            ) : null}
            <button
              onClick={() => {
                setSidebarOpen(false);
                void handleLogout();
              }}
              className="w-full flex items-center gap-4 px-6 [@media(max-height:800px)]:px-4 py-4 [@media(max-height:800px)]:py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl text-rose-400 hover:bg-rose-500/10 transition-all duration-300"
            >
              <LogOut size={22} />
              <span className="text-lg [@media(max-height:800px)]:text-base [@media(max-height:700px)]:text-sm font-bold">{t('Cerrar sesion', 'Saioa itxi')}</span>
            </button>
          </div>
        </aside>
        </>
      )}

      {showMobileTopBar && !isTesting ? (
        <MobileTopBar
          title={mobileTitle}
          subtitle={mobileSubtitle}
          statusLabel={mobileStatusLabel}
          dotClass={headerStatus.dotClass}
          curriculumId={curriculum}
          curriculumOptions={visibleCurriculumOptions}
          curriculumOptionsLoading={curriculumOptionsLoading}
          compact={mobileChromeCompact}
          onSelectCurriculum={(next) => { if (next !== curriculum) handleCurriculumChange(next); }}
          onManageCurriculums={() => setCurrentView('settings')}
          onLogout={() => {
            setSidebarOpen(false);
            void handleLogout();
          }}
        />
      ) : null}

      {/* Main Content */}
      <main
        ref={mainScrollRef}
        className={`flex-1 overflow-y-auto relative z-10 transition-all duration-700 ${
          isTesting
            ? 'p-3 sm:p-4 lg:p-10'
            : `px-4 sm:px-6 lg:px-12 xl:px-16 pb-10 lg:pb-16 ${
                showMobileTopBar
                  ? 'pt-[calc(5.15rem+env(safe-area-inset-top))]'
                  : isTestSelectionView
                    ? 'pt-5 sm:pt-7 lg:pt-8 [@media(max-height:800px)]:lg:pt-5'
                    : isStudyView
                      ? 'pt-5 sm:pt-6 lg:pt-7 [@media(max-height:800px)]:lg:pt-5'
                      : 'pt-5 sm:pt-8 lg:pt-12 [@media(max-height:800px)]:pt-4 [@media(max-height:800px)]:sm:pt-6 [@media(max-height:800px)]:lg:pt-10'
              }`
        } ${
          showMobileBottomNav
            ? 'pb-[calc(6rem+env(safe-area-inset-bottom))]'
            : showMobileTopBar
              ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]'
              : ''
        }`}
      >
        {!isTesting && (
          <header
            className={`hidden lg:flex flex-col lg:flex-row lg:items-start justify-between gap-8 animate-in fade-in slide-in-from-top-4 duration-1000 ${
              isTestSelectionView || isStudyView ? 'mb-5 [@media(max-height:800px)]:mb-3' : 'mb-10 lg:mb-16'
            }`}
          >
            <div className="flex items-start gap-4 animate-in fade-in slide-in-from-left-4 duration-1000">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden mt-1 p-3 rounded-2xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50 transition-all"
              >
                <Menu className="h-5 w-5 text-slate-700" />
              </button>
              <div>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                {currentView === 'dashboard' && `${t('Hola', 'Kaixo')}, ${session.user.email?.split('@')[0]}`}
                {currentView === 'study-bank' && t('Estudio', 'Ikasketa')}
                {currentView === 'study' && t('Estudio guiado', 'Ikasketa gidatua')}
                {currentView === 'study-notes' && t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak')}
                {currentView === 'study-topics' && t('Temario', 'Gai-zerrenda')}
                {currentView === 'test-selection' && t('Configuración de entrenamiento', 'Entrenamenduaren konfigurazioa')}
                {currentView === 'stats' && t('Inteligencia de datos', 'Datuen adimena')}
                {currentView === 'test-results' && t('Analisis de sesion', 'Saioaren analisia')}
                {currentView === 'settings' && t('Ajustes', 'Doikuntzak')}
              </h1>
              <p className={`text-slate-500 mt-2 text-base sm:text-lg font-medium ${isTestSelectionView ? 'hidden' : ''}`}>
                {currentView === 'dashboard' &&
                  t(
                    'Tu centro de mando para avanzar en esta oposicion.',
                    'Zure aginte-zentroa oposizio honetan aurrera egiteko.',
                  )}
                {currentView === 'study' &&
                  t(
                    'Explora el banco de preguntas por temario y tema.',
                    'Arakatu galdera-bankua temario eta gaika.',
                  )}
                {currentView === 'test-selection' &&
                  t(
                    'Optimiza tu tiempo con lotes inteligentes.',
                    'Optimizatu zure denbora sorta adimendunekin.',
                  )}
                {currentView === 'stats' &&
                  t(
                    'Predicciones basadas en tu rendimiento real.',
                    'Zure benetako errendimenduan oinarritutako iragarpenak.',
                  )}
                {currentView === 'settings' &&
                  t(
                    'Define tu objetivo y ajusta la estrategia diaria.',
                    'Zehaztu zure helburua eta egokitu eguneroko estrategia.',
                  )}
              </p>
              </div>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-4 lg:gap-6 animate-in fade-in slide-in-from-right-4 duration-1000">
              <div className="flex flex-col items-end">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">
                  {t('Estado', 'Egoera')}
                </span>
                <div className="bg-indigo-50 text-indigo-700 px-4 sm:px-5 py-2.5 rounded-2xl text-sm font-black flex flex-wrap items-center gap-3 border border-indigo-100 shadow-sm shadow-indigo-100/50 max-w-full">
                  {dataLoading || syncingSession ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('Sincronizando...', 'Sinkronizatzen...')}
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2 border-r border-indigo-200 pr-4">
                        <div className={`w-2 h-2 ${headerStatus.dotClass} rounded-full`} />
                        {headerStatus.readingLabel}
                      </div>
                      <div className="flex items-center gap-2 border-r border-indigo-200 pr-4 min-w-0">
                        <GraduationCap size={16} className="text-indigo-600 shrink-0" />
                        <span className="font-black text-slate-900/90 truncate max-w-[110px] sm:max-w-[160px]">
                          {activeCurriculumLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Trophy size={16} className="text-amber-500" />
                        <span className="font-black">
                          {headerStatus.readinessLabel}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 border border-white shadow-md flex items-center justify-center text-slate-400 font-black text-xl overflow-hidden group cursor-pointer">
                <div className="w-full h-full bg-indigo-600 flex items-center justify-center text-white group-hover:scale-110 transition-transform duration-500">
                  {session.user.email?.[0].toUpperCase()}
                </div>
              </div>
            </div>
          </header>
        )}

        {practiceEmptyState ? (
          <div
            className={`mb-8 rounded-3xl border px-6 py-6 ${
              practiceEmptyState.tone === 'positive'
                ? 'border-emerald-200 bg-emerald-50'
                : practiceEmptyState.tone === 'error'
                  ? 'border-rose-200 bg-rose-50'
                  : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start gap-5">
              <div
                className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  practiceEmptyState.tone === 'positive'
                    ? 'bg-emerald-100 text-emerald-700'
                    : practiceEmptyState.tone === 'error'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {practiceEmptyState.tone === 'positive' ? <CheckCircle2 size={22} /> : <AlertTriangle size={22} />}
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className={`text-xl font-black tracking-tight ${
                    practiceEmptyState.tone === 'error' ? 'text-rose-900' : 'text-slate-900'
                  }`}
                >
                  {practiceEmptyState.title}
                </div>
                <div
                  className={`mt-2 text-sm font-medium ${
                    practiceEmptyState.tone === 'error' ? 'text-rose-700' : 'text-slate-600'
                  }`}
                >
                  {practiceEmptyState.body}
                </div>
                <div className="mt-5 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => handlePracticeEmptyStateAction(practiceEmptyState.primaryCta.action)}
                    className={`h-12 px-6 rounded-2xl font-black ${
                      practiceEmptyState.tone === 'error'
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {practiceEmptyState.primaryCta.label}
                  </button>
                  {practiceEmptyState.secondaryCta ? (
                    <button
                      type="button"
                      onClick={() => handlePracticeEmptyStateAction(practiceEmptyState.secondaryCta!.action)}
                      className="h-12 px-6 rounded-2xl font-black border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      {practiceEmptyState.secondaryCta.label}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : dataError ? (
          <div className="mb-8 rounded-3xl border border-rose-200 bg-rose-50 px-6 py-4 text-rose-700">
            {dataError}
          </div>
        ) : null}

        {dataLoading && !bundle && currentView !== 'test-active' && currentView !== 'dashboard' ? (
          <div className="flex items-center justify-center rounded-[2rem] border border-slate-100 bg-white p-20 text-slate-500">
            <Loader2 className="mr-3 h-6 w-6 animate-spin" />
            {t('Cargando panel...', 'Panela kargatzen...')}
          </div>
        ) : null}

        {currentView === 'dashboard' ? (
          <Dashboard
            curriculum={curriculum}
            secondaryHydrated={Boolean(bundle) && !dashboardSecondaryHydrating}
            actionsDisabled={!bundle}
            coachLabel={
              bundle
                ? homeHeroFinalModel?.label ?? heroCopy.eyebrow ?? t('Sugerencia de hoy', 'Gaurko proposamena')
                : homeFirstPaintModel?.coachLabel ?? t('Direccion inmediata', 'Berehalako norabidea')
            }
            coachTitle={
              bundle
                ? homeHeroFinalModel?.title ?? heroCopy.line1
                : homeFirstPaintModel?.coachTitle ?? t('Preparando tu siguiente paso', 'Zure hurrengo pausoa prestatzen')
            }
            coachDescription={
              bundle
                ? homeHeroFinalModel?.description ?? `${continuityLine ? `${continuityLine} ` : ''}${heroCopy.line2 ?? ''}`.trim()
                : homeFirstPaintModel?.coachDescription ??
                  t(
                    'Primero vamos a fijar la recomendacion principal. El resto del contexto llega despues.',
                    'Lehenengo gomendio nagusia finkatuko dugu. Gainerako testuingurua ondoren iritsiko da.',
                  )
            }
            coachCtaLabel={
              bundle
                ? homeHeroFinalModel?.ctaLabel ?? heroCopy.cta ?? t('Practicar ahora', 'Orain praktikatu')
                : homeFirstPaintModel?.coachCtaLabel ?? t('Preparando recomendacion', 'Gomendioa prestatzen')
            }
            commonProgress={dashboardMetrics.commonProgress}
            specificProgress={dashboardMetrics.specificProgress}
            weeklyQuestions={dashboardMetrics.weeklyQuestions}
            accuracyRate={dashboardMetrics.accuracyRate}
            primaryCardTitle={homeCardCopy.line1}
            primaryCardDescription={
              bundle
                ? homeCardCopy.line2 ?? dashboardMetrics.weeklyInsightSummary
                : homeFirstPaintModel?.primaryCardDescription ??
                  t(
                    'En cuanto terminemos de leer tu estado, esta accion quedara lista para arrancar.',
                    'Zure egoera irakurtzen amaitzean, ekintza hau prest geratuko da hasteko.',
                  )
            }
            primaryCardCtaLabel={
              bundle
                ? homeCardCopy.cta ?? t('Seguir por aqui', 'Hemendik jarraitu')
                : homeFirstPaintModel?.primaryCardCtaLabel ?? t('Preparando sesion', 'Saioa prestatzen')
            }
            primaryCardProgressLabel={undefined}
            primaryCardProgressValue={undefined}
            weakTitle={weakAreaCopy.title}
            weakDescription={weakAreaCopy.description}
            weakCardCtaLabel={weakAreaCopy.cta ?? t('Corregir esto', 'Hori zuzendu')}
            weakAreasBadge={dashboardMetrics.weakAreasBadge}
            weeklyInsightData={dashboardMetrics.weeklyInsightData}
            weeklyInsightSummary={dashboardMetrics.weeklyInsightSummary}
            weeklyInsightDelta={dashboardMetrics.weeklyInsightDelta}
            onCoachAction={() => {
              trackEffect({
                surface: 'home',
                curriculum,
                action: 'cta_clicked',
                context: { cta: heroCopy.cta ?? null, primaryAction: coachPlan?.primaryAction ?? null },
              });
              void handleStartCoachSession();
            }}
            onPrimaryCardAction={() => {
              trackEffect({
                surface: 'home',
                curriculum,
                action: 'cta_clicked',
                context: { cta: homeCardCopy.cta ?? null, primaryAction: coachPlan?.primaryAction ?? null, source: 'homeCard' },
              });
              void handleRunFollowUp('clean');
            }}
            onWeakCardAction={() => {
              trackEffect({
                surface: 'home',
                curriculum,
                action: 'cta_clicked',
                context: {
                  cta: weakAreaCopy.cta ?? null,
                  primaryAction: coachPlan?.primaryAction ?? null,
                  weakCategory: weakCategory?.category ?? null,
                  source: 'weakCard',
                },
              });
              void handleRunFollowUp('errors');
            }}
            onStartTest={(syllabus) => {
              setSelectedSyllabus(syllabus);
              setCurrentView('test-selection');
            }}
            onShowStats={() => setCurrentView('stats')}
            onReviewErrors={() => {
              void handleRunFollowUp('errors');
            }}
          />
        ) : null}

        {currentView === 'test-selection' ? (
          <div className="mx-auto max-w-7xl space-y-4">
            <TodayPlanStrip
              streakDays={gamification.streak}
              hydrated={Boolean(bundle)}
              disabled={syncingSession}
              eyebrow={t('Tu plan de hoy', 'Zure gaurko plana')}
              title={
                bundle
                  ? heroCopy.line1
                  : homeFirstPaintModel?.coachTitle ??
                    t('Preparando tu recomendación de hoy', 'Zure gaurko gomendioa prestatzen')
              }
              subtitle={
                bundle
                  ? heroCopy.line2 ?? continuityLine ?? null
                  : homeFirstPaintModel?.coachDescription ?? null
              }
              sessionMetaLabel={bundle ? todayPlanSessionMeta : null}
              ctaLabel={
                bundle
                  ? heroCopy.cta ?? t('Empezar sesión', 'Saioa hasi')
                  : homeFirstPaintModel?.coachCtaLabel ?? t('Practicar ahora', 'Orain praktikatu')
              }
              tone={coachPlan?.tone ?? 'maintain'}
              locale={locale}
              onStartPlan={() => {
                trackEffect({
                  surface: 'home',
                  curriculum,
                  action: 'cta_clicked',
                  context: {
                    cta: heroCopy.cta ?? null,
                    primaryAction: coachPlan?.primaryAction ?? null,
                    source: 'todayPlanStrip',
                  },
                });
                void handleStartCoachSession();
              }}
            />
            <Suspense fallback={screenLoader}>
              <TestSelection
                curriculum={curriculum}
                lawOptions={lawOptions}
                lawOptionsLoading={discoveredLawOptionsLoading}
                initialLaw={selectedLawFilter}
                initialState={testSelectionState}
                visiblePracticeModeIds={visiblePracticeModeIds}
                customSupportMode={customPracticeSupport}
                onStart={handleStartTest}
                onStartChallenge={handleStartChallenge}
                syncingChallenge={syncingSession}
                onStartLawTest={(law, count) =>
                  handleStartLawTest(
                    law,
                    count,
                    isLawSelectionCurriculum ? activeGeneralLawPracticeFilters : null,
                  )
                }
                onStartCustomTest={(params) => void handleStartCustomTest(params)}
                onStartCustomPractice={handleStartCustomPractice}
                initialSyllabus={selectedSyllabus}
                onStateChange={setTestSelectionState}
                generalLaws={generalLawOptions}
                userId={session.user.id}
                activeGeneralLawId={activeGeneralLawId}
                onSelectGeneralLaw={(lawId) => {
                  setGeneralLawBlockSelectionError(null);
                  setActiveGeneralLawId(lawId);
                }}
                generalLawBlocks={generalLawBlocks}
                generalLawArticles={generalLawArticles}
                officialArticleCounts={officialArticleCounts}
                generalLawSelection={generalLawTrainingSelection.selection}
                selectedGeneralLawBlockIds={selectedGeneralLawBlockIds}
                selectedGeneralLawArticleIds={selectedGeneralLawArticleIds}
                generalLawBlocksLoading={generalLawBlocksLoading}
                generalLawArticlesLoading={generalLawArticlesLoading}
                generalLawBlockSelectionError={generalLawBlockSelectionError}
                generalLawArticlesError={generalLawArticlesError}
                onSetGeneralLawSelectionMode={setGeneralLawSelectionMode}
                onToggleGeneralLawBlock={toggleGeneralLawBlock}
                onSelectOnlyGeneralLawBlock={selectOnlyGeneralLawBlock}
                onSelectAllGeneralLawBlocks={selectAllGeneralLawBlocks}
                onClearGeneralLawBlocks={clearGeneralLawBlocks}
                onSelectGeneralLawBlockGroup={selectGeneralLawBlockGroup}
                onClearGeneralLawBlockGroup={clearGeneralLawBlockGroup}
                onToggleGeneralLawArticle={toggleGeneralLawArticle}
                onSelectAllGeneralLawArticles={selectAllGeneralLawArticles}
                onClearGeneralLawArticles={clearGeneralLawArticles}
                onSelectGeneralLawArticleGroup={selectGeneralLawArticleGroup}
                onClearGeneralLawArticleGroup={clearGeneralLawArticleGroup}
                onStartOfficialPractice={handleStartOfficialPractice}
              />
            </Suspense>
          </div>
        ) : null}

        {currentView === 'study' ? (
          <Suspense fallback={screenLoader}>
            <StudyExplorer
              curriculum={curriculum}
              bundle={bundle}
              onStartStudy={handleStartStudy}
              onOpenQuestionBank={() => setCurrentView('study-bank')}
              onOpenNotesLibrary={() => setCurrentView('study-notes')}
            />
          </Suspense>
        ) : null}

        {currentView === 'study-bank' ? (
          <Suspense fallback={screenLoader}>
            <StudyQuestionBank
              curriculum={curriculum}
              generalLaw={activeGeneralLaw}
              userId={session.user.id}
              generalLawBlocks={generalLawBlocks}
              generalLawArticles={generalLawArticles}
              officialArticleCounts={officialArticleCounts}
              generalLawSelection={generalLawTrainingSelection.selection}
              selectedGeneralLawBlockIds={selectedGeneralLawBlockIds}
              selectedGeneralLawArticleIds={selectedGeneralLawArticleIds}
              generalLawBlocksLoading={generalLawBlocksLoading}
              generalLawArticlesLoading={generalLawArticlesLoading}
              generalLawBlockSelectionError={generalLawBlockSelectionError}
              generalLawArticlesError={generalLawArticlesError}
              onSetGeneralLawSelectionMode={setGeneralLawSelectionMode}
              onToggleGeneralLawBlock={toggleGeneralLawBlock}
              onSelectOnlyGeneralLawBlock={selectOnlyGeneralLawBlock}
              onSelectAllGeneralLawBlocks={selectAllGeneralLawBlocks}
              onClearGeneralLawBlocks={clearGeneralLawBlocks}
              onSelectGeneralLawBlockGroup={selectGeneralLawBlockGroup}
              onClearGeneralLawBlockGroup={clearGeneralLawBlockGroup}
              onToggleGeneralLawArticle={toggleGeneralLawArticle}
              onSelectAllGeneralLawArticles={selectAllGeneralLawArticles}
              onClearGeneralLawArticles={clearGeneralLawArticles}
              onSelectGeneralLawArticleGroup={selectGeneralLawArticleGroup}
              onClearGeneralLawArticleGroup={clearGeneralLawArticleGroup}
              onStartOfficialPractice={handleStartOfficialPractice}
              onOpenGuidedStudy={() => setCurrentView('study')}
              onOpenNotesLibrary={() => setCurrentView('study-notes')}
            />
          </Suspense>
        ) : null}

        {currentView === 'study-topics' ? (
          <Suspense fallback={screenLoader}>
            <div className="space-y-5">
              <StudySubNav activeView="study-topics" onSelectView={(view) => setCurrentView(view)} />
              <StudyTopicsLibrary curriculum={curriculum} userId={session.user.id} />
            </div>
          </Suspense>
        ) : null}

        {currentView === 'study-notes' ? (
          <Suspense fallback={screenLoader}>
            <MyNotesAndHighlights
              topSlot={
                hasStudyTopics ? (
                  <StudyTopicNotes curriculum={curriculum} onOpenTemario={() => setCurrentView('study-topics')} />
                ) : null
              }
              curriculum={curriculum}
              userId={session.user.id}
              onOpenStudyBank={() => setCurrentView('study-bank')}
              onNavigateStudyTab={(tab) => setCurrentView(tab)}
              onStudyQuestion={(question) => {
                setActiveStudySession({
                  id: createId(),
                  mode: 'standard',
                  title: t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak'),
                  startedAt: new Date().toISOString(),
                  questions: [question],
                  batchNumber: 1,
                  totalBatches: 1,
                  batchStartIndex: null,
                  nextStandardBatchStartIndex: null,
                });
                setCurrentView('study-active');
              }}
            />
          </Suspense>
        ) : null}

        {currentView === 'admin-dashboard' ? (
          hasManagementAccess ? (
            <Suspense fallback={screenLoader}>
              <AdminDashboard
                curriculumOptions={curriculumOptions}
                defaultCurriculum={curriculum}
                onOpenStudents={() => { if (canManageUsers) setCurrentView('admin-students'); }}
                onOpenQuestions={() => { if (canManageQuestions) setCurrentView('admin-questions'); }}
                onOpenCatalogs={() => { if (canManageCatalogs) setCurrentView('admin-catalogs'); }}
                onOpenQuality={() => { if (canManageQuality) setCurrentView('admin-quality'); }}
                canManageQuestions={canManageQuestions}
                canManageCatalogs={canManageCatalogs}
                canManageUsers={canManageUsers}
                canReadStatistics={canReadStatistics}
                canManageQuality={canManageQuality}
              />
            </Suspense>
          ) : null
        ) : null}

        {currentView === 'admin-students' ? (
          canManageUsers ? (
            <Suspense fallback={screenLoader}>
              <AdminStudents canReadStatistics={canReadStatistics} isOwner={isManagementOwner} onClose={() => setCurrentView('admin-dashboard')} />
            </Suspense>
          ) : null
        ) : null}

        {currentView === 'admin-questions' ? (
          canManageQuestions ? (
            <Suspense fallback={screenLoader}>
              <AdminQuestions
                curriculumOptions={curriculumOptions}
                defaultCurriculum={curriculum}
                onClose={() => setCurrentView('admin-dashboard')}
              />
            </Suspense>
          ) : null
        ) : null}

        {currentView === 'admin-catalogs' ? (
          canManageCatalogs ? (
            <Suspense fallback={screenLoader}>
              <AdminCatalogs onClose={() => setCurrentView('admin-dashboard')} />
            </Suspense>
          ) : null
        ) : null}

        {currentView === 'admin-quality' ? (
          canManageQuality ? (
            <Suspense fallback={screenLoader}>
              <AdminQuality
                onClose={() => setCurrentView('admin-dashboard')}
                onOpenQuestions={() => { if (canManageQuestions) setCurrentView('admin-questions'); }}
                canOpenQuestions={canManageQuestions}
              />
            </Suspense>
          ) : null
        ) : null}

        {currentView === 'settings' ? (
          <Suspense fallback={screenLoader}>
            <SettingsPanel
              examTarget={bundle?.practiceState.examTarget ?? null}
              saving={settingsSaving}
              notice={settingsNotice}
              curriculumOptions={accessibleCurriculumOptions}
              visibleCurriculumIds={visibleCurriculumOptions.map((option) => option.id)}
              visiblePracticeModeIds={visiblePracticeModeIds}
              customSupportMode={customPracticeSupport}
              penaltyRule={penaltyRule}
              onSave={handleSaveExamTarget}
              isAdmin={hasManagementAccess}
              onOpenAdmin={() => setCurrentView('admin-dashboard')}
              onOpenTelemetry={() => setCurrentView('telemetry')}
            />
          </Suspense>
        ) : null}

        {currentView === 'telemetry' ? (
          telemetryEnabled ? (
            <Suspense fallback={screenLoader}>
              <TelemetryDebugPanel
                onClose={() => {
                  setCurrentView('settings');
                }}
              />
            </Suspense>
          ) : null
        ) : null}

        {currentView === 'test-active' && activeSession ? (
          <Suspense fallback={screenLoader}>
            <TestInterface
              questions={activeQuestions}
              mode={activeSession.mode}
              reviewPriority={activeSession.reviewPriority ?? null}
              frictionByQuestionId={activeSession.frictionByQuestionId ?? null}
              supportMode={activeTestSupport?.supportMode ?? null}
              studyData={activeTestSupport?.studyData ?? null}
              allowInSessionMistakeReview={activeSession.mode === 'custom' && activeQuestions.length > 40}
              activityContext={{ userId: session.user.id, curriculum, sessionId: activeSession.id }}
              onFinish={handleFinishTest}
              isFinishing={syncingSession}
              onCancel={() => {
                setActiveSession(null);
                setActiveTestSupport(null);
                setCurrentView('test-selection');
              }}
            />
          </Suspense>
        ) : null}

        {currentView === 'study-active' && activeStudySession ? (
          <Suspense fallback={screenLoader}>
            <StudyInterface
              questions={activeStudyQuestions}
              mode={activeStudySession.mode}
              curriculum={curriculum}
              activityContext={{ userId: session.user.id, curriculum, sessionId: activeStudySession.id }}
              onFinish={() => {
                setActiveStudySession(null);
                setCurrentView('study');
              }}
              onCancel={() => {
                setActiveStudySession(null);
                setCurrentView('study');
              }}
            />
          </Suspense>
        ) : null}

        {currentView === 'test-results' && lastTestPayload && activeSession ? (
          <Suspense fallback={screenLoader}>
            <PostTestStats
              payload={lastTestPayload}
              questions={activeSession.questions}
              mode={activeSession.mode}
              curriculum={curriculum}
              penaltyRule={penaltyRule}
              userId={session.user.id}
              username={bundle?.identity.current_username ?? session?.user.email ?? null}
              coachContext={activeSession.coach ?? null}
              homeVariant={hasManagementAccess ? 'dashboard' : 'test-selection'}
              topicReview={activeSession.topicPractice && (
                <TopicReviewAction key={activeSession.id} questions={activeSession.topicPractice.questions}
                  syncing={syncingSession} syncFailed={Boolean(dataError)} isBasque={isBasque}
                  onStart={questions => {
                    const topic = activeSession.topicPractice;
                    if (!topic) return;
                    handleStartChallenge(
                      orderTopicQuestions(questions, topic.randomize),
                      `Temas · Repaso · ${topic.label}`,
                      topic,
                    );
                  }} />
              )}
              onStartNextSession={({ mode, questionCount, syllabus }) => {
                if (selectedLawFilter) {
                  void handleStartLawTest(
                    selectedLawFilter,
                    questionCount ?? (activeSession.questions.length || 20),
                    isLawSelectionCurriculum ? activeGeneralLawPracticeFilters : null,
                  );
                  return;
                }
                const resolvedSyllabus = syllabus ?? selectedSyllabus ?? undefined;
                void handleStartTest(mode, resolvedSyllabus, questionCount ?? undefined);
              }}
              onRestart={() => {
                if (selectedLawFilter) {
                  void handleStartLawTest(
                    selectedLawFilter,
                    activeSession.questions.length || 20,
                    isLawSelectionCurriculum ? activeGeneralLawPracticeFilters : null,
                  );
                  return;
                }
                void handleStartTest(activeSession.mode, selectedSyllabus || undefined);
              }}
              onGoBack={handleBackFromTestResults}
              onGoHome={() => {
                setActiveSession(null);
                setLastTestPayload(null);
                setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
              }}
            />
          </Suspense>
        ) : null}

        {currentView === 'stats' && !(dataLoading && !bundle) ? (
          <Suspense fallback={screenLoader}>
            <StatsDashboard
              key={curriculum}
              results={statsResults}
              bundle={bundle}
              curriculum={curriculum}
              penaltyRule={penaltyRule}
              onChangePenaltyRule={handleChangePenaltyRule}
              coachPlan={coachPlan}
              executablePlan={coachExecutablePlan}
              hydrating={dashboardSecondaryHydrating}
              telemetryError={bundle?.telemetryError ?? dataError}
              onRetryTelemetry={() => {
                invalidateCloudStatsCaches(curriculum);
                void refreshDashboardSilently();
              }}
              onStartRecommended={() => {
                trackEffect({
                  surface: 'stats',
                  curriculum,
                  action: 'cta_clicked',
                  context: {
                    cta: t('Hacer sesion recomendada', 'Gomendatutako saioa egin'),
                    primaryAction: coachPlan?.primaryAction ?? null,
                  },
                });
                void handleStartCoachSession();
              }}
              onPracticeTopic={(topicLabel, scope) => {
                if (isLawSelectionCurriculum) {
                  void handleStartLawTest(topicLabel, 20);
                  return;
                }
                const normalizedLabel = topicLabel
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .trim()
                  .toLowerCase();
                const isSharedCommonAggregate =
                  scope === 'common' &&
                  (normalizedLabel === 'parte comun' || normalizedLabel === 'zati arrunta');
                void handleStartCustomPractice({
                  curriculum,
                  contentScope: scope === 'common' ? 'common_only' : 'specific_only',
                  topicMode: isSharedCommonAggregate
                    ? { type: 'all_topics' }
                    : { type: 'single_topic', topicId: topicLabel },
                  sessionLength: 20,
                  order: 'random',
                  supportMode: customPracticeSupport,
                });
              }}
              onPracticeBlock={(start, end, scope) => {
                void handleStartCustomTest({
                  from: start,
                  to: end,
                  randomize: false,
                  syllabus: scope,
                });
              }}
              onPracticeReviewMistakes={() => {
                void handleStartTest('review');
              }}
              onPracticeMixed={() => {
                void handleStartCustomPractice({
                  curriculum,
                  contentScope:
                    isSingleScopePracticeCurriculum || isLawSelectionCurriculum
                      ? 'specific_only'
                      : 'common_and_specific',
                  topicMode: { type: 'all_topics' },
                  sessionLength: 20,
                  order: 'random',
                  supportMode: customPracticeSupport,
                });
              }}
              onPracticeLaw={(lawReference) => {
                void handleStartLawTest(lawReference, 20);
              }}
            />
          </Suspense>
        ) : null}
      </main>
      {showMobileBottomNav ? (
        <MobileTabBar
          active={activeMobileTab}
          onChange={(next) => {
            setCurrentView(next === 'study' ? studyHomeView : next);
            setSidebarOpen(false);
          }}
          showDashboard={hasManagementAccess}
        />
      ) : null}
      </div>
    </LocaleProvider>
  );
}

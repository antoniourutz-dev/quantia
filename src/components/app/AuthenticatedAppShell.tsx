import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AudioProvider, AudioLibraryPage } from '../../features/audio/AudioProvider';
import Loader2 from 'lucide-react/dist/esm/icons/loader-2';
import Menu from 'lucide-react/dist/esm/icons/menu';
import { orderTopicQuestions } from '../../lib/challenge';
import { isOriginManagedCurriculum, readQuestionOriginPreference, writeQuestionOriginPreference, type QuestionOriginPreference } from '../../lib/questionOriginPreference';
import { hasPrivatePreviewQuestions } from '../../lib/privatePractice';
import { c1TopicLabel, isC1TopicCurriculum, loadC1TopicQuestions } from '../../lib/c1TopicPractice';
import TopicReviewAction from '../TopicReviewAction';
import type { TestSelectionStateSnapshot } from '../TestSelection';
import {
  GOI_TEKNIKARIA_FALLBACK_OPTION,
  getCurriculumAccessPolicyForIdentity,
  filterCurriculumOptionsByAllowedKeys,
  readAllowedCurriculumKeys,
} from '../../features/authenticatedShell/restrictedCurriculum';
import type { HomeFirstPaintModel } from '../../features/authenticatedShell/homeFirstPaintStorage';
import { cancelIdle, requestIdle, type IdleHandle } from '../../features/authenticatedShell/shellIdle';
import { canPreloadStudentView, warmStudentView } from '../../features/authenticatedShell/studentViewPreload';
import { ViewMemoryContext, createViewMemory, preservesScroll, useNavigationTiming } from '../../features/authenticatedShell/viewContinuity';
import type { ShellView as View, TestReturnTarget } from '../../features/authenticatedShell/shellTypes';
import {
  CURRICULUM_STORAGE_KEY,
  LEGACY_CURRICULUM_STORAGE_KEY,
  computeDashboardMetrics,
  computeGamification,
  computeHeaderStatus,
  curriculumHasActivity,
  getMobileViewSubtitle,
  getMobileViewTitle,
  isGoiTeknikariaCurriculum,
  normalizeCurriculumId,
  toLocalDayKey,
} from '../../features/authenticatedShell/shellMetrics';
import { useDashboardBundleLoader } from '../../features/authenticatedShell/useDashboardBundleLoader';
import { useGeneralLawShellState } from '../../features/authenticatedShell/useGeneralLawShellState';
import {
  usePracticeSessionHandlers,
  type ActiveTestSupportState,
} from '../../features/authenticatedShell/usePracticeSessionHandlers';
import QuickNavigation from '../../features/authenticatedShell/QuickNavigation';
import ShellSidebar from './ShellSidebar';
import ShellDesktopHeader from './ShellDesktopHeader';
import PracticeEmptyStateBanner from './PracticeEmptyStateBanner';
import AppErrorBoundary from './AppErrorBoundary';
import StudySubNav, { type StudySubView } from '../StudySubNav';
import { MemoryNavigationContext, useMemoryAccess } from '../../features/memory/memoryAccess';
import { fetchStudyTopicsAvailable, setStudyTopicsAvailable } from '../../features/studyTopics/availability';
import { isStudyHash, openStudyRoute, formatStudyHash } from '../../features/studyTopics/route';
import { resolveQuestionTopicLabelForStudyTopic } from '../../features/studyTopics/topicBridge';
import type { StudyTopicSummary } from '../../features/studyTopics/types';
import { questionsForManualPractice,type ManualPracticeSelection } from '../../features/studyTopics/manualPracticeBridge';
import MobileTabBar from '../MobileTabBar';
import MobileTopBar from '../MobileTopBar';
import Dashboard from '../dashboard/Dashboard';
import TodayPlanStrip from '../TodayPlanStrip';
import C1PersonalCoach from '../C1PersonalCoach';
import GoldPilotCoach from '../GoldPilotCoach';
import {goldAiUiEnabled} from '../../lib/goldAiTutorApi';
import {readGoldChoice,saveGoldChoice,journeyManual,type GoldLaunch,type GoldReaderContext} from '../../lib/goldJourneyApi';
import {GoldLearningContinuity,type GoldSurface} from '../../lib/goldLearningContinuity';
import type {GoldManualTarget} from '../../lib/goldCoachPlan';
import {GoldWorkspaceHeader} from '../GoldWorkspaceHeader';
import { createId } from '../../lib/id';
import {
  buildFallbackCurriculumOptions,
  DEFAULT_CURRICULUM,
  formatCurriculumLabel,
  getAvailableCurriculums,
  getCurriculumCategoryGroupLabel,
  getCurriculumTopicOptionsWithCounts,
  getCustomPracticeBatch,
  getQuantiaManagementPermissions,
  invalidateCloudStatsCaches,
  signOut,
  updateMyExamTarget,
  type CurriculumOption,
} from '../../lib/quantiaApi';
import { buildCoachPlanV2, buildExecutableSessionPlanFromCoach } from '../../lib/coach';
import { getContinuityLine } from '../../lib/continuity';
import { trackDecisionOnce, trackEffect } from '../../lib/telemetry';
import { readVisibleCurriculumIds } from '../../lib/curriculumVisibility';
import {
  readVisiblePracticeModeIds,
  type PracticeModeVisibilityId,
} from '../../lib/practiceModeVisibility';
import { readCustomPracticeSupport } from '../../lib/customPracticePreferences';
import { buildTopicRoiPriorities, readPenaltyRule, type PenaltyRuleId } from '../../lib/netScore';
import { mergeTopicInsights } from '../../lib/statsInsights';
import { buildDailySrsPlan } from '../../lib/srsEngine';
import { estimateDailyQuestionCount, estimateDailyMinutes, type DailyDuration } from '../../lib/dailyDuration';
import { buildDailyPlanGoals } from '../../lib/dailyPlanGoals';
import { buildDailyExamStrategy } from '../../lib/dailyExamStrategy';
import {
  fetchCloudUserPreferences,
  saveUserPreferences,
} from '../../lib/userPreferencesApi';
import type { PracticeEmptyStateModel } from '../../lib/practiceEmptyState';
import {
  buildCoachCopySeed,
  buildWeakAreaCopy,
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
  SyllabusType,
  TestResult,
  formatModeLabel,
} from '../../types';

const loadTestSelection = () => import('../TestSelection');
const loadTestInterface = () => import('../TestInterface');
const loadStudyInterface = () => import('../StudyInterface');
const loadPostTestStats = () => import('../PostTestStats');
const loadStudyExplorer = () => import('../StudyExplorer');
const loadSettingsPanel = () => import('../SettingsPanel');
import {CalendarDays as PlanIcon} from 'lucide-react';
import {Week,ScheduledToday} from '../../features/preparation/Week';
import {RouteNav} from '../../features/preparation/RouteNav';
import {asDuration,type Slot} from '../../features/preparation/plan';
import {usePreparation} from '../../features/preparation/usePreparation';
import type { Position } from '../../features/kuantia3/Workspace';
import type { Family } from '../../features/aptitudes/model';
const C1Home = lazy(() => import('../../features/kuantia3/C1Home'));
const initialC1:Position = {tab:'Hoy',topic:null,query:'',filter:'all'};
const AptitudeStudio = lazy(() => import('../../features/aptitudes/AptitudeStudio'));
const loadStatsDashboard = () => import('../StatsDashboard');
const loadStudyQuestionBank = () => import('../StudyQuestionBank');
const loadMyNotesAndHighlights = () => import('../MyNotesAndHighlights');
const loadStudyTopicsLibrary = () => import('../../features/studyTopics/StudyTopicsLibrary');
const loadGoldFocusedReader = () => import('../../features/studyTopics/GoldFocusedReader');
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
const GoldFocusedReader = lazy(loadGoldFocusedReader);
const MemoryPage = lazy(() => import('../../features/memory/MemoryPage'));
const StudyTopicNotes = lazy(() => import('../../features/studyTopics/StudyTopicNotes'));
const TelemetryDebugPanel = lazy(loadTelemetryDebugPanel);
const AdminQuestions = lazy(loadAdminQuestions);
const AdminDashboard = lazy(loadAdminDashboard);
const AdminStudents = lazy(loadAdminStudents);
const AdminCatalogs = lazy(loadAdminCatalogs);
const AdminAudio = lazy(() => import('../admin/AdminAudio'));
const AdminContentCenter = lazy(() => import('../admin/AdminContentCenter'));
const AdminQuality = lazy(loadAdminQuality);

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
};

type AuthenticatedAppShellProps = {
  assignedKeys?: string[];
  session: Session;
};

function readSidebarCollapsed(key:string):boolean {
  try {return window.localStorage.getItem(key)==='compact';} catch {return false;}
}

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
  const curriculum =
    assignedKeys && !assignedKeys.some((key) => normalizeCurriculumId(key) === normalizeCurriculumId(selectedCurriculum))
      ? assignedKeys[0]
      : selectedCurriculum;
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
  const [questionOriginPreference, setQuestionOriginPreference] = useState(() => readQuestionOriginPreference(session.user.id));
  const goldContinuity=useMemo(()=>new GoldLearningContinuity(),[session.user.id,curriculum,questionOriginPreference]);
  const goldNavRef=useRef<View|null>(null);
  const prepareGoldSurface=useCallback((surface:GoldSurface)=>goldContinuity.prepare(surface,()=>{
    if(surface==='manual')return loadGoldFocusedReader();
    if(surface==='practice')return loadTestInterface();
    if(surface==='results')return loadPostTestStats();
    return loadTestSelection();
  }),[goldContinuity]);
  useEffect(()=>()=>goldContinuity.clear(),[goldContinuity]);
  const [penaltyRule, setPenaltyRule] = useState<PenaltyRuleId>(() =>
    readPenaltyRule(session.user.id),
  );

  useEffect(() => {
    let active = true;
    setSelectedVisibleCurriculumIds(readVisibleCurriculumIds(session.user.id));
    setVisiblePracticeModeIds(readVisiblePracticeModeIds(session.user.id));
    setCustomPracticeSupport(readCustomPracticeSupport(session.user.id));
    setPenaltyRule(readPenaltyRule(session.user.id));
    setQuestionOriginPreference(readQuestionOriginPreference(session.user.id));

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

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarPreferenceKey = 'quantia.sidebar-mode.v1:' + session.user.id;
  const [sidebarPreference,setSidebarPreference] = useState(()=>({key:sidebarPreferenceKey,collapsed:readSidebarCollapsed(sidebarPreferenceKey)}));
  const sidebarCollapsed=sidebarPreference.key===sidebarPreferenceKey ? sidebarPreference.collapsed : readSidebarCollapsed(sidebarPreferenceKey);
  const toggleSidebarCollapsed=()=>{
    const collapsed=!sidebarCollapsed;
    setSidebarPreference({key:sidebarPreferenceKey,collapsed});
    try {window.localStorage.setItem(sidebarPreferenceKey,collapsed?'compact':'expanded');} catch { /* preference remains available in this session */ }
  };
  const [practiceFocus, setPracticeFocus] = useState(false);
  const [pendingPracticeNavigation, setPendingPracticeNavigation] = useState<View | null>(null);
  const [theoryReturnSessionId, setTheoryReturnSessionId] = useState<string | null>(null);
  // GOLD is a normal navigation destination; practice/results retain the
  // established runner without changing the selected navigation module.
  const goldSurfaceEnabled=isC1TopicCurriculum(curriculum)&&getLocaleForCurriculum(curriculum)==='es';
  const [goldAccess,setGoldAccess]=useState<{scope:GoldLearningContinuity;allowed:boolean}|null>(null);
  const goldAccessResolved=goldAccess?.scope===goldContinuity;
  const goldMenuAllowed=goldSurfaceEnabled&&goldAccessResolved&&goldAccess?.allowed===true;
  const [goldWorkspace,setGoldWorkspace]=useState<{scope:GoldLearningContinuity;target:GoldManualTarget|null}|null>(()=>
    window.location.hash==='#gold-learning'&&goldSurfaceEnabled?{scope:goldContinuity,target:null}:null);
  const [currentView, setCurrentView] = useState<View>(()=>goldWorkspace?'gold-learning':isStudyHash(window.location.hash)?'study-topics':'dashboard');
  const goldWorkspaceActive=goldSurfaceEnabled&&goldWorkspace?.scope===goldContinuity&&
    (currentView==='gold-learning'||currentView==='test-active'||currentView==='test-results');
  const [classic,setClassic]=useState(false);
  const [position,setPosition]=useState<Position>(initialC1);
  const examPreset=useRef<50|100>();
  const aptPreset=useRef<Family>();
  useEffect(()=>{setPosition(initialC1);setClassic(false);aptPreset.current=undefined;examPreset.current=undefined;},[session.user.id,curriculum]);
  const aptitudeReturn = useRef<View>('test-selection');
  const aptitudeAllowed = isC1TopicCurriculum(curriculum);
  useEffect(() => {
    if(currentView==='aptitudes'&&!aptitudeAllowed)setCurrentView('test-selection');
  },[currentView,aptitudeAllowed]);
  const navigationView:View=goldWorkspaceActive?'gold-learning':currentView;
  useEffect(()=>{
    if(!goldSurfaceEnabled)return;
    let active=true,revision=0;
    const refresh=async()=>{
      const seq=++revision;let allowed=false;
      try{allowed=await import('../../lib/goldCoachApi').then(api=>api.checkGoldPilotAccess(session.user.id));}catch{/* fail closed */}
      if(active&&seq===revision)setGoldAccess({scope:goldContinuity,allowed});
    };
    void refresh();window.addEventListener('focus',refresh);
    return()=>{active=false;window.removeEventListener('focus',refresh);};
  },[goldSurfaceEnabled,session.user.id,goldContinuity]);
  useEffect(()=>{
    if(goldWorkspaceActive&&goldMenuAllowed)saveGoldChoice(session.user.id,true);
  },[goldWorkspaceActive,goldMenuAllowed,session.user.id]);
  useEffect(()=>{
    if(currentView!=='gold-learning'||goldWorkspaceActive)return;
    if(goldSurfaceEnabled)setGoldWorkspace({scope:goldContinuity,target:null});
    else{setGoldWorkspace(null);window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);setCurrentView('dashboard');}
  },[currentView,goldWorkspaceActive,goldSurfaceEnabled,goldContinuity]);
  const [hasStudyTopics, setHasStudyTopics] = useState(false);
  const memoryAccess = useMemoryAccess(session.user.id, currentView === 'study-memory');
  const memoryAllowed = memoryAccess === 'allowed';
  const testSelectionStateRef = useRef<TestSelectionStateSnapshot | null>(null);
  const handleTestSelectionStateChange = useCallback((next: TestSelectionStateSnapshot) => {
    examPreset.current=undefined;
    testSelectionStateRef.current = next;
  }, []);
  const [testReturnTarget, setTestReturnTarget] = useState<TestReturnTarget | null>(null);
  const [selectedSyllabus, setSelectedSyllabus] = useState<SyllabusType | null>(null);
  const [selectedLawFilter, setSelectedLawFilter] = useState<string | null>(null);
  const [practiceEmptyState, setPracticeEmptyState] = useState<PracticeEmptyStateModel | null>(null);
  const [syncingSession, setSyncingSession] = useState(false);
  const personal=usePreparation(encodeURIComponent(session.user.id)+'.'+encodeURIComponent(curriculum));
  const [weekRequest,requestWeek]=useState(0);
  const seenWeek=useCallback(()=>requestWeek(0),[]);
  const [chosenDuration, setDailyDuration] = useState<DailyDuration | null>(null);
  const todayMinutes=personal.calendar[new Date().getDay()].minutes;
  const dailyDuration=chosenDuration??(personal.customized&&todayMinutes?asDuration(todayMinutes):null);
  useEffect(()=>{setDailyDuration(null);requestWeek(0);},[session.user.id,curriculum]);
  const [dailyLaunchPending, setDailyLaunchPending] = useState(false);
  const dailyLaunchLock = useRef(false);
  const [activeSession, setActiveSession] = useState<ActivePracticeSession | null>(null);
  const [activeTestSupport, setActiveTestSupport] = useState<ActiveTestSupportState>(null);
  const [lastTestPayload, setLastTestPayload] = useState<FinishedTestPayload | null>(null);
  const [activeStudySession, setActiveStudySession] = useState<ActivePracticeSession | null>(null);
  const jumpDate=useRef(false);
  const editExamDate=()=>{jumpDate.current=true;selectShellView('settings');};
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [mobileChromeCompact, setMobileChromeCompact] = useState(false);
  const preferredCurriculumAppliedRef = useRef<string | null>(null);
  const initialManagerLandingAppliedRef = useRef(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const [readerHost,setReaderHost] = useState<HTMLDivElement|null>(null);
  const [readerActive,setReaderActive] = useState(false);
  const readerVisible = currentView === 'study-topics' && readerActive;
  const viewMemory = useMemo(() => createViewMemory(), [session.user.id]);
  const viewMemoryContext = useMemo(() => ({ memory: viewMemory, scope: curriculum }), [viewMemory, curriculum]);
  useNavigationTiming(currentView, mainScrollRef, curriculum);

  const locale = getLocaleForCurriculum(curriculum);
  const isBasque = locale === 'eu';
  const t = useCallback((es: string, eu: string) => (isBasque ? eu : es), [isBasque]);
  const weekdayLabels = useMemo(() => getWeekdayLabels(locale), [locale]);
  const isLawSelectionCurriculum = useMemo(() => hasLawSelection(curriculum), [curriculum]);
  const isSingleScopePracticeCurriculum = useMemo(() => isSingleScopeCurriculum(curriculum), [curriculum]);

  const [isManagementOwner, setIsManagementOwner] = useState(false);
  const [contentCurriculum,setContentCurriculum]=useState('');
  const [managementPermissions, setManagementPermissions] = useState<Record<string, boolean> | null>(null);
  useEffect(() => {
    let active = true;
    initialManagerLandingAppliedRef.current = false;
    setManagementPermissions(null);
    setIsManagementOwner(false);
    void getQuantiaManagementPermissions()
      .then(({ permissions, isOwner }) => {
        if (active) {
          setManagementPermissions(permissions);
          setIsManagementOwner(isOwner);
        }
      })
      .catch(() => {
        if (active) setManagementPermissions({});
      });
    return () => {
      active = false;
    };
  }, [session.user.id]);

  const hasManagementAccess = Object.values(managementPermissions ?? {}).some(Boolean);
  const canManageQuestions = managementPermissions?.['questions.manage'] === true;
  const canManageCatalogs = managementPermissions?.['catalogs.manage'] === true;
  const canManageUsers = managementPermissions?.['users.manage'] === true;
  const canReadStatistics = managementPermissions?.['statistics.read'] === true;
  const canManageQuality = managementPermissions?.['quality.manage'] === true;

  const {
    bundle,
    setBundle,
    restrictedCurriculum,
    dataLoading,
    dashboardSecondaryHydrating,
    dataError,
    setDataError,
    homeFirstPaintModel,
    homeHeroFinalModel,
    refreshDashboard,
    refreshDashboardSilently,
    resetBundleForCurriculumChange,
    persistHomeFirstPaintModel,
    commitHomeHeroFinalModel,
  } = useDashboardBundleLoader({
    session,
    assignedKeys,
    curriculum,
    currentView,
    hasManagementAccess,
    t,
  });

  const curriculumAccessPolicy = useMemo(
    () => (assignedKeys ? null : getCurriculumAccessPolicyForIdentity(session, bundle?.identity ?? null)),
    [assignedKeys, bundle?.identity, session],
  );
  const allowedCurriculumKeys = useMemo(() => readAllowedCurriculumKeys(session), [session]);
  const effectiveAllowedCurriculumKeys = useMemo(
    () =>
      assignedKeys ??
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

  useEffect(() => {
    if (managementPermissions === null || goldWorkspaceActive) return;
    if (!hasManagementAccess) {
      if (
        currentView === 'admin-questions' ||
        currentView === 'admin-dashboard' ||
        currentView === 'admin-students' ||
        currentView === 'admin-catalogs' || currentView === 'admin-audio' || currentView === 'admin-content' ||
        currentView === 'admin-quality'
      ) {
        setCurrentView('test-selection');
      }
      return;
    }

    if (!initialManagerLandingAppliedRef.current) {
      initialManagerLandingAppliedRef.current = true;
      if (currentView === 'dashboard' || currentView === 'test-selection') {
        setCurrentView('admin-dashboard');
      }
    } else if (currentView === 'dashboard' && !goldSurfaceEnabled) {
      setCurrentView('admin-dashboard');
    }
    if (hasManagementAccess && currentView === 'admin-content' && !canManageQuestions && !canManageCatalogs) setCurrentView('admin-dashboard');
    if (hasManagementAccess && currentView === 'admin-questions' && !canManageQuestions) setCurrentView('admin-dashboard');
    if (hasManagementAccess && (currentView === 'admin-catalogs' || currentView === 'admin-audio') && !canManageCatalogs) setCurrentView('admin-dashboard');
    if (hasManagementAccess && currentView === 'admin-students' && !canManageUsers) setCurrentView('admin-dashboard');
    if (hasManagementAccess && currentView === 'admin-quality' && !canManageQuality) setCurrentView('admin-dashboard');
  }, [
    currentView,
    hasManagementAccess,
    canManageQuestions,
    canManageCatalogs,
    canManageUsers,
    canManageQuality,
    managementPermissions,
    goldWorkspaceActive,
    goldSurfaceEnabled,
  ]);

  const accessibleCurriculumOptions = useMemo(() => {
    const limitedOptions = assignedKeys
      ? assignedKeys.map(
          (id) =>
            curriculumOptions.find((option) => normalizeCurriculumId(option.id) === normalizeCurriculumId(id)) ??
            buildFallbackCurriculumOptions(id).find((option) => option.id === id)!,
        )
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
    const onHash = () => {
      if(currentView==='test-active'||syncingSession)return;
      if(window.location.hash==='#gold-learning'&&goldSurfaceEnabled&&!goldWorkspaceActive){
        setGoldWorkspace({scope:goldContinuity,target:null});
        setActiveSession(null);setActiveTestSupport(null);setLastTestPayload(null);setTestReturnTarget(null);
        setCurrentView('gold-learning');return;
      }
      if(hasStudyTopics&&isStudyHash(window.location.hash)){setGoldWorkspace(null);setCurrentView('study-topics');}
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, [hasStudyTopics,currentView,syncingSession,goldSurfaceEnabled,goldWorkspaceActive,goldContinuity]);

  useEffect(() => {
    if (currentView === 'test-active' || currentView === 'study-active') {
      setSidebarOpen(false);
    } else {
      setPendingPracticeNavigation(null);
      setPracticeFocus(false);
    }
  }, [currentView]);

  const primaryReadyForWarmup = Boolean(bundle) && !dataLoading;
  useEffect(() => {
    if (!primaryReadyForWarmup || import.meta.env.DEV) return;
    if (currentView !== 'dashboard' && currentView !== 'test-selection') return;
    const connection = typeof navigator !== 'undefined' ? (navigator as NavigatorWithConnection).connection : undefined;
    if (!canPreloadStudentView(connection, true)) return;

    let first: IdleHandle | null = null;
    let second: IdleHandle | null = null;
    let cancelled = false;
    // Keep the initial authenticated data request ahead of speculative modules.
    const timer = window.setTimeout(() => {
      first = requestIdle(() => {
        if (cancelled || document.hidden || !navigator.onLine) return;
        warmStudentView(hasStudyTopics ? 'study-topics' : 'study-bank');
        if (currentView !== 'test-selection') warmStudentView('test-selection');
        second = requestIdle(() => {
          if (cancelled || document.hidden || !navigator.onLine) return;
          // Stats, settings and results already load on navigation intent.
          if (currentView === 'test-selection') warmStudentView('test-active');
        }, 4500);
      }, 2000);
    }, 1400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cancelIdle(first);
      cancelIdle(second);
    };
  }, [primaryReadyForWarmup, currentView, hasStudyTopics, session.user.id]);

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
            (option) =>
              preferredCurriculumId && normalizeCurriculumId(option.id) === normalizeCurriculumId(preferredCurriculumId),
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
      (currentOption.questionCount == null ||
        currentOption.questionCount > 0 ||
        curriculumHasActivity(currentOption))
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

  useEffect(() => {
    if (!bundle) return;
    const nextModel: HomeFirstPaintModel = {
      coachLabel: heroCopy.eyebrow ?? t('Sugerencia de hoy', 'Gaurko proposamena'),
      coachTitle: heroCopy.line1,
      coachDescription: `${continuityLine ? `${continuityLine} ` : ''}${heroCopy.line2 ?? ''}`.trim(),
      coachCtaLabel: heroCopy.cta ?? t('Practicar ahora', 'Orain praktikatu'),
      primaryCardTitle: homeCardCopy.line1,
      primaryCardDescription: homeCardCopy.line2 ?? '',
      primaryCardCtaLabel: homeCardCopy.cta ?? t('Seguir por aquí', 'Hemendik jarraitu'),
    };
    persistHomeFirstPaintModel(nextModel);
  }, [
    bundle,
    continuityLine,
    heroCopy.cta,
    heroCopy.eyebrow,
    heroCopy.line1,
    heroCopy.line2,
    homeCardCopy.cta,
    homeCardCopy.line1,
    homeCardCopy.line2,
    persistHomeFirstPaintModel,
    t,
  ]);

  useEffect(() => {
    if (currentView !== 'dashboard') return;
    if (!bundle) return;

    return commitHomeHeroFinalModel({
      label: heroCopy.eyebrow ?? t('Sugerencia de hoy', 'Gaurko proposamena'),
      title: heroCopy.line1 || t('Preparando tu siguiente paso', 'Zure hurrengo pausoa prestatzen'),
      description: `${continuityLine ? `${continuityLine} ` : ''}${heroCopy.line2 ?? ''}`.trim(),
      ctaLabel: heroCopy.cta ?? t('Practicar ahora', 'Orain praktikatu'),
    });
  }, [
    bundle,
    commitHomeHeroFinalModel,
    continuityLine,
    currentView,
    heroCopy.cta,
    heroCopy.eyebrow,
    heroCopy.line1,
    heroCopy.line2,
    t,
  ]);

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
          visibleCta: t('Hacer sesión recomendada', 'Gomendatutako saioa egin'),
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

  const dashboardMetrics = useMemo(
    () =>
      computeDashboardMetrics({
        bundle,
        locale,
        weekdayLabels,
        statsSurfaceCopy,
        t,
      }),
    [bundle, locale, statsSurfaceCopy, t, weekdayLabels],
  );

  const weakCategory = bundle?.weakCategories[0] ?? null;
  const weakCategoryLabel = useMemo(
    () => getCurriculumCategoryGroupLabel(curriculum, weakCategory?.category) ?? weakCategory?.category ?? null,
    [curriculum, weakCategory?.category],
  );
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

  const generalLawState = useGeneralLawShellState({
    session,
    curriculum,
    locale,
    isLawSelectionCurriculum,
    bundle,
    t,
  });

  const selectedDailyQuestionCount = dailyDuration === null
    ? null
    : estimateDailyQuestionCount(
        dailyDuration,
        coachPlan?.sessionSpec.targetQuestions,
        coachPlan?.sessionSpec.targetMinutes,
      );

  const examDate = bundle?.practiceState.examTarget
    ? bundle.practiceState.examTarget.examDate
    : bundle?.practiceState.learningDashboard?.examDate;
  const examCoverage = bundle?.practiceState.learningDashboardV2?.coverageRate;
  const examStrategy = buildDailyExamStrategy(examDate, examCoverage, locale);

  const { recommended: dailySrsPlan, selected: selectedDailySrsPlan, priorities } = useMemo(() => {
    if (!bundle) return { recommended: null, selected: null, priorities: [] };
    const srsSummary = bundle.statsTelemetry?.srsSummary ?? null;
    const topicInsights = mergeTopicInsights({
      topicBreakdown: bundle.practiceState.learningDashboardV2?.topicBreakdown ?? [],
      weakCategories: bundle.weakCategories ?? [],
      telemetry: bundle.statsTelemetry ?? null,
      resolveLabel: (raw) => getCurriculumCategoryGroupLabel(curriculum, raw),
    });
    const roiTopics = buildTopicRoiPriorities({
      topics: topicInsights,
      penaltyRule,
      limit: 3,
    });
    const planInputs = {
      srsSummary,
      roiTopics,
      dailyReviewCapacity: bundle.practiceState.examTarget?.dailyReviewCapacity ?? null,
      reviewShare: examStrategy.reviewShare,
      locale,
    };
    return {
      priorities:roiTopics,
      recommended: buildDailySrsPlan({
        ...planInputs,
        targetCount: coachExecutablePlan?.questionCount ?? 20,
      }),
      selected: selectedDailyQuestionCount === null
        ? null
        : buildDailySrsPlan({ ...planInputs, targetCount: selectedDailyQuestionCount }),
    };
  }, [bundle, coachExecutablePlan?.questionCount, curriculum, locale, penaltyRule, selectedDailyQuestionCount, examStrategy.reviewShare]);

  const displayedDailyPlan = dailyDuration === null ? dailySrsPlan : selectedDailySrsPlan;
  const displayedDailyCount = displayedDailyPlan?.targetCount ?? selectedDailyQuestionCount;
  const displayedDailyMinutes = displayedDailyCount === null ? null : estimateDailyMinutes(displayedDailyCount, coachPlan?.sessionSpec.targetQuestions, coachPlan?.sessionSpec.targetMinutes);

  const {
    launchPending, simExam,
    handleStartOfficialPractice,
    handleStartChallenge,
    handleStartTest,
    handleStartLawTest,
    handleStartCoachSession,
    handleRunFollowUp,
    handleStartCustomTest,
    handleStartCustomPractice,
    handlePracticeEmptyStateAction,
    handleFinishTest,
    handleBackFromTestResults,
    handleStartStudy,
  } = usePracticeSessionHandlers({
    penaltyRule, session,
    curriculum,
    locale,
    isSingleScopePracticeCurriculum,
    isLawSelectionCurriculum,
    hasManagementAccess,
    currentView,
    setCurrentView,
    bundle,
    coachExecutablePlan,
    dailySrsPlan,
    weakCategoryName: weakCategory?.category ?? null,
    activeSession,
    setActiveSession,
    setActiveTestSupport,
    lastTestPayload,
    setLastTestPayload,
    setActiveStudySession,
    selectedSyllabus,
    setSelectedSyllabus,
    selectedLawFilter,
    setSelectedLawFilter,
    testSelectionStateRef,
    testReturnTarget,
    setTestReturnTarget,
    setDataError,
    setPracticeEmptyState,
    setSyncingSession,
    setGeneralLawBlockSelectionError: generalLawState.setGeneralLawBlockSelectionError,
    activeGeneralLawPracticeFilters: generalLawState.activeGeneralLawPracticeFilters,
    refreshDashboardSilently,
    mainScrollRef,
    t,
  });

  const handleOpenStudyTopic = useCallback((topicNumber: number) => {
    openStudyRoute({
      topicNumber,
      kind: 'manual',
      anchor: null,
      annotationId: null,
    });
    setCurrentView('study-topics');
  }, []);

  const studyLaunchContext = useRef({curriculum, currentView});
  studyLaunchContext.current = {curriculum, currentView};

  const handlePracticeStudyTopic = useCallback(
    async (studyTopic: StudyTopicSummary, section?:ManualPracticeSelection) => {
      const topic = {id:studyTopic.id,topic_number:studyTopic.topicNumber,title:studyTopic.title};
      let label = c1TopicLabel(topic);
      let questions;
      if (isC1TopicCurriculum(curriculum)) {
        questions = await loadC1TopicQuestions(topic);
        if(section){
          const version=studyTopic.documents.find(d=>d.kind==='manual')?.current;
          if(!version||version.status!=='published'||version.id!==section.versionId||version.version!==section.version)throw Error('La versión del manual ha cambiado.');
          questions=questionsForManualPractice(topic.topic_number,section,questions);
          label += ' · '+section.title;
        }
      } else {
        const options = await getCurriculumTopicOptionsWithCounts({curriculum,questionScope:'all'});
        const matchedLabel = resolveQuestionTopicLabelForStudyTopic(studyTopic, options.map(option=>option.label));
        if (!matchedLabel) throw new Error(t('No hay preguntas asociadas a este tema.','Gai honi ez zaio galderarik lotu.'));
        label = matchedLabel;
        questions = await getCustomPracticeBatch({curriculum,limit:15,syllabus:null,topicId:matchedLabel,randomize:true});
      }
      if(studyLaunchContext.current.curriculum!==curriculum || studyLaunchContext.current.currentView!=='study-topics')return;
      if(!questions.length)throw new Error(t('Todavía no hay preguntas validadas de este tema.','Gai honetako galdera balioztaturik ez dago oraindik.'));
      const limit=section?section.limit:15;
      const ordered=orderTopicQuestions(questions,true);
      let selected=limit?ordered.slice(0,limit):ordered;
      if(section?.mode==='ready'){
        const [{loadC1ConceptActivity},{selectC1ConceptMission}]=await Promise.all([import('../../lib/c1TrainingProgressApi'),import('../../lib/c1ConceptMastery')]);
        selected=selectC1ConceptMission(questions,await loadC1ConceptActivity(session.user.id),limit);
        if(!selected.length)throw Error('No quedan preguntas listas para consolidar ahora.');
        if(studyLaunchContext.current.curriculum!==curriculum||studyLaunchContext.current.currentView!=='study-topics')return;
      }
      if(section){const hash=formatStudyHash({topicNumber:studyTopic.topicNumber,kind:'manual',anchor:section.anchor,annotationId:null});window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search+hash);}
      handleStartChallenge(selected,(section?t('Test del apartado','Atalaren testa'):t('Test del tema','Gaiaren testa'))+' · '+label,{label,questions,randomize:true});
    },
    [curriculum,handleStartChallenge,t,session.user.id],
  );

  const handleLogout = useCallback(async () => {
    await signOut();
    setBundle(null);
    setTestReturnTarget(null);
    testSelectionStateRef.current = null;
    setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
  }, [hasManagementAccess, setBundle]);

  const headerStatus = useMemo(() => computeHeaderStatus(bundle, locale), [bundle, locale]);
  const gamification = useMemo(() => computeGamification(bundle), [bundle]);

  const activeCurriculumLabel = useMemo(
    () =>
      visibleCurriculumOptions.find((option) => option.id === curriculum)?.label ??
      formatCurriculumLabel(curriculum),
    [curriculum, visibleCurriculumOptions],
  );

  useEffect(() => {
    if (currentView === 'test-selection') warmStudentView('test-active');
    else if (currentView === 'test-active') warmStudentView('test-results');
  }, [currentView]);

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
      questionOriginPreference?: QuestionOriginPreference;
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
        if (next.questionOriginPreference !== undefined) {
          writeQuestionOriginPreference(session.user.id, next.questionOriginPreference);
          setQuestionOriginPreference(next.questionOriginPreference);
        }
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

  const handleCurriculumChange = useCallback(
    (next: string) => {
      if (isStudyHash(window.location.hash)||window.location.hash==='#gold-learning') window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      setGoldWorkspace(null);
      setCurriculum(next);
      try {
        window.localStorage.setItem(CURRICULUM_STORAGE_KEY, next);
        window.localStorage.setItem(LEGACY_CURRICULUM_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      resetBundleForCurriculumChange();
      setLastTestPayload(null);
      setActiveSession(null);
      setActiveStudySession(null);
      setSelectedSyllabus(null);
      setSelectedLawFilter(null);
      testSelectionStateRef.current = null;
      setTestReturnTarget(null);
      setSidebarOpen(false);
      setCurrentView(hasManagementAccess ? 'dashboard' : 'test-selection');
    },
    [hasManagementAccess, resetBundleForCurriculumChange],
  );

  const activeQuestions = activeSession?.questions ?? [];
  const activeStudyQuestions = activeStudySession?.questions ?? [];
  const isTesting = currentView === 'test-active' || currentView === 'study-active';
  // Guided and conventional tests share the workspace; only legacy study and
  // the explicitly chosen Focus mode retain a distraction-free presentation.
  const inlinePractice = currentView === 'test-active' && Boolean(activeSession);
  const compactGoldPractice = inlinePractice && Boolean(activeSession?.goldJourneyId);
  const focusActive = inlinePractice && practiceFocus;
  const showShellChrome = !isTesting || inlinePractice;
  const practiceTitle = currentView==='aptitudes'?'Psicotécnicos y competencias':goldWorkspaceActive?'GOLD-LEARNING':inlinePractice ? (activeSession?.goldJourneyId ? t('Práctica guiada', 'Praktika gidatua') : activeSession?.source === 'coach' ? t('Sesión guiada de hoy', 'Gaurko saio gidatua') : t('Realizar test', 'Testa egin')) : undefined;
  const theoryReturnActive = currentView === 'study-topics' && Boolean(theoryReturnSessionId && activeSession?.id === theoryReturnSessionId && lastTestPayload);
  const returnFromTheory = useCallback(() => {
    if (!theoryReturnSessionId || activeSession?.id !== theoryReturnSessionId || !lastTestPayload) return;
    if (isStudyHash(window.location.hash)) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    setTheoryReturnSessionId(null);
    setCurrentView('test-results');
  }, [theoryReturnSessionId, activeSession?.id, lastTestPayload]);
  const selectShellView = (next: View) => {
    if(next==='dashboard')setPosition(initialC1);
    if(next!=='aptitudes')aptPreset.current=undefined;
    if(next==='aptitudes') {
      if(!aptitudeAllowed||currentView==='aptitudes')return;
      aptitudeReturn.current=['dashboard','stats'].includes(currentView)?currentView:'test-selection';
    }
    if(next==='gold-learning'&&(!goldMenuAllowed||goldWorkspaceActive))return;
    if(goldWorkspaceActive&&syncingSession)return;
    if (currentView === 'test-active') {
      if (inlinePractice) setPendingPracticeNavigation(next);
      return;
    }
    if(next==='gold-learning'){openGoldWorkspace();return;}
    if(goldWorkspaceActive){leaveGold(next);return;}
    if (isStudyHash(window.location.hash) && (currentView === 'study-topics' || next !== 'study-topics')) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      // Clicking Study while reading returns to the existing filtered catalogue.
      window.dispatchEvent(new Event('hashchange'));
    }
    setCurrentView(next);
  };
  const isTestSelectionView = currentView === 'test-selection';
  const isAdminView =
    currentView === 'admin-dashboard' ||
    currentView === 'admin-students' ||
    currentView === 'admin-questions' ||
    currentView === 'admin-catalogs' || currentView === 'admin-audio' || currentView === 'admin-content' ||
    currentView === 'admin-quality';
  const isStudyView =
    currentView === 'study' ||
    currentView === 'study-bank' ||
    currentView === 'study-notes' ||
    currentView === 'study-topics' || currentView === 'study-audio' || currentView === 'study-memory';
  const studyHomeView: View = hasStudyTopics ? 'study-topics' : 'study-bank';
  useEffect(() => {
    if (currentView === 'study-memory' && memoryAccess === 'denied') setCurrentView(hasManagementAccess ? 'admin-dashboard' : studyHomeView);
  }, [currentView, memoryAccess, hasManagementAccess, studyHomeView]);
  const showMobileTopBar = showShellChrome && !focusActive && !compactGoldPractice && !isAdminView && currentView !== 'telemetry';
  const showMobileBottomNav = showMobileTopBar && !isTesting;
  const mobileHeaderPadding = isStudyView ? 'pt-[calc(4.5rem+env(safe-area-inset-top))]' : 'pt-[calc(5.15rem+env(safe-area-inset-top))]';
  const activeMobileTab = (() => {
    if(goldWorkspaceActive)return 'gold-learning';
    if (currentView === 'aptitudes'||currentView === 'test-selection' || currentView === 'test-results' || currentView === 'test-active') return 'test-selection';
    if (currentView === 'stats') return 'stats';
    if (isStudyView) return 'study';
    if (currentView === 'settings') return 'settings';
    if (currentView === 'dashboard') return 'dashboard';
    return hasManagementAccess ? 'dashboard' : 'test-selection';
  })();

  const mobileTitle = currentView==='aptitudes' ? 'Aptitudes C1' : practiceTitle ?? (currentView === 'dashboard'
    ? `${t('Hola', 'Kaixo')}, ${(bundle?.identity.current_username ?? session.user.email?.split('@')[0] ?? t('Opositor', 'Oposiziogilea')).trim() || t('Opositor', 'Oposiziogilea')}`
    : isStudyView ? t('Temario y recursos', 'Gai-zerrenda eta baliabideak') : getMobileViewTitle(currentView, isStudyView, isAdminView, t));
  const mobileSubtitle = useMemo(
    () => goldWorkspaceActive||currentView === 'dashboard' || currentView === 'test-active' || isStudyView ? activeCurriculumLabel : getMobileViewSubtitle(currentView, activeCurriculumLabel, t),
    [currentView, activeCurriculumLabel, isStudyView, t,goldWorkspaceActive],
  );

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

  useLayoutEffect(() => {
    const node = mainScrollRef.current;
    const guided = goldWorkspaceActive || goldNavRef.current === currentView || Boolean(activeSession?.goldJourneyId && ['test-active','test-results'].includes(currentView));
    goldNavRef.current = null;
    // The reader owns its anchor and its independent scroll container.
    if (currentView === 'study-topics' && isStudyHash(window.location.hash)) return;
    if (guided) { if (node && currentView !== 'study-topics') node.scrollTop = 0; return; }
    // A ready child restores its own position before paint. For a cold chunk/data
    // load reset only the placeholder; the child restores once its content exists.
    if (preservesScroll(currentView) && node?.querySelector('[data-qt-ready-view="' + currentView + '"]')) return;
    if (node) node.scrollTop = 0;
  }, [currentView, curriculum,goldWorkspaceActive,goldWorkspace?.target?.anchor]);

  const screenLoader = isTesting || currentView === 'study-topics' || currentView === 'test-results' ? (
    <div role="status" className="flex min-h-[40vh] items-center justify-center gap-2 py-16 text-sm text-slate-600">
      <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      {t('Cargando…', 'Kargatzen…')}
    </div>
  ) : (
    <div role="status" aria-live="polite" className="q-content-width q-screen-loader">
      <div className="q-panel q-card-pad space-y-3">
        <p className="text-sm font-medium text-slate-600">{t('Cargando…', 'Kargatzen…')}</p>
        <div aria-hidden="true" className="space-y-3"><div className="q-skeleton-line w-2/3"/><div className="q-skeleton-line w-1/3"/></div>
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 q-layout-gap"><div className="q-panel q-card-pad h-20"><div className="q-skeleton-line w-2/3"/></div><div className="q-panel q-card-pad h-20"><div className="q-skeleton-line w-1/2"/></div></div>
    </div>
  );

  const goldFlowActive=goldWorkspaceActive||Boolean(activeSession?.goldJourneyId);
  const openGoldWorkspace=(target:GoldManualTarget|null=null)=>{
    if(goldMenuAllowed)saveGoldChoice(session.user.id,true);
    goldNavRef.current='gold-learning';
    setGoldWorkspace({scope:goldContinuity,target});
    setActiveSession(null);setActiveTestSupport(null);setLastTestPayload(null);setTestReturnTarget(null);
    setSidebarOpen(false);
    window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search+'#gold-learning');
    setCurrentView('gold-learning');
  };
  const openGoldStudy=(topicNumber:number,anchor:string,versionId?:string)=>{
    const saved=goldContinuity.snapshot(),target=saved&&journeyManual(saved);
    const version=versionId??(target?.topicNumber===topicNumber&&target.anchor===anchor?target.versionId:undefined);
    if(version){openGoldWorkspace({topicNumber,anchor,versionId:version});return;}
    // Recover the itinerary instead of jumping to an unrelated general reader.
    openGoldWorkspace();
  };
  const leaveGold=(destination:View)=>{
    goldNavRef.current=destination;setGoldWorkspace(null);
    setActiveSession(null);setActiveTestSupport(null);setLastTestPayload(null);setTestReturnTarget(null);
    window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
    setCurrentView(destination);
  };
  const returnToGold=()=>openGoldWorkspace();
  const exitGoldWorkspace=()=>{
    if(syncingSession)return;
    const destination:View=hasManagementAccess?'test-selection':'dashboard';
    if(currentView==='test-active'&&activeSession?.goldJourneyId){setPendingPracticeNavigation(destination);return;}
    leaveGold(destination);
  };
  const startGold=(launch:GoldLaunch)=>{
    goldNavRef.current='test-active';
    const saved=goldContinuity.snapshot();
    setGoldWorkspace({scope:goldContinuity,target:saved?journeyManual(saved):null});
    void prepareGoldSurface('results').catch(()=>{/* fallback remains available */});
    handleStartChallenge(launch.questions,launch.title,undefined,'coach',launch);
    window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search+'#gold-learning');
  };
  const goldReaderContinuation=goldMenuAllowed&&readGoldChoice(session.user.id)?(manual:GoldReaderContext)=>
    <GoldPilotCoach key={session.user.id+':reader:'+manual.anchor+':'+manual.versionId} userId={session.user.id} minutes={dailyDuration??20}
      disabled={syncingSession} continuity={goldContinuity} prepareSurface={prepareGoldSurface} surface="manual" continuous manual={manual} onGoldStart={startGold} onStudy={openGoldStudy} onReturn={returnToGold}/>:undefined;
  const testSelectionPanel = (
  <Suspense fallback={screenLoader}>
    <TestSelection
      key={session.user.id + ':' + curriculum}
      curriculum={curriculum}
      lawOptions={generalLawState.lawOptions}
      lawOptionsLoading={generalLawState.discoveredLawOptionsLoading}
      initialLaw={selectedLawFilter}
      initialState={testSelectionStateRef.current}
      initialExamCount={examPreset.current}
      examHistory={bundle?.practiceState.recentSessions}
      visiblePracticeModeIds={visiblePracticeModeIds}
      customSupportMode={customPracticeSupport}
      penaltyRule={penaltyRule}
      onOpenSettings={() => setCurrentView('settings')}
      onStart={handleStartTest}
      onStartChallenge={handleStartChallenge}
      syncingChallenge={syncingSession}
      onStartLawTest={(law, count) =>
        handleStartLawTest(
          law,
          count,
          isLawSelectionCurriculum ? generalLawState.activeGeneralLawPracticeFilters : null,
        )
      }
      onStartCustomTest={(params) => void handleStartCustomTest(params)}
      onStartCustomPractice={handleStartCustomPractice}
      initialSyllabus={selectedSyllabus}
      onStateChange={handleTestSelectionStateChange}
      generalLaws={generalLawState.generalLawOptions}
      userId={session.user.id}
      activeGeneralLawId={generalLawState.activeGeneralLawId}
      onSelectGeneralLaw={generalLawState.selectGeneralLaw}
      generalLawBlocks={generalLawState.generalLawBlocks}
      generalLawArticles={generalLawState.generalLawArticles}
      officialArticleCounts={generalLawState.officialArticleCounts}
      generalLawSelection={generalLawState.generalLawSelection}
      selectedGeneralLawBlockIds={generalLawState.selectedGeneralLawBlockIds}
      selectedGeneralLawArticleIds={generalLawState.selectedGeneralLawArticleIds}
      generalLawBlocksLoading={generalLawState.generalLawBlocksLoading}
      generalLawArticlesLoading={generalLawState.generalLawArticlesLoading}
      generalLawBlockSelectionError={generalLawState.generalLawBlockSelectionError}
      generalLawArticlesError={generalLawState.generalLawArticlesError}
      onSetGeneralLawSelectionMode={generalLawState.setGeneralLawSelectionMode}
      onToggleGeneralLawBlock={generalLawState.toggleGeneralLawBlock}
      onSelectOnlyGeneralLawBlock={generalLawState.selectOnlyGeneralLawBlock}
      onSelectAllGeneralLawBlocks={generalLawState.selectAllGeneralLawBlocks}
      onClearGeneralLawBlocks={generalLawState.clearGeneralLawBlocks}
      onSelectGeneralLawBlockGroup={generalLawState.selectGeneralLawBlockGroup}
      onClearGeneralLawBlockGroup={generalLawState.clearGeneralLawBlockGroup}
      onToggleGeneralLawArticle={generalLawState.toggleGeneralLawArticle}
      onSelectAllGeneralLawArticles={generalLawState.selectAllGeneralLawArticles}
      onClearGeneralLawArticles={generalLawState.clearGeneralLawArticles}
      onSelectGeneralLawArticleGroup={generalLawState.selectGeneralLawArticleGroup}
      onClearGeneralLawArticleGroup={generalLawState.clearGeneralLawArticleGroup}
      onStartOfficialPractice={handleStartOfficialPractice}
    />
  </Suspense>
  );
  const renderC1Recommendation=(children?:ReactNode)=>goldSurfaceEnabled ? (
    <C1PersonalCoach
      key={session.user.id + ':' + curriculum + ':' + questionOriginPreference}
      userId={session.user.id}
      minutes={dailyDuration ?? 20}
      onMinutes={setDailyDuration}
      disabled={syncingSession}
      examNear={examStrategy.daysRemaining !== null && examStrategy.daysRemaining >= 0 && examStrategy.daysRemaining <= 7}
      onStart={(questions, title) => handleStartChallenge(questions, title, undefined, 'coach')}
      onGoldStart={startGold}
      onGoldStudy={openGoldStudy}
      onGoldOpen={()=>selectShellView('gold-learning')}
      integratedGold goldAllowed={goldMenuAllowed}
      continuousGold
      continuity={goldContinuity}
      prepareSurface={prepareGoldSurface}
      onStudy={(topicNumber, anchor) => {
        openStudyRoute({ topicNumber, kind: 'manual', anchor, annotationId: null });
        setCurrentView('study-topics');
      }}
    >{children}</C1PersonalCoach>
  ) : null;
  const renderDailyRecommendation = () => {
                const isFirstTimeUser =
                  Boolean(bundle) &&
                  !dashboardSecondaryHydrating &&
                  (bundle?.practiceState.recentSessions.length ?? 0) === 0 &&
                  (bundle?.practiceState.learningDashboardV2?.seenQuestions ?? 0) === 0;

                if (goldSurfaceEnabled) return renderC1Recommendation();
                return (
                  <TodayPlanStrip
                    streakDays={gamification.streak}
                    hydrated={Boolean(bundle)}
                    disabled={syncingSession || dailyLaunchPending || !bundle || dashboardSecondaryHydrating}
                    launching={dailyLaunchPending}
                    durationMinutes={dailyDuration}
                    onDurationChange={bundle && !isFirstTimeUser && !dashboardSecondaryHydrating ? setDailyDuration : undefined}
                    eyebrow={
                      isFirstTimeUser
                        ? t('Primeros pasos', 'Lehen urratsak')
                        : t('Tu plan de hoy', 'Zure gaurko plana')
                    }
                    title={
                      isFirstTimeUser
                        ? t(
                            'Empieza con tu primer test diagnóstico de 10 preguntas',
                            'Hasi zure 10 galderako lehen diagnostiko-testarekin',
                          )
                        : bundle
                          ? displayedDailyPlan?.srsDueTarget
                            ? t('Recupera lo que ya estudiaste','Gogoratu ikasitakoa')
                            : displayedDailyPlan?.topRoiTopic
                              ? t('Practica el tema que más te cuesta','Landu gehien kostatzen zaizun gaia')
                              : t('Comprueba qué recuerdas','Egiaztatu zer gogoratzen duzun')
                          : homeFirstPaintModel?.coachTitle ??
                            t('Preparando tu recomendación de hoy', 'Zure gaurko gomendioa prestatzen')
                    }
                    subtitle={
                      isFirstTimeUser
                        ? t(
                            'Medirá tu punto de partida para activar tus estadísticas y tu plan diario. Si prefieres repasar teoría antes, abre Estudio.',
                            'Zure abiapuntua neurtuko du estatistikak eta eguneroko plana aktibatzeko. Nahiago baduzu lehenik teoria ikusi, ireki Ikasketa.',
                          )
                        : bundle
                          ? displayedDailyPlan?.topRoiTopic&&displayedDailyPlan.roiTarget>0
                            ? t('Refuerzo de ','Indartzeko gaia · ')+displayedDailyPlan.topRoiTopic.label+'. '+t('Marca las dudas para revisarlas al terminar.','Markatu zalantzak amaieran berrikusteko.')
                            : displayedDailyPlan?.srsDueTarget
                              ? t('Resuelve primero las preguntas pendientes sin mirar los apuntes.','Ebatzi lehenik egiteko dituzun galderak, apunteak begiratu gabe.')
                              : t('Intenta justificar cada respuesta y marca las que quieras revisar.','Saiatu erantzun bakoitza arrazoitzen eta markatu berrikusi nahi dituzunak.')
                          : homeFirstPaintModel?.coachDescription ?? null
                    }
                    sessionMetaLabel={
                      isFirstTimeUser
                        ? t('10 preg. · ~8 min', '10 gald. · ~8 min')
                        : bundle
                          ? displayedDailyCount !== null
                            ? t(`Hasta ${displayedDailyCount} preg. · ~${displayedDailyMinutes} min`, `Gehienez ${displayedDailyCount} gald. · ~${displayedDailyMinutes} min`)
                            : todayPlanSessionMeta
                          : null
                    }
                    examStrategy={bundle && !dashboardSecondaryHydrating ? examStrategy : null}
                    onEditExamDate={editExamDate}
                    goals={isFirstTimeUser || !bundle || dashboardSecondaryHydrating
                      ? []
                      : buildDailyPlanGoals(dailyDuration === null ? dailySrsPlan : selectedDailySrsPlan, locale)}
                    ctaLabel={
                      isFirstTimeUser
                        ? t('Empezar primer test', 'Lehen testa hasi')
                        : bundle
                          ? heroCopy.cta ?? t('Empezar sesión', 'Saioa hasi')
                          : homeFirstPaintModel?.coachCtaLabel ?? t('Practicar ahora', 'Orain praktikatu')
                    }
                    secondaryCtaLabel={
                      isFirstTimeUser ? t('Ir a Estudio', 'Ikasketara joan') : null
                    }
                    onSecondaryAction={
                      isFirstTimeUser ? () => setCurrentView(studyHomeView) : null
                    }
                    tone={isFirstTimeUser ? 'build' : coachPlan?.tone ?? 'maintain'}
                    locale={locale}
                    onStartPlan={async () => {
                      if (dailyLaunchLock.current || !bundle || dashboardSecondaryHydrating || syncingSession) return;
                      dailyLaunchLock.current = true;
                      setDailyLaunchPending(true);
                      try {
                      trackEffect({
                        surface: 'home',
                        curriculum,
                        action: 'cta_clicked',
                        context: {
                          cta: isFirstTimeUser ? 'first_time_diagnostic_10' : heroCopy.cta ?? null,
                          primaryAction: coachPlan?.primaryAction ?? null,
                          source: 'todayPlanStrip',
                          durationMinutes: isFirstTimeUser ? null : dailyDuration,
                          examHorizon: examStrategy.horizon,
                        },
                      });
                      if (isFirstTimeUser) {
                        await handleStartTest('standard', undefined, 10);
                        return;
                      }
                      if (selectedDailyQuestionCount === null) {
                        await handleStartCoachSession();
                      } else {
                        await handleStartCoachSession({
                          questionCount: selectedDailyQuestionCount,
                          srsPlan: selectedDailySrsPlan,
                        });
                      }
                      } finally {
                        dailyLaunchLock.current = false;
                        setDailyLaunchPending(false);
                      }
                    }}
                  />
                );
              };
  const dailyRecommendation = currentView==='dashboard' ? renderDailyRecommendation() : null;
  const canPlan=!hasManagementAccess||goldSurfaceEnabled;
  const openWeek=()=>{
    if(!canPlan||currentView==='test-active'||syncingSession)return;
    if(currentView==='test-results'){
      setActiveSession(null);setActiveTestSupport(null);setLastTestPayload(null);setTestReturnTarget(null);
    }
    setClassic(false);selectShellView('dashboard');requestWeek(v=>v+1);
  };
  const enabled=(mode:PracticeModeVisibilityId)=>!visiblePracticeModeIds.length||visiblePracticeModeIds.includes(mode);
  const startExam=(count:50|100)=>{
    if(!enabled('simulacro'))return;
    testSelectionStateRef.current=null;
    examPreset.current=count;
    selectShellView('test-selection');
  };
  useEffect(()=>{if(currentView!=='settings')jumpDate.current=false;},[currentView]);
  const agenda={
    personal:{...personal,save:(v:Parameters<typeof personal.save>[0])=>{personal.save(v);setDailyDuration(null);}},
    sessions:bundle?.practiceState.recentSessions??[],
    request:weekRequest,onSeen:seenWeek,
    onDate:editExamDate,
  };
  const startSlot=(slot:Slot)=>{
    if(launchPending||syncingSession||!bundle||dailyLaunchLock.current)return;
    const duration=asDuration(slot.minutes);
    setDailyDuration(duration);
    if(slot.goal==='exam'&&slot.examCount){startExam(slot.examCount);return;}
    if(slot.goal==='learn'){selectShellView(studyHomeView);return;}
    if(slot.goal==='repair'&&enabled('errors')){void handleStartTest('review',undefined,duration);return;}
    if(slot.goal==='mixed'){void handleStartTest('mixed',undefined,duration);return;}
    if(slot.goal==='recall'||slot.goal==='repair'){
      const count=estimateDailyQuestionCount(duration,coachPlan?.sessionSpec.targetQuestions,coachPlan?.sessionSpec.targetMinutes);
      dailyLaunchLock.current=true;
      setDailyLaunchPending(true);
      void handleStartCoachSession({questionCount:count,srsPlan:buildDailySrsPlan({
        srsSummary:bundle.statsTelemetry?.srsSummary??null,roiTopics:priorities,
        targetCount:count,dailyReviewCapacity:bundle.practiceState.examTarget?.dailyReviewCapacity??null,
        reviewShare:1,locale,
      })}).finally(()=>{dailyLaunchLock.current=false;setDailyLaunchPending(false);});return;
    }
    selectShellView('test-selection');
  };
  const quickNav = !isTesting&&!syncingSession&&!isAdminView&&!goldWorkspaceActive&&!readerVisible&&currentView!=='aptitudes'&&currentView!=='telemetry' ?
    <QuickNavigation key={curriculum} onPlan={canPlan?openWeek:undefined} onSelect={selectShellView} topics={hasStudyTopics} aptitude={aptitudeAllowed} gold={goldMenuAllowed} memory={memoryAllowed} manager={hasManagementAccess}/>:undefined;
  const aptitudeLink = aptitudeAllowed ? <button type="button" className="q-panel my-3 flex w-full items-center gap-3 p-4 text-left hover:border-indigo-400" onClick={()=>selectShellView('aptitudes')}>
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="27" height="27" stroke="currentColor" strokeWidth="2" fill="none"><path d="M16 3 23 14H9Z"/><circle cx="9" cy="23" r="5"/><rect x="19" y="18" width="10" height="10" rx="2"/></svg>
    </span>
    <span className="min-w-0 flex-1"><strong className="block text-sm text-slate-900">Psicotécnicos y competencias</strong><span className="block text-xs text-slate-600">Aptitudes, criterio profesional y estilo de trabajo</span></span>
    <span aria-hidden="true" className="text-xl text-indigo-700">→</span>
  </button>:null;
  const generalWeek={
    ...agenda,run:startSlot,locale,days:examStrategy.daysRemaining,
    busy:!bundle||syncingSession||launchPending||dailyLaunchPending,
    evidence:{
      canExam:enabled('simulacro'),canAptitude:false,canCase:false,canRepair:enabled('errors'),
      pending:bundle?.statsTelemetry?.srsSummary?.dueNowCount??bundle?.practiceState.learningDashboardV2?.backlogOverdueCount??0,
      errors:enabled('errors')?weakCategory?.incorrectAttempts??0:0,area:weakCategoryLabel??undefined,
    },
  };
  const statsRecommendation = goldSurfaceEnabled ? (hasManagementAccess ? renderC1Recommendation() :
    <section className="kp-panel kp-from-stats">
      <h2 className="q-title">Tu sesión de hoy</h2>
      <p>{weakCategoryLabel&&weakCategory?.incorrectAttempts
        ? 'Revisa los fallos de '+weakCategoryLabel+' y comprueba la regla antes de repetir las preguntas.'
        : 'Elige un día de repaso y comprueba si recuerdas lo que practicaste sin consultar la explicación.'}</p>
      <div className="kp-controls">
        <button type="button" className="kp-cta" onClick={()=>selectShellView('dashboard')}>Ver mi sesión</button>
        <button type="button" className="kp-link" onClick={openWeek}><PlanIcon size={16}/> Ajustar mi semana</button>
      </div>
    </section>) : undefined;

  return (
    <LocaleProvider locale={locale}>
      <ViewMemoryContext.Provider value={viewMemoryContext}>
      <MemoryNavigationContext.Provider value={memoryAllowed}>
      <AudioProvider key={session.user.id} userId={session.user.id} curriculum={curriculum} catalogEnabled={isStudyView} pageActive={currentView === 'study-audio'} showDock={!isTesting&&!goldWorkspaceActive} mobileNav={showMobileBottomNav}>
      <div data-view={currentView} className="q-design-shell flex h-[100svh] overflow-hidden" data-reader-active={readerVisible ? 'true' : 'false'} data-qt-practice-focus={focusActive ? 'true' : undefined}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-black focus:text-white focus:shadow-xl"
        >
          {t('Saltar al contenido principal', 'Eduki nagusira joan')}
        </a>
        {showShellChrome && (
          <ShellSidebar
            sidebarOpen={sidebarOpen}
            collapsed={sidebarCollapsed}
            onToggleCollapsed={toggleSidebarCollapsed}
            onCloseSidebar={() => setSidebarOpen(false)}
            curriculum={curriculum}
            activeCurriculumLabel={activeCurriculumLabel}
            visibleCurriculumOptions={visibleCurriculumOptions}
            curriculumOptionsLoading={curriculumOptionsLoading}
            practiceLocked={inlinePractice||Boolean(goldWorkspaceActive&&syncingSession)}
            onCurriculumChange={(next) => { if (!isTesting&&!syncingSession) handleCurriculumChange(next); }}
            showStreakCard={Boolean(
              bundle &&
                (bundle.hydrationStatus === 'ready' ||
                  bundle.practiceState.recentSessions.length > 0 ||
                  bundle.observedPracticeSummary != null),
            )}
            streakDays={gamification.streak}
            streakActiveToday={gamification.activeToday}
            hasManagementAccess={hasManagementAccess}
            canManageQuestions={canManageQuestions}
            currentView={navigationView}
            goldAllowed={goldMenuAllowed}
            aptitudeAllowed={aptitudeAllowed}
            isStudyView={isStudyView}
            memoryAllowed={memoryAllowed}
            studyHomeView={studyHomeView}
            userEmail={session.user.email}
            username={bundle?.identity.current_username ?? null}
            onSelectView={selectShellView}
            onLogout={() => { if (!isTesting&&!syncingSession) void handleLogout(); }}
            t={t}
          />
        )}

        {showMobileTopBar ? (
          <MobileTopBar
            quickNav={quickNav}
            practiceLocked={inlinePractice||Boolean(goldWorkspaceActive&&syncingSession)}
            title={mobileTitle}
            subtitle={mobileSubtitle}
            dotClass={headerStatus.dotClass}
            curriculumId={curriculum}
            curriculumOptions={visibleCurriculumOptions}
            curriculumOptionsLoading={curriculumOptionsLoading}
            compact={mobileChromeCompact}
            onSelectCurriculum={(next) => {
              if (!isTesting&&!syncingSession && next !== curriculum) handleCurriculumChange(next);
            }}
            onManageCurriculums={() => selectShellView('settings')}
            onLogout={() => {
              if (isTesting||syncingSession) return;
              setSidebarOpen(false);
              void handleLogout();
            }}
          />
        ) : isAdminView && !isTesting ? (
          <div className="lg:hidden fixed inset-x-0 top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
            <div className="flex h-14 items-center justify-between gap-3 px-4">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label={t('Abrir menú', 'Menua ireki')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1 text-left">
                <h1 className="truncate text-sm font-black tracking-tight text-slate-900">
                  {mobileTitle}
                </h1>
                <div className="truncate text-[11px] font-medium text-slate-600">
                  {activeCurriculumLabel}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Main Content */}
        <main
          id="main-content"
          ref={mainScrollRef}
          data-app-scroll-container="true"
          data-reader-active={readerVisible ? 'true' : 'false'}
          data-qt-gold-flow={goldFlowActive ? 'true' : undefined}
          className={`q-main-scroll flex-1 min-w-0 overflow-y-auto relative z-10 ${
            isTesting && (!inlinePractice || focusActive)
              ? 'px-3 pt-[calc(.75rem+env(safe-area-inset-top))] sm:p-4 lg:px-8 lg:py-6'
              : `px-4 sm:px-6 lg:px-8 xl:px-10 pb-10 lg:pb-12 ${
                  compactGoldPractice
                    ? 'pt-[calc(.75rem+env(safe-area-inset-top))] lg:pt-6 xl:pt-8'
                    : showMobileTopBar
                    ? `${mobileHeaderPadding} lg:pt-6 xl:pt-8`
                    : isAdminView
                      ? 'pt-[calc(4.5rem+env(safe-area-inset-top))] lg:pt-8'
                      : isTestSelectionView
                        ? 'pt-5 sm:pt-7 lg:pt-8 [@media(max-height:800px)]:lg:pt-5'
                        : isStudyView
                          ? 'pt-5 sm:pt-6 lg:pt-7 [@media(max-height:800px)]:lg:pt-5'
                          : 'pt-5 sm:pt-7 lg:pt-8 [@media(max-height:800px)]:pt-4 [@media(max-height:800px)]:sm:pt-6 [@media(max-height:800px)]:lg:pt-6'
                }`
          } ${
            showMobileBottomNav
              ? 'pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-12'
              : showMobileTopBar
                ? 'pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pb-12'
                : ''
          }`}
        >
          <div className="q-workspace-content">
          {showShellChrome && (
            <ShellDesktopHeader
              quickNav={<>{quickNav&&canPlan&&<button type="button" title={t('Mi semana','Nire astea')} className="kp-plan-link" onClick={openWeek}><PlanIcon size={17}/><span className="sr-only xl:not-sr-only">{t('Mi semana','Nire astea')}</span></button>}{quickNav}</>}
              titleOverride={practiceTitle ?? (isStudyView ? t('Temario y recursos', 'Gai-zerrenda eta baliabideak') : undefined)}
              currentView={navigationView}
              isTestSelectionView={isTestSelectionView || inlinePractice || goldWorkspaceActive}
              isStudyView={isStudyView}
              userEmail={session.user.email}
              username={bundle?.identity.current_username ?? null}
              dataLoading={dataLoading}
              syncingSession={syncingSession}
              headerStatus={headerStatus}
              activeCurriculumLabel={activeCurriculumLabel}
              onOpenSidebar={() => setSidebarOpen(true)}
              t={t}
            />
          )}

           {goldWorkspaceActive&&<GoldWorkspaceHeader
             phase={currentView==='test-active'?'practice':currentView==='test-results'?'feedback':goldWorkspace?.target?'reading':'next'}
             topic={goldWorkspace?.target?.topicNumber}
             disabled={syncingSession} integrated={!focusActive}
             onExit={exitGoldWorkspace}/>}
           {goldWorkspaceActive&&currentView==='gold-learning'&&<div className="q-content-width py-2 sm:py-3" data-testid="gold-workspace-content">
             <Suspense fallback={screenLoader}>
               {!goldAccessResolved?<p className="q-panel q-card-pad text-sm text-slate-600" role="status">Comprobando acceso a GOLD-LEARNING…</p>:!goldMenuAllowed?<p className="q-panel q-card-pad text-sm text-slate-700" role="alert">GOLD-LEARNING no está disponible para esta cuenta.</p>:goldWorkspace?.target?<GoldFocusedReader key={goldWorkspace.target.versionId+':'+goldWorkspace.target.anchor} target={goldWorkspace.target}
                 onReturn={returnToGold} renderContinuation={manual=><GoldPilotCoach userId={session.user.id} minutes={dailyDuration??20}
                   disabled={syncingSession} continuity={goldContinuity} prepareSurface={prepareGoldSurface} surface="manual" continuous
                   manual={manual} onGoldStart={startGold} onStudy={openGoldStudy} onReturn={returnToGold}/>}/>:
                 <GoldPilotCoach key={session.user.id+':gold-workspace'} userId={session.user.id} minutes={dailyDuration??20}
                   onMinutes={setDailyDuration} disabled={syncingSession} continuity={goldContinuity} prepareSurface={prepareGoldSurface}
                   surface="coach" continuous onGoldStart={startGold} onStudy={openGoldStudy} onReturn={returnToGold}/>}
             </Suspense>
           </div>}
          {showShellChrome && isStudyView && (
            <div className="q-content-width q-study-resource-bar" data-testid="shared-study-navigation">
              <StudySubNav activeView={currentView as StudySubView} onSelectView={setCurrentView} />
            </div>
          )}

          {launchPending && (
            <div role="status" aria-live="polite" className="mb-3 flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm font-bold text-indigo-800">
              <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              {simExam.loading ? t('Preparando el simulacro. El reloj empezará al abrir el examen.', 'Simulakroa prestatzen…') : t('Preparando tu sesión…', 'Saioa prestatzen…')}
            </div>
          )}
          <PracticeEmptyStateBanner
            practiceEmptyState={practiceEmptyState}
            dataError={dataError}
            onAction={handlePracticeEmptyStateAction}
          />

          {currentView === 'stats' && dataLoading && !bundle ? screenLoader : null}

          {!goldWorkspaceActive && currentView==='dashboard' && goldSurfaceEnabled && !classic && (
            <div className="q-content-width py-2">
              <AppErrorBoundary onBack={()=>setClassic(true)}>
                <Suspense fallback={screenLoader}>
                  <C1Home key={session.user.id+':'+curriculum+':'+questionOriginPreference} user={session.user.id}
                    minutes={dailyDuration??20} setMinutes={setDailyDuration} days={examStrategy.daysRemaining}
                    agenda={agenda} position={position} move={setPosition} canStudy={hasStudyTopics}
                    canExam={!visiblePracticeModeIds.length||visiblePracticeModeIds.includes('simulacro')}
                    goldAllowed={goldMenuAllowed} disabled={syncingSession||launchPending}
                    launch={(qs,title)=>handleStartChallenge(qs,title,undefined,'coach')}
                    open={action=>{
                      switch(action.kind){
                        case 'study':
                          if(!hasStudyTopics)return;
                          if(!action.anchor){handleOpenStudyTopic(action.topic);return;}
                          openStudyRoute({topicNumber:action.topic,kind:'manual',anchor:action.anchor,annotationId:null});
                          setCurrentView('study-topics');return;
                        case 'gold':selectShellView('gold-learning');return;
                        case 'aptitudes':aptPreset.current=action.family;selectShellView('aptitudes');return;
                        case 'exam':startExam(action.count);return;
                        case 'tests':testSelectionStateRef.current=null;selectShellView('test-selection');return;
                        case 'bank':selectShellView('study-bank');return;
                        case 'classic':setClassic(true);return;
                        default:selectShellView(action.kind);
                      }
                    }}/>
                </Suspense>
              </AppErrorBoundary>
            </div>
          )}
          {!goldWorkspaceActive && currentView==='dashboard' && goldSurfaceEnabled && classic &&
            <button type="button" className="q-button q-button--secondary mb-3 px-4 py-2" onClick={()=>setClassic(false)}>Volver a Kuantia 3.0</button>}
          {!goldWorkspaceActive&&currentView === 'dashboard' && (!goldSurfaceEnabled || classic) ? (
            <Dashboard
              route={!classic&&<RouteNav locale={locale} active="Hoy" canExam={enabled('simulacro')} go={step=>{
                if(step==='Estudiar')selectShellView(studyHomeView);
                if(step==='Entrenar')selectShellView('test-selection');
                if(step==='Examinarme')startExam(50);
                if(step==='Mi progreso')selectShellView('stats');
                if(step==='Hoy')openWeek();
              }}/>}
              week={canPlan&&!classic&&<Week {...generalWeek} key={session.user.id+':'+curriculum}/>}
              curriculum={curriculum}
              dailyRecommendation={classic?<>{dailyRecommendation}{aptitudeAllowed&&aptitudeLink}</>:
                <ScheduledToday {...generalWeek}>{dailyRecommendation}</ScheduledToday>}
              secondaryHydrated={Boolean(bundle) && !dashboardSecondaryHydrating}
              actionsDisabled={!bundle}
              coachLabel={
                bundle
                  ? homeHeroFinalModel?.label ?? heroCopy.eyebrow ?? t('Sugerencia de hoy', 'Gaurko proposamena')
                  : homeFirstPaintModel?.coachLabel ?? t('Dirección inmediata', 'Berehalako norabidea')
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
                      'Primero vamos a fijar la recomendación principal. El resto del contexto llega después.',
                      'Lehenengo gomendio nagusia finkatuko dugu. Gainerako testuingurua ondoren iritsiko da.',
                    )
              }
              coachCtaLabel={
                bundle
                  ? homeHeroFinalModel?.ctaLabel ?? heroCopy.cta ?? t('Practicar ahora', 'Orain praktikatu')
                  : homeFirstPaintModel?.coachCtaLabel ?? t('Preparando recomendación', 'Gomendioa prestatzen')
              }
              totalProgress={dashboardMetrics.totalProgress}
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
                      'En cuanto terminemos de leer tu estado, esta acción quedará lista para arrancar.',
                      'Zure egoera irakurtzen amaitzean, ekintza hau prest geratuko da hasteko.',
                    )
              }
              primaryCardCtaLabel={
                bundle
                  ? homeCardCopy.cta ?? t('Seguir por aquí', 'Hemendik jarraitu')
                  : homeFirstPaintModel?.primaryCardCtaLabel ?? t('Preparando sesión', 'Saioa prestatzen')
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
              onOpenStudy={() => setCurrentView(studyHomeView)}
              studyLabel={hasStudyTopics ? t('Abrir temario', 'Gai-zerrenda ireki') : t('Abrir banco de preguntas', 'Galdera-bankua ireki')}
              sessionMeta={bundle ? todayPlanSessionMeta : null}
              examStrategy={bundle && !dashboardSecondaryHydrating ? examStrategy : null}
              onEditExamDate={editExamDate}
              onOpenPractice={() => {
                setSelectedSyllabus(null);
                setSelectedLawFilter(null);
                setCurrentView('test-selection');
              }}
              focusTopic={priorities[0]}
              priorityAreas={(bundle?.weakCategories ?? []).filter(a=>a.attempts>0 && a.incorrectAttempts>0).slice(0, 4).map((area) => ({
                label: getCurriculumCategoryGroupLabel(curriculum, area.category) ?? area.category,
                attempts: area.attempts,
                incorrectAttempts: area.incorrectAttempts,
              }))}
              onReviewErrors={() => {
                void handleRunFollowUp('errors');
              }}
            />
          ) : null}

          {!goldWorkspaceActive&&currentView === 'test-selection' ? (
            <div className="q-content-width space-y-4">
              {(simExam.legacy || simExam.draft || simExam.prepared || simExam.message || simExam.loading) && (
                <section aria-label={t('Preparación del simulacro','Simulakroaren prestaketa')} className="space-y-3 rounded-2xl border bg-white p-5">
                  {simExam.legacy && <p>{t('Hay un borrador de una versión anterior en esta pestaña. Solo se puede recuperar si coincide el bloque completo.', 'Aurreko bertsioko zirriborroa galdera multzo osoa bat datorrenean berreskura daiteke.')}</p>}
                  {simExam.message && <p role="alert">{simExam.message}</p>}
                  {simExam.prepared ? <>
                    <h2 className="font-bold">{t('Confirmar simulacro','Berretsi simulakroa')}</h2>
                    <p>{simExam.prepared.session.questions.length} / {simExam.prepared.count} {t('preguntas solicitadas','eskatutako galdera')} · {simExam.prepared.session.questions.length * 1.5} min.</p>
                    {simExam.prepared.previous && <p>{t('Al empezar se sustituirá tu intento anterior.', 'Hastean aurreko saioa ordeztuko da.')}</p>}
                    <button autoFocus className="rounded-xl bg-indigo-600 px-4 py-3 text-white" onClick={simExam.accept}>{t('Aceptar e iniciar','Onartu eta hasi')}</button>{' '}
                    <button className="px-4 py-3" onClick={simExam.cancel}>{t('Volver','Itzuli')}</button>
                  </> : simExam.draft ? <>
                    <h2 className="font-bold">{t('Simulacro guardado','Gordetako simulakroa')}</h2>
                    <p>{simExam.draft.index + 1} / {simExam.draft.ids.length} · {simExam.draft.deadline <= Date.now() ? t('Tiempo agotado','Denbora agortuta') : t('El reloj sigue corriendo','Denborak aurrera jarraitzen du')}</p>
                    <button disabled={simExam.loading} className="rounded-xl bg-indigo-600 px-4 py-3 text-white" onClick={() => void simExam.resume()}>{simExam.draft.deadline <= Date.now() ? t('Finalizar simulacro vencido','Amaitu iraungitako simulakroa') : t('Continuar simulacro','Jarraitu simulakroa')}</button>{' '}
                    <button disabled={simExam.loading} className="px-4 py-3" onClick={simExam.chooseNew}>{t('Nuevo simulacro','Simulakro berria')}</button>
                    {simExam.replacing && <p>{t('Selecciona Simulacro abajo. Podrás confirmar el nuevo bloque antes de sustituir el anterior.', 'Aukeratu Simulakroa behean eta berretsi multzo berria.')}</p>}
                  </> : null}
                  {simExam.loading && <p role="status">{t('Cargando preguntas del simulacro…','Simulakroko galderak kargatzen…')}</p>}
                </section>
              )}
              {aptitudeLink}
              {hasManagementAccess ? (goldSurfaceEnabled ? renderC1Recommendation(testSelectionPanel) : <>{renderDailyRecommendation()}{testSelectionPanel}</>) : <>{testSelectionPanel}</>}
            </div>
          ) : null}

          {currentView==='aptitudes'&&aptitudeAllowed&&(
            <AppErrorBoundary onBack={()=>setCurrentView('test-selection')}>
              <Suspense fallback={screenLoader}>
                <AptitudeStudio key={session.user.id+':'+curriculum} user={session.user.id} initialFamily={aptPreset.current} onBack={()=>{aptPreset.current=undefined;setCurrentView(aptitudeReturn.current);}}/>
              </Suspense>
            </AppErrorBoundary>
          )}
          {currentView === 'study' ? (
            <Suspense fallback={screenLoader}>
              <StudyExplorer
                curriculum={curriculum}
                bundle={bundle}
                onStartStudy={handleStartStudy}
                onOpenQuestionBank={() => setCurrentView('study-bank')}
                onOpenNotesLibrary={() => setCurrentView('study-notes')}
                sharedStudyNavigation
                onNavigateStudyTab={(tab) => setCurrentView(tab)}
              />
            </Suspense>
          ) : null}

          {currentView === 'study-bank' ? (
            <Suspense fallback={screenLoader}>
              <StudyQuestionBank
                key={session.user.id + ':' + curriculum}
                curriculum={curriculum}
                generalLaw={generalLawState.activeGeneralLaw}
                userId={session.user.id}
                generalLawBlocks={generalLawState.generalLawBlocks}
                generalLawArticles={generalLawState.generalLawArticles}
                officialArticleCounts={generalLawState.officialArticleCounts}
                generalLawSelection={generalLawState.generalLawSelection}
                selectedGeneralLawBlockIds={generalLawState.selectedGeneralLawBlockIds}
                selectedGeneralLawArticleIds={generalLawState.selectedGeneralLawArticleIds}
                generalLawBlocksLoading={generalLawState.generalLawBlocksLoading}
                generalLawArticlesLoading={generalLawState.generalLawArticlesLoading}
                generalLawBlockSelectionError={generalLawState.generalLawBlockSelectionError}
                generalLawArticlesError={generalLawState.generalLawArticlesError}
                onSetGeneralLawSelectionMode={generalLawState.setGeneralLawSelectionMode}
                onToggleGeneralLawBlock={generalLawState.toggleGeneralLawBlock}
                onSelectOnlyGeneralLawBlock={generalLawState.selectOnlyGeneralLawBlock}
                onSelectAllGeneralLawBlocks={generalLawState.selectAllGeneralLawBlocks}
                onClearGeneralLawBlocks={generalLawState.clearGeneralLawBlocks}
                onSelectGeneralLawBlockGroup={generalLawState.selectGeneralLawBlockGroup}
                onClearGeneralLawBlockGroup={generalLawState.clearGeneralLawBlockGroup}
                onToggleGeneralLawArticle={generalLawState.toggleGeneralLawArticle}
                onSelectAllGeneralLawArticles={generalLawState.selectAllGeneralLawArticles}
                onClearGeneralLawArticles={generalLawState.clearGeneralLawArticles}
                onSelectGeneralLawArticleGroup={generalLawState.selectGeneralLawArticleGroup}
                onClearGeneralLawArticleGroup={generalLawState.clearGeneralLawArticleGroup}
                onStartOfficialPractice={handleStartOfficialPractice}
                onOpenNotesLibrary={() => setCurrentView('study-notes')}
                sharedStudyNavigation
                onNavigateStudyTab={(tab) => setCurrentView(tab)}
              />
            </Suspense>
          ) : null}

          {currentView === 'study-topics' ? (
            <Suspense fallback={screenLoader}>
              <div className="q-content-width space-y-4">
                {theoryReturnActive && <div className="q-panel q-card-pad flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-medium text-slate-700">{t('Estás consultando la teoría desde tu último test.', 'Azken testeko teoria kontsultatzen ari zara.')}</p><button type="button" className="q-button q-button--secondary px-4 py-2 text-sm" onClick={returnFromTheory}>{t('Volver a resultados', 'Emaitzetara itzuli')}</button></div>}
                <StudyTopicsLibrary
                  key={session.user.id + ':' + curriculum}
                  curriculum={curriculum}
                  userId={session.user.id}
                  readerHost={readerHost}
                  onReaderActiveChange={setReaderActive}
                  onPracticeTopic={handlePracticeStudyTopic}
                  onReturnToResults={theoryReturnActive ? returnFromTheory : undefined}
                  goldContinuation={goldReaderContinuation}
                />
              </div>
            </Suspense>
          ) : null}

          {currentView === 'study-memory' ? (
            memoryAllowed ? (
              <div className="q-content-width space-y-4">
                <AppErrorBoundary onBack={() => setCurrentView(hasManagementAccess ? 'admin-dashboard' : studyHomeView)}>
                  <Suspense fallback={screenLoader}>
                    <MemoryPage key={session.user.id} userId={session.user.id} />
                  </Suspense>
                </AppErrorBoundary>
              </div>
            ) : memoryAccess === 'checking' ? screenLoader : null
          ) : null}

          {currentView === 'study-audio' ? (
            <div className="q-content-width space-y-4">
              <AudioLibraryPage />
            </div>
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
                sharedStudyNavigation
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
                  onOpenStudents={() => {
                    if (canManageUsers) setCurrentView('admin-students');
                  }}
                  onOpenQuestions={() => {
                    if (canManageQuestions) setCurrentView('admin-questions');
                  }}
                  onOpenCatalogs={() => {
                    if (canManageCatalogs) setCurrentView('admin-catalogs');
                  }}
                  onOpenAudio={() => { if (canManageCatalogs) setCurrentView('admin-audio'); }}
                  onOpenContent={key=>{if(canManageQuestions||canManageCatalogs){setContentCurriculum(key||curriculum);setCurrentView('admin-content');}}}
                  onOpenQuality={() => {
                    if (canManageQuality) setCurrentView('admin-quality');
                  }}
                  canManageQuestions={canManageQuestions}
                  canManageCatalogs={canManageCatalogs}
                  canManageUsers={canManageUsers}
                  canReadStatistics={canReadStatistics}
                  canManageQuality={canManageQuality}
                />
              </Suspense>
            ) : null
          ) : null}

          {currentView === 'admin-content' && (canManageQuestions || canManageCatalogs) ? (
            <Suspense fallback={screenLoader}>
              <AdminContentCenter curriculumOptions={curriculumOptions} curriculum={contentCurriculum||curriculum}
                onCurriculumChange={setContentCurriculum} canManageCatalogs={canManageCatalogs} canManageQuestions={canManageQuestions}
                onClose={()=>setCurrentView('admin-dashboard')}
                onOpenAudio={()=>{if(canManageCatalogs)setCurrentView('admin-audio');}}
                onOpenQuestions={()=>{if(canManageQuestions)setCurrentView('admin-questions');}}
                onOpenCatalogs={()=>{if(canManageCatalogs)setCurrentView('admin-catalogs');}}/>
            </Suspense>
          ) : null}

          {currentView === 'admin-students' ? (
            canManageUsers ? (
              <Suspense fallback={screenLoader}>
                <AdminStudents
                  canReadStatistics={canReadStatistics}
                  isOwner={isManagementOwner}
                  onClose={() => setCurrentView('admin-dashboard')}
                />
              </Suspense>
            ) : null
          ) : null}

          {currentView === 'admin-questions' ? (
            canManageQuestions ? (
              <Suspense fallback={screenLoader}>
                <AdminQuestions
                  curriculumOptions={curriculumOptions}
                  defaultCurriculum={contentCurriculum||curriculum}
                  onClose={() => setCurrentView('admin-content')}
                />
              </Suspense>
            ) : null
          ) : null}

          {currentView === 'admin-catalogs' ? (
            canManageCatalogs ? (
              <Suspense fallback={screenLoader}>
                <AdminCatalogs onClose={() => setCurrentView('admin-content')} />
              </Suspense>
            ) : null
          ) : null}

          {currentView === 'admin-audio' && canManageCatalogs ? (
            <Suspense fallback={screenLoader}><AdminAudio defaultCurriculum={contentCurriculum||curriculum} onClose={() => setCurrentView('admin-content')} /></Suspense>
          ) : null}

          {currentView === 'admin-quality' ? (
            canManageQuality ? (
              <Suspense fallback={screenLoader}>
                <AdminQuality
                  onClose={() => setCurrentView('admin-dashboard')}
                  onOpenQuestions={() => {
                    if (canManageQuestions) setCurrentView('admin-questions');
                  }}
                  canOpenQuestions={canManageQuestions}
                />
              </Suspense>
            ) : null
          ) : null}

          {currentView === 'settings' ? (
            <Suspense fallback={screenLoader}>
              <SettingsPanel
                focusDate={jumpDate.current}
                examTarget={bundle?.practiceState.examTarget ?? null}
                saving={settingsSaving}
                notice={settingsNotice}
                curriculumOptions={accessibleCurriculumOptions}
                visibleCurriculumIds={visibleCurriculumOptions.map((option) => option.id)}
                visiblePracticeModeIds={visiblePracticeModeIds}
                customSupportMode={customPracticeSupport}
                penaltyRule={penaltyRule}
                questionOriginPreference={isOriginManagedCurriculum(curriculum) ? questionOriginPreference : undefined}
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
              <div className="contents" data-qt-ready-view="test-active">
              <TestInterface
                key={activeSession.id}
                integrated={inlinePractice}
                navigationExitRequested={pendingPracticeNavigation !== null}
                onDismissExitRequest={() => setPendingPracticeNavigation(null)}
                onFocusChange={setPracticeFocus}
                onPauseGold={compactGoldPractice ? exitGoldWorkspace : undefined}
                attempt={activeSession.simulacroAttempt}
                answerOrderSeed={activeSession.id}
                questions={activeQuestions}
                sessionTitle={activeSession.title}
                localOnly={hasPrivatePreviewQuestions(activeQuestions)}
                mode={activeSession.mode}
                reviewPriority={activeSession.reviewPriority ?? null}
                frictionByQuestionId={activeSession.frictionByQuestionId ?? null}
                supportMode={activeTestSupport?.supportMode ?? null}
                studyData={activeTestSupport?.studyData ?? null}
                goldGuided={Boolean(activeSession.goldJourneyId)}
                allowInSessionMistakeReview={!activeSession.goldJourneyId && activeSession.mode === 'custom' && activeQuestions.length > 40}
                activityContext={{ userId: session.user.id, curriculum, sessionId: activeSession.id }}
                onFinish={(payload) => { setPendingPracticeNavigation(null); return handleFinishTest(payload); }}
                isFinishing={syncingSession}
                onCancel={() => {
                  const destination = pendingPracticeNavigation;
                  setPendingPracticeNavigation(null);
                  if(activeSession.goldJourneyId){destination?leaveGold(destination):returnToGold();return;}
                  invalidateCloudStatsCaches(curriculum);
                  void refreshDashboardSilently();
                  const canRestoreOrigin = testReturnTarget?.view === 'study-topics' || testReturnTarget?.view === 'test-selection';
                  if ((!destination && (testReturnTarget?.view === 'study-topics' || testReturnTarget?.view === 'test-results' || testReturnTarget?.view === 'dashboard')) || (canRestoreOrigin && destination === testReturnTarget?.view)) { handleBackFromTestResults(); return; }
                  if (isStudyHash(window.location.hash)) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
                  setActiveSession(null);
                  setActiveTestSupport(null);
                  setLastTestPayload(null);
                  setTestReturnTarget(null);
                  if(destination==='gold-learning'&&goldMenuAllowed){openGoldWorkspace();return;}
                  setCurrentView(destination==='gold-learning'?'test-selection':destination ?? 'test-selection');
                }}
              />
              </div>
            </Suspense>
          ) : null}

          {currentView === 'study-active' && activeStudySession ? (
            <Suspense fallback={screenLoader}>
              <StudyInterface
                key={activeStudySession.id}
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
              <div className="contents" data-qt-ready-view="test-results">
              <PostTestStats
                personal={personal} onSchedule={canPlan?openWeek:undefined}
                key={activeSession.id}
                payload={lastTestPayload}
                localOnly={hasPrivatePreviewQuestions(activeSession.questions)}
                questions={activeSession.questions}
                sessionTitle={activeSession.title}
                backLabel={testReturnTarget?.view === 'test-results' ? t('Volver al resultado anterior', 'Aurreko emaitzara itzuli') : undefined}
                onRecord={goldSurfaceEnabled&&!classic&&!activeSession.goldJourneyId?()=>{
                  setActiveSession(null);setActiveTestSupport(null);setLastTestPayload(null);setTestReturnTarget(null);
                  setPosition({...initialC1,tab:'Mi progreso'});setCurrentView('dashboard');
                }:undefined}
                onOpenHome={() => { if(activeSession.goldJourneyId){returnToGold();return;} setActiveSession(null); setActiveTestSupport(null); setLastTestPayload(null); setTestReturnTarget(null); setCurrentView('dashboard'); }}
                onOpenPractice={() => { if(activeSession.goldJourneyId){returnToGold();return;} if (testReturnTarget?.view === 'test-selection') { handleBackFromTestResults(); return; } setActiveSession(null); setActiveTestSupport(null); setLastTestPayload(null); setTestReturnTarget(null); setCurrentView('test-selection'); }}
                mode={activeSession.mode}
                curriculum={curriculum}
                penaltyRule={activeSession.simulacroAttempt?.penaltyRule ?? penaltyRule}
                syncingSession={syncingSession}
                userId={session.user.id}
                goldAiEnabled={goldAiUiEnabled(curriculum)}
                goldAiSessionId={activeSession.id}
                username={bundle?.identity.current_username ?? session?.user.email ?? null}
                coachContext={activeSession.coach ?? null}
                dailyPractice={activeSession.dailyPractice}
                homeVariant={hasManagementAccess || testReturnTarget?.view === 'dashboard' ? 'dashboard' : 'test-selection'}
                returnToStudy={!activeSession.goldJourneyId&&testReturnTarget?.view === 'study-topics'}
                goldContinuation={activeSession.goldJourneyId&&<GoldPilotCoach key={activeSession.id} userId={session.user.id} minutes={dailyDuration??20} disabled={syncingSession} continuity={goldContinuity} prepareSurface={prepareGoldSurface} surface="results" continuous={goldWorkspaceActive} expectedJourneyId={activeSession.goldJourneyId} expectedSessionId={activeSession.id} syncFailed={Boolean(dataError)} emptySubmission={lastTestPayload.answers.length===0} onGoldStart={startGold} onStudy={openGoldStudy} onReturn={returnToGold}/>}
                onOpenStats={activeSession.goldJourneyId?undefined:() => {
                  setActiveSession(null);
                  setLastTestPayload(null);
                  setCurrentView('stats');
                }}
                onOpenSettings={activeSession.goldJourneyId?undefined:() => {
                  setActiveSession(null);
                  setLastTestPayload(null);
                  setCurrentView('settings');
                }}
                onStartMistakes={!activeSession.goldJourneyId && !activeSession.topicPractice && !hasPrivatePreviewQuestions(activeSession.questions) && visiblePracticeModeIds.includes('errors') && !dataError ? (questions) => {
                  if (syncingSession || !questions.length) return;
                  handleStartChallenge(orderTopicQuestions(questions, true), t('Refuerzo · Fallos del test', 'Sendotzea · Testeko akatsak'));
                } : undefined}
                topicReview={
                  activeSession.topicPractice && !hasPrivatePreviewQuestions(activeSession.topicPractice.questions) && (
                    <TopicReviewAction
                      key={activeSession.id}
                      questions={activeSession.topicPractice.questions}
                      syncing={syncingSession}
                      syncFailed={Boolean(dataError)}
                      isBasque={isBasque}
                      onStart={(questions) => {
                        const topic = activeSession.topicPractice;
                        if (!topic) return;
                        handleStartChallenge(
                          orderTopicQuestions(questions, topic.randomize),
                          t(`Temas · Repaso · ${topic.label}`, `Gaiak · Errepasoa · ${topic.label}`),
                          topic,
                        );
                      }}
                    />
                  )
                }
                onStartNextSession={({ mode, questionCount, syllabus }) => {
                  if(activeSession.goldJourneyId){returnToGold();return;}
                  if (selectedLawFilter) {
                    void handleStartLawTest(
                      selectedLawFilter,
                      questionCount ?? (activeSession.questions.length || 20),
                      isLawSelectionCurriculum ? generalLawState.activeGeneralLawPracticeFilters : null,
                    );
                    return;
                  }
                  const resolvedSyllabus = syllabus ?? selectedSyllabus ?? undefined;
                  void handleStartTest(mode, resolvedSyllabus, questionCount ?? undefined);
                }}
                onRestart={() => {
                  if(activeSession.goldJourneyId){returnToGold();return;}
                  if (activeSession.topicPractice) {
                    handleStartChallenge(orderTopicQuestions(activeSession.questions, activeSession.topicPractice.randomize), activeSession.title, activeSession.topicPractice);
                    return;
                  }
                  if (selectedLawFilter) {
                    void handleStartLawTest(
                      selectedLawFilter,
                      activeSession.questions.length || 20,
                      isLawSelectionCurriculum ? generalLawState.activeGeneralLawPracticeFilters : null,
                    );
                    return;
                  }
                  void handleStartTest(activeSession.mode, selectedSyllabus || undefined);
                }}
                onGoBack={activeSession.goldJourneyId?returnToGold:handleBackFromTestResults}
                onOpenStudyTopic={hasStudyTopics&&!activeSession.goldJourneyId ? (topicNumber) => {
                  if (!activeSession.goldJourneyId) setTheoryReturnSessionId(activeSession.id);
                  handleOpenStudyTopic(topicNumber);
                } : undefined}
                onGoHome={() => {
                  if(activeSession.goldJourneyId){returnToGold();return;}
                  if (!hasManagementAccess && testReturnTarget?.view === 'test-selection') { handleBackFromTestResults(); return; }
                  setActiveSession(null);
                  setActiveTestSupport(null);
                  setLastTestPayload(null);
                  setTestReturnTarget(null);
                  setCurrentView('dashboard');
                }}
              />
              </div>
            </Suspense>
          ) : null}

          {currentView === 'stats' && !(dataLoading && !bundle) ? (
            <AppErrorBoundary
              key={curriculum}
              onBack={() => setCurrentView(hasManagementAccess ? 'admin-dashboard' : 'test-selection')}
            >
            <Suspense fallback={screenLoader}>
              <StatsDashboard
                recommendation={aptitudeAllowed?<>{statsRecommendation}{aptitudeLink}</>:statsRecommendation}
                key={session.user.id + ':' + curriculum}
                results={statsResults}
                bundle={bundle}
                curriculum={curriculum}
                penaltyRule={penaltyRule}
                onChangePenaltyRule={handleChangePenaltyRule}
                coachPlan={coachPlan}
                executablePlan={coachExecutablePlan}
                hydrating={dashboardSecondaryHydrating || dataLoading || (!bundle && !dataError)}
                telemetryError={bundle?.telemetryError ?? dataError}
                onRetryTelemetry={() => {
                  invalidateCloudStatsCaches(curriculum);
                  void refreshDashboardSilently();
                }}
                onChoosePractice={() => setCurrentView('test-selection')}
                onStartRecommended={() => {
                  trackEffect({
                    surface: 'stats',
                    curriculum,
                    action: 'cta_clicked',
                    context: {
                      cta: t('Hacer sesión recomendada', 'Gomendatutako saioa egin'),
                      primaryAction: coachPlan?.primaryAction ?? null,
                    },
                  });
                  void handleStartCoachSession();
                }}
                onOpenStudyTopic={hasStudyTopics ? handleOpenStudyTopic : undefined}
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
            </AppErrorBoundary>
          ) : null}
          </div>
          <div ref={setReaderHost} className="q-reader-host" hidden={!readerVisible} data-testid="study-reader-host"/>
        </main>
        {showMobileBottomNav ? (
          <MobileTabBar
            active={activeMobileTab}
            goldAllowed={goldMenuAllowed}
            studyView={studyHomeView}
            onChange={(next) => {
              selectShellView(next === 'study' ? studyHomeView : next);
              setSidebarOpen(false);
            }}
            showDashboard
          />
        ) : null}
      </div>
      </AudioProvider>
      </MemoryNavigationContext.Provider>
      </ViewMemoryContext.Provider>
    </LocaleProvider>
  );
}

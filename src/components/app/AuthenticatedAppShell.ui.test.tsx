import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import AuthenticatedAppShell from './AuthenticatedAppShell';
import ShellDesktopHeader from './ShellDesktopHeader';
import ProgressOverview from '../dashboard/ProgressOverview';
import { computeDashboardMetrics } from '../../features/authenticatedShell/shellMetrics';
import type { DashboardBundle } from '../../lib/quantiaApi';
import { isUnifiedSyllabusCurriculum } from '../../lib/locale';
import { canPreloadStudentView } from '../../features/authenticatedShell/studentViewPreload';
import { ViewMemoryContext, createViewMemory, useViewMemoryState, preservesScroll } from '../../features/authenticatedShell/viewContinuity';
import type { Session } from '@supabase/supabase-js';
import type { PenaltyRuleId } from '../../lib/netScore';
import {fetchStudyTopicsAvailable, useStudyTopicsAvailable} from '../../features/studyTopics/availability';
vi.mock('../../features/studyTopics/availability',()=>({fetchStudyTopicsAvailable:vi.fn(async()=>false),setStudyTopicsAvailable:vi.fn(),useStudyTopicsAvailable:vi.fn(()=>false)}));
vi.mock('../../features/studyTopics/StudyTopicsLibrary',async()=>{const {createPortal}=await import('react-dom');return {default:({readerHost}:{readerHost?:HTMLElement|null})=> <div>StudyTopicsLibraryMock{readerHost&&window.location.hash.startsWith('#temario/')&&createPortal(<div data-testid="embedded-reader-mock">Reader</div>,readerHost)}</div>};});

const goldAccessMock=vi.hoisted(()=>vi.fn(async()=>false));
vi.mock('../../lib/goldCoachApi',async()=>({...await vi.importActual<typeof import('../../lib/goldCoachApi')>('../../lib/goldCoachApi'),checkGoldPilotAccess:goldAccessMock}));
vi.mock('../GoldPilotCoach',()=>({default:({surface,onStudy,onGoldStart}:{surface?:string;onStudy:(topic:number,anchor:string,version:string)=>void;onGoldStart:(launch:import('../../lib/goldJourneyApi').GoldLaunch)=>void})=><div data-testid="mock-gold-coach">{surface==='manual'?<button onClick={()=>onGoldStart({journeyId:'gold-j1',sessionId:'gold-s1',startedAt:'2026-12-07T10:00:00Z',title:'GOLD-LEARNING · Práctica',questions:[{id:'q1',number:null,text:'Pregunta',options:['A','B','C','D'],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}]})}>Comprobar apartado de prueba</button>:<button onClick={()=>onStudy(1,'T01-E01-R001','v1')}>Estudiar apartado de prueba</button>}</div>}));
vi.mock('../../features/studyTopics/GoldFocusedReader',()=>({default:({target,renderContinuation}:{target:import('../../lib/goldCoachPlan').GoldManualTarget;renderContinuation:(manual:import('../../lib/goldJourneyApi').GoldReaderContext)=>import('react').ReactNode})=><div data-testid="gold-focused-reader">{renderContinuation(target)}</div>}));
const getRandomPracticeBatchMock = vi.fn();
const loadDashboardPrimaryBundleMock = vi.fn();
const settingsPanelSpy = vi.fn();

vi.mock('../TestSelection', () => ({
  default: () => <div>TestSelectionMock</div>,
}));
vi.mock('../TestInterface', () => ({
  default: (props: {navigationExitRequested?:boolean;onDismissExitRequest?:()=>void;onCancel:()=>void}) => <div>TestInterfaceMock{props.navigationExitRequested && <div role="dialog"><button onClick={props.onDismissExitRequest}>Seguir en test de prueba</button><button onClick={props.onCancel}>Descartar test de prueba</button></div>}</div>,
}));
vi.mock('../StudyExplorer', () => ({
  default: () => <div>StudyExplorerMock</div>,
}));
vi.mock('../StudyInterface', () => ({
  default: () => <div>StudyInterfaceMock</div>,
}));
vi.mock('../PostTestStats', () => ({
  default: () => <div>PostTestStatsMock</div>,
}));
vi.mock('../SettingsPanel', () => ({
  default: (props: { penaltyRule: PenaltyRuleId }) => {
    settingsPanelSpy(props);
    return <div data-testid="settings-panel-mock">SettingsPanelMock:{props.penaltyRule}</div>;
  },
}));
// The shell navigation test does not exercise Recharts layout (JSDOM has no ResizeObserver).
vi.mock('../dashboard/WeeklyInsight', () => ({
  default: () => <div data-testid="weekly-insight-mock" />,
}));
vi.mock('../StatsDashboard', () => ({
  default: () => <div>StatsDashboardMock</div>,
}));
vi.mock('../StudyQuestionBank', () => ({
  default: () => <div>StudyQuestionBankMock</div>,
}));
vi.mock('../TelemetryDebugPanel', () => ({
  default: () => <div>TelemetryDebugPanelMock</div>,
}));

vi.mock('../../lib/quantiaApi', async () => {
  const actual = await vi.importActual<typeof import('../../lib/quantiaApi')>(
    '../../lib/quantiaApi',
  );
  const todayIso = new Date().toISOString();
  const mockPrimaryBundle = {
    identity: {
      is_admin: false,
    },
    questionsCount: 100,
    questionBlocks: [],
    weakCategories: [],
    practiceState: {
      recentSessions: [
        {
          id: 'sess-1',
          startedAt: todayIso,
          finishedAt: todayIso,
          score: 8,
          total: 10,
          mode: 'standard',
          title: 'Práctica',
          syllabus: 'common',
        },
      ],
      learningDashboardV2: null,
    },
  };
  return {
    ...actual,
    getAvailableCurriculums: vi.fn().mockResolvedValue(
      actual.buildFallbackCurriculumOptions(actual.DEFAULT_CURRICULUM),
    ),
    getQuantiaManagementPermissions: vi.fn().mockResolvedValue({
      permissions: {},
      isOwner: false,
    }),
    loadDashboardPrimaryBundle: (...args: unknown[]) => {
      loadDashboardPrimaryBundleMock(...args);
      return Promise.resolve(mockPrimaryBundle);
    },
    hydrateDashboardBundle: vi.fn().mockResolvedValue(mockPrimaryBundle),
    getRecentSessionsForHome: vi.fn().mockResolvedValue(mockPrimaryBundle.practiceState.recentSessions),
    getRandomPracticeBatch: (...args: unknown[]) => getRandomPracticeBatchMock(...args),
  };
});

const createStudentSession = (): Session =>
  ({
    user: {
      email: 'student@example.com',
      id: 'user_1',
      app_metadata: {},
      user_metadata: {},
    },
  }) as unknown as Session;

describe('AuthenticatedAppShell (student)', () => {
  beforeEach(() => {
    vi.mocked(fetchStudyTopicsAvailable).mockReset().mockResolvedValue(false);
    vi.mocked(useStudyTopicsAvailable).mockReset().mockReturnValue(false);
    window.localStorage.clear();
    window.sessionStorage.clear();
    goldAccessMock.mockReset().mockResolvedValue(false);
    getRandomPracticeBatchMock.mockReset();
    loadDashboardPrimaryBundleMock.mockReset();
    settingsPanelSpy.mockReset();
    getRandomPracticeBatchMock.mockResolvedValue([
      {
        id: 'q1',
        question: 'Pregunta de prueba',
        options: ['A', 'B', 'C', 'D'],
        correctAnswer: 0,
        explanation: 'Explicación',
        category: 'Tema 1',
        syllabus: 'common',
      },
    ]);
  });

  it('abre Inicio con una sola sesión diaria y mantiene Realizar test como catálogo libre', async () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);
    await screen.findByTestId('today-plan-strip');
    expect(screen.getAllByTestId('today-plan-strip')).toHaveLength(1);
    await waitFor(() => {
      expect(document.querySelector('[data-home-lcp-title="true"]')).toBeInTheDocument();
    });
    const progress = await screen.findByTestId('home-progress');
    const priorities = screen.getByTestId('home-priority');
    expect(progress.compareDocumentPosition(priorities) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const practice = await screen.findByRole('button', { name: /Repaso libre/i });
    await waitFor(() => expect(practice).toBeEnabled());
    fireEvent.click(practice);
    await waitFor(() => expect(document.querySelector('[data-home-lcp-title="true"]')).not.toBeInTheDocument());
    expect(await screen.findByText('TestSelectionMock')).toBeInTheDocument();
    expect(screen.queryByTestId('today-plan-strip')).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button',{name:/Inicio/i})[0]);
    expect(await screen.findByTestId('today-plan-strip')).toBeInTheDocument();
  });

  it('integrates GOLD in the same sidebar, keeps the selected module during practice, and requests confirmation before switching to ordinary tests',async()=>{
    goldAccessMock.mockResolvedValue(true);
    window.localStorage.setItem('quantia_curriculum','gv_adm_c1_2026');
    window.history.replaceState({},'','#gold-learning');
    try{
      render(<AuthenticatedAppShell session={createStudentSession()} assignedKeys={['gv_adm_c1_2026']}/>);
      const sidebar=screen.getByRole('complementary',{name:'Navegación principal'});
      const gold=await within(sidebar).findByRole('button',{name:'GOLD-LEARNING'});
      const test=within(sidebar).getByRole('button',{name:'Realizar test'});
      expect(gold).toHaveAttribute('aria-current','page');expect(test).not.toHaveAttribute('aria-current');
      expect(gold.querySelector('svg.lucide-route')).not.toBeNull();
      expect(gold.querySelector('svg.lucide-brain')).toBeNull();
      const mobileGold=within(screen.getByRole('navigation',{name:'Navegación inferior'})).getByRole('button',{name:'GOLD-LEARNING'});
      expect(mobileGold).toHaveAttribute('aria-current','page');
      expect(mobileGold.querySelector('svg.lucide-route')).not.toBeNull();
      expect(screen.queryByText('TestSelectionMock')).toBeNull();
      fireEvent.click(await screen.findByRole('button',{name:'Estudiar apartado de prueba'}));
      await screen.findByTestId('gold-focused-reader');
      expect(screen.getByRole('complementary',{name:'Navegación principal'})).toBe(sidebar);
      expect(window.location.hash).toBe('#gold-learning');
      fireEvent.click(await screen.findByRole('button',{name:'Comprobar apartado de prueba'}));
      await screen.findByText('TestInterfaceMock');
      expect(screen.getByRole('complementary',{name:'Navegación principal'})).toBe(sidebar);
      expect(gold).toHaveAttribute('aria-current','page');expect(test).not.toHaveAttribute('aria-current');
      fireEvent.click(gold);expect(screen.queryByRole('button',{name:'Descartar test de prueba'})).toBeNull();
      fireEvent.click(test);await screen.findByRole('button',{name:'Seguir en test de prueba'});
      fireEvent.click(screen.getByRole('button',{name:'Seguir en test de prueba'}));
      expect(screen.getByText('TestInterfaceMock')).toBeInTheDocument();
      fireEvent.click(test);fireEvent.click(await screen.findByRole('button',{name:'Descartar test de prueba'}));
      await screen.findByText('TestSelectionMock');expect(window.location.hash).toBe('');
      expect(test).toHaveAttribute('aria-current','page');expect(gold).not.toHaveAttribute('aria-current');
      fireEvent.click(gold);await screen.findByTestId('mock-gold-coach');expect(window.location.hash).toBe('#gold-learning');
    }finally{window.history.replaceState({},'','/');}
  });
  it('does not expose GOLD navigation or its coach for a denied account even on a direct link',async()=>{
    window.localStorage.setItem('quantia_curriculum','gv_adm_c1_2026');
    window.history.replaceState({},'','#gold-learning');
    try{
      render(<AuthenticatedAppShell session={createStudentSession()} assignedKeys={['gv_adm_c1_2026']}/>);
      await screen.findByText('GOLD-LEARNING no está disponible para esta cuenta.');
      const sidebar=screen.getByRole('complementary',{name:'Navegación principal'});
      expect(within(sidebar).queryByRole('button',{name:'GOLD-LEARNING'})).toBeNull();
      expect(screen.queryByTestId('mock-gold-coach')).toBeNull();
      fireEvent.click(within(sidebar).getByRole('button',{name:'Realizar test'}));
      await screen.findByText('TestSelectionMock');expect(window.location.hash).toBe('');
    }finally{window.history.replaceState({},'','/');}
  });

  it('no muestra el boton "Dashboard" en el sidebar', () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);

    expect(screen.getAllByText(/Realizar test/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Dashboard/i)).not.toBeInTheDocument();
  });
  it('keeps the same shared resources navigation mounted across catalogue and bank',async()=>{
    vi.mocked(fetchStudyTopicsAvailable).mockResolvedValue(true);
    vi.mocked(useStudyTopicsAvailable).mockReturnValue(true);
    render(<AuthenticatedAppShell session={createStudentSession()}/>);
    await screen.findByTestId('today-plan-strip');
    const sidebar=screen.getByRole('complementary',{name:'Navegación principal'});
    fireEvent.click(within(sidebar).getByRole('button',{name:'Estudio'}));
    const bar=await screen.findByTestId('shared-study-navigation');
    const nav=within(bar).getByRole('navigation',{name:'Secciones de estudio'});
    fireEvent.click(within(nav).getByRole('button',{name:'Temario'}));
    await screen.findByText('StudyTopicsLibraryMock');
    expect(within(nav).getByRole('button',{name:'Temario'})).toHaveAttribute('aria-current','page');
    fireEvent.click(within(nav).getByRole('button',{name:'Banco de preguntas'}));
    await screen.findByText('StudyQuestionBankMock');
    expect(screen.getByTestId('shared-study-navigation')).toBe(bar);
    expect(within(bar).getByRole('navigation',{name:'Secciones de estudio'})).toBe(nav);
    expect(within(nav).getByRole('button',{name:'Banco de preguntas'})).toHaveAttribute('aria-current','page');
    fireEvent.click(within(nav).getByRole('button',{name:'Temario'}));
    await screen.findByText('StudyTopicsLibraryMock');
    expect(screen.getByTestId('shared-study-navigation')).toBe(bar);
  });
  it('persists the selected sidebar width through navigation and a new authenticated mount', async()=>{
    const first=render(<AuthenticatedAppShell session={createStudentSession()}/>);
    const sidebar=screen.getByRole('complementary',{name:'Navegación principal'});
    expect(sidebar).toHaveAttribute('data-sidebar-mode','expanded');
    fireEvent.click(within(sidebar).getByRole('button',{name:'Reducir menú lateral'}));
    expect(sidebar).toHaveAttribute('data-sidebar-mode','compact');
    expect(within(sidebar).getByRole('button',{name:'Expandir menú lateral'})).toHaveAttribute('aria-expanded','false');
    expect(within(sidebar).getByRole('button',{name:/Cambiar oposición/})).toBeInTheDocument();
    await waitFor(()=>expect(within(within(sidebar).getByRole('button',{name:/Cambiar oposición/})).getByTestId('curriculum-switch-icon')).toBeInTheDocument());
    expect(within(sidebar).getByRole('button',{name:'Cerrar sesión'})).toBeInTheDocument();
    fireEvent.click(within(sidebar).getByRole('button',{name:'Realizar test'}));
    await screen.findByText('TestSelectionMock');
    expect(sidebar).toHaveAttribute('data-sidebar-mode','compact');
    fireEvent.click(within(sidebar).getByRole('button',{name:'Estadísticas'}));
    await screen.findByText('StatsDashboardMock');
    expect(sidebar).toHaveAttribute('data-sidebar-mode','compact');
    expect(window.localStorage.getItem('quantia.sidebar-mode.v1:user_1')).toBe('compact');
    first.unmount();
    render(<AuthenticatedAppShell session={createStudentSession()}/>);
    const restored=screen.getByRole('complementary',{name:'Navegación principal'});
    expect(restored).toHaveAttribute('data-sidebar-mode','compact');
    fireEvent.click(within(restored).getByRole('button',{name:'Expandir menú lateral'}));
    expect(restored).toHaveAttribute('data-sidebar-mode','expanded');
    expect(window.localStorage.getItem('quantia.sidebar-mode.v1:user_1')).toBe('expanded');
  });

  it('opens a direct manual route without first rendering test selection',async()=>{
    window.history.replaceState({},'','#temario/1/manual?ancla=T01-E01-R001');
    vi.mocked(fetchStudyTopicsAvailable).mockImplementation(()=>new Promise(()=>{}));
    try{
      render(<AuthenticatedAppShell session={createStudentSession()}/>);
      expect(screen.queryByText('TestSelectionMock')).toBeNull();
      expect(await screen.findByText('StudyTopicsLibraryMock')).toBeInTheDocument();
      expect(await within(screen.getByTestId('study-reader-host')).findByTestId('embedded-reader-mock')).toBeInTheDocument();
      const sidebar=screen.getByRole('complementary',{name:'Navegación principal'});
      const reader=within(screen.getByTestId('study-reader-host')).getByTestId('embedded-reader-mock');
      fireEvent.click(within(sidebar).getByRole('button',{name:'Reducir menú lateral'}));
      expect(sidebar).toHaveAttribute('data-sidebar-mode','compact');
      expect(within(screen.getByTestId('study-reader-host')).getByTestId('embedded-reader-mock')).toBe(reader);
      expect(window.location.hash).toContain('#temario/1/manual');
      fireEvent.click(within(sidebar).getByRole('button',{name:'Expandir menú lateral'}));
      expect(sidebar).toHaveAttribute('data-sidebar-mode','expanded');
      expect(within(screen.getByTestId('study-reader-host')).getByTestId('embedded-reader-mock')).toBe(reader);
      fireEvent.click(within(sidebar).getByRole('button',{name:'Inicio'}));
      expect(window.location.hash).toBe('');
      expect(screen.queryByTestId('embedded-reader-mock')).not.toBeInTheDocument();
      expect(screen.getByRole('complementary',{name:'Navegación principal'})).toBe(sidebar);
      expect(screen.queryByText('TestSelectionMock')).toBeNull();
    }finally{window.history.replaceState({},'','/');}
  });

  it('hidrata el bundle en segundo plano al arrancar en Inicio y muestra Racha diaria + TodayPlanStrip', async () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);

    expect(await screen.findByText(/Racha diaria/i)).toBeInTheDocument();
    expect(screen.getAllByText(/1 día/i).length).toBeGreaterThanOrEqual(1);

    const strip = await screen.findByTestId('today-plan-strip');
    expect(strip).toBeInTheDocument();
    expect(screen.getByText('Tu plan de hoy')).toBeInTheDocument();
    expect(screen.getByTestId('today-plan-streak')).toHaveTextContent('1 día');
  });

  it('lanza la sesión recomendada del Coach en 1 clic desde TodayPlanStrip', async () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);

    const strip = await screen.findByTestId('today-plan-strip');
    await waitFor(() => {
      expect(strip).toHaveAttribute('data-hydrated', 'true');
    });

    const ctaButton = screen.getByTestId('today-plan-start');
    const sidebar = screen.getByRole('complementary', {name:'Navegación principal'});
    await waitFor(() => expect(ctaButton).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Automático' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(ctaButton);

    expect(await screen.findByText('TestInterfaceMock')).toBeInTheDocument();
    expect(getRandomPracticeBatchMock).toHaveBeenCalled();
    expect(screen.getByRole('complementary', {name:'Navegación principal'})).toBe(sidebar);
    expect(within(sidebar).getByRole('button', {name:'Realizar test'})).toHaveAttribute('aria-current','page');
    fireEvent.click(within(sidebar).getByRole('button', {name:'Estadísticas'}));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name:'Seguir en test de prueba'}));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('TestInterfaceMock')).toBeInTheDocument();
    fireEvent.click(within(sidebar).getByRole('button', {name:'Estadísticas'}));
    fireEvent.click(screen.getByRole('button', {name:'Descartar test de prueba'}));
    expect(await screen.findByText('StatsDashboardMock')).toBeInTheDocument();
  });

  it('permite configurar la fecha de examen sin impedir la práctica sin fecha', async () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);
    expect(await screen.findByTestId('today-plan-strategy')).toHaveAttribute('data-horizon', 'undated');
    const dateButton = screen.getByRole('button', { name: 'Indicar fecha del examen' });
    await waitFor(() => expect(dateButton).toBeEnabled());
    fireEvent.click(dateButton);
    expect(await screen.findByTestId('settings-panel-mock')).toBeInTheDocument();
  });

  it('mantiene la explicación opcional y el inicio directo', async () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);
    const details = await screen.findByTestId('today-plan-details');
    expect(details).not.toHaveAttribute('open');
    expect(screen.getByText('¿Por qué este plan?')).toBeVisible();
    const start = screen.getByTestId('today-plan-start');
    await waitFor(() => expect(start).toBeEnabled());
    expect(start).toHaveTextContent('Empezar entrenamiento');
  });

  it('permite elegir 10 minutos y volver al plan automático', async () => {
    render(<AuthenticatedAppShell session={createStudentSession()} />);
    const tenMinutes = await screen.findByRole('button', { name: '10 min' });
    await waitFor(() => expect(tenMinutes).toBeEnabled());
    fireEvent.click(tenMinutes);
    expect(tenMinutes).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('today-plan-session-meta')).toHaveTextContent(/~10 min/);
    fireEvent.click(screen.getByRole('button', { name: 'Automático' }));
    expect(tenMinutes).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Automático' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('no vuelve a hidratar redundantemente al cambiar entre test-selection y settings y preserva penaltyRule', async () => {
    window.localStorage.setItem('quantia.penalty-rule.v1:user_1', 'third');

    render(<AuthenticatedAppShell session={createStudentSession()} />);

    await screen.findByTestId('today-plan-strip');
    await waitFor(() => {
      expect(loadDashboardPrimaryBundleMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Realizar test/i }));
    expect(await screen.findByText('TestSelectionMock')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Ajustes/i })[0]);
    expect(await screen.findByTestId('settings-panel-mock')).toHaveTextContent('SettingsPanelMock:third');

    fireEvent.click(screen.getByRole('button', { name: /Realizar test/i }));
    await screen.findByText('TestSelectionMock');

    expect(loadDashboardPrimaryBundleMock).toHaveBeenCalledTimes(1);
  });
});


describe('Original home syllabus presentation', () => {
  const values = { totalProgress: 12, commonProgress: 0, specificProgress: 12, weeklyQuestions: 20, accuracyRate: 80 };
  it('uses one real programme for C1 and preserves two official exam parts', () => {
    expect(isUnifiedSyllabusCurriculum('gv_adm_c1_2026')).toBe(true);
    expect(isUnifiedSyllabusCurriculum('gv-administrativo-c1-2026')).toBe(true);
    expect(isUnifiedSyllabusCurriculum('leyes_generales')).toBe(true);
    expect(isUnifiedSyllabusCurriculum('goi-teknikaria')).toBe(false);
    expect(isUnifiedSyllabusCurriculum('osakidetza_admin')).toBe(false);
    const view = render(<ProgressOverview curriculum="gv_adm_c1_2026" {...values} />);
    expect(screen.getByText('Temario trabajado')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Temario trabajado' })).toHaveAttribute('value', '12');
    expect(screen.queryByText('Parte común')).not.toBeInTheDocument();
    expect(screen.queryByText('Parte específica')).not.toBeInTheDocument();
    view.rerender(<ProgressOverview curriculum="osakidetza_admin" {...values} />);
    expect(screen.getByRole('progressbar', { name: 'Parte común' })).toHaveAttribute('value', '0');
    expect(screen.getByRole('progressbar', { name: 'Parte específica' })).toHaveAttribute('value', '12');
    expect(screen.queryByText('Temario trabajado')).not.toBeInTheDocument();
  });
  it('calculates total coverage from bank counts and distinguishes missing data from zero', () => {
    const bundle = {
      questionsCount: 100,
      weakCategories: [],
      practiceState: { recentSessions: [], learningDashboardV2: {
        totalQuestions: 100, seenQuestions: 12,
        topicBreakdown: [{ scope: 'specific', questionCount: 100, unseenCount: 88 }]
      } }
    } as unknown as DashboardBundle;
    const params = { locale: 'es' as const, weekdayLabels: ['D','L','M','X','J','V','S'], statsSurfaceCopy: { line1: '' }, t: (es: string) => es };
    expect(computeDashboardMetrics({ ...params, bundle })).toMatchObject({totalProgress: 12, commonProgress: null, specificProgress: 12});
    expect(computeDashboardMetrics({ ...params, bundle: { ...bundle, practiceState: { ...bundle.practiceState, learningDashboardV2: null } } })).toMatchObject({totalProgress: null, commonProgress: null, specificProgress: null});
  });
});


describe('Original navigation preloading', () => {
  it('respects data saving and slow connections', () => {
    expect(canPreloadStudentView(undefined, true)).toBe(true);
    expect(canPreloadStudentView({saveData: true}, false)).toBe(false);
    expect(canPreloadStudentView({effectiveType: 'slow-2g'}, false)).toBe(false);
    expect(canPreloadStudentView({effectiveType: '3g'}, true)).toBe(false);
    expect(canPreloadStudentView({effectiveType: '3g'}, false)).toBe(true);
    expect(canPreloadStudentView({effectiveType: '4g'}, true)).toBe(true);
  });
});


describe('Design 006 navigation continuity', () => {
  function Example() {
    const [query, setQuery] = useViewMemoryState('bank:query', '');
    return <input aria-label="Continuity query" value={query} onChange={(event) => setQuery(event.target.value)} />;
  }
  it('restores a filter only for the same authenticated memory and curriculum', () => {
    const memory = createViewMemory();
    const screenFor = (scope: string, store = memory) => <ViewMemoryContext.Provider value={{ memory: store, scope }}><Example key={scope}/></ViewMemoryContext.Provider>;
    const first = render(screenFor('c1'));
    fireEvent.change(screen.getByRole('textbox', {name:'Continuity query'}), {target:{value:'contratos'}});
    first.unmount();
    const second = render(screenFor('c1'));
    expect(screen.getByRole('textbox',{name:'Continuity query'})).toHaveValue('contratos');
    second.unmount();
    const third = render(screenFor('other'));
    expect(screen.getByRole('textbox',{name:'Continuity query'})).toHaveValue('');
    third.unmount();
    render(screenFor('c1', createViewMemory()));
    expect(screen.getByRole('textbox',{name:'Continuity query'})).toHaveValue('');
  });
  it('never applies general scroll restoration to timed exams or reader sessions', () => {
    expect(preservesScroll('study-bank')).toBe(true);
    expect(preservesScroll('study-topics')).toBe(true);
    expect(preservesScroll('stats')).toBe(true);
    expect(preservesScroll('test-active')).toBe(false);
    expect(preservesScroll('test-results')).toBe(false);
    expect(preservesScroll('test-selection')).toBe(false);
  });
});


describe('Release header presentation', () => {
  it('shows the active curriculum without reading or readiness labels', () => {
    const props = { currentView: 'dashboard' as const, isTestSelectionView: false, isStudyView: false, userEmail: 'student@example.com', username: 'Student', dataLoading: false, syncingSession: false, headerStatus: { dotClass: 'bg-emerald-500', readingLabel: 'Lectura clara', readinessLabel: 'Mucho por repasar' }, activeCurriculumLabel: 'Administrativo C1 Gobierno Vasco', onOpenSidebar: () => {}, t: (es: string) => es };
    const view = render(<ShellDesktopHeader {...props} />);
    expect(screen.getByText('Administrativo C1 Gobierno Vasco')).toBeInTheDocument();
    expect(screen.queryByText('Lectura clara')).not.toBeInTheDocument();
    expect(screen.queryByText('Mucho por repasar')).not.toBeInTheDocument();
    view.rerender(<ShellDesktopHeader {...props} syncingSession />);
    expect(screen.getByText('Sincronizando...')).toBeInTheDocument();
  });
});

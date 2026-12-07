import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import C1PersonalCoach from './C1PersonalCoach';
import { buildC1TodayPlan } from '../lib/c1PersonalCoach';
import { loadC1PersonalCoach } from '../lib/c1TrainingProgressApi';
import type { Question } from '../types';
import StatsDashboard from './StatsDashboard';
import { LocaleProvider } from '../lib/locale';
import type { DashboardBundle } from '../lib/quantiaApi';
import type { TestResult } from '../types';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 640, height: 260 }}>{children}</div>
    ),
  };
});

const buildBundle = (): DashboardBundle => ({
  identity: {
    user_id: 'u1',
    current_username: 'ana',
    is_admin: false,
    player_mode: 'advanced',
    previous_usernames: [],
  },
  practiceState: {
    recentSessions: [
      {
        id: 's1',
        mode: 'custom',
        title: 'Temas · Tema 1 · Constitución',
        startedAt: '2026-11-20T09:00:00.000Z',
        finishedAt: '2026-11-20T09:15:00.000Z',
        score: 17,
        total: 20,
      },
      {
        id: 's2',
        mode: 'custom',
        title: 'Desafío · Común + Específico',
        startedAt: '2026-11-21T09:00:00.000Z',
        finishedAt: '2026-11-21T09:30:00.000Z',
        score: 32,
        total: 50,
      },
      {
        id: 's3',
        mode: 'review',
        title: 'Corregir fallos',
        startedAt: '2026-11-21T11:00:00.000Z',
        finishedAt: '2026-11-21T11:10:00.000Z',
        score: 15,
        total: 20,
      },
    ],
    learningDashboard: null,
    learningDashboardV2: {
      totalQuestions: 200,
      seenQuestions: 130,
      coverageRate: 0.65,
      observedAccuracyRate: 0.71,
      observedAccuracyN: 90,
      observedAccuracyCiLow: 0.64,
      observedAccuracyCiHigh: 0.78,
      observedAccuracySampleOk: true,
      retentionSeenRate: 0.74,
      retentionSeenN: 50,
      retentionSeenConfidenceFlag: 'medium',
      unseenPriorRate: 0.25,
      examReadinessRate: 0.68,
      examReadinessCiLow: 0.62,
      examReadinessCiHigh: 0.74,
      examReadinessConfidenceFlag: 'medium',
      backlogOverdueCount: 12,
      fragileCount: 22,
      consolidatingCount: 34,
      solidCount: 44,
      masteredCount: 30,
      recommendedReviewCount: 12,
      recommendedNewCount: 8,
      recommendedTodayCount: 20,
      recommendedMode: 'standard',
      focusMessage: 'Refuerza los temas más flojos.',
      topicBreakdown: [
        {
          topicLabel: 'Tema 1 · Constitución',
          scope: 'common',
          attempts: 40,
          questionCount: 100,
          unseenCount: 20,
          fragileCount: 6,
          consolidatingCount: 18,
          solidCount: 30,
          masteredCount: 26,
          correctAttempts: 32,
          accuracyRate: 0.8,
        },
        {
          topicLabel: 'Tema 6 · Contratación',
          scope: 'specific',
          attempts: 50,
          questionCount: 100,
          unseenCount: 50,
          fragileCount: 16,
          consolidatingCount: 16,
          solidCount: 14,
          masteredCount: 4,
          correctAttempts: 28,
          accuracyRate: 0.56,
        },
      ],
    },
    examTarget: {
      userId: 'u1',
      curriculum: 'osakidetza_admin',
      examDate: '2026-12-30',
      dailyReviewCapacity: 30,
      dailyNewCapacity: 15,
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    pressureInsights: null,
    pressureInsightsV2: {
      learningAccuracy: 0.71,
      simulacroAccuracy: null,
      pressureGapRaw: null,
      learningSessionN: 3,
      simulacroSessionN: 0,
      learningQuestionN: 90,
      simulacroQuestionN: 0,
      avgSimulacroFatigue: null,
      overconfidenceRate: null,
      sampleOk: false,
      confidenceFlag: 'low',
      recommendedMode: null,
      pressureMessage: '',
    },
  },
  activitySessions: [],
  questionsCount: 200,
  weakCategories: [
    {
      category: 'Tema 6 · Contratación',
      attempts: 50,
      incorrectAttempts: 22,
      rawFailRate: 0.44,
      smoothedFailRate: 0.42,
      baselineFailRate: 0.25,
      excessRisk: 0.17,
      sampleOk: true,
      confidenceFlag: 'high',
    },
  ],
  questionBlocks: [
    {
      scope: 'common',
      start: 1,
      end: 10,
      questionCount: 10,
      attemptedQuestionCount: 8,
      views: 12,
      attempts: 10,
      correct: 8,
      incorrect: 2,
      accuracyRate: 0.8,
      questions: [
        {
          id: 'q1',
          number: 1,
          text: 'Pregunta constitucional',
          views: 3,
          attempts: 2,
          correct: 2,
          incorrect: 0,
          accuracyRate: 1,
        },
      ],
    },
  ],
  statsTelemetry: {
    topicEvolution: {
      'common:tema 1 · constitución': {
        topicKey: 'tema 1 · constitución',
        scope: 'common',
        attempts: 40,
        correct: 32,
        recentAccuracy: 85,
        priorAccuracy: 75,
        deltaPp: 10,
        checkpoints: [70, 74, 78, 85],
      },
    },
    errorRecovery: {
      totalFailed: 20,
      recovered: 12,
      recovering: 5,
      reincident: 3,
    },
    scopedDaily: {
      '2026-11-20': { common: { questions: 20, correct: 17 }, specific: { questions: 0, correct: 0 } },
      '2026-11-21': { common: { questions: 20, correct: 14 }, specific: { questions: 50, correct: 38 } },
    },
    behavior: {
      longSessionCount: 1,
      longSessionFirstHalfAcc: 76,
      longSessionSecondHalfAcc: 64,
      longSessionDropPp: -12,
      timedSampleCount: 40,
      avoidableErrorRate: 22,
      fastErrorRate: 14,
      changedToWrongRate: 8,
    },
  },
});

const results: TestResult[] = [
  { id: 's1', date: '2026-11-20', score: 17, total: 20, mode: 'custom', label: 'Temas' },
  { id: 's2', date: '2026-11-21', score: 32, total: 50, mode: 'custom', label: 'Desafío' },
  { id: 's3', date: '2026-11-21', score: 15, total: 20, mode: 'review', label: 'Corregir fallos' },
];

describe('StatsDashboard', () => {
  it('muestra C1 como un temario único y mantiene visibles sus temas', async () => {
    const user = userEvent.setup();
    render(<LocaleProvider locale="es"><StatsDashboard results={results} bundle={buildBundle()} curriculum="gv_adm_c1_2026" /></LocaleProvider>);
    expect(screen.queryByText('Común vs. Específico')).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Temario y bloques/i }));
    expect(screen.queryByRole('group', {name: /Filtrar temas por temario/i})).not.toBeInTheDocument();
    const group = screen.getByRole('button', { name: /Temario completo.*Ver temas/i });
    await user.click(group);
    expect(screen.getByRole('button', { name: /Tema 1 · Constitución/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tema 6 · Contratación/i })).toBeInTheDocument();
  });

  it('keeps a concise overview with actual priority topics and preserves the detailed analytics route',async()=>{
    const user=userEvent.setup(),practice=vi.fn();
    render(<LocaleProvider locale="es"><StatsDashboard results={results} bundle={buildBundle()} curriculum="osakidetza_admin" onPracticeTopic={practice}/></LocaleProvider>);
    const priorities=screen.getByRole('region',{name:'Temas que necesitan refuerzo'});
    await user.click(within(priorities).getByRole('button',{name:/Reforzar Tema 6/}));
    expect(practice).toHaveBeenCalledWith('Tema 6 · Contratación','specific');
    await user.click(within(priorities).getByRole('button',{name:'Ver todos en riesgo'}));
    expect(screen.getByRole('tab',{name:/Temario y bloques/})).toHaveAttribute('aria-selected','true');
    expect(screen.getByRole('button',{name:'En riesgo'})).toHaveAttribute('aria-pressed','true');
    expect(screen.getByRole('button',{name:/Tema 6 · Contratación/})).toBeInTheDocument();
    await user.click(screen.getByRole('tab',{name:/Evolución y hábitos/}));
    expect(screen.getByRole('heading',{name:'Evolución de acierto y volumen'})).toBeInTheDocument();
  });

  it('mantiene el desglose por temas comprimido inicialmente y permite desplegar temarios y temas', async () => {
    const user = userEvent.setup();
    const onPracticeTopic = vi.fn();

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={buildBundle()}
          curriculum="osakidetza_admin"
          onPracticeTopic={onPracticeTopic}
        />
      </LocaleProvider>,
    );

    // Pulso general visible en la pestaña por defecto (Resumen y Simulador)
    expect(screen.getAllByText('68%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/62% – 74%/)).toBeInTheDocument();

    // Pestaña Evolución y hábitos: transferencia, modalidades y recuperación de fallos
    await user.click(screen.getByRole('tab', { name: /Evolución y hábitos/i }));
    expect(screen.getByText(/En foco \(1 tema\) vs\. Mezclado \/ Largo/i)).toBeInTheDocument();
    expect(screen.getByText(/Temas \(en foco\)/i)).toBeInTheDocument();
    expect(screen.getByText('Desafío')).toBeInTheDocument();
    expect(screen.getByText(/85% con último intento correcto/i)).toBeInTheDocument();

    // Pestaña Temario y bloques: temas individuales comprimidos inicialmente
    await user.click(screen.getByRole('tab', { name: /Temario y bloques/i }));
    const topicsBreakdown = screen.getByTestId('topics-breakdown-section');
    expect(within(topicsBreakdown).queryByText('Tema 1 · Constitución')).not.toBeInTheDocument();
    expect(within(topicsBreakdown).queryByText('Tema 6 · Contratación')).not.toBeInTheDocument();
    expect(screen.queryByText('Pregunta constitucional')).not.toBeInTheDocument();

    // Desplegar el acordeón del Temario Común
    const expandCommonBtn = screen.getByRole('button', { name: /Temario Común.*Ver temas/i });
    expect(expandCommonBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(expandCommonBtn);
    expect(expandCommonBtn).toHaveAttribute('aria-expanded', 'true');

    // Ahora aparece la fila del tema (con su detalle aún comprimido)
    const topicRowBtn = screen.getByRole('button', { name: /Tema 1 · Constitución/i });
    expect(topicRowBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /Practicar tema/i })).not.toBeInTheDocument();

    // Al pulsar el tema se despliega el detalle y el CTA de práctica
    await user.click(topicRowBtn);
    expect(topicRowBtn).toHaveAttribute('aria-expanded', 'true');
    const practiceBtn = screen.getByRole('button', { name: /Practicar tema/i });
    await user.click(practiceBtn);
    expect(onPracticeTopic).toHaveBeenCalledWith('Tema 1 · Constitución', 'common');
  });

  it('permite abrir el mosaico de bloques y lanzar un repaso de bloque', async () => {
    const user = userEvent.setup();
    const onPracticeBlock = vi.fn();

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={buildBundle()}
          curriculum="osakidetza_admin"
          onPracticeBlock={onPracticeBlock}
        />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole('tab', { name: /Temario y bloques/i }));

    const blocksHeaderBtn = screen.getByRole('button', { name: /Mosaico de bloques de 10/i });
    expect(blocksHeaderBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(blocksHeaderBtn);
    expect(blocksHeaderBtn).toHaveAttribute('aria-expanded', 'true');

    expect(screen.getByText('Pregunta constitucional')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Repasar bloque/i }));
    expect(onPracticeBlock).toHaveBeenCalledWith(1, 10, 'common');
  });

  it('soporta localización en euskera', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider locale="eu">
        <StatsDashboard
          results={results}
          bundle={buildBundle()}
          curriculum="goi-teknikaria"
        />
      </LocaleProvider>,
    );

    expect(screen.getByText(/Egoera orokorra/i)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Gai-zerrenda eta blokeak/i }));
    expect(screen.getByText(/Zure gaien mapa osoa/i)).toBeInTheDocument();
  });

  it('usa el estado real de aciertos cuando learningV2 devuelve todo en frágiles', () => {
    const skewedBundle = buildBundle();
    skewedBundle.practiceState.learningDashboardV2!.fragileCount = 130;
    skewedBundle.practiceState.learningDashboardV2!.masteredCount = 0;
    skewedBundle.practiceState.learningDashboardV2!.solidCount = 0;
    skewedBundle.practiceState.learningDashboardV2!.consolidatingCount = 0;
    skewedBundle.statsTelemetry!.memorySummary = {
      mastered: 75,
      solid: 35,
      consolidating: 15,
      fragile: 5,
      unseen: 70,
      totalQuestions: 200,
    };

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={skewedBundle}
          curriculum="osakidetza_mantenimiento_instalaciones"
        />
      </LocaleProvider>,
    );

    expect(screen.getByText(/Dominadas \+ Sólidas: 110/i)).toBeInTheDocument();
    expect(screen.getByTitle('Dominadas: 75')).toBeInTheDocument();
    expect(screen.getByTitle('Frágiles: 5')).toBeInTheDocument();
  });

  it('hidrata telemetría secundaria de forma transparente sin banner intrusivo y muestra reintento ante error', async () => {
    const user = userEvent.setup();
    const onRetryTelemetry = vi.fn();
    const primaryOnlyBundle = buildBundle();
    primaryOnlyBundle.statsTelemetry = null;

    const { rerender } = render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={primaryOnlyBundle}
          curriculum="osakidetza_admin"
          hydrating
          telemetryError={null}
          onRetryTelemetry={onRetryTelemetry}
        />
      </LocaleProvider>,
    );

    expect(screen.queryByText(/Actualizando memoria del banco/i)).not.toBeInTheDocument();

    rerender(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={primaryOnlyBundle}
          curriculum="osakidetza_admin"
          hydrating={false}
          telemetryError="Timeout"
          onRetryTelemetry={onRetryTelemetry}
        />
      </LocaleProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/No se pudieron cargar todas las estadísticas/i);
    await user.click(screen.getByRole('button', { name: /Reintentar/i }));
    expect(onRetryTelemetry).toHaveBeenCalledTimes(1);
  });

  it('muestra onboarding guiado cuando el alumno no tiene actividad previa', async () => {
    const user = userEvent.setup();
    const onStartRecommended = vi.fn();

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={[]}
          bundle={null}
          curriculum="osakidetza_admin"
          onStartRecommended={onStartRecommended}
        />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { name: /Completa tu primer test para activar tus estadísticas/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Empezar mi primer test/i }));
    expect(onStartRecommended).toHaveBeenCalledTimes(1);
  });

  it('soporta pestañas ARIA, selector de teclado en Matriz, CTA de 1 clic en Leyes/Fallos/Mezclado y filtros accesibles', async () => {
    const user = userEvent.setup();
    const onPracticeLaw = vi.fn();
    const onPracticeReviewMistakes = vi.fn();
    const onPracticeMixed = vi.fn();

    const richBundle = buildBundle();
    richBundle.practiceState.learningDashboardV2!.lawBreakdown = [
      {
        lawId: 'law-39',
        ley_referencia: 'Ley 39/2015',
        shortTitle: 'Ley 39/2015 LPACAP',
        attempts: 25,
        questionCount: 40,
        consolidatedCount: 22,
        accuracyRate: 0.72,
        blocks: [{ blockId: 'b1', title: 'Título I', attempts: 10, accuracyRate: 0.8 }],
      },
    ];

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={richBundle}
          curriculum="osakidetza_admin"
          onPracticeLaw={onPracticeLaw}
          onPracticeReviewMistakes={onPracticeReviewMistakes}
          onPracticeMixed={onPracticeMixed}
        />
      </LocaleProvider>,
    );

    // Barras con role="progressbar" presentes en la pestaña Resumen y Simulador
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(4);

    // 1-click CTAs en Transferencia (gap -21 pts) y Recuperación de fallos (3 reincidentes) en Evolución y hábitos
    await user.click(screen.getByRole('tab', { name: /Evolución y hábitos/i }));
    await user.click(screen.getByRole('button', { name: /Hacer test mezclado/i }));
    expect(onPracticeMixed).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Repasar fallos/i }));
    expect(onPracticeReviewMistakes).toHaveBeenCalledTimes(1);

    // Grupos de filtros desambiguados, pestaña Matriz y Por leyes en Temario y bloques
    await user.click(screen.getByRole('tab', { name: /Temario y bloques/i }));
    expect(screen.getByRole('group', { name: /Filtrar temas por temario/i })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Filtrar temas por estado/i })).toBeInTheDocument();

    // Pestaña Matriz + selector accesible por teclado
    await user.click(screen.getByRole('tab', { name: /Matriz/i }));
    const matrixSelect = screen.getByLabelText(/Seleccionar tema en la matriz/i);
    expect(matrixSelect).toBeInTheDocument();

    // Pestaña Por leyes oculta filtros muertos de ámbito/estado y ofrece CTA de 1 clic
    await user.click(screen.getByRole('tab', { name: /Por leyes/i }));
    expect(screen.queryByRole('group', { name: /Filtrar temas por estado/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Practicar ley/i }));
    expect(onPracticeLaw).toHaveBeenCalledWith('Ley 39/2015');
  });

  it('permite simular nota neta con 0 / -0,25 / -0,33 y lanzar práctica 1-clic desde Priorizador ROI', async () => {
    const user = userEvent.setup();
    const onChangePenaltyRule = vi.fn();
    const onPracticeTopic = vi.fn();

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={buildBundle()}
          curriculum="osakidetza_admin"
          penaltyRule="none"
          onChangePenaltyRule={onChangePenaltyRule}
          onPracticeTopic={onPracticeTopic}
        />
      </LocaleProvider>,
    );

    const simulator = screen.getByRole('region', {
      name: /Simulador de nota neta y priorizador ROI/i,
    });
    // Base accuracy uses observedAccuracyPct (71%) instead of coverage-diluted readinessPct (68%)
    expect(within(simulator).getByText('7,10')).toBeInTheDocument();

    // Cambiar regla a -0,25: 71 - 29 * 0.25 = 63.75 -> 6,38 / 10
    const ruleGroup = within(simulator).getByRole('radiogroup', {
      name: /Regla de penalización del simulador/i,
    });
    await user.click(within(ruleGroup).getByRole('radio', { name: '-0,25' }));
    expect(onChangePenaltyRule).toHaveBeenCalledWith('quarter');
    expect(within(simulator).getByText('6,38')).toBeInTheDocument();

    // Cambiar regla a -0,33: 71 - 29 / 3 = 61.333... -> 6,13 / 10
    await user.click(within(ruleGroup).getByRole('radio', { name: '-0,33' }));
    expect(onChangePenaltyRule).toHaveBeenCalledWith('third');
    expect(within(simulator).getByText('6,13')).toBeInTheDocument();

    // Ajustar longitud de examen a 50 preguntas y % respondidas a 80%
    await user.click(within(simulator).getByRole('button', { name: '50' }));
    const answerRateSlider = within(simulator).getByLabelText(/Estrategia \(% respondidas\)/i);
    fireEvent.change(answerRateSlider, { target: { value: '80' } });
    // 50 * 0.8 = 40 answered -> 10 blanks
    expect(within(simulator).getByText('10')).toBeInTheDocument();

    // Priorizador ROI lista primero el tema de mayor retorno (Tema 6 · Contratación) y permite 1 clic
    const roiButtons = within(simulator).getAllByRole('button', { name: 'Practicar' });
    expect(roiButtons.length).toBeGreaterThanOrEqual(1);
    await user.click(roiButtons[0]);
    expect(onPracticeTopic).toHaveBeenCalledWith('Tema 6 · Contratación', 'specific');
  });

  it('usa fallback de lawBreakdown en el Priorizador ROI cuando no hay topicBreakdown', async () => {
    const user = userEvent.setup();
    const onPracticeLaw = vi.fn();
    const lawOnlyBundle = buildBundle();
    lawOnlyBundle.practiceState.learningDashboardV2!.topicBreakdown = [];
    lawOnlyBundle.practiceState.learningDashboardV2!.lawBreakdown = [
      {
        lawId: 'law-39',
        ley_referencia: 'Ley 39/2015',
        shortTitle: 'Ley 39/2015 LPACAP',
        attempts: 25,
        questionCount: 40,
        consolidatedCount: 10,
        correctAttempts: 14,
        accuracyRate: 0.56,
      },
    ];

    render(
      <LocaleProvider locale="es">
        <StatsDashboard
          results={results}
          bundle={lawOnlyBundle}
          curriculum="leyes-generales"
          penaltyRule="quarter"
          onPracticeLaw={onPracticeLaw}
        />
      </LocaleProvider>,
    );

    const simulator = screen.getByRole('region', {
      name: /Simulador de nota neta y priorizador ROI/i,
    });
    expect(within(simulator).getByText('Ley 39/2015')).toBeInTheDocument();
    await user.click(within(simulator).getByRole('button', { name: 'Practicar' }));
    expect(onPracticeLaw).toHaveBeenCalledWith('Ley 39/2015');
  });
});

describe('partial statistics and executable recommendations', () => {
  it('keeps missing performance separate from zero and offers manual practice instead of an empty session', async () => {
    const bundle = buildBundle();
    bundle.practiceState.learningDashboardV2 = null;
    bundle.statsTelemetry = null;
    const onStart = vi.fn(); const onChoose = vi.fn(); const user = userEvent.setup();
    render(<StatsDashboard results={results} bundle={bundle} curriculum="gv_adm_c1_2026" telemetryError="Timeout" onStartRecommended={onStart} onChoosePractice={onChoose} />);
    expect(screen.getByText('Datos parciales')).toBeInTheDocument();
    expect(screen.getByText('Sin estimación')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Preparación estimada' })).toBeNull();
    expect(screen.queryByText(/0 preg\./)).toBeNull();
    expect(screen.queryByText('Estás fallando más')).toBeNull();
    expect(screen.queryByRole('region', { name: /Simulador de nota neta y priorizador ROI/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Elegir práctica' }));
    expect(onChoose).toHaveBeenCalledOnce(); expect(onStart).not.toHaveBeenCalled();
  });
  it('preserves a real zero in the percentage and in the simulator', () => {
    const bundle = buildBundle();
    bundle.practiceState.learningDashboardV2!.examReadinessRate = 0;
    bundle.practiceState.learningDashboardV2!.observedAccuracyRate = 0;
    render(<StatsDashboard results={[]} bundle={bundle} curriculum="gv_adm_c1_2026" />);
    expect(screen.getByRole('progressbar', { name: 'Preparación estimada' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByLabelText('Acierto estimado')).toHaveValue('0');
  });
  it('uses the size of the executable plan instead of showing a zero-length recommendation', async () => {
    const bundle = buildBundle(); bundle.practiceState.learningDashboardV2!.recommendedTodayCount = 0;
    const onStart = vi.fn(); const user = userEvent.setup();
    render(<StatsDashboard results={results} bundle={bundle} curriculum="osakidetza_admin" onStartRecommended={onStart}
      executablePlan={{ source: 'coach', mode: 'review', primaryAction: 'review', questionCount: 7, syllabus: null, tone: 'build', confidence: 0.8, reasons: [] }} />);
    expect(screen.getByText(/7 preg\./)).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'Hoy te conviene' }).parentElement!.parentElement!.parentElement!;
    await user.click(within(card).getByRole('button'));
    expect(onStart).toHaveBeenCalledOnce();
  });
  it('does not present a failed initial load as a first day without history', async () => {
    const retry = vi.fn(); const user = userEvent.setup();
    render(<StatsDashboard results={[]} bundle={null} curriculum="osakidetza_admin" telemetryError="Timeout" onRetryTelemetry={retry} />);
    expect(screen.getByRole('heading', { name: 'Tus estadísticas no están disponibles' })).toBeInTheDocument();
    expect(screen.queryByText(/Completa tu primer test/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});



vi.mock('../lib/c1TrainingProgressApi', () => ({ loadC1PersonalCoach: vi.fn() }));

describe('C1 daily session', () => {
  it.each([false, true])('shows and launches the same session from both surfaces (review=%s)', async (review) => {
    const question: Question = { id: 'q1', number: 1, text: 'Pregunta', options: [], correctAnswer: 'a',
      explanation: '', syllabus: 'specific', category: null, questionScope: 'specific' };
    const plan = buildC1TodayPlan({
      questions: [question], minutes: 20, cases: [],
      concepts: [{ id: 'a', topicNumber: 1, title: 'Garantías', studyAnchor: 'anchor', questions: [question] }],
      activity: review ? [{ questionId: 'q1', sessionId: 's1', isCorrect: false,
        answeredAt: new Date(Date.now() - 86400000).toISOString() }] : [],
    });
    vi.mocked(loadC1PersonalCoach).mockResolvedValue(plan);
    const start = vi.fn(), study = vi.fn(), genericStart = vi.fn();
    const coach = <C1PersonalCoach userId="fixture" minutes={20} onMinutes={vi.fn()} disabled={false}
      examNear={false} onStart={start} onStudy={study} />;
    const view = render(coach);
    const title = review ? 'Tema 1 · Garantías' : 'Estudia y practica';
    await screen.findByRole('heading', { name: title });
    const summary = screen.getByText(review ? /te toca repasar/ : /Aún no has practicado/).textContent!;
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    view.unmount();
    render(<StatsDashboard results={review ? results : []} bundle={review ? buildBundle() : null}
      curriculum="gv_adm_c1_2026" recommendation={coach} onStartRecommended={genericStart} />);
    await screen.findByRole('heading', { name: title });
    expect(screen.getByText(summary)).toBeInTheDocument();
    expect(screen.queryByText('Hoy te conviene')).toBeNull();
    expect(screen.queryByText('Empezar mi primer test')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    if (review) {
      expect(summary).toContain('~1 min');
      expect(start.mock.calls).toEqual(Array(2).fill([[question], 'Coach · ' + title]));
    } else {
      expect(study.mock.calls).toEqual(Array(2).fill([1, 'anchor']));
    }
    expect(genericStart).not.toHaveBeenCalled();
  });
});

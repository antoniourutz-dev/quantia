import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { hasLegacyDraft, matchingLegacyDraft, clearSimulacroDraft } from '../../lib/simulacroDraft';
import { restoreAnswerPresentation } from '../../lib/answerPresentation';
import { attemptKey, canResumeAttempt, packLegacyChoice, questionDurationMs, readAttempt, writeAttempt, type SimulacroAttempt } from '../../lib/simulacroAttempt';
import { getQuestionSnapshotFromTables, type ExamQuestionPageCache } from '../../lib/quantia/questionQueries';
import { resolveFollowUpSession } from '../../lib/followUpSession';
import type { Session } from '@supabase/supabase-js';
import type { TestSelectionStateSnapshot } from '../../components/TestSelection';
import type { CustomPracticeConfig } from '../../domain/customPractice/customPracticeTypes';
import { createId } from '../../lib/id';
import type {GoldLaunch} from '../../lib/goldJourneyApi';
import {clearGoldPracticeDraft} from '../../lib/goldPracticeDraft';
import { filterPersistablePractice } from '../../lib/privatePractice';
import type { AppLocale } from '../../lib/locale';
import { getBalancedMixedPracticeBatch } from '../../lib/mixedPracticeBatch';
import {
  buildPracticeEmptyStateModel,
  resolveEmptyStateReason,
  type PracticeEmptyStateAction,
  type PracticeEmptyStateModel,
} from '../../lib/practiceEmptyState';
import {
  enqueuePracticeSessionForSync,
  getCustomPracticeBatch,
  getMostFailedPracticeBatch,
  getPracticeBatchByCategory,
  getPracticeQuestionsByIds,
  getQuestionsByNumberRange,
  getRandomPracticeBatch,
  getStudyData,
  getStudyQuestionsSlice,
  recordPracticeSessionInCloud,
  type DashboardBundle,
  type StudyQuestionData,
} from '../../lib/quantiaApi';
import type { DailySrsPlan } from '../../lib/srsEngine';
import type { MistakeReviewPeriod } from '../../lib/questionBlockStats';
import { captureClientException } from '../../lib/observability';
import { trackEffect } from '../../lib/telemetry';
import {
  formatSyllabusLabel,
  type ActivePracticeSession,
  type ExecutableSessionPlan,
  type FinishedTestPayload,
  type PracticeFilters,
  type PracticeMode,
  type Question,
  type SyllabusType,
  type TopicPracticeContext,
} from '../../types';
import type { ShellView as View, TestReturnTarget } from './shellTypes';

export type ActiveTestSupportState = {
  supportMode: { showMarks: boolean; showNotes: boolean };
  studyData: StudyQuestionData;
} | null;

export function usePracticeSessionHandlers(params: {
  penaltyRule: import('../../lib/netScore').PenaltyRuleId;
  session: Session;
  curriculum: string;
  locale: AppLocale;
  isSingleScopePracticeCurriculum: boolean;
  isLawSelectionCurriculum: boolean;
  hasManagementAccess: boolean;
  currentView: View;
  setCurrentView: Dispatch<SetStateAction<View>>;
  bundle: DashboardBundle | null;
  coachExecutablePlan: ExecutableSessionPlan | null;
  dailySrsPlan?: DailySrsPlan | null;
  weakCategoryName: string | null;
  activeSession: ActivePracticeSession | null;
  setActiveSession: Dispatch<SetStateAction<ActivePracticeSession | null>>;
  setActiveTestSupport: Dispatch<SetStateAction<ActiveTestSupportState>>;
  lastTestPayload: FinishedTestPayload | null;
  setLastTestPayload: Dispatch<SetStateAction<FinishedTestPayload | null>>;
  setActiveStudySession: Dispatch<SetStateAction<ActivePracticeSession | null>>;
  selectedSyllabus: SyllabusType | null;
  setSelectedSyllabus: Dispatch<SetStateAction<SyllabusType | null>>;
  selectedLawFilter: string | null;
  setSelectedLawFilter: Dispatch<SetStateAction<string | null>>;
  testSelectionStateRef: MutableRefObject<TestSelectionStateSnapshot | null>;
  testReturnTarget: TestReturnTarget | null;
  setTestReturnTarget: Dispatch<SetStateAction<TestReturnTarget | null>>;
  setDataError: Dispatch<SetStateAction<string | null>>;
  setPracticeEmptyState: Dispatch<SetStateAction<PracticeEmptyStateModel | null>>;
  setSyncingSession: Dispatch<SetStateAction<boolean>>;
  setGeneralLawBlockSelectionError: Dispatch<SetStateAction<string | null>>;
  activeGeneralLawPracticeFilters: PracticeFilters | null;
  refreshDashboardSilently: () => Promise<void>;
  mainScrollRef: MutableRefObject<HTMLElement | null>;
  t: (es: string, eu: string) => string;
}) {
  const {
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
    dailySrsPlan = null,
    weakCategoryName,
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
    setGeneralLawBlockSelectionError,
    activeGeneralLawPracticeFilters,
    refreshDashboardSilently,
    mainScrollRef,
    t,
  } = params;

  const launchSeqRef = useRef(0);
  const pendingTestLaunchRef = useRef<number | null>(null);
  const [launchPending, setLaunchPending] = useState(false);
  const submittedSessionIdsRef = useRef<Set<string>>(new Set());

  const key = attemptKey(session.user.id, curriculum);
  const [prepared, setPrepared] = useState<{ key: string; session: ActivePracticeSession; count: number;
    scope: SyllabusType | null; previous: string | null } | null>(null);
  const [simMessage, setSimMessage] = useState('');
  const [simLoading, setSimLoading] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const draft = currentView === 'test-selection' ? readAttempt(key) : null;
  const enterExam = useCallback((exam: ActivePracticeSession, scope: SyllabusType | null, previous: string | null) => {
    const startedAt = Date.now();
    const ids = exam.questions.map(q => q.id);
    const legacy = !previous ? matchingLegacyDraft(session.user.id, curriculum, ids) : null;
    const presentationSeed = legacy ? legacy.draft.answerOrderSeed ?? undefined : exam.id;
    const attempt: SimulacroAttempt = { id: exam.id, answerOrderSeed: presentationSeed ?? null,
      answerPresentation: restoreAnswerPresentation(exam.questions, presentationSeed, legacy?.draft.answerPresentation, Boolean(legacy)),
      startedAt, deadline: startedAt + ids.length * questionDurationMs,
      scope, penaltyRule, ids, choices: ids.map(() => null), index: 0, flags: [] };
    if (legacy) {
      attempt.deadline = legacy.draft.deadlineMs;
      attempt.startedAt = attempt.deadline - ids.length * questionDurationMs;
      attempt.index = legacy.draft.currentIndex;
      attempt.flags = legacy.draft.flaggedQuestionIds;
      attempt.choices = legacy.draft.answerDetails.map(packLegacyChoice);
    }
    if (!canResumeAttempt(attempt, exam.questions)) {
      setSimMessage(t('No se puede verificar la versión original de las preguntas. Tus respuestas guardadas se conservan; puedes iniciar un nuevo simulacro.', 'Ezin da galderen jatorrizko bertsioa egiaztatu. Gordetako erantzunak mantentzen dira.'));
      return;
    }
    try {
      if (!writeAttempt(key, attempt, previous)) {
        setSimMessage(t('El intento guardado ha cambiado. Comprueba cuál quieres continuar.', 'Gordetako saioa aldatu da.'));
        setPrepared(null);
        return;
      }
    } catch {
      setSimMessage(t('No se pudo guardar el intento. Comprueba el almacenamiento del navegador y vuelve a intentarlo.', 'Ezin izan da saioa gorde.'));
      return;
    }
    trackEffect({surface: 'test', curriculum, action: 'session_started',
      context: {mode: 'simulacro', syllabus: scope, count: ids.length}});
    if (legacy) clearSimulacroDraft(legacy.key);
    setPrepared(null);
    setReplacing(false);
    setSimMessage('');
    setActiveSession({...exam, startedAt: new Date(attempt.startedAt).toISOString(), simulacroAttempt: attempt});
    setCurrentView('test-active');
  }, [key, curriculum, penaltyRule, session.user.id, setActiveSession, setCurrentView, t]);

  useEffect(() => {
    launchSeqRef.current += 1;
    pendingTestLaunchRef.current = null;
    setLaunchPending(false);
    setPrepared(null);
    setReplacing(false);
    setSimLoading(false);
    setSimMessage('');
    return () => { launchSeqRef.current += 1; };
  }, [key]);

  useEffect(() => {
    if (currentView === 'test-selection') return;
    setPrepared(null);
    setReplacing(false);
    setSimMessage('');
    if (simLoading && pendingTestLaunchRef.current !== null) {
      ++launchSeqRef.current;
      pendingTestLaunchRef.current = null;
      setLaunchPending(false);
      setSimLoading(false);
    }
  }, [currentView, simLoading]);

  const captureTestReturnTarget = useCallback(() => {
    if (currentView === 'test-selection') {
      setTestReturnTarget({
        view: 'test-selection',
        selectionState: testSelectionStateRef.current,
        selectedSyllabus,
        selectedLawFilter,
      });
      return;
    }

    if (currentView === 'study-topics') {
      setTestReturnTarget({ view: 'study-topics', hash: window.location.hash });
      return;
    }

    if (currentView === 'test-results' && activeSession && lastTestPayload) {
      setTestReturnTarget({
        view: 'test-results',
        origin: testReturnTarget?.view === 'test-results' ? testReturnTarget.origin ?? null : testReturnTarget,
        session: activeSession,
        payload: lastTestPayload,
        selectedSyllabus,
        selectedLawFilter,
      });
      return;
    }

    setTestReturnTarget({ view: 'dashboard' });
  }, [
    activeSession,
    currentView,
    lastTestPayload,
    selectedLawFilter,
    selectedSyllabus,
    setTestReturnTarget,
    testReturnTarget,
    testSelectionStateRef,
  ]);

  const handleStartOfficialPractice = useCallback(
    (questions: Question[], title: string) => {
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
    },
    [setActiveSession, setActiveTestSupport, setCurrentView, setDataError, setPracticeEmptyState],
  );

  const handleStartChallenge = useCallback(
    (questions: Question[], title: string, topicPractice?: TopicPracticeContext, source:'manual'|'coach'='manual',gold?:GoldLaunch) => {
      if (!questions.length) return;
      if(gold){setTestReturnTarget({view:'dashboard'});setLastTestPayload(null);}
      else if (currentView !== 'test-results' || !topicPractice) captureTestReturnTarget();
      if (currentView === 'study-topics') {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
      setSelectedSyllabus(null);
      setSelectedLawFilter(null);
      setDataError(null);
      setPracticeEmptyState(null);
      setActiveTestSupport(null);
      setActiveSession({
        id: gold?.sessionId??createId(),
        goldJourneyId:gold?.journeyId,
        mode: 'custom',
        title,
        startedAt: gold?.startedAt??new Date().toISOString(),
        questions,
        topicPractice,
        batchNumber: 1,
        totalBatches: 1,
        batchStartIndex: null,
        nextStandardBatchStartIndex: null,
        source,
      });
      setCurrentView('test-active');
    },
    [
      captureTestReturnTarget,
      currentView,
      setTestReturnTarget,
      setLastTestPayload,
      setActiveSession,
      setActiveTestSupport,
      setCurrentView,
      setDataError,
      setPracticeEmptyState,
      setSelectedSyllabus,
      setSelectedLawFilter,
    ],
  );

  const resumeExam = async () => {
    const saved = readAttempt(key);
    if (!saved || pendingTestLaunchRef.current !== null) return;
    const seq = ++launchSeqRef.current;
    pendingTestLaunchRef.current = seq;
    setSimLoading(true);
    setSimMessage('');
    setPracticeEmptyState(null);
    captureTestReturnTarget();
    const timeout = window.setTimeout(() => {
      if (launchSeqRef.current !== seq) return;
      ++launchSeqRef.current;
      pendingTestLaunchRef.current = null;
      setSimLoading(false);
      setSimMessage(t('La recuperación está tardando demasiado. Puedes volver a continuar el intento.', 'Berreskurapena gehiegi luzatu da.'));
    }, 20000);
    try {
      const pool = await getQuestionSnapshotFromTables({curriculum, questionScope: saved.scope ?? 'all',
        questionIds: saved.ids, maxQuestions: 5000});
      if (launchSeqRef.current !== seq) return;
      const lookup = new Map(pool.map(q => [q.id, q]));
      const questions = saved.ids.flatMap(id => lookup.get(id) ?? []);
      if (questions.length !== saved.ids.length || readAttempt(key)?.id !== saved.id) {
        setSimMessage(t('No se puede recuperar el mismo bloque completo. El intento se conserva.', 'Ezin da galdera multzo osoa berreskuratu.'));
        return;
      }
      if (!canResumeAttempt(saved, questions)) {
        setSimMessage(t('La versión original de las preguntas no se puede verificar. Se conserva el intento sin recalcular la nota.', 'Ezin da galderen jatorrizko bertsioa egiaztatu. Saioa gordetzen da nota berriz kalkulatu gabe.'));
        return;
      }
      setActiveTestSupport(null);
      setSelectedSyllabus(saved.scope);
      setActiveSession({id: saved.id, title: t('Simulacro', 'Simulakroa'), mode: 'simulacro',
        startedAt: new Date(saved.startedAt).toISOString(), questions, simulacroAttempt: saved,
        batchNumber: 1, totalBatches: 1, batchStartIndex: null, nextStandardBatchStartIndex: null});
      setCurrentView('test-active');
    } catch {
      if (launchSeqRef.current === seq) setSimMessage(t('No se pudo recuperar el simulacro. Vuelve a pulsar Continuar.', 'Ezin izan da simulakroa berreskuratu.'));
    } finally {
      window.clearTimeout(timeout);
      if (pendingTestLaunchRef.current === seq) {
        pendingTestLaunchRef.current = null;
        setSimLoading(false);
      }
    }
  };

  const handleStartTest = useCallback(
    async (
      mode: PracticeMode,
      syllabus?: SyllabusType,
      count?: number,
      coachContext?: ActivePracticeSession['coach'] | null,
      mistakeReviewPeriod?: MistakeReviewPeriod,
    ) => {
      if (pendingTestLaunchRef.current !== null) return;
      if (mode === 'simulacro') setCurrentView('test-selection');
      const previous = mode === 'simulacro' ? readAttempt(key)?.id ?? null : null;
      if (previous && !replacing) {
        setSimMessage(t('Hay un simulacro guardado. Continúalo o elige Nuevo simulacro.', 'Gordetako simulakro bat dago.'));
        return;
      }
      setPrepared(null);
      setSimMessage('');
      setSimLoading(mode === 'simulacro');
      const examPages: ExamQuestionPageCache | undefined = mode === 'simulacro' ? new Map() : undefined;
      const launchSeq = ++launchSeqRef.current;
      pendingTestLaunchRef.current = launchSeq;
      setLaunchPending(true);
      const timeout = window.setTimeout(() => {
        if (pendingTestLaunchRef.current !== launchSeq) return;
        pendingTestLaunchRef.current = null;
        setLaunchPending(false);
        setSimLoading(false);
        if (launchSeqRef.current !== launchSeq) return;
        launchSeqRef.current += 1;
        setPracticeEmptyState(buildPracticeEmptyStateModel({
          locale,
          kind: 'error',
          request: { kind: 'test', mode, syllabus: syllabus ?? null, count: count ?? null },
          errorMessage: mode === 'simulacro' ? t('El simulacro sigue sin estar listo. Reintenta la preparación; el reloj todavía no ha comenzado.', 'Simulakroa ez dago prest. Saiatu berriro.') : t('La preparación está tardando demasiado. Inténtalo de nuevo.', 'Prestaketa gehiegi luzatu da. Saiatu berriro.'),
        }));
      }, mode === 'simulacro' ? 40000 : 20000);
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
              ? t('Test rápido', 'Test azkarra')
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
          if (launchSeq !== launchSeqRef.current) return;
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
                examPages,
              ),
          });
        } else if (mode === 'simulacro') {
          questions = await getRandomPracticeBatch(batchSize, curriculum, scope, null, 'simulacro', examPages);
        } else {
          questions = await getRandomPracticeBatch(batchSize, curriculum, scope);
        }

        if (launchSeq !== launchSeqRef.current) return;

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

        if (mode !== 'simulacro') trackEffect({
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

        if (mode === 'simulacro') {
          if (questions.length !== batchSize || previous) {
            setPrepared({key, session: activePracticeSession, count: batchSize, scope: syllabus ?? null, previous});
          } else {
            enterExam(activePracticeSession, syllabus ?? null, null);
          }
          return;
        }
        setActiveSession(activePracticeSession);
        setCurrentView('test-active');
      } catch (error) {
        if (launchSeq !== launchSeqRef.current) return;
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
          errorMessage: mode === 'simulacro'
            ? t('No se han podido cargar las preguntas del simulacro. Puedes reintentar sin iniciar el reloj.', 'Ezin izan dira simulakroko galderak kargatu.')
            : error instanceof Error ? error.message : null,
        });
        setPracticeEmptyState(model);
      } finally {
        window.clearTimeout(timeout);
        if (pendingTestLaunchRef.current === launchSeq) {
          pendingTestLaunchRef.current = null;
          setLaunchPending(false);
          setSimLoading(false);
        }
      }
    },
    [
      key, replacing, enterExam,
      bundle?.questionsCount,
      captureTestReturnTarget,
      curriculum,
      isSingleScopePracticeCurriculum,
      locale,
      setActiveSession,
      setActiveTestSupport,
      setCurrentView,
      setDataError,
      setPracticeEmptyState,
      setSelectedLawFilter,
      setSelectedSyllabus,
      t,
    ],
  );

  const handleStartLawTest = useCallback(
    async (law: string, count = 20, filters?: PracticeFilters | null) => {
      const normalizedLaw = law.trim();
      if (!normalizedLaw) {
        setDataError(
          t('Selecciona una ley para iniciar el test.', 'Hautatu lege bat testa hasteko.'),
        );
        return;
      }

      const launchSeq = ++launchSeqRef.current;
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
        if (launchSeq !== launchSeqRef.current) return;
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

        const nextSession: ActivePracticeSession = {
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

        setActiveSession(nextSession);
        setCurrentView('test-active');
      } catch (error) {
        if (launchSeq !== launchSeqRef.current) return;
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
    [
      bundle?.questionsCount,
      captureTestReturnTarget,
      curriculum,
      locale,
      setActiveSession,
      setActiveTestSupport,
      setCurrentView,
      setDataError,
      setGeneralLawBlockSelectionError,
      setPracticeEmptyState,
      setSelectedLawFilter,
      setSelectedSyllabus,
      t,
    ],
  );

  const handleStartCoachSession = useCallback(async (override?: { questionCount: number; srsPlan: DailySrsPlan | null }) => {
    const sessionSrsPlan = override ? override.srsPlan : dailySrsPlan;
    if (sessionSrsPlan && (sessionSrsPlan.dueQuestionIds.length > 0 || sessionSrsPlan.topRoiTopic)) {
      const launchSeq = ++launchSeqRef.current;
      captureTestReturnTarget();
      setSelectedSyllabus(null);
      setSelectedLawFilter(null);
      setDataError(null);
      setPracticeEmptyState(null);
      setActiveTestSupport(null);

      try {
        const expectedRemaining = Math.max(
          0,
          sessionSrsPlan.targetCount - Math.min(sessionSrsPlan.dueQuestionIds.length, sessionSrsPlan.srsDueTarget),
        );
        const topRoi = sessionSrsPlan.topRoiTopic;

        const dueQuestionsPromise =
          sessionSrsPlan.dueQuestionIds.length > 0
            ? getPracticeQuestionsByIds({
                curriculum,
                questionIds: sessionSrsPlan.dueQuestionIds,
                questionScope: 'all',
                limit: sessionSrsPlan.srsDueTarget,
              })
            : Promise.resolve<Question[]>([]);

        const prefetchedExtraPoolPromise =
          expectedRemaining > 0
            ? topRoi
              ? getCustomPracticeBatch({
                  curriculum,
                  limit: expectedRemaining + 8,
                  syllabus: topRoi.scope,
                  topicId: topRoi.label,
                  randomize: true,
                }).catch(() => [])
              : getRandomPracticeBatch(expectedRemaining + 8, curriculum, 'all').catch(() => [])
            : null;

        const [dueQuestions, prefetchedExtraPool] = await Promise.all([
          dueQuestionsPromise,
          prefetchedExtraPoolPromise ?? Promise.resolve<Question[]>([]),
        ]);
        if (launchSeq !== launchSeqRef.current) return;

        const seenIds = new Set<string>();
        const combined: Question[] = [];
        for (const question of dueQuestions) {
          if (seenIds.has(question.id)) continue;
          if (combined.length >= sessionSrsPlan.targetCount) break;
          seenIds.add(question.id);
          combined.push(question);
        }
        const reviewQuestionIds = combined.map((question) => question.id);
        const focusQuestionIds: string[] = [];
        const remaining = Math.max(0, sessionSrsPlan.targetCount - combined.length);

        if (remaining > 0) {
          const extraPool =
            prefetchedExtraPoolPromise !== null
              ? prefetchedExtraPool
              : topRoi
                ? await getCustomPracticeBatch({
                    curriculum,
                    limit: remaining + 8,
                    syllabus: topRoi.scope,
                    topicId: topRoi.label,
                    randomize: true,
                  }).catch(() => [])
                : await getRandomPracticeBatch(remaining + 8, curriculum, 'all').catch(() => []);
          if (launchSeq !== launchSeqRef.current) return;

          for (const question of extraPool) {
            if (combined.length >= sessionSrsPlan.targetCount) break;
            if (seenIds.has(question.id)) continue;
            seenIds.add(question.id);
            combined.push(question);
            if (topRoi) focusQuestionIds.push(question.id);
          }

          if (combined.length < sessionSrsPlan.targetCount) {
            const fallbackPool = await getRandomPracticeBatch(
              sessionSrsPlan.targetCount - combined.length + 6,
              curriculum,
              'all',
            ).catch(() => []);
            if (launchSeq !== launchSeqRef.current) return;
            for (const question of fallbackPool) {
              if (combined.length >= sessionSrsPlan.targetCount) break;
              if (seenIds.has(question.id)) continue;
              seenIds.add(question.id);
              combined.push(question);
            }
          }
        }

        if (launchSeq !== launchSeqRef.current) return;

        if (combined.length > 0) {
          trackEffect({
            surface: 'test',
            curriculum,
            action: 'session_started',
            context: {
              mode: 'review',
              source: 'srs_roi_plan',
              srsDueUsed: reviewQuestionIds.length,
              totalCount: combined.length,
              topRoiTopic: sessionSrsPlan.topRoiTopic?.label ?? null,
            },
          });

          const activePracticeSession: ActivePracticeSession = {
            id: createId(),
            mode: 'standard',
            title: sessionSrsPlan.sessionTitle,
            startedAt: new Date().toISOString(),
            questions: combined,
            batchNumber: 1,
            totalBatches: 1,
            batchStartIndex: null,
            nextStandardBatchStartIndex: null,
            source: 'coach',
            dailyPractice: { reviewQuestionIds, focusQuestionIds },
            coach: coachExecutablePlan
              ? {
                  primaryAction: coachExecutablePlan.primaryAction,
                  tone: coachExecutablePlan.tone,
                  confidence: coachExecutablePlan.confidence,
                  reasons: coachExecutablePlan.reasons,
                  dominantState: coachExecutablePlan.dominantState ?? null,
                }
              : null,
          };

          setActiveSession(activePracticeSession);
          setCurrentView('test-active');
          return;
        }
      } catch {
        if (launchSeq !== launchSeqRef.current) return;
        // Fall back to standard coach session if hybrid assembly fails
      }
    }

    if (!coachExecutablePlan) {
      await handleStartTest('standard', undefined, override?.questionCount ?? 20);
      return;
    }
    await handleStartTest(
      coachExecutablePlan.mode,
      coachExecutablePlan.syllabus ?? undefined,
      override?.questionCount ?? coachExecutablePlan.questionCount ?? undefined,
      {
        primaryAction: coachExecutablePlan.primaryAction,
        tone: coachExecutablePlan.tone,
        confidence: coachExecutablePlan.confidence,
        reasons: coachExecutablePlan.reasons,
        dominantState: coachExecutablePlan.dominantState ?? null,
      },
    );
  }, [
    captureTestReturnTarget,
    coachExecutablePlan,
    curriculum,
    dailySrsPlan,
    handleStartTest,
    setActiveSession,
    setActiveTestSupport,
    setCurrentView,
    setDataError,
    setPracticeEmptyState,
    setSelectedLawFilter,
    setSelectedSyllabus,
  ]);

  const handleRunFollowUp = useCallback(
    async (trigger: 'recommended' | 'clean' | 'errors') => {
      const action = resolveFollowUpSession({
        trigger,
        executablePlan: coachExecutablePlan,
        weakCategory: weakCategoryName,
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
    [coachExecutablePlan, handleStartTest, weakCategoryName],
  );

  const handleStartCustomTest = useCallback(
    async (customParams: { from: number; to: number; randomize: boolean; syllabus?: SyllabusType | null }) => {
      const launchSeq = ++launchSeqRef.current;
      captureTestReturnTarget();
      setSelectedSyllabus(null);
      setDataError(null);
      setPracticeEmptyState(null);
      setActiveTestSupport(null);
      try {
        const questions = await getQuestionsByNumberRange({
          curriculum,
          from: customParams.from,
          to: customParams.to,
          randomize: customParams.randomize,
          syllabus: customParams.syllabus ?? null,
        });
        if (launchSeq !== launchSeqRef.current) return;

        if (questions.length === 0) {
          const request = {
            kind: 'custom' as const,
            from: customParams.from,
            to: customParams.to,
            randomize: customParams.randomize,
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
            context: {
              reason: kind,
              from: customParams.from,
              to: customParams.to,
              randomize: customParams.randomize,
            },
          });
          return;
        }

        const nextSession: ActivePracticeSession = {
          id: createId(),
          mode: 'custom',
          title: t(
            `Test personalizado (${customParams.from}–${customParams.to})${customParams.randomize ? ' • aleatorio' : ''}`,
            `Test pertsonalizatua (${customParams.from}–${customParams.to})${customParams.randomize ? ' • ausazkoa' : ''}`,
          ),
          startedAt: new Date().toISOString(),
          questions,
          batchNumber: 1,
          totalBatches: 1,
          batchStartIndex: null,
          nextStandardBatchStartIndex: null,
        };

        setActiveSession(nextSession);
        setCurrentView('test-active');
      } catch (error) {
        if (launchSeq !== launchSeqRef.current) return;
        const request = {
          kind: 'custom' as const,
          from: customParams.from,
          to: customParams.to,
          randomize: customParams.randomize,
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
      locale,
      setActiveSession,
      setActiveTestSupport,
      setCurrentView,
      setDataError,
      setPracticeEmptyState,
      setSelectedSyllabus,
      t,
    ],
  );

  const handleStartCustomPractice = useCallback(
    async (config: CustomPracticeConfig) => {
      const launchSeq = ++launchSeqRef.current;
      captureTestReturnTarget();
      setDataError(null);
      setPracticeEmptyState(null);
      setSelectedLawFilter(null);
      setActiveTestSupport(null);

      const { buildExecutableSessionPlanFromCustomPractice } = await import('../../lib/customPracticePlan');
      if (launchSeq !== launchSeqRef.current) return;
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
        let questions =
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
                selection: config.selection,
              });
        if (launchSeq !== launchSeqRef.current) return;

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

        let mixedCaseTitle: string | null = null;
        if (config.practicalCaseId) {
          if (plan.curriculum !== 'gv_adm_c1_2026') throw new Error('El entrenamiento combinado solo está disponible para Administrativo C1.');
          const { getPracticalCases, startCaseQuestions } = await import('../../lib/practicalCases');
          const publishedCases = await getPracticalCases(plan.curriculum);
          const selectedCase = publishedCases.find(c => c.id === config.practicalCaseId);
          if (!selectedCase) throw new Error('El caso ya no está disponible. Selecciona otro.');
          const practical = await startCaseQuestions(plan.curriculum, [selectedCase]);
          if (launchSeq !== launchSeqRef.current) return;
          if (practical.some(q => questions.some(theory => theory.id === q.id))) throw new Error('No se ha podido separar la teoría del supuesto práctico.');
          questions = [...questions, ...practical];
          mixedCaseTitle = selectedCase.title;
        }

        if (plan.supportMode.showMarks || plan.supportMode.showNotes) {
          const studyData = await getStudyData(questions.map((q) => q.id));
          if (launchSeq !== launchSeqRef.current) return;
          setActiveTestSupport({ supportMode: plan.supportMode, studyData });
        }

        const topicLabel = plan.topicId ? ` · ${plan.topicId}` : '';
        const title = mixedCaseTitle ? `A tu medida · Teoría + ${mixedCaseTitle}` : t(`A tu medida${topicLabel}`, `Zure neurrira${topicLabel}`);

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
        if (launchSeq !== launchSeqRef.current) return;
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
    [
      bundle?.questionsCount,
      captureTestReturnTarget,
      locale,
      setActiveSession,
      setActiveTestSupport,
      setCurrentView,
      setDataError,
      setPracticeEmptyState,
      setSelectedLawFilter,
      setSelectedSyllabus,
      t,
    ],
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
    [
      handleStartCoachSession,
      handleStartCustomTest,
      handleStartLawTest,
      handleStartTest,
      hasManagementAccess,
      setCurrentView,
      setDataError,
      setPracticeEmptyState,
      setSelectedLawFilter,
      setSelectedSyllabus,
    ],
  );

  const handleFinishTest = useCallback(
    async (payload: FinishedTestPayload) => {
      if (!activeSession) return;
      if (submittedSessionIdsRef.current.has(activeSession.id)) return;
      submittedSessionIdsRef.current.add(activeSession.id);

      const {session:sessionSnapshot,answers:persistableAnswers}=filterPersistablePractice(activeSession,payload.answers);
      const curriculumSnapshot = curriculum;
      const userIdSnapshot = session.user.id;

      if (!sessionSnapshot.questions.length) {
        setLastTestPayload(payload);
        setCurrentView('test-results');
        setDataError(null);
        return;
      }
      // Enqueue synchronously so an immediate reload/tab close never loses the completed session.
      enqueuePracticeSessionForSync(
        sessionSnapshot,
        persistableAnswers,
        curriculumSnapshot,
        userIdSnapshot,
        payload.answerPresentation,
      );

      setSyncingSession(true);
      setLastTestPayload(payload);
      setCurrentView('test-results');
      setDataError(null);

      // Defer network sync to prioritize UI transition
      setTimeout(() => {
        void (async () => {
          try {
            trackEffect({
              surface: 'session_end',
              curriculum: curriculumSnapshot,
              action: 'session_completed',
              context: {
                mode: sessionSnapshot.mode,
                score: persistableAnswers.filter(answer=>answer.isCorrect).length,
                total: sessionSnapshot.questions.filter((question) => question.correctAnswer != null).length,
                finishedAt: new Date().toISOString(),
                coachPrimaryAction: sessionSnapshot.coach?.primaryAction ?? null,
              },
            });
            await recordPracticeSessionInCloud(
              sessionSnapshot,
              persistableAnswers,
              curriculumSnapshot,
              userIdSnapshot,
              payload.answerPresentation,
            );
            if(sessionSnapshot.goldJourneyId){
              if(persistableAnswers.length)clearGoldPracticeDraft(userIdSnapshot,sessionSnapshot.id);
              // The practice has been committed. Dashboard refresh is unrelated
              // to verifying GOLD evidence and must not block its continuation.
              void refreshDashboardSilently().catch(()=>{/* dashboard can refresh later */});
            }else await refreshDashboardSilently();
          } catch (error) {
            console.error('Session sync failed:', error);
            captureClientException(error, {
              surface: 'practice_session_sync',
              curriculum: curriculumSnapshot,
              mode: sessionSnapshot.mode,
            });
            setDataError(
              error instanceof Error
                ? error.message
                : t('No se ha podido sincronizar la sesión con kuantia.', 'Ezin izan da saioa kuantiarekin sinkronizatu.'),
            );
          } finally {
            setSyncingSession(false);
          }
        })();
      }, 0);
    },
    [
      activeSession,
      curriculum,
      refreshDashboardSilently,
      session.user.id,
      setCurrentView,
      setDataError,
      setLastTestPayload,
      setSyncingSession,
      t,
    ],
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
      setActiveTestSupport(null);
      setLastTestPayload(null);
      setCurrentView(testReturnTarget?.view === 'dashboard' ? 'dashboard' : hasManagementAccess ? 'dashboard' : 'test-selection');
      return;
    }

    if (testReturnTarget.view === 'study-topics') {
      setActiveSession(null);
      setActiveTestSupport(null);
      setLastTestPayload(null);
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + testReturnTarget.hash);
      setCurrentView('study-topics');
      return;
    }

    if (testReturnTarget.view === 'test-selection') {
      setSelectedSyllabus(testReturnTarget.selectedSyllabus);
      setSelectedLawFilter(testReturnTarget.selectedLawFilter);
      testSelectionStateRef.current = testReturnTarget.selectionState;
      setActiveSession(null);
      setLastTestPayload(null);
      setCurrentView('test-selection');
      return;
    }

    setSelectedSyllabus(testReturnTarget.selectedSyllabus);
    setSelectedLawFilter(testReturnTarget.selectedLawFilter);
    setActiveSession(testReturnTarget.session);
    setActiveTestSupport(null);
    setLastTestPayload(testReturnTarget.payload);
    setTestReturnTarget(testReturnTarget.origin ?? null);
    setCurrentView('test-results');
    resetScroll();
  }, [
    hasManagementAccess,
    mainScrollRef,
    setActiveSession,
    setActiveTestSupport,
    setCurrentView,
    setLastTestPayload,
    setSelectedLawFilter,
    setSelectedSyllabus,
    setTestReturnTarget,
    testReturnTarget,
    testSelectionStateRef,
  ]);

  const handleStartStudy = useCallback(
    async (studyParams: {
      mode?: string;
      scope: 'all' | SyllabusType;
      topic: string;
      count: number;
      range?: [number, number];
      resumeId?: string;
    }) => {
      const launchSeq = ++launchSeqRef.current;
      const { mode, scope, topic, count, range, resumeId } = studyParams;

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
        if (launchSeq !== launchSeqRef.current) return;
        if (filtered.length === 0) {
          throw new Error(t('No hay preguntas disponibles en ese rango numérico.', 'Ez dago galderarik tarte horretan.'));
        }
        selected = filtered;
      } else {
        const pool = await getStudyQuestionsSlice(500, 0, curriculum, filters);
        if (launchSeq !== launchSeqRef.current) return;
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
              'Une honetan ez dago galderarik eskuragarri gai-zerrenda/gai horretarako.',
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
        if (launchSeq !== launchSeqRef.current) return;
        const target = pool.find((q) => q.id === resumeId);
        if (target) {
          const others = selected.filter((q) => q.id !== resumeId);
          selected = [target, ...others.slice(0, count - 1)];
        }
      }

      if (launchSeq !== launchSeqRef.current) return;

      const studySession: ActivePracticeSession = {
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

      setActiveStudySession(studySession);
      setCurrentView('study-active');
    },
    [
      activeGeneralLawPracticeFilters,
      curriculum,
      isLawSelectionCurriculum,
      setActiveStudySession,
      setCurrentView,
      setGeneralLawBlockSelectionError,
      t,
    ],
  );

  return {
    simExam: { draft, legacy: !draft && currentView === 'test-selection' && hasLegacyDraft(session.user.id, curriculum), prepared: prepared?.key === key ? prepared : null, message: simMessage, loading: simLoading,
      replacing, resume: resumeExam, chooseNew: () => { setReplacing(true); setSimMessage(''); },
      cancel: () => { setPrepared(null); setReplacing(false); setSimMessage(''); },
      accept: () => { if (prepared?.key === key) enterExam(prepared.session, prepared.scope, prepared.previous); } },
    launchPending,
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
  };
}

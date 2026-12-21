import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  XCircle,
  BarChart3,
  RotateCcw,
  LayoutDashboard,
  Clock,
  Flag,
  Zap,
  Info,
  Loader2,
  Scale,
  TrendingUp,
} from 'lucide-react';
import type {
  ActivePracticeSession,
  FinishedTestPayload,
  PracticeMode,
  Question,
  SyllabusType,
} from '../types';
import { buildReviewSurfaceCopy } from '../lib/coachCopyV2';
import { useAppLocale } from '../lib/locale';
import { hasRecordedSource, presentSessionOptions } from '../lib/answerPresentation';
import { storeSessionCloseSummary } from '../lib/continuity';
import { trackDecision, trackEffect } from '../lib/telemetry';
import { buildSessionEndExperience } from '../lib/sessionEndExperience';
import { summarizeDailyPractice } from '../lib/dailyPracticeSummary';
import { getCurriculumCategoryGroupLabel } from '../lib/quantiaApi';
import HighlightableText from './HighlightableText';
import QuestionExplanation from './QuestionExplanation';
import GoldAiMistakeReview from './GoldAiMistakeReview';
import { isGoldAiBankQuestion } from '../lib/goldAiTutorApi';
import { useStudyAnnotations } from '../hooks/useStudyAnnotations';
import {
  createAnalysisLoadTrace,
  markAnalysisCtaVisible,
  markAnalysisHydrated,
  markAnalysisLevel1Ready,
  markAnalysisReviewVisible,
} from '../lib/analysisLoadMetrics';
import {
  calculateNetScore,
  DEFAULT_PENALTY_RULE,
  formatNetScore,
  PENALTY_RULES,
  type PenaltyRuleId,
} from '../lib/netScore';
import { findPublishedManualTopicNumber } from '../features/studyTopics/topicBridge';
import type { StudyTopicSummary } from '../features/studyTopics/types';
import { useViewMemoryState } from '../features/authenticatedShell/viewContinuity';

type ReviewFilter = 'all' | 'incorrect' | 'unanswered' | 'flagged';

import { Debrief, MistakeReason } from '../features/preparation/Debrief';
import type { PersonalPlan } from '../features/preparation/usePreparation';

interface PostTestStatsProps {
  personal?:PersonalPlan;
  onSchedule?:()=>void;
  payload: FinishedTestPayload;
  localOnly?: boolean;
  returnToStudy?: boolean;
  topicReview?: ReactNode;
  goldContinuation?: ReactNode;
  questions: Question[];
  sessionTitle?: string;
  onRecord?: () => void;
  onOpenHome?: () => void;
  onOpenPractice?: () => void;
  onStartMistakes?: (questions: Question[]) => void;
  backLabel?: string;
  mode: PracticeMode;
  curriculum: string;
  username?: string | null;
  coachContext?: ActivePracticeSession['coach'] | null;
  dailyPractice?: ActivePracticeSession['dailyPractice'];
  onStartNextSession?: (params: {
    mode: PracticeMode;
    questionCount: number | null;
    syllabus: SyllabusType | null;
  }) => void;
  onRestart: () => void;
  onGoBack: () => void;
  onGoHome: () => void;
  onOpenStudyTopic?: (topicNumber: number) => void;
  onOpenStats?: () => void;
  onOpenSettings?: () => void;
  syncingSession?: boolean;
  homeVariant?: 'dashboard' | 'test-selection';
  penaltyRule?: PenaltyRuleId;
  userId?: string | null;
  goldAiEnabled?: boolean;
  goldAiSessionId?: string;
}

export default function PostTestStats({
  payload,
  localOnly = false,
  returnToStudy = false,
  topicReview,
  goldContinuation,
  questions,
  sessionTitle,
  personal,
  onSchedule,
  onRecord,
  onOpenHome,
  onOpenPractice,
  onStartMistakes,
  backLabel,
  mode,
  curriculum,
  username,
  coachContext = null,
  dailyPractice,
  onStartNextSession,
  onRestart,
  onGoBack,
  onGoHome,
  onOpenStudyTopic,
  onOpenStats,
  onOpenSettings,
  syncingSession = false,
  homeVariant = 'dashboard',
  penaltyRule = DEFAULT_PENALTY_RULE,
  userId,
  goldAiEnabled = false,
  goldAiSessionId,
}: PostTestStatsProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const simpleC1=curriculum==='gv_adm_c1_2026'&&!isBasque;
  const { score, answers } = payload;
  const dailySummary = useMemo(() => summarizeDailyPractice(dailyPractice, questions, answers), [dailyPractice, questions, answers]);
  const scorableQuestions = useMemo(
    () => questions.filter((question) => question.correctAnswer != null),
    [questions],
  );
  const total = scorableQuestions.length;
  const answerMap = useMemo(() => new Map(answers.map((a) => [a.questionId, a])), [answers]);
  const missedQuestions = useMemo(() => scorableQuestions.filter(question => {
    const answer = answerMap.get(question.id);
    return answer?.selectedOption != null && answer.selectedOption !== question.correctAnswer;
  }), [answerMap, scorableQuestions]);
  const goldAiMistakes = useMemo(()=>questions.flatMap((question,index)=>{
    const answer=answerMap.get(question.id);
    return answer?.selectedOption!=null&&!answer.isCorrect&&question.correctAnswer!=null&&isGoldAiBankQuestion(question.id)&&Boolean(question.explanation?.trim())
      ?[{question,index,selected:answer.selectedOption}]:[];
  }),[questions,answerMap]);
  const flaggedSet = useMemo(
    () => new Set(payload.flaggedQuestionIds ?? []),
    [payload.flaggedQuestionIds],
  );
  const unansweredCount = useMemo(
    () =>
      scorableQuestions.filter((q) => {
        const a = answerMap.get(q.id);
        return !a || a.selectedOption == null;
      }).length,
    [answerMap, scorableQuestions],
  );
  const answeredCount = Math.max(0, total - unansweredCount);
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const incorrectCount = Math.max(0, total - score - unansweredCount);
  const failed = incorrectCount;
  const flaggedCount = useMemo(
    () => scorableQuestions.filter((q) => flaggedSet.has(q.id)).length,
    [flaggedSet, scorableQuestions],
  );
  const mostlyBlank = unansweredCount > 0 && unansweredCount > answeredCount;
  const hasPenalty = penaltyRule !== 'none';
  const penaltyMeta = PENALTY_RULES[penaltyRule];
  const netScore = useMemo(
    () =>
      calculateNetScore({
        correct: score,
        incorrect: incorrectCount,
        unanswered: unansweredCount,
        total,
        penaltyRule,
      }),
    [incorrectCount, penaltyRule, score, total, unansweredCount],
  );

  const answeredEntries = useMemo(
    () => answers.filter((a) => a.selectedOption != null),
    [answers],
  );
  const avgTimeMs = answeredEntries.length > 0
    ? answeredEntries.reduce((acc, curr) => acc + (curr.responseTimeMs ?? 0), 0) / answeredEntries.length
    : 0;
  const avgTimeSec = (avgTimeMs / 1000).toFixed(1);
  const analysisTrace = useMemo(() => createAnalysisLoadTrace(`${curriculum}:${mode}`), [curriculum, mode]);
  const [analysisHydrated, setAnalysisHydrated] = useState(true);
  const [showReview, setShowReview] = useViewMemoryState(`results:${goldAiSessionId ?? 'local'}:open`, false);
  const [reviewIndex, setReviewIndex] = useViewMemoryState(`results:${goldAiSessionId ?? 'local'}:index`, 0);
  const [showReviewExplanation, setShowReviewExplanation] = useState(false);

  const scorableQuestionIds = useMemo(
    () => scorableQuestions.map((q) => q.id),
    [scorableQuestions],
  );
  const {
    highlightsMap,
    notesMap,
    addHighlight,
    removeHighlight,
  } = useStudyAnnotations({
    questionIds: scorableQuestionIds,
    enabled: showReview,
    localOnly,
  });


  const sessionEnd = useMemo(
    () =>
      buildSessionEndExperience({
        locale,
        payload,
        questionsCount: total,
        mode,
        curriculum,
        username,
        coachContext,
      }),
    [coachContext, curriculum, locale, mode, payload, total, username],
  );

  const displayHeadline = mostlyBlank
    ? isBasque
      ? `Testa osatu gabe (${answeredCount}/${total} erantzunda)`
      : `Test parcial (${answeredCount} de ${total} contestadas)`
    : onRecord ? (failed ? 'Tienes respuestas para revisar' : unansweredCount ? 'Revisa las preguntas en blanco' : 'Bloque completado') : sessionEnd.headline;
  const displaySummary = mostlyBlank
    ? isBasque
      ? `Zuri utzitako ${unansweredCount} galderak ez dira huts gisa gordetzen. Orain berrikus ditzakezu hutsuneak antzemateko.`
      : `Las ${unansweredCount} preguntas en blanco no cuentan como fallo en tus estadísticas. Puedes revisarlas ahora para detectar lagunas.`
    : onRecord ? (failed ? 'Revisa la explicación de cada fallo y fíjate en qué detalle cambia la respuesta.'
      : unansweredCount ? 'Comprueba si te faltó tiempo o si había algún concepto que repasar.'
      : 'Has acertado todas las preguntas de este bloque. En otra sesión podrás comprobar qué recuerdas.')
      : sessionEnd.summary;

  const reviewCopy = buildReviewSurfaceCopy({
    locale,
    failedCount: failed,
    curriculum,
    username,
  });

  const lawData = useMemo(() => {
    if (!analysisHydrated) return [];

    const lawStats = scorableQuestions.reduce((acc, q) => {
      const law =
        getCurriculumCategoryGroupLabel(curriculum, q.category)?.trim() ||
        (q.category ?? '').trim() ||
        (isBasque ? 'Beste arauak' : 'Otras normas');
      if (!acc[law]) acc[law] = { total: 0, correct: 0, incorrect: 0, unanswered: 0 };
      acc[law].total += 1;
      const answer = answerMap.get(q.id) ?? null;
      if (!answer || answer.selectedOption == null) {
        acc[law].unanswered += 1;
      } else if (answer.isCorrect) {
        acc[law].correct += 1;
      } else {
        acc[law].incorrect += 1;
      }
      return acc;
    }, {} as Record<string, { total: number; correct: number; incorrect: number; unanswered: number }>);

    return Object.entries(lawStats)
      .map(([fullName, stats]) => {
        const lawNet = calculateNetScore({
          correct: stats.correct,
          incorrect: stats.incorrect,
          unanswered: stats.unanswered,
          total: stats.total,
          penaltyRule,
        });
        return {
          fullName,
          name: fullName.length > 36 ? `${fullName.substring(0, 33)}...` : fullName,
          accuracy: Math.round((stats.correct / Math.max(1, stats.total)) * 100),
          correct: stats.correct,
          incorrect: stats.incorrect,
          unanswered: stats.unanswered,
          total: stats.total,
          netScoreBase10: lawNet.scoreBase10,
        };
      })
      .sort((a, b) => b.total - a.total || b.accuracy - a.accuracy);
  }, [analysisHydrated, answerMap, curriculum, isBasque, penaltyRule, scorableQuestions]);

  const [showTopicBreakdown, setShowTopicBreakdown] = useViewMemoryState(`results:${goldAiSessionId ?? 'local'}:breakdown`, false);
  const [manualCatalog, setManualCatalog] = useState<StudyTopicSummary[] | null>(null);
  const needsManualLinks = Boolean(onOpenStudyTopic) && (showReview || showTopicBreakdown);
  useEffect(() => {
    if (!needsManualLinks || manualCatalog !== null) return;
    let cancelled = false;
    void import('../features/studyTopics/studyTopicsApi').then(({listStudyTopics}) => listStudyTopics(curriculum)).then((topics) => { if (!cancelled) setManualCatalog(topics); }).catch(() => { if (!cancelled) setManualCatalog([]); });
    return () => { cancelled = true; };
  }, [curriculum, needsManualLinks, manualCatalog]);
  const [topicBreakdownFilter, setTopicBreakdownFilter] = useState<'all' | 'weak' | 'strong'>('all');
  const [topicBreakdownSort, setTopicBreakdownSort] = useState<'weakest' | 'volume'>('weakest');

  const topicBreakdownSummary = useMemo(() => {
    let weak = 0;
    let mid = 0;
    let strong = 0;
    for (const law of lawData) {
      const isWeak = hasPenalty ? law.netScoreBase10 < 5 : law.accuracy < 60;
      const isStrong = hasPenalty ? law.netScoreBase10 >= 7 : law.accuracy >= 80;
      if (isWeak) weak += 1;
      else if (isStrong) strong += 1;
      else mid += 1;
    }
    return { weak, mid, strong };
  }, [hasPenalty, lawData]);

  const visibleLawData = useMemo(() => {
    const filtered = lawData.filter((law) => {
      if (topicBreakdownFilter === 'all') return true;
      const isWeak = hasPenalty ? law.netScoreBase10 < 5 : law.accuracy < 60;
      const isStrong = hasPenalty ? law.netScoreBase10 >= 7 : law.accuracy >= 80;
      return topicBreakdownFilter === 'weak' ? isWeak : isStrong;
    });

    return [...filtered].sort((a, b) => {
      if (topicBreakdownSort === 'volume') {
        return b.total - a.total || a.accuracy - b.accuracy;
      }
      if (hasPenalty && a.netScoreBase10 !== b.netScoreBase10) {
        return a.netScoreBase10 - b.netScoreBase10;
      }
      return a.accuracy - b.accuracy || b.incorrect - a.incorrect || b.total - a.total;
    });
  }, [hasPenalty, lawData, topicBreakdownFilter, topicBreakdownSort]);

  const [reviewFilter, setReviewFilter] = useViewMemoryState<ReviewFilter>(`results:${goldAiSessionId ?? 'local'}:filter`, 'all');

  const reviewItems = useMemo(() => {
    return scorableQuestions.map((q, index) => {
      const answer = answerMap.get(q.id) ?? null;
      const selected = answer?.selectedOption ?? null;
      const correct = q.correctAnswer;
      const isUnanswered = selected == null;
      const isCorrect = selected != null ? selected === correct : false;
      const isFlagged = flaggedSet.has(q.id);

      return {
        index: index + 1,
        id: q.id,
        rawCategory: q.category,
        topic:
          getCurriculumCategoryGroupLabel(curriculum, q.category) ??
          q.category ??
          (isBasque ? 'Orokorra' : 'General'),
        text: q.text,
        selected,
        correct,
        options: presentSessionOptions(q, payload.answerOrderSeed, payload.answerPresentation),
        historicalOrder: payload.answerPresentation?.provenance !== 'recorded' || !hasRecordedSource(q,payload.answerPresentation),
        explanation: q.explanation,
        question: q,
        isCorrect,
        isUnanswered,
        isFlagged,
      };
    });
  }, [answerMap, curriculum, flaggedSet, isBasque, scorableQuestions, payload.answerOrderSeed, payload.answerPresentation]);

  const reviewableCount = useMemo(
    () => reviewItems.filter((item) => !item.isCorrect || item.isUnanswered || item.isFlagged).length,
    [reviewItems],
  );

  const reviewFiltered = useMemo(() => {
    switch (reviewFilter) {
      case 'incorrect':
        return reviewItems.filter((item) => !item.isCorrect && !item.isUnanswered);
      case 'unanswered':
        return reviewItems.filter((item) => item.isUnanswered);
      case 'flagged':
        return reviewItems.filter((item) => item.isFlagged);
      case 'all':
      default:
        return reviewItems;
    }
  }, [reviewFilter, reviewItems]);
  const currentReviewItem = reviewFiltered[reviewIndex] ?? null;

  useEffect(() => {
    markAnalysisLevel1Ready(analysisTrace);
    markAnalysisCtaVisible(analysisTrace);
    if (localOnly) return;
    trackDecision({
      surface: 'session_end',
      curriculum,
      dominantState: sessionEnd.dominantState,
      primaryAction: coachContext?.primaryAction ?? null,
      tone: coachContext?.tone ?? null,
      visibleCta: sessionEnd.primaryCta,
      context: {
        mode,
        score,
        total,
        percentage,
        closeState: sessionEnd.dominantState,
        nextMoveKind: sessionEnd.nextMove.kind,
        nextMode: sessionEnd.nextMove.kind === 'start_session' ? sessionEnd.nextMove.mode : null,
      },
    });

    storeSessionCloseSummary({
      timestamp: new Date().toISOString(),
      curriculum,
      mode,
      dominantState: sessionEnd.dominantState,
      thesis: displayHeadline,
      nextCta: sessionEnd.primaryCta,
      score,
      total,
    });
  }, [localOnly, 
    analysisTrace,
    coachContext?.primaryAction,
    coachContext?.tone,
    curriculum,
    displayHeadline,
    mode,
    percentage,
    total,
    score,
    sessionEnd.dominantState,
    sessionEnd.primaryCta,
    sessionEnd.nextMove.kind,
    sessionEnd.nextMove.kind === 'start_session' ? sessionEnd.nextMove.mode : null,
  ]);

  useEffect(() => {
    if (!analysisHydrated) return;
    markAnalysisHydrated(analysisTrace);
  }, [analysisHydrated, analysisTrace]);

  useEffect(() => {
    if (!showReview) return;
    markAnalysisReviewVisible(analysisTrace);
  }, [analysisTrace, showReview]);

  // Both entry and filter handlers reset the index explicitly. Do not reset on
  // mount: returning from a verified manual must preserve the reviewed question.
  useEffect(() => {
    if (!showReview) return;
    const frame = requestAnimationFrame(() => document.getElementById('session-end-review')?.scrollIntoView?.({behavior: 'auto', block: 'start'}));
    return () => cancelAnimationFrame(frame);
  }, [showReview]);

  useEffect(() => {
    setShowReviewExplanation(false);
  }, [reviewIndex, reviewFilter, showReview]);

  const openMistakeReview = (preferredFilter?: ReviewFilter, requestedIndex=0) => {
    const nextFilter: ReviewFilter =
      preferredFilter ??
      (failed > 0
        ? 'incorrect'
        : flaggedCount > 0
          ? 'flagged'
          : unansweredCount > 0
            ? 'unanswered'
            : 'all');
    setReviewFilter(nextFilter);
    setAnalysisHydrated(true);
    setReviewIndex(requestedIndex);
    setShowReview(true);
    requestAnimationFrame(() => {
      document.getElementById('session-end-review')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    });
  };

  const shouldHideDuplicatePrimaryReviewCta =
    Boolean(topicReview) &&
    sessionEnd.nextMove.kind === 'start_session' &&
    sessionEnd.nextMove.mode === 'review';

  const reviewButtonLabel = (() => {
    if (failed > 0 && unansweredCount === 0 && flaggedCount === 0) {
      return isBasque
        ? `${failed} akatsak aztertu`
        : `Analizar ${failed} ${failed === 1 ? 'fallo' : 'fallos'}`;
    }
    if (failed === 0 && unansweredCount > 0 && flaggedCount === 0) {
      return isBasque
        ? `${unansweredCount} zuriak berrikusi`
        : `Revisar ${unansweredCount} en blanco`;
    }
    const parts: string[] = [];
    if (failed > 0) parts.push(isBasque ? `${failed} huts` : `${failed} ${failed === 1 ? 'fallo' : 'fallos'}`);
    if (unansweredCount > 0) parts.push(isBasque ? `${unansweredCount} zuri` : `${unansweredCount} en blanco`);
    if (flaggedCount > 0) parts.push(isBasque ? `${flaggedCount} zalantza` : `${flaggedCount} ${flaggedCount === 1 ? 'duda' : 'dudas'}`);
    return isBasque ? `Testa berrikusi (${parts.join(' · ')})` : `Revisar test (${parts.join(' · ')})`;
  })();

  const reviewTabs: Array<{ id: ReviewFilter; label: string; count: number; tone: string }> = [
    {
      id: 'all',
      label: isBasque ? 'Denak' : 'Todas',
      count: reviewItems.length,
      tone: 'border-indigo-600 bg-indigo-50 text-indigo-700',
    },
    ...(failed > 0
      ? [
          {
            id: 'incorrect' as const,
            label: isBasque ? 'Hutsak' : 'Fallos',
            count: failed,
            tone: 'border-rose-600 bg-rose-50 text-rose-700',
          },
        ]
      : []),
    ...(unansweredCount > 0
      ? [
          {
            id: 'unanswered' as const,
            label: isBasque ? 'Zuri' : 'En blanco',
            count: unansweredCount,
            tone: 'border-slate-600 bg-slate-100 text-slate-800',
          },
        ]
      : []),
    ...(flaggedCount > 0
      ? [
          {
            id: 'flagged' as const,
            label: isBasque ? 'Zalantzak' : 'Con duda',
            count: flaggedCount,
            tone: 'border-amber-600 bg-amber-50 text-amber-800',
          },
        ]
      : []),
  ];

  const resultDetails=<>
      <div className="q-panel q-section-pad flex flex-col overflow-hidden">
        {/* TOP ROW: Score Badge + Continuity */}
        {sessionTitle && <p className="mb-3 text-xs font-semibold leading-relaxed text-indigo-700 sm:text-sm" data-testid="results-session-title">{sessionTitle}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            {hasPenalty ? (
              <>
                <div className="flex flex-col items-center justify-center px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 min-w-[4.5rem]">
                  <span
                    className={`q-number-font text-xl leading-none font-semibold ${
                      netScore.scoreBase10 >= 7
                        ? 'text-emerald-600'
                        : netScore.scoreBase10 >= 5
                          ? 'text-amber-600'
                          : 'text-rose-600'
                    }`}
                  >
                    {formatNetScore(netScore.scoreBase10)}/10
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 leading-none">
                      {isBasque ? 'Nota garbia' : 'Nota neta'}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-black text-amber-800 tabular-nums leading-none">
                      {penaltyMeta.shortLabel}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-slate-600 leading-tight tabular-nums">
                    {percentage}% · {score}/{total} {isBasque ? 'zuzen' : 'aciertos'}
                  </div>
                  {netScore.rawNetPoints < 0 ? (
                    <div className="mt-0.5 text-[11px] font-semibold text-rose-600 tabular-nums">
                      {isBasque
                        ? `Benetako nota (0 mugarik gabe): ${formatNetScore(netScore.rawScoreBase10)}/10`
                        : `Nota real (sin suelo 0): ${formatNetScore(netScore.rawScoreBase10)}/10`}
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col items-center justify-center px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 min-w-[3.5rem]">
                  <span
                    className={`q-number-font text-xl leading-none font-semibold ${
                      percentage >= 70 ? 'text-emerald-600' : percentage >= 50 ? 'text-amber-600' : 'text-rose-600'
                    }`}
                  >
                    {percentage}%
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 leading-none">
                      {isBasque ? 'Emaitza' : 'Resultado'}
                    </span>
                    {onOpenSettings ? (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        {isBasque ? 'Zigorrik gabe · Doitu' : 'Sin penalización · Configurar'}
                      </button>
                    ) : null}
                  </div>
                  <div className="text-[13px] font-bold text-slate-600 leading-none tabular-nums">
                    {score}/{total} {isBasque ? 'zuzen' : 'aciertos'} · {formatNetScore(netScore.scoreBase10)}/10
                  </div>
                </div>
              </>
            )}
          </div>
          {!onRecord&&!goldContinuation&&sessionEnd.continuityLine ? (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 text-[11px] font-bold text-indigo-700">
              {sessionEnd.continuityLine}
            </div>
          ) : null}
        </div>

        <div className="mb-4 space-y-2">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
            {goldContinuation?'Resultado de este bloque':dailySummary.length > 0 && !mostlyBlank ? (isBasque ? 'Entrenamendua amaituta' : 'Entrenamiento finalizado') : displayHeadline}
          </h2>
          {dailySummary.length > 0 ? (
            <div data-testid="daily-practice-summary" className="space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {dailySummary.map((group) => (
                  <div key={group.kind} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-700">{group.kind === 'review' ? (isBasque ? 'Errepasoa' : 'Repaso') : group.kind === 'focus' ? (isBasque ? 'Sendotzea' : 'Refuerzo') : (isBasque ? 'Praktika' : 'Práctica')}</p>
                      <p className="text-[11px] text-slate-500">{group.answered}/{group.total} {isBasque ? 'erantzunda' : 'contestadas'}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-bold tabular-nums text-slate-900">{group.correct}/{group.total}</p>
                      <p className="text-[10px] text-slate-500">{isBasque ? 'zuzen' : 'aciertos'}</p>
                    </div>
                  </div>
                ))}
              </div>
              {dailySummary.some((group) => group.kind === 'review') ? (
                <p className="text-xs text-slate-500">{isBasque ? 'Gaurko errepasoaren emaitza; atxikipena aurrerago egiaztatuko da.' : 'Resultado del repaso de hoy; la retención se comprobará más adelante.'}</p>
              ) : null}
              {mostlyBlank ? <p className="text-xs text-slate-600">{displaySummary}</p> : null}
            </div>
          ) : !goldContinuation&&<p className="text-sm font-medium leading-relaxed text-slate-600">{displaySummary}</p>}
          {!onRecord&&!goldContinuation&&dailySummary.length === 0 && !mostlyBlank && sessionEnd.microReward ? (
            <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-2.5">
              <Zap size={16} className="mt-0.5 shrink-0 text-emerald-600" />
              <div className="text-xs leading-snug">
                <div className="font-black text-emerald-900">{sessionEnd.microReward.title}</div>
                <div className="font-medium text-emerald-700">{sessionEnd.microReward.detail}</div>
              </div>
            </div>
          ) : null}
        </div>

        {/* SINGLE METRICS STRIP (clickable shortcuts into review tabs) */}
        <div className="grid grid-cols-2 sm:flex sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 py-3 px-2 gap-y-3 mb-4">
          <div className="flex-1 flex flex-col items-center px-1">
            <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-500 mb-0.5">
              <CheckCircle2 size={12} /> {isBasque ? 'Zuzenak' : 'Aciertos'}
            </span>
            <span className="q-number-font text-lg font-semibold text-emerald-700">{score}</span>
          </div>
          <button
            type="button"
            disabled={failed === 0}
            onClick={() => openMistakeReview('incorrect')}
            className="flex-1 flex flex-col items-center px-1 rounded-lg transition hover:bg-white disabled:hover:bg-transparent"
          >
            <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-500 mb-0.5">
              <XCircle size={12} /> {isBasque ? 'Hutsak' : 'Fallos'}
            </span>
            <span className="q-number-font text-lg font-semibold text-rose-700">{failed}</span>
          </button>
          {unansweredCount > 0 ? (
            <button
              type="button"
              onClick={() => openMistakeReview('unanswered')}
              className="flex-1 flex flex-col items-center px-1 rounded-lg transition hover:bg-white"
            >
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 mb-0.5">
                {isBasque ? 'Zuri' : 'En blanco'}
              </span>
              <span className="q-number-font text-lg font-semibold text-slate-700">{unansweredCount}</span>
            </button>
          ) : null}
          {flaggedCount > 0 ? (
            <button
              type="button"
              onClick={() => openMistakeReview('flagged')}
              className="flex-1 flex flex-col items-center px-1 rounded-lg transition hover:bg-white"
            >
              <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-700 mb-0.5">
                <Flag size={11} /> {isBasque ? 'Zalantzak' : 'Dudas'}
              </span>
              <span className="text-[14px] font-black text-amber-700 tabular-nums">{flaggedCount}</span>
            </button>
          ) : null}
          <div className="flex-1 flex flex-col items-center px-1">
            <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-500 mb-0.5">
              <Clock size={12} /> {isBasque ? 'Seg/gal' : 'Seg/preg'}
            </span>
            <span className="q-number-font text-lg font-semibold text-slate-700">
              {answeredEntries.length > 0 ? `${avgTimeSec}s` : '—'}
            </span>
          </div>
        </div>

        {hasPenalty && (incorrectCount > 0 || unansweredCount > 0) ? (
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs font-semibold text-amber-950">
            <span className="inline-flex items-center gap-1.5 font-black text-amber-800">
              <Scale size={14} className="shrink-0" />
              {isBasque ? `Zigor-araua (${penaltyMeta.shortLabel}):` : `Penalización (${penaltyMeta.shortLabel}):`}
            </span>
            {incorrectCount > 0 ? (
              <span className="tabular-nums text-rose-700 font-bold">
                {isBasque
                  ? `-${formatNetScore(netScore.penaltyLostPoints)} pt (-${formatNetScore(netScore.penaltyLostBase10)}/10) ${incorrectCount} hutsegiteengatik`
                  : `-${formatNetScore(netScore.penaltyLostPoints)} pts (-${formatNetScore(netScore.penaltyLostBase10)}/10) por ${incorrectCount} ${incorrectCount === 1 ? 'fallo' : 'fallos'}`}
              </span>
            ) : null}
            {unansweredCount > 0 ? (
              <span className="tabular-nums text-slate-700 font-bold">
                {isBasque
                  ? `${unansweredCount} zuri zigorrik gabe (0 pt)`
                  : `${unansweredCount} en blanco sin penalización (0 pts)`}
              </span>
            ) : null}
          </div>
        ) : null}

        {personal&&!goldContinuation&&<Debrief locale={locale} exam={mode==='simulacro'} penalty={penaltyRule}
          inspect={index=>openMistakeReview('all',index)} schedule={localOnly||syncingSession?undefined:onSchedule}
          rows={reviewItems.map(item=>{
            const answer=answerMap.get(item.id);
            return {number:item.index,topic:item.topic,outcome:item.isUnanswered?'blank':item.isCorrect?'right':'wrong',
              flagged:item.isFlagged,changedFromCorrect:answer?.changedFromCorrect,time:answer?.responseTimeMs};
          })}/>}
        {/* ACTIONS: At most 1 primary next-practice action + 1 secondary review-this-test action */}
        {!goldContinuation&&<div className="space-y-3">
          {localOnly && <p role="status" className="text-xs text-slate-600">{isBasque ? 'Kanpoko galderen emaitzak saio honetan bakarrik ikusiko dituzu; Kuantiaren galderak estatistiketan gordetzen dira.' : 'Las preguntas externas se corrigen en esta sesión. Solo las preguntas de Kuantia se guardan en tus estadísticas; las notas y marcas de esta sesión son temporales.'}</p>}
          {onRecord&&!localOnly&&<button type="button" disabled={syncingSession} onClick={onRecord} className="q-panel w-full p-4 text-left text-sm text-slate-700 hover:border-teal-500">
            <strong className="block text-teal-800">Ver mi expediente →</strong>
            {failed?'Revisa los fallos de este bloque y comprueba qué temas necesitan refuerzo.':unansweredCount?'Revisa las preguntas en blanco antes de cambiar de tema.':'Consulta tu avance y los próximos repasos.'}
          </button>}
          {topicReview}
          {simpleC1?<button type="button" disabled={syncingSession} onClick={()=>{if(failed>0)openMistakeReview('incorrect');else if(unansweredCount>0)openMistakeReview('unanswered');else if(returnToStudy)onGoBack();else onGoHome();}} className="q-button q-button--primary flex w-full items-center justify-center gap-2 py-3 text-sm">{failed>0?'Revisar errores':unansweredCount>0?'Revisar sin responder':returnToStudy?'Volver al manual':'Volver a mi sesión'}</button>:!shouldHideDuplicatePrimaryReviewCta ? (() => {
            const waitingForReviewSync =
              syncingSession &&
              sessionEnd.nextMove.kind === 'start_session' &&
              sessionEnd.nextMove.mode === 'review';
            return (
              <button
                type="button"
                disabled={waitingForReviewSync}
                onClick={() => {
                  if (waitingForReviewSync) return;
                  trackEffect({
                    surface: 'session_end',
                    curriculum,
                    action: 'cta_clicked',
                    context: { cta: sessionEnd.primaryCta, mode, nextMoveKind: sessionEnd.nextMove.kind },
                  });
                  if (sessionEnd.nextMove.kind === 'review_on_page') {
                    openMistakeReview();
                    return;
                  }
                  if (sessionEnd.nextMove.kind === 'start_session' && onStartNextSession) {
                    onStartNextSession({
                      mode: sessionEnd.nextMove.mode,
                      questionCount: sessionEnd.nextMove.questionCount,
                      syllabus: sessionEnd.nextMove.syllabus,
                    });
                    return;
                  }
                  onRestart();
                }}
                className="q-button q-button--primary flex w-full items-center justify-center gap-2 py-3 text-sm disabled:cursor-wait"
              >
                {waitingForReviewSync ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    {isBasque ? 'Saioa gordetzen...' : 'Guardando sesión...'}
                  </>
                ) : (
                  <>
                    {sessionEnd.nextMove.kind === 'review_on_page' ? <RotateCcw size={18} /> : null}
                    {sessionEnd.primaryCta}
                  </>
                )}
              </button>
            );
          })() : null}
          {!simpleC1&&reviewableCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                trackEffect({
                  surface: 'session_end',
                  curriculum,
                  action: 'cta_clicked',
                  context: { cta: 'analyze_mistakes', mode, failedCount: failed },
                });
                openMistakeReview();
              }}
              className="q-button q-button--secondary flex w-full items-center justify-center gap-2 py-3 text-sm"
            >
              <XCircle size={18} className="text-rose-600" />
              {reviewButtonLabel}
            </button>
          ) : null}
        </div>}
      </div>

      {/* Collapsible visual breakdown (hidden by default to keep long tests clean) */}
      {analysisHydrated && lawData.length >= 2 ? (
        <div className="q-panel overflow-hidden">
          <button
            type="button"
            aria-expanded={showTopicBreakdown}
            aria-controls="post-test-topic-breakdown"
            onClick={() => setShowTopicBreakdown((prev) => !prev)}
            className="flex w-full flex-wrap items-center justify-between gap-3 p-5 text-left transition-colors hover:bg-slate-50/70 sm:px-7 sm:py-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <BarChart3 size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-black text-slate-900 tracking-tight sm:text-lg">
                    {isBasque ? 'Gaika / Legez lege' : 'Por tema / ley'}
                  </h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-black text-slate-600 tabular-nums">
                    {lawData.length} {isBasque ? 'gai' : 'temas'}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  {topicBreakdownSummary.weak > 0 ? (
                    <span className="inline-flex items-center gap-1 text-rose-700">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      {topicBreakdownSummary.weak} {isBasque ? 'indartzeko' : 'a reforzar'}
                    </span>
                  ) : null}
                  {topicBreakdownSummary.mid > 0 ? (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      {topicBreakdownSummary.mid} {isBasque ? 'bidean' : 'en progreso'}
                    </span>
                  ) : null}
                  {topicBreakdownSummary.strong > 0 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {topicBreakdownSummary.strong} {goldContinuation?'con más aciertos':isBasque ? 'menderatuta' : 'dominados'}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-700 shadow-xs">
              {showTopicBreakdown
                ? isBasque
                  ? 'Ezkutatu'
                  : 'Ocultar'
                : isBasque
                  ? 'Ikusi banaketa'
                  : 'Ver desglose'}
              <ChevronDown
                size={15}
                className={`transition-transform duration-200 ${showTopicBreakdown ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {showTopicBreakdown ? (
            <div
              id="post-test-topic-breakdown"
              className="border-t border-slate-100 bg-slate-50/50 p-4 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1"
                  role="group"
                  aria-label={isBasque ? 'Iragazi gaiak' : 'Filtrar temas'}
                >
                  {(
                    [
                      {
                        id: 'all',
                        label: isBasque ? `Denak (${lawData.length})` : `Todos (${lawData.length})`,
                      },
                      {
                        id: 'weak',
                        label: isBasque
                          ? `Indartzeko (${topicBreakdownSummary.weak})`
                          : `A reforzar (${topicBreakdownSummary.weak})`,
                      },
                      {
                        id: 'strong',
                        label: isBasque
                          ? `Menderatuak (${topicBreakdownSummary.strong})`
                          : `${goldContinuation?'Con más aciertos':'Dominados'} (${topicBreakdownSummary.strong})`,
                      },
                    ] as Array<{ id: 'all' | 'weak' | 'strong'; label: string }>
                  ).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={topicBreakdownFilter === option.id}
                      onClick={() => setTopicBreakdownFilter(option.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-black transition ${
                        topicBreakdownFilter === option.id
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    aria-pressed={topicBreakdownSort === 'weakest'}
                    onClick={() => setTopicBreakdownSort('weakest')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                      topicBreakdownSort === 'weakest'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {isBasque ? 'Okerrenak lehenik' : 'Peor primero'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={topicBreakdownSort === 'volume'}
                    onClick={() => setTopicBreakdownSort('volume')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                      topicBreakdownSort === 'volume'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {isBasque ? 'Galdera gehien' : 'Más preguntas'}
                  </button>
                </div>
              </div>

              {visibleLawData.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-xs font-bold text-slate-500">
                  {isBasque
                    ? 'Ez dago iragazki honekin bat datorren gairik.'
                    : 'No hay temas en esta categoría.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visibleLawData.map((law) => {
                    const isWeak = hasPenalty ? law.netScoreBase10 < 5 : law.accuracy < 60;
                    const isStrong = hasPenalty ? law.netScoreBase10 >= 7 : law.accuracy >= 80;
                    const correctPct = (law.correct / Math.max(1, law.total)) * 100;
                    const incorrectPct = (law.incorrect / Math.max(1, law.total)) * 100;
                    const unansweredPct = (law.unanswered / Math.max(1, law.total)) * 100;

                    const accentClass = isStrong
                      ? 'border-l-emerald-500'
                      : isWeak
                        ? 'border-l-rose-500'
                        : 'border-l-amber-400';

                    const pctTextClass = isStrong
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      : isWeak
                        ? 'text-rose-700 bg-rose-50 border-rose-200'
                        : 'text-amber-700 bg-amber-50 border-amber-200';

                    return (
                      <div
                        key={law.fullName}
                        className={`rounded-2xl border border-slate-200/80 border-l-4 ${accentClass} bg-white p-4 shadow-2xs transition hover:shadow-sm space-y-3`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="line-clamp-2 text-xs sm:text-sm font-black leading-snug text-slate-800">
                              {law.fullName}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded-lg border px-2 py-0.5 text-xs font-black tabular-nums ${pctTextClass}`}
                            >
                              {law.accuracy}%
                            </span>
                            {hasPenalty ? (
                              <span
                                className={`rounded-lg border px-2 py-0.5 text-xs font-black tabular-nums ${
                                  law.netScoreBase10 >= 7
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : law.netScoreBase10 >= 5
                                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                                      : 'border-rose-200 bg-rose-50 text-rose-700'
                                }`}
                              >
                                {formatNetScore(law.netScoreBase10)}/10
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Segmented bar: correct / incorrect / blank */}
                        <div
                          className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100"
                          aria-hidden="true"
                        >
                          {correctPct > 0 ? (
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{ width: `${correctPct}%` }}
                            />
                          ) : null}
                          {incorrectPct > 0 ? (
                            <div
                              className="h-full bg-rose-500 transition-all"
                              style={{ width: `${incorrectPct}%` }}
                            />
                          ) : null}
                          {unansweredPct > 0 ? (
                            <div
                              className="h-full bg-slate-300 transition-all"
                              style={{ width: `${unansweredPct}%` }}
                            />
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-emerald-700">
                              {law.correct} {isBasque ? 'zuzen' : law.correct === 1 ? 'acierto' : 'aciertos'}
                            </span>
                            {law.incorrect > 0 ? (
                              <span className="text-rose-600">
                                {law.incorrect} {isBasque ? 'huts' : law.incorrect === 1 ? 'fallo' : 'fallos'}
                              </span>
                            ) : null}
                            {law.unanswered > 0 ? (
                              <span className="text-slate-500">
                                {law.unanswered} {isBasque ? 'zuri' : 'en blanco'}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => {
                              const topicNumber = onOpenStudyTopic && manualCatalog ? findPublishedManualTopicNumber(manualCatalog, law.fullName) : null;
                              if (!topicNumber || !onOpenStudyTopic) return null;
                              return (
                                <button
                                  type="button"
                                  data-testid={`post-test-open-topic-${topicNumber}`}
                                  onClick={() => onOpenStudyTopic(topicNumber)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-black text-indigo-700 transition hover:bg-indigo-100"
                                >
                                  {isBasque ? 'Ikusi gai-zerrendan' : 'Ver en temario'}
                                </button>
                              );
                            })()}
                            <span className="text-slate-500">
                              {law.correct}/{law.total}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

  </>;

  return (
    <div className="q-content-width space-y-4 pb-10 sm:space-y-5">
      {goldAiEnabled && curriculum==='gv_adm_c1_2026' && !isBasque && !localOnly && mode!=='simulacro' && userId && goldAiSessionId && goldAiMistakes.length>0 &&
        <GoldAiMistakeReview key={userId+':'+goldAiSessionId} userId={userId} sessionId={goldAiSessionId} mistakes={goldAiMistakes} syncing={syncingSession} answerOrderSeed={payload.answerOrderSeed} answerPresentation={payload.answerPresentation}/>}
      {goldContinuation ? <>
        {goldContinuation}
        <nav aria-label="Opciones del bloque de aprendizaje" className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          {total>0&&<button type="button" aria-expanded={showReview} aria-controls="session-end-review" onClick={()=>showReview?setShowReview(false):openMistakeReview()} className="min-h-11 rounded-lg px-2 py-2 font-semibold hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">{showReview?'Cerrar revisión':goldAiEnabled&&failed>0?'Revisar errores':'Revisar respuestas'}</button>}
          <button type="button" onClick={onGoHome} className="min-h-11 rounded-lg px-2 py-2 font-semibold hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">Volver a mi sesión</button>
        </nav>
        <details className="rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-semibold text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">Ver resultado del bloque</summary>
          <div className="space-y-4 border-t border-slate-100 p-3 sm:p-4">
            {resultDetails}
            {onOpenStats&&<button type="button" onClick={onOpenStats} className="min-h-11 rounded-lg px-2 py-2 text-sm font-semibold text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">Ver mis estadísticas</button>}
          </div>
        </details>
      </> : resultDetails}

      {showReview ? (
        <div id="session-end-review" className="q-panel q-card-pad space-y-4 sm:space-y-5">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 tracking-tight sm:text-xl">
                {isBasque ? 'Orain zer berrikusi komeni den' : 'Revisión de preguntas'}
              </h3>
              <p className="text-slate-500 font-medium mt-1">
                {reviewCopy.line2 ?? reviewCopy.line1}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={isBasque ? 'Berrikuspen iragazkiak' : 'Filtros de revisión'}>
              {reviewTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === tab.id}
                  onClick={() => {
                    setReviewFilter(tab.id);
                    setReviewIndex(0);
                  }}
                  className={`q-choice px-3 py-2 rounded-xl border font-semibold text-xs transition-colors ${
                    reviewFilter === tab.id
                      ? tab.tone
                      : 'border-slate-100 bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {reviewFiltered.slice(reviewIndex, reviewIndex + 1).map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-5">
                <div className="flex items-start justify-between gap-6">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-white border border-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest">
                        #{item.index}
                      </span>
                      <span className="px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-widest">
                        {item.topic}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-lg border text-[10px] font-black uppercase tracking-widest ${
                          item.isCorrect
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                            : item.isUnanswered
                              ? 'bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-rose-50 border-rose-100 text-rose-700'
                        }`}
                      >
                        {item.isCorrect
                          ? isBasque
                            ? 'ZUZEN'
                            : 'ACIERTO'
                          : item.isUnanswered
                            ? isBasque
                              ? 'ZURI'
                              : 'EN BLANCO'
                            : isBasque
                              ? 'HUTS'
                              : 'FALLO'}
                      </span>
                      {item.isFlagged ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[10px] font-black uppercase tracking-widest">
                          <Flag size={11} />
                          {isBasque ? 'ZALANTZA' : 'DUDA'}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed select-text">
                      <HighlightableText
                        text={item.text}
                        highlights={highlightsMap[item.id] ?? []}
                        onAddHighlight={(hl) =>
                          void addHighlight(item.id, hl, {
                            contentType: 'question',
                            category: item.topic ?? null,
                          })
                        }
                        onRemoveHighlight={(id) =>
                          void removeHighlight(item.id, id, {
                            contentType: 'question',
                            category: item.topic ?? null,
                          })
                        }
                        maxSelectionChars={120}
                      />
                    </div>
                  </div>

                  <div className="shrink-0">
                    {item.isCorrect ? (
                      <CheckCircle2 size={28} className="text-emerald-600" />
                    ) : (
                      <XCircle size={28} className={item.isUnanswered ? 'text-slate-500' : 'text-rose-600'} />
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    {isBasque ? 'Erantzun aukerak' : 'Opciones de respuesta'}
                  </div>
                  {item.options.map(({option, originalIndex: optionIndex, label}) => {
                    const isSelected = option.id === item.selected;
                    const isCorrectOption = option.id === item.correct;
                    const optionClass = isCorrectOption
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : isSelected
                        ? 'border-rose-300 bg-rose-50 text-rose-950'
                        : 'border-slate-200 bg-white text-slate-700';
                    const answerKey = `${item.id}_ans_${optionIndex}`;

                    return (
                      <div
                        key={option.id}
                        className={`flex flex-col gap-2.5 rounded-xl border px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between ${optionClass}`}
                      >
                        <div className="flex min-w-0 items-start gap-3 text-sm font-medium leading-relaxed select-text">
                          <span className="shrink-0 font-black uppercase">{label}.</span>
                          <span>
                            <HighlightableText
                              text={option.text}
                              highlights={highlightsMap[answerKey] ?? []}
                              onAddHighlight={(hl) =>
                                void addHighlight(item.id, hl, {
                                  contentType: 'answer',
                                  answerIndex: optionIndex,
                                  category: item.topic ?? null,
                                })
                              }
                              onRemoveHighlight={(id) =>
                                void removeHighlight(item.id, id, {
                                  contentType: 'answer',
                                  answerIndex: optionIndex,
                                  category: item.topic ?? null,
                                })
                              }
                              maxSelectionChars={90}
                            />
                          </span>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {isSelected ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg border bg-white/80 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
                                isCorrectOption
                                  ? 'border-emerald-200 text-emerald-700'
                                  : 'border-rose-200 text-rose-700'
                              }`}
                            >
                              {isCorrectOption ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                              {isBasque ? 'Zure erantzuna' : 'Tu respuesta'}
                            </span>
                          ) : null}
                          {isCorrectOption ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white/80 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-700">
                              <CheckCircle2 size={13} />
                              {isBasque ? 'Erantzun zuzena' : 'Respuesta correcta'}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                  {!item.selected ? (
                    <div className="text-xs font-bold text-slate-500">
                      {isBasque ? 'Galdera erantzun gabe utzi zenuen.' : 'Dejaste esta pregunta sin responder.'}
                    </div>
                  ) : null}
                </div>

                {onOpenStudyTopic && manualCatalog && !item.isCorrect && (() => {
                  const direct = findPublishedManualTopicNumber(manualCatalog, item.rawCategory);
                  const grouped = findPublishedManualTopicNumber(manualCatalog, item.topic);
                  const topicNumber = direct && grouped && direct !== grouped ? null : direct ?? grouped;
                  return topicNumber ? <button type="button" data-testid={`review-open-manual-${topicNumber}`} className="q-button q-button--secondary mt-4 px-4 py-2 text-sm text-indigo-700" onClick={() => onOpenStudyTopic(topicNumber)}>{isBasque ? 'Dagokion eskuliburua ikusi' : 'Consultar teoría del tema'} · {topicNumber}</button> : null;
                })()}

                {/* Existing notes remain readable during the review. */}
                <div className="mt-5 border-t border-slate-200/80 pt-4">
                  <p className="text-xs font-medium text-slate-500">
                    {isBasque ? 'Hautatu testua azpimarratzeko' : 'Selecciona texto para subrayar'}
                  </p>

                  {(notesMap[item.id] ?? '').trim() ? (
                    <div className="mt-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                      <span className="font-black text-amber-800">
                        {isBasque ? 'Zure oharra: ' : 'Tu nota: '}
                      </span>
                      {notesMap[item.id]}
                    </div>
                  ) : null}

                </div>

                {item.explanation?.trim() ? (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    {!showReviewExplanation ? (
                      <button
                        type="button"
                        onClick={() => setShowReviewExplanation(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-white px-4 py-2.5 text-xs font-black text-indigo-600 transition-all hover:bg-indigo-50"
                      >
                        <Info size={15} />
                        {isBasque ? 'Azalpena ikusi' : 'Ver explicación'}
                      </button>
                    ) : (
                      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:p-5">
                        <div className="mb-3 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-indigo-700">
                            <Info size={15} />
                            {isBasque ? 'Azalpena' : 'Explicación'}
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowReviewExplanation(false)}
                            className={'text-[10px] font-black uppercase tracking-widest transition-colors hover:text-indigo-600 '+(goldContinuation?'text-slate-600':'text-slate-500')}
                          >
                            {isBasque ? 'Itxi' : 'Cerrar'}
                          </button>
                        </div>
                        <QuestionExplanation
                          question={item.question}
                          curriculum={curriculum}
                          presentationOrder={item.options.map(entry=>entry.option.id)}
                          historicalOrder={item.historicalOrder}
                          highlights={highlightsMap[`${item.id}_exp`] ?? []}
                          onAddHighlight={(hl) =>
                            void addHighlight(item.id, hl, {
                              contentType: 'explanation',
                              category: item.topic ?? null,
                            })
                          }
                          onRemoveHighlight={(id) =>
                            void removeHighlight(item.id, id, {
                              contentType: 'explanation',
                              category: item.topic ?? null,
                            })
                          }
                          readOnly={false}
                        />
                      </div>
                    )}
                  </div>
                ) : null}

                {personal&&!localOnly&&!goldContinuation&&goldAiSessionId&&(!item.isCorrect||item.isFlagged)&&
                  <MistakeReason personal={personal} session={goldAiSessionId} number={item.index} locale={locale}/>}
              </div>
            ))}
            {!currentReviewItem ? (
              <div className="rounded-2xl bg-emerald-50 p-5 text-center text-sm font-bold text-emerald-700">
                {isBasque ? 'Ez dago berrikusteko galderarik iragazki honetan.' : 'No hay preguntas que revisar en este filtro.'}
              </div>
            ) : null}
          </div>

          {reviewFiltered.length > 0 ? (
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => setReviewIndex((index) => Math.max(0, index - 1))}
                disabled={reviewIndex === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-black text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft size={16} />
                {isBasque ? 'Aurrekoa' : 'Anterior'}
              </button>
              <div className="text-center text-xs font-black uppercase tracking-widest text-slate-500">
                {reviewIndex + 1} / {reviewFiltered.length}
              </div>
              <button
                type="button"
                onClick={() => setReviewIndex((index) => Math.min(reviewFiltered.length - 1, index + 1))}
                disabled={reviewIndex >= reviewFiltered.length - 1}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-black text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isBasque ? 'Hurrengoa' : 'Siguiente'}
                <ArrowRight size={16} />
              </button>
            </div>
          ) : null}
          {onStartMistakes && !goldContinuation && !localOnly && missedQuestions.length > 0 && <div className="border-t border-slate-200 pt-4"><button type="button" className="q-button q-button--primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm sm:w-auto" disabled={syncingSession} onClick={() => { if (!syncingSession) onStartMistakes(missedQuestions); }}><RotateCcw size={16} aria-hidden="true"/>{isBasque ? 'Test honetako akatsak berriz landu' : 'Repetir los fallos de este test'} ({missedQuestions.length})</button></div>}
        </div>
      ) : null}

      {!goldContinuation&&<nav aria-label={isBasque ? 'Saioaren ondorengo nabigazioa' : 'Continuar después del test'} className="grid grid-cols-1 gap-2.5 pt-1 pb-6 sm:grid-cols-2">
        {(homeVariant === 'dashboard' && !onRecord) || returnToStudy || backLabel ? (
          <button
            type="button"
            onClick={() => {
              trackEffect({ surface: 'session_end', curriculum, action: 'cta_clicked', context: { mode, cta: 'go_back' } });
              onGoBack();
            }}
            className="q-button q-button--secondary flex items-center justify-center gap-2 px-4 py-3 text-sm"
          >
            <ArrowLeft size={16} />
            {backLabel ?? (returnToStudy ? (isBasque ? 'Gaira itzuli' : 'Volver al tema') : (isBasque ? 'Itzuli' : 'Volver'))}
          </button>
        ) : null}
        {onOpenStats && (!onRecord||localOnly) ? (
          <button
            type="button"
            onClick={() => {
              trackEffect({ surface: 'session_end', curriculum, action: 'cta_clicked', context: { mode, cta: 'open_stats' } });
              onOpenStats();
            }}
            className="q-button q-button--secondary flex items-center justify-center gap-2 px-4 py-3 text-sm"
          >
            <TrendingUp size={16} aria-hidden="true" />
            {isBasque ? 'Ikusi nire estatistikak' : 'Ver mis estadísticas'}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            trackEffect({ surface: 'session_end', curriculum, action: 'go_home', context: { mode } });
            onGoHome();
          }}
          className="q-button q-button--secondary flex items-center justify-center gap-2 px-4 py-3 text-sm"
        >
          <LayoutDashboard size={16} />
          {homeVariant === 'test-selection'
            ? isBasque
              ? 'Itzuli testeetara'
              : 'Volver a test'
            : isBasque
              ? 'Panel nagusira itzuli'
              : 'Volver al panel principal'}
        </button>
        {onOpenHome && homeVariant === 'test-selection' && <button type="button" className="q-button q-button--secondary flex items-center justify-center gap-2 px-4 py-3 text-sm" onClick={onOpenHome}><LayoutDashboard size={16} aria-hidden="true"/>{isBasque ? 'Hasierara itzuli' : 'Volver a Inicio'}</button>}
        {onOpenPractice && homeVariant === 'dashboard' && <button type="button" className="q-button q-button--secondary flex items-center justify-center gap-2 px-4 py-3 text-sm" onClick={onOpenPractice}><ArrowRight size={16} aria-hidden="true"/>{isBasque ? 'Testetara itzuli' : 'Volver a test'}</button>}
      </nav>}
    </div>
  );
}

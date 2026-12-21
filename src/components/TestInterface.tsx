import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Highlighter,
  LayoutGrid,
  RotateCcw,
  Info,
  Loader2,
  Timer,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnswerPresentationSnapshot, FinishedTestPayload, OptionKey, PracticeMode, Question, TestAnswer } from '../types';
import { useAppLocale } from '../lib/locale';
import type { StudyQuestionData } from '../lib/quantiaApi';
import HighlightableText, { type TextHighlight } from './HighlightableText';
import QuestionExplanation from './QuestionExplanation';
import { useStudyAnnotations } from '../hooks/useStudyAnnotations';
import { recordQuestionAnswer, recordQuestionView } from '../lib/questionActivity';
import { scrollAppToTop } from '../lib/scroll';
import {
  buildSimulacroDraftKey,
  clearSimulacroDraft,
  loadSimulacroDraft,
  saveSimulacroDraft,
} from '../lib/simulacroDraft';
import { attemptKey, forgetAttempt, packChoice, restoreAnswers, writeAttempt, type SimulacroAttempt } from '../lib/simulacroAttempt';
import { useDialogA11y } from '../hooks/useDialogA11y';
import PracticalCaseContext from './PracticalCaseContext';
import {hasGoldPracticeDraft,readGoldPracticeDraft,saveGoldPracticeDraft} from '../lib/goldPracticeDraft';
import { createPilotAnswerPresentation, hasRecordedSource, presentSessionOptions, restoreAnswerPresentation } from '../lib/answerPresentation';

import { loadPublishedQuestionExplanations } from '../lib/publishedQuestionExplanationApi';

const formatCountdownTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const SimulacroTimer = memo(function SimulacroTimer({
  deadline,
  paused,
  onExpire,
  remaining,
  basque,
}: {
  remaining: number;
  basque: boolean;
  deadline: number;
  paused: boolean;
  onExpire: () => void;
}) {
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (paused) return;
    const tick = () => setTimeLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [paused, deadline]);

  useEffect(() => {
    if (timeLeft === 0 && !paused) {
      onExpireRef.current();
    }
  }, [paused, timeLeft]);

  return (
    <>
      <span className="font-mono tabular-nums">{formatCountdownTime(timeLeft)}</span>
      <span className="kp-pace" title={basque?'Geratzen den denbora, erantzun gabeko galderen artean banatuta':'Tiempo restante dividido entre las preguntas en blanco'}>
        {remaining ? Math.floor(timeLeft/remaining)+(basque?' s galderako':' s por pendiente') : basque?'Berrikusi':'Tiempo para revisar'}
      </span>
    </>
  );
});

interface TestInterfaceProps {
  attempt?: SimulacroAttempt;
  initialPilotPresentation?: AnswerPresentationSnapshot;
  /** Stable identifier of a new training session; not an answer key. */
  answerOrderSeed?: string;
  goldGuided?: boolean;
  goldAiEnabled?: boolean;
  questions: Question[];
  sessionTitle?: string;
  integrated?: boolean;
  navigationExitRequested?: boolean;
  onDismissExitRequest?: () => void;
  onFocusChange?: (active: boolean) => void;
  onPauseGold?: () => void;
  mode: PracticeMode;
  reviewPriority?: 'most_problematic' | null;
  frictionByQuestionId?: Record<
    string,
    {
      frictionScore: number;
      primaryTag: 'repeated_error' | 'recent_trouble' | 'pressure_trouble' | 'memory_fragile' | 'mixed';
    }
  > | null;
  supportMode?: { showMarks: boolean; showNotes: boolean } | null;
  studyData?: StudyQuestionData | null;
  allowInSessionMistakeReview?: boolean;
  onFinish: (payload: FinishedTestPayload) => void | Promise<void>;
  onCancel: () => void;
  isFinishing?: boolean;
  localOnly?: boolean;
  activityContext?: { userId: string; curriculum: string; sessionId: string } | null;
}

type FocusTextSize = 'compact' | 'normal' | 'large';

function TestInterfaceBody({
  questions,
  sessionTitle,
  integrated = false,
  navigationExitRequested = false,
  onDismissExitRequest,
  onFocusChange,
  onPauseGold,
  attempt,
  answerOrderSeed,
  initialPilotPresentation,
  goldGuided=false,
  mode,
  reviewPriority = null,
  frictionByQuestionId = null,
  supportMode = null,
  studyData = null,
  allowInSessionMistakeReview = false,
  onFinish,
  onCancel,
  isFinishing = false,
  localOnly = false,
  activityContext = null,
}: TestInterfaceProps) {
  const locale = useAppLocale();
  const isBasque = locale === 'eu';
  const simulacroDraftKey = useMemo(
    () =>
      mode === 'simulacro' && !attempt
        ? buildSimulacroDraftKey({
            userId: activityContext?.userId ?? null,
            curriculum: activityContext?.curriculum ?? 'general',
            questionIds: questions.map((q) => q.id),
          })
        : null,
    [activityContext?.curriculum, activityContext?.userId, mode, questions, attempt],
  );
  const initialSimulacroDraft = useMemo(
    () => (simulacroDraftKey ? loadSimulacroDraft(simulacroDraftKey, questions.length) : null),
    [simulacroDraftKey, questions.length],
  );
  const [goldDraft]=useState(()=>goldGuided&&activityContext?readGoldPracticeDraft(activityContext.userId,activityContext.sessionId,questions):null);
  // Existing drafts without a seed retain their original presentation.
  const [presentationSeed] = useState<string | undefined>(() =>
    attempt ? attempt.answerOrderSeed ?? undefined :
      initialSimulacroDraft ? initialSimulacroDraft.answerOrderSeed ?? undefined :
        goldDraft ? goldDraft.answerOrderSeed ?? undefined : answerOrderSeed);
  const [answerPresentation] = useState(() => initialPilotPresentation ?? restoreAnswerPresentation(
    questions, presentationSeed,
    attempt ? attempt.answerPresentation : initialSimulacroDraft ? initialSimulacroDraft.answerPresentation : goldDraft?.answerPresentation,
    Boolean(attempt || initialSimulacroDraft || goldDraft),
  ));
  const simulacroDeadlineRef = useRef<number>(
    attempt?.deadline ?? initialSimulacroDraft?.deadlineMs ?? Date.now() + questions.length * 90 * 1000,
  );
  const [currentIndex, setCurrentIndex] = useState(attempt?.index ?? initialSimulacroDraft?.currentIndex ?? goldDraft?.currentIndex ?? 0);
  const [selectedAnswers, setSelectedAnswers] = useState<(OptionKey | null)[]>(
    () => attempt?.choices.map(c => c?.selectedOption ?? null) ?? initialSimulacroDraft?.selectedAnswers ?? goldDraft?.selectedAnswers ?? new Array(questions.length).fill(null),
  );
  const [answerDetails, setAnswerDetails] = useState<Array<TestAnswer | null>>(
    () => attempt ? restoreAnswers(attempt, questions) : initialSimulacroDraft?.answerDetails ?? goldDraft?.answerDetails ?? new Array(questions.length).fill(null),
  );
  const [showExplanation, setShowExplanation] = useState(false);
  const [manualExplanationOpen, setManualExplanationOpen] = useState(false);
  const explanationId = useId();
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isAnalysisMode, setIsAnalysisMode] = useState(false);
  const [focusTextSize, setFocusTextSize] = useState<FocusTextSize>('normal');
  const [questionStartAt, setQuestionStartAt] = useState(() => Date.now());
  const [finishRequested, setFinishRequested] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [mistakeReview, setMistakeReview] = useState<{
    kind: 'pending' | 'all';
    questions: Question[];
    returnIndex: number;
    selectedAnswers: (OptionKey | null)[];
    answerDetails: Array<TestAnswer | null>;
  } | null>(null);
  const [resolvedMistakeQuestionIds, setResolvedMistakeQuestionIds] = useState<string[]>([]);
  const [flaggedQuestionIds, setFlaggedQuestionIds] = useState<string[]>(
    () => attempt?.flags ?? initialSimulacroDraft?.flaggedQuestionIds ?? goldDraft?.flaggedQuestionIds ?? [],
  );
  const [isGridOpen, setIsGridOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  useEffect(() => {
    if (navigationExitRequested) setExitConfirmOpen(true);
  }, [navigationExitRequested]);
  const closeExitDialog = () => { setExitConfirmOpen(false); onDismissExitRequest?.(); };
  const exitConfirmDialogRef = useRef<HTMLDivElement>(null);
  const finishStartedRef = useRef(false);

  useDialogA11y({
    open: exitConfirmOpen,
    onClose: closeExitDialog,
    containerRef: exitConfirmDialogRef,
  });
  const wasFinishingRef = useRef(false);
  const viewOccurrencesRef = useRef(new Map<string, number>());
  const currentViewEventIdRef = useRef<string | null>(null);

  const activeQuestions = mistakeReview?.questions ?? questions;
  const activeSelectedAnswers = mistakeReview?.selectedAnswers ?? selectedAnswers;
  const activeAnswerDetails = mistakeReview?.answerDetails ?? answerDetails;
  const currentQuestion = activeQuestions[currentIndex];
  const presentedOptions = useMemo(() => currentQuestion ? presentSessionOptions(currentQuestion, presentationSeed, answerPresentation) : [], [currentQuestion, presentationSeed, answerPresentation]);
  const currentFriction = currentQuestion ? frictionByQuestionId?.[currentQuestion.id] ?? null : null;
  const officialMetadata = currentQuestion?.practiceSource === 'official' ? currentQuestion.officialMetadata ?? null : null;
  const selectedAnswer = activeSelectedAnswers[currentIndex];
  const isSimulacro = mode === 'simulacro';
  const isMistakeReview = Boolean(mistakeReview);
  const closingSession = finishRequested || isFinishing;
  const showMarks = Boolean(supportMode?.showMarks);
  const showNotes = Boolean(supportMode?.showNotes);
  const activityUserId = localOnly ? null : activityContext?.userId ?? null;
  const activityCurriculum = activityContext?.curriculum ?? null;
  const activitySessionId = activityContext?.sessionId ?? null;
  const [caseReadyQuestionId, setCaseReadyQuestionId] = useState<string | null>(null);
  const onCaseStatus = useCallback((id: string, ready: boolean) => {
    setCaseReadyQuestionId(ready ? id : null);
  }, []);
  const needsCaseContext = Boolean(activityUserId) && currentQuestion?.practiceSource !== 'official';
  const waitingForCase = needsCaseContext && caseReadyQuestionId !== currentQuestion?.id;
  const canActiveStudyCurrent =
    !isSimulacro && (selectedAnswer !== null || isMistakeReview);

  const allQuestionIds = useMemo(() => questions.map((q) => q.id), [questions]);
  const {
    highlightsMap,
    notesMap,
    addHighlight,
    removeHighlight,
  } = useStudyAnnotations({
    questionIds: allQuestionIds,
    initialData: studyData,
    enabled: !isSimulacro || showMarks || showNotes,
    localOnly,
  });

  const [ephemeralHighlights, setEphemeralHighlights] = useState<TextHighlight[]>([]);
  const [ephemeralOptionHighlights, setEphemeralOptionHighlights] = useState<
    Record<number, TextHighlight[]>
  >({});

  useEffect(() => {
    setEphemeralHighlights([]);
    setEphemeralOptionHighlights({});
  }, [currentIndex, currentQuestion?.id, isMistakeReview]);

  const questionTextSizeClass = isFocusMode
    ? focusTextSize === 'large'
      ? 'text-lg sm:text-xl'
      : focusTextSize === 'normal'
        ? 'text-base sm:text-lg'
        : 'text-[15px] sm:text-lg'
    : 'text-[15px] sm:text-lg';
  const answerTextSizeClass = isFocusMode
    ? focusTextSize === 'large'
      ? 'text-lg sm:text-xl'
      : focusTextSize === 'normal'
        ? 'text-base sm:text-lg'
        : 'text-[15px] sm:text-base'
    : 'text-[15px] sm:text-base';

  const mainScore = useMemo(
    () => answerDetails.filter((answer) => answer?.isCorrect).length,
    [answerDetails],
  );
  const score = useMemo(
    () => activeAnswerDetails.filter((answer) => answer?.isCorrect).length,
    [activeAnswerDetails],
  );
  const answeredCount = useMemo(
    () => activeSelectedAnswers.filter((answer) => answer !== null).length,
    [activeSelectedAnswers],
  );
  const blankCount = activeQuestions.length - answeredCount;
  const flaggedQuestionIdSet = useMemo(
    () => new Set(flaggedQuestionIds),
    [flaggedQuestionIds],
  );
  const isCurrentQuestionFlagged = Boolean(
    currentQuestion && flaggedQuestionIdSet.has(currentQuestion.id),
  );
  const flaggedCount = useMemo(
    () => activeQuestions.filter((q) => flaggedQuestionIdSet.has(q.id)).length,
    [activeQuestions, flaggedQuestionIdSet],
  );
  const resolvedMistakeQuestionIdSet = useMemo(
    () => new Set(resolvedMistakeQuestionIds),
    [resolvedMistakeQuestionIds],
  );
  const accumulatedMistakeQuestions = useMemo(() => {
    if (!allowInSessionMistakeReview || isSimulacro || isMistakeReview || questions.length <= 40 || currentIndex + 1 < 20) return [];
    return answerDetails
      .slice(0, currentIndex + 1)
      .map((answer, index) => (answer && !answer.isCorrect && questions[index]?.correctAnswer != null ? questions[index] : null))
      .filter((question): question is Question => Boolean(question))
      .filter((question) => !resolvedMistakeQuestionIdSet.has(question.id));
  }, [allowInSessionMistakeReview, answerDetails, currentIndex, isMistakeReview, isSimulacro, questions, resolvedMistakeQuestionIdSet]);
  const allAccumulatedMistakeQuestions = useMemo(() => {
    if (!allowInSessionMistakeReview || isSimulacro || isMistakeReview || questions.length <= 40 || currentIndex + 1 < 20) return [];
    return answerDetails
      .slice(0, currentIndex + 1)
      .map((answer, index) => (answer && !answer.isCorrect && questions[index]?.correctAnswer != null ? questions[index] : null))
      .filter((question): question is Question => Boolean(question));
  }, [allowInSessionMistakeReview, answerDetails, currentIndex, isMistakeReview, isSimulacro, questions]);
  const canStartMistakeReview = accumulatedMistakeQuestions.length > 0 && !closingSession;
  const canStartFullMistakeReview = allAccumulatedMistakeQuestions.length > 0 && !closingSession;

  const finishPayload = useMemo(
    () => ({
      score: mainScore,
      ...(presentationSeed ? { answerOrderSeed: presentationSeed } : {}),
      answerPresentation,
      answers: answerDetails.filter(
        (answer): answer is TestAnswer => Boolean(answer?.correctOption && answer?.selectedOption),
      ),
      flaggedQuestionIds: flaggedQuestionIds.length > 0 ? [...flaggedQuestionIds] : undefined,
    }),
    [answerDetails, flaggedQuestionIds, mainScore, presentationSeed, answerPresentation],
  );

  useEffect(() => {
    if (wasFinishingRef.current && !isFinishing) {
      setFinishRequested(false);
      finishStartedRef.current = false;
    }
    wasFinishingRef.current = isFinishing;
  }, [isFinishing]);

  const previousQuestionSet = useRef({ mode, questions });
  useEffect(() => {
    const previous = previousQuestionSet.current;
    if (previous.mode === mode && previous.questions === questions) return;

    previousQuestionSet.current = { mode, questions };
    setFinishRequested(false);
    finishStartedRef.current = false;
    setMistakeReview(null);
    setResolvedMistakeQuestionIds([]);
    setFlaggedQuestionIds([]);
    setIsGridOpen(false);
  }, [mode, questions]);

  useEffect(() => {
    scrollAppToTop('instant');
  }, [currentIndex]);

  useEffect(() => {
    setNoteOpen(false);
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (!activityUserId || !activityCurriculum || !activitySessionId || !currentQuestion?.correctAnswer) return;
    const phase = isMistakeReview ? 'mistake-review' : 'test';
    const occurrenceKey = `${phase}:${currentQuestion.id}`;
    let eventId: string;
    if (isSimulacro && !isMistakeReview) {
      eventId = `${activitySessionId}:${occurrenceKey}:1`;
    } else {
      const occurrence = (viewOccurrencesRef.current.get(occurrenceKey) ?? 0) + 1;
      viewOccurrencesRef.current.set(occurrenceKey, occurrence);
      eventId = `${activitySessionId}:${occurrenceKey}:${occurrence}`;
    }
    currentViewEventIdRef.current = eventId;
    recordQuestionView({
      userId: activityUserId,
      curriculum: activityCurriculum,
      sessionId: activitySessionId,
      eventId,
      surface: phase,
      mode,
      question: currentQuestion,
    });
  }, [activityCurriculum, activitySessionId, activityUserId, currentIndex, currentQuestion, isMistakeReview, isSimulacro, mode]);

  useEffect(() => {
    if (!simulacroDraftKey || closingSession) return;
    const hasAnyProgress =
      currentIndex > 0 ||
      flaggedQuestionIds.length > 0 ||
      selectedAnswers.some((answer) => answer !== null);
    if (!hasAnyProgress) return;
    saveSimulacroDraft(simulacroDraftKey, {
      answerOrderSeed: presentationSeed ?? null,
      answerPresentation,
      deadlineMs: simulacroDeadlineRef.current,
      currentIndex,
      selectedAnswers,
      answerDetails,
      flaggedQuestionIds,
    });
  }, [answerDetails, closingSession, currentIndex, flaggedQuestionIds, selectedAnswers, simulacroDraftKey, presentationSeed, answerPresentation]);

  const storageKey = attempt && activityContext ? attemptKey(activityContext.userId, activityContext.curriculum) : null;
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    if (!attempt || !storageKey || closingSession) return;
    try {
      setSaveFailed(!writeAttempt(storageKey, {...attempt, answerPresentation, index: currentIndex, flags: flaggedQuestionIds,
        choices: answerDetails.map(packChoice)}, attempt.id));
    } catch { setSaveFailed(true); }
  }, [attempt, storageKey, currentIndex, flaggedQuestionIds, answerDetails, closingSession, answerPresentation]);
  useEffect(()=>{
    if(!goldGuided||!activityUserId||!activitySessionId||closingSession)return;
    setSaveFailed(!saveGoldPracticeDraft(activityUserId,activitySessionId,{ids:questions.map(q=>q.id),answerOrderSeed:presentationSeed??null,answerPresentation,currentIndex,answerDetails,flaggedQuestionIds}));
  },[goldGuided,activityUserId,activitySessionId,questions,currentIndex,answerDetails,flaggedQuestionIds,closingSession,presentationSeed,answerPresentation]);
  const discardDraft = useCallback(() => {
    if (attempt && storageKey) forgetAttempt(storageKey, attempt.id);
    if (simulacroDraftKey) clearSimulacroDraft(simulacroDraftKey);
  }, [attempt, storageKey, simulacroDraftKey]);

  const requestFinish = useCallback(() => {
    if (mistakeReview) {
      setCurrentIndex(mistakeReview.returnIndex);
      setMistakeReview(null);
      setShowExplanation(!isSimulacro && selectedAnswers[mistakeReview.returnIndex] !== null);
      setManualExplanationOpen(false);
      setQuestionStartAt(Date.now());
      return;
    }
    if (finishStartedRef.current) return;
    finishStartedRef.current = true;
    setFinishRequested(true);
    discardDraft();

    // In Simulacro mode, answers can be changed or cleared before submission;
    // persist only final non-blank answers to user_question_activity on finish.
    if (isSimulacro && activityUserId && activityCurriculum && activitySessionId) {
      questions.forEach((question, index) => {
        if (!question.correctAnswer) return;
        const finalDetail = answerDetails[index];
        if (!finalDetail) return;
        const eventId = `${activitySessionId}:test:${question.id}:1`;
        recordQuestionView({
          userId: activityUserId,
          curriculum: activityCurriculum,
          sessionId: activitySessionId,
          eventId,
          surface: 'test',
          mode,
          question,
        });
        recordQuestionAnswer({
          userId: activityUserId,
          curriculum: activityCurriculum,
          eventId,
          isCorrect: finalDetail.isCorrect,
        });
      });
    }

    void onFinish(finishPayload);
  }, [
    activityCurriculum,
    activitySessionId,
    activityUserId,
    answerDetails,
    finishPayload,
    isSimulacro,
    mistakeReview,
    mode,
    onFinish,
    questions,
    selectedAnswers,
  ]);

  const toggleDoubtFlag = useCallback(
    (questionId?: string) => {
      const targetId = questionId ?? currentQuestion?.id;
      if (!targetId || closingSession) return;
      setFlaggedQuestionIds((prev) =>
        prev.includes(targetId) ? prev.filter((id) => id !== targetId) : [...prev, targetId],
      );
    },
    [closingSession, currentQuestion?.id],
  );

  const goToQuestion = useCallback(
    (nextIndex: number) => {
      if (closingSession || nextIndex < 0 || nextIndex >= activeQuestions.length) return;
      setCurrentIndex(nextIndex);
      setShowExplanation(!isSimulacro && activeSelectedAnswers[nextIndex] !== null);
      setManualExplanationOpen(false);
      setQuestionStartAt(Date.now());
      setIsGridOpen(false);
    },
    [activeQuestions.length, activeSelectedAnswers, closingSession, isSimulacro],
  );

  const clearCurrentAnswer = useCallback(() => {
    if (closingSession || !isSimulacro || selectedAnswer === null) return;
    const nextSelected = [...activeSelectedAnswers];
    nextSelected[currentIndex] = null;
    const nextDetails = [...activeAnswerDetails];
    nextDetails[currentIndex] = null;
    setSelectedAnswers(nextSelected);
    setAnswerDetails(nextDetails);
  }, [activeAnswerDetails, activeSelectedAnswers, closingSession, currentIndex, isSimulacro, selectedAnswer]);

  const handleAnswer = useCallback(
    (optionId: OptionKey) => {
      if (closingSession || waitingForCase || !currentQuestion) return;
      if (isSimulacro && Date.now() >= simulacroDeadlineRef.current) { requestFinish(); return; }
      if (!isSimulacro && selectedAnswer !== null) return;
      if (isSimulacro && selectedAnswer === optionId) {
        clearCurrentAnswer();
        return;
      }

      const answeredAt = new Date().toISOString();
      const responseTimeMs = Math.max(0, Date.now() - questionStartAt);
      const previousDetail = activeAnswerDetails[currentIndex];
      const isCorrect = optionId === currentQuestion.correctAnswer;
      const changedAnswer = previousDetail ? previousDetail.selectedOption !== optionId : false;
      const changedFromCorrect =
        !isCorrect &&
        Boolean(
          previousDetail &&
            ((previousDetail.selectedOption !== optionId && previousDetail.isCorrect) ||
              previousDetail.changedFromCorrect),
        );
      const detail: TestAnswer = {
        questionId: currentQuestion.id,
        selectedOption: optionId,
        correctOption: currentQuestion.correctAnswer,
        isCorrect,
        answeredAt,
        responseTimeMs,
        timeToFirstSelectionMs: previousDetail?.timeToFirstSelectionMs ?? responseTimeMs,
        changedAnswer,
        changedFromCorrect,
      };
      if (
        (!isSimulacro || isMistakeReview) &&
        currentQuestion.correctAnswer &&
        activityUserId &&
        activityCurriculum &&
        currentViewEventIdRef.current
      ) {
        recordQuestionAnswer({
          userId: activityUserId,
          curriculum: activityCurriculum,
          eventId: currentViewEventIdRef.current,
          isCorrect: detail.isCorrect,
        });
      }

      const nextSelected = [...activeSelectedAnswers];
      nextSelected[currentIndex] = optionId;

      const nextDetails = [...activeAnswerDetails];
      nextDetails[currentIndex] = detail;
      if (mistakeReview) {
        setMistakeReview({
          ...mistakeReview,
          selectedAnswers: nextSelected,
          answerDetails: nextDetails,
        });
      } else {
        setSelectedAnswers(nextSelected);
        setAnswerDetails(nextDetails);
      }
      setEphemeralHighlights([]);
      setEphemeralOptionHighlights({});
      setShowExplanation(!isSimulacro);
      setManualExplanationOpen(!isSimulacro && activityCurriculum==='gv_adm_c1_2026' && currentQuestion.correctAnswer!==null && !isCorrect);

      if (navigator.vibrate) {
        navigator.vibrate(isSimulacro || currentQuestion.correctAnswer == null || optionId === currentQuestion.correctAnswer ? 10 : [10, 30, 10]);
      }
    },
    [
      activeAnswerDetails,
      activeSelectedAnswers,
      activityCurriculum,
      activityUserId,
      clearCurrentAnswer,
      requestFinish,
      closingSession,
      waitingForCase,
      currentIndex,
      currentQuestion,
      isSimulacro,
      mistakeReview,
      questionStartAt,
      selectedAnswer,
    ],
  );

  const nextQuestion = useCallback(() => {
    if (closingSession) return;
    if (mistakeReview && selectedAnswer === null) return;
    if (mistakeReview) {
      const currentDetail = activeAnswerDetails[currentIndex];
      if (!currentDetail) return;

      if (mistakeReview.kind === 'all') {
        if (currentIndex < mistakeReview.questions.length - 1) {
          const nextIndex = currentIndex + 1;
          setCurrentIndex(nextIndex);
          setShowExplanation(false);
          setManualExplanationOpen(false);
          setQuestionStartAt(Date.now());
        } else {
          requestFinish();
        }
        return;
      }

      const currentReviewQuestion = mistakeReview.questions[currentIndex];
      if (currentReviewQuestion) {
        setResolvedMistakeQuestionIds((ids) => {
          if (currentDetail.isCorrect) {
            return ids.includes(currentReviewQuestion.id) ? ids : [...ids, currentReviewQuestion.id];
          }
          return ids.filter((id) => id !== currentReviewQuestion.id);
        });
      }

      const nextReview = currentDetail.isCorrect
        ? {
            questions: mistakeReview.questions.filter((_, index) => index !== currentIndex),
            selectedAnswers: mistakeReview.selectedAnswers.filter((_, index) => index !== currentIndex),
            answerDetails: mistakeReview.answerDetails.filter((_, index) => index !== currentIndex),
          }
        : {
            questions: mistakeReview.questions,
            selectedAnswers: mistakeReview.selectedAnswers.map((answer, index) => (index === currentIndex ? null : answer)),
            answerDetails: mistakeReview.answerDetails.map((answer, index) => (index === currentIndex ? null : answer)),
          };

      if (nextReview.questions.length === 0) {
        requestFinish();
        return;
      }

      const nextIndex = currentDetail.isCorrect
        ? currentIndex >= nextReview.questions.length
          ? 0
          : currentIndex
        : currentIndex < nextReview.questions.length - 1
          ? currentIndex + 1
          : 0;

      setMistakeReview({
        ...mistakeReview,
        ...nextReview,
      });
      setCurrentIndex(nextIndex);
      setShowExplanation(false);
      setManualExplanationOpen(false);
      setQuestionStartAt(Date.now());
      return;
    }
    if (currentIndex < activeQuestions.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      setShowExplanation(!isSimulacro && activeSelectedAnswers[nextIndex] !== null);
      setManualExplanationOpen(false);
      setQuestionStartAt(Date.now());
    } else {
      requestFinish();
    }
  }, [
    activeAnswerDetails,
    activeQuestions.length,
    activeSelectedAnswers,
    closingSession,
    currentIndex,
    isSimulacro,
    mistakeReview,
    requestFinish,
    selectedAnswer,
  ]);

  const prevQuestion = useCallback(() => {
    if (closingSession) return;
    if (currentIndex > 0) {
      const nextIndex = currentIndex - 1;
      setCurrentIndex(nextIndex);
      setShowExplanation(!isSimulacro && activeSelectedAnswers[nextIndex] !== null);
      setManualExplanationOpen(false);
      setQuestionStartAt(Date.now());
    }
  }, [activeSelectedAnswers, closingSession, currentIndex, isSimulacro]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (exitConfirmOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setExitConfirmOpen(false);
        }
        return;
      }
      if (event.defaultPrevented || event.repeat || closingSession) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"], [role="dialog"]'))
      ) {
        return;
      }

      const key = event.key;
      const lowerKey = key.toLowerCase();

      const optionMap: Record<string, number> = {
        '1': 0,
        a: 0,
        '2': 1,
        b: 1,
        '3': 2,
        c: 2,
        '4': 3,
        d: 3,
      };
      if (lowerKey in optionMap) {
        const optionIndex = optionMap[lowerKey];
        const targetOption = presentedOptions[optionIndex]?.option;
        if (targetOption && (isSimulacro || selectedAnswer === null)) {
          event.preventDefault();
          handleAnswer(targetOption.id);
        }
        return;
      }

      if (lowerKey === 'e') {
        if (showExplanation && !isSimulacro) {
          event.preventDefault();
          setManualExplanationOpen((prev) => !prev);
        }
        return;
      }

      if (key === 'ArrowLeft') {
        if (currentIndex > 0) {
          event.preventDefault();
          prevQuestion();
        }
        return;
      }

      if (key === 'ArrowRight') {
        if (!isMistakeReview || selectedAnswer !== null) {
          if (currentIndex < activeQuestions.length - 1) {
            event.preventDefault();
            nextQuestion();
          }
        }
        return;
      }

      if (key === 'Enter') {
        if (target instanceof HTMLElement && target.closest('button, a, [role="button"]')) {
          return;
        }
        if (!isMistakeReview || selectedAnswer !== null) {
          event.preventDefault();
          nextQuestion();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeQuestions.length,
    closingSession,
    currentIndex,
    currentQuestion,
    exitConfirmOpen,
    handleAnswer,
    isMistakeReview,
    isSimulacro,
    nextQuestion,
    prevQuestion,
    presentedOptions,
    selectedAnswer,
    showExplanation,
  ]);

  const startMistakeReview = () => {
    if (!canStartMistakeReview) return;
    setMistakeReview({
      kind: 'pending',
      questions: accumulatedMistakeQuestions,
      returnIndex: currentIndex,
      selectedAnswers: new Array(accumulatedMistakeQuestions.length).fill(null),
      answerDetails: new Array(accumulatedMistakeQuestions.length).fill(null),
    });
    setCurrentIndex(0);
    setShowExplanation(false);
    setManualExplanationOpen(false);
    setQuestionStartAt(Date.now());
    scrollAppToTop('smooth');
  };

  const startFullMistakeReview = () => {
    if (!canStartFullMistakeReview) return;
    setMistakeReview({
      kind: 'all',
      questions: allAccumulatedMistakeQuestions,
      returnIndex: currentIndex,
      selectedAnswers: new Array(allAccumulatedMistakeQuestions.length).fill(null),
      answerDetails: new Array(allAccumulatedMistakeQuestions.length).fill(null),
    });
    setCurrentIndex(0);
    setShowExplanation(false);
    setManualExplanationOpen(false);
    setQuestionStartAt(Date.now());
    scrollAppToTop('smooth');
  };

  const frictionBadgeLabel = useMemo(() => {
    if (!currentFriction) return null;
    if (currentFriction.primaryTag === 'repeated_error') {
      return isBasque ? 'Berriro erortzen zara' : 'Te vuelve a caer';
    }
    if (currentFriction.primaryTag === 'recent_trouble') {
      return isBasque ? 'Akats berria' : 'Fallo reciente';
    }
    if (currentFriction.primaryTag === 'pressure_trouble') {
      return isBasque ? 'Simulakroan erortzen zara' : 'Te cae en simulacro';
    }
    if (currentFriction.primaryTag === 'memory_fragile') {
      return isBasque ? 'Oraindik ez duzu finkatu' : 'Todavía no la fijas';
    }
    return isBasque ? 'Mistoa' : 'Mixta';
  }, [currentFriction, isBasque]);

  if (!currentQuestion) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
        {isBasque ? 'Ez dago galderarik kargatuta saio honetarako.' : 'No hay preguntas cargadas para esta sesión.'}
      </div>
    );
  }

  return (
    <div data-compact-gold-practice={onPauseGold ? 'true' : undefined} className={`${integrated && !isFocusMode ? 'q-content-width q-practice-inline' : 'q-practice-width'} ${goldGuided?'gold-flow-enter gold-practice-surface':''} ${isFocusMode ? 'space-y-2 pb-24 sm:pb-8' : 'space-y-3 pb-28 sm:pb-8'}`}>
      {goldGuided&&saveFailed&&<p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">No se ha podido guardar el borrador en este dispositivo. Finaliza la sesión para guardar tus respuestas.</p>}
      <div
        aria-hidden={isFocusMode || undefined}
        className={isFocusMode ? 'hidden' : ''}
      >
        <div className="q-panel q-practice-toolbar p-3 sm:p-4">
          {sessionTitle && <p className="q-practice-session-title mb-2.5 min-w-0 break-words text-xs font-semibold text-slate-700 sm:text-sm" data-testid="practice-session-title">{goldGuided?sessionTitle.replace(/^GOLD-LEARNING\s*[·:–-]\s*/i,''):sessionTitle}</p>}
          <div className="q-practice-toolbar-row flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            {onPauseGold && <h1 className="text-sm font-bold text-indigo-700 lg:hidden">GOLD<span className="sr-only">-LEARNING</span></h1>}
            <div className="q-practice-score flex items-center gap-3">
              {isSimulacro ? (
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-500">
                  <Timer size={14} className="text-indigo-600" />
                  {saveFailed && <span role="alert">No se ha guardado el progreso en este dispositivo.</span>}
                  <SimulacroTimer
                    remaining={blankCount}
                    basque={isBasque}
                    deadline={simulacroDeadlineRef.current}
                    paused={closingSession}
                    onExpire={requestFinish}
                  />
                </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-600">
                    <Trophy size={14} className="text-emerald-600" aria-hidden="true" />
                    <span>{isBasque ? `${score} zuzen` : `${score} ${score === 1 ? 'acierto' : 'aciertos'}`}</span>
                    {isMistakeReview ? (
                      <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-700">
                        {mistakeReview?.kind === 'all'
                          ? isBasque ? 'Akats guztiak' : 'Todos los fallos'
                          : isBasque ? 'Akatsak' : 'Fallos pendientes'}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
              <div className="q-practice-toolbar-actions flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => { setIsFocusMode(true); onFocusChange?.(true); }}
                  disabled={closingSession}
                  className={`hidden ${onPauseGold ? 'lg:flex' : 'sm:flex'} items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold transition-all ${
                    closingSession
                      ? 'cursor-not-allowed bg-slate-50 text-slate-300'
                      : 'bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  <Zap size={12} />
                  Focus
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnalysisMode((prev) => !prev)}
                  disabled={closingSession}
                  aria-pressed={isAnalysisMode}
                  title={
                    isBasque
                      ? 'Analisi modua: azpimarratu aukerak zirriborro gisa eta sakatu A, B, C edo D erantzuteko'
                      : 'Modo Análisis: subraya también las opciones en borrador y pulsa A, B, C o D para responder'
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-all ${
                    closingSession
                      ? 'cursor-not-allowed border-transparent bg-slate-50 text-slate-300'
                      : isAnalysisMode
                        ? 'border-amber-300 bg-amber-50 text-amber-800 shadow-2xs'
                        : 'border-transparent bg-slate-50 text-slate-600 hover:bg-amber-50 hover:text-amber-800'
                  }`}
                >
                  <Highlighter size={12} />
                  {isBasque ? 'Analisia' : 'Análisis'}
                </button>
                {isMistakeReview ? (
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    {currentIndex + 1} / {activeQuestions.length}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsGridOpen((prev) => !prev)}
                    disabled={closingSession}
                    aria-expanded={isGridOpen}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-black uppercase tracking-widest transition-all ${
                      isGridOpen
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <LayoutGrid size={13} aria-hidden="true" />
                    <span className="sr-only">{isBasque ? 'Galderen mapa' : 'Mapa de preguntas'} </span>
                    <span>{currentIndex + 1} / {activeQuestions.length}</span>
                    {flaggedCount > 0 ? (
                      <span className="q-practice-map-flag-count ml-0.5 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800">
                        <Flag size={10} className="fill-amber-500 text-amber-600" aria-hidden="true" />
                        {flaggedCount}
                      </span>
                    ) : null}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (answeredCount > 0 && !isMistakeReview) {
                      setExitConfirmOpen(true);
                    } else {
                      discardDraft();
                      onCancel();
                    }
                  }}
                  disabled={closingSession}
                  className={`${onPauseGold ? 'hidden lg:inline-flex' : ''} text-xs mx-1 font-bold transition-colors ${
                    closingSession ? 'cursor-not-allowed text-rose-200' : 'text-rose-600 hover:text-rose-700'
                  }`}
                >
                  {isBasque ? 'Irten' : 'Salir'}
                </button>
                {onPauseGold && (
                  <button
                    type="button"
                    onClick={onPauseGold}
                    disabled={closingSession}
                    aria-label="Pausar sesión"
                    className="q-button q-button--secondary px-2 text-xs lg:hidden"
                  >
                    Pausar
                  </button>
                )}
              </div>
            </div>
            <output
              aria-label={isBasque ? 'Erantzundako galderak' : 'Preguntas respondidas'}
              className="q-practice-answer-count mt-1.5 block text-xs font-medium tabular-nums text-slate-600"
            >
              {isBasque ? `${answeredCount} / ${activeQuestions.length} erantzunda` : `${answeredCount} de ${activeQuestions.length} respondidas`}
            </output>
            <div className="kp-progress" aria-hidden="true"><div style={{width:(100*answeredCount/Math.max(1,activeQuestions.length))+'%'}}/></div>
            {canStartMistakeReview || canStartFullMistakeReview ? (
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                {canStartMistakeReview ? (
                  <button
                    type="button"
                    onClick={startMistakeReview}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-black text-amber-800 transition-all hover:bg-amber-100 sm:px-4"
                  >
                    <RotateCcw size={14} />
                    {isBasque
                      ? `${accumulatedMistakeQuestions.length} akats pendiente berrikusi`
                      : `Repasar ${accumulatedMistakeQuestions.length} fallos pendientes`}
                  </button>
                ) : null}
                {canStartFullMistakeReview ? (
                  <button
                    type="button"
                    onClick={startFullMistakeReview}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-800 transition-all hover:bg-indigo-100 sm:px-4"
                  >
                    <RotateCcw size={14} />
                    {isBasque
                      ? `${allAccumulatedMistakeQuestions.length} akats guztiak berriro`
                      : `Repasar siempre ${allAccumulatedMistakeQuestions.length} fallos`}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

      {isGridOpen && !isMistakeReview && !closingSession ? (
        <div className="q-panel q-practice-map q-card-pad">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                {isBasque ? `Erantzunda: ${answeredCount}` : `Contestadas: ${answeredCount}`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-slate-100" />
                {isBasque ? `Erantzun gabe: ${blankCount}` : `Sin responder: ${blankCount}`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                {isBasque ? `Zalantzan: ${flaggedCount}` : `Con duda: ${flaggedCount}`}
              </span>
            </div>
          </div>
          <div className="q-question-map grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
            {activeQuestions.map((question, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = activeSelectedAnswers[idx] !== null;
              const isFlagged = flaggedQuestionIdSet.has(question.id);
              const detail = activeAnswerDetails[idx];

              let cellStyle = 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100';
              if (isFlagged) {
                cellStyle = 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100';
              } else if (isAnswered) {
                if (isSimulacro || question.correctAnswer == null) {
                  cellStyle = 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100';
                } else if (detail?.isCorrect) {
                  cellStyle = 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100';
                } else {
                  cellStyle = 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100';
                }
              }

              return (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  aria-label={`${isBasque ? 'Galdera' : 'Pregunta'} ${idx + 1}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`relative flex min-h-11 items-center justify-center rounded-xl border text-xs font-semibold transition-colors ${cellStyle} ${
                    isCurrent ? 'ring-2 ring-indigo-600 ring-offset-1' : ''
                  }`}
                >
                  {idx + 1}
                  {isFlagged ? (
                    <Flag size={10} className="absolute right-1 top-1 fill-amber-500 text-amber-600" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className={`q-panel q-practice-card flex min-w-0 flex-col overflow-x-clip ${isFocusMode ? 'gap-3 p-3.5 sm:p-5' : 'gap-3 p-3.5 sm:gap-4 sm:p-6'}`}>
        {closingSession ? null : (
          <>
            {needsCaseContext && <PracticalCaseContext questionId={currentQuestion.id} onStatusChange={onCaseStatus} />}
            <div className="q-practice-question-copy min-w-0 space-y-2 pb-2">
              <div className="q-practice-question-details flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="q-practice-question-context min-w-0">
                  <span className="block text-xs font-semibold tabular-nums text-slate-700">
                    {isBasque ? 'Galdera' : 'Pregunta'} {currentIndex + 1} / {activeQuestions.length}
                  </span>
                  <span className="mt-1 block max-w-full break-words text-xs text-slate-500">{currentQuestion.category || (isBasque ? 'Praktika' : 'Práctica')}</span>
                  {officialMetadata ? (
                    <span className="mt-1 block truncate text-xs font-bold text-slate-500">
                      {[officialMetadata.lawShortTitle, officialMetadata.articleLabels?.join(', ')].filter(Boolean).join(' · ')}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {reviewPriority === 'most_problematic' && frictionBadgeLabel ? (
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-amber-700">
                      {frictionBadgeLabel}
                    </span>
                  ) : null}
                  {selectedAnswer !== null && !isSimulacro && (
                    <span role="status" className={`shrink-0 text-xs font-bold ${currentQuestion.correctAnswer == null ? 'text-slate-600' : selectedAnswer === currentQuestion.correctAnswer ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {currentQuestion.correctAnswer == null
                        ? (isBasque ? 'Ebaluatu gabe' : 'Sin evaluar')
                        : selectedAnswer === currentQuestion.correctAnswer
                          ? isBasque ? '✓ Zuzena' : '✓ Correcto'
                          : isBasque ? '✗ Okerra' : '✗ Incorrecto'}
                    </span>
                  )}
                  {isSimulacro && selectedAnswer !== null && !isMistakeReview ? (
                    <button
                      type="button"
                      onClick={clearCurrentAnswer}
                      disabled={closingSession}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 transition-all hover:bg-slate-50 hover:text-slate-700"
                    >
                      <RotateCcw size={12} />
                      <span>{isBasque ? 'Erantzuna ezabatu' : 'Borrar respuesta'}</span>
                    </button>
                  ) : null}
                  {!isMistakeReview ? (
                    <button
                      type="button"
                      onClick={() => toggleDoubtFlag()}
                      disabled={closingSession}
                      aria-pressed={isCurrentQuestionFlagged}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider transition-all ${
                        isCurrentQuestionFlagged
                          ? 'border-amber-300 bg-amber-50 text-amber-800 shadow-sm'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                      }`}
                    >
                      <Flag size={13} className={isCurrentQuestionFlagged ? 'fill-amber-500 text-amber-600' : ''} />
                      <span>{isCurrentQuestionFlagged ? (isBasque ? 'Zalantzan' : 'En duda') : (isBasque ? 'Zalantza' : 'Duda')}</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <h2 className={`${questionTextSizeClass} flex min-w-0 items-start gap-1.5 break-words font-semibold leading-[1.55] text-slate-900`}>
                {currentQuestion.auditIncident && <span role="img" aria-label={isBasque ? 'Gorabehera duen galdera' : 'Pregunta con incidencia'} className="shrink-0 font-black text-amber-600">*</span>}
                <div className="min-w-0 flex-1">
                {canActiveStudyCurrent ? (
                  <HighlightableText
                    text={currentQuestion.text}
                    highlights={highlightsMap[currentQuestion.id] ?? []}
                    onAddHighlight={(hl) =>
                      void addHighlight(currentQuestion.id, hl, {
                        contentType: 'question',
                        category: currentQuestion.category ?? null,
                      })
                    }
                    onRemoveHighlight={(id) =>
                      void removeHighlight(currentQuestion.id, id, {
                        contentType: 'question',
                        category: currentQuestion.category ?? null,
                      })
                    }
                    readOnly={false}
                    maxSelectionChars={120}
                  />
                ) : selectedAnswer === null && !isMistakeReview ? (
                  <HighlightableText
                    text={currentQuestion.text}
                    highlights={
                      showMarks
                        ? [...(highlightsMap[currentQuestion.id] ?? []), ...ephemeralHighlights]
                        : ephemeralHighlights
                    }
                    onAddHighlight={(hl) =>
                      setEphemeralHighlights((prev) => [
                        ...prev,
                        {
                          ...hl,
                          id: `ephemeral-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                        },
                      ])
                    }
                    onRemoveHighlight={(id) =>
                      setEphemeralHighlights((prev) => prev.filter((item) => item.id !== id))
                    }
                    ephemeral={true}
                    maxSelectionChars={120}
                  />
                ) : showMarks ? (
                  <HighlightableText
                    text={currentQuestion.text}
                    highlights={highlightsMap[currentQuestion.id] ?? []}
                    onAddHighlight={() => {}}
                    onRemoveHighlight={() => {}}
                    readOnly={true}
                    maxSelectionChars={120}
                  />
                ) : (
                  currentQuestion.text
                )}
                </div>
              </h2>
              {selectedAnswer === null && !isMistakeReview && ephemeralHighlights.length > 0 ? (
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                  <span>
                    {isBasque
                      ? 'Zirriborro-azpimarrak · erantzutean ezabatuko dira'
                      : 'Subrayado borrador · se borrará al responder'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEphemeralHighlights([])}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-black text-slate-600 hover:bg-slate-50"
                  >
                    {isBasque ? 'Garbitu' : 'Limpiar'}
                  </button>
                </div>
              ) : null}
              {currentQuestion.auditIncident && <p className="mt-2 text-sm font-medium text-amber-800">{currentQuestion.auditSeverity === 'warning' ? (isBasque ? 'Erantzun balioztatua araudi-oharrarekin. Ikusi azalpena.' : 'Respuesta validada con advertencia normativa. Consulta la explicación.') : currentQuestion.auditSeverity === 'pending' ? (isBasque ? 'Dokumentazioaren zain: gordetako erantzuna ez dago balioztatuta. Ikusi azalpena.' : 'Pendiente de documentación: la letra registrada es orientativa y no está validada. Consulta la explicación.') : (isBasque ? 'Galdera gatazkatsua: bankuko erantzuna ez da zalantzarik gabekoa.' : 'Pregunta conflictiva: la clave registrada es operativa y puede no ser jurídicamente inequívoca. Consulta la explicación.')}</p>}
              {showNotes && !canActiveStudyCurrent ? (
                <div className="mt-3">
                  {(() => {
                    const note = notesMap[currentQuestion.id] ?? '';
                    const trimmed = String(note).trim();
                    if (!trimmed) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setNoteOpen((prev) => !prev)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-600 hover:bg-slate-50"
                      >
                        <Info size={14} className="text-indigo-600" />
                        {noteOpen
                          ? isBasque
                            ? 'Oharra ezkutatu'
                            : 'Ocultar nota'
                          : isBasque
                            ? 'Oharra ikusi'
                            : 'Ver nota'}
                      </button>
                    );
                  })()}
                </div>
              ) : null}
              {showNotes && !canActiveStudyCurrent && noteOpen ? (
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-700">
                  {notesMap[currentQuestion.id]}
                </div>
              ) : null}
            </div>

            {currentQuestion.correctAnswer == null ? (
              <div className="mx-4 mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 sm:mx-0">
                {isBasque ? 'Galdera honek ez du erantzun esleiturik. Erantzun dezakezu, baina ez da ebaluatuko eta ez da estatistiketan zenbatuko.' : 'Esta pregunta no tiene respuesta asignada. Puedes responderla, pero no se evaluará ni contará en las estadísticas.'}
              </div>
            ) : null}

            {isAnalysisMode && (selectedAnswer === null || isSimulacro) && !isMistakeReview ? (
              <div className="mx-4 mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-[11px] font-bold text-amber-900 sm:mx-0">
                <span className="inline-flex items-center gap-1.5">
                  <Highlighter size={13} className="shrink-0 text-amber-700" />
                  {isBasque
                    ? 'Analisi modua: azpimarratu enuntziatua eta aukerak zirriborro gisa · Sakatu A, B, C edo D erantzuteko'
                    : 'Modo Análisis: subraya enunciado y opciones en borrador · Pulsa A, B, C o D para responder'}
                </span>
                {ephemeralHighlights.length > 0 ||
                Object.values(ephemeralOptionHighlights).some((list) => list.length > 0) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEphemeralHighlights([]);
                      setEphemeralOptionHighlights({});
                    }}
                    className="rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-black text-amber-800 hover:bg-amber-100"
                  >
                    {isBasque ? 'Garbitu zirriborroa' : 'Limpiar borrador'}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="q-answer-stack flex flex-col flex-1 gap-2.5">
              {presentedOptions.map(({option, originalIndex: optionIndex, label}) => {
                const isSelected = selectedAnswer === option.id;
                const isAnswerCorrect = option.id === currentQuestion.correctAnswer;
                const isLockedAnswered = !isSimulacro && selectedAnswer !== null;
                const isAnalysisInteractive = isAnalysisMode && !isLockedAnswered && !isMistakeReview;

                let itemClass = `q-answer-option relative flex w-full min-w-0 items-start justify-between gap-2 overflow-hidden text-left transition-colors group ${
                  isFocusMode ? 'p-3 sm:p-3.5' : 'p-3 sm:p-4'
                } `;

                if (selectedAnswer === null) {
                  itemClass += isAnalysisInteractive
                    ? 'bg-white hover:border-slate-300 border-slate-200'
                    : 'bg-white hover:bg-indigo-50/40 hover:border-indigo-300 cursor-pointer border-slate-200';
                } else if (isSimulacro) {
                  itemClass += isSelected
                    ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                    : 'bg-white text-slate-700 border-slate-200';
                } else if (currentQuestion.correctAnswer == null) {
                  itemClass += isSelected ? 'bg-indigo-50 text-indigo-900 border-indigo-200' : 'bg-white text-slate-700 border-slate-200';
                } else if (isSelected) {
                  itemClass += isAnswerCorrect
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    : 'bg-rose-50 text-rose-900 border-rose-200';
                } else if (isAnswerCorrect) {
                  itemClass += 'bg-emerald-50/40 text-emerald-800 border-emerald-200';
                } else {
                  itemClass += 'bg-white text-slate-700 border-slate-200';
                }

                const answerKey = `${currentQuestion.id}_ans_${optionIndex}`;
                const optionEphemeralList = ephemeralOptionHighlights[optionIndex] ?? [];
                const letterBadgeClass = `flex flex-shrink-0 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${isFocusMode ? 'h-8 w-8' : 'h-9 w-9'} ${
                  (isSimulacro || currentQuestion.correctAnswer == null) && isSelected
                    ? 'bg-indigo-600 text-white'
                    : isSelected
                      ? isAnswerCorrect
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                      : !isSimulacro && isAnswerCorrect && selectedAnswer !== null
                        ? 'bg-emerald-600 text-white'
                        : isAnalysisInteractive
                          ? 'bg-white text-indigo-700 border-2 border-indigo-300 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 cursor-pointer'
                          : selectedAnswer === null
                            ? 'bg-white text-slate-500 border border-slate-200 group-hover:border-indigo-400 group-hover:text-indigo-600'
                            : 'bg-slate-100 text-slate-600'
                }`;

                const optionInner = (
                  <>
                    {isSelected && (
                      <div
                        className={`absolute left-0 top-0 bottom-0 w-1 ${
                          isSimulacro || currentQuestion.correctAnswer == null ? 'bg-indigo-600' : isAnswerCorrect ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                    )}

                    <div className={`relative z-10 flex min-w-0 flex-1 items-start ${isFocusMode ? 'gap-3' : 'gap-3 sm:gap-4'}`}>
                      {isAnalysisInteractive ? (
                        <button
                          type="button"
                          onClick={() => handleAnswer(option.id)}
                          disabled={closingSession || waitingForCase}
                          aria-label={`${isBasque ? 'Erantzun aukera' : 'Responder opción'} ${label.toUpperCase()}`}
                          className={letterBadgeClass}
                        >
                          {label.toUpperCase()}
                        </button>
                      ) : (
                        <span className={letterBadgeClass}>
                          {label.toUpperCase()}
                        </span>
                      )}{' '}
                      <span
                        onMouseDown={(event) => {
                          if (canActiveStudyCurrent || isAnalysisInteractive) event.stopPropagation();
                        }}
                        onClick={(event) => {
                          if (canActiveStudyCurrent || isAnalysisInteractive) event.stopPropagation();
                        }}
                        className={`min-w-0 break-words select-text font-medium leading-relaxed transition-colors ${answerTextSizeClass} ${
                          isSelected || (!isSimulacro && isAnswerCorrect && selectedAnswer !== null) ? 'text-inherit' : 'text-slate-600'
                        }`}
                      >
                        {canActiveStudyCurrent ? (
                          <HighlightableText
                            text={option.text}
                            highlights={highlightsMap[answerKey] ?? []}
                            onAddHighlight={(hl) =>
                              void addHighlight(currentQuestion.id, hl, {
                                contentType: 'answer',
                                answerIndex: optionIndex,
                                category: currentQuestion.category ?? null,
                              })
                            }
                            onRemoveHighlight={(id) =>
                              void removeHighlight(currentQuestion.id, id, {
                                contentType: 'answer',
                                answerIndex: optionIndex,
                                category: currentQuestion.category ?? null,
                              })
                            }
                            readOnly={false}
                            maxSelectionChars={90}
                          />
                        ) : isAnalysisInteractive ? (
                          <HighlightableText
                            text={option.text}
                            highlights={
                              showMarks
                                ? [...(highlightsMap[answerKey] ?? []), ...optionEphemeralList]
                                : optionEphemeralList
                            }
                            onAddHighlight={(hl) =>
                              setEphemeralOptionHighlights((prev) => ({
                                ...prev,
                                [optionIndex]: [
                                  ...(prev[optionIndex] ?? []),
                                  {
                                    ...hl,
                                    id: `ephemeral-opt-${optionIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                                  },
                                ],
                              }))
                            }
                            onRemoveHighlight={(id) =>
                              setEphemeralOptionHighlights((prev) => ({
                                ...prev,
                                [optionIndex]: (prev[optionIndex] ?? []).filter(
                                  (item) => item.id !== id,
                                ),
                              }))
                            }
                            ephemeral={true}
                            maxSelectionChars={90}
                          />
                        ) : showMarks ? (
                          <HighlightableText
                            text={option.text}
                            highlights={highlightsMap[answerKey] ?? []}
                            onAddHighlight={() => {}}
                            onRemoveHighlight={() => {}}
                            readOnly={true}
                            maxSelectionChars={90}
                          />
                        ) : (
                          option.text
                        )}
                      </span>
                    </div>

                    <div className="relative z-10 shrink-0">
                      {selectedAnswer !== null && !isSimulacro && currentQuestion.correctAnswer != null && (
                        <div>
                          {isSelected && !isAnswerCorrect && (
                            <XCircle className="text-rose-500 flex-shrink-0" size={24} />
                          )}
                          {isAnswerCorrect && (
                            <CheckCircle2 className="text-emerald-500 flex-shrink-0" size={26} />
                          )}
                        </div>
                      )}
                    </div>
                  </>
                );

                // When answered in non-simulacro mode OR in Analysis mode, render as a non-button container so browsers allow text selection for highlighting
                if (isLockedAnswered || isAnalysisInteractive) {
                  return (
                    <div
                      key={option.id}
                      role="group"
                      aria-label={`${label.toUpperCase()}. ${option.text}${isLockedAnswered && currentQuestion.correctAnswer != null ? isAnswerCorrect ? (isBasque ? ' · Erantzun zuzena' : ' · Respuesta correcta') : isSelected ? (isBasque ? ' · Zure erantzun okerra' : ' · Tu respuesta incorrecta') : '' : ''}`}
                      className={`${itemClass} select-text`}
                    >
                      {optionInner}
                    </div>
                  );
                }

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleAnswer(option.id)}
                    disabled={closingSession || waitingForCase}
                    aria-pressed={isSelected}
                    aria-label={`${label.toUpperCase()} ${option.text}`}
                    className={itemClass}
                  >
                    {optionInner}
                  </button>
                );
              })}
            </div>

            {showExplanation && !isSimulacro && (
              <div className="border-t border-slate-200 pt-3 sm:pt-4">
                <button
                  type="button"
                  onClick={() => setManualExplanationOpen((open) => !open)}
                  aria-expanded={manualExplanationOpen}
                  aria-controls={explanationId}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <Info size={16} aria-hidden="true" />
                  {manualExplanationOpen ? (isBasque ? 'Ezkutatu' : 'Ocultar') : (isBasque ? 'Azalpena ikusi' : 'Ver explicación')}
                </button>
                <div id={explanationId} hidden={!manualExplanationOpen}>
                {manualExplanationOpen ? (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-800 sm:p-5">
                    <QuestionExplanation
                      question={currentQuestion}
                      curriculum={activityCurriculum}
                      presentationOrder={presentedOptions.map(entry => entry.option.id)}
                      historicalOrder={answerPresentation.provenance==='reconstructed'||!hasRecordedSource(currentQuestion,answerPresentation)}
                      highlights={
                        canActiveStudyCurrent || showMarks
                          ? highlightsMap[`${currentQuestion.id}_exp`] ?? []
                          : []
                      }
                      onAddHighlight={(hl) =>
                        void addHighlight(currentQuestion.id, hl, {
                          contentType: 'explanation',
                          category: currentQuestion.category ?? null,
                        })
                      }
                      onRemoveHighlight={(id) =>
                        void removeHighlight(currentQuestion.id, id, {
                          contentType: 'explanation',
                          category: currentQuestion.category ?? null,
                        })
                      }
                      readOnly={!canActiveStudyCurrent}
                      emptyLabel={isBasque ? 'Ez dago azalpenik.' : 'Sin explicación disponible.'}
                    />
                    {officialMetadata ? (
                      <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600">
                        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                          Respuesta oficial
                        </div>
                        <div className="mt-1 text-slate-900">{currentQuestion.correctAnswer?.toUpperCase() ?? 'Sin respuesta asignada'}</div>
                        <div className="mt-3 text-xs leading-relaxed text-slate-500">
                          Fuente: {officialMetadata.sourceTitle}
                          {officialMetadata.sourceInstitution ? ` · ${officialMetadata.sourceInstitution}` : ''}
                          {officialMetadata.sourceYear != null ? ` · ${officialMetadata.sourceYear}` : ''}
                          {officialMetadata.sourceThemeNumber != null ? ` · Tema ${officialMetadata.sourceThemeNumber}` : ''}
                          { ` · Pregunta ${officialMetadata.officialQuestionNumber}` }
                          {officialMetadata.licenseLabel ? ` · Licencia: ${officialMetadata.licenseLabel}` : ''}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                </div>
              </div>
            )}

            {canActiveStudyCurrent ? (
              <div className="px-4 sm:px-0 pt-3">
                  <p className="text-xs font-medium text-slate-500">
                    {isBasque
                      ? 'Hautatu testua azpimarratzeko'
                      : 'Selecciona texto para subrayar'}
                  </p>

                {(notesMap[currentQuestion.id] ?? '').trim() ? (
                  <div className="mt-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                    <span className="font-black text-amber-800">
                      {isBasque ? 'Zure oharra: ' : 'Tu nota: '}
                    </span>
                    {notesMap[currentQuestion.id]}
                  </div>
                ) : null}

              </div>
            ) : null}


          </>
        )}
      </div>

      {closingSession ? (
        <div className="flex justify-end px-4 sm:px-0">
          <button
            disabled
            className="flex min-w-[240px] items-center justify-center gap-3 rounded-2xl bg-slate-900 px-6 py-4 font-bold text-white shadow-lg shadow-slate-900/10 cursor-wait sm:min-w-[260px] sm:px-8"
          >
            <Loader2 size={20} className="animate-spin" />
            {isBasque ? 'Saioa ixten...' : 'Cerrando sesión...'}
          </button>
        </div>
      ) : (
        <>
          <div className="q-practice-nav hidden flex-wrap items-center justify-between gap-3 pt-1 mb-safe sm:flex">
            {!isFocusMode ? (
              <button
                onClick={prevQuestion}
                disabled={closingSession || currentIndex === 0}
                className={`q-button flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  closingSession || currentIndex === 0
                    ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                    : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-100 shadow-sm'
                }`}
              >
                <ChevronLeft size={20} />
                <span>{isBasque ? 'Aurrekoa' : 'Anterior'}</span>
              </button>
            ) : null}

            {isFocusMode ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setIsFocusMode(false); onFocusChange?.(false); }}
                  disabled={closingSession}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                    closingSession
                      ? 'cursor-not-allowed text-slate-300'
                      : 'text-slate-500 hover:bg-white hover:text-slate-600'
                  }`}
                >
                  <XCircle size={15} />
                  <span>{isBasque ? 'Irten Focus modutik' : 'Salir de Focus'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnalysisMode((prev) => !prev)}
                  disabled={closingSession}
                  aria-pressed={isAnalysisMode}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                    closingSession
                      ? 'cursor-not-allowed border-transparent text-slate-300'
                      : isAnalysisMode
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-amber-50 hover:text-amber-700'
                  }`}
                >
                  <Highlighter size={13} />
                  <span>{isBasque ? 'Analisia' : 'Análisis'}</span>
                </button>
                {!isMistakeReview ? (
                  <button
                    type="button"
                    onClick={() => setIsGridOpen((prev) => !prev)}
                    disabled={closingSession}
                    aria-expanded={isGridOpen}
                    aria-label={isBasque ? 'Galderen mapa' : 'Mapa de preguntas'}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-black uppercase tracking-widest transition-all ${
                      isGridOpen
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <LayoutGrid size={13} />
                    <span>{currentIndex + 1} / {activeQuestions.length}</span>
                    {flaggedCount > 0 ? (
                      <span className="ml-0.5 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800">
                        <Flag size={10} className="fill-amber-500 text-amber-600" />
                        {flaggedCount}
                      </span>
                    ) : null}
                  </button>
                ) : null}
                <div
                  role="group"
                  aria-label={isBasque ? 'Testuaren tamaina' : 'Tamaño del texto'}
                  className="flex items-center rounded-xl border border-slate-200 bg-white/70 p-1"
                >
                  {([
                    { id: 'compact', label: 'A', className: 'text-[11px]' },
                    { id: 'normal', label: 'A', className: 'text-sm' },
                    { id: 'large', label: 'A', className: 'text-lg' },
                  ] as const).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setFocusTextSize(option.id)}
                      aria-pressed={focusTextSize === option.id}
                      aria-label={
                        option.id === 'compact'
                          ? isBasque ? 'Testu trinkoa' : 'Texto compacto'
                          : option.id === 'normal'
                            ? isBasque ? 'Testu normala' : 'Texto normal'
                            : isBasque ? 'Testu handia' : 'Texto grande'
                      }
                      title={
                        option.id === 'compact'
                          ? isBasque ? 'Trinkoa' : 'Compacto'
                          : option.id === 'normal'
                            ? isBasque ? 'Normala' : 'Normal'
                            : isBasque ? 'Handia' : 'Grande'
                      }
                      className={`flex h-7 w-8 items-center justify-center rounded-lg font-black transition-colors ${option.className} ${
                        focusTextSize === option.id
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-600'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <button
              onClick={nextQuestion}
              disabled={closingSession || (isMistakeReview && selectedAnswer === null)}
              className={`q-button flex items-center gap-2 px-5 py-2.5 text-sm font-semibold transition-colors ${
                closingSession
                  ? 'bg-slate-900 text-white cursor-wait'
                  : isMistakeReview && selectedAnswer === null
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : selectedAnswer === null && currentIndex < activeQuestions.length - 1
                      ? 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {closingSession ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  <span>{isBasque ? 'Saioa ixten...' : 'Cerrando sesión...'}</span>
                </>
              ) : (
                <>
                  <span>
                    {isMistakeReview
                      ? mistakeReview?.kind === 'all' && currentIndex === activeQuestions.length - 1
                        ? isBasque ? 'Errepasoa amaitu' : 'Terminar repaso'
                        : isBasque ? 'Errepasoa jarraitu' : 'Continuar repaso'
                      : currentIndex === activeQuestions.length - 1
                        ? isBasque ? 'Amaitu' : 'Finalizar'
                        : selectedAnswer === null
                          ? isBasque ? 'Zuri utzi' : 'Dejar en blanco'
                          : isBasque ? 'Hurrengoa' : 'Siguiente'}
                  </span>
                  <ChevronRight size={20} aria-hidden="true" />
                </>
              )}
            </button>
            </div>
          </div>

          {/* ÚNICA NAVEGACIÓN EN MÓVIL (flotante) */}
          {!closingSession && (
            <div className="q-practice-bottom fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white px-3 pt-2 sm:hidden">
              <div className="mx-auto flex max-w-lg items-center gap-2">
                {currentIndex > 0 && !isFocusMode && (
                  <button
                    type="button"
                    onClick={prevQuestion}
                    className="q-button q-button--secondary flex shrink-0 items-center justify-center px-3 py-2.5"
                    aria-label={isBasque ? 'Aurrekoa' : 'Anterior'}
                  >
                    <ChevronLeft size={22} className="relative -left-[1px]" aria-hidden="true" />
                  </button>
                )}
                
                <button
                  type="button"
                  onClick={nextQuestion}
                  disabled={closingSession || (isMistakeReview && selectedAnswer === null)}
                  className="q-button q-button--primary flex min-w-0 flex-1 items-center justify-center gap-2 px-4 py-3 text-sm"
                >
                  {isMistakeReview
                    ? mistakeReview?.kind === 'all' && currentIndex === activeQuestions.length - 1
                      ? isBasque ? 'Errepasoa amaitu' : 'Terminar repaso'
                      : isBasque ? 'Errepasoa jarraitu' : 'Continuar repaso'
                    : currentIndex === activeQuestions.length - 1
                      ? isBasque ? 'Testa amaitu' : 'Finalizar test'
                      : selectedAnswer === null
                        ? isBasque ? 'Zuri utzi' : 'Dejar en blanco'
                        : isBasque ? 'Hurrengo galdera' : 'Siguiente'}
                  <ChevronRight size={20} className="relative left-[1px]" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {exitConfirmOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="test-exit-confirm-title"
        >
          <div
            ref={exitConfirmDialogRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 outline-none"
          >
            <div className="space-y-1.5">
              <h2
                id="test-exit-confirm-title"
                className="text-lg font-black tracking-tight text-slate-900"
              >
                {isBasque ? 'Testetik irten nahi duzu?' : '¿Quieres salir del test?'}
              </h2>
              <p className="text-sm font-medium leading-relaxed text-slate-600">
                {goldGuided
                  ? `Llevas ${answeredCount} de ${activeQuestions.length} preguntas respondidas. ${saveFailed?'El borrador no se ha podido guardar en este dispositivo.':'Puedes retomar el bloque en este dispositivo; las respuestas no se enviarán hasta finalizar.'}`
                  : isBasque
                  ? `${answeredCount} ${answeredCount === 1 ? 'galdera erantzun duzu' : 'galdera erantzun dituzu'} (${activeQuestions.length}tik). Gorde gabe irteten bazara, saio hau ez da estatistiketan zenbatuko.`
                  : `Llevas ${answeredCount} de ${activeQuestions.length} ${answeredCount === 1 ? 'pregunta respondida' : 'preguntas respondidas'}. Si sales sin guardar, esta sesión no contará en tus estadísticas.`}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={closeExitDialog}
                className="w-full rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-black text-white transition hover:bg-indigo-700"
              >
                {isBasque ? 'Testean jarraitu' : 'Seguir en el test'}
              </button>
              <button
                type="button"
                onClick={() => {
                  closeExitDialog();
                  requestFinish();
                }}
                className="w-full rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-black text-indigo-700 transition hover:bg-indigo-100"
              >
                {isMistakeReview ? (isBasque ? 'Test nagusira itzuli' : 'Volver al test principal') : (isBasque ? 'Amaitu eta emaitzak ikusi' : 'Finalizar y ver resultados')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  discardDraft();
                  onCancel();
                }}
                className="w-full rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-bold text-rose-600 transition hover:bg-rose-50"
              >
                {goldGuided ? (saveFailed?'Salir sin guardar':'Pausar y salir') : isBasque ? 'Irten gorde gabe' : 'Salir sin guardar'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}


/** Only fresh, ordinary C1 sessions up to 100 items preflight the pilot.
 * The body mounts once; neither withdrawal nor asynchronous fetch can reorder an open test. */
export default function TestInterface(props: TestInterfaceProps) {
  const eligible = props.activityContext?.curriculum === 'gv_adm_c1_2026' &&
    props.mode === 'standard' && !props.attempt && !props.goldGuided && !props.localOnly &&
    Boolean(props.answerOrderSeed) && props.questions.length > 0 && props.questions.length <= 100;
  const [ready, setReady] = useState(!eligible);
  const [snapshot, setSnapshot] = useState<AnswerPresentationSnapshot>();
  const initial = useRef(props);
  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { controller.abort(); setReady(true); }, 2000);
    const p = initial.current;
    void loadPublishedQuestionExplanations(p.questions, p.activityContext!.curriculum, controller.signal)
      .then(approved => {
        if (controller.signal.aborted) return;
        if (approved.size) setSnapshot(createPilotAnswerPresentation(p.questions, p.answerOrderSeed!, approved));
        setReady(true);
      }).catch(() => { if (!controller.signal.aborted) setReady(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [eligible]);
  const goldContext = props.goldGuided ? props.activityContext : null;
  const [unverifiableGoldDraft] = useState(() => Boolean(goldContext &&
    hasGoldPracticeDraft(goldContext.userId,goldContext.sessionId) &&
    !readGoldPracticeDraft(goldContext.userId,goldContext.sessionId,props.questions)));
  if (unverifiableGoldDraft) return <div role="alert" className="p-6 space-y-3">
    <p>No se puede verificar la versión original de las preguntas. Tus respuestas guardadas se conservan sin recalcular la nota.</p>
    <button type="button" className="q-button q-button--primary" onClick={props.onPauseGold ?? props.onCancel}>Volver</button>
  </div>;
  if (!ready) return <div role="status" className="p-6 text-center">Preparando el test…</div>;
  return <TestInterfaceBody {...props} initialPilotPresentation={snapshot}/>;
}

import { buildHeaderStatusCopy, buildWeeklyDeltaLabel } from '../../lib/coachCopyV2';
import { calculateActiveDayStreakDetails } from '../../lib/practiceStatistics';
import type { CurriculumOption, DashboardBundle } from '../../lib/quantiaApi';
import type { AppLocale } from '../../lib/locale';
import type { SyllabusType } from '../../types';
import { startOfDay } from './shellDateUtils';
import type { ShellView as View } from './shellTypes';

export const CURRICULUM_STORAGE_KEY = 'quantia_curriculum';
export const LEGACY_CURRICULUM_STORAGE_KEY = 'osakitest_curriculum';

export type HomeHeroFinalModel = {
  label: string;
  title: string;
  description: string;
  ctaLabel: string;
};

export const toLocalDayKey = (value: string | null | undefined) => {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const curriculumHasActivity = (option: CurriculumOption) =>
  (option.sessionCount ?? 0) > 0 ||
  (option.answeredCount ?? 0) > 0 ||
  Boolean(option.lastStudiedAt);

export const normalizeCurriculumId = (value: string | null | undefined) =>
  String(value ?? '').trim().toLowerCase().replace(/_/g, '-');

export const isGoiTeknikariaCurriculum = (value: string | null | undefined) => {
  const normalized = normalizeCurriculumId(value);
  return normalized === 'goi-teknikaria' || normalized.startsWith('goi-teknikaria-');
};

export const computeGamification = (bundle: DashboardBundle | null, referenceDate = new Date()) => {
  if (!bundle) return { xp: 0, level: 1, streak: 0, activeToday: false };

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

  // Streak Logic: consecutive calendar days with at least 1 answered question
  const activeDays = new Set<string>();
  for (const s of recentSessions) {
    if ((Number(s.total) || 0) <= 0) continue;
    const dateStr = toLocalDayKey(s.finishedAt || s.startedAt || '');
    if (dateStr) activeDays.add(dateStr);
  }
  const scopedDaily = bundle.statsTelemetry?.scopedDaily;
  if (scopedDaily) {
    for (const [dayKey, counts] of Object.entries(scopedDaily)) {
      if ((counts.common.questions + counts.specific.questions) > 0) {
        activeDays.add(dayKey);
      }
    }
  }

  const localDetails = calculateActiveDayStreakDetails(activeDays, referenceDate);
  const serverStreak = bundle.observedPracticeSummary?.streak;
  const streak =
    typeof serverStreak === 'number' && Number.isFinite(serverStreak)
      ? Math.max(serverStreak, localDetails.streak)
      : localDetails.streak;

  return { xp, level, streak, activeToday: localDetails.activeToday };
};

export const computeHeaderStatus = (bundle: DashboardBundle | null, locale: AppLocale) => {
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
  const hasReliableReading =
    Boolean(learningV2?.observedAccuracySampleOk) || Boolean(pressureV2?.sampleOk);
  const sessionsCount = bundle?.practiceState.recentSessions.length ?? 0;
  const seenQuestions = learningV2?.seenQuestions ?? 0;
  const isFirstTimeUser = Boolean(bundle) && sessionsCount === 0 && seenQuestions === 0;

  const confidence =
    learningV2?.observedAccuracySampleOk && (learningV2?.observedAccuracyN ?? 0) >= 15
      ? learningV2.retentionSeenConfidenceFlag ?? 'medium'
      : pressureV2?.confidenceFlag ?? 'low';

  const dotClass = !hasReliableReading
    ? 'bg-indigo-400'
    : confidence === 'high'
      ? 'bg-emerald-500'
      : confidence === 'medium'
        ? 'bg-amber-500'
        : 'bg-rose-500';
  const headerCopy = buildHeaderStatusCopy({
    locale,
    readiness,
    hasReliableReading,
    confidence,
    backlogOverdueCount,
    weeklyQuestions,
    observedOk,
    observedAccuracy,
    pressureGapPct,
    isFirstTimeUser,
  });

  return {
    readiness,
    readingLabel: headerCopy.readingLabel,
    readinessLabel: headerCopy.readinessLabel,
    dotClass,
    sessions: sessionsCount,
  };
};

export const computeDashboardMetrics = (params: {
  bundle: DashboardBundle | null;
  locale: AppLocale;
  weekdayLabels: string[];
  statsSurfaceCopy: { line1: string; line2?: string | null };
  t: (es: string, eu: string) => string;
}) => {
  const { bundle, locale, weekdayLabels, statsSurfaceCopy, t } = params;
  if (!bundle) {
    return {
      totalProgress: null as number | null,
      commonProgress: null as number | null,
      specificProgress: null as number | null,
      weeklyQuestions: 0,
      accuracyRate: null as number | null,
      weakAreasBadge: undefined as string | undefined,
      weeklyInsightData: weekdayLabels.map((label) => ({ name: label, questions: 0 })),
      weeklyInsightSummary: t(
        'Todavía no hay movimiento suficiente para sacar una lectura útil de la semana.',
        'Oraindik ez dago nahikoa mugimendurik astearen irakurketa erabilgarria egiteko.',
      ),
      weeklyInsightDelta: t('Semana por arrancar', 'Astea hasteko dago'),
    };
  }

  const topicBreakdown = bundle.practiceState.learningDashboardV2?.topicBreakdown ?? [];
  const buildScopeProgress = (scope?: SyllabusType) => {
    let total = 0;
    let seen = 0;
    for (const topic of topicBreakdown) {
      if (scope && topic.scope !== scope) continue;
      const questionCount = topic.questionCount;
      const unseenCount = topic.unseenCount;
      if (typeof questionCount !== 'number' || typeof unseenCount !== 'number' ||
          !Number.isFinite(questionCount) || !Number.isFinite(unseenCount) ||
          questionCount <= 0 || unseenCount < 0 || unseenCount > questionCount) continue;
      total += questionCount;
      seen += questionCount - unseenCount;
    }
    if (total > 0) return Math.round((seen / total) * 100);
    return null;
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
  const bankTotal = learningV2?.totalQuestions;
  const bankSeen = learningV2?.seenQuestions;
  const totalProgress = typeof bankTotal === 'number' && bankTotal > 0 && Number.isFinite(bankTotal) &&
    typeof bankSeen === 'number' && Number.isFinite(bankSeen) && bankSeen >= 0 && bankSeen <= bankTotal
      ? Math.round(bankSeen / bankTotal * 100)
      : buildScopeProgress();
  const observedOk = Boolean(learningV2?.observedAccuracySampleOk) && (learningV2?.observedAccuracyN ?? 0) >= 15;
  const pressureOk = Boolean(pressureV2?.sampleOk) && (pressureV2?.learningQuestionN ?? 0) >= 15;

  const accuracyRate =
    observedOk && learningV2?.observedAccuracyRate != null && Number.isFinite(learningV2.observedAccuracyRate)
      ? Math.round(learningV2.observedAccuracyRate * 100)
      : pressureOk && pressureV2?.learningAccuracy != null && Number.isFinite(pressureV2.learningAccuracy)
        ? Math.round(pressureV2.learningAccuracy * 100)
        : null;

  return {
    totalProgress,
    commonProgress: buildScopeProgress('common'),
    specificProgress: buildScopeProgress('specific'),
    weeklyQuestions: currentWeekQuestions,
    accuracyRate,
    weakAreasBadge:
      bundle.weakCategories.length > 0
        ? t(
            bundle.weakCategories.length === 1 ? '1 tema' : `${bundle.weakCategories.length} temas`,
            `${bundle.weakCategories.length} gai`,
          )
        : undefined,
    weeklyInsightData: perDay,
    weeklyInsightSummary: [statsSurfaceCopy.line1, statsSurfaceCopy.line2].filter(Boolean).join(' '),
    weeklyInsightDelta: buildWeeklyDeltaLabel({
      locale,
      currentWeekQuestions,
      previousWeekQuestions,
    }),
  };
};

export const getMobileViewTitle = (
  currentView: View,
  isStudyView: boolean,
  isAdminView: boolean,
  t: (es: string, eu: string) => string,
) =>
  currentView === 'dashboard'
    ? t('Inicio', 'Hasiera')
    : isStudyView
      ? t('Estudio', 'Ikasketa')
      : currentView === 'test-selection'
        ? t('Realizar test', 'Testa egin')
        : currentView === 'stats'
          ? t('Estadísticas', 'Estatistikak')
          : currentView === 'test-results'
            ? t('Análisis', 'Analisia')
            : currentView === 'settings'
              ? t('Ajustes', 'Doikuntzak')
              : isAdminView
                ? t('Admin', 'Admin')
                : t('kuantia', 'kuantia');

export const getMobileViewSubtitle = (
  currentView: View,
  readingLabel: string,
  t: (es: string, eu: string) => string,
) => {
  if (currentView === 'dashboard') {
    return t('Dirección clara y siguiente paso', 'Norabide argia eta hurrengo pausoa');
  }
  if (currentView === 'study-bank') return t('Banco de preguntas', 'Galdera-bankua');
  if (currentView === 'study') return t('Sesiones de estudio', 'Ikasketa-saioak');
  if (currentView === 'study-notes') return t('Mis notas y subrayados', 'Nire oharrak eta azpimarrak');
  if (currentView === 'study-topics') return t('Temario', 'Gai-zerrenda');
  if (currentView === 'study-audio') return 'Kuantia Audio';
  if (currentView === 'study-memory') return 'Memoria';
  if (currentView === 'test-selection') {
    return t('Prepara el bloque exacto que quieres hacer', 'Prestatu egin nahi duzun bloke zehatza');
  }
  if (currentView === 'stats') {
    return t('Lectura ejecutiva de tu avance', 'Zure aurrerapenaren irakurketa exekutiboa');
  }
  if (currentView === 'test-results') {
    return t('Cierre útil antes del siguiente paso', 'Itxiera erabilgarria hurrengo pausoaren aurretik');
  }
  if (currentView === 'settings') {
    return t('Ajusta el plan real que puedes sostener', 'Doitu benetan eutsi diezaiokezun plana');
  }
  return readingLabel;
};

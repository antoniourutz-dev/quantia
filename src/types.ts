export type OptionKey = 'a' | 'b' | 'c' | 'd';
export type SyllabusType = 'common' | 'specific';
export type PracticeQuestionScope = SyllabusType;
export type PracticeQuestionScopeFilter = 'all' | PracticeQuestionScope;
export type PracticeMode =
  | 'standard'
  | 'quick_five'
  | 'weakest'
  | 'random'
  | 'review'
  | 'mixed'
  | 'simulacro'
  | 'anti_trap'
  | 'custom';

export type CoachPrimaryAction =
  | 'review'
  | 'standard'
  | 'simulacro'
  | 'anti_trap'
  | 'recovery'
  | 'push';

export type ExecutableSessionPlan = {
  source: 'coach';
  primaryAction: CoachPrimaryAction;
  mode: PracticeMode;
  syllabus: SyllabusType | null;
  questionCount: number | null;
  tone: 'rescue' | 'protect' | 'build' | 'push' | 'maintain';
  confidence: number;
  reasons: string[];
  dominantState?: string | null;
};

import { isGoiTeknikariaCurriculum, type AppLocale } from './lib/locale';
export type {
  GeneralLawArticle,
  GeneralLawArticleQuestionCountParams,
  GeneralLawArticleQuestionCounts,
  GeneralLawSelectionMode,
  GeneralLawTrainingSelection,
  PracticeFilters,
} from './types/generalLawTraining';
export type {
  OfficialAnswerKey,
  OfficialPastQuestion,
  OfficialPastQuestionArticleLink,
  OfficialQuestionFilters,
  OfficialQuestionSummary,
} from './types/officialPastQuestions';

export interface Option {
  id: OptionKey;
  text: string;
}

export type QuestionOriginLabel = 'Kuantia' | 'Externo';

export interface Question {
  studySectionKey?: string | null;
  studyLawReference?: string | null;
  originLabel?: QuestionOriginLabel;
  id: string;
  number: number | null;
  text: string;
  auditIncident?: boolean;
  auditSeverity?: 'conflict' | 'warning' | 'pending' | null;
  options: Option[];
  correctAnswer: OptionKey | null;
  explanation: string;
  syllabus: SyllabusType;
  category: string | null;
  questionScope: PracticeQuestionScope | null;
  generalLawId?: string | null;
  generalLawBlockId?: string | null;
  practiceSource?: 'editorial' | 'official';
  officialMetadata?: {
    sourceInstitution: string;
    sourceYear: number | null;
    sourceBody: string | null;
    sourceThemeNumber: number | null;
    officialQuestionNumber: number;
    lawShortTitle: string | null;
    blockTitle: string | null;
    licenseLabel: string | null;
    sourceTitle: string;
    articleLabels?: string[];
  } | null;
}

export interface GeneralLaw {
  id: string;
  lawKey: string | null;
  title: string;
  shortTitle: string | null;
  curriculumKey: string | null;
  status: string | null;
  sortOrder: number | null;
  publishedAt: string | null;
}

export interface GeneralLawBlock {
  id: string;
  lawId: string;
  law_id?: string;
  blockKey: string | null;
  block_key?: string | null;
  title: string;
  titleKey?: string | null;
  title_key?: string | null;
  titleLabel?: string | null;
  title_label?: string | null;
  chapterKey?: string | null;
  chapter_key?: string | null;
  chapterLabel?: string | null;
  chapter_label?: string | null;
  sectionKey?: string | null;
  section_key?: string | null;
  sectionLabel?: string | null;
  section_label?: string | null;
  sortOrder: number | null;
  sort_order?: number | null;
  trainingFocus?: string | null;
  training_focus?: string | null;
  minQuestionsForTraining?: number | null;
  min_questions_for_training?: number | null;
  status: string | null;
  questionCount: number | null;
  question_count?: number | null;
}

export interface QuestionBlockSelection {
  generalLawId: string;
  generalLawBlockIds: string[];
}

export interface AdminQuestionListItem {
  id: string;
  oppositionId: string | null;
  curriculum: string | null;
  curriculumKey: string | null;
  number: number | null;
  text: string;
  correctAnswer: OptionKey | null;
  syllabus: SyllabusType;
  category: string | null;
  lawReference: string | null;
  topic: string | null;
  languageCode: string | null;
  difficulty: number | null;
  updatedAt: string | null;
}

export interface AdminQuestionDetail extends AdminQuestionListItem {
  options: Option[];
  explanation: string;
  editorialExplanation: string | null;
  questionScopeKey: string | null;
  subjectKey: string | null;
  subjectId: string | null;
  scopeId: string | null;
  generalLawId: string | null;
  generalLawBlockId: string | null;
  generalLawQuestionType: string | null;
  dominantTrapType: string | null;
}

export interface AdminUserListItem {
  userId: string;
  email: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  currentUsername: string | null;
  activeOppositionId: string | null;
  activeCurriculum: string | null;
}

export interface AdminUserDetail extends AdminUserListItem {
  sessionsTotal: number | null;
  sessionsLast7d: number | null;
  accuracyRateLast7d: number | null;
  totalAnsweredLast7d: number | null;
}

export interface QuestionBankListItem {
  originLabel?: QuestionOriginLabel;
  id: string;
  number: number | null;
  correctAnswer: OptionKey | null;
  syllabus: SyllabusType;
  auditIncident?: boolean;
  auditSeverity?: 'conflict' | 'warning' | 'pending' | null;
}

export interface QuestionBankPage {
  items: QuestionBankListItem[];
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

/** Presentation metadata only: never used as an answer key. */
export interface AnswerPresentationSnapshot {
  version: 1 | 2 | 3;
  provenance: 'recorded' | 'reconstructed';
  entries: Record<string, { order: OptionKey[]; sourceKey: string }>;
}

export interface TestAnswer {
  questionId: string;
  selectedOption: OptionKey | null;
  correctOption: OptionKey | null;
  isCorrect: boolean;
  answeredAt: string;
  responseTimeMs: number | null;
  timeToFirstSelectionMs: number | null;
  changedAnswer: boolean;
  changedFromCorrect?: boolean;
}

export interface FinishedTestPayload {
  /** Presentation only: answer identities remain canonical. */
  answerOrderSeed?: string;
  answerPresentation?: AnswerPresentationSnapshot;
  score: number;
  answers: TestAnswer[];
  flaggedQuestionIds?: string[];
}

export interface TestResult {
  id: string;
  date: string;
  score: number;
  total: number;
  mode: PracticeMode;
  label: string;
}

export interface AccountIdentity {
  user_id: string;
  current_username: string;
  is_admin: boolean;
  player_mode: 'advanced' | 'generic';
  previous_usernames: string[];
  xp?: number;
  streak?: number;
  level?: number;
}

export interface PracticeSessionSummary {
  id: string;
  mode: PracticeMode;
  title: string;
  startedAt: string;
  finishedAt: string;
  score: number;
  total: number;
}

export type PracticeConfidenceFlag = 'low' | 'medium' | 'high';

export interface PracticeLearningDashboard {
  totalQuestions: number;
  seenQuestions: number;
  readiness: number;
  overdueCount: number;
  dailyReviewCapacity: number;
  dailyNewCapacity: number;
  examDate: string | null;
  focusMessage: string;
}

export interface PracticeLawBlockPerformance {
  blockId: string;
  title: string;
  trainingFocus?: string | null;
  questionCount?: number;
  consolidatedCount?: number;
  attempts: number;
  correctAttempts: number;
  accuracyRate: number;
}

export interface PracticeLawPerformance {
  ley_referencia: string;
  lawId?: string;
  shortTitle?: string | null;
  trainingIntent?: string | null;
  blocks?: PracticeLawBlockPerformance[];
  scope?: 'common' | 'specific' | 'unknown';
  attempts: number;
  questionCount?: number;
  consolidatedCount?: number;
  correctAttempts: number;
  accuracyRate: number;
}

export interface PracticeTopicPerformance {
  topicLabel: string;
  scope?: 'common' | 'specific' | 'unknown';
  attempts: number;
  questionCount?: number;
  consolidatedCount?: number;
  unseenCount?: number;
  fragileCount?: number;
  consolidatingCount?: number;
  solidCount?: number;
  masteredCount?: number;
  correctAttempts: number;
  accuracyRate: number;
}

export interface PracticeLearningDashboardV2 {
  totalQuestions: number;
  seenQuestions: number;
  coverageRate: number;
  observedAccuracyRate: number;
  observedAccuracyAvailable?: boolean;
  observedAccuracyN: number;
  observedAccuracyCiLow: number | null;
  observedAccuracyCiHigh: number | null;
  observedAccuracySampleOk: boolean;
  retentionSeenRate: number | null;
  retentionSeenN: number;
  retentionSeenConfidenceFlag: PracticeConfidenceFlag;
  unseenPriorRate: number;
  examReadinessRate: number;
  examReadinessAvailable?: boolean;
  examReadinessCiLow: number | null;
  examReadinessCiHigh: number | null;
  examReadinessConfidenceFlag: PracticeConfidenceFlag;
  backlogOverdueCount: number;
  fragileCount: number;
  consolidatingCount: number;
  solidCount: number;
  masteredCount: number;
  recommendedReviewCount: number;
  recommendedNewCount: number;
  recommendedTodayCount: number;
  recommendedMode: PracticeMode;
  focusMessage: string;
  lawBreakdown?: PracticeLawPerformance[];
  topicBreakdown?: PracticeTopicPerformance[];
}

export interface PracticePressureInsights {
  learningAccuracy: number | null;
  simulacroAccuracy: number | null;
  pressureGap: number | null;
  avgSimulacroFatigue: number | null;
  overconfidenceRate: number | null;
  recommendedMode: PracticeMode | null;
  pressureMessage: string;
}

export interface PracticePressureInsightsV2 {
  learningAccuracy: number | null;
  simulacroAccuracy: number | null;
  pressureGapRaw: number | null;
  learningSessionN: number;
  simulacroSessionN: number;
  learningQuestionN: number;
  simulacroQuestionN: number;
  avgSimulacroFatigue: number | null;
  overconfidenceRate: number | null;
  sampleOk: boolean;
  confidenceFlag: PracticeConfidenceFlag;
  recommendedMode: PracticeMode | null;
  pressureMessage: string;
}

export interface PracticeExamTarget {
  userId: string;
  curriculum: string;
  examDate: string | null;
  dailyReviewCapacity: number;
  dailyNewCapacity: number;
  updatedAt: string | null;
}

export interface PracticeCategoryRiskSummary {
  category: string;
  attempts: number;
  incorrectAttempts: number;
  rawFailRate: number | null;
  smoothedFailRate: number | null;
  baselineFailRate: number | null;
  excessRisk: number | null;
  sampleOk: boolean;
  confidenceFlag: PracticeConfidenceFlag;
}

export interface CloudPracticeState {
  recentSessions: PracticeSessionSummary[];
  learningDashboard: PracticeLearningDashboard | null;
  learningDashboardV2: PracticeLearningDashboardV2 | null;
  examTarget: PracticeExamTarget | null;
  pressureInsights: PracticePressureInsights | null;
  pressureInsightsV2: PracticePressureInsightsV2 | null;
}

export interface TopicPracticeContext {
  label: string;
  questions: Question[];
  randomize: boolean;
}

export interface ActivePracticeSession {
  /** Stable server-issued guided GOLD itinerary; never inferred from title. */
  goldJourneyId?: string;
  simulacroAttempt?: import('./lib/simulacroAttempt').SimulacroAttempt;
  topicPractice?: TopicPracticeContext;
  id: string;
  mode: PracticeMode;
  title: string;
  startedAt: string;
  questions: Question[];
  batchNumber: number;
  totalBatches: number;
  batchStartIndex: number | null;
  nextStandardBatchStartIndex: number | null;
  source?: 'coach' | 'manual';
  /** Actual question origins for the hybrid daily session; never a mastery estimate. */
  dailyPractice?: { reviewQuestionIds: string[]; focusQuestionIds: string[] };
  coach?: {
    primaryAction: CoachPrimaryAction;
    tone: ExecutableSessionPlan['tone'];
    confidence: number;
    reasons: string[];
    dominantState?: string | null;
  } | null;
  reviewPriority?: 'most_problematic' | null;
  frictionByQuestionId?: Record<
    string,
    {
      frictionScore: number;
      primaryTag: 'repeated_error' | 'recent_trouble' | 'pressure_trouble' | 'memory_fragile' | 'mixed';
    }
  > | null;
}

export const formatSyllabusLabel = (
  syllabus: SyllabusType,
  locale: AppLocale = 'es',
  options?: {
    curriculum?: string | null;
    variant?: 'default' | 'section' | 'compact' | 'summary';
  },
) => {
  if (isGoiTeknikariaCurriculum(options?.curriculum)) {
    return syllabus === 'common' ? 'Azterketa 2026 - Orokorra' : 'Azterketa 2026 - Espezifikoa';
  }

  const variant = options?.variant ?? 'default';

  if (variant === 'section') {
    if (locale === 'eu') {
      return syllabus === 'common' ? 'Gai-zerrenda arrunta' : 'Gai-zerrenda espezifikoa';
    }
    return syllabus === 'common' ? 'Temario Común' : 'Temario Específico';
  }

  if (variant === 'compact') {
    if (locale === 'eu') {
      return syllabus === 'common' ? 'Orokorra' : 'Espez.';
    }
    return syllabus === 'common' ? 'Común' : 'Espec.';
  }

  if (variant === 'summary') {
    if (locale === 'eu') {
      return syllabus === 'common' ? 'Zati arrunta' : 'Zati espezifikoa';
    }
    return syllabus === 'common' ? 'Parte común' : 'Parte específica';
  }

  if (locale === 'eu') {
    return syllabus === 'common' ? 'Orokorra' : 'Espezifikoa';
  }
  return syllabus === 'common' ? 'Común' : 'Específico';
};

export const formatModeLabel = (mode: PracticeMode, locale: AppLocale = 'es') => {
  switch (mode) {
    case 'mixed':
      return locale === 'eu' ? 'Egokitzailea' : 'Adaptativo';
    case 'simulacro':
      return locale === 'eu' ? 'Simulakroa' : 'Simulacro';
    case 'anti_trap':
      return locale === 'eu' ? 'Tranpa-kontra' : 'Anti-trampas';
    case 'custom':
      return locale === 'eu' ? 'Pertsonalizatua' : 'Personalizado';
    case 'quick_five':
      return locale === 'eu' ? 'Azkarra' : 'Rápida';
    case 'weakest':
      return locale === 'eu' ? 'Errepasoa' : 'Repaso';
    case 'review':
      return locale === 'eu' ? 'Berrikuspena' : 'Revisión';
    case 'random':
      return locale === 'eu' ? 'Ausazkoa' : 'Aleatorio';
    default:
      return locale === 'eu' ? 'Blokea' : 'Bloque';
  }
};


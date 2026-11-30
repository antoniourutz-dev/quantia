import type {
  AccountIdentity,
  CloudPracticeState,
  PracticeCategoryRiskSummary,
  PracticeSessionSummary,
} from '../../types';
import type { QuestionBlockPerformance } from '../questionBlockStats';
import type { ErrorRecoverySummary, StatsAttemptTelemetry } from '../statsInsights';

export type C1ObservedPracticeSummary = ErrorRecoverySummary & { streak: number };

export type DashboardBundle = {
  identity: AccountIdentity;
  practiceState: CloudPracticeState;
  activitySessions: PracticeSessionSummary[];
  questionsCount: number;
  weakCategories: PracticeCategoryRiskSummary[];
  questionBlocks: QuestionBlockPerformance[];
  statsTelemetry?: StatsAttemptTelemetry | null;
  observedPracticeSummary?: C1ObservedPracticeSummary | null;
  hydrationStatus?: 'primary' | 'hydrating' | 'ready' | 'error';
  telemetryError?: string | null;
};

export type CurriculumOption = {
  id: string;
  label: string;
  questionCount?: number | null;
  sessionCount?: number | null;
  answeredCount?: number | null;
  lastStudiedAt?: string | null;
};

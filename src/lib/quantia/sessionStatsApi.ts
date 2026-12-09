import { resolvePracticeSyncEndpoint } from '../practiceSyncEndpoint';
import { hasRecordedSource } from '../answerPresentation';
import type { AnswerPresentationSnapshot } from '../../types';
import { getSafeSupabaseSession, supabase } from '../supabaseClient';
import { createId } from '../id';
import { toOptionKey } from '../questionContracts';
import { selectQuestionsFromRandomCycle } from '../randomQuestionCycle';
import {
  selectAdaptiveQuestions,
  type AdaptiveQuestionActivity,
  type AdaptiveSelectionProfile,
} from '../adaptiveQuestionSelection';
import {
  buildQuestionBlockPerformance,
  filterAttemptsForMistakeReview,
  type MistakeReviewPeriod,
  type QuestionBlockAttempt,
  type QuestionBlockPerformance,
} from '../questionBlockStats';
import { getPendingQuestionActivity, syncQuestionActivity } from '../questionActivity';
import { mergePracticeSessionHistory, type PracticeActivitySummaryRow } from '../practiceStatistics';
import {
  buildStatsAttemptTelemetry,
  type StatsAttemptTelemetry,
  type TelemetryAttemptItem,
} from '../statsInsights';
import {
  enqueuePracticeSessionSync,
  readQueuedPracticeSessionSyncs,
  removeQueuedPracticeSessionSync,
  type PracticeSessionSyncPayload,
} from '../practiceSessionSyncQueue';
import {
  mapAccountIdentity,
  mapCategoryRiskSummary,
  mapLearningDashboard,
  mapLearningDashboardV2,
  mapPressureInsights,
  mapPressureInsightsV2,
  mapSession,
  normalizeQuestionScope,
  readNumber,
  readText,
} from '../quantiaMappers';
import type {
  AccountIdentity,
  ActivePracticeSession,
  CloudPracticeState,
  PracticeExamTarget,
  PracticeLearningDashboardV2,
  PracticeQuestionScopeFilter,
  PracticeSessionSummary,
  Question,
  TestAnswer,
} from '../../types';
import { DEFAULT_CURRICULUM } from './constants';
import type { C1ObservedPracticeSummary, DashboardBundle } from './types';
import { isC1TopicCurriculum } from '../c1TopicPractice';
import {
  getAccessTokenForFunctionsInvoke,
  isMissingColumnError,
  isMissingRelationError,
  isSchemaCacheSignatureError,
  mapPracticeCloudError,
  type PostgrestLikeError,
} from './cloudHelpers';
import {
  ATTEMPT_TABLE_SOURCES,
  SESSION_TABLE_SOURCES,
  buildCurriculumCandidates,
  buildNormalizedCurriculumCandidateSet,
  buildQuestionContentDedupKey,
  getCurriculumCategoryGroupLabel,
  getSchemaClient,
  hasSharedQuestionSources,
  isKnownMissingTableSource,
  markTableSourceMissing,
  readAttemptCorrectness,
  readOptionalBoolean,
  readOptionalNumber,
  resolveCurriculumCandidates,
  rowHasCurriculumMetadata,
  rowMatchesCurriculumCandidates,
  shouldUseExamSourceScopedTables,
  type TableSource,
} from './curriculumRegistry';
import {
  buildQuestionDedupKey,
  clearQuestionSnapshotCache,
  clearTopicOptionsCache,
  getQuestionCountFromTables,
  getQuestionSnapshotFromTables,
} from './questionQueries';
import { clearC1PracticalQuestionIdsCache } from '../c1QuestionKind';
import { clearC1TopicsCache } from '../c1TopicPractice';
import { clearQuestionBankCaches, getQuestionBankIndex } from './questionBankApi';
import { clearStudyLocalState } from './studyAnnotationsApi';
import { clearStudyTopicBodyCache } from '../../features/studyTopics/studyTopicsApi';

const STATS_CLOUD_CACHE_TTL_MS = 20_000;
let statsCacheEpoch = 0;
const cloudActivityRowsInFlight = new Map<string, Promise<Array<Record<string, unknown>>>>();
const cloudActivityRowsCache = new Map<
  string,
  { expiresAt: number; data: Array<Record<string, unknown>> }
>();
const practiceSessionsInFlight = new Map<string, Promise<PracticeSessionSummary[]>>();
const practiceSessionsCache = new Map<
  string,
  { expiresAt: number; data: PracticeSessionSummary[] }
>();
const cloudStatsInvalidators = new Set<(curriculum?: string) => void>();

export const registerCloudStatsInvalidator = (listener: (curriculum?: string) => void) => {
  cloudStatsInvalidators.add(listener);
  return () => {
    cloudStatsInvalidators.delete(listener);
  };
};

export const invalidateCloudStatsCaches = (curriculum?: string) => {
  statsCacheEpoch += 1;
  for (const listener of cloudStatsInvalidators) {
    try {
      listener(curriculum);
    } catch {
      // Ignore listener failures
    }
  }
  if (!curriculum) {
    cloudActivityRowsInFlight.clear();
    cloudActivityRowsCache.clear();
    practiceSessionsInFlight.clear();
    practiceSessionsCache.clear();
    return;
  }
  const aliasSet = buildNormalizedCurriculumCandidateSet(buildCurriculumCandidates(curriculum));
  aliasSet.add(String(curriculum).trim().toLowerCase());
  const matchesCurriculumKey = (cacheKey: string) => {
    const suffix = cacheKey.includes(':') ? cacheKey.slice(cacheKey.lastIndexOf(':') + 1) : cacheKey;
    return aliasSet.has(suffix.trim().toLowerCase());
  };
  for (const key of cloudActivityRowsCache.keys()) {
    if (matchesCurriculumKey(key)) cloudActivityRowsCache.delete(key);
  }
  for (const key of cloudActivityRowsInFlight.keys()) {
    if (matchesCurriculumKey(key)) cloudActivityRowsInFlight.delete(key);
  }
  for (const key of practiceSessionsCache.keys()) {
    if (matchesCurriculumKey(key)) practiceSessionsCache.delete(key);
  }
  for (const key of practiceSessionsInFlight.keys()) {
    if (matchesCurriculumKey(key)) practiceSessionsInFlight.delete(key);
  }
};

const sortSessionSummariesByRecency = <T extends { finishedAt?: string | null; startedAt?: string | null }>(
  rows: T[],
) =>
  [...rows].sort((left, right) => {
    const leftDate = Date.parse(left.finishedAt || left.startedAt || '');
    const rightDate = Date.parse(right.finishedAt || right.startedAt || '');
    if (Number.isFinite(leftDate) && Number.isFinite(rightDate)) return rightDate - leftDate;
    if (Number.isFinite(rightDate)) return 1;
    if (Number.isFinite(leftDate)) return -1;
    return 0;
  });

const getSessionTableRows = async (source: TableSource, limit: number, userId?: string | null) => {
  const baseQuery = () => {
    const query = getSchemaClient(source.schema).from(source.table).select('*');
    return userId ? query.eq('user_id', userId) : query;
  };

  const orderedQueries = [
    () => baseQuery().order('finished_at', { ascending: false, nullsFirst: false }).limit(limit),
    () => baseQuery().order('started_at', { ascending: false, nullsFirst: false }).limit(limit),
    () => baseQuery().limit(limit),
  ];

  for (const query of orderedQueries) {
    const { data, error } = await query();
    if (!error) {
      return { data: (data ?? []) as Array<Record<string, unknown>>, error: null as PostgrestLikeError | null };
    }
    if (isMissingColumnError(error)) continue;
    if (isMissingRelationError(error)) {
      markTableSourceMissing(source);
      return { data: [] as Array<Record<string, unknown>>, error };
    }
    return { data: [] as Array<Record<string, unknown>>, error };
  }

  return { data: [] as Array<Record<string, unknown>>, error: null as PostgrestLikeError | null };
};

const getRecentActivitySessions = async () => {
  let lastError: Error | null = null;
  const authSession = await getSafeSupabaseSession().catch(() => null);
  const userId = readText(authSession?.user?.id);
  if (!userId) return [];

  for (const source of SESSION_TABLE_SOURCES) {
    if (isKnownMissingTableSource(source)) continue;

    const { data, error } = await getSessionTableRows(source, 1000, userId);
    if (!error) {
      return sortSessionSummariesByRecency(
        ((data ?? []) as Array<Record<string, unknown>>).map(mapSession),
      );
    }

    if (isMissingRelationError(error)) {
      markTableSourceMissing(source);
      continue;
    }
    lastError = new Error(mapPracticeCloudError(error));
  }

  if (lastError) throw lastError;
  return [];
};

const mapPracticeActivitySummaryRow = (row: Record<string, unknown>): PracticeActivitySummaryRow => ({
  sessionId: readText(row.session_id) ?? '',
  questionId: readText(row.question_id) ?? '',
  mode: readText(row.mode),
  surface: readText(row.surface),
  viewedAt: readText(row.viewed_at) ?? '',
  answeredAt: readText(row.answered_at),
  isCorrect: readAttemptCorrectness(row.is_correct),
});

const fetchCloudQuestionActivityRowsUncached = async (curriculum: string, userId?: string) => {
  const candidates = await resolveCurriculumCandidates(curriculum).catch(() =>
    buildCurriculumCandidates(curriculum),
  );
  const rows: Array<Record<string, unknown>> = [];
  const pageSize = 1000;

  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from('user_question_activity')
      .select('event_id,user_id,session_id,surface,mode,question_id,question_number,question_scope,viewed_at,answered_at,is_correct')
      .in('curriculum', candidates)
      .order('viewed_at', { ascending: true })
      .range(from, from + pageSize - 1);
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) {
      if (isMissingRelationError(error)) return [];
      throw error;
    }
    const page = (data ?? []) as Array<Record<string, unknown>>;
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
};

export const getCloudQuestionActivityRows = async (curriculum: string, userId?: string) => {
  const normalized = String(curriculum ?? '').trim().toLowerCase() || DEFAULT_CURRICULUM;
  const cacheKey = `${userId ?? 'anon'}:${normalized}`;
  const cached = cloudActivityRowsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const inFlight = cloudActivityRowsInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const requestEpoch = statsCacheEpoch;
  const task = fetchCloudQuestionActivityRowsUncached(curriculum, userId)
    .then((data) => {
      if (requestEpoch === statsCacheEpoch) {
        cloudActivityRowsCache.set(cacheKey, {
          expiresAt: Date.now() + STATS_CLOUD_CACHE_TTL_MS,
          data,
        });
      }
      return data;
    })
    .finally(() => {
      cloudActivityRowsInFlight.delete(cacheKey);
    });

  cloudActivityRowsInFlight.set(cacheKey, task);
  return task;
};

const fetchPracticeSessionsUncached = async (curriculum: string): Promise<PracticeSessionSummary[]> => {
  let lastError: Error | null = null;
  const curriculumCandidates = await resolveCurriculumCandidates(curriculum).catch(() =>
    buildCurriculumCandidates(curriculum),
  );
  const normalizedCandidates = buildNormalizedCurriculumCandidateSet(curriculumCandidates);
  const authSession = await getSafeSupabaseSession().catch(() => null);
  const userId = readText(authSession?.user?.id);
  if (!userId) return [];
  await syncQuestionActivity({ userId, curriculum }).catch(() => undefined);
  const activityRowsPromise = getCloudQuestionActivityRows(curriculum, userId).catch(() => []);
  const pendingLocalRows: PracticeActivitySummaryRow[] = getPendingQuestionActivity({ userId, curriculum }).map(
    (event) => ({
      sessionId: event.sessionId,
      questionId: event.questionId,
      mode: event.mode,
      surface: event.surface,
      viewedAt: event.viewedAt,
      answeredAt: event.answeredAt,
      isCorrect: event.isCorrect,
    }),
  );

  for (const source of SESSION_TABLE_SOURCES) {
    if (isKnownMissingTableSource(source)) continue;

    const { data, error } = await getSessionTableRows(source, 1000, userId);

    if (!error) {
      const rows = (data ?? []) as Array<Record<string, unknown>>;
      const activityRows = [
        ...(await activityRowsPromise).map(mapPracticeActivitySummaryRow),
        ...pendingLocalRows,
      ];
      if (rows.length === 0) return mergePracticeSessionHistory([], activityRows);

      const rowsWithCurriculumMetadata = rows.filter(rowHasCurriculumMetadata);
      if (rowsWithCurriculumMetadata.length === 0) {
        return mergePracticeSessionHistory(rows.map(mapSession), activityRows);
      }

      return mergePracticeSessionHistory(
        rowsWithCurriculumMetadata
          .filter((row) => rowMatchesCurriculumCandidates(row, normalizedCandidates))
          .map(mapSession),
        activityRows,
      );
    }

    if (isMissingRelationError(error)) {
      markTableSourceMissing(source);
      continue;
    }
    lastError = new Error(mapPracticeCloudError(error));
  }

  if (lastError) throw lastError;
  return [];
};

const getPracticeSessions = async (curriculum: string): Promise<PracticeSessionSummary[]> => {
  const authSession = await getSafeSupabaseSession().catch(() => null);
  const userId = readText(authSession?.user?.id) ?? 'anonymous';
  const normalizedCurriculum = String(curriculum ?? '').trim().toLowerCase() || DEFAULT_CURRICULUM;
  const cacheKey = `${userId}:${normalizedCurriculum}`;
  const cached = practiceSessionsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const inFlight = practiceSessionsInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const requestEpoch = statsCacheEpoch;
  const task = fetchPracticeSessionsUncached(curriculum)
    .then((data) => {
      if (requestEpoch === statsCacheEpoch) {
        practiceSessionsCache.set(cacheKey, {
          expiresAt: Date.now() + STATS_CLOUD_CACHE_TTL_MS,
          data,
        });
      }
      return data;
    })
    .finally(() => {
      if (practiceSessionsInFlight.get(cacheKey) === task) {
        practiceSessionsInFlight.delete(cacheKey);
      }
    });

  practiceSessionsInFlight.set(cacheKey, task);
  return task;
};

const extractAttemptRows = (row: Record<string, unknown>): Array<Record<string, unknown>> => {
  const candidate =
    row.attempts ??
    row.attempt_rows ??
    row.attempts_json ??
    row.answers ??
    row.items ??
    null;
  if (Array.isArray(candidate)) {
    return candidate.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>;
  }
  if (typeof candidate === 'string') {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>;
      }
    } catch {
      return [];
    }
  }
  return [];
};

export type AttemptedQuestionRefs = {
  ids: Set<string>;
  dedupeKeys: Set<string>;
};

const buildAttemptQuestionDedupKey = (row: Record<string, unknown>) =>
  buildQuestionContentDedupKey({
    number: readOptionalNumber(
      row.question_number ??
        row.questionNumber ??
        row.numero ??
        row.number ??
        row.item_number ??
        row.itemNumber,
    ),
    category: readText(row.category ?? row.tema ?? row.topic ?? row.subject ?? row.ley_referencia),
    text: readText(
      row.statement ??
        row.question_text ??
        row.questionText ??
        row.text ??
        row.pregunta ??
        row.enunciado,
    ),
    correctAnswer: toOptionKey(
      row.correct_option ??
        row.correctOption ??
        row.correct_answer ??
        row.correctAnswer ??
        row.respuesta_correcta,
    ),
  });

const collectAttemptQuestionRefs = (row: Record<string, unknown>, target: AttemptedQuestionRefs) => {
  const directQuestionId = readText(
    row.question_id ??
      row.questionId ??
      row.pregunta_id ??
      row.preguntaId ??
      row.item_id ??
      row.itemId,
  );
  if (directQuestionId) target.ids.add(directQuestionId);

  const directDedupeKey = buildAttemptQuestionDedupKey(row);
  if (directDedupeKey) target.dedupeKeys.add(directDedupeKey);

  const attempts = extractAttemptRows(row);
  for (const attempt of attempts) {
    const nestedQuestionId = readText(attempt.question_id ?? attempt.questionId ?? attempt.id);
    if (nestedQuestionId) target.ids.add(nestedQuestionId);

    const nestedDedupeKey = buildAttemptQuestionDedupKey(attempt);
    if (nestedDedupeKey) target.dedupeKeys.add(nestedDedupeKey);
  }
};

const COMMON_PROGRESS_DEBUG_KEY = 'quantia.debug.common_progress.v1';

const isCommonProgressDebugEnabled = () => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(COMMON_PROGRESS_DEBUG_KEY) === '1';
  } catch {
    return false;
  }
};

export const getAttemptedQuestionRefsFromSessions = async (
  curriculum: string,
): Promise<AttemptedQuestionRefs | null> => {
  let lastError: Error | null = null;
  const authSession = await getSafeSupabaseSession().catch(() => null);
  const userId = readText(authSession?.user?.id);
  if (!userId) return null;

  const curriculumCandidates = await resolveCurriculumCandidates(curriculum).catch(() =>
    buildCurriculumCandidates(curriculum),
  );
  const normalizedCandidates = buildNormalizedCurriculumCandidateSet(curriculumCandidates);

  for (const source of ATTEMPT_TABLE_SOURCES) {
    if (isKnownMissingTableSource(source)) continue;

    const { data, error } = await getSchemaClient(source.schema)
      .from(source.table)
      .select('*')
      .eq('user_id', userId)
      .limit(source.table === 'practice_sessions' ? 1000 : 4000);

    if (!error) {
      const rows = (data ?? []) as unknown as Array<Record<string, unknown>>;
      if (rows.length === 0) continue;

      const rowsWithCurriculumMetadata = rows.filter(rowHasCurriculumMetadata);
      if (rowsWithCurriculumMetadata.length === 0) {
        continue;
      }

      const sourceRows = rowsWithCurriculumMetadata.filter((row) =>
        rowMatchesCurriculumCandidates(row, normalizedCandidates),
      );
      if (sourceRows.length === 0) continue;

      const attempted: AttemptedQuestionRefs = {
        ids: new Set<string>(),
        dedupeKeys: new Set<string>(),
      };
      for (const row of sourceRows) {
        collectAttemptQuestionRefs(row, attempted);
      }

      return attempted.ids.size > 0 || attempted.dedupeKeys.size > 0 ? attempted : null;
    }

    if (isMissingRelationError(error)) {
      markTableSourceMissing(source);
      continue;
    }
    lastError = new Error(mapPracticeCloudError(error));
  }

  if (lastError) return null;
  return null;
};

const getCloudSeenQuestionIds = async (curriculum: string): Promise<Set<string>> => {
  const { data, error } = await supabase.rpc('get_my_seen_question_ids', {
    p_curriculum: curriculum,
  });
  if (error) return new Set<string>();
  return new Set(
    ((data ?? []) as Array<Record<string, unknown>>)
      .map((row) => readText(row.question_id))
      .filter((id): id is string => Boolean(id)),
  );
};

export const getQuestionCoverageContext = async (bank: Question[] | Promise<Question[]>, curriculum: string) => {
  const session = await getSafeSupabaseSession().catch(() => null);
  const activityContext = session?.user?.id ? { userId: session.user.id, curriculum } : null;
  if (activityContext) await syncQuestionActivity(activityContext).catch(() => undefined);
  const [questions, attemptedRefs, cloudSeenIds, cloudActivity] = await Promise.all([
    bank,
    getAttemptedQuestionRefsFromSessions(curriculum).catch(() => null),
    activityContext ? getCloudSeenQuestionIds(curriculum) : Promise.resolve(new Set<string>()),
    activityContext ? getCloudQuestionActivityRows(curriculum, activityContext.userId).catch(() => []) : Promise.resolve([]),
  ]);
  const pendingActivity = activityContext ? getPendingQuestionActivity(activityContext) : [];
  const locallySeenIds = new Set(pendingActivity.map((event) => event.questionId));
  const seenIds = questions.flatMap((question) => {
    const dedupeKey = buildQuestionContentDedupKey({
      number: question.number,
      category: question.category,
      text: question.text,
      correctAnswer: question.correctAnswer,
    });
    return cloudSeenIds.has(question.id) ||
      locallySeenIds.has(question.id) ||
      attemptedRefs?.ids.has(question.id) ||
      Boolean(dedupeKey && attemptedRefs?.dedupeKeys.has(dedupeKey))
      ? [question.id]
      : [];
  });
  const activity: AdaptiveQuestionActivity[] = [
    ...cloudActivity.flatMap((event) => {
      const questionId = readText(event.question_id);
      const viewedAt = readText(event.viewed_at);
      if (!questionId || !viewedAt) return [];
      return [{
        questionId,
        viewedAt,
        isCorrect: readAttemptCorrectness(event.is_correct),
      }];
    }),
    ...pendingActivity.map((event) => ({
      questionId: event.questionId,
      viewedAt: event.viewedAt,
      isCorrect: event.isCorrect,
    })),
  ];
  return { seenIds, userId: session?.user?.id ?? 'anonymous', activity };
};

export const selectCoverageAwareQuestions = (params: {
  questions: Question[];
  count: number;
  storageKey: string;
  coverage: Awaited<ReturnType<typeof getQuestionCoverageContext>>;
  profile?: AdaptiveSelectionProfile;
}) => {
  const seenIds = new Set(params.coverage.seenIds);
  const hasUnseenQuestions = params.questions.some((question) => !seenIds.has(question.id));
  if (hasUnseenQuestions) {
    return selectQuestionsFromRandomCycle({
      questions: params.questions,
      count: params.count,
      storageKey: params.storageKey,
      historicallySeenIds: seenIds,
    });
  }

  return selectAdaptiveQuestions({
    questions: params.questions,
    count: params.count,
    activity: params.coverage.activity,
    profile: params.profile,
  });
};

const buildIdentityFromAuthUser = async (): Promise<AccountIdentity | null> => {
  const session = await getSafeSupabaseSession().catch(() => null);
  let user = session?.user ?? null;

  if (!user) {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    user = data.user;
  }

  const metadata = user.user_metadata ?? {};
  const email = readText(user.email);
  const emailUsername = email?.split('@')[0]?.trim() ?? null;
  const currentUsername =
    readText((metadata as Record<string, unknown>).current_username) ??
    readText((metadata as Record<string, unknown>).username) ??
    readText((metadata as Record<string, unknown>).preferred_username) ??
    emailUsername;

  if (!currentUsername) return null;

  return {
    user_id: user.id,
    current_username: currentUsername,
    is_admin: false,
    player_mode:
      String((metadata as Record<string, unknown>).player_mode ?? '').trim().toLowerCase() === 'generic'
        ? 'generic'
        : 'advanced',
    previous_usernames: [],
  };
};

export const getMyAccountIdentity = async (): Promise<AccountIdentity> => {
  const { data, error } = await supabase.schema('app').rpc('get_my_account_identity').maybeSingle();
  if (!error) {
    const identity = mapAccountIdentity(data);
    if (identity) return identity;
  }

  const fallbackIdentity = await buildIdentityFromAuthUser();
  if (fallbackIdentity) return fallbackIdentity;

  if (error) throw new Error(mapPracticeCloudError(error));
  throw new Error('No se ha podido cargar la identidad de la cuenta.');
};

const normalizeRpcCurriculum = (curriculum: string) =>
  isC1TopicCurriculum(curriculum) ? 'gv_adm_c1_2026' : curriculum;

export const getMyPracticeState = async (
  curriculum = DEFAULT_CURRICULUM,
  options?: { includeRecentSessions?: boolean },
): Promise<CloudPracticeState> => {
  const includeRecentSessions = options?.includeRecentSessions ?? true;
  const rpcCurriculum = normalizeRpcCurriculum(curriculum);
  const [recentSessions, learningDashboardResponse, examTargetResponse, pressureDashboardResponse] =
    await Promise.all([
      includeRecentSessions ? getPracticeSessions(curriculum) : Promise.resolve([]),
      supabase.schema('app').rpc('get_readiness_dashboard', { p_curriculum: rpcCurriculum }).maybeSingle(),
      supabase.schema('app').rpc('get_my_exam_target', { p_curriculum: rpcCurriculum }).maybeSingle(),
      supabase.schema('app').rpc('get_pressure_dashboard', { p_curriculum: rpcCurriculum }).maybeSingle(),
    ]);

  const { data: learningDashboardData, error: learningDashboardError } = learningDashboardResponse;
  const { data: examTargetData, error: examTargetError } = examTargetResponse;
  const { data: pressureInsightsData, error: pressureInsightsError } = pressureDashboardResponse;

  const examTarget =
    examTargetData && typeof examTargetData === 'object'
      ? {
          userId: String((examTargetData as Record<string, unknown>)['user_id'] ?? ''),
          curriculum: String((examTargetData as Record<string, unknown>)['curriculum'] ?? curriculum),
          examDate: readText((examTargetData as Record<string, unknown>)['exam_date']),
          dailyReviewCapacity: readNumber(
            (examTargetData as Record<string, unknown>)['daily_review_capacity'],
            35,
          ),
          dailyNewCapacity: readNumber(
            (examTargetData as Record<string, unknown>)['daily_new_capacity'],
            10,
          ),
          updatedAt: readText((examTargetData as Record<string, unknown>)['updated_at']),
        }
      : null;

  return {
    recentSessions,
    learningDashboard: learningDashboardError
      ? null
      : mapLearningDashboard((learningDashboardData ?? null) as Record<string, unknown> | null),
    learningDashboardV2: null,
    examTarget: examTargetError ? null : examTarget,
    pressureInsights: pressureInsightsError
      ? null
      : mapPressureInsights((pressureInsightsData ?? null) as Record<string, unknown> | null),
    pressureInsightsV2: null,
  };
};

export const getMyLearningDashboardV2 = async (curriculum = DEFAULT_CURRICULUM) => {
  const { data, error } = await supabase
    .schema('app')
    .rpc('get_readiness_dashboard_v2', { p_curriculum: normalizeRpcCurriculum(curriculum) })
    .maybeSingle();

  if (error) {
    if (isSchemaCacheSignatureError(error)) return null;
    throw new Error(mapPracticeCloudError(error));
  }

  return mapLearningDashboardV2((data ?? null) as Record<string, unknown> | null);
};

export const getMyPressureDashboardV2 = async (curriculum = DEFAULT_CURRICULUM) => {
  const { data, error } = await supabase
    .schema('app')
    .rpc('get_pressure_dashboard_v2', { p_curriculum: normalizeRpcCurriculum(curriculum) })
    .maybeSingle();

  if (error) {
    if (isSchemaCacheSignatureError(error)) return null;
    throw new Error(mapPracticeCloudError(error));
  }

  return mapPressureInsightsV2((data ?? null) as Record<string, unknown> | null);
};

export const getPracticeCatalogSummary = async (
  curriculum = DEFAULT_CURRICULUM,
  questionScope: PracticeQuestionScopeFilter = 'all',
) => {
  const loadFallbackSummary = async () => ({
    totalQuestions: await getQuestionCountFromTables(curriculum, questionScope),
  });

  if (hasSharedQuestionSources(curriculum, questionScope) || shouldUseExamSourceScopedTables(curriculum)) {
    return loadFallbackSummary();
  }

  const { data, error } = await supabase
    .schema('app')
    .rpc('get_practice_catalog_summary', {
      p_curriculum: curriculum,
      p_question_scope: questionScope,
    })
    .maybeSingle();

  if (!error) {
    const totalQuestions = readNumber((data as Record<string, unknown> | null)?.total_questions);
    if (totalQuestions > 0) {
      return { totalQuestions };
    }

    return loadFallbackSummary();
  }

  const fallbackSummary = await loadFallbackSummary();
  if (fallbackSummary.totalQuestions > 0) {
    return fallbackSummary;
  }

  throw new Error(mapPracticeCloudError(error));
};

export const getWeakCategorySummary = async (
  curriculum = DEFAULT_CURRICULUM,
  limit = 5,
  questionScope: PracticeQuestionScopeFilter = 'all',
) => {
  const { data, error } = await supabase.schema('app').rpc('get_category_risk_dashboard', {
    p_curriculum: curriculum,
    p_limit: limit,
    p_question_scope: questionScope,
  });

  if (error) {
    if (isSchemaCacheSignatureError(error)) return [];
    throw new Error(mapPracticeCloudError(error));
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map(mapCategoryRiskSummary);
};

export const updateMyExamTarget = async (input: {
  curriculum: string;
  examDate: string | null;
  dailyReviewCapacity: number;
  dailyNewCapacity: number;
}): Promise<PracticeExamTarget> => {
  const { curriculum, examDate, dailyReviewCapacity, dailyNewCapacity } = input;

  const payloadA = {
    p_curriculum: curriculum,
    p_exam_date: examDate,
    p_daily_review_capacity: dailyReviewCapacity,
    p_daily_new_capacity: dailyNewCapacity,
  };
  const payloadB = {
    p_curriculum: curriculum,
    p_exam_date: examDate,
    p_review_capacity: dailyReviewCapacity,
    p_new_capacity: dailyNewCapacity,
  };

  const rpcNames = ['set_my_exam_target', 'upsert_my_exam_target', 'update_my_exam_target'];
  const payloads = [payloadA, payloadB];

  for (const rpcName of rpcNames) {
    for (const rpcPayload of payloads) {
      const { data, error } = await supabase.schema('app').rpc(rpcName, rpcPayload).maybeSingle();
      if (!error) {
        const target =
          data && typeof data === 'object'
            ? {
                userId: String((data as Record<string, unknown>)['user_id'] ?? ''),
                curriculum: String((data as Record<string, unknown>)['curriculum'] ?? curriculum),
                examDate: readText((data as Record<string, unknown>)['exam_date']),
                dailyReviewCapacity: readNumber(
                  (data as Record<string, unknown>)['daily_review_capacity'] ??
                    (data as Record<string, unknown>)['p_daily_review_capacity'],
                  dailyReviewCapacity,
                ),
                dailyNewCapacity: readNumber(
                  (data as Record<string, unknown>)['daily_new_capacity'] ??
                    (data as Record<string, unknown>)['p_daily_new_capacity'],
                  dailyNewCapacity,
                ),
                updatedAt: readText((data as Record<string, unknown>)['updated_at']),
              }
            : null;
        if (target) return target;
        return {
          userId: '',
          curriculum,
          examDate,
          dailyReviewCapacity,
          dailyNewCapacity,
          updatedAt: new Date().toISOString(),
        };
      }

      if (!isSchemaCacheSignatureError(error)) {
        break;
      }
    }
  }

  throw new Error('No se ha podido guardar el objetivo de examen (RPC no disponible en Supabase).');
};

export const buildRandomPracticeSession = (questions: Question[]): ActivePracticeSession => ({
  id: createId(),
  mode: 'random',
  title: 'Sesión aleatoria',
  startedAt: new Date().toISOString(),
  questions,
  batchNumber: 1,
  totalBatches: 1,
  batchStartIndex: null,
  nextStandardBatchStartIndex: null,
});

export const buildPracticeSessionSyncPayload = (
  session: ActivePracticeSession,
  answers: TestAnswer[],
  curriculum = DEFAULT_CURRICULUM,
  presentation?: AnswerPresentationSnapshot,
): PracticeSessionSyncPayload => {
  const questionsById = new Map(session.questions.map((question) => [question.id, question]));
  const attempts = answers
    .map((answer) => {
      const question = questionsById.get(answer.questionId);
      if (!question || question.correctAnswer == null) return null;

      return {
        question_id: question.id,
        ...(presentation?.provenance === 'recorded' && hasRecordedSource(question, presentation)
          ? { answer_presentation: { version: presentation.version, provenance: 'recorded',
              ...presentation.entries[question.id] } } : {}),
        question_number: question.number,
        statement: question.text,
        category: question.category,
        question_scope: question.questionScope,
        explanation: question.explanation,
        selected_option: answer.selectedOption,
        correct_option: answer.correctOption,
        is_correct: answer.isCorrect,
        answered_at: answer.answeredAt,
        response_time_ms: answer.responseTimeMs,
        time_to_first_selection_ms: answer.timeToFirstSelectionMs,
        changed_answer: answer.changedAnswer,
        changed_from_correct: answer.changedFromCorrect ?? false,
        error_type_inferred: null,
      };
    })
    .filter((attempt): attempt is NonNullable<typeof attempt> => Boolean(attempt));

  return {
    session: {
      id: session.id,
      mode: session.mode,
      title: session.title,
      startedAt: session.startedAt,
      batchNumber: session.batchNumber,
      batchSize: session.questions.length,
      batchStartIndex: session.batchStartIndex,
      nextStandardBatchStartIndex: session.nextStandardBatchStartIndex,
    },
    attempts,
    curriculum,
  };
};

const invokePracticeSessionSync = async (payload: PracticeSessionSyncPayload) => {
  if (payload.attempts.length === 0) return { success: true, sync: { attemptsProcessed: 0 } };

  const accessToken = await getAccessTokenForFunctionsInvoke();
  const endpoint = await resolvePracticeSyncEndpoint(payload.curriculum, () => supabase.rpc('qa_editorial_pilot_enabled'));
  const { data, error } = await supabase.functions.invoke(endpoint, {
    body: payload,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) throw new Error(mapPracticeCloudError(error));
  return data;
};

const inFlightSyncSessionIds = new Set<string>();

export const enqueuePracticeSessionForSync = (
  session: ActivePracticeSession,
  answers: TestAnswer[],
  curriculum = DEFAULT_CURRICULUM,
  userId?: string | null,
  presentation?: AnswerPresentationSnapshot,
) => {
  if (!userId) return false;
  const payload = buildPracticeSessionSyncPayload(session, answers, curriculum, presentation);
  return enqueuePracticeSessionSync(userId, payload);
};

export const recordPracticeSessionInCloud = async (
  session: ActivePracticeSession,
  answers: TestAnswer[],
  curriculum = DEFAULT_CURRICULUM,
  userId?: string | null,
  presentation?: AnswerPresentationSnapshot,
) => {
  const payload = buildPracticeSessionSyncPayload(session, answers, curriculum, presentation);
  const queued = userId ? enqueuePracticeSessionSync(userId, payload) : false;

  if (inFlightSyncSessionIds.has(session.id)) {
    return null;
  }
  inFlightSyncSessionIds.add(session.id);
  try {
    const data = await invokePracticeSessionSync(payload);
    if (queued && userId) removeQueuedPracticeSessionSync(userId, session.id);
    invalidateCloudStatsCaches(curriculum);
    return data;
  } finally {
    inFlightSyncSessionIds.delete(session.id);
  }
};

const pendingPracticeSessionSyncs = new Map<string, Promise<{ synced: number; pending: number }>>();

export const retryPendingPracticeSessionsInCloud = async (userId: string) => {
  const running = pendingPracticeSessionSyncs.get(userId);
  if (running) return running;

  const task = (async () => {
    let synced = 0;
    for (const item of readQueuedPracticeSessionSyncs(userId)) {
      const sessionId = item.payload.session.id;
      if (inFlightSyncSessionIds.has(sessionId)) continue;
      inFlightSyncSessionIds.add(sessionId);
      try {
        await invokePracticeSessionSync(item.payload);
        removeQueuedPracticeSessionSync(userId, sessionId);
        invalidateCloudStatsCaches(item.payload.curriculum);
        synced += 1;
      } catch {
        // Se conserva en local para reintentarlo en la próxima sesión o recarga.
      } finally {
        inFlightSyncSessionIds.delete(sessionId);
      }
    }
    return { synced, pending: readQueuedPracticeSessionSyncs(userId).length };
  })().finally(() => pendingPracticeSessionSyncs.delete(userId));

  pendingPracticeSessionSyncs.set(userId, task);
  return task;
};

export const getRecentSessionsForHome = async (curriculum = DEFAULT_CURRICULUM) => {
  return getPracticeSessions(curriculum);
};

const getGranularAttemptRowsForCurriculum = async (curriculum: string) => {
  const authSession = await getSafeSupabaseSession().catch(() => null);
  const userId = readText(authSession?.user?.id);
  if (!userId) return [];

  const curriculumCandidates = await resolveCurriculumCandidates(curriculum).catch(() =>
    buildCurriculumCandidates(curriculum),
  );
  const normalizedCandidates = buildNormalizedCurriculumCandidateSet(curriculumCandidates);
  const sources: TableSource[] = [
    { schema: 'app', table: 'question_attempt_events' },
    { schema: 'app', table: 'practice_attempts' },
    { schema: 'app', table: 'practice_sessions' },
  ];

  for (const source of sources) {
    if (isKnownMissingTableSource(source)) continue;

    const runSourceQuery = async () => {
      if (source.table === 'question_attempt_events') {
        const focused = await getSchemaClient(source.schema)
          .from(source.table)
          .select('id,session_id,question_id,curriculum,is_correct,answered_at,response_time_ms,changed_answer,changed_from_correct')
          .eq('user_id', userId)
          .in('curriculum', curriculumCandidates)
          .order('answered_at', { ascending: false })
          .limit(1000);
        if (!focused.error || !isMissingColumnError(focused.error)) return focused;
      }

      const scoped = await getSchemaClient(source.schema)
        .from(source.table)
        .select('*')
        .eq('user_id', userId)
        .in('curriculum', curriculumCandidates)
        .limit(1000);
      if (!scoped.error || !isMissingColumnError(scoped.error)) return scoped;

      return getSchemaClient(source.schema)
        .from(source.table)
        .select('*')
        .eq('user_id', userId)
        .limit(1000);
    };

    const { data, error } = await runSourceQuery();
    if (error) {
      if (isMissingRelationError(error)) {
        markTableSourceMissing(source);
        continue;
      }
      continue;
    }

    const sourceRows = ((data ?? []) as Array<Record<string, unknown>>).filter(
      (row) => !rowHasCurriculumMetadata(row) || rowMatchesCurriculumCandidates(row, normalizedCandidates),
    );
    const attempts: Array<Record<string, unknown>> = [];
    for (const row of sourceRows) {
      const nestedAttempts = extractAttemptRows(row);
      if (nestedAttempts.length > 0) {
        const parentSessionId = readText(
          row.session_id ?? row.sessionId ?? row.practice_session_id ?? row.practiceSessionId ?? row.id,
        );
        attempts.push(...nestedAttempts.map((attempt) => ({ ...attempt, __sessionId: parentSessionId })));
        continue;
      }
      const correctness = readAttemptCorrectness(
        row.is_correct ?? row.isCorrect ?? row.was_correct ?? row.correct,
      );
      if (correctness != null) attempts.push(row);
    }
    if (attempts.length > 0) return attempts;
  }

  return [];
};

export const getQuestionBlockStatsWithTelemetry = async (
  curriculum = DEFAULT_CURRICULUM,
  options?: { mistakeReviewPeriod?: MistakeReviewPeriod; includeTelemetry?: boolean },
): Promise<{ blocks: QuestionBlockPerformance[]; telemetry: StatsAttemptTelemetry | null }> => {
  const includeTelemetry = options?.includeTelemetry ?? true;
  const activityBundlePromise = supabase.auth.getSession().then(async (authResult) => {
    const userId = authResult.data.session?.user.id ?? null;
    if (!userId) {
      return {
        userId: null as string | null,
        pendingLocalActivity: [] as ReturnType<typeof getPendingQuestionActivity>,
        cloudActivity: [] as Array<Record<string, unknown>>,
      };
    }
    await syncQuestionActivity({ userId, curriculum }).catch(() => undefined);
    const pendingLocalActivity = getPendingQuestionActivity({ userId, curriculum });
    const cloudActivity = await getCloudQuestionActivityRows(curriculum, userId).catch(() => []);
    return { userId, pendingLocalActivity, cloudActivity };
  });

  const [bank, attemptRows, { pendingLocalActivity, cloudActivity }] = await Promise.all([
    getQuestionBankIndex(curriculum, 'all'),
    getGranularAttemptRowsForCurriculum(curriculum),
    activityBundlePromise,
  ]);
  const attempts: QuestionBlockAttempt[] = [];
  const telemetryAttempts: TelemetryAttemptItem[] = [];
  const timingBySessionQuestion = new Map<
    string,
    { responseTimeMs: number | null; changedAnswer: boolean | null; changedFromCorrect: boolean | null }
  >();
  const recordedAnsweredKeys = new Set(
    pendingLocalActivity
      .filter((event) => event.isCorrect != null)
      .map((event) => `${event.sessionId}:${event.questionId}`),
  );
  for (const event of cloudActivity) {
    const isCorrect = readAttemptCorrectness(event.is_correct);
    const sessionId = readText(event.session_id);
    const questionId = readText(event.question_id);
    if (isCorrect != null && sessionId && questionId) {
      recordedAnsweredKeys.add(`${sessionId}:${questionId}`);
    }
  }

  for (const attempt of attemptRows) {
    const isCorrect = readAttemptCorrectness(
      attempt.is_correct ?? attempt.isCorrect ?? attempt.was_correct ?? attempt.correct,
    );
    if (isCorrect == null) continue;
    const questionId = readText(
      attempt.question_id ?? attempt.questionId ?? attempt.pregunta_id ?? attempt.preguntaId ?? attempt.id,
    );
    const sessionId = readText(
      attempt.__sessionId ?? attempt.session_id ?? attempt.sessionId ?? attempt.practice_session_id,
    );
    const responseTimeMs = readOptionalNumber(
      attempt.response_time_ms ?? attempt.responseTimeMs,
    );
    const changedAnswer = readOptionalBoolean(
      attempt.changed_answer ?? attempt.changedAnswer,
    );
    const changedFromCorrect = readOptionalBoolean(
      attempt.changed_from_correct ?? attempt.changedFromCorrect,
    );
    if (
      sessionId &&
      questionId &&
      (responseTimeMs != null || changedAnswer != null || changedFromCorrect != null)
    ) {
      timingBySessionQuestion.set(`${sessionId}:${questionId}`, {
        responseTimeMs,
        changedAnswer,
        changedFromCorrect,
      });
    }
    if (sessionId && questionId && recordedAnsweredKeys.has(`${sessionId}:${questionId}`)) continue;
    const mappedAttempt: TelemetryAttemptItem = {
      eventId: readText(attempt.event_id ?? attempt.eventId ?? attempt.attempt_id) ??
        (sessionId && questionId ? `cloud:${sessionId}:${questionId}` : null),
      sessionId,
      questionId,
      questionNumber: readOptionalNumber(
        attempt.question_number ?? attempt.questionNumber ?? attempt.numero ?? attempt.number,
      ),
      scope: normalizeQuestionScope(
        attempt.question_scope ??
          attempt.questionScope ??
          attempt.question_scope_key ??
          attempt.scope ??
          attempt.grupo,
      ),
      dedupeKey: buildAttemptQuestionDedupKey(attempt),
      answeredAt: readText(attempt.answered_at ?? attempt.answeredAt ?? attempt.completed_at ?? attempt.completedAt),
      isCorrect,
      responseTimeMs,
      changedAnswer,
      changedFromCorrect,
      mode: readText(attempt.mode),
    };
    attempts.push(mappedAttempt);
    if (includeTelemetry) telemetryAttempts.push(mappedAttempt);
  }

  for (const event of cloudActivity) {
    const sessionId = readText(event.session_id);
    const questionId = readText(event.question_id);
    const timing = sessionId && questionId ? timingBySessionQuestion.get(`${sessionId}:${questionId}`) : undefined;
    const mapped: TelemetryAttemptItem = {
      eventId: readText(event.event_id),
      sessionId,
      questionId,
      questionNumber: readOptionalNumber(event.question_number),
      scope: normalizeQuestionScope(event.question_scope),
      answeredAt: readText(event.answered_at ?? event.viewed_at),
      isCorrect: readAttemptCorrectness(event.is_correct),
      responseTimeMs: timing?.responseTimeMs ?? null,
      changedAnswer: timing?.changedAnswer ?? null,
      changedFromCorrect: timing?.changedFromCorrect ?? null,
      mode: readText(event.mode),
    };
    attempts.push(mapped);
    if (includeTelemetry && mapped.isCorrect != null) telemetryAttempts.push(mapped);
  }

  for (const event of pendingLocalActivity) {
    const mapped: TelemetryAttemptItem = {
      eventId: event.eventId,
      sessionId: event.sessionId,
      questionId: event.questionId,
      questionNumber: event.questionNumber,
      scope: event.scope,
      answeredAt: event.answeredAt ?? event.viewedAt,
      isCorrect: event.isCorrect,
      mode: event.mode ?? null,
    };
    attempts.push(mapped);
    if (includeTelemetry && mapped.isCorrect != null) telemetryAttempts.push(mapped);
  }

  const filteredAttempts = options?.mistakeReviewPeriod
    ? filterAttemptsForMistakeReview(attempts, options.mistakeReviewPeriod)
    : attempts;

  const blocks = buildQuestionBlockPerformance(
    bank.map((question) => ({
      id: question.id,
      number: question.number,
      scope: question.syllabus,
      text: question.text,
      dedupeKey: question.dedupeKey,
    })),
    filteredAttempts,
  );

  const telemetry = includeTelemetry
    ? buildStatsAttemptTelemetry(
        bank.map((question) => ({
          id: question.id,
          number: question.number,
          scope: question.syllabus,
          category: question.category,
          topic: question.topic,
          dedupeKey: question.dedupeKey,
        })),
        telemetryAttempts,
        (category) => getCurriculumCategoryGroupLabel(curriculum, category),
      )
    : null;

  return { blocks, telemetry };
};

export const getQuestionBlockStats = async (
  curriculum = DEFAULT_CURRICULUM,
  options?: { mistakeReviewPeriod?: MistakeReviewPeriod },
) => {
  const { blocks } = await getQuestionBlockStatsWithTelemetry(curriculum, {
    ...options,
    includeTelemetry: false,
  });
  return blocks;
};

export type SharedCommonOverride = {
  total: number;
  unseen: number;
  attempts: number;
  correctAttempts: number;
  accuracyRate: number;
};

export const applySharedCommonOverrideToLearningV2 = (
  learningDashboardV2: PracticeLearningDashboardV2,
  sharedCommonOverride: SharedCommonOverride,
  normalizedQuestionsCount = 0,
): PracticeLearningDashboardV2 => {
  const existingTopics = learningDashboardV2.topicBreakdown ?? [];
  const previousCommonSeen = existingTopics
    .filter((topic) => topic.scope === 'common')
    .reduce(
      (sum, topic) => sum + Math.max(0, (topic.questionCount ?? 0) - (topic.unseenCount ?? 0)),
      0,
    );
  const sharedCommonSeen = Math.max(0, sharedCommonOverride.total - sharedCommonOverride.unseen);
  const adjustedSeenQuestions = Math.max(
    0,
    (learningDashboardV2.seenQuestions ?? 0) - previousCommonSeen + sharedCommonSeen,
  );
  const totalQuestions = Math.max(
    normalizedQuestionsCount,
    learningDashboardV2.totalQuestions ?? 0,
    adjustedSeenQuestions,
  );

  return {
    ...learningDashboardV2,
    totalQuestions,
    seenQuestions: adjustedSeenQuestions,
    coverageRate:
      totalQuestions > 0 ? Math.max(0, Math.min(1, adjustedSeenQuestions / totalQuestions)) : 0,
    topicBreakdown: [
      ...existingTopics.filter((topic) => topic.scope !== 'common'),
      {
        topicLabel: 'Parte común',
        scope: 'common' as const,
        attempts: sharedCommonOverride.attempts,
        questionCount: sharedCommonOverride.total,
        unseenCount: sharedCommonOverride.unseen,
        correctAttempts: sharedCommonOverride.correctAttempts,
        accuracyRate: sharedCommonOverride.accuracyRate,
      },
    ],
  };
};

export const computeSharedCommonOverride = async (
  curriculum: string,
  questionBlocks?: QuestionBlockPerformance[],
): Promise<SharedCommonOverride | null> => {
  const normalized = String(curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  if (!hasSharedQuestionSources(normalized, 'common')) return null;

  return (async () => {
    const commonSnapshot = await getQuestionSnapshotFromTables({
      curriculum: normalized,
      maxQuestions: 4000,
      questionScope: 'common',
    }).catch(() => []);
    const commonQuestionKeysById = new Map<string, string>();
    const commonQuestionKeys = new Set<string>();
    for (const question of commonSnapshot) {
      const fallbackId = String(question.id ?? '').trim();
      const dedupeKey = buildQuestionDedupKey(question);
      const canonicalKey = dedupeKey || `id:${fallbackId}`;
      if (fallbackId) commonQuestionKeysById.set(fallbackId, canonicalKey);
      commonQuestionKeys.add(canonicalKey);
    }
    const [attemptedRefs, resolvedQuestionBlocks] = await Promise.all([
      getAttemptedQuestionRefsFromSessions(normalized).catch(() => null),
      questionBlocks ? Promise.resolve(questionBlocks) : getQuestionBlockStats(normalized).catch(() => []),
    ]);
    if (commonQuestionKeys.size === 0 || !attemptedRefs) return null;

    const seenSharedCommon = new Set<string>();

    for (const id of attemptedRefs.ids) {
      const canonicalKey = commonQuestionKeysById.get(id);
      if (canonicalKey) seenSharedCommon.add(canonicalKey);
    }

    for (const dedupeKey of attemptedRefs.dedupeKeys) {
      if (commonQuestionKeys.has(dedupeKey)) seenSharedCommon.add(dedupeKey);
    }

    const seenCommon = seenSharedCommon.size;
    const totalCommon = commonQuestionKeys.size;
    const safeSeen = Math.max(0, Math.min(totalCommon, seenCommon));
    const unseen = Math.max(0, totalCommon - safeSeen);
    const commonBlocks = resolvedQuestionBlocks.filter((block) => block.scope === 'common');
    const attempts = commonBlocks.reduce((total, block) => total + block.attempts, 0);
    const correctAttempts = commonBlocks.reduce((total, block) => total + block.correct, 0);
    const accuracyRate = attempts > 0 ? correctAttempts / attempts : 0;

    if (isCommonProgressDebugEnabled()) {
      console.info('[commonProgress]', {
        curriculum: normalized,
        totalCommon,
        seenCommon: safeSeen,
        commonQuestionIds: commonQuestionKeysById.size,
        commonQuestionKeys: commonQuestionKeys.size,
        attemptedIds: attemptedRefs.ids.size,
        attemptedDedupeKeys: attemptedRefs.dedupeKeys.size,
        answeredAttempts: attempts,
        correctAttempts,
        accuracyRate,
      });
    }

    return { total: totalCommon, unseen, attempts, correctAttempts, accuracyRate };
  })();
};

export const loadDashboardPrimaryBundle = async (
  curriculum = DEFAULT_CURRICULUM,
): Promise<DashboardBundle> => {
  const [identity, practiceState, activitySessions] = await Promise.all([
    getMyAccountIdentity(),
    getMyPracticeState(curriculum, { includeRecentSessions: false }),
    getRecentActivitySessions().catch(() => []),
  ]);

  const inferredQuestionsCount = Math.max(
    practiceState.learningDashboard?.totalQuestions ?? 0,
    practiceState.learningDashboardV2?.totalQuestions ?? 0,
  );

  return {
    identity,
    practiceState,
    activitySessions,
    questionsCount: inferredQuestionsCount,
    weakCategories: [],
    questionBlocks: [],
    hydrationStatus: 'primary',
    telemetryError: null,
  };
};

const getC1ObservedPracticeSummary = async (): Promise<C1ObservedPracticeSummary> => {
  const { data, error } = await supabase.schema('app').rpc('get_c1_observed_practice_summary');
  if (error) throw new Error(error.message);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Resumen de aprendizaje no disponible.');
  const row = data as Record<string, unknown>;
  const count = (key: string) => {
    const value = row[key];
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error('Resumen de aprendizaje inválido.');
    return value;
  };
  const summary = { totalFailed: count('totalFailed'), recovered: count('recovered'), recovering: count('recovering'), pending: count('pending'), reincident: count('reincident'), streak: count('streak') };
  if (summary.recovered + summary.recovering + summary.pending + summary.reincident !== summary.totalFailed) throw new Error('Resumen de recuperación incoherente.');
  return summary;
};

export const hydrateDashboardBundle = async (
  primaryBundle: DashboardBundle,
  curriculum = DEFAULT_CURRICULUM,
  options?: { skipSharedCommonOverride?: boolean },
): Promise<DashboardBundle> => {
  let telemetryError: string | null = null;
  const [learningDashboardV2, pressureInsightsV2, catalog, weakCategories, blockStatsResult, observedPracticeSummary] = await Promise.all([
    getMyLearningDashboardV2(curriculum).catch(() => null),
    getMyPressureDashboardV2(curriculum).catch(() => null),
    getPracticeCatalogSummary(curriculum).catch(async () => ({
      totalQuestions: await getQuestionCountFromTables(curriculum).catch(() => 0),
    })),
    getWeakCategorySummary(curriculum, 20).catch(() => []),
    getQuestionBlockStatsWithTelemetry(curriculum).catch((err: unknown) => {
      telemetryError =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la telemetría detallada de estadísticas.';
      return { blocks: [], telemetry: null };
    }),
    isC1TopicCurriculum(curriculum)
      ? getC1ObservedPracticeSummary().catch((err: unknown) => {
          telemetryError ??= err instanceof Error ? err.message : 'No se pudo cargar el resumen de recuperación.';
          return null;
        })
      : Promise.resolve(null),
  ]);
  const questionBlocks = blockStatsResult.blocks;
  const statsTelemetry = blockStatsResult.telemetry;

  const skipSharedCommonOverride = options?.skipSharedCommonOverride ?? false;
  const sharedCommonOverride = skipSharedCommonOverride
    ? null
    : await computeSharedCommonOverride(curriculum, questionBlocks).catch(() => null);

  const dashboardReportedQuestions = Math.max(
    primaryBundle.practiceState.learningDashboard?.totalQuestions ?? 0,
    learningDashboardV2?.totalQuestions ?? 0,
    primaryBundle.questionsCount ?? 0,
  );
  const normalizedQuestionsCount =
    catalog.totalQuestions > 0 ? catalog.totalQuestions : dashboardReportedQuestions;

  const patchedLearningDashboardV2 =
    learningDashboardV2 && sharedCommonOverride
      ? applySharedCommonOverrideToLearningV2(
          learningDashboardV2,
          sharedCommonOverride,
          normalizedQuestionsCount,
        )
      : learningDashboardV2;

  const syncedPracticeState: CloudPracticeState = {
    ...primaryBundle.practiceState,
    learningDashboard:
      primaryBundle.practiceState.learningDashboard && normalizedQuestionsCount > 0
        ? {
            ...primaryBundle.practiceState.learningDashboard,
            totalQuestions: normalizedQuestionsCount,
          }
        : primaryBundle.practiceState.learningDashboard,
    learningDashboardV2:
      patchedLearningDashboardV2 && normalizedQuestionsCount > 0
        ? {
            ...patchedLearningDashboardV2,
            totalQuestions: normalizedQuestionsCount,
            coverageRate: Math.max(
              0,
              Math.min(1, (patchedLearningDashboardV2.seenQuestions ?? 0) / normalizedQuestionsCount),
            ),
          }
        : patchedLearningDashboardV2,
    pressureInsightsV2,
  };

  return {
    identity: primaryBundle.identity,
    practiceState: syncedPracticeState,
    activitySessions: primaryBundle.activitySessions,
    questionsCount: normalizedQuestionsCount,
    weakCategories,
    questionBlocks,
    statsTelemetry,
    observedPracticeSummary,
    hydrationStatus: telemetryError ? 'error' : 'ready',
    telemetryError,
  };
};

export const loadDashboardBundle = async (
  curriculum = DEFAULT_CURRICULUM,
): Promise<DashboardBundle> => {
  const primaryBundle = await loadDashboardPrimaryBundle(curriculum);
  return hydrateDashboardBundle(primaryBundle, curriculum);
};

const SHARED_LOCAL_KEYS_TO_CLEAR_ON_SIGNOUT = [
  'quantia.session_close.v1',
  'quantia.micro_reward.v1',
  'quantia.telemetry.v1',
  'quantia.telemetry.dedupe.v1',
];

export const signOut = async () => {
  const session = await getSafeSupabaseSession().catch(() => null);
  const userId = session?.user?.id ?? null;
  invalidateCloudStatsCaches();
  clearQuestionBankCaches();
  clearQuestionSnapshotCache();
  clearC1PracticalQuestionIdsCache();
  clearC1TopicsCache();
  clearTopicOptionsCache();
  clearStudyTopicBodyCache();
  clearStudyLocalState(userId);
  if (typeof window !== 'undefined') {
    for (const key of SHARED_LOCAL_KEYS_TO_CLEAR_ON_SIGNOUT) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore blocked storage errors
      }
    }
  }
  await supabase.auth.signOut();
};

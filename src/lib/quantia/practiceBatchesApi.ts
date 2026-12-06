import { selectC1ChallengeQuestions } from '../c1ChallengeSelection';
import { supabase } from '../supabaseClient';
import { isOriginManagedCurriculum } from '../questionOriginPreference';
import type { AdaptiveSelectionProfile } from '../adaptiveQuestionSelection';
import { selectMostFailedQuestionIds, type MistakeReviewPeriod } from '../questionBlockStats';
import type {
  PracticeFilters,
  PracticeQuestionScopeFilter,
  Question,
  SyllabusType,
} from '../../types';
import { DEFAULT_CURRICULUM } from './constants';
import type { CurriculumOption } from './types';
import {
  isMissingColumnError,
  isMissingRelationError,
  isSchemaCacheSignatureError,
  mapPracticeCloudError,
  type PostgrestLikeError,
} from './cloudHelpers';
import {
  CURRICULUM_RPC_NAMES,
  CURRICULUM_TABLE_SOURCES,
  QUESTION_TABLE_SOURCES,
  SESSION_TABLE_SOURCES,
  buildFallbackCurriculumOptions,
  canonicalizeCurriculumId,
  extractCurriculumOption,
  getCurriculumCategoryGroupLabel,
  getSchemaClient,
  hasCurriculumActivity,
  hasGeneralLawScopedFilters,
  hasSharedQuestionSources,
  isKnownMissingTableSource,
  markTableSourceMissing,
  mergeCurriculumOptions,
  missingCurriculumRpcs,
  normalizeCategoryLabel,
  normalizePracticeFilters,
  shouldUseExamSourceScopedTables,
  type TableSource,
} from './curriculumRegistry';
import {
  filterQuestionsByScope,
  getPracticeQuestionsByIds,
  getQuestionCountFromTables,
  getQuestionSnapshotFromTables,
  getQuestionsFromTables,
  getRandomPracticeBatchPreview,
  mapQuestionRows,
  shuffleQuestions,
  type ExamQuestionPageCache,
} from './questionQueries';
import {
  getQuestionBlockStats,
  getQuestionCoverageContext,
  registerCloudStatsInvalidator,
  selectCoverageAwareQuestions,
} from './sessionStatsApi';

const getCurriculumOptionsFromTables = async (
  sources: TableSource[],
  limit = 120,
  stopOnFirstSuccess = false,
) => {
  const discovered: CurriculumOption[] = [];

  for (const source of sources) {
    if (isKnownMissingTableSource(source)) continue;

    const { data, error } = await getSchemaClient(source.schema)
      .from(source.table)
      .select('*')
      .limit(limit);

    if (!error) {
      const options = ((data ?? []) as Array<Record<string, unknown>>)
        .map(extractCurriculumOption)
        .filter((option): option is CurriculumOption => Boolean(option));
      discovered.push(...options);
      if (stopOnFirstSuccess && options.length > 0) {
        break;
      }
      continue;
    }

    if (isMissingRelationError(error)) {
      markTableSourceMissing(source);
      continue;
    }
    if (isMissingColumnError(error)) continue;
  }

  return discovered;
};

const AVAILABLE_CURRICULUMS_TTL_MS = 5 * 60 * 1000;
const availableCurriculumsCache = new Map<string, { data: CurriculumOption[]; expiresAt: number }>();
const availableCurriculumsInFlight = new Map<string, Promise<CurriculumOption[]>>();

export const clearAvailableCurriculumsCache = () => {
  availableCurriculumsCache.clear();
  availableCurriculumsInFlight.clear();
};

registerCloudStatsInvalidator((curriculum) => {
  if (!curriculum) clearAvailableCurriculumsCache();
});

async function enrichCurriculumOptions(
  options: CurriculumOption[],
  preferredCurriculum?: string,
): Promise<CurriculumOption[]> {
  const merged = mergeCurriculumOptions(options, preferredCurriculum);
  const preferredCanonical = preferredCurriculum ? canonicalizeCurriculumId(preferredCurriculum) : null;

  const enriched = await Promise.all(
    merged.map(async (option) => {
      const isPreferred = preferredCanonical !== null && canonicalizeCurriculumId(option.id) === preferredCanonical;
      if (isPreferred && option.questionCount === 0 && !hasCurriculumActivity(option)) {
        const realCount = await getQuestionCountFromTables(option.id).catch(() => 0);
        if (realCount > 0) {
          return {
            ...option,
            questionCount: realCount,
          };
        }
        try {
          const preview = await getRandomPracticeBatchPreview(option.id, 'all');
          if (preview.length > 0) {
            return {
              ...option,
              questionCount: 1,
            };
          }
        } catch {
          return option;
        }
      }

      return option;
    }),
  );

  return mergeCurriculumOptions(enriched, preferredCurriculum);
}

export const getAvailableCurriculums = async (preferredCurriculum?: string) => {
  const cacheKey = preferredCurriculum ? canonicalizeCurriculumId(preferredCurriculum) : '__default__';
  const cached = availableCurriculumsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const inFlight = availableCurriculumsInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const task = (async (): Promise<CurriculumOption[]> => {
    const discovered: CurriculumOption[] = [];

    if (discovered.length === 0) {
      discovered.push(...(await getCurriculumOptionsFromTables(CURRICULUM_TABLE_SOURCES, 120, true)));
    }

    if (discovered.length === 0) {
      discovered.push(
        ...(await getCurriculumOptionsFromTables(
          [...QUESTION_TABLE_SOURCES, ...SESSION_TABLE_SOURCES],
          200,
          true,
        )),
      );
    }

    if (discovered.length === 0) {
      for (const rpcName of CURRICULUM_RPC_NAMES) {
        if (missingCurriculumRpcs.has(rpcName)) continue;

        const { data, error } = await supabase.schema('app').rpc(rpcName, {});
        if (!error) {
          const rows = Array.isArray(data) ? data : data ? [data] : [];
          discovered.push(
            ...rows
              .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
              .map(extractCurriculumOption)
              .filter((option): option is CurriculumOption => Boolean(option)),
          );
          if (discovered.length > 0) {
            break;
          }
          continue;
        }

        if (isSchemaCacheSignatureError(error) || isMissingRelationError(error)) {
          missingCurriculumRpcs.add(rpcName);
          continue;
        }
      }
    }

    if (discovered.length > 0) {
      return enrichCurriculumOptions(
        [...discovered, ...buildFallbackCurriculumOptions(preferredCurriculum)],
        preferredCurriculum,
      );
    }

    return mergeCurriculumOptions(
      buildFallbackCurriculumOptions(preferredCurriculum),
      preferredCurriculum,
    );
  })()
    .then((data) => {
      availableCurriculumsCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + AVAILABLE_CURRICULUMS_TTL_MS,
      });
      return data;
    })
    .finally(() => {
      availableCurriculumsInFlight.delete(cacheKey);
    });

  availableCurriculumsInFlight.set(cacheKey, task);
  return task;
};

export const getRandomPracticeBatch = async (
  batchSize: number,
  curriculum = DEFAULT_CURRICULUM,
  questionScope: PracticeQuestionScopeFilter = 'all',
  filters?: PracticeFilters | null,
  selectionProfile: AdaptiveSelectionProfile = 'adaptive',
  examPages?: ExamQuestionPageCache,
) => {
  const bank = getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 5000,
    questionScope,
    filters: filters ?? null,
    examPages,
  });
  // Exam selection needs both inputs. Read them concurrently, retaining the full
  // eligible bank and the same coverage-aware selection policy.
  const [snapshot, examCoverage] = await Promise.all([bank, selectionProfile === 'simulacro'
    ? getQuestionCoverageContext(bank, curriculum)
    : null]);
  if (snapshot.length > 0) {
    const coverage = examCoverage ?? await getQuestionCoverageContext(snapshot, curriculum);
    const normalizedFilters = normalizePracticeFilters(filters);
    const cycleContext = JSON.stringify({
      curriculum: canonicalizeCurriculumId(curriculum),
      questionScope,
      filters: normalizedFilters
        ? {
            ...normalizedFilters,
            generalLawBlockIds: [...(normalizedFilters.generalLawBlockIds ?? [])].sort(),
            generalLawArticleIds: [...(normalizedFilters.generalLawArticleIds ?? [])].sort(),
          }
        : null,
      userId: coverage.userId,
    });

    return selectCoverageAwareQuestions({
      questions: snapshot,
      count: batchSize,
      storageKey: `quantia.random-question-cycle.v1:${cycleContext}`,
      coverage,
      profile: selectionProfile,
    });
  }

  if (
    isOriginManagedCurriculum(curriculum) || hasGeneralLawScopedFilters(filters) ||
    hasSharedQuestionSources(curriculum, questionScope)
  ) {
    return getQuestionsFromTables({
      curriculum,
      limit: batchSize,
      questionScope,
      randomize: true,
      filters,
    });
  }

  const { data, error } = await supabase.schema('app').rpc('get_random_practice_batch', {
    p_curriculum: curriculum,
    p_batch_size: batchSize,
    p_question_scope: questionScope,
  });

  if (!error) {
    const questions = filterQuestionsByScope(
      mapQuestionRows((data ?? []) as Array<Record<string, unknown>>),
      questionScope,
    );
    if (questions.length > 0) {
      return questions.slice(0, batchSize);
    }
  }

  const fallbackQuestions = await getQuestionsFromTables({
    curriculum,
    limit: Math.max(batchSize * 3, batchSize),
    questionScope,
    randomize: true,
    filters,
  });

  if (fallbackQuestions.length > 0) {
    return fallbackQuestions.slice(0, batchSize);
  }

  if (error) throw new Error(mapPracticeCloudError(error));
  return [];
};

export const getStudyQuestionsSlice = async (
  limit = 150,
  offset = 0,
  curriculum = DEFAULT_CURRICULUM,
  filters?: PracticeFilters | null,
): Promise<Question[]> => {
  const fallbackQuestions = await getQuestionsFromTables({
    curriculum,
    limit,
    offset,
    filters,
  });
  if (fallbackQuestions.length > 0) {
    return fallbackQuestions.slice(0, limit);
  }

  if (isOriginManagedCurriculum(curriculum)) return [];
  const rpcAttempts = [
    { p_curriculum: curriculum, p_limit: limit, p_offset: offset },
    { p_curriculum: curriculum, p_batch_size: limit, p_offset: offset },
  ];

  for (const params of rpcAttempts) {
    const { data, error } = await supabase.schema('app').rpc('get_study_questions', params);
    if (!error) {
      const questions = mapQuestionRows((data ?? []) as Array<Record<string, unknown>>);
      if (questions.length > 0) {
        return questions.slice(0, limit);
      }
    }
  }

  return getRandomPracticeBatch(limit, curriculum, 'all', filters);
};

export const getPracticeBatchByCategory = async (
  batchSize: number,
  curriculum = DEFAULT_CURRICULUM,
  category: string,
  filters?: PracticeFilters | null,
): Promise<Question[]> => {
  const normalizedTarget = normalizeCategoryLabel(getCurriculumCategoryGroupLabel(curriculum, category));
  if (!normalizedTarget) return [];

  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 4000,
    questionScope: 'all',
    filters,
  });
  const mapped = snapshot.filter(
    (question) =>
      normalizeCategoryLabel(
        getCurriculumCategoryGroupLabel(curriculum, question.category),
      ) === normalizedTarget,
  );
  if (mapped.length > 0) {
    const coverage = await getQuestionCoverageContext(mapped, curriculum);
    return selectCoverageAwareQuestions({
      questions: mapped,
      count: batchSize,
      storageKey: `quantia.category-question-cycle.v1:${JSON.stringify({
        curriculum: canonicalizeCurriculumId(curriculum),
        category: normalizedTarget,
        userId: coverage.userId,
      })}`,
      coverage,
    });
  }

  const fallbackPool = await getStudyQuestionsSlice(2000, 0, curriculum);
  const fallbackMatches = fallbackPool.filter(
    (question) =>
      normalizeCategoryLabel(getCurriculumCategoryGroupLabel(curriculum, question.category)) === normalizedTarget,
  );
  return shuffleQuestions(fallbackMatches).slice(0, batchSize);
};

export const getCustomPracticeBatch = async (params: {
  curriculum: string;
  limit: number;
  syllabus: SyllabusType | null;
  topicId: string | null;
  randomize?: boolean;
  selection?: 'challenge';
  filters?: PracticeFilters | null;
}): Promise<Question[]> => {
  const curriculum = String(params.curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  const limit = Math.max(1, Math.min(700, Math.trunc(params.limit)));
  const randomize = params.randomize !== false;
  const scope: PracticeQuestionScopeFilter = params.syllabus ?? 'all';
  const topicId = String(params.topicId ?? '').trim() || null;

  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 5000,
    questionScope: scope,
    filters: params.filters ?? null,
  });

  const normalizedTarget = topicId
    ? normalizeCategoryLabel(getCurriculumCategoryGroupLabel(curriculum, topicId) ?? topicId)
    : null;

  const filtered = normalizedTarget
    ? snapshot.filter((q) => normalizeCategoryLabel(getCurriculumCategoryGroupLabel(curriculum, q.category)) === normalizedTarget)
    : snapshot;

  if (randomize && filtered.length > 0) {
    const coverage = await getQuestionCoverageContext(filtered, curriculum);
    if (params.selection === 'challenge' && isOriginManagedCurriculum(curriculum)) {
      return selectC1ChallengeQuestions(filtered, limit, coverage.seenIds, coverage.activity);
    }
    return selectCoverageAwareQuestions({
      questions: filtered,
      count: limit,
      storageKey: `quantia.custom-question-cycle.v1:${JSON.stringify({
        curriculum: canonicalizeCurriculumId(curriculum),
        scope,
        topicId: normalizedTarget,
        userId: coverage.userId,
      })}`,
      coverage,
    });
  }

  const shuffled = randomize ? shuffleQuestions(filtered) : filtered;
  return shuffled.slice(0, limit);
};

export const getWeakPracticeBatch = async (
  batchSize: number,
  curriculum = DEFAULT_CURRICULUM,
  questionScope: PracticeQuestionScopeFilter = 'all',
  filters?: PracticeFilters | null,
) => {
  if (isOriginManagedCurriculum(curriculum) || hasGeneralLawScopedFilters(filters) || shouldUseExamSourceScopedTables(curriculum)) {
    return getQuestionsFromTables({
      curriculum,
      limit: batchSize,
      questionScope,
      randomize: true,
      filters,
    });
  }

  const rpcAttempts = [
    { p_curriculum: curriculum, p_limit: batchSize, p_question_scope: questionScope },
    { p_curriculum: curriculum, p_batch_size: batchSize, p_question_scope: questionScope },
  ];

  let lastError: PostgrestLikeError | null = null;

  for (const params of rpcAttempts) {
    const { data, error } = await supabase.schema('app').rpc('get_weak_practice_batch', params);

    if (!error) {
      const questions = filterQuestionsByScope(
        mapQuestionRows((data ?? []) as Array<Record<string, unknown>>),
        questionScope,
      );
      if (questions.length > 0) {
        return questions.slice(0, batchSize);
      }
      return [];
    }

    lastError = error;
    if (!isSchemaCacheSignatureError(error)) {
      break;
    }
  }

  throw new Error(
    mapPracticeCloudError(
      lastError ?? { message: 'No se ha podido cargar el repaso de fallos.' },
    ),
  );
};

export const getMostFailedPracticeBatch = async (params: {
  curriculum?: string;
  batchSize: number;
  questionScope?: PracticeQuestionScopeFilter;
  filters?: PracticeFilters | null;
  mistakeReviewPeriod?: MistakeReviewPeriod;
}): Promise<Question[]> => {
  const curriculum = String(params.curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  const batchSize = Math.max(1, Math.min(120, Math.trunc(params.batchSize)));
  const questionScope = params.questionScope ?? 'all';
  const blocks = await getQuestionBlockStats(curriculum, {
    mistakeReviewPeriod: params.mistakeReviewPeriod,
  });
  const questionIds = selectMostFailedQuestionIds(blocks, questionScope, batchSize);

  return getPracticeQuestionsByIds({
    curriculum,
    questionIds,
    questionScope,
    limit: batchSize,
    filters: params.filters ?? null,
  });
};

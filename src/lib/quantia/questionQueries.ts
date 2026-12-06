import { loadC1PracticalQuestionIds, filterC1QuestionKind } from '../c1QuestionKind';
import { supabase } from '../supabaseClient';
import { isOriginManagedCurriculum, getQuestionOriginContext, allowedQuestionOrigins } from '../questionOriginPreference';
import { getQuestionIdsByGeneralLawArticles } from '../../repositories/generalLawRepository';
import { mapQuestion } from '../quantiaMappers';
import type {
  PracticeFilters,
  PracticeQuestionScopeFilter,
  Question,
  SyllabusType,
} from '../../types';
import { DEFAULT_CURRICULUM } from './constants';
import {
  isMissingColumnError,
  isMissingRelationError,
  isSchemaCacheSignatureError,
  mapPracticeCloudError,
} from './cloudHelpers';
import {
  GENERAL_LAWS_CURRICULUM,
  GENERAL_LAWS_OPPOSITION_ID,
} from './generalLawsApi';
import {
  QUESTION_CURRICULUM_FIELD_ALIASES,
  QUESTION_TABLE_SOURCES,
  canonicalizeCurriculumId,
  extractCurriculumId,
  getActiveExamSourceKey,
  getCurriculumCategoryGroupLabel,
  getSchemaClient,
  hasSharedQuestionSources,
  isKnownMissingTableSource,
  markTableSourceMissing,
  normalizeCategoryLabel,
  normalizePracticeFilters,
  resolveQuestionCurriculumTargets,
  shouldUseExamSourceScopedTables,
  type TableSource,
} from './curriculumRegistry';

export const mapQuestionRows = (rows: Array<Record<string, unknown>>) =>
  rows
    .map((row) => {
      const payload =
        row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
          ? (row.payload as Record<string, unknown>)
          : row;
      return mapQuestion(payload);
    })
    .filter((question): question is Question => Boolean(question));

export const filterQuestionsByScope = (
  questions: Question[],
  questionScope: PracticeQuestionScopeFilter,
) => {
  if (questionScope === 'all') return questions;
  return questions.filter(
    (question) =>
      question.questionScope === questionScope || question.syllabus === questionScope,
  );
};

export const buildQuestionDedupKey = (question: Question) => {
  const normalizedText = String(question.text ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const normalizedCategory = normalizeCategoryLabel(question.category);
  return [question.number ?? '', normalizedCategory, normalizedText, question.correctAnswer].join('|');
};

export const mergeQuestionCollections = (questions: Question[]) => {
  const deduped = new Map<string, Question>();

  for (const question of questions) {
    const key = buildQuestionDedupKey(question);
    if (!deduped.has(key)) {
      deduped.set(key, question);
    }
  }

  return Array.from(deduped.values()).sort((left, right) => {
    const leftNumber = left.number ?? Number.MAX_SAFE_INTEGER;
    const rightNumber = right.number ?? Number.MAX_SAFE_INTEGER;
    if (leftNumber !== rightNumber) return leftNumber - rightNumber;

    const leftCategory = String(left.category ?? '');
    const rightCategory = String(right.category ?? '');
    const categoryDiff = leftCategory.localeCompare(rightCategory, 'es');
    if (categoryDiff !== 0) return categoryDiff;

    const textDiff = left.text.localeCompare(right.text, 'es');
    if (textDiff !== 0) return textDiff;

    return left.id.localeCompare(right.id, 'es');
  });
};

export const shuffleQuestions = (questions: Question[]) => {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[targetIndex]] = [shuffled[targetIndex], shuffled[index]];
  }
  return shuffled;
};

export const queryQuestionsFromSource = async (
  source: TableSource,
  curriculum: string,
  curriculumCandidates: string[],
  limit: number,
  offset: number,
  filters?: PracticeFilters | null,
  questionIds?: string[],
) => {
  if (isKnownMissingTableSource(source)) {
    return null;
  }

  const end = Math.max(offset, offset + Math.max(limit, 1) - 1);
  const originContext = isOriginManagedCurriculum(curriculum) ? await getQuestionOriginContext() : null;
  const normalizedFilters = normalizePracticeFilters(filters);
  const explicitEmptyBlockSelection =
    Array.isArray(filters?.generalLawBlockIds) && filters.generalLawBlockIds.length === 0;
  const explicitEmptyArticleSelection =
    Array.isArray(filters?.generalLawArticleIds) && filters.generalLawArticleIds.length === 0;
  const articleQuestionIds = normalizedFilters?.generalLawArticleIds?.length
    ? await getQuestionIdsByGeneralLawArticles(normalizedFilters.generalLawArticleIds)
    : null;
  type FilterableQuestionQuery = {
    eq: (column: string, value: string) => FilterableQuestionQuery;
    in: (column: string, values: string[]) => FilterableQuestionQuery;
  };
  const applyQuestionFilters = <T,>(query: T): T => {
    let nextQuery = query as unknown as FilterableQuestionQuery;
    if (questionIds) nextQuery = nextQuery.in('id', questionIds);
    if (originContext) nextQuery = nextQuery.eq('audit_status','approved').in('question_origin',allowedQuestionOrigins(originContext.preference));
    const activeExamSourceKey = getActiveExamSourceKey(curriculum);
    if (activeExamSourceKey) {
      nextQuery = nextQuery.eq('exam_source_key', activeExamSourceKey);
    }
    if (normalizedFilters?.generalLawId) {
      nextQuery = nextQuery.eq('general_law_id', normalizedFilters.generalLawId);
    }
    if (normalizedFilters?.generalLawBlockIds?.length) {
      nextQuery = nextQuery.in('general_law_block_id', normalizedFilters.generalLawBlockIds);
    }
    if (articleQuestionIds?.length) {
      nextQuery = nextQuery.in('id', articleQuestionIds);
    } else if (
      normalizedFilters?.generalLawId &&
      (explicitEmptyBlockSelection || explicitEmptyArticleSelection || articleQuestionIds)
    ) {
      nextQuery = nextQuery.eq('id', '-1');
    }
    if (
      normalizedFilters?.generalLawId ||
      normalizedFilters?.generalLawBlockIds?.length ||
      normalizedFilters?.generalLawArticleIds?.length
    ) {
      nextQuery = nextQuery
        .eq('opposition_id', normalizedFilters.oppositionId ?? GENERAL_LAWS_OPPOSITION_ID)
        .eq('curriculum', normalizedFilters.curriculum ?? GENERAL_LAWS_CURRICULUM)
        .eq('curriculum_key', normalizedFilters.curriculumKey ?? GENERAL_LAWS_CURRICULUM)
        .eq('grupo', normalizedFilters.grupo ?? 'especifico')
        .eq('question_scope_key', normalizedFilters.questionScopeKey === 'common' ? 'common' : 'specific');
    }
    return nextQuery as unknown as T;
  };

  for (const field of QUESTION_CURRICULUM_FIELD_ALIASES) {
    const baseQuery = getSchemaClient(source.schema)
      .from(source.table)
      .select('*')
      .in(field, curriculumCandidates)
      .order('id', { ascending: true })
      .range(offset, end);
    const { data, error } = await applyQuestionFilters(baseQuery);

    if (!error) {
      return (data ?? []) as Array<Record<string, unknown>>;
    }

    if (isMissingColumnError(error)) continue;
    if (isMissingRelationError(error)) {
      markTableSourceMissing(source);
      return null;
    }
    throw new Error(mapPracticeCloudError(error));
  }

  const baseQuery = getSchemaClient(source.schema)
    .from(source.table)
    .select('*')
    .order('id', { ascending: true })
    .range(offset, end);
  const { data, error } = await applyQuestionFilters(baseQuery);

  if (!error) {
    const rows = (data ?? []) as Array<Record<string, unknown>>;
    if (rows.length === 0) return [];

    const discoveredCurricula = rows.map(extractCurriculumId).filter(Boolean);
    if (discoveredCurricula.length === 0) {
      return rows;
    }

    const target = canonicalizeCurriculumId(curriculum);
    return rows.filter((row) => canonicalizeCurriculumId(extractCurriculumId(row) ?? '') === target);
  }

  if (isMissingRelationError(error)) {
    markTableSourceMissing(source);
    return null;
  }
  throw new Error(mapPracticeCloudError(error));
};

// Create one cache per exam launch, never across attempts, accounts, or preference changes.
export type ExamQuestionPageCache = Map<string, ReturnType<typeof queryQuestionsFromSource>>;

const QUESTION_SNAPSHOT_CACHE_TTL_MS = 2 * 60 * 1000;
const questionSnapshotCache = new Map<string, { data: Question[]; expiresAt: number }>();
const questionSnapshotInFlight = new Map<string, Promise<Question[]>>();

export const clearQuestionSnapshotCache = () => {
  questionSnapshotCache.clear();
  questionSnapshotInFlight.clear();
};

const buildQuestionSnapshotCacheKey = (params: {
  curriculum: string;
  maxQuestions: number;
  contentKind: 'theory' | 'practical';
  questionScope: PracticeQuestionScopeFilter;
  filters?: PracticeFilters | null;
  originUserId?: string;
  originPreference?: string;
}) => {
  const normalizedFilters = normalizePracticeFilters(params.filters);
  return JSON.stringify([
    canonicalizeCurriculumId(params.curriculum),
    params.questionScope,
    params.contentKind,
    params.maxQuestions,
    params.originUserId ?? '',
    params.originPreference ?? '',
    normalizedFilters
      ? {
          ...normalizedFilters,
          generalLawBlockIds: [...(normalizedFilters.generalLawBlockIds ?? [])].sort(),
          generalLawArticleIds: [...(normalizedFilters.generalLawArticleIds ?? [])].sort(),
        }
      : null,
  ]);
};

export const getQuestionSnapshotFromTables = async (params: {
  curriculum: string;
  maxQuestions?: number;
  questionIds?: string[];
  contentKind?: 'theory' | 'practical';
  questionScope?: PracticeQuestionScopeFilter;
  filters?: PracticeFilters | null;
  examPages?: ExamQuestionPageCache;
}) => {
  const {
    curriculum,
    maxQuestions = 4000,
    questionScope = 'all',
    filters = null,
  } = params;
  const contentKind = params.contentKind ?? 'theory';
  const isOriginManaged = isOriginManagedCurriculum(curriculum);
  const useSharedSnapshotCache = !params.examPages && !params.questionIds?.length;
  const originContext = isOriginManaged ? await getQuestionOriginContext() : null;
  const cacheKey = useSharedSnapshotCache
    ? buildQuestionSnapshotCacheKey({
        curriculum,
        maxQuestions,
        contentKind,
        questionScope,
        filters,
        originUserId: originContext?.userId,
        originPreference: originContext?.preference,
      })
    : null;

  if (cacheKey) {
    const cached = questionSnapshotCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    const inFlight = questionSnapshotInFlight.get(cacheKey);
    if (inFlight) return inFlight;
  }

  const runLoad = async (): Promise<Question[]> => {
    const [practicalIds, targets] = await Promise.all([
      isOriginManaged
        ? loadC1PracticalQuestionIds({ fresh: Boolean(params.examPages) })
        : Promise.resolve(null),
      resolveQuestionCurriculumTargets(curriculum, questionScope),
    ]);

    if (contentKind === 'practical' && practicalIds && !filters && !params.questionIds?.length) {
      if (practicalIds.size === 0) return [];
      const practicalIdList = Array.from(practicalIds);
      const practicalQuestions = await getPracticeQuestionsByIds({
        curriculum,
        questionIds: practicalIdList,
        contentKind: 'practical',
        questionScope,
        limit: Math.min(maxQuestions, practicalIdList.length),
        skipSnapshotFallback: true,
      });
      return practicalQuestions.slice(0, maxQuestions);
    }

    const pageSize = Math.min(1000, Math.max(100, maxQuestions));
    let lastError: Error | null = null;

    for (const source of QUESTION_TABLE_SOURCES) {
      const collected: Question[] = [];

      for (const target of targets) {
        for (let offset = 0; offset < maxQuestions; offset += pageSize) {
          try {
            const loadPage = () => queryQuestionsFromSource(
              source, target.curriculum, target.candidates, pageSize, offset, filters, params.questionIds,
            );
            // Common and specific passes can read identical rows. Apply each scope after
            // sharing the request; do not share filtered results or cache errors.
            const pageKey = params.examPages
              ? JSON.stringify([source.schema, source.table, target.curriculum, target.candidates,
                  pageSize, offset, filters, params.questionIds])
              : null;
            let page = pageKey === null ? undefined : params.examPages?.get(pageKey);
            if (!page) {
              page = loadPage();
              if (pageKey !== null) {
                params.examPages?.set(pageKey, page);
                void page.catch(() => { params.examPages?.delete(pageKey); });
              }
            }
            const rows = await page;

            if (rows === null || rows.length === 0) {
              break;
            }

            const scoped = filterQuestionsByScope(mapQuestionRows(rows), target.scope);
            const filtered = practicalIds ? filterC1QuestionKind(scoped, practicalIds, contentKind) : scoped;
            if (filtered.length > 0) {
              collected.push(...filtered);
            }

            if (rows.length < pageSize || collected.length >= maxQuestions) {
              break;
            }
          } catch (error) {
            lastError = error instanceof Error ? error : new Error('No se han podido leer preguntas.');
            break;
          }
        }
      }

      const merged = (contentKind === 'practical' && practicalIds ? collected : mergeQuestionCollections(collected)).slice(0, maxQuestions);
      if (merged.length > 0) {
        return merged;
      }
    }

    if (lastError) throw lastError;
    return [];
  };

  if (!cacheKey) {
    return runLoad();
  }

  const task = runLoad()
    .then((data) => {
      questionSnapshotCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + QUESTION_SNAPSHOT_CACHE_TTL_MS,
      });
      return data;
    })
    .finally(() => {
      questionSnapshotInFlight.delete(cacheKey);
    });

  questionSnapshotInFlight.set(cacheKey, task);
  return task;
};

export const getQuestionsFromTables = async (params: {
  curriculum: string;
  limit: number;
  offset?: number;
  questionScope?: PracticeQuestionScopeFilter;
  randomize?: boolean;
  filters?: PracticeFilters | null;
}) => {
  const {
    curriculum,
    limit,
    offset = 0,
    questionScope = 'all',
    randomize = false,
    filters = null,
  } = params;
  const requestedWindow = randomize
    ? Math.min(4000, Math.max(limit * 8, 300))
    : Math.min(4000, Math.max(limit + offset, 300));

  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: requestedWindow,
    questionScope,
    filters,
  });

  if (snapshot.length === 0) {
    return [];
  }

  if (randomize) {
    return shuffleQuestions(snapshot).slice(0, limit);
  }

  return snapshot.slice(offset, offset + limit);
};

export const getQuestionCountFromTables = async (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
) => {
  if (
    questionScope === 'all' &&
    !isOriginManagedCurriculum(curriculum) &&
    !hasSharedQuestionSources(curriculum, questionScope) &&
    !shouldUseExamSourceScopedTables(curriculum)
  ) {
    const targets = await resolveQuestionCurriculumTargets(curriculum, questionScope);
    if (targets.length === 1) {
      const target = targets[0];
      for (const source of QUESTION_TABLE_SOURCES) {
        if (isKnownMissingTableSource(source)) continue;
        for (const field of QUESTION_CURRICULUM_FIELD_ALIASES) {
          const { count, error } = await getSchemaClient(source.schema)
            .from(source.table)
            .select('id', { count: 'exact', head: true })
            .in(field, target.candidates);
          if (!error && typeof count === 'number' && count > 0) {
            return count;
          }
          if (error && isMissingColumnError(error)) continue;
          if (error && isMissingRelationError(error)) {
            markTableSourceMissing(source);
            break;
          }
          break;
        }
      }
    }
  }

  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 4000,
    questionScope,
  });
  return snapshot.length;
};

export async function getRandomPracticeBatchPreview(
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
) {
  if (isOriginManagedCurriculum(curriculum) || hasSharedQuestionSources(curriculum, questionScope) || shouldUseExamSourceScopedTables(curriculum)) {
    const preview = await getQuestionsFromTables({
      curriculum,
      limit: 1,
      questionScope,
      randomize: true,
    });
    return preview.slice(0, 1);
  }

  const { data, error } = await supabase.schema('app').rpc('get_random_practice_batch', {
    p_curriculum: curriculum,
    p_batch_size: 1,
    p_question_scope: questionScope,
  });

  if (!error) {
    const questions = filterQuestionsByScope(
      mapQuestionRows((data ?? []) as Array<Record<string, unknown>>),
      questionScope,
    );
    if (questions.length > 0) {
      return questions.slice(0, 1);
    }
  }

  const fallbackQuestions = await getQuestionsFromTables({
    curriculum,
    limit: 1,
    questionScope,
    randomize: true,
  });

  if (fallbackQuestions.length > 0) {
    return fallbackQuestions.slice(0, 1);
  }

  if (error && !isSchemaCacheSignatureError(error) && !isMissingRelationError(error)) {
    throw new Error(mapPracticeCloudError(error));
  }

  return [];
}

export const getCurriculumCategoryOptions = async (curriculum = DEFAULT_CURRICULUM) => {
  const questions = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 4000,
    questionScope: 'all',
  });
  const deduped = new Map<string, string>();

  for (const question of questions) {
    const label = getCurriculumCategoryGroupLabel(curriculum, question.category);
    const normalized = normalizeCategoryLabel(label);
    if (!normalized || deduped.has(normalized)) continue;
    deduped.set(normalized, label!.trim());
  }

  return Array.from(deduped.values()).sort((a, b) => a.localeCompare(b, 'es'));
};

export const getCurriculumQuestionNumberBounds = async (
  curriculum = DEFAULT_CURRICULUM,
): Promise<{ min: number; max: number } | null> => {
  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 4000,
    questionScope: 'all',
  });
  const numbers = snapshot
    .map((question) => question.number)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

  if (numbers.length === 0) return null;

  return {
    min: Math.min(...numbers),
    max: Math.max(...numbers),
  };
};

export const getQuestionsByNumberRange = async (params: {
  curriculum: string;
  from: number;
  to: number;
  randomize?: boolean;
  syllabus?: SyllabusType | null;
  filters?: PracticeFilters | null;
}): Promise<Question[]> => {
  const { curriculum, randomize = false } = params;
  const fromValue = Math.min(params.from, params.to);
  const toValue = Math.max(params.from, params.to);
  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 4000,
    questionScope: params.syllabus ?? 'all',
    filters: params.filters ?? null,
  });
  const filtered = snapshot
    .filter((q) => typeof q.number === 'number' && q.number >= fromValue && q.number <= toValue)
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));

  return randomize ? shuffleQuestions(filtered) : filtered;
};

const DIRECT_ID_CHUNK_SIZE = 100;

export const getPracticeQuestionsByIds = async (params: {
  curriculum: string;
  questionIds: string[];
  contentKind?: 'theory' | 'practical';
  questionScope?: PracticeQuestionScopeFilter;
  limit?: number;
  filters?: PracticeFilters | null;
  skipSnapshotFallback?: boolean;
}): Promise<Question[]> => {
  const curriculum = String(params.curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  const questionScope = params.questionScope ?? 'all';
  const maxLimit = params.contentKind === 'practical' ? 5000 : 120;
  const limit = Math.max(
    1,
    Math.min(maxLimit, Math.trunc(params.limit ?? params.questionIds.length ?? 20)),
  );
  const ids = Array.from(
    new Set(params.questionIds.map((id) => String(id ?? '').trim()).filter(Boolean)),
  );
  if (ids.length === 0) return [];

  if (!params.filters) {
    const isOriginManaged = isOriginManagedCurriculum(curriculum);
    const [practicalIds, originContext] = await Promise.all([
      isOriginManaged ? loadC1PracticalQuestionIds() : Promise.resolve(null),
      isOriginManaged ? getQuestionOriginContext() : Promise.resolve(null),
    ]);
    const activeExamSourceKey = getActiveExamSourceKey(curriculum);

    for (const source of QUESTION_TABLE_SOURCES) {
      if (isKnownMissingTableSource(source)) continue;
      const chunks: string[][] = [];
      for (let start = 0; start < ids.length; start += DIRECT_ID_CHUNK_SIZE) {
        chunks.push(ids.slice(start, start + DIRECT_ID_CHUNK_SIZE));
      }

      const chunkResults = await Promise.all(
        chunks.map(async (chunk) => {
          let query = getSchemaClient(source.schema)
            .from(source.table)
            .select('*')
            .in('id', chunk);

          if (originContext) {
            query = query
              .eq('audit_status', 'approved')
              .in('question_origin', allowedQuestionOrigins(originContext.preference));
          }
          if (activeExamSourceKey) {
            query = query.eq('exam_source_key', activeExamSourceKey);
          }

          return query;
        }),
      );

      let sourceFailed = false;
      const collected: Question[] = [];
      for (const { data, error } of chunkResults) {
        if (error) {
          if (isMissingRelationError(error)) {
            markTableSourceMissing(source);
          }
          sourceFailed = true;
          break;
        }
        const rows = (data ?? []) as Array<Record<string, unknown>>;
        if (rows.length > 0) {
          const mapped = filterQuestionsByScope(mapQuestionRows(rows), questionScope);
          const filtered = practicalIds
            ? filterC1QuestionKind(mapped, practicalIds, params.contentKind ?? 'theory')
            : mapped;
          collected.push(...filtered);
        }
      }

      if (!sourceFailed) {
        if (collected.length > 0) {
          const byId = new Map(collected.map((q) => [q.id, q] as const));
          const ordered = ids.map((id) => byId.get(id)).filter((q): q is Question => Boolean(q));
          if (ordered.length > 0) {
            return ordered.slice(0, limit);
          }
        }
        if (params.skipSnapshotFallback) {
          return [];
        }
      }
    }
  }

  if (params.skipSnapshotFallback) return [];

  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 5000,
    contentKind: params.contentKind,
    questionScope,
    filters: params.filters ?? null,
  });
  const byId = new Map(snapshot.map((q) => [q.id, q] as const));
  const ordered = ids.map((id) => byId.get(id)).filter((q): q is Question => Boolean(q));
  return ordered.slice(0, limit);
};

export type CurriculumTopicOption = { label: string; count: number };

const topicOptionsCache = new Map<string, Promise<CurriculumTopicOption[]>>();

export const clearTopicOptionsCache = () => {
  topicOptionsCache.clear();
};

export const getCurriculumTopicOptionsWithCounts = async (params: {
  curriculum: string;
  questionScope?: PracticeQuestionScopeFilter;
}): Promise<CurriculumTopicOption[]> => {
  const curriculum = String(params.curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  const scope = params.questionScope ?? 'all';
  const originContext = isOriginManagedCurriculum(curriculum) ? await getQuestionOriginContext() : null;
  const cacheKey = `${curriculum}::${scope}::${originContext?.userId ?? ''}::${originContext?.preference ?? ''}`;
  const cached = topicOptionsCache.get(cacheKey);
  if (cached) return cached;

  const task = (async () => {
    const snapshot = await getQuestionSnapshotFromTables({
      curriculum,
      maxQuestions: 5000,
      questionScope: scope,
    });
    const topicCounts = new Map<string, number>();
    for (const question of snapshot) {
      const label = getCurriculumCategoryGroupLabel(curriculum, question.category);
      if (label) topicCounts.set(label, (topicCounts.get(label) ?? 0) + 1);
    }
    return Array.from(topicCounts, ([label, count]) => ({ label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true }));
  })().catch((error) => {
    topicOptionsCache.delete(cacheKey);
    throw error;
  });

  topicOptionsCache.set(cacheKey, task);
  return task;
};

// Keep the original names-only API available for other consumers.
export const getCurriculumTopicOptions = async (params: {
  curriculum: string;
  questionScope?: PracticeQuestionScopeFilter;
}): Promise<string[]> => (await getCurriculumTopicOptionsWithCounts(params)).map(({ label }) => label);

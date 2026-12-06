import { loadC1PracticalQuestionIds } from '../c1QuestionKind';
import { supabase } from '../supabaseClient';
import { isOriginManagedCurriculum, getQuestionOriginContext, allowedQuestionOrigins } from '../questionOriginPreference';
import { readQuestionAuditPresentation } from '../questionAuditPresentation';
import {
  QUESTION_BANK_LIST_SELECT,
  toOptionKey,
  toQuestionOriginLabel,
} from '../questionContracts';
import { getQuestionIdsByGeneralLawArticles } from '../../repositories/generalLawRepository';
import { mapQuestion, normalizeQuestionScope, readText } from '../quantiaMappers';
import type {
  OptionKey,
  PracticeFilters,
  PracticeQuestionScopeFilter,
  Question,
  QuestionBankListItem,
  QuestionBankPage,
  SyllabusType,
} from '../../types';
import { mapPracticeCloudError } from './cloudHelpers';
import {
  GENERAL_LAWS_CURRICULUM,
  GENERAL_LAWS_OPPOSITION_ID,
} from './generalLawsApi';
import {
  buildCurriculumCandidates,
  buildQuestionBankDedupeKey,
  canonicalizeCurriculumId,
  getActiveExamSourceKey,
  getCurriculumAliasCandidates,
  getCurriculumCategoryGroupLabel,
  getSharedCurriculumSources,
  normalizePracticeFilters,
  readFirstText,
  readOptionalNumber,
  readQuestionBankBibliographyAnswer,
  readQuestionCategoryLabel,
  type CurriculumQueryTarget,
} from './curriculumRegistry';
import {
  getCurriculumTopicOptionsWithCounts,
  getQuestionSnapshotFromTables,
  type CurriculumTopicOption,
} from './questionQueries';

export type QuestionBankCacheRow = {
  originLabel?: QuestionBankListItem['originLabel'];
  id: string;
  number: number | null;
  correctAnswer: OptionKey | null;
  syllabus: SyllabusType;
  text: string;
  category: string | null;
  topic: string | null;
  auditIncident: boolean;
  auditSeverity: 'conflict' | 'warning' | 'pending' | null;
  dedupeKey: string;
};

const questionBankDetailCache = new Map<string, Question>();
const questionBankIndexCache = new Map<string, Promise<QuestionBankCacheRow[]>>();

export const clearQuestionBankCaches = () => {
  questionBankDetailCache.clear();
  questionBankIndexCache.clear();
};

const mapQuestionBankCacheRow = (row: Record<string, unknown>): QuestionBankCacheRow | null => {
  const id = readText(row.id ?? row.question_id ?? row.uuid ?? row.slug);
  const correctAnswer =
    toOptionKey(
      row.respuesta_correcta ??
        row.correct_answer ??
        row.correct_option ??
        row.answer ??
        row.correct_answer_index,
    ) ?? readQuestionBankBibliographyAnswer(row);
  const text = readFirstText(row, [
    'pregunta',
    'pregunta_texto',
    'question_text',
    'statement',
    'prompt',
    'stem',
    'enunciado_pregunta',
    'enunciado',
    'texto',
    'question',
  ]);

  if (!id || !text) return null;

  const audit = readQuestionAuditPresentation(text, row.explicacion_editorial);
  const number = readOptionalNumber(
    row.numero ?? row.question_number ?? row.number ?? row.orden ?? row.order ?? row.position,
  );
  const category = readQuestionCategoryLabel(row);
  const topic = readFirstText(row, ['temario_pregunta', 'tema_pregunta', 'topic_name']);
  const syllabus =
    normalizeQuestionScope(
      row.question_scope ??
        row.question_scope_key ??
        row.raw_scope ??
        row.scope ??
        row.scope_key ??
        row.grupo ??
        row.temario_pregunta ??
        row.tema_pregunta ??
        row.subject_key,
    ) ?? 'common';

  return {
    id,
    number,
    correctAnswer,
    syllabus,
    text: audit.text,
    originLabel: toQuestionOriginLabel(row.question_origin),
    category,
    topic,
    auditIncident: audit.incident,
    auditSeverity: audit.severity,
    dedupeKey: buildQuestionBankDedupeKey({
      number,
      category,
      text: audit.text,
      correctAnswer,
    }),
  };
};

const buildQuestionBankIndexCacheKey = (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter,
  filters?: PracticeFilters | null,
) => {
  const normalizedFilters = normalizePracticeFilters(filters);
  return [
    canonicalizeCurriculumId(curriculum),
    questionScope,
    normalizedFilters?.generalLawId ?? '',
    ...(normalizedFilters?.generalLawBlockIds ?? []),
    ...(normalizedFilters?.generalLawArticleIds ?? []),
  ].join('|');
};

const resolveQuestionBankTargets = async (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
): Promise<CurriculumQueryTarget[]> => {
  const sharedTargets = getSharedCurriculumSources(curriculum, questionScope);
  const rawTargets: Array<{ curriculum: string; scope: PracticeQuestionScopeFilter }> =
    questionScope === 'common' && sharedTargets.length > 0
      ? [...sharedTargets]
      : questionScope === 'all' && sharedTargets.length > 0
        ? [{ curriculum, scope: 'specific' }, ...sharedTargets]
        : [{ curriculum, scope: questionScope }, ...sharedTargets];

  const targets = rawTargets.map((target) => ({
    curriculum: target.curriculum,
    scope: target.scope,
    candidates: Array.from(
      new Set([
        ...buildCurriculumCandidates(target.curriculum),
        ...getCurriculumAliasCandidates(target.curriculum),
      ]),
    ),
  }));

  const deduped = new Map<string, CurriculumQueryTarget>();
  for (const target of targets) {
    const key = `${canonicalizeCurriculumId(target.curriculum)}:${target.scope}`;
    if (!deduped.has(key)) {
      deduped.set(key, target);
    }
  }

  return Array.from(deduped.values());
};

const queryQuestionBankRowsForTarget = async (
  target: CurriculumQueryTarget,
  filters?: PracticeFilters | null,
) => {
  const normalizedFilters = normalizePracticeFilters(filters);
  const explicitEmptyBlockSelection =
    Array.isArray(filters?.generalLawBlockIds) && filters.generalLawBlockIds.length === 0;
  const explicitEmptyArticleSelection =
    Array.isArray(filters?.generalLawArticleIds) && filters.generalLawArticleIds.length === 0;
  const articleQuestionIds = normalizedFilters?.generalLawArticleIds?.length
    ? await getQuestionIdsByGeneralLawArticles(normalizedFilters.generalLawArticleIds)
    : null;

  const originContext = isOriginManagedCurriculum(target.curriculum) ? await getQuestionOriginContext() : null;
  const buildBaseQuery = (curriculumColumn: 'curriculum' | 'curriculum_key') => {
    let query = supabase
      .from('preguntas')
      .select(QUESTION_BANK_LIST_SELECT)
      .in(curriculumColumn, target.candidates);
    if (originContext) query = query.eq('audit_status','approved').in('question_origin',allowedQuestionOrigins(originContext.preference));
    const activeExamSourceKey = getActiveExamSourceKey(target.curriculum);
    if (activeExamSourceKey) {
      query = query.eq('exam_source_key', activeExamSourceKey);
    }
    if (normalizedFilters?.generalLawId) {
      query = query.eq('general_law_id', normalizedFilters.generalLawId);
    }
    if (normalizedFilters?.generalLawBlockIds?.length) {
      query = query.in('general_law_block_id', normalizedFilters.generalLawBlockIds);
    }
    if (articleQuestionIds?.length) {
      query = query.in('id', articleQuestionIds);
    } else if (
      normalizedFilters?.generalLawId &&
      (explicitEmptyBlockSelection || explicitEmptyArticleSelection || articleQuestionIds)
    ) {
      query = query.eq('id', -1);
    }
    if (
      normalizedFilters?.generalLawId ||
      normalizedFilters?.generalLawBlockIds?.length ||
      normalizedFilters?.generalLawArticleIds?.length
    ) {
      query = query
        .eq('opposition_id', normalizedFilters.oppositionId ?? GENERAL_LAWS_OPPOSITION_ID)
        .eq('curriculum', normalizedFilters.curriculum ?? GENERAL_LAWS_CURRICULUM)
        .eq('curriculum_key', normalizedFilters.curriculumKey ?? GENERAL_LAWS_CURRICULUM)
        .eq('grupo', normalizedFilters.grupo ?? 'especifico')
        .eq('question_scope_key', normalizedFilters.questionScopeKey === 'common' ? 'common' : 'specific');
    }
    return query.order('numero', { ascending: true }).order('id', { ascending: true });
  };

  const pageSize = 1000;
  const fetchByColumn = async (curriculumColumn: 'curriculum' | 'curriculum_key') => {
    const collected: Array<Record<string, unknown>> = [];
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await buildBaseQuery(curriculumColumn).range(from, from + pageSize - 1);
      if (error) {
        throw new Error(mapPracticeCloudError(error));
      }
      const page = (data ?? []) as Array<Record<string, unknown>>;
      collected.push(...page);
      if (page.length < pageSize) break;
    }
    return collected;
  };

  const practicalIdsPromise = originContext ? loadC1PracticalQuestionIds() : Promise.resolve(null);
  const preferCurriculumKeyFirst = isOriginManagedCurriculum(target.curriculum);
  let rawRows = await fetchByColumn(preferCurriculumKeyFirst ? 'curriculum_key' : 'curriculum');
  if (rawRows.length === 0) {
    rawRows = await fetchByColumn(preferCurriculumKeyFirst ? 'curriculum' : 'curriculum_key').catch(() => []);
  }

  const practicalIds = await practicalIdsPromise;
  return rawRows
    .filter(row => !practicalIds?.has(String(row.id)))
    .map(mapQuestionBankCacheRow)
    .filter((row): row is QuestionBankCacheRow => Boolean(row))
    .filter((row) => target.scope === 'all' || row.syllabus === target.scope);
};

const mergeQuestionBankRows = (rows: QuestionBankCacheRow[]) => {
  const deduped = new Map<string, QuestionBankCacheRow>();

  for (const row of rows) {
    if (!deduped.has(row.dedupeKey)) {
      deduped.set(row.dedupeKey, row);
    }
  }

  return Array.from(deduped.values()).sort((left, right) => {
    const leftNumber = left.number ?? Number.MAX_SAFE_INTEGER;
    const rightNumber = right.number ?? Number.MAX_SAFE_INTEGER;
    if (leftNumber !== rightNumber) return leftNumber - rightNumber;
    return left.id.localeCompare(right.id, 'es');
  });
};

export const getQuestionBankIndex = async (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
  filters?: PracticeFilters | null,
) => {
  const originContext = isOriginManagedCurriculum(curriculum) ? await getQuestionOriginContext() : null;
  const cacheKey = buildQuestionBankIndexCacheKey(curriculum, questionScope, filters) + '|' + (originContext?.userId ?? '') + '|' + (originContext?.preference ?? '');
  const existing = questionBankIndexCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    const targets = await resolveQuestionBankTargets(curriculum, questionScope);
    const rows = await Promise.all(targets.map((target) => queryQuestionBankRowsForTarget(target, filters)));
    return mergeQuestionBankRows(rows.flat());
  })().catch((error) => {
    questionBankIndexCache.delete(cacheKey);
    throw error;
  });

  questionBankIndexCache.set(cacheKey, task);
  return task;
};

// These three Osakidetza oppositions share one official-bibliography topic taxonomy
// across the personalised test and the question bank. Others retain their prior grouping.
const OFFICIAL_BIBLIOGRAPHY_CURRICULA = new Set([
  'osakidetza_mantenimiento_instalaciones',
  'osakidetza_tecnico_medio_administracion_gestion',
  'osakidetza_tecnico_superior_mantenimiento_instalaciones',
].map(canonicalizeCurriculumId));

const usesOfficialBibliographyTopics = (curriculum: string) =>
  OFFICIAL_BIBLIOGRAPHY_CURRICULA.has(canonicalizeCurriculumId(curriculum));

const getQuestionBankTopicLabel = (curriculum: string, question: QuestionBankCacheRow): string | null => {
  // Specific questions use the original syllabus topic, never their legal/bibliographic reference.
  if (usesOfficialBibliographyTopics(curriculum) && question.syllabus === 'specific') {
    const topic = String(question.topic ?? '').trim();
    // Includes combined official bibliography entries such as "Temas 16 y 21".
    return /^Temas?\s+\d+(?:\s|[·.:-])/i.test(topic) ? topic : null;
  }
  return getCurriculumCategoryGroupLabel(curriculum, question.category);
};

export const getQuestionBankTopicOptions = async (params: {
  curriculum: string;
  questionScope?: PracticeQuestionScopeFilter;
  filters?: PracticeFilters | null;
}): Promise<CurriculumTopicOption[]> => {
  // Share the exact same source as 'A tu medida': one list of syllabus topics and
  // counts in both experiences. Keep the existing behavior for other oppositions.
  if (usesOfficialBibliographyTopics(params.curriculum)) {
    return getCurriculumTopicOptionsWithCounts({
      curriculum: params.curriculum,
      questionScope: params.questionScope ?? 'all',
    });
  }

  const rows = await getQuestionBankIndex(params.curriculum, params.questionScope ?? 'all', params.filters ?? null);
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = getQuestionBankTopicLabel(params.curriculum, row);
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts, ([label, count]) => ({ label, count }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true }));
};

export const getQuestionBankPage = async (params: {
  curriculum: string;
  questionScope?: PracticeQuestionScopeFilter;
  page?: number;
  pageSize?: number;
  search?: string;
  topic?: string | null;
  filters?: PracticeFilters | null;
}): Promise<QuestionBankPage> => {
  const curriculum = params.curriculum;
  const questionScope = params.questionScope ?? 'all';
  const page = Math.max(0, Math.trunc(params.page ?? 0));
  const pageSize = Math.max(24, Math.min(180, Math.trunc(params.pageSize ?? 120)));
  const search = String(params.search ?? '').trim();
  const start = page * pageSize;
  const end = start + pageSize;
  const index = await getQuestionBankIndex(curriculum, questionScope, params.filters ?? null);
  const topic = String(params.topic ?? '').trim();
  const topicFiltered = topic
    ? index.filter((question) => getQuestionBankTopicLabel(curriculum, question) === topic)
    : index;
  const normalizedSearch = search.toLowerCase();
  const filtered = !normalizedSearch
    ? topicFiltered
    : /^\d{1,6}$/.test(search)
      ? topicFiltered.filter((question) => question.number === Number(search))
      : topicFiltered.filter(
          (question) =>
            question.text.toLowerCase().includes(normalizedSearch) ||
            String(question.category ?? '').toLowerCase().includes(normalizedSearch),
        );

  return {
    items: filtered.slice(start, end).map(
      (row): QuestionBankListItem => ({
        id: row.id,
        number: row.number,
        correctAnswer: row.correctAnswer,
        syllabus: row.syllabus,
        originLabel: row.originLabel,
        auditIncident: row.auditIncident,
        auditSeverity: row.auditSeverity,
      }),
    ),
    page,
    pageSize,
    hasNextPage: end < filtered.length,
  };
};

export const getQuestionBankQuestionDetail = async (params: {
  curriculum: string;
  questionId: string;
  questionScope?: PracticeQuestionScopeFilter;
}): Promise<Question> => {
  const questionId = String(params.questionId ?? '').trim();
  if (!questionId) {
    throw new Error('No se ha indicado una pregunta válida.');
  }

  const originContext = isOriginManagedCurriculum(params.curriculum) ? await getQuestionOriginContext() : null;
  const detailCacheKey = questionId + '|' + (originContext?.userId ?? '') + '|' + (originContext?.preference ?? '');
  const cached = questionBankDetailCache.get(detailCacheKey);
  if (originContext && (await loadC1PracticalQuestionIds()).has(questionId)) {
    throw new Error('Esta pregunta pertenece a un caso práctico. Abre la biblioteca de casos.');
  }
  if (cached && !originContext) return cached;

  try {
    const resolvedId = /^\d+$/.test(questionId) ? Number(questionId) : questionId;
    let query = supabase.from('preguntas').select('*').eq('id', resolvedId);
    if (originContext) query = query.eq('audit_status','approved').in('question_origin',allowedQuestionOrigins(originContext.preference));
    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      const question = mapQuestion((data ?? null) as Record<string, unknown>);
      if (question) {
        const bibliographyAnswer = question.auditIncident
          ? readQuestionBankBibliographyAnswer(data as Record<string, unknown>)
          : null;
        const bankQuestion = !question.correctAnswer && bibliographyAnswer
          ? { ...question, correctAnswer: bibliographyAnswer }
          : question;
        questionBankDetailCache.set(detailCacheKey, bankQuestion);
        return bankQuestion;
      }
      throw new Error('No se ha podido interpretar la pregunta seleccionada.');
    }
    if (error) {
      throw new Error(mapPracticeCloudError(error));
    }
    throw new Error('No se ha encontrado la pregunta seleccionada.');
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error('No se ha podido cargar la pregunta seleccionada.');
  }
};

export const getQuestionBankSnapshot = async (params: {
  curriculum: string;
  questionScope?: PracticeQuestionScopeFilter;
  maxQuestions?: number;
  filters?: PracticeFilters | null;
}): Promise<Question[]> => {
  return getQuestionSnapshotFromTables({
    curriculum: params.curriculum,
    maxQuestions: params.maxQuestions ?? 4000,
    questionScope: params.questionScope ?? 'all',
    filters: params.filters ?? null,
  });
};

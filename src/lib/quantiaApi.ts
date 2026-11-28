import { getSafeSupabaseSession, supabase } from './supabaseClient';
import { readQuestionAuditPresentation } from './questionAuditPresentation';
import { createId } from './id';
import {
  QUESTION_BANK_LIST_SELECT,
  toQuestionOriginLabel,
  parseSyllabusType,
  toOptionKey,
} from './questionContracts';
import { getLocaleForCurriculum, isGoiTeknikariaCurriculum } from './locale';
import { getQuestionIdsByGeneralLawArticles } from '../repositories/generalLawRepository';
import { selectQuestionsFromRandomCycle } from './randomQuestionCycle';
import {
  selectAdaptiveQuestions,
  type AdaptiveQuestionActivity,
  type AdaptiveSelectionProfile,
} from './adaptiveQuestionSelection';
import {
  buildQuestionBlockPerformance,
  filterAttemptsForMistakeReview,
  selectMostFailedQuestionIds,
  type QuestionBlockAttempt,
  type QuestionBlockPerformance,
  type MistakeReviewPeriod,
} from './questionBlockStats';
import { getPendingQuestionActivity, syncQuestionActivity } from './questionActivity';
import { mergePracticeSessionHistory, type PracticeActivitySummaryRow } from './practiceStatistics';
import {
  buildStatsAttemptTelemetry,
  type StatsAttemptTelemetry,
  type TelemetryAttemptItem,
} from './statsInsights';
import {
  enqueuePracticeSessionSync,
  readQueuedPracticeSessionSyncs,
  removeQueuedPracticeSessionSync,
  type PracticeSessionSyncPayload,
} from './practiceSessionSyncQueue';
import {
  mapAccountIdentity,
  mapCategoryRiskSummary,
  mapLearningDashboard,
  mapLearningDashboardV2,
  mapPressureInsights,
  mapPressureInsightsV2,
  mapQuestion,
  mapSession,
  normalizeQuestionScope,
  readNumber,
  readText,
} from './quantiaMappers';
import type {
  AccountIdentity,
  ActivePracticeSession,
  CloudPracticeState,
  OptionKey,
  PracticeExamTarget,
  PracticeFilters,
  PracticeLearningDashboardV2,
  PracticeQuestionScopeFilter,
  PracticeSessionSummary,
  Question,
  QuestionBankListItem,
  QuestionBankPage,
  SyllabusType,
  TestAnswer,
} from '../types';
import { formatSyllabusLabel } from '../types';
import { DEFAULT_CURRICULUM } from './quantia/constants';
import type { CurriculumOption, DashboardBundle } from './quantia/types';

export { DEFAULT_CURRICULUM } from './quantia/constants';
export type { CurriculumOption, DashboardBundle } from './quantia/types';
import {
  getAccessTokenForFunctionsInvoke,
  isMissingColumnError,
  isMissingRelationError,
  isSchemaCacheSignatureError,
  mapPracticeCloudError,
  type PostgrestLikeError,
} from './quantia/cloudHelpers';
import {
  GENERAL_LAWS_CURRICULUM,
  GENERAL_LAWS_OPPOSITION_ID,
} from './quantia/generalLawsApi';

export {
  GENERAL_LAWS_CURRICULUM,
  FALLBACK_GENERAL_LAW_39_2015_ID,
  getPublishedGeneralLaws,
  getPublishedGeneralLawBlocks,
} from './quantia/generalLawsApi';
export {
  getStudyData,
  getAllUserStudyData,
  saveStudyData,
  setLastVisitedStudyQuestion,
  getLastVisitedStudyQuestion,
  type StudyQuestionData,
  type UserStudyLibraryData,
} from './quantia/studyAnnotationsApi';
export {
  getQuantiaManagementPermissions,
  adminFindAdjacentQuestionId,
  adminListQuestions,
  adminGetQuestionDetail,
  adminCreateQuestion,
  adminUpdateQuestion,
  adminResolveOppositionConfigByOppositionId,
  adminListUsers,
  adminLearningRecord,
  adminGetUserDetail,
  adminCreateUser,
  adminCreateRestrictedQuestionBankViewer,
  adminUpdateUserName,
  adminDeleteUser,
  adminResetUserData,
  adminSetUserPassword,
  adminSetUserActive,
  adminSetUserActiveOpposition,
  adminListCatalogTables,
  adminGetTableColumns,
  adminUpsertCatalogRow,
} from './quantia/adminApi';

type SchemaName = 'app' | 'public';

type TableSource = {
  schema: SchemaName;
  table: string;
};

const getTableSourceKey = (source: TableSource) => `${source.schema}.${source.table}`;
const missingTableSources = new Set<string>();
const missingCurriculumRpcs = new Set<string>();
const questionBankDetailCache = new Map<string, Question>();

type QuestionBankCacheRow = {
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

const questionBankIndexCache = new Map<string, Promise<QuestionBankCacheRow[]>>();

const FALLBACK_CURRICULUM_OPTIONS: CurriculumOption[] = [
  { id: DEFAULT_CURRICULUM, label: 'Administrativo' },
  { id: 'auxiliar_administrativo', label: 'Auxiliar administrativo' },
  { id: 'osakidetza_electromedicina', label: 'Electromedicina' },
  { id: 'osakidetza_mantenimiento_instalaciones', label: 'Mantenimiento e Instalaciones' },
  {
    id: 'osakidetza_tecnico_superior_mantenimiento_instalaciones',
    label: 'Técnico Superior de Mantenimiento',
  },
  {
    id: 'osakidetza_tecnico_medio_administracion_gestion',
    label: 'Técnico/a Medio Administración y Gestión',
  },
  {
    id: 'osakidetza_tecnico_superior_organizacion',
    label: 'Técnico Superior Organización',
  },
  {
    id: 'tecnico_superior_administracion_y_gestion',
    label: 'Técnico/a Superior Administración y Gestión',
  },
  { id: 'general', label: 'General' },
  { id: 'leyes_generales', label: 'Leyes Generales' },
  { id: 'goi-teknikaria', label: 'Goi-teknikaria' },
];

const GOI_TEKNIKARIA_EXAM_SOURCE_KEY = 'goi-mailako-azterketa-2026';

const CURRICULUM_RPC_NAMES: string[] = [];

const CURRICULUM_TABLE_SOURCES: TableSource[] = [
  { schema: 'app', table: 'practice_profiles' },
  { schema: 'public', table: 'opposition_configs' },
];

const QUESTION_TABLE_SOURCES: TableSource[] = [
  { schema: 'public', table: 'preguntas' },
];

const SESSION_TABLE_SOURCES: TableSource[] = [
  { schema: 'app', table: 'practice_sessions' },
];

const ATTEMPT_TABLE_SOURCES: TableSource[] = [
  { schema: 'app', table: 'user_question_state' },
  { schema: 'app', table: 'question_attempt_events' },
  { schema: 'app', table: 'practice_attempts' },
  { schema: 'app', table: 'practice_sessions' },
];

const CURRICULUM_FIELD_ALIASES = [
  'curriculum',
  'curriculum_slug',
  'curriculum_code',
  'curriculum_key',
  'oposicion',
  'oposicion_slug',
  'oposicion_codigo',
  'oposicion_key',
  'opposition',
  'opposition_slug',
  'opposition_code',
  'opposition_key',
  'curriculum_id',
  'oposicion_id',
  'opposition_id',
] as const;

const CURRICULUM_LABEL_ALIASES = [
  'curriculum_label',
  'curriculum_name',
  'display_name',
  'displayName',
  'label',
  'name',
  'title',
  'oposicion_nombre',
  'opposition_name',
] as const;

const QUESTION_CURRICULUM_FIELD_ALIASES = [
  ...CURRICULUM_FIELD_ALIASES,
  'curriculum_label',
  'curriculum_name',
  'oposicion_nombre',
  'opposition_name',
  'temario_pregunta',
  'subject_key',
] as const;

const QUESTION_CATEGORY_FIELD_ALIASES = [
  'ley_referencia',
  'category',
  'tema',
  'topic',
  'subject',
  'materia',
  'subtema',
  'temario_pregunta',
  'topic_label',
  'topicLabel',
  'tema_pregunta',
  'topic_name',
  'bloque',
] as const;

const CURRICULUM_VALUE_PREFERENCE_ALIASES = [
  'curriculum',
  'curriculum_slug',
  'curriculum_code',
  'curriculum_key',
  'oposicion_slug',
  'oposicion_codigo',
  'oposicion_key',
  'opposition_slug',
  'opposition_code',
  'opposition_key',
  'oposicion',
  'opposition',
  'slug',
  'code',
  'curriculum_id',
  'oposicion_id',
  'opposition_id',
] as const;

const canonicalizeCurriculumId = (value: string) => String(value).trim().toLowerCase().replace(/_/g, '-');

const CURRICULUM_ALIAS_GROUPS = [
  {
    key: 'osakidetza-admin',
    label: 'Administrativo',
    aliases: ['osakidetza_admin', 'osakidetza-admin', 'administrativo'],
  },
  {
    key: 'auxiliar-administrativo',
    label: 'Auxiliar administrativo',
    aliases: ['auxiliar_administrativo', 'auxiliar-administrativo', 'auxiliar administrativo'],
  },
  {
    key: 'osakidetza-electromedicina',
    label: 'Electromedicina',
    aliases: [
      'osakidetza_electromedicina',
      'osakidetza-electromedicina',
      'electromedicina',
    ],
  },
  {
    key: 'osakidetza-mantenimiento-instalaciones',
    label: 'Mantenimiento e Instalaciones',
    aliases: [
      'osakidetza_mantenimiento_instalaciones',
      'osakidetza-mantenimiento-instalaciones',
      'mantenimiento e instalaciones',
    ],
  },
  {
    key: 'osakidetza-tecnico-superior-mantenimiento-instalaciones',
    label: 'Técnico Superior de Mantenimiento',
    aliases: [
      'osakidetza_tecnico_superior_mantenimiento_instalaciones',
      'osakidetza-tecnico-superior-mantenimiento-instalaciones',
      'tecnico superior mantenimiento instalaciones',
      'técnico superior mantenimiento instalaciones',
      'tecnico/a superior mantenimiento e instalaciones',
      'técnico/a superior mantenimiento e instalaciones',
    ],
  },
  {
    key: 'osakidetza-tecnico-superior-organizacion',
    label: 'Técnico Superior Organización',
    aliases: [
      'osakidetza_tecnico_superior_organizacion',
      'osakidetza-tecnico-superior-organizacion',
      'tecnico superior organizacion',
      'técnico superior organización',
    ],
  },
  {
    key: 'osakidetza-tecnico-medio-administracion-gestion',
    label: 'Técnico/a Medio Administración y Gestión',
    aliases: [
      'osakidetza_tecnico_medio_administracion_gestion',
      'osakidetza-tecnico-medio-administracion-gestion',
      'osakidetza-tecnico-medio-administracion-y-gestion',
      'tecnico medio administracion y gestion',
      'técnico medio administración y gestión',
      'tecnico/a medio administracion y gestion',
      'técnico/a medio administración y gestión',
    ],
  },
  {
    key: 'goi-teknikaria',
    label: 'Goi-teknikaria',
    aliases: ['goi-teknikaria', 'goi_teknikaria', 'goi-teknikaria-eu', 'goi_teknikaria_eu'],
  },
  {
    key: 'tecnico-superior-administracion-y-gestion',
    label: 'Técnico/a Superior Administración y Gestión',
    aliases: [
      'tecnico_superior_administracion_y_gestion',
      'tecnico-superior-administracion-y-gestion',
      'tecnico superior administracion y gestion',
      'técnico superior administración y gestión',
      'tecnico/a superior administracion y gestion',
      'técnico/a superior administración y gestión',
    ],
  },
] as const;

type SharedCurriculumSource = {
  curriculum: string;
  scope: PracticeQuestionScopeFilter;
};

const CURRICULUM_SHARED_QUESTION_SOURCES: Record<
  string,
  Partial<Record<PracticeQuestionScopeFilter, SharedCurriculumSource[]>>
> = {
  'auxiliar-administrativo': {
    all: [{ curriculum: DEFAULT_CURRICULUM, scope: 'common' }],
    common: [{ curriculum: DEFAULT_CURRICULUM, scope: 'common' }],
  },
  'osakidetza-electromedicina': {
    all: [{ curriculum: DEFAULT_CURRICULUM, scope: 'common' }],
    common: [{ curriculum: DEFAULT_CURRICULUM, scope: 'common' }],
  },
  'osakidetza-mantenimiento-instalaciones': {
    all: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
    common: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
  },
  'osakidetza-tecnico-superior-mantenimiento-instalaciones': {
    all: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
    common: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
  },
  'osakidetza-tecnico-superior-organizacion': {
    all: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
    common: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
  },
  'osakidetza-tecnico-medio-administracion-gestion': {
    all: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
    common: [{ curriculum: 'tecnico_superior_administracion_y_gestion', scope: 'common' }],
  },
};

const getCurriculumAliasGroup = (value: string) => {
  const normalized = canonicalizeCurriculumId(value);
  return CURRICULUM_ALIAS_GROUPS.find((group) =>
    group.aliases.some((alias) => canonicalizeCurriculumId(alias) === normalized),
  );
};

const getCurriculumAliasCandidates = (value: string) => {
  const group = getCurriculumAliasGroup(value);
  if (!group) return [];

  return group.aliases.flatMap((alias) => {
    const trimmed = alias.trim();
    if (!trimmed) return [];

    return Array.from(
      new Set([
        trimmed,
        trimmed.toLowerCase(),
        trimmed.replace(/-/g, '_'),
        trimmed.replace(/_/g, '-'),
      ]),
    );
  });
};

const getActiveExamSourceKey = (curriculum: string) =>
  canonicalizeCurriculumId(curriculum) === 'goi-teknikaria'
    ? GOI_TEKNIKARIA_EXAM_SOURCE_KEY
    : null;

const shouldUseExamSourceScopedTables = (curriculum: string) => Boolean(getActiveExamSourceKey(curriculum));

export const getSharedCurriculumSources = (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter,
) => {
  const normalized = canonicalizeCurriculumId(curriculum);
  const sources = CURRICULUM_SHARED_QUESTION_SOURCES[normalized];
  if (!sources) return [];
  return sources[questionScope] ?? [];
};

const buildCurriculumCandidates = (curriculum: string) => {
  const raw = String(curriculum ?? '').trim();
  const lower = raw.toLowerCase();
  const capitalized = raw ? raw[0].toUpperCase() + raw.slice(1) : '';
  const capitalizedLower = lower ? lower[0].toUpperCase() + lower.slice(1) : '';
  const spacedRaw = raw.replace(/[_-]+/g, ' ').trim();
  const spacedLower = spacedRaw.toLowerCase();
  const spacedCapitalized = spacedRaw ? spacedRaw[0].toUpperCase() + spacedRaw.slice(1) : '';
  const spacedTitle = spacedLower
    .split(' ')
    .filter(Boolean)
    .map((part) => (part.length ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
  const candidates = new Set<string>();
  for (const value of [
    raw,
    lower,
    capitalized,
    capitalizedLower,
    spacedRaw,
    spacedLower,
    spacedCapitalized,
    spacedTitle,
  ]) {
    if (!value) continue;
    candidates.add(value);
    candidates.add(value.replace(/-/g, '_'));
    candidates.add(value.replace(/_/g, '-'));
    for (const alias of getCurriculumAliasCandidates(value)) {
      candidates.add(alias);
    }
  }
  return Array.from(candidates);
};

const curriculumCandidatesCache = new Map<string, Promise<string[]>>();
const curriculumContextCandidatesCache = new Map<string, Promise<string[]>>();

const resolveCurrentUserCurriculumContextCandidates = async (
  curriculum: string,
  baseCandidates: string[],
) => {
  const cacheKey = canonicalizeCurriculumId(curriculum);
  if (curriculumContextCandidatesCache.has(cacheKey)) {
    return curriculumContextCandidatesCache.get(cacheKey)!;
  }

  const task = (async () => {
    const session = await getSafeSupabaseSession().catch(() => null);
    const userId = readText(session?.user?.id);
    if (!userId) return [];

    const { data: profiles, error: profilesError } = await supabase
      .from('user_opposition_profiles')
      .select('opposition_id,is_active_context,is_primary')
      .eq('user_id', userId)
      .limit(24);

    if (profilesError || !Array.isArray(profiles) || profiles.length === 0) {
      return [];
    }

    const oppositionIds = profiles
      .map((row) => readText((row as Record<string, unknown>).opposition_id))
      .filter((value): value is string => Boolean(value));

    if (oppositionIds.length === 0) return [];

    const normalizedBase = new Set(baseCandidates.map((value) => canonicalizeCurriculumId(value)));
    const { data: configs, error: configsError } = await supabase
      .from('opposition_configs')
      .select('opposition_id,config_json')
      .in('opposition_id', oppositionIds);

    if (configsError || !Array.isArray(configs) || configs.length === 0) {
      return [];
    }

    const resolved = new Set<string>();
    for (const row of configs as Array<Record<string, unknown>>) {
      const oppositionId = readText(row.opposition_id);
      const cfg =
        row.config_json && typeof row.config_json === 'object' && !Array.isArray(row.config_json)
          ? (row.config_json as Record<string, unknown>)
          : null;
      if (!cfg) continue;

      const cfgValues = [
        readText(cfg.curriculum),
        readText(cfg.curriculum_key ?? cfg.curriculumKey),
        readText(cfg.label ?? cfg.name ?? cfg.title),
      ].filter((value): value is string => Boolean(value));

      const matches = cfgValues.some((value) => normalizedBase.has(canonicalizeCurriculumId(value)));
      if (!matches) continue;

      if (oppositionId) resolved.add(oppositionId);
      for (const value of cfgValues) resolved.add(value);
    }

    return Array.from(resolved);
  })();

  curriculumContextCandidatesCache.set(cacheKey, task);
  return task;
};

const resolveCurriculumCandidates = async (curriculum: string) => {
  const cacheKey = canonicalizeCurriculumId(curriculum);
  if (curriculumCandidatesCache.has(cacheKey)) {
    return curriculumCandidatesCache.get(cacheKey)!;
  }

  const task = (async () => {
    const baseCandidates = buildCurriculumCandidates(curriculum);
    const normalized = new Set(baseCandidates.map((value) => String(value).trim().toLowerCase()));
    const resolvedIds = new Set<string>();

    for (const source of CURRICULUM_TABLE_SOURCES) {
      if (isKnownMissingTableSource(source)) continue;

      const { data, error } = await getSchemaClient(source.schema).from(source.table).select('*').limit(220);
      if (error) {
        if (isMissingRelationError(error)) {
          markTableSourceMissing(source);
          continue;
        }
        if (isMissingColumnError(error)) continue;
        continue;
      }

      const rows = (data ?? []) as Array<Record<string, unknown>>;
      for (const row of rows) {
        const values = [
          ...CURRICULUM_VALUE_PREFERENCE_ALIASES.map((key) => readText(row[key])),
          ...CURRICULUM_LABEL_ALIASES.map((key) => readText(row[key])),
        ].filter((value): value is string => Boolean(value));

        const matches = values.some((value) => normalized.has(String(value).trim().toLowerCase()));
        if (!matches) continue;

        for (const idKey of ['id', 'curriculum_id', 'oposicion_id', 'opposition_id'] as const) {
          const idValue = readText((row as Record<string, unknown>)[idKey]);
          if (idValue) resolvedIds.add(idValue);
        }
      }

      if (resolvedIds.size > 0) {
        break;
      }
    }

    const userContextCandidates = await resolveCurrentUserCurriculumContextCandidates(
      curriculum,
      baseCandidates,
    ).catch(() => []);
    for (const candidate of userContextCandidates) {
      resolvedIds.add(candidate);
    }

    const all = Array.from(new Set([...baseCandidates, ...Array.from(resolvedIds)]));
    return all;
  })();

  curriculumCandidatesCache.set(cacheKey, task);
  return task;
};

type CurriculumQueryTarget = {
  curriculum: string;
  candidates: string[];
  scope: PracticeQuestionScopeFilter;
};

const resolveQuestionCurriculumTargets = async (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
): Promise<CurriculumQueryTarget[]> => {
  const rawTargets: Array<{ curriculum: string; scope: PracticeQuestionScopeFilter }> = [
    { curriculum, scope: questionScope },
    ...getSharedCurriculumSources(curriculum, questionScope),
  ];

  const targets = await Promise.all(
    rawTargets.map(async (target) => ({
      curriculum: target.curriculum,
      scope: target.scope,
      candidates: await resolveCurriculumCandidates(target.curriculum),
    })),
  );

  const deduped = new Map<string, CurriculumQueryTarget>();
  for (const target of targets) {
    const key = `${canonicalizeCurriculumId(target.curriculum)}:${target.scope}`;
    if (!deduped.has(key)) {
      deduped.set(key, target);
    }
  }

  return Array.from(deduped.values());
};

const hasSharedQuestionSources = (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
) => getSharedCurriculumSources(curriculum, questionScope).length > 0;

const getSchemaClient = (schema: SchemaName) =>
  schema === 'app' ? supabase.schema('app') : supabase;

const isKnownMissingTableSource = (source: TableSource) =>
  missingTableSources.has(getTableSourceKey(source));

const markTableSourceMissing = (source: TableSource) => {
  missingTableSources.add(getTableSourceKey(source));
};

const readFirstText = (row: Record<string, unknown>, keys: readonly string[]) => {
  for (const key of keys) {
    const value = readText(row[key]);
    if (value) return value;
  }
  return null;
};

const readOptionalNumber = (value: unknown) => {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeCategoryLabel = (value: string | null | undefined) =>
  String(value ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const readQuestionCategoryLabel = (row: Record<string, unknown>) =>
  readFirstText(row, QUESTION_CATEGORY_FIELD_ALIASES);

const normalizeQuestionBankText = (value: string) =>
  value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

const buildQuestionBankDedupeKey = (row: {
  number: number | null;
  category: string | null;
  text: string;
  correctAnswer: OptionKey | null;
}) =>
  [
    row.number ?? '',
    normalizeCategoryLabel(row.category),
    normalizeQuestionBankText(row.text),
    row.correctAnswer,
  ].join('|');

const buildQuestionContentDedupKey = (row: {
  number: number | null;
  category: string | null;
  text: string | null;
  correctAnswer: OptionKey | null;
}) => {
  const normalizedText = normalizeQuestionBankText(String(row.text ?? ''));
  if (!normalizedText) return null;

  return [
    row.number ?? '',
    normalizeCategoryLabel(row.category),
    normalizedText,
    row.correctAnswer,
  ].join('|');
};

// La respuesta bibliográfica de una pregunta auditada solo se usa en el banco de estudio.
// No modifica la clave de puntuación de los test ni la respuesta oficial original.
const readQuestionBankBibliographyAnswer = (row: Record<string, unknown>): OptionKey | null => {
  if (row.curriculum_key !== 'osakidetza_tecnico_superior_mantenimiento_instalaciones') return null;
  const editorial = typeof row.explicacion_editorial === 'string' ? row.explicacion_editorial : '';
  if (!editorial.startsWith('[INCIDENCIA_AUDITADA: MOSTRAR_ASTERISCO_EN_UI]')) return null;
  const match = editorial.match(/\[RESPUESTA_BIBLIOGRAFICA:([A-D])\]/i);
  return match ? toOptionKey(match[1]) : null;
};

const mapQuestionBankCacheRow = (row: Record<string, unknown>): QuestionBankCacheRow | null => {
  const id = readText(row.id ?? row.question_id ?? row.uuid ?? row.slug);
  const correctAnswer = toOptionKey(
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

  const buildBaseQuery = () => {
    let query = supabase
      .from('preguntas')
      .select(QUESTION_BANK_LIST_SELECT)
      .in('curriculum', target.candidates);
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
  const rawRows: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildBaseQuery().range(from, from + pageSize - 1);
    if (error) {
      throw new Error(mapPracticeCloudError(error));
    }
    const page = (data ?? []) as Array<Record<string, unknown>>;
    rawRows.push(...page);
    if (page.length < pageSize) break;
  }

  return rawRows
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

const getQuestionBankIndex = async (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
  filters?: PracticeFilters | null,
) => {
  const cacheKey = buildQuestionBankIndexCacheKey(curriculum, questionScope, filters);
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

const isLawSelectionCurriculum = (curriculum: string) =>
  canonicalizeCurriculumId(curriculum) === 'leyes-generales';

const toSentenceCase = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

const stripLawArticlePrefix = (value: string) =>
  value
    .replace(
      /^(?:arts?|art(?:[íi]culo)?s?)\.?\s*(?:\d+[A-Za-zºª]*(?:\.\d+)?(?:\s*(?:bis|ter|qu[aá]ter))?(?:\s*(?:,|y)\s*)?)+(?:\s*[.:)-])?\s*/i,
      '',
    )
    .replace(/^(?:de la|de las|de los|del|de|la|las|los|el)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

const getLawGroupLabel = (value: string | null | undefined) => {
  const raw = String(value ?? '').trim();
  if (!raw) return null;

  const cleaned = stripLawArticlePrefix(raw);
  if (!cleaned) return null;

  if (/(constituci[oó]n|(?:^|\W)ce(?:\W|$))/i.test(cleaned)) {
    return 'Constitución';
  }

  const explicitLawMatchers = [
    /\b(ley(?:\s+org[aá]nica)?(?:\s+foral)?\s+\d+\/\d{4})\b/i,
    /\b(real\s+decreto(?:\s+legislativo)?\s+\d+\/\d{4})\b/i,
    /\b(real\s+decreto-ley\s+\d+\/\d{4})\b/i,
    /\b(estatuto\s+de\s+autonom[ií]a[^.,;:]*)\b/i,
  ];

  for (const matcher of explicitLawMatchers) {
    const match = cleaned.match(matcher);
    if (match?.[1]) {
      return toSentenceCase(match[1].replace(/\s+/g, ' ').trim());
    }
  }

  return toSentenceCase(cleaned);
};

export const getCurriculumCategoryGroupLabel = (
  curriculum: string,
  category: string | null | undefined,
) => {
  const raw = String(category ?? '').trim();
  if (!raw) return null;

  if (isGoiTeknikariaCurriculum(curriculum)) {
    const syllabus = parseSyllabusType(raw);
    if (syllabus) {
      return formatSyllabusLabel(syllabus, getLocaleForCurriculum(curriculum), { curriculum });
    }
  }

  if (!isLawSelectionCurriculum(curriculum)) {
    return raw;
  }

  return getLawGroupLabel(category);
};

const normalizePracticeFilters = (filters?: PracticeFilters | null): PracticeFilters | null => {
  if (!filters) return null;
  const oppositionId = readText(filters.oppositionId);
  const curriculum = readText(filters.curriculum);
  const curriculumKey = readText(filters.curriculumKey);
  const grupo = readText(filters.grupo);
  const questionScopeKey = readText(filters.questionScopeKey) as PracticeFilters['questionScopeKey'];
  const generalLawId = readText(filters.generalLawId);
  const generalLawBlockIds = Array.isArray(filters.generalLawBlockIds)
    ? Array.from(new Set(filters.generalLawBlockIds.map((value) => readText(value)).filter(Boolean) as string[]))
    : [];
  const generalLawArticleIds = Array.isArray(filters.generalLawArticleIds)
    ? Array.from(new Set(filters.generalLawArticleIds.map((value) => readText(value)).filter(Boolean) as string[]))
    : [];
  const generalLawScopeId = readText(filters.generalLawScopeId);
  if (
    !oppositionId &&
    !curriculum &&
    !curriculumKey &&
    !grupo &&
    !questionScopeKey &&
    !generalLawId &&
    generalLawBlockIds.length === 0 &&
    generalLawArticleIds.length === 0 &&
    !generalLawScopeId
  ) {
    return null;
  }
  return {
    oppositionId: oppositionId ?? null,
    curriculum: curriculum ?? null,
    curriculumKey: curriculumKey ?? null,
    grupo: grupo ?? null,
    questionScopeKey: questionScopeKey ?? null,
    generalLawId: generalLawId ?? null,
    generalLawBlockIds,
    generalLawArticleIds,
    generalLawScopeId: generalLawScopeId ?? null,
  };
};

const hasGeneralLawScopedFilters = (filters?: PracticeFilters | null) => {
  const normalized = normalizePracticeFilters(filters);
  return Boolean(
    normalized?.generalLawId ||
      normalized?.generalLawBlockIds?.length ||
      normalized?.generalLawArticleIds?.length ||
      normalized?.generalLawScopeId,
  );
};

const hasCurriculumActivity = (option: Pick<CurriculumOption, 'sessionCount' | 'answeredCount' | 'lastStudiedAt'>) =>
  (option.sessionCount ?? 0) > 0 ||
  (option.answeredCount ?? 0) > 0 ||
  Boolean(option.lastStudiedAt);

const isOpaqueCurriculumValue = (value: string) => {
  const normalized = value.trim();
  if (!normalized) return true;

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(normalized);
  const isLongNumeric = /^\d{6,}$/.test(normalized);
  const isHashLike = /^[0-9a-f]{16,}$/i.test(normalized);

  return isUuid || isLongNumeric || isHashLike;
};

export const formatCurriculumLabel = (curriculum: string) => {
  const normalized = curriculum.trim();
  if (!normalized) return 'Oposicion';

  const aliasGroup = getCurriculumAliasGroup(normalized);
  if (aliasGroup) return aliasGroup.label;

  const known = FALLBACK_CURRICULUM_OPTIONS.find((option) => option.id === normalized);
  if (known) return known.label;

  return normalized
    .split(/[_-]+/)
    .filter(Boolean)
    .map((segment) => {
      if (segment.length <= 3) return segment.toUpperCase();
      return segment[0].toUpperCase() + segment.slice(1);
    })
    .join(' ');
};

export const buildFallbackCurriculumOptions = (preferredCurriculum?: string) => {
  const options = [...FALLBACK_CURRICULUM_OPTIONS];
  const normalizedPreferred = preferredCurriculum?.trim();
  if (
    normalizedPreferred &&
    !options.some((option) => option.id === normalizedPreferred)
  ) {
    options.unshift({
      id: normalizedPreferred,
      label: formatCurriculumLabel(normalizedPreferred),
    });
  }
  return options;
};

const extractCurriculumId = (row: Record<string, unknown>) => {
  const nestedConfig =
    row.config_json && typeof row.config_json === 'object' && !Array.isArray(row.config_json)
      ? (row.config_json as Record<string, unknown>)
      : null;
  const sourceRow = nestedConfig ? { ...row, ...nestedConfig } : row;

  const candidates = CURRICULUM_VALUE_PREFERENCE_ALIASES.map((key) => readText(sourceRow[key])).filter(
    (value): value is string => Boolean(value),
  );

  if (candidates.length === 0) return null;
  const preferredCandidate = candidates.find((value) => !isOpaqueCurriculumValue(value));
  return preferredCandidate ?? candidates[0];
};

const buildNormalizedCurriculumCandidateSet = (values: string[]) => {
  const normalized = new Set<string>();
  for (const value of values) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) continue;
    normalized.add(trimmed.toLowerCase());
    normalized.add(canonicalizeCurriculumId(trimmed));
  }
  return normalized;
};

const rowMatchesCurriculumCandidates = (
  row: Record<string, unknown>,
  normalizedCandidates: Set<string>,
) => {
  const rawValues = [
    ...CURRICULUM_VALUE_PREFERENCE_ALIASES.map((key) => readText(row[key])),
    ...CURRICULUM_LABEL_ALIASES.map((key) => readText(row[key])),
  ].filter((value): value is string => Boolean(value));

  for (const value of rawValues) {
    const trimmed = String(value).trim();
    if (!trimmed) continue;
    if (normalizedCandidates.has(trimmed.toLowerCase())) return true;
    if (normalizedCandidates.has(canonicalizeCurriculumId(trimmed))) return true;
  }

  return false;
};

const rowHasCurriculumMetadata = (row: Record<string, unknown>) => {
  const rawValues = [
    ...CURRICULUM_VALUE_PREFERENCE_ALIASES.map((key) => readText(row[key])),
    ...CURRICULUM_LABEL_ALIASES.map((key) => readText(row[key])),
  ].filter((value): value is string => Boolean(value));

  return rawValues.length > 0;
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

const extractCurriculumOption = (row: Record<string, unknown>): CurriculumOption | null => {
  const nestedConfig =
    row.config_json && typeof row.config_json === 'object' && !Array.isArray(row.config_json)
      ? (row.config_json as Record<string, unknown>)
      : null;
  const sourceRow = nestedConfig ? { ...row, ...nestedConfig } : row;
  const id = extractCurriculumId(sourceRow);
  if (!id) return null;

  return {
    id,
    label:
      canonicalizeCurriculumId(id) === 'osakidetza-tecnico-superior-organizacion'
        ? formatCurriculumLabel(id)
        : readFirstText(sourceRow, CURRICULUM_LABEL_ALIASES) ?? formatCurriculumLabel(id),
    questionCount: readOptionalNumber(
      sourceRow.question_count ??
        sourceRow.total_questions ??
        sourceRow.questions_count ??
        sourceRow.total,
    ),
    sessionCount: readOptionalNumber(sourceRow.total_sessions ?? sourceRow.session_count),
    answeredCount: readOptionalNumber(sourceRow.total_answered ?? sourceRow.answered_count),
    lastStudiedAt: readText(sourceRow.last_studied_at ?? sourceRow.last_answered_at ?? sourceRow.updated_at),
  };
};

const mergeCurriculumOptions = (
  options: CurriculumOption[],
  preferredCurriculum?: string,
): CurriculumOption[] => {
  const merged = new Map<string, CurriculumOption>();

  for (const option of options) {
    const id = option.id.trim();
    if (!id) continue;

    const current = merged.get(id);
    if (!current) {
      merged.set(id, {
        id,
        label: option.label?.trim() || formatCurriculumLabel(id),
        questionCount: option.questionCount ?? null,
        sessionCount: option.sessionCount ?? null,
        answeredCount: option.answeredCount ?? null,
        lastStudiedAt: option.lastStudiedAt ?? null,
      });
      continue;
    }

    merged.set(id, {
      id,
      label:
        current.label === formatCurriculumLabel(id) && option.label?.trim()
          ? option.label.trim()
          : current.label,
      questionCount: current.questionCount ?? option.questionCount ?? null,
      sessionCount: current.sessionCount ?? option.sessionCount ?? null,
      answeredCount: current.answeredCount ?? option.answeredCount ?? null,
      lastStudiedAt: current.lastStudiedAt ?? option.lastStudiedAt ?? null,
    });
  }

  const preferred = preferredCurriculum?.trim();
  const availabilityRank = (option: CurriculumOption) => {
    if (typeof option.questionCount === 'number') {
      if (option.questionCount > 0) return 0;
      return hasCurriculumActivity(option) ? 1 : 3;
    }
    if (hasCurriculumActivity(option)) return 1;
    return 2;
  };

  const compareOptions = (a: CurriculumOption, b: CurriculumOption) => {
    const rankDiff = availabilityRank(a) - availabilityRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.label.localeCompare(b.label, 'es');
  };

  const sorted = Array.from(merged.values()).sort(compareOptions);
  if (!preferred) return sorted;

  return sorted.sort((a, b) => {
    if (a.id === preferred) return -1;
    if (b.id === preferred) return 1;
    return compareOptions(a, b);
  });
};

const mapQuestionRows = (rows: Array<Record<string, unknown>>) =>
  rows
    .map((row) => {
      const payload =
        row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
          ? (row.payload as Record<string, unknown>)
          : row;
      return mapQuestion(payload);
    })
    .filter((question): question is Question => Boolean(question));

const filterQuestionsByScope = (
  questions: Question[],
  questionScope: PracticeQuestionScopeFilter,
) => {
  if (questionScope === 'all') return questions;
  return questions.filter(
    (question) =>
      question.questionScope === questionScope || question.syllabus === questionScope,
  );
};

const buildQuestionDedupKey = (question: Question) => {
  const normalizedText = String(question.text ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const normalizedCategory = normalizeCategoryLabel(question.category);
  return [question.number ?? '', normalizedCategory, normalizedText, question.correctAnswer].join('|');
};

const mergeQuestionCollections = (questions: Question[]) => {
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

const getQuestionSnapshotFromTables = async (params: {
  curriculum: string;
  maxQuestions?: number;
  questionScope?: PracticeQuestionScopeFilter;
  filters?: PracticeFilters | null;
}) => {
  const {
    curriculum,
    maxQuestions = 4000,
    questionScope = 'all',
    filters = null,
  } = params;

  const pageSize = Math.min(500, Math.max(100, maxQuestions));
  const targets = await resolveQuestionCurriculumTargets(curriculum, questionScope);
  let lastError: Error | null = null;

  for (const source of QUESTION_TABLE_SOURCES) {
    const collected: Question[] = [];

    for (const target of targets) {
      for (let offset = 0; offset < maxQuestions; offset += pageSize) {
        try {
          const rows = await queryQuestionsFromSource(
            source,
            target.curriculum,
            target.candidates,
            pageSize,
            offset,
            filters,
          );

          if (rows === null || rows.length === 0) {
            break;
          }

          const filtered = filterQuestionsByScope(mapQuestionRows(rows), target.scope);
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

    const merged = mergeQuestionCollections(collected).slice(0, maxQuestions);
    if (merged.length > 0) {
      return merged;
    }
  }

  if (lastError) throw lastError;
  return [];
};

const shuffleQuestions = (questions: Question[]) => {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[targetIndex]] = [shuffled[targetIndex], shuffled[index]];
  }
  return shuffled;
};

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

export const getAvailableCurriculums = async (preferredCurriculum?: string) => {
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
};

const STATS_CLOUD_CACHE_TTL_MS = 20_000;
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

export const invalidateCloudStatsCaches = (curriculum?: string) => {
  if (!curriculum) {
    cloudActivityRowsInFlight.clear();
    cloudActivityRowsCache.clear();
    practiceSessionsInFlight.clear();
    practiceSessionsCache.clear();
    return;
  }
  const normalized = String(curriculum).trim().toLowerCase();
  for (const key of cloudActivityRowsCache.keys()) {
    if (key.endsWith(`:${normalized}`)) cloudActivityRowsCache.delete(key);
  }
  for (const key of cloudActivityRowsInFlight.keys()) {
    if (key.endsWith(`:${normalized}`)) cloudActivityRowsInFlight.delete(key);
  }
  practiceSessionsCache.delete(normalized);
  practiceSessionsInFlight.delete(normalized);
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

  for (const source of SESSION_TABLE_SOURCES) {
    if (isKnownMissingTableSource(source)) continue;

    const { data, error } = await getSessionTableRows(source, 1000, userId);

    if (!error) {
      const rows = (data ?? []) as Array<Record<string, unknown>>;
      const activityRows = (await activityRowsPromise).map(mapPracticeActivitySummaryRow);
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
  const cacheKey = String(curriculum ?? '').trim().toLowerCase() || DEFAULT_CURRICULUM;
  const cached = practiceSessionsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const inFlight = practiceSessionsInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const task = fetchPracticeSessionsUncached(curriculum)
    .then((data) => {
      practiceSessionsCache.set(cacheKey, {
        expiresAt: Date.now() + STATS_CLOUD_CACHE_TTL_MS,
        data,
      });
      return data;
    })
    .finally(() => {
      practiceSessionsInFlight.delete(cacheKey);
    });

  practiceSessionsInFlight.set(cacheKey, task);
  return task;
};

const queryQuestionsFromSource = async (
  source: TableSource,
  curriculum: string,
  curriculumCandidates: string[],
  limit: number,
  offset: number,
  filters?: PracticeFilters | null,
) => {
  if (isKnownMissingTableSource(source)) {
    return null;
  }

  const end = Math.max(offset, offset + Math.max(limit, 1) - 1);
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

const getQuestionsFromTables = async (params: {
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

type AttemptedQuestionRefs = {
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

const getAttemptedQuestionRefsFromSessions = async (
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

const getQuestionCoverageContext = async (questions: Question[], curriculum: string) => {
  const session = await getSafeSupabaseSession().catch(() => null);
  const activityContext = session?.user?.id ? { userId: session.user.id, curriculum } : null;
  if (activityContext) await syncQuestionActivity(activityContext).catch(() => undefined);
  const [attemptedRefs, cloudSeenIds, cloudActivity] = await Promise.all([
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

const selectCoverageAwareQuestions = (params: {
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

async function getRandomPracticeBatchPreview(
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
) {
  if (hasSharedQuestionSources(curriculum, questionScope) || shouldUseExamSourceScopedTables(curriculum)) {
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

async function enrichCurriculumOptions(
  options: CurriculumOption[],
  preferredCurriculum?: string,
): Promise<CurriculumOption[]> {
  const merged = mergeCurriculumOptions(options, preferredCurriculum);

  const enriched = await Promise.all(
    merged.map(async (option) => {
      if (option.questionCount === 0 && !hasCurriculumActivity(option)) {
        const realCount = await getQuestionCountFromTables(option.id);
        if (realCount > 0) {
          return {
            ...option,
            questionCount: realCount,
          };
        }
      }

      try {
        const preview = await getRandomPracticeBatchPreview(option.id, 'all');
        if (preview.length > 0) {
          return {
            ...option,
            questionCount:
              typeof option.questionCount === 'number' && option.questionCount > 0
                ? option.questionCount
                : 1,
          };
        }
      } catch {
        return option;
      }

      if (hasCurriculumActivity(option)) {
        return {
          ...option,
          questionCount: option.questionCount ?? null,
        };
      }

      return {
        ...option,
        questionCount: null,
      };
    }),
  );

  return mergeCurriculumOptions(enriched, preferredCurriculum);
}

const getQuestionCountFromTables = async (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
) => {
  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 4000,
    questionScope,
  });
  return snapshot.length;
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
    is_admin: Boolean((metadata as Record<string, unknown>).is_admin),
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

export const getMyPracticeState = async (
  curriculum = DEFAULT_CURRICULUM,
  options?: { includeRecentSessions?: boolean },
): Promise<CloudPracticeState> => {
  const includeRecentSessions = options?.includeRecentSessions ?? true;
  const [recentSessions, learningDashboardResponse, examTargetResponse, pressureDashboardResponse] =
    await Promise.all([
      includeRecentSessions ? getPracticeSessions(curriculum) : Promise.resolve([]),
      supabase.schema('app').rpc('get_readiness_dashboard', { p_curriculum: curriculum }).maybeSingle(),
      supabase.schema('app').rpc('get_my_exam_target', { p_curriculum: curriculum }).maybeSingle(),
      supabase.schema('app').rpc('get_pressure_dashboard', { p_curriculum: curriculum }).maybeSingle(),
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
    .rpc('get_readiness_dashboard_v2', { p_curriculum: curriculum })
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
    .rpc('get_pressure_dashboard_v2', { p_curriculum: curriculum })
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
  const loadFallbackSummary = async () => {
    const fallbackQuestions = await getQuestionsFromTables({
      curriculum,
      limit: 500,
      questionScope,
    });

    if (fallbackQuestions.length > 0) {
      return {
        totalQuestions:
          (await getQuestionCountFromTables(curriculum, questionScope)) || fallbackQuestions.length,
      };
    }

    return { totalQuestions: 0 };
  };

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
      const previewQuestions = await getRandomPracticeBatchPreview(curriculum, questionScope);
      if (previewQuestions.length > 0) {
        return {
          totalQuestions,
        };
      }

      return loadFallbackSummary();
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

export const getRandomPracticeBatch = async (
  batchSize: number,
  curriculum = DEFAULT_CURRICULUM,
  questionScope: PracticeQuestionScopeFilter = 'all',
  filters?: PracticeFilters | null,
  selectionProfile: AdaptiveSelectionProfile = 'adaptive',
) => {
  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 5000,
    questionScope,
    filters: filters ?? null,
  });
  if (snapshot.length > 0) {
    const coverage = await getQuestionCoverageContext(snapshot, curriculum);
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
    hasGeneralLawScopedFilters(filters) ||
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

export const getPracticeQuestionsByIds = async (params: {
  curriculum: string;
  questionIds: string[];
  questionScope?: PracticeQuestionScopeFilter;
  limit?: number;
  filters?: PracticeFilters | null;
}): Promise<Question[]> => {
  const curriculum = String(params.curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  const questionScope = params.questionScope ?? 'all';
  const limit = Math.max(
    1,
    Math.min(120, Math.trunc(params.limit ?? params.questionIds.length ?? 20)),
  );
  const ids = Array.from(
    new Set(params.questionIds.map((id) => String(id ?? '').trim()).filter(Boolean)),
  );
  if (ids.length === 0) return [];

  const snapshot = await getQuestionSnapshotFromTables({
    curriculum,
    maxQuestions: 5000,
    questionScope,
    filters: params.filters ?? null,
  });
  const byId = new Map(snapshot.map((q) => [q.id, q] as const));
  const ordered = ids.map((id) => byId.get(id)).filter((q): q is Question => Boolean(q));
  return ordered.slice(0, limit);
};

export type CurriculumTopicOption = { label: string; count: number };

const topicOptionsCache = new Map<string, Promise<CurriculumTopicOption[]>>();

export const getCurriculumTopicOptionsWithCounts = async (params: {
  curriculum: string;
  questionScope?: PracticeQuestionScopeFilter;
}): Promise<CurriculumTopicOption[]> => {
  const curriculum = String(params.curriculum ?? '').trim() || DEFAULT_CURRICULUM;
  const scope = params.questionScope ?? 'all';
  const cacheKey = `${curriculum}::${scope}`;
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

export const getCustomPracticeBatch = async (params: {
  curriculum: string;
  limit: number;
  syllabus: SyllabusType | null;
  topicId: string | null;
  randomize?: boolean;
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
  if (hasGeneralLawScopedFilters(filters) || shouldUseExamSourceScopedTables(curriculum)) {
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
    throw new Error('No se ha indicado una pregunta valida.');
  }

  const cached = questionBankDetailCache.get(questionId);
  if (cached) return cached;

  try {
    const resolvedId = /^\d+$/.test(questionId) ? Number(questionId) : questionId;
    const { data, error } = await supabase
      .from('preguntas')
      .select('*')
      .eq('id', resolvedId)
      .maybeSingle();

    if (!error && data) {
      const question = mapQuestion((data ?? null) as Record<string, unknown>);
      if (question) {
        const bibliographyAnswer = question.auditIncident
          ? readQuestionBankBibliographyAnswer(data as Record<string, unknown>)
          : null;
        const bankQuestion = !question.correctAnswer && bibliographyAnswer
          ? { ...question, correctAnswer: bibliographyAnswer }
          : question;
        questionBankDetailCache.set(questionId, bankQuestion);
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
  title: 'Sesion aleatoria',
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
): PracticeSessionSyncPayload => {
  const questionsById = new Map(session.questions.map((question) => [question.id, question]));
  const attempts = answers
    .map((answer) => {
      const question = questionsById.get(answer.questionId);
      if (!question || question.correctAnswer == null) return null;

      return {
        question_id: question.id,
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
  const { data, error } = await supabase.functions.invoke('sync-practice-session', {
    body: payload,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) throw new Error(mapPracticeCloudError(error));
  return data;
};

export const recordPracticeSessionInCloud = async (
  session: ActivePracticeSession,
  answers: TestAnswer[],
  curriculum = DEFAULT_CURRICULUM,
  userId?: string | null,
) => {
  const payload = buildPracticeSessionSyncPayload(session, answers, curriculum);
  const queued = userId ? enqueuePracticeSessionSync(userId, payload) : false;

  const data = await invokePracticeSessionSync(payload);
  if (queued && userId) removeQueuedPracticeSessionSync(userId, session.id);
  invalidateCloudStatsCaches(curriculum);
  return data;
};

const pendingPracticeSessionSyncs = new Map<string, Promise<{ synced: number; pending: number }>>();

export const retryPendingPracticeSessionsInCloud = async (userId: string) => {
  const running = pendingPracticeSessionSyncs.get(userId);
  if (running) return running;

  const task = (async () => {
    let synced = 0;
    for (const item of readQueuedPracticeSessionSyncs(userId)) {
      try {
        await invokePracticeSessionSync(item.payload);
        removeQueuedPracticeSessionSync(userId, item.payload.session.id);
        invalidateCloudStatsCaches(item.payload.curriculum);
        synced += 1;
      } catch {
        // Se conserva en local para reintentarlo en la próxima sesión o recarga.
      }
    }
    return { synced, pending: readQueuedPracticeSessionSyncs(userId).length };
  })().finally(() => pendingPracticeSessionSyncs.delete(userId));

  pendingPracticeSessionSyncs.set(userId, task);
  return task;
};

export const loadDashboardBundle = async (
  curriculum = DEFAULT_CURRICULUM,
): Promise<DashboardBundle> => {
  const primaryBundle = await loadDashboardPrimaryBundle(curriculum);
  return hydrateDashboardBundle(primaryBundle, curriculum);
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

export const getRecentSessionsForHome = async (curriculum = DEFAULT_CURRICULUM) => {
  return getPracticeSessions(curriculum);
};

const readAttemptCorrectness = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1 ? true : value === 0 ? false : null;
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return null;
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
          .select('id,session_id,question_id,curriculum,is_correct,answered_at,response_time_ms,changed_answer')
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

const getCloudQuestionActivityRows = async (curriculum: string, userId?: string) => {
  const normalized = String(curriculum ?? '').trim().toLowerCase() || DEFAULT_CURRICULUM;
  const cacheKey = `${userId ?? 'anon'}:${normalized}`;
  const cached = cloudActivityRowsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const inFlight = cloudActivityRowsInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const task = fetchCloudQuestionActivityRowsUncached(curriculum, userId)
    .then((data) => {
      cloudActivityRowsCache.set(cacheKey, {
        expiresAt: Date.now() + STATS_CLOUD_CACHE_TTL_MS,
        data,
      });
      return data;
    })
    .finally(() => {
      cloudActivityRowsInFlight.delete(cacheKey);
    });

  cloudActivityRowsInFlight.set(cacheKey, task);
  return task;
};

const readOptionalBoolean = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 'true') return true;
  if (value === 0 || value === 'false') return false;
  return null;
};

export const getQuestionBlockStatsWithTelemetry = async (
  curriculum = DEFAULT_CURRICULUM,
  options?: { mistakeReviewPeriod?: MistakeReviewPeriod; includeTelemetry?: boolean },
): Promise<{ blocks: QuestionBlockPerformance[]; telemetry: StatsAttemptTelemetry | null }> => {
  const includeTelemetry = options?.includeTelemetry ?? true;
  const [bank, attemptRows, authResult] = await Promise.all([
    getQuestionBankIndex(curriculum, 'all'),
    getGranularAttemptRowsForCurriculum(curriculum),
    supabase.auth.getSession(),
  ]);
  const attempts: QuestionBlockAttempt[] = [];
  const telemetryAttempts: TelemetryAttemptItem[] = [];
  const timingBySessionQuestion = new Map<
    string,
    { responseTimeMs: number | null; changedAnswer: boolean | null; changedFromCorrect: boolean | null }
  >();
  const userId = authResult.data.session?.user.id ?? null;
  if (userId) {
    await syncQuestionActivity({ userId, curriculum }).catch(() => undefined);
  }
  const pendingLocalActivity = userId
    ? getPendingQuestionActivity({ userId, curriculum })
    : [];
  const cloudActivity = userId
    ? await getCloudQuestionActivityRows(curriculum, userId).catch(() => [])
    : [];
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

export const hydrateDashboardBundle = async (
  primaryBundle: DashboardBundle,
  curriculum = DEFAULT_CURRICULUM,
  options?: { skipSharedCommonOverride?: boolean },
): Promise<DashboardBundle> => {
  let telemetryError: string | null = null;
  const [learningDashboardV2, pressureInsightsV2, catalog, weakCategories, blockStatsResult] = await Promise.all([
    getMyLearningDashboardV2(curriculum).catch(() => null),
    getMyPressureDashboardV2(curriculum).catch(() => null),
    getPracticeCatalogSummary(curriculum).catch(async () => ({
      totalQuestions: await getQuestionCountFromTables(curriculum),
    })),
    getWeakCategorySummary(curriculum, 20).catch(() => []),
    getQuestionBlockStatsWithTelemetry(curriculum).catch((err: unknown) => {
      telemetryError =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la telemetría detallada de estadísticas.';
      return { blocks: [], telemetry: null };
    }),
  ]);
  const questionBlocks = blockStatsResult.blocks;
  const statsTelemetry = blockStatsResult.telemetry;

  const skipSharedCommonOverride = options?.skipSharedCommonOverride ?? false;
  const sharedCommonOverride = skipSharedCommonOverride
    ? null
    : await computeSharedCommonOverride(curriculum, questionBlocks);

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
    hydrationStatus: telemetryError ? 'error' : 'ready',
    telemetryError,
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

export const signOut = async () => {
  await supabase.auth.signOut();
};

import { getSafeSupabaseSession, supabase } from '../supabaseClient';
import { parseSyllabusType, toOptionKey } from '../questionContracts';
import { getLocaleForCurriculum, isGoiTeknikariaCurriculum } from '../locale';
import { readText } from '../quantiaMappers';
import type { OptionKey, PracticeFilters, PracticeQuestionScopeFilter } from '../../types';
import { formatSyllabusLabel } from '../../types';
import { DEFAULT_CURRICULUM } from './constants';
import type { CurriculumOption } from './types';
import { isMissingColumnError, isMissingRelationError } from './cloudHelpers';

export type SchemaName = 'app' | 'public';

export type TableSource = {
  schema: SchemaName;
  table: string;
};

export type SharedCurriculumSource = {
  curriculum: string;
  scope: PracticeQuestionScopeFilter;
};

export type CurriculumQueryTarget = {
  curriculum: string;
  candidates: string[];
  scope: PracticeQuestionScopeFilter;
};

const getTableSourceKey = (source: TableSource) => `${source.schema}.${source.table}`;
const missingTableSources = new Set<string>();
export const missingCurriculumRpcs = new Set<string>();

export const getSchemaClient = (schema: SchemaName) =>
  schema === 'app' ? supabase.schema('app') : supabase;

export const isKnownMissingTableSource = (source: TableSource) =>
  missingTableSources.has(getTableSourceKey(source));

export const markTableSourceMissing = (source: TableSource) => {
  missingTableSources.add(getTableSourceKey(source));
};

export const FALLBACK_CURRICULUM_OPTIONS: CurriculumOption[] = [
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

export const GOI_TEKNIKARIA_EXAM_SOURCE_KEY = 'goi-mailako-azterketa-2026';

export const CURRICULUM_RPC_NAMES: string[] = [];

export const CURRICULUM_TABLE_SOURCES: TableSource[] = [
  { schema: 'app', table: 'practice_profiles' },
  { schema: 'public', table: 'opposition_configs' },
];

export const QUESTION_TABLE_SOURCES: TableSource[] = [
  { schema: 'public', table: 'preguntas' },
];

export const SESSION_TABLE_SOURCES: TableSource[] = [
  { schema: 'app', table: 'practice_sessions' },
];

export const ATTEMPT_TABLE_SOURCES: TableSource[] = [
  { schema: 'app', table: 'user_question_state' },
  { schema: 'app', table: 'question_attempt_events' },
  { schema: 'app', table: 'practice_attempts' },
  { schema: 'app', table: 'practice_sessions' },
];

export const CURRICULUM_FIELD_ALIASES = [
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

export const CURRICULUM_LABEL_ALIASES = [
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

export const QUESTION_CURRICULUM_FIELD_ALIASES = [
  ...CURRICULUM_FIELD_ALIASES,
  'curriculum_label',
  'curriculum_name',
  'oposicion_nombre',
  'opposition_name',
  'temario_pregunta',
  'subject_key',
] as const;

export const QUESTION_CATEGORY_FIELD_ALIASES = [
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

export const CURRICULUM_VALUE_PREFERENCE_ALIASES = [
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

export const canonicalizeCurriculumId = (value: string) =>
  String(value).trim().toLowerCase().replace(/_/g, '-');

export const CURRICULUM_ALIAS_GROUPS = [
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
  {
    key: 'gv-adm-c1-2026',
    label: 'Administrativo C1 Gobierno Vasco',
    aliases: [
      'gv_adm_c1_2026',
      'gv-adm-c1-2026',
      'gv_administrativo_c1_2026',
      'gv-administrativo-c1-2026',
    ],
  },
] as const;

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

export const getCurriculumAliasGroup = (value: string) => {
  const normalized = canonicalizeCurriculumId(value);
  return CURRICULUM_ALIAS_GROUPS.find((group) =>
    group.aliases.some((alias) => canonicalizeCurriculumId(alias) === normalized),
  );
};

export const getCurriculumAliasCandidates = (value: string) => {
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

export const getActiveExamSourceKey = (curriculum: string) =>
  canonicalizeCurriculumId(curriculum) === 'goi-teknikaria'
    ? GOI_TEKNIKARIA_EXAM_SOURCE_KEY
    : null;

export const shouldUseExamSourceScopedTables = (curriculum: string) =>
  Boolean(getActiveExamSourceKey(curriculum));

export const getSharedCurriculumSources = (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter,
) => {
  const normalized = canonicalizeCurriculumId(curriculum);
  const sources = CURRICULUM_SHARED_QUESTION_SOURCES[normalized];
  if (!sources) return [];
  return sources[questionScope] ?? [];
};

export const hasSharedQuestionSources = (
  curriculum: string,
  questionScope: PracticeQuestionScopeFilter = 'all',
) => getSharedCurriculumSources(curriculum, questionScope).length > 0;

export const buildCurriculumCandidates = (curriculum: string) => {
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

export const resolveCurriculumCandidates = async (curriculum: string) => {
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

export const resolveQuestionCurriculumTargets = async (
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

export const readFirstText = (row: Record<string, unknown>, keys: readonly string[]) => {
  for (const key of keys) {
    const value = readText(row[key]);
    if (value) return value;
  }
  return null;
};

export const readOptionalNumber = (value: unknown) => {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const readOptionalBoolean = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 'true') return true;
  if (value === 0 || value === 'false') return false;
  return null;
};

export const readAttemptCorrectness = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1 ? true : value === 0 ? false : null;
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return null;
};

export const normalizeCategoryLabel = (value: string | null | undefined) =>
  String(value ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const readQuestionCategoryLabel = (row: Record<string, unknown>) =>
  readFirstText(row, QUESTION_CATEGORY_FIELD_ALIASES);

export const normalizeQuestionBankText = (value: string) =>
  value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

export const buildQuestionBankDedupeKey = (row: {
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

export const buildQuestionContentDedupKey = (row: {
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
export const readQuestionBankBibliographyAnswer = (row: Record<string, unknown>): OptionKey | null => {
  if (row.curriculum_key !== 'osakidetza_tecnico_superior_mantenimiento_instalaciones') return null;
  const editorial = typeof row.explicacion_editorial === 'string' ? row.explicacion_editorial : '';
  if (!editorial.startsWith('[INCIDENCIA_AUDITADA: MOSTRAR_ASTERISCO_EN_UI]')) return null;
  const match = editorial.match(/\[RESPUESTA_BIBLIOGRAFICA:([A-D])\]/i);
  return match ? toOptionKey(match[1]) : null;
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

export const normalizePracticeFilters = (filters?: PracticeFilters | null): PracticeFilters | null => {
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

export const hasGeneralLawScopedFilters = (filters?: PracticeFilters | null) => {
  const normalized = normalizePracticeFilters(filters);
  return Boolean(
    normalized?.generalLawId ||
      normalized?.generalLawBlockIds?.length ||
      normalized?.generalLawArticleIds?.length ||
      normalized?.generalLawScopeId,
  );
};

export const hasCurriculumActivity = (
  option: Pick<CurriculumOption, 'sessionCount' | 'answeredCount' | 'lastStudiedAt'>,
) =>
  (option.sessionCount ?? 0) > 0 ||
  (option.answeredCount ?? 0) > 0 ||
  Boolean(option.lastStudiedAt);

export const isOpaqueCurriculumValue = (value: string) => {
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

export const extractCurriculumId = (row: Record<string, unknown>) => {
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

export const buildNormalizedCurriculumCandidateSet = (values: string[]) => {
  const normalized = new Set<string>();
  for (const value of values) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) continue;
    normalized.add(trimmed.toLowerCase());
    normalized.add(canonicalizeCurriculumId(trimmed));
  }
  return normalized;
};

export const rowMatchesCurriculumCandidates = (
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

export const rowHasCurriculumMetadata = (row: Record<string, unknown>) => {
  const rawValues = [
    ...CURRICULUM_VALUE_PREFERENCE_ALIASES.map((key) => readText(row[key])),
    ...CURRICULUM_LABEL_ALIASES.map((key) => readText(row[key])),
  ].filter((value): value is string => Boolean(value));

  return rawValues.length > 0;
};

export const extractCurriculumOption = (row: Record<string, unknown>): CurriculumOption | null => {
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

export const mergeCurriculumOptions = (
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

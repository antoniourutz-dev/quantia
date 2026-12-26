import { getSafeSupabaseSession, supabase } from './supabaseClient';
import { getPendingQuestionActivity } from './questionActivity';
import { getQuestionOriginContext } from './questionOriginPreference';
import { getCaseQuestions, getPracticalCases, type PracticalCase } from './practicalCases';
import { getPracticeQuestionsByIds, getQuestionSnapshotFromTables } from './quantia/questionQueries';
import { getCloudQuestionActivityRows, registerCloudStatsInvalidator } from './quantia/sessionStatsApi';
import { summarizeC1Cases, summarizeC1Theory, type ScoredActivity } from './c1CaseProgress';
import type { CoachCase, CoachConcept, CoachTodayPlan } from './c1PersonalCoach';
import type { OptionKey, Question } from '../types';

export type C1PersonalCoachContext = {
  topicTitles?: {number:number; title:string}[];
  userId: string;
  questions: Question[];
  concepts: CoachConcept[];
  cases: CoachCase[];
  activity: ScoredActivity[];
  practicalUnavailable: boolean;
  /** True when questions contain lightweight planning metadata and must be hydrated on launch. */
  questionsAreStubs?: boolean;
};

type BootstrapTopicRow = {
  id: string;
  topic_number: number;
  title: string;
};

type BootstrapTheoryRow = {
  id: string;
  number?: number | null;
  topicId?: string | null;
  sectionKey?: string | null;
  lawRef?: string | null;
  originKey?: string | null;
  origin?: string | null;
};

type BootstrapExternalRow = {
  originItemKey: string;
  topicNumber: number;
  number?: number | null;
  lawRef?: string | null;
};

type BootstrapCaseRow = {
  case: PracticalCase;
  questionIds: string[];
};

type BootstrapActivityRow = {
  eventId: string;
  sessionId: string;
  questionId: string;
  answeredAt: string;
  isCorrect: boolean;
};

export type C1CoachBootstrapPayload = {
  topics: BootstrapTopicRow[];
  theory: BootstrapTheoryRow[];
  external?: BootstrapExternalRow[];
  unreadConstitution?: boolean;
  cases: BootstrapCaseRow[];
  practicalUnavailable?: boolean;
  activity: BootstrapActivityRow[];
};

const C1_COACH_CONTEXT_TTL_MS = 60 * 1000;
const c1CoachContextCache = new Map<string, { data: C1PersonalCoachContext; expiresAt: number }>();
const c1CoachContextInFlight = new Map<string, Promise<C1PersonalCoachContext>>();

export function invalidateC1PersonalCoachCache() {
  c1CoachContextCache.clear();
  c1CoachContextInFlight.clear();
}

registerCloudStatsInvalidator((curriculum) => {
  if (!curriculum || ['gv-adm-c1-2026', 'gv-administrativo-c1-2026'].includes(curriculum.toLowerCase().replace(/_/g, '-'))) {
    invalidateC1PersonalCoachCache();
  }
});

const mergePendingScoredActivity = (
  base: Map<string, ScoredActivity>,
  userId: string,
  curriculum: string,
): ScoredActivity[] => {
  for (const a of getPendingQuestionActivity({ userId, curriculum })) {
    if (a.surface !== 'test' || typeof a.isCorrect !== 'boolean' || !a.answeredAt) continue;
    const old = base.get(a.eventId);
    if (!old || Date.parse(a.answeredAt) >= Date.parse(old.answeredAt)) {
      base.set(a.eventId, {
        sessionId: a.sessionId,
        questionId: a.questionId,
        answeredAt: a.answeredAt,
        isCorrect: a.isCorrect,
      });
    }
  }
  return [...base.values()];
};

// Fresh, owner-scoped read sharing the deduplicated cloud activity cache; merges
// pending local events by event ID so offline activity and synced rows never double-count.
async function loadScoredActivity(curriculum: string, userId: string, confirmedOnly=false): Promise<ScoredActivity[]> {
  if (curriculum !== 'gv_adm_c1_2026' || !userId || (await getSafeSupabaseSession())?.user.id !== userId) {
    throw new Error('Contexto de estudio no válido.');
  }
  const events = new Map<string, ScoredActivity>();
  const cloudRows = await getCloudQuestionActivityRows(curriculum, userId);
  for (const row of cloudRows) {
    if (String(row.surface ?? '') !== 'test' || typeof row.is_correct !== 'boolean' || !row.answered_at) continue;
    if(confirmedOnly&&(String(row.user_id)!==userId||!row.event_id||!row.session_id||!row.question_id))continue;
    events.set(String(row.event_id), {
      sessionId: String(row.session_id),
      questionId: String(row.question_id),
      answeredAt: String(row.answered_at),
      isCorrect: row.is_correct,
    });
  }
  const merged = confirmedOnly?[...events.values()]:mergePendingScoredActivity(events, userId, curriculum);
  if ((await getSafeSupabaseSession())?.user.id !== userId) throw new Error('El usuario activo ha cambiado.');
  return merged;
}

export async function loadC1ConceptActivity(userId: string, options?:{confirmedOnly?:boolean}) {
  return loadScoredActivity('gv_adm_c1_2026', userId, options?.confirmedOnly===true);
}

export async function loadC1CaseProgress(curriculum: string, userId: string, cases: PracticalCase[]) {
  if (cases.some((c) => c.curriculum_key !== curriculum)) throw new Error('Caso de otro currículo.');
  const [links, activity] = await Promise.all([
    getCaseQuestions(cases.map((c) => c.id)),
    loadScoredActivity(curriculum, userId),
  ]);
  return summarizeC1Cases(
    cases.flatMap((c) => {
      const ids = links.filter((l) => l.case_id === c.id).map((l) => String(l.question_id));
      if (!ids.length || (c.practical_case_questions?.[0] && c.practical_case_questions[0].count !== ids.length)) {
        return [];
      }
      return [{ id: c.id, title: c.title, caseNumber: c.case_number, questionIds: ids }];
    }),
    activity,
  );
}

export async function loadC1TheoryProgress(curriculum: string, userId: string) {
  const [questions, activity] = await Promise.all([
    getQuestionSnapshotFromTables({ curriculum, maxQuestions: 5000, questionScope: 'all' }),
    loadScoredActivity(curriculum, userId),
  ]);
  return summarizeC1Theory(questions.map((q) => q.id), activity);
}

export async function loadC1MasteryMission(curriculum: string, userId: string) {
  const [{ buildC1MasteryMission, buildC1MasteryMap, recommendC1MasteryTopic }, { loadC1TopicsWithTheory }] =
    await Promise.all([import('./c1MasteryMission'), import('./c1TopicPractice')]);

  const [{ topics, theoryQuestions }, activity, casesResult] = await Promise.all([
    loadC1TopicsWithTheory(),
    loadScoredActivity(curriculum, userId),
    getPracticalCases(curriculum)
      .then(async (cases) => ({
        ok: true as const,
        cases,
        links: cases.length ? await getCaseQuestions(cases.map((c) => c.id)) : [],
      }))
      .catch(() => ({ ok: false as const, cases: [] as PracticalCase[], links: [] as Awaited<ReturnType<typeof getCaseQuestions>> })),
  ]);

  const eligible = theoryQuestions.filter((q) => q.correctAnswer !== null);
  const now = Date.now();
  const mission = buildC1MasteryMission(eligible, activity, now);
  const map = buildC1MasteryMap(
    eligible,
    activity,
    topics.map((t) => ({ id: t.id, topic_number: t.topic_number, title: t.title, questionIds: t.questions.map((q) => q.id) })),
    now,
  );
  const recommendation = recommendC1MasteryTopic(map);

  let practical: {
    total: number;
    completed: number;
    strong: number;
    recommended: PracticalCase | null;
    reason: string | null;
    unavailable: boolean;
  };
  if (casesResult.ok) {
    const { cases, links } = casesResult;
    const rows = summarizeC1Cases(
      cases.flatMap((c) => {
        const ids = links.filter((l) => l.case_id === c.id).map((l) => String(l.question_id));
        return ids.length && (!c.practical_case_questions?.[0] || c.practical_case_questions[0].count === ids.length)
          ? [{ id: c.id, title: c.title, caseNumber: c.case_number, questionIds: ids }]
          : [];
      }),
      activity,
      now,
    );
    const next = rows[0];
    practical = {
      total: rows.length,
      completed: rows.filter((r) => r.completeAttempts > 0).length,
      strong: rows.filter((r) => r.latestCompleteScore !== null && r.latestCompleteScore >= 0.8).length,
      recommended: cases.find((c) => c.id === next?.id) ?? null,
      reason: next?.reason ?? null,
      unavailable: rows.length !== cases.length,
    };
  } else {
    practical = { total: 0, completed: 0, strong: 0, recommended: null, reason: null, unavailable: true };
  }

  return { ...mission, map, recommendation, practical };
}

async function checkUnreadConstitutionManual(
  curriculum: string,
  listStudyProgress: (documentIds: string[]) => Promise<Array<{ documentId: string; versionId: string; progress: number; completedAt: string | null }>>,
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('study_topics')
      .select('id, topic_number, study_documents(id, kind, study_document_versions(id, version, status))')
      .eq('curriculum_key', curriculum)
      .eq('topic_number', 1)
      .in('status', ['published', 'draft'])
      .limit(1);
    if (error || !data?.length) return false;
    const topicRow = data[0] as {
      study_documents?: Array<{
        id?: string;
        kind?: string;
        study_document_versions?: Array<{ id?: string; version?: string; status?: string }>;
      }>;
    };
    const manual = (topicRow.study_documents ?? []).find((d) => d.kind === 'manual');
    const publishedVersion = (manual?.study_document_versions ?? []).find((v) => v.status === 'published');
    if (!manual?.id || !publishedVersion?.id || publishedVersion.version !== '1.5') return false;
    const progress = await listStudyProgress([manual.id]);
    return !progress.some(
      (p) => p.documentId === manual.id && p.versionId === publishedVersion.id && (p.progress > 0 || p.completedAt),
    );
  } catch {
    // reading not verified: do not infer it
    return false;
  }
}

const isValidCoachBootstrapPayload = (value: unknown): value is C1CoachBootstrapPayload => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate.topics) &&
    Array.isArray(candidate.theory) &&
    Array.isArray(candidate.cases) &&
    Array.isArray(candidate.activity)
  );
};

const makeStubQuestion = (params: {
  id: string;
  number: number | null;
  category: string | null;
  studySectionKey?: string | null;
  studyLawReference?: string | null;
  originLabel?: Question['originLabel'];
}): Question => ({
  id: params.id,
  number: params.number,
  text: '',
  options: [],
  correctAnswer: 'a',
  explanation: '',
  syllabus: 'specific',
  category: params.category,
  questionScope: 'specific',
  studySectionKey: params.studySectionKey ?? null,
  studyLawReference: params.studyLawReference ?? null,
  originLabel: params.originLabel,
});

export function buildC1CoachContextFromBootstrap(params: {
  payload: C1CoachBootstrapPayload;
  userId: string;
  groupC1TopicQuestions: (topicNumber: number, questions: Question[]) => Array<{ id: string; title: string; questions: Question[] }>;
  constitutionManualLinks: Record<string, string>;
}): C1PersonalCoachContext {
  const { payload, userId, groupC1TopicQuestions, constitutionManualLinks } = params;
  const curriculum = 'gv_adm_c1_2026';

  const events = new Map<string, ScoredActivity>();
  for (const row of payload.activity) {
    if (!row?.eventId || !row?.questionId || !row?.answeredAt || typeof row.isCorrect !== 'boolean') continue;
    events.set(String(row.eventId), {
      sessionId: String(row.sessionId ?? ''),
      questionId: String(row.questionId),
      answeredAt: String(row.answeredAt),
      isCorrect: row.isCorrect,
    });
  }
  const activity = mergePendingScoredActivity(events, userId, curriculum);

  const topicLabelById = new Map<string, string>();
  for (const topic of payload.topics) {
    topicLabelById.set(String(topic.id), `Tema ${topic.topic_number}. ${topic.title}`);
  }

  const theoryQuestions: Question[] = [];
  const theoryByTopicId = new Map<string, Question[]>();
  const importedKeysByTopicId = new Map<string, Set<string>>();
  const seenTheoryIds = new Set<string>();

  for (const row of payload.theory) {
    const id = String(row.id ?? '').trim();
    if (!id || seenTheoryIds.has(id)) continue;
    seenTheoryIds.add(id);
    const topicId = row.topicId ? String(row.topicId) : null;
    const stub = makeStubQuestion({
      id,
      number: typeof row.number === 'number' ? row.number : null,
      category: topicId ? topicLabelById.get(topicId) ?? null : null,
      studySectionKey: row.sectionKey ?? null,
      studyLawReference: row.lawRef ?? null,
      originLabel: row.origin === 'own' ? 'Kuantia' : 'Externo',
    });
    theoryQuestions.push(stub);
    if (topicId) {
      const list = theoryByTopicId.get(topicId) ?? [];
      list.push(stub);
      theoryByTopicId.set(topicId, list);
      if (row.originKey) {
        const keys = importedKeysByTopicId.get(topicId) ?? new Set<string>();
        keys.add(String(row.originKey));
        importedKeysByTopicId.set(topicId, keys);
      }
    }
  }

  const externalRows = Array.isArray(payload.external) ? payload.external : [];
  const unreadConstitution = Boolean(payload.unreadConstitution);

  const concepts: CoachConcept[] = payload.topics.flatMap((topic) => {
    const topicId = String(topic.id);
    const topicLabel = topicLabelById.get(topicId) ?? `Tema ${topic.topic_number}. ${topic.title}`;
    const importedKeys = importedKeysByTopicId.get(topicId) ?? new Set<string>();
    const seenExternal = new Set<string>();
    const topicExternalStubs: Question[] = [];

    for (const ext of externalRows) {
      if (ext.topicNumber !== topic.topic_number) continue;
      const itemKey = String(ext.originItemKey ?? '').trim();
      if (!itemKey || importedKeys.has(itemKey) || seenExternal.has(itemKey)) continue;
      seenExternal.add(itemKey);
      const stub = makeStubQuestion({
        id: `external-preview:${itemKey}`,
        number: typeof ext.number === 'number' ? ext.number : null,
        category: topicLabel,
        studyLawReference: ext.lawRef ?? null,
        originLabel: 'Externo',
      });
      topicExternalStubs.push(stub);
    }

    const topicQuestions = [...(theoryByTopicId.get(topicId) ?? []), ...topicExternalStubs];
    return groupC1TopicQuestions(topic.topic_number, topicQuestions)
      .filter((g) => g.id !== 'unclassified' && !g.id.startsWith('editorial:'))
      .map((g) => ({
        id: `${topicId}:${g.id}`,
        topicNumber: topic.topic_number,
        title: g.title,
        questions: g.questions,
        studyAnchor: topic.topic_number === 1 && unreadConstitution ? constitutionManualLinks[g.id] : undefined,
      }));
  });

  const completeInputs = payload.cases.flatMap((entry) => {
    if (!entry?.case?.id || !Array.isArray(entry.questionIds) || !entry.questionIds.length) return [];
    return [
      {
        id: String(entry.case.id),
        title: entry.case.title,
        caseNumber: entry.case.case_number,
        questionIds: entry.questionIds.map(String),
      },
    ];
  });
  const caseProgress = summarizeC1Cases(completeInputs, activity);
  const cases: CoachCase[] = caseProgress.flatMap((p) => {
    const entry = payload.cases.find((item) => String(item.case.id) === p.id);
    return entry ? [{ case: entry.case, progress: p, questionIds: entry.questionIds.map(String) }] : [];
  });

  return {
    userId,
    questions: theoryQuestions,
    concepts,
    cases,
    activity,
    practicalUnavailable: Boolean(payload.practicalUnavailable),
    topicTitles:payload.topics.map(t=>({number:t.topic_number,title:t.title})),
    questionsAreStubs: true,
  };
}

export async function hydrateC1CoachTheoryQuestions(theoryQuestions: Question[]): Promise<Question[]> {
  if (!theoryQuestions.length) return [];
  const curriculum = 'gv_adm_c1_2026';
  const bankIds: string[] = [];
  const externalKeys: string[] = [];

  for (const q of theoryQuestions) {
    if (q.id.startsWith('external-preview:')) {
      const key = q.id.slice('external-preview:'.length).trim();
      if (key) externalKeys.push(key);
    } else if (q.id.trim()) {
      bankIds.push(q.id.trim());
    }
  }

  const [hydratedBank, hydratedExternal] = await Promise.all([
    bankIds.length
      ? getPracticeQuestionsByIds({
          curriculum,
          questionIds: bankIds,
          questionScope: 'all',
          contentKind: 'theory',
          limit: bankIds.length,
          skipSnapshotFallback: true,
        })
      : Promise.resolve<Question[]>([]),
    externalKeys.length
      ? (async (): Promise<Map<string, Question>> => {
          const { data, error } = await supabase
            .from('external_question_preview')
            .select('origin_item_key,topic_number,original_number,question_text,option_a,option_b,option_c,option_d,answer,explanation,law_reference')
            .in('origin_item_key', externalKeys);
          if (error) throw error;
          const map = new Map<string, Question>();
          for (const row of (data ?? []) as Array<{
            origin_item_key: string;
            original_number: number | null;
            question_text: string;
            option_a: string;
            option_b: string;
            option_c: string;
            option_d: string;
            answer: string;
            explanation: string | null;
            law_reference: string | null;
          }>) {
            const answer = String(row.answer ?? '').trim().toLowerCase();
            if (!['a', 'b', 'c', 'd'].includes(answer)) continue;
            const id = `external-preview:${row.origin_item_key}`;
            map.set(id, {
              id,
              studyLawReference: row.law_reference,
              number: row.original_number,
              text: row.question_text,
              options: [
                { id: 'a', text: row.option_a },
                { id: 'b', text: row.option_b },
                { id: 'c', text: row.option_c },
                { id: 'd', text: row.option_d },
              ],
              correctAnswer: answer as OptionKey,
              explanation: [row.explanation, row.law_reference].filter(Boolean).join('\n\n'),
              syllabus: 'specific',
              category: null,
              questionScope: 'specific',
              originLabel: 'Externo',
            });
          }
          return map;
        })()
      : Promise.resolve(new Map<string, Question>()),
  ]);

  const bankById = new Map(hydratedBank.map((q) => [q.id, q] as const));
  const resolved: Question[] = [];

  for (const stub of theoryQuestions) {
    const full = stub.id.startsWith('external-preview:')
      ? hydratedExternal.get(stub.id)
      : bankById.get(stub.id);
    if (!full || !full.text.trim() || full.options.length === 0 || full.correctAnswer == null) continue;
    resolved.push({
      ...full,
      category: full.category || stub.category,
      originLabel: full.originLabel ?? stub.originLabel,
      studySectionKey: full.studySectionKey ?? stub.studySectionKey ?? null,
      studyLawReference: full.studyLawReference ?? stub.studyLawReference ?? null,
    });
  }

  return resolved;
}

export async function loadC1PersonalCoachContext(userId: string): Promise<C1PersonalCoachContext> {
  const curriculum = 'gv_adm_c1_2026';
  const { preference } = await getQuestionOriginContext();
  const cacheKey = `${userId}:${preference}`;
  const cached = c1CoachContextCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const inFlight = c1CoachContextInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const task = (async (): Promise<C1PersonalCoachContext> => {
    const [{ groupC1TopicQuestions }, { constitutionManualLinks }] = await Promise.all([
      import('./c1TopicSections'),
      import('../features/studyTopics/manualPracticeBridge'),
    ]);

    // Fast path: 1 single lightweight RPC (~20–40 KB gzip instead of multi-MB SELECT * scans).
    try {
      const session = await getSafeSupabaseSession();
      if (session?.user.id !== userId) throw Error('Contexto de estudio no válido.');

      const { data, error } = await supabase.rpc('get_c1_personal_coach_bootstrap', {
        p_origin_preference: preference,
      });

      if (!error && isValidCoachBootstrapPayload(data)) {
        if ((await getSafeSupabaseSession())?.user.id !== userId) {
          throw Error('El usuario activo ha cambiado.');
        }
        const context = buildC1CoachContextFromBootstrap({
          payload: data,
          userId,
          groupC1TopicQuestions,
          constitutionManualLinks,
        });
        c1CoachContextCache.set(cacheKey, {
          data: context,
          expiresAt: Date.now() + C1_COACH_CONTEXT_TTL_MS,
        });
        return context;
      }
    } catch (err) {
      if (err instanceof Error && (err.message.includes('Contexto de estudio') || err.message.includes('usuario activo'))) {
        throw err;
      }
      // Fall through cleanly to client-side parallel loader if RPC is unavailable
    }

    const [{ loadC1TopicsWithTheory }, { listStudyProgress }] = await Promise.all([
      import('./c1TopicPractice'),
      import('../features/studyTopics/studyTopicsApi'),
    ]);

    const [{ topics, theoryQuestions }, activity, unreadConstitution, practicalResult] = await Promise.all([
      loadC1TopicsWithTheory(),
      loadScoredActivity(curriculum, userId),
      checkUnreadConstitutionManual(curriculum, listStudyProgress),
      (async () => {
        try {
          const catalog = await getPracticalCases(curriculum);
          if (!catalog.length) {
            return { catalog, links: [] as Awaited<ReturnType<typeof getCaseQuestions>>, available: [] as Question[], unavailable: false };
          }
          const [links, available] = await Promise.all([
            getCaseQuestions(catalog.map((c) => c.id)),
            getQuestionSnapshotFromTables({
              curriculum,
              maxQuestions: 5000,
              questionScope: 'all',
              contentKind: 'practical',
            }),
          ]);
          return { catalog, links, available, unavailable: false };
        } catch {
          return {
            catalog: [] as PracticalCase[],
            links: [] as Awaited<ReturnType<typeof getCaseQuestions>>,
            available: [] as Question[],
            unavailable: true,
          };
        }
      })(),
    ]);

    const concepts: CoachConcept[] = topics.flatMap((t) =>
      groupC1TopicQuestions(t.topic_number, t.questions)
        .filter((g) => g.id !== 'unclassified' && !g.id.startsWith('editorial:'))
        .map((g) => ({
          id: `${t.id}:${g.id}`,
          topicNumber: t.topic_number,
          title: g.title,
          questions: g.questions,
          studyAnchor: t.topic_number === 1 && unreadConstitution ? constitutionManualLinks[g.id] : undefined,
        })),
    );

    let cases: CoachCase[] = [];
    let practicalUnavailable = practicalResult.unavailable;
    if (!practicalUnavailable && practicalResult.catalog.length) {
      const ids = new Set(practicalResult.available.filter((q) => q.correctAnswer !== null).map((q) => q.id));
      const complete = practicalResult.catalog.flatMap((c) => {
        const questionIds = practicalResult.links
          .filter((l) => l.case_id === c.id)
          .sort((a, b) => a.position - b.position)
          .map((l) => String(l.question_id));
        return questionIds.length &&
          questionIds.every((id) => ids.has(id)) &&
          (!c.practical_case_questions?.[0] || c.practical_case_questions[0].count === questionIds.length)
          ? [{ id: c.id, title: c.title, caseNumber: c.case_number, questionIds }]
          : [];
      });
      const progress = summarizeC1Cases(complete, activity);
      cases = progress.flatMap((p) => {
        const c = practicalResult.catalog.find((x) => x.id === p.id);
        const input = complete.find((x) => x.id === p.id);
        return c && input ? [{ case: c, progress: p, questionIds: input.questionIds }] : [];
      });
      practicalUnavailable = complete.length !== practicalResult.catalog.length;
    }

    if ((await getSafeSupabaseSession())?.user.id !== userId) {
      throw Error('El usuario activo ha cambiado.');
    }

    const context: C1PersonalCoachContext = {
      userId,
      questions: theoryQuestions,
      concepts,
      cases,
      activity,
      practicalUnavailable,
      topicTitles:topics.map(t=>({number:t.topic_number,title:t.title})),
      questionsAreStubs: false,
    };
    c1CoachContextCache.set(cacheKey, {
      data: context,
      expiresAt: Date.now() + C1_COACH_CONTEXT_TTL_MS,
    });
    return context;
  })().finally(() => {
    c1CoachContextInFlight.delete(cacheKey);
  });

  c1CoachContextInFlight.set(cacheKey, task);
  return task;
}

export async function loadC1PersonalCoach(
  userId: string,
  minutes: number,
  examNear = false,
): Promise<CoachTodayPlan> {
  const [{ buildC1TodayPlan }, context] = await Promise.all([
    import('./c1PersonalCoach'),
    loadC1PersonalCoachContext(userId),
  ]);
  const plan = buildC1TodayPlan({
    questions: context.questions,
    concepts: context.concepts,
    cases: context.cases,
    activity: context.activity,
    minutes,
    examNear,
    practicalUnavailable: context.practicalUnavailable,
  });
  if (context.questionsAreStubs && plan.theory.length > 0) {
    const hydratedTheory = await hydrateC1CoachTheoryQuestions(plan.theory);
    return { ...plan, theory: hydratedTheory };
  }
  return plan;
}

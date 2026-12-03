import { getSafeSupabaseSession, supabase } from './supabaseClient';
import { getPendingQuestionActivity } from './questionActivity';
import { getQuestionOriginContext } from './questionOriginPreference';
import { getCaseQuestions, getPracticalCases, type PracticalCase } from './practicalCases';
import { getQuestionSnapshotFromTables } from './quantia/questionQueries';
import { getCloudQuestionActivityRows, registerCloudStatsInvalidator } from './quantia/sessionStatsApi';
import { summarizeC1Cases, summarizeC1Theory, type ScoredActivity } from './c1CaseProgress';
import type { CoachCase, CoachConcept, CoachTodayPlan } from './c1PersonalCoach';
import type { Question } from '../types';

export type C1PersonalCoachContext = {
  userId: string;
  questions: Question[];
  concepts: CoachConcept[];
  cases: CoachCase[];
  activity: ScoredActivity[];
  practicalUnavailable: boolean;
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

// Fresh, owner-scoped read sharing the deduplicated cloud activity cache; merges
// pending local events by event ID so offline activity and synced rows never double-count.
async function loadScoredActivity(curriculum: string, userId: string): Promise<ScoredActivity[]> {
  if (curriculum !== 'gv_adm_c1_2026' || !userId || (await getSafeSupabaseSession())?.user.id !== userId) {
    throw new Error('Contexto de estudio no válido.');
  }
  const events = new Map<string, ScoredActivity>();
  const cloudRows = await getCloudQuestionActivityRows(curriculum, userId);
  for (const row of cloudRows) {
    if (String(row.surface ?? '') !== 'test' || typeof row.is_correct !== 'boolean' || !row.answered_at) continue;
    events.set(String(row.event_id), {
      sessionId: String(row.session_id),
      questionId: String(row.question_id),
      answeredAt: String(row.answered_at),
      isCorrect: row.is_correct,
    });
  }
  for (const a of getPendingQuestionActivity({ userId, curriculum })) {
    if (a.surface !== 'test' || typeof a.isCorrect !== 'boolean' || !a.answeredAt) continue;
    const old = events.get(a.eventId);
    if (!old || Date.parse(a.answeredAt) >= Date.parse(old.answeredAt)) {
      events.set(a.eventId, {
        sessionId: a.sessionId,
        questionId: a.questionId,
        answeredAt: a.answeredAt,
        isCorrect: a.isCorrect,
      });
    }
  }
  if ((await getSafeSupabaseSession())?.user.id !== userId) throw new Error('El usuario activo ha cambiado.');
  return [...events.values()];
}

export async function loadC1ConceptActivity(userId: string) {
  return loadScoredActivity('gv_adm_c1_2026', userId);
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
    const [{ loadC1TopicsWithTheory }, { groupC1TopicQuestions }, { constitutionManualLinks }, { listStudyProgress }] =
      await Promise.all([
        import('./c1TopicPractice'),
        import('./c1TopicSections'),
        import('../features/studyTopics/manualPracticeBridge'),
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
  return buildC1TodayPlan({
    questions: context.questions,
    concepts: context.concepts,
    cases: context.cases,
    activity: context.activity,
    minutes,
    examNear,
    practicalUnavailable: context.practicalUnavailable,
  });
}

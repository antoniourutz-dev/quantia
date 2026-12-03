import { describe, expect, it } from 'vitest';
import { buildC1TodayPlan } from './c1PersonalCoach';
import { groupC1TopicQuestions } from './c1TopicSections';
import { constitutionManualLinks } from '../features/studyTopics/manualPracticeBridge';
import { buildC1CoachContextFromBootstrap, type C1CoachBootstrapPayload } from './c1TrainingProgressApi';

describe('buildC1CoachContextFromBootstrap', () => {
  it('builds a full planning context with deduplicated externals, study anchor, cases, and activity', () => {
    const payload: C1CoachBootstrapPayload = {
      topics: [{ id: 't1', topic_number: 1, title: 'Constitución Española' }],
      theory: [
        {
          id: '101',
          number: 1,
          topicId: 't1',
          sectionKey: null,
          lawRef: 'CE art. 14',
          originKey: 'imported-key',
          origin: 'own',
        },
        {
          id: '102',
          number: 2,
          topicId: 't1',
          sectionKey: null,
          lawRef: 'CE art. 53',
          originKey: null,
          origin: 'own',
        },
      ],
      external: [
        { originItemKey: 'imported-key', topicNumber: 1, number: 1, lawRef: 'CE art. 14' },
        { originItemKey: 'fresh-ext-key', topicNumber: 1, number: 3, lawRef: 'CE art. 15' },
      ],
      unreadConstitution: true,
      cases: [
        {
          case: {
            id: 'case-1',
            curriculum_key: 'gv_adm_c1_2026',
            case_number: 1,
            title: 'Supuesto 1',
            statement: 'Enunciado',
            source_title: 'Fuente',
            source_pages: [1],
            practical_case_questions: [{ count: 2 }],
          },
          questionIds: ['901', '902'],
        },
      ],
      practicalUnavailable: false,
      activity: [
        {
          eventId: 'ev-1',
          sessionId: 's-1',
          questionId: '102',
          answeredAt: '2026-12-01T10:00:00.000Z',
          isCorrect: false,
        },
      ],
    };

    const context = buildC1CoachContextFromBootstrap({
      payload,
      userId: 'user-1',
      groupC1TopicQuestions,
      constitutionManualLinks,
    });

    expect(context.questionsAreStubs).toBe(true);
    expect(context.questions.map((q) => q.id)).toEqual(['101', '102']);
    // Deduplicates imported-key so external-preview:imported-key is excluded while fresh-ext-key is included
    const conceptQuestionIds = context.concepts.flatMap((c) => c.questions.map((q) => q.id));
    expect(conceptQuestionIds).toContain('101');
    expect(conceptQuestionIds).toContain('102');
    expect(conceptQuestionIds).toContain('external-preview:fresh-ext-key');
    expect(conceptQuestionIds).not.toContain('external-preview:imported-key');
    expect(context.cases).toHaveLength(1);
    expect(context.cases[0].questionIds).toEqual(['901', '902']);

    // Verify buildC1TodayPlan produces a valid actionable plan directly from the lightweight stubs
    const plan = buildC1TodayPlan({
      questions: context.questions,
      concepts: context.concepts,
      cases: context.cases,
      activity: context.activity,
      minutes: 20,
      now: Date.parse('2026-12-03T10:00:00.000Z'),
    });

    expect(plan.kind).toBe('practice');
    expect(plan.theory.map((q) => q.id)).toContain('102');
    expect(plan.case?.id).toBe('case-1');
  });
});

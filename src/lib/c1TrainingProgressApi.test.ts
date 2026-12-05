import { beforeEach, describe, expect, it, vi } from 'vitest';
const activityMocks=vi.hoisted(()=>({session:vi.fn(),cloud:vi.fn(),pending:vi.fn()}));
vi.mock('./supabaseClient',async(importOriginal)=>({
  ...await importOriginal<typeof import('./supabaseClient')>(),
  getSafeSupabaseSession:activityMocks.session,
}));
vi.mock('./quantia/sessionStatsApi',()=>({
  getCloudQuestionActivityRows:activityMocks.cloud,
  registerCloudStatsInvalidator:vi.fn(),
}));
vi.mock('./questionActivity',async(importOriginal)=>({
  ...await importOriginal<typeof import('./questionActivity')>(),
  getPendingQuestionActivity:activityMocks.pending,
}));
import { buildC1TodayPlan } from './c1PersonalCoach';
import { groupC1TopicQuestions } from './c1TopicSections';
import { constitutionManualLinks } from '../features/studyTopics/manualPracticeBridge';
import { buildC1CoachContextFromBootstrap, loadC1ConceptActivity, type C1CoachBootstrapPayload } from './c1TrainingProgressApi';

beforeEach(()=>{
  vi.clearAllMocks();
  activityMocks.session.mockResolvedValue({user:{id:'user-1'}});
  activityMocks.cloud.mockResolvedValue([]);
  activityMocks.pending.mockReturnValue([]);
});

describe('synced activity for GOLD planning',()=>{
  const cloudRow=(extra:Record<string,unknown>={})=>({
    user_id:'user-1',event_id:'cloud-1',session_id:'s-1',question_id:'101',
    surface:'test',answered_at:'2026-12-01T10:00:00.000Z',is_correct:false,...extra,
  });
  const pending={eventId:'pending-1',sessionId:'s-2',questionId:'102',surface:'test',answeredAt:'2026-12-02T10:00:00.000Z',isCorrect:true};
  it('uses only synced, owner-scoped scored evidence with stable identifiers',async()=>{
    activityMocks.cloud.mockResolvedValue([
      cloudRow(),cloudRow({event_id:'other-owner',user_id:'other-user'}),
      cloudRow({event_id:'reading',surface:'manual'}),cloudRow({event_id:'unscored',is_correct:null}),
      cloudRow({event_id:null}),cloudRow({event_id:'missing-session',session_id:null}),
      cloudRow({event_id:'missing-question',question_id:null}),cloudRow({event_id:'missing-date',answered_at:null}),
    ]);
    activityMocks.pending.mockReturnValue([pending]);
    const activity=await loadC1ConceptActivity('user-1',{confirmedOnly:true});
    expect(activity).toEqual([{questionId:'101',sessionId:'s-1',answeredAt:'2026-12-01T10:00:00.000Z',isCorrect:false}]);
    expect(activityMocks.cloud).toHaveBeenCalledWith('gv_adm_c1_2026','user-1');
    expect(activityMocks.pending).not.toHaveBeenCalled();
  });
  it('preserves pending local evidence for the conventional coach',async()=>{
    activityMocks.cloud.mockResolvedValue([cloudRow()]);
    activityMocks.pending.mockReturnValue([pending]);
    expect((await loadC1ConceptActivity('user-1')).map(e=>e.questionId)).toEqual(['101','102']);
    expect(activityMocks.pending).toHaveBeenCalledWith({userId:'user-1',curriculum:'gv_adm_c1_2026'});
  });
  it('rejects a changed account while the synced history is being read',async()=>{
    activityMocks.session.mockResolvedValueOnce({user:{id:'user-1'}}).mockResolvedValueOnce({user:{id:'user-2'}});
    await expect(loadC1ConceptActivity('user-1',{confirmedOnly:true})).rejects.toThrow('usuario activo ha cambiado');
  });
  it('does not turn a failed synced history read into an empty history',async()=>{
    activityMocks.cloud.mockRejectedValueOnce(Error('history unavailable'));
    await expect(loadC1ConceptActivity('user-1',{confirmedOnly:true})).rejects.toThrow('history unavailable');
  });
});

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

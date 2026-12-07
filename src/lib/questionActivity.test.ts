import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '../types';

const { upsertMock } = vi.hoisted(() => ({
  upsertMock: vi.fn(),
}));

vi.mock('./supabaseClient', () => ({
  supabase: {
    from: vi.fn(() => ({
      upsert: upsertMock,
    })),
  },
}));

import {
  getPendingQuestionActivity,
  getQuestionActivity,
  recordQuestionAnswer,
  recordQuestionView,
  recordQuestionSelection,
  recordQuestionSupport,
  recordQuestionClear,
  syncQuestionActivity,
} from './questionActivity';

describe('questionActivity', () => {
  const context = {
    userId: '00000000-0000-0000-0000-000000000001',
    curriculum: 'osakidetza_electromedicina',
  };
  const question = {
    id: 'question-1',
    number: 1,
    text: 'Pregunta',
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
      { id: 'c', text: 'C' },
      { id: 'd', text: 'D' },
    ],
    correctAnswer: 'b',
    explanation: '',
    syllabus: 'specific',
    category: null,
    questionScope: 'specific',
  } as Question;

  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-26T12:00:00.000Z'));
    upsertMock.mockReset();
    upsertMock.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('usa localStorage solo como cola y elimina la respuesta tras persistirla en Supabase', async () => {
    recordQuestionView({
      ...context,
      eventId: 'session-1:test:question-1:1',
      sessionId: 'session-1',
      surface: 'test',
      mode: 'standard',
      question,
    });

    expect(getPendingQuestionActivity(context)).toHaveLength(1);
    await syncQuestionActivity(context);
    expect(getPendingQuestionActivity(context)).toHaveLength(0);
    expect(getQuestionActivity(context)).toEqual([
      expect.objectContaining({ eventId: 'session-1:test:question-1:1', pending: false, isCorrect: null }),
    ]);

    recordQuestionAnswer({
      ...context,
      eventId: 'session-1:test:question-1:1',
      isCorrect: true,
    });
    expect(getPendingQuestionActivity(context)).toHaveLength(1);

    await syncQuestionActivity(context);

    expect(getQuestionActivity(context)).toEqual([]);
    expect(upsertMock).toHaveBeenCalledTimes(2);
    expect(upsertMock.mock.calls[1]?.[0]).toEqual([
      expect.objectContaining({
        event_id: 'session-1:test:question-1:1',
        is_correct: true,
      }),
    ]);
  });

  it('separa la actividad de una misma pregunta compartida por oposicion', async () => {
    const maintenance = {
      userId: context.userId,
      curriculum: 'osakidetza_mantenimiento_instalaciones',
    };
    const administration = {
      userId: context.userId,
      curriculum: 'osakidetza_tecnico_medio_administracion_gestion',
    };

    recordQuestionView({
      ...maintenance,
      eventId: 'maintenance-session:test:question-1:1',
      sessionId: 'maintenance-session',
      surface: 'test',
      mode: 'standard',
      question: { ...question, syllabus: 'common', questionScope: 'common' },
    });
    recordQuestionAnswer({
      ...maintenance,
      eventId: 'maintenance-session:test:question-1:1',
      isCorrect: false,
    });

    recordQuestionView({
      ...administration,
      eventId: 'administration-session:test:question-1:1',
      sessionId: 'administration-session',
      surface: 'test',
      mode: 'standard',
      question: { ...question, syllabus: 'common', questionScope: 'common' },
    });
    recordQuestionAnswer({
      ...administration,
      eventId: 'administration-session:test:question-1:1',
      isCorrect: true,
    });

    expect(getPendingQuestionActivity(maintenance)).toEqual([
      expect.objectContaining({ questionId: 'question-1', isCorrect: false }),
    ]);
    expect(getPendingQuestionActivity(administration)).toEqual([
      expect.objectContaining({ questionId: 'question-1', isCorrect: true }),
    ]);

    await syncQuestionActivity(maintenance);
    await syncQuestionActivity(administration);

    expect(upsertMock.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({
        curriculum: 'osakidetza_mantenimiento_instalaciones',
        question_id: 'question-1',
        is_correct: false,
      }),
    ]);
    expect(upsertMock.mock.calls[1]?.[0]).toEqual([
      expect.objectContaining({
        curriculum: 'osakidetza_tecnico_medio_administracion_gestion',
        question_id: 'question-1',
        is_correct: true,
      }),
    ]);
  });
  it('keeps new telemetry off by default and preserves legacy payload shape',async()=>{
    vi.stubEnv('VITE_GOLD_OBSERVATION_SHADOW','false');
    const ctx={...context,curriculum:'gv_adm_c1_2026'};
    const eventId='shadow-off';
    recordQuestionView({...ctx,eventId,sessionId:'session-off',surface:'test',mode:'standard',question});
    recordQuestionSelection({...ctx,eventId,questionId:question.id,option:'b',at:new Date().toISOString()});
    await syncQuestionActivity(ctx);
    expect(upsertMock.mock.calls[0][0][0]).not.toHaveProperty('learning_observation_v1');
  });
  it('preserves first selection, changed/cleared flags and submitted option across cloud syncs',async()=>{
    vi.stubEnv('VITE_GOLD_OBSERVATION_SHADOW','true');
    const ctx={...context,curriculum:'gv_adm_c1_2026'};
    const eventId='shadow-simulacro';
    const selection={...ctx,eventId,questionId:question.id};
    recordQuestionView({...ctx,eventId,sessionId:'session-shadow',surface:'test',mode:'simulacro',question});
    recordQuestionSupport({...selection,signals:['saved_note_opened']});
    const firstAt=new Date().toISOString();
    recordQuestionSelection({...selection,option:'a',at:firstAt});
    await syncQuestionActivity(ctx);
    recordQuestionClear(selection);
    vi.setSystemTime(new Date('2026-10-26T12:01:00.000Z'));
    const lastAt=new Date().toISOString();
    recordQuestionSelection({...selection,option:'b',at:lastAt});
    recordQuestionAnswer({...ctx,eventId,isCorrect:true,selectedOption:'b',selectionAt:lastAt});
    await syncQuestionActivity(ctx);
    expect(upsertMock.mock.calls[1][0][0]).toMatchObject({
      is_correct:true,learning_observation_v1:{firstSelection:{option:'a',at:firstAt},submittedSelection:{option:'b',at:lastAt},selectionChanged:true,clearedAfterSelection:true,supportSignals:['saved_note_opened']}
    });
  });
  it('does not drop an observation changed while an earlier batch is in flight',async()=>{
    vi.stubEnv('VITE_GOLD_OBSERVATION_SHADOW','true');
    const ctx={...context,curriculum:'gv_adm_c1_2026'},eventId='shadow-race';
    recordQuestionView({...ctx,eventId,sessionId:'session-race',surface:'test',mode:'simulacro',question});
    let resolve!: (value:{error:null})=>void;
    upsertMock.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
    const sync=syncQuestionActivity(ctx);
    recordQuestionSelection({...ctx,eventId,questionId:question.id,option:'a',at:new Date().toISOString()});
    resolve({error:null});
    await sync;
    expect(upsertMock).toHaveBeenCalledTimes(2);
    expect(upsertMock.mock.calls[1][0][0].learning_observation_v1.firstSelection.option).toBe('a');
    expect(getPendingQuestionActivity(ctx)).toHaveLength(0);
  });
  it('rejects stale occurrence references and excludes official or flagged questions',async()=>{
    vi.stubEnv('VITE_GOLD_OBSERVATION_SHADOW','true');
    const ctx={...context,curriculum:'gv_adm_c1_2026'};
    for(const [eventId,q] of [['regular',question],['official',{...question,practiceSource:'official'}],['flagged',{...question,auditIncident:true}]] as const){
      recordQuestionView({...ctx,eventId,sessionId:'session-exclusion',surface:'test',mode:'standard',question:q});
      recordQuestionSelection({...ctx,eventId,questionId:'different-id',option:'a',at:new Date().toISOString()});
    }
    await syncQuestionActivity(ctx);
    const rows=upsertMock.mock.calls[0][0];
    expect(rows.find((x:any)=>x.event_id==='regular').learning_observation_v1.firstSelection).toBe(null);
    expect(rows.find((x:any)=>x.event_id==='official')).not.toHaveProperty('learning_observation_v1');
    expect(rows.find((x:any)=>x.event_id==='flagged')).not.toHaveProperty('learning_observation_v1');
  });

  it('falls back to the legacy payload only for a missing optional observation column',async()=>{
    vi.stubEnv('VITE_GOLD_OBSERVATION_SHADOW','true');
    const ctx={...context,curriculum:'gv_adm_c1_2026'},eventId='missing-shadow-column';
    recordQuestionView({...ctx,eventId,sessionId:'s-missing-column',surface:'test',mode:'standard',question});
    recordQuestionAnswer({...ctx,eventId,isCorrect:true,selectedOption:'b',selectionAt:new Date().toISOString()});
    upsertMock.mockResolvedValueOnce({error:{code:'PGRST204',message:'Missing learning_observation_v1 column'}});
    await syncQuestionActivity(ctx);
    expect(upsertMock).toHaveBeenCalledTimes(2);
    expect(upsertMock.mock.calls[0][0][0]).toHaveProperty('learning_observation_v1');
    expect(upsertMock.mock.calls[1][0][0]).not.toHaveProperty('learning_observation_v1');
    expect(upsertMock.mock.calls[1][0][0].is_correct).toBe(true);
    expect(getPendingQuestionActivity(ctx)).toHaveLength(0);
  });
  it('does not bypass an authorization error or discard pending data',async()=>{
    vi.stubEnv('VITE_GOLD_OBSERVATION_SHADOW','true');
    const ctx={...context,curriculum:'gv_adm_c1_2026'},eventId='denied-shadow';
    recordQuestionView({...ctx,eventId,sessionId:'s-denied',surface:'test',mode:'standard',question});
    upsertMock.mockResolvedValueOnce({error:{code:'42501',message:'permission denied'}});
    await expect(syncQuestionActivity(ctx)).rejects.toMatchObject({code:'42501'});
    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(getPendingQuestionActivity(ctx)).toHaveLength(1);
  });

});

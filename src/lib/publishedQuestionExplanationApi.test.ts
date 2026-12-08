import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '../types';
import { loadPublishedQuestionExplanation } from './publishedQuestionExplanationApi';

const { from, select, eq, inFilter, is, abortSignal, maybeSingle, builder } = vi.hoisted(() => {
  const builder = {
    select: vi.fn(), eq: vi.fn(), in: vi.fn(), is: vi.fn(),
    abortSignal: vi.fn(), maybeSingle: vi.fn(),
  };
  return { builder, from: vi.fn(), select: builder.select, eq: builder.eq,
    inFilter: builder.in, is: builder.is, abortSignal: builder.abortSignal, maybeSingle: builder.maybeSingle };
});
vi.mock('./supabaseClient', () => ({ supabase: { from } }));

const question: Question = {
  id: '123', number: 123, text: 'Pregunta',
  options: [{ id: 'a', text: 'Uno' }, { id: 'b', text: 'Dos' },
    { id: 'c', text: 'Tres' }, { id: 'd', text: 'Cuatro' }],
  correctAnswer: 'a', explanation: 'Original',
  syllabus: 'specific', category: null, questionScope: 'specific',
};
const curriculum = 'gv_adm_c1_2026';

describe('approved explanation API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    from.mockReturnValue(builder);
    for (const method of [select, eq, inFilter, is, abortSignal]) method.mockReturnValue(builder);
    maybeSingle.mockResolvedValue({ data: null, error: null });
  });

  it('only queries approved shared question metadata through the existing client', async () => {
    const controller = new AbortController();
    expect(await loadPublishedQuestionExplanation(question, curriculum, controller.signal)).toBeNull();
    expect(from).toHaveBeenCalledWith('preguntas');
    expect(select).toHaveBeenCalledWith(expect.stringContaining('qa_explanation:audit_metadata->qa_aleatoriedad_004'));
    expect(eq).toHaveBeenCalledWith('id', 123);
    expect(eq).toHaveBeenCalledWith('curriculum_key', curriculum);
    expect(eq).toHaveBeenCalledWith('audit_status', 'approved');
    expect(eq).toHaveBeenCalledWith('audit_metadata->qa_aleatoriedad_004->>status', 'approved');
    expect(inFilter).toHaveBeenCalledWith('question_origin', ['own', 'academy']);
    expect(is).toHaveBeenCalledWith('private_owner_user_id', null);
    expect(abortSignal).toHaveBeenCalledWith(controller.signal);
  });

  it('does not make requests for official, unscored, out-of-scope or cancelled items', async () => {
    const controller = new AbortController();
    for (const q of [{ ...question, practiceSource: 'official' as const },
      { ...question, correctAnswer: null }, { ...question, auditIncident: true }]) {
      expect(await loadPublishedQuestionExplanation(q, curriculum, controller.signal)).toBeNull();
    }
    expect(await loadPublishedQuestionExplanation(question, 'other', controller.signal)).toBeNull();
    controller.abort();
    expect(await loadPublishedQuestionExplanation(question, curriculum, controller.signal)).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('fails closed on errors or unexpected draft data', async () => {
    const { signal } = new AbortController();
    maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'unavailable' } })
      .mockResolvedValueOnce({ data: { qa_explanation: { status: 'draft_pending_editorial' } }, error: null })
      .mockRejectedValueOnce(new Error('offline'));
    for (let index = 0; index < 3; index += 1) {
      expect(await loadPublishedQuestionExplanation(question, curriculum, signal)).toBeNull();
    }
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Question } from '../types';
import type { C1PersonalCoachContext } from '../lib/c1TrainingProgressApi';

const loadC1PersonalCoachContextMock = vi.hoisted(() => vi.fn());
const invalidateC1PersonalCoachCacheMock = vi.hoisted(() => vi.fn());
const hydrateC1CoachTheoryQuestionsMock = vi.hoisted(() => vi.fn());
const startCaseQuestionsMock = vi.hoisted(() => vi.fn());
const getSafeSupabaseSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../lib/c1TrainingProgressApi', () => ({
  loadC1PersonalCoachContext: (...args: unknown[]) => loadC1PersonalCoachContextMock(...args),
  invalidateC1PersonalCoachCache: (...args: unknown[]) => invalidateC1PersonalCoachCacheMock(...args),
  hydrateC1CoachTheoryQuestions: (...args: unknown[]) => hydrateC1CoachTheoryQuestionsMock(...args),
}));

vi.mock('../lib/practicalCases', () => ({
  startCaseQuestions: (...args: unknown[]) => startCaseQuestionsMock(...args),
}));

vi.mock('../lib/supabaseClient', () => ({
  getSafeSupabaseSession: (...args: unknown[]) => getSafeSupabaseSessionMock(...args),
}));

import C1PersonalCoach from './C1PersonalCoach';

const makeQuestion = (id: string, number: number): Question => ({
  id,
  number,
  text: `Pregunta ${number}`,
  options: [
    { id: 'a', text: 'Opción A' },
    { id: 'b', text: 'Opción B' },
  ],
  correctAnswer: 'a',
  explanation: 'Explicación',
  syllabus: 'specific',
  category: 'Tema 1. Constitución',
  questionScope: 'specific',
});

const createContext = (overrides?: Partial<C1PersonalCoachContext>): C1PersonalCoachContext => {
  const questions = Array.from({ length: 30 }, (_, index) => makeQuestion(String(index + 1), index + 1));
  return {
    userId: 'user-c1',
    questions,
    concepts: [
      {
        id: 't1:c1',
        topicNumber: 1,
        title: 'Derechos fundamentales',
        questions: questions.slice(0, 15),
      },
    ],
    cases: [],
    activity: [],
    practicalUnavailable: false,
    ...overrides,
  };
};

describe('C1PersonalCoach performance & launch behavior', () => {
  beforeEach(() => {
    loadC1PersonalCoachContextMock.mockReset();
    invalidateC1PersonalCoachCacheMock.mockReset();
    hydrateC1CoachTheoryQuestionsMock.mockReset();
    startCaseQuestionsMock.mockReset();
    getSafeSupabaseSessionMock.mockReset();

    loadC1PersonalCoachContextMock.mockResolvedValue(createContext());
    getSafeSupabaseSessionMock.mockResolvedValue({ user: { id: 'user-c1' } });
  });

  it('recomputes plan in memory when minutes or examNear change and launches without reloading context', async () => {
    const onStart = vi.fn();
    const onMinutes = vi.fn();

    const { rerender } = render(
      <C1PersonalCoach
        userId="user-c1"
        minutes={20}
        onMinutes={onMinutes}
        disabled={false}
        examNear={false}
        onStart={onStart}
        onStudy={vi.fn()}
      />,
    );

    expect(await screen.findByText(/Tema 1 · Derechos fundamentales/i)).toBeInTheDocument();
    expect(screen.getByText(/20 preguntas/i)).toBeInTheDocument();
    expect(loadC1PersonalCoachContextMock).toHaveBeenCalledTimes(1);

    // Changing duration and examNear must recompute locally without extra network loads
    rerender(
      <C1PersonalCoach
        userId="user-c1"
        minutes={10}
        onMinutes={onMinutes}
        disabled={false}
        examNear={true}
        onStart={onStart}
        onStudy={vi.fn()}
      />,
    );

    expect(screen.getByText(/10 preguntas/i)).toBeInTheDocument();
    expect(loadC1PersonalCoachContextMock).toHaveBeenCalledTimes(1);

    // Clicking Empezar launches immediately using the already-computed plan without re-fetching
    fireEvent.click(screen.getByRole('button', { name: /Empezar/i }));
    await waitFor(() => {
      expect(onStart).toHaveBeenCalledTimes(1);
    });
    expect(onStart.mock.calls[0][0]).toHaveLength(10);
    expect(loadC1PersonalCoachContextMock).toHaveBeenCalledTimes(1);
    expect(hydrateC1CoachTheoryQuestionsMock).not.toHaveBeenCalled();
    expect(startCaseQuestionsMock).not.toHaveBeenCalled();
  });

  it('hydrates only the selected stub questions on launch when loaded from bootstrap RPC', async () => {
    const stubContext = createContext({
      questionsAreStubs: true,
      questions: Array.from({ length: 30 }, (_, index) => ({
        ...makeQuestion(String(index + 1), index + 1),
        text: '',
        options: [],
      })),
    });
    stubContext.concepts[0].questions = stubContext.questions.slice(0, 15);
    loadC1PersonalCoachContextMock.mockResolvedValue(stubContext);
    hydrateC1CoachTheoryQuestionsMock.mockImplementation(async (stubs: Question[]) =>
      stubs.map((stub) => makeQuestion(stub.id, stub.number ?? 1)),
    );

    const onStart = vi.fn();
    render(
      <C1PersonalCoach
        userId="user-c1"
        minutes={10}
        onMinutes={vi.fn()}
        disabled={false}
        examNear={false}
        onStart={onStart}
        onStudy={vi.fn()}
      />,
    );

    expect(await screen.findByText(/Tema 1 · Derechos fundamentales/i)).toBeInTheDocument();
    expect(hydrateC1CoachTheoryQuestionsMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Empezar/i }));
    await waitFor(() => {
      expect(onStart).toHaveBeenCalledTimes(1);
    });

    expect(hydrateC1CoachTheoryQuestionsMock).toHaveBeenCalledTimes(1);
    expect(hydrateC1CoachTheoryQuestionsMock.mock.calls[0][0]).toHaveLength(10);
    const launchedQuestions = onStart.mock.calls[0][0] as Question[];
    expect(launchedQuestions).toHaveLength(10);
    expect(launchedQuestions.every((q) => q.text.length > 0 && q.options.length === 2)).toBe(true);
  });
});

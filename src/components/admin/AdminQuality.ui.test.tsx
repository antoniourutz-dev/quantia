import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const errataMocks = vi.hoisted(() => ({
  listAdminErrataReports: vi.fn(),
  updateQuestionErrataStatus: vi.fn(),
}));

const questionBankMocks = vi.hoisted(() => ({
  getQuestionsByIds: vi.fn(),
}));

vi.mock('../../lib/questionErrataApi', () => errataMocks);
vi.mock('../../lib/questionBankApi', () => questionBankMocks);

import AdminQuality from './AdminQuality';

describe('AdminQuality', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    questionBankMocks.getQuestionsByIds.mockResolvedValue({
      'q-101': {
        id: 'q-101',
        number: 101,
        text: '¿Cuál es el plazo del recurso de alzada contra acto expreso?',
        options: [],
        correctAnswer: 'a',
        explanation: '',
        syllabus: 'common',
        category: 'Ley 39/2015',
        questionScope: 'common',
      },
    });
  });

  it('lista erratas pendientes, hidrata el enunciado y permite resolverlas', async () => {
    errataMocks.listAdminErrataReports.mockResolvedValue({
      rows: [
        {
          id: 'rep-1',
          userId: 'user-1',
          questionId: 'q-101',
          curriculum: 'osakidetza_admin',
          category: 'outdated_law',
          comment: 'El artículo citado fue modificado en 2023.',
          status: 'pending',
          createdAt: '2026-11-28T09:00:00.000Z',
          source: 'cloud',
        },
      ],
      count: 1,
    });
    errataMocks.updateQuestionErrataStatus.mockResolvedValue(undefined);

    const user = userEvent.setup();
    const onOpenQuestions = vi.fn();

    render(
      <AdminQuality
        onClose={vi.fn()}
        onOpenQuestions={onOpenQuestions}
        canOpenQuestions={true}
      />,
    );

    expect(
      await screen.findByText(/El artículo citado fue modificado en 2023/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/¿Cuál es el plazo del recurso de alzada contra acto expreso\?/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Ley derogada o reformada')).toBeInTheDocument();
    expect(screen.getByText('#101')).toBeInTheDocument();

    // Resolve the report
    await user.click(screen.getByRole('button', { name: /Resolver/i }));
    await waitFor(() => {
      expect(errataMocks.updateQuestionErrataStatus).toHaveBeenCalledWith('rep-1', 'resolved');
    });

    // Removed from the pending filter list
    await waitFor(() => {
      expect(
        screen.queryByText(/El artículo citado fue modificado en 2023/i),
      ).not.toBeInTheDocument();
    });
  });

  it('muestra aviso claro si la migración de question_errata_reports aún no está aplicada', async () => {
    errataMocks.listAdminErrataReports.mockRejectedValue({
      code: '42P01',
      message: 'relation "public.question_errata_reports" does not exist',
    });

    render(
      <AdminQuality
        onClose={vi.fn()}
        onOpenQuestions={vi.fn()}
        canOpenQuestions={false}
      />,
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/20261123070000_question_errata_reports\.sql/i);
  });
});

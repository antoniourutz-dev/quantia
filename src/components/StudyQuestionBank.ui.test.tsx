import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '../types';
import StudyQuestionBank from './StudyQuestionBank';
import { getQuestionBankPage, getQuestionBankQuestionDetail, getQuestionBankTopicOptions } from '../lib/quantiaApi';
import { loadPublishedQuestionExplanation } from '../lib/publishedQuestionExplanationApi';

vi.mock('../lib/quantiaApi', () => ({
  getQuestionBankPage: vi.fn(),
  getQuestionBankQuestionDetail: vi.fn(),
  getQuestionBankTopicOptions: vi.fn(),
  getCurriculumCategoryGroupLabel: () => 'Tema',
}));
vi.mock('../lib/locale', () => ({
  useAppLocale: () => 'es',
  isUnifiedSyllabusCurriculum: () => true,
  isLawSelectionCurriculum: () => false,
}));
vi.mock('../lib/publishedQuestionExplanationApi', () => ({ loadPublishedQuestionExplanation: vi.fn() }));
vi.mock('./ExternalQuestionPreview', () => ({ default: () => null }));
vi.mock('./general-laws/GeneralLawStudySelector', () => ({ default: () => null }));
vi.mock('./EditorialExplanation', () => ({
  default: ({ text }: { text: string }) => <p>{text}</p>,
}));

const question: Question = {
  id: '5871', number: 5871, text: '¿Qué sujeto no está obligado?',
  options: [{ id: 'a', text: 'Persona jurídica' }, { id: 'b', text: 'Entidad' },
    { id: 'c', text: 'Representante' }, { id: 'd', text: 'Persona física' }],
  correctAnswer: 'd', explanation: 'D es la explicación original.',
  syllabus: 'specific', category: 'Administración electrónica', questionScope: 'specific',
};
const load = vi.mocked(loadPublishedQuestionExplanation);

describe('StudyQuestionBank editorial explanation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getQuestionBankTopicOptions).mockResolvedValue([]);
    vi.mocked(getQuestionBankPage).mockResolvedValue({ items: [question], page: 0, pageSize: 100, hasNextPage: false });
    vi.mocked(getQuestionBankQuestionDetail).mockResolvedValue(question);
    if (!HTMLDialogElement.prototype.showModal) HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  });
  afterEach(cleanup);

  async function open(curriculum: string) {
    render(<StudyQuestionBank curriculum={curriculum} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pregunta 5871' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ver explicación' }));
  }
  it('uses the same approved neutral explanation and practical example from the bank', async () => {
    load.mockResolvedValue({ explanation: 'Justificación neutral aprobada.', clarification: null, example: 'Una vecina presenta una solicitud.', steps: [], calculation: null, sourceReference: 'LPAC 14.2', sourceUrls: [] });
    await open('gv_adm_c1_2026');
    expect(await screen.findByText('Justificación neutral aprobada.')).toBeInTheDocument();
    expect(screen.getByText('En la práctica')).toBeInTheDocument();
    expect(screen.getByText('Una vecina presenta una solicitud.')).toBeInTheDocument();
    expect(load).toHaveBeenCalledWith(question, 'gv_adm_c1_2026', expect.any(AbortSignal));
  });
  it('preserves the original for an unlisted user with no approved response', async () => {
    load.mockResolvedValue(null);
    await open('gv_adm_c1_2026');
    await waitFor(() => expect(load).toHaveBeenCalledOnce());
    expect(screen.getByText(question.explanation)).toBeInTheDocument();
    expect(screen.queryByText('En la práctica')).not.toBeInTheDocument();
  });
  it('does not fetch private editorial material in another curriculum', async () => {
    await open('other');
    expect(screen.getByText(question.explanation)).toBeInTheDocument();
    expect(load).not.toHaveBeenCalled();
  });
});

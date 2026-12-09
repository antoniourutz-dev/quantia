import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '../types';
import type { PublishedQuestionExplanation } from '../lib/publishedQuestionExplanation';
import QuestionExplanation from './QuestionExplanation';
import { loadPublishedQuestionExplanation } from '../lib/publishedQuestionExplanationApi';

vi.mock('../lib/locale', () => ({ useAppLocale: () => 'es' }));
vi.mock('../lib/publishedQuestionExplanationApi', () => ({
  loadPublishedQuestionExplanation: vi.fn(),
}));
vi.mock('./EditorialExplanation', () => ({
  default: ({ text }: { text: string }) => <p data-testid="original">{text}</p>,
}));

const load = vi.mocked(loadPublishedQuestionExplanation);
const curriculum = 'gv_adm_c1_2026';
const question: Question = {
  id: '123', number: 123, text: '¿Qué operación procede?',
  options: [{ id: 'a', text: 'Autorizar' }, { id: 'b', text: 'Disponer' },
    { id: 'c', text: 'Contraer obligación' }, { id: 'd', text: 'Pagar' }],
  correctAnswer: 'c', explanation: 'Explicación original.',
  syllabus: 'specific', category: 'Presupuestos', questionScope: 'specific',
};
const published: PublishedQuestionExplanation = {
  explanation: 'Explicación neutral aprobada.',
  clarification: 'Concepto complementario.',
  example: 'Ejemplo de una factura.',
  steps: ['Factura', 'Contracción de la obligación'],
  calculation: '100 + 50 = 150 €',
  sourceReference: 'Artículo 111',
  sourceUrls: ['https://www.boe.es/buscar/act.php?id=BOE-A-2011-11706'],
};

describe('QuestionExplanation', () => {
  beforeEach(() => { load.mockReset(); });
  afterEach(cleanup);

  it('preserves the original when no approved enrichment is available', async () => {
    load.mockResolvedValue(null);
    render(<QuestionExplanation question={question} curriculum={curriculum} />);
    expect(screen.getByTestId('original')).toHaveTextContent(question.explanation);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(published.explanation)).not.toBeInTheDocument();
  });

  it('does not request enrichment for protected or unrelated questions', () => {
    const { rerender } = render(<QuestionExplanation question={{ ...question, practiceSource: 'official' }}
      curriculum={curriculum} />);
    expect(load).not.toHaveBeenCalled();
    rerender(<QuestionExplanation question={question} curriculum="osakidetza" />);
    expect(load).not.toHaveBeenCalled();
    expect(screen.getByTestId('original')).toHaveTextContent(question.explanation);
  });

  it('renders only the available approved sections and preserves the original and its marks', async () => {
    load.mockResolvedValue(published);
    render(<QuestionExplanation question={question} curriculum={curriculum} />);
    expect(await screen.findByText(published.explanation)).toBeInTheDocument();
    for (const label of ['Aclaración conceptual', 'En la práctica', 'Esquema visual',
      'Cálculo desarrollado', 'Fundamento y fuentes', 'Explicación original y subrayados']) {
      const summary = screen.getByText(label);
      expect(summary.closest('details')).not.toHaveAttribute('open');
    }
    expect(screen.getByText('Contracción de la obligación')).toBeInTheDocument();
    expect(screen.getByTestId('original')).toHaveTextContent(question.explanation);
    const link = screen.getByText(/Consultar fuente 1/).closest('a');
    expect(link).toHaveAttribute('href', published.sourceUrls[0]);
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('omits empty optional sections', async () => {
    load.mockResolvedValue({ ...published, clarification: null, example: null, steps: [],
      calculation: null, sourceReference: null, sourceUrls: [] });
    render(<QuestionExplanation question={question} curriculum={curriculum} />);
    expect(await screen.findByText(published.explanation)).toBeInTheDocument();
    expect(screen.queryByText('En la práctica')).not.toBeInTheDocument();
    expect(screen.queryByText('Esquema visual')).not.toBeInTheDocument();
    expect(screen.queryByText('Fundamento y fuentes')).not.toBeInTheDocument();
  });

  it('ignores a stale response after moving to another question', async () => {
    let finish!: (value: PublishedQuestionExplanation | null) => void;
    load.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce(null);
    const { rerender } = render(<QuestionExplanation question={question} curriculum={curriculum} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    const firstSignal = load.mock.calls[0][2];
    rerender(<QuestionExplanation question={{ ...question, id: '124', explanation: 'Otra original.' }}
      curriculum={curriculum} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(firstSignal.aborted).toBe(true);
    await act(async () => { finish(published); });
    expect(screen.getByTestId('original')).toHaveTextContent('Otra original.');
    expect(screen.queryByText(published.explanation)).not.toBeInTheDocument();
  });

  it('keeps the original if the load fails', async () => {
    load.mockRejectedValue(new Error('offline'));
    render(<QuestionExplanation question={question} curriculum={curriculum} />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('original')).toHaveTextContent(question.explanation);
  });
  it('explains recorded letter mappings and warns when history is reconstructed', async () => {
    load.mockResolvedValue(null);
    const {rerender}=render(<QuestionExplanation question={question} curriculum={curriculum}
      presentationOrder={['c','a','d','b']} historicalOrder />);
    expect(screen.getByText(/Sesión histórica/)).toBeInTheDocument();
    expect(screen.getByText(/A → B/)).toHaveTextContent('C → A');
    await waitFor(()=>expect(load).toHaveBeenCalledTimes(1));
    rerender(<QuestionExplanation question={question} curriculum={curriculum}
      presentationOrder={['a','b','c','d']} />);
    expect(screen.queryByText(/Sesión histórica/)).not.toBeInTheDocument();
    expect(screen.queryByText(/A → B/)).not.toBeInTheDocument();
  });
});

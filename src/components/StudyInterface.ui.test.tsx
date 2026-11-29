import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StudyInterface from './StudyInterface';
import type { Question } from '../types';

vi.mock('../lib/quantiaApi', () => ({
  getStudyData: vi.fn().mockResolvedValue({ highlights: {}, notes: {} }),
  saveStudyData: vi.fn().mockResolvedValue(undefined),
  setLastVisitedStudyQuestion: vi.fn(),
}));

const sampleQuestions: Question[] = [
  {
    id: 'q-study-1',
    number: 1,
    text: '¿Cuál es el plazo general del recurso de alzada?',
    options: [
      { id: 'a', text: 'Un mes si el acto es expreso.' },
      { id: 'b', text: 'Quince días hábiles.' },
      { id: 'c', text: 'Tres meses en todo caso.' },
      { id: 'd', text: 'Diez días naturales.' },
    ],
    correctAnswer: 'a',
    explanation: 'Artículo 122 de la Ley 39/2015.',
    category: 'Procedimiento administrativo',
    syllabus: 'common',
  },
];

describe('StudyInterface (Ola 1 option text click)', () => {
  it('permite responder haciendo clic directamente sobre el texto de una opción', () => {
    render(
      <StudyInterface
        questions={sampleQuestions}
        mode="standard"
        curriculum="osakidetza_admin"
        onFinish={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Explicación detallada/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Un mes si el acto es expreso.'));

    expect(screen.getByText(/Explicación detallada/i)).toBeInTheDocument();
  });
});

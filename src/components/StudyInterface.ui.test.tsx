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
  it('mantiene las alternativas legibles y el progreso real tras un error', () => {
    render(<StudyInterface questions={sampleQuestions} mode="standard" curriculum="osakidetza_admin" onFinish={vi.fn()} onCancel={vi.fn()} />);
    const answered = screen.getByRole('status', { name: 'Preguntas respondidas' });
    expect(answered).toHaveTextContent('0 de 1 respondidas');
    fireEvent.click(screen.getByText('Quince días hábiles.'));
    expect(answered).toHaveTextContent('1 de 1 respondidas');
    expect(screen.getByRole('group',{name:/Respuesta correcta/i})).toBeInTheDocument();
    expect(screen.getByRole('group',{name:/Tres meses en todo caso/i}).className).not.toContain('opacity-40');
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Incorrecto');
  });
  it('no presenta como incorrecta una pregunta sin clave', () => {
    render(<StudyInterface questions={[{...sampleQuestions[0],correctAnswer:null}]} mode="standard" curriculum="osakidetza_admin" onFinish={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Quince días hábiles.'));
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Sin evaluar');
  });
});

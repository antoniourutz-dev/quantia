import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TestInterface from './TestInterface';
import type { Question } from '../types';

const sampleQuestions: Question[] = [
  {
    id: 'q1',
    number: 1,
    text: 'Primera pregunta del examen',
    options: [
      { id: 'a', text: 'Opci�n A1' },
      { id: 'b', text: 'Opci�n B1' },
      { id: 'c', text: 'Opci�n C1' },
      { id: 'd', text: 'Opci�n D1' },
    ],
    correctAnswer: 'a',
    explanation: 'Explicaci�n detallada de la pregunta 1.',
    syllabus: 'common',
    category: 'Ley 39/2015',
    questionScope: 'common',
  },
  {
    id: 'q2',
    number: 2,
    text: 'Segunda pregunta del examen',
    options: [
      { id: 'a', text: 'Opci�n A2' },
      { id: 'b', text: 'Opci�n B2' },
      { id: 'c', text: 'Opci�n C2' },
      { id: 'd', text: 'Opci�n D2' },
    ],
    correctAnswer: 'b',
    explanation: 'Explicaci�n detallada de la pregunta 2.',
    syllabus: 'common',
    category: 'Ley 40/2015',
    questionScope: 'common',
  },
  {
    id: 'q3',
    number: 3,
    text: 'Tercera pregunta del examen',
    options: [
      { id: 'a', text: 'Opci�n A3' },
      { id: 'b', text: 'Opci�n B3' },
      { id: 'c', text: 'Opci�n C3' },
      { id: 'd', text: 'Opci�n D3' },
    ],
    correctAnswer: 'c',
    explanation: 'Explicaci�n detallada de la pregunta 3.',
    syllabus: 'specific',
    category: 'Estatuto Marco',
    questionScope: 'specific',
  },
];

describe('TestInterface', () => {
  it('permite dejar preguntas en blanco/saltar y omite las no contestadas en onFinish', async () => {
    window.scrollTo = vi.fn();
    const onFinish = vi.fn();
    const user = userEvent.setup();

    render(
      <TestInterface
        questions={sampleQuestions}
        mode="standard"
        onFinish={onFinish}
        onCancel={() => undefined}
      />,
    );

    expect(screen.getByText('Primera pregunta del examen')).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', {name:'Preguntas respondidas'});
    expect(progress).toHaveAttribute('aria-valuenow', '0');
    expect(progress).toHaveAttribute('aria-valuemax', '3');

    // Skip Q1 using the desktop "Dejar en blanco" button
    const skipButtons = screen.getAllByRole('button', { name: /Dejar en blanco/i });
    await user.click(skipButtons[0]);
    expect(progress).toHaveAttribute('aria-valuenow', '0');

    // Answer Q2 correctly (Option B)
    expect(screen.getByText('Segunda pregunta del examen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Opci�n B2/i }));
    expect(screen.queryByRole('button', { name: /A�adir nota|Editar nota|Reportar errata/i })).toBeNull();
    expect(screen.getByText('Selecciona texto para subrayar')).toBeInTheDocument();
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    const nextButtons = screen.getAllByRole('button', { name: /Siguiente/i });
    await user.click(nextButtons[0]);
    expect(progress).toHaveAttribute('aria-valuenow', '1');

    // Leave Q3 blank and finish directly
    expect(screen.getByText('Tercera pregunta del examen')).toBeInTheDocument();
    const finishButtons = screen.getAllByRole('button', { name: /^Finalizar$/i });
    await user.click(finishButtons[0]);

    expect(onFinish).toHaveBeenCalledTimes(1);
    const payload = onFinish.mock.calls[0][0];
    expect(payload.score).toBe(1);
    expect(payload.answers).toHaveLength(1);
    expect(payload.answers[0]).toEqual(
      expect.objectContaining({
        questionId: 'q2',
        selectedOption: 'b',
        correctOption: 'b',
        isCorrect: true,
      }),
    );
  });

  it('permite borrar la respuesta seleccionada en modo simulacro', async () => {
    window.scrollTo = vi.fn();
    const onFinish = vi.fn();
    const user = userEvent.setup();

    render(
      <TestInterface
        questions={sampleQuestions}
        mode="simulacro"
        onFinish={onFinish}
        onCancel={() => undefined}
      />,
    );

    expect(screen.getByText('0/3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Opci�n A1/i }));
    expect(screen.getByText('1/3')).toBeInTheDocument();

    // Clear answer using "Borrar respuesta" button
    expect(screen.getByRole('progressbar', {name:'Preguntas respondidas'})).toHaveAttribute('aria-valuenow', '1');
    await user.click(screen.getByRole('button', { name: /Borrar respuesta/i }));
    expect(screen.getByText('0/3')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', {name:'Preguntas respondidas'})).toHaveAttribute('aria-valuenow', '0');

    // Select again and unselect by clicking the same option in simulacro
    await user.click(screen.getByRole('button', { name: /Opci�n A1/i }));
    expect(screen.getByText('1/3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Opci�n A1/i }));
    expect(screen.getByText('0/3')).toBeInTheDocument();
  });

  it('permite marcar bandera de duda y saltar a cualquier pregunta desde el mapa r�pido', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();

    render(
      <TestInterface
        questions={sampleQuestions}
        mode="standard"
        onFinish={() => undefined}
        onCancel={() => undefined}
      />,
    );

    const doubtBtn = screen.getByRole('button', { name: /^Duda$/i });
    expect(doubtBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(doubtBtn);
    expect(screen.getByRole('button', { name: /En duda/i })).toHaveAttribute('aria-pressed', 'true');

    const gridToggle = screen.getByRole('button', { name: /Mapa de preguntas/i });
    await user.click(gridToggle);

    expect(screen.getByText('Contestadas: 0')).toBeInTheDocument();
    expect(screen.getByText('En blanco: 3')).toBeInTheDocument();
    expect(screen.getByText('Con duda: 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pregunta 3' }));
    expect(screen.getByText('Tercera pregunta del examen')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', {name:'Preguntas respondidas'})).toHaveAttribute('aria-valuenow', '0');
  });

  it('soporta atajos de teclado (A-D, 1-4, flechas, E para explicaci�n) y respeta foco en inputs', () => {
    window.scrollTo = vi.fn();

    render(
      <div>
        <input aria-label="Campo externo" />
        <TestInterface
          questions={sampleQuestions}
          mode="standard"
          onFinish={() => undefined}
          onCancel={() => undefined}
        />
      </div>,
    );

    // Guardrail: typing inside an input should not trigger shortcuts
    const externalInput = screen.getByLabelText('Campo externo');
    externalInput.focus();
    fireEvent.keyDown(externalInput, { key: 'a' });
    fireEvent.keyDown(externalInput, { key: 'ArrowRight' });
    expect(screen.getByText('Primera pregunta del examen')).toBeInTheDocument();
    expect(screen.queryByText('� Correcto')).not.toBeInTheDocument();

    // Blur input and press 'a' to select Option A on Q1
    externalInput.blur();
    fireEvent.keyDown(window, { key: 'a' });
    expect(screen.getByText('� Correcto')).toBeInTheDocument();

    // Press 'e' to toggle explanation open and close
    expect(screen.queryByText('Explicaci�n detallada de la pregunta 1.')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.getByText('Explicaci�n detallada de la pregunta 1.')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.queryByText('Explicaci�n detallada de la pregunta 1.')).not.toBeInTheDocument();

    // Press ArrowRight to advance to Q2, then '2' to select Option B on Q2
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('Segunda pregunta del examen')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '2' });
    expect(screen.getByText('� Correcto')).toBeInTheDocument();

    // Press ArrowLeft to return to Q1
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('Primera pregunta del examen')).toBeInTheDocument();
  });

  it('en Modo An�lisis permite subrayado ef�mero en opciones y exige pulsar la letra A/B/C/D para responder', async () => {
    window.scrollTo = vi.fn();
    window.localStorage.clear();
    const user = userEvent.setup();

    const { container } = render(
      <TestInterface
        questions={sampleQuestions}
        mode="standard"
        onFinish={() => undefined}
        onCancel={() => undefined}
      />,
    );

    const analysisBtn = screen.getByRole('button', { name: /^An�lisis$/i });
    expect(analysisBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(analysisBtn);
    expect(analysisBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Modo An�lisis:/i)).toBeInTheDocument();

    // Clicking the option text in Analysis mode must NOT answer the question
    await user.click(screen.getByText('Opci�n A1'));
    expect(screen.queryByText('� Correcto')).not.toBeInTheDocument();

    // Select text inside Option A to apply an ephemeral draft highlight
    const highlightables = container.querySelectorAll('.highlightable-text');
    // index 0 is stem, index 1 is Option A
    expect(highlightables.length).toBeGreaterThanOrEqual(5);
    const optionATextNode = highlightables[1].firstChild?.firstChild;
    expect(optionATextNode).toBeTruthy();

    vi.spyOn(window, 'getSelection').mockReturnValue({
      isCollapsed: false,
      anchorNode: optionATextNode,
      focusNode: optionATextNode,
      anchorOffset: 0,
      focusOffset: 6,
      getRangeAt: () => ({
        getBoundingClientRect: () => ({ top: 120, left: 120, width: 50, height: 20 }),
      }),
      removeAllRanges: vi.fn(),
    } as unknown as Selection);
    fireEvent(document, new Event('selectionchange'));

    await user.click(screen.getByRole('button', { name: 'Borrador � Amarillo' }));
    expect(screen.getByRole('button', { name: /Limpiar borrador/i })).toBeInTheDocument();
    // Ephemeral marks must never be written to quantia_study_state
    expect(window.localStorage.getItem('quantia_study_state')).toBeNull();

    // Clicking the letter button A answers the question and clears the ephemeral draft
    await user.click(screen.getByRole('button', { name: /Responder opci�n A/i }));
    expect(screen.getByText('� Correcto')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Limpiar borrador/i })).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('pide confirmaci�n al pulsar Salir si hay preguntas respondidas y sale directo con 0 respuestas', async () => {
    window.scrollTo = vi.fn();
    const onCancelZero = vi.fn();
    const user = userEvent.setup();

    const { unmount } = render(
      <TestInterface
        questions={sampleQuestions}
        mode="standard"
        onFinish={() => undefined}
        onCancel={onCancelZero}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^Salir$/i }));
    expect(onCancelZero).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    const onCancel = vi.fn();
    const onFinish = vi.fn();
    render(
      <TestInterface
        questions={sampleQuestions}
        mode="standard"
        onFinish={onFinish}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Opci�n A1/i }));
    await user.click(screen.getByRole('button', { name: /^Salir$/i }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/1 de 3 pregunta respondida/i)).toBeInTheDocument();

    // Pressing Escape dismisses confirmation without canceling
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Re-open and choose "Salir sin guardar"
    await user.click(screen.getByRole('button', { name: /^Salir$/i }));
    await user.click(screen.getByRole('button', { name: /Salir sin guardar/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('permite consultar la explicaci�n en Focus sin atajos, y mantiene legibles las opciones', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    render(<TestInterface questions={sampleQuestions} mode="standard" onFinish={vi.fn()} onCancel={vi.fn()} />);
    await user.click(screen.getByRole('button', {name:/^Focus$/i}));
    expect(screen.queryByRole('button', {name:'Ver explicaci�n'})).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', {name:/Opci�n B1/i}));
    expect(screen.getByText('? Incorrecto')).toBeInTheDocument();
    expect(screen.getByRole('group', {name:/A\. Opci�n A1 � Respuesta correcta/i})).toBeInTheDocument();
    const other = screen.getByRole('group', {name:/C\. Opci�n C1/i});
    expect(other.className).not.toContain('opacity-30');
    const toggle = screen.getByRole('button', {name:'Ver explicaci�n'});
    expect(toggle).toHaveAttribute('aria-expanded','false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded','true');
    expect(screen.getByText('Explicaci�n detallada de la pregunta 1.')).toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded','false');
    expect(screen.queryByText('Explicaci�n detallada de la pregunta 1.')).not.toBeInTheDocument();
  });

  it('no presenta una pregunta sin clave como un fallo evaluado', async () => {
    window.scrollTo = vi.fn();
    const onFinish = vi.fn();
    const user = userEvent.setup();
    render(<TestInterface questions={[{...sampleQuestions[0],correctAnswer:null}]} mode="standard" onFinish={onFinish} onCancel={vi.fn()} />);
    await user.click(screen.getByRole('button', {name:/Opci�n A1/i}));
    expect(screen.getByText('Sin evaluar')).toBeInTheDocument();
    expect(screen.queryByText('? Incorrecto')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:0,answers:[]}));
  });

  it('no muestra la correcci�n durante un simulacro', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    render(<TestInterface questions={sampleQuestions} mode="simulacro" onFinish={vi.fn()} onCancel={vi.fn()} />);
    await user.click(screen.getByRole('button', {name:/Opci�n A1/i}));
    expect(screen.queryByRole('button', {name:'Ver explicaci�n'})).not.toBeInTheDocument();
    expect(screen.queryByText('� Correcto')).not.toBeInTheDocument();
  });

  it('mantiene el contador del simulacro en modo Focus y finaliza al agotarse el tiempo', () => {
    vi.useFakeTimers();
    try {
      window.scrollTo = vi.fn();
      const onFinish = vi.fn();

      render(
        <TestInterface
          questions={[sampleQuestions[0]]}
          mode="simulacro"
          onFinish={onFinish}
          onCancel={() => undefined}
        />,
      );

      expect(screen.getByText('1:30')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByText('1:25')).toBeInTheDocument();

      // Toggle Focus mode on and advance 5s - countdown must keep ticking and not reset
      fireEvent.click(screen.getByRole('button', { name: /Focus/i }));
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByText('1:20')).toBeInTheDocument();

      // Advance remaining 80s to expire timer
      act(() => {
        vi.advanceTimersByTime(80_000);
      });
      expect(onFinish).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});


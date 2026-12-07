import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TestInterface from './TestInterface';
import type { Question } from '../types';
import { presentOptions } from '../lib/answerOrder';

// Unit tests exercise question interaction without reaching the live case service.
vi.mock('../lib/practicalCases', async()=>({...(await vi.importActual<typeof import('../lib/practicalCases')>('../lib/practicalCases')),getQuestionCase:vi.fn(async()=>null)}));

const sampleQuestions: Question[] = [
  {
    id: 'q1',
    number: 1,
    text: 'Primera pregunta del examen',
    options: [
      { id: 'a', text: 'Opción A1' },
      { id: 'b', text: 'Opción B1' },
      { id: 'c', text: 'Opción C1' },
      { id: 'd', text: 'Opción D1' },
    ],
    correctAnswer: 'a',
    explanation: 'Explicación detallada de la pregunta 1.',
    syllabus: 'common',
    category: 'Ley 39/2015',
    questionScope: 'common',
  },
  {
    id: 'q2',
    number: 2,
    text: 'Segunda pregunta del examen',
    options: [
      { id: 'a', text: 'Opción A2' },
      { id: 'b', text: 'Opción B2' },
      { id: 'c', text: 'Opción C2' },
      { id: 'd', text: 'Opción D2' },
    ],
    correctAnswer: 'b',
    explanation: 'Explicación detallada de la pregunta 2.',
    syllabus: 'common',
    category: 'Ley 40/2015',
    questionScope: 'common',
  },
  {
    id: 'q3',
    number: 3,
    text: 'Tercera pregunta del examen',
    options: [
      { id: 'a', text: 'Opción A3' },
      { id: 'b', text: 'Opción B3' },
      { id: 'c', text: 'Opción C3' },
      { id: 'd', text: 'Opción D3' },
    ],
    correctAnswer: 'c',
    explanation: 'Explicación detallada de la pregunta 3.',
    syllabus: 'specific',
    category: 'Estatuto Marco',
    questionScope: 'specific',
  },
];

describe('TestInterface', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it.each(['Externo', 'Kuantia'] as const)('oculta la procedencia %s sin ocultar el tema o el modo de entrenamiento', (originLabel) => {
    const questions: Question[] = sampleQuestions.map(question => ({ ...question, originLabel }));
    render(<TestInterface questions={questions} mode="standard" sessionTitle="A tu medida" integrated onFinish={vi.fn()} onCancel={vi.fn()}/>);
    expect(screen.queryByText(originLabel, {exact:true})).not.toBeInTheDocument();
    expect(screen.getByText('Ley 39/2015', {exact:true})).toBeInTheDocument();
    expect(screen.getByTestId('practice-session-title')).toHaveTextContent('A tu medida');
    expect(screen.getByText('Pregunta 1 / 3')).toBeInTheDocument();
  });

  it('no muestra la etiqueta oficial ni su procedencia en la pregunta, pero conserva la referencia normativa', () => {
    const question: Question = {...sampleQuestions[0], practiceSource:'official', originLabel:'Externo',
      officialMetadata:{sourceInstitution:'Institución de prueba',sourceYear:2024,sourceBody:null,sourceThemeNumber:3,officialQuestionNumber:12,lawShortTitle:'LPACAP',blockTitle:null,licenseLabel:null,sourceTitle:'Examen de prueba',articleLabels:['art. 21']}};
    render(<TestInterface questions={[question]} mode="standard" onFinish={vi.fn()} onCancel={vi.fn()}/>);
    expect(screen.queryByText(/^oficial$/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Externo',{exact:true})).not.toBeInTheDocument();
    expect(screen.queryByText(/Institución de prueba/)).not.toBeInTheDocument();
    expect(screen.getByText('LPACAP · art. 21')).toBeInTheDocument();
    expect(screen.getByText('Primera pregunta del examen')).toBeInTheDocument();
  });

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
    expect(screen.getByText('Pregunta 1 / 3')).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', {name:'Preguntas respondidas'});
    expect(progress).toHaveAttribute('aria-valuenow', '0');
    expect(progress).toHaveAttribute('aria-valuemax', '3');

    // Skip Q1 using the desktop "Dejar en blanco" button
    const skipButtons = screen.getAllByRole('button', { name: /Dejar en blanco/i });
    await user.click(skipButtons[0]);
    expect(progress).toHaveAttribute('aria-valuenow', '0');

    // Answer Q2 correctly (Option B)
    expect(screen.getByText('Segunda pregunta del examen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Opción B2/i }));
    expect(screen.queryByRole('button', { name: /Añadir nota|Editar nota|Reportar errata/i })).toBeNull();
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
    await user.click(screen.getByRole('button', { name: /Opción A1/i }));
    expect(screen.getByText('1/3')).toBeInTheDocument();

    // Clear answer using "Borrar respuesta" button
    expect(screen.getByRole('progressbar', {name:'Preguntas respondidas'})).toHaveAttribute('aria-valuenow', '1');
    await user.click(screen.getByRole('button', { name: /Borrar respuesta/i }));
    expect(screen.getByText('0/3')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', {name:'Preguntas respondidas'})).toHaveAttribute('aria-valuenow', '0');

    // Select again and unselect by clicking the same option in simulacro
    await user.click(screen.getByRole('button', { name: /Opción A1/i }));
    expect(screen.getByText('1/3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Opción A1/i }));
    expect(screen.getByText('0/3')).toBeInTheDocument();
  });

  it('permite marcar bandera de duda y saltar a cualquier pregunta desde el mapa rápido', async () => {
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

  it('soporta atajos de teclado (A-D, 1-4, flechas, E para explicación) y respeta foco en inputs', () => {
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
    expect(screen.queryByText('✓ Correcto')).not.toBeInTheDocument();

    // Blur input and press 'a' to select Option A on Q1
    externalInput.blur();
    fireEvent.keyDown(window, { key: 'a' });
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();

    // Press 'e' to toggle explanation open and close
    expect(screen.queryByText('Explicación detallada de la pregunta 1.')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.getByText('Explicación detallada de la pregunta 1.')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.queryByText('Explicación detallada de la pregunta 1.')).not.toBeInTheDocument();

    // Press ArrowRight to advance to Q2, then '2' to select Option B on Q2
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('Segunda pregunta del examen')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: '2' });
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();

    // Press ArrowLeft to return to Q1
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('Primera pregunta del examen')).toBeInTheDocument();
  });

  it('en Modo Análisis permite subrayado efímero en opciones y exige pulsar la letra A/B/C/D para responder', async () => {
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

    const analysisBtn = screen.getByRole('button', { name: /^Análisis$/i });
    expect(analysisBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(analysisBtn);
    expect(analysisBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Modo Análisis:/i)).toBeInTheDocument();

    // Clicking the option text in Analysis mode must NOT answer the question
    await user.click(screen.getByText('Opción A1'));
    expect(screen.queryByText('✓ Correcto')).not.toBeInTheDocument();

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

    await user.click(screen.getByRole('button', { name: 'Borrador · Amarillo' }));
    expect(screen.getByRole('button', { name: /Limpiar borrador/i })).toBeInTheDocument();
    // Ephemeral marks must never be written to quantia_study_state
    expect(window.localStorage.getItem('quantia_study_state')).toBeNull();

    // Clicking the letter button A answers the question and clears the ephemeral draft
    await user.click(screen.getByRole('button', { name: /Responder opción A/i }));
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Limpiar borrador/i })).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('pide confirmación al pulsar Salir si hay preguntas respondidas y sale directo con 0 respuestas', async () => {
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

    await user.click(screen.getByRole('button', { name: /Opción A1/i }));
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

  it('permite consultar la explicación en Focus sin atajos, y mantiene legibles las opciones', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    render(<TestInterface questions={sampleQuestions} mode="standard" onFinish={vi.fn()} onCancel={vi.fn()} />);
    await user.click(screen.getByRole('button', {name:/^Focus$/i}));
    expect(screen.queryByRole('button', {name:'Ver explicación'})).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', {name:/Opción B1/i}));
    expect(screen.getByText('✗ Incorrecto')).toBeInTheDocument();
    expect(screen.getByRole('group', {name:/A\. Opción A1 · Respuesta correcta/i})).toBeInTheDocument();
    const other = screen.getByRole('group', {name:/C\. Opción C1/i});
    expect(other.className).not.toContain('opacity-30');
    const toggle = screen.getByRole('button', {name:'Ver explicación'});
    expect(toggle).toHaveAttribute('aria-expanded','false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded','true');
    expect(screen.getByText('Explicación detallada de la pregunta 1.')).toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded','false');
    expect(screen.queryByText('Explicación detallada de la pregunta 1.')).not.toBeInTheDocument();
  });

  it('no presenta una pregunta sin clave como un fallo evaluado', async () => {
    window.scrollTo = vi.fn();
    const onFinish = vi.fn();
    const user = userEvent.setup();
    render(<TestInterface questions={[{...sampleQuestions[0],correctAnswer:null}]} mode="standard" onFinish={onFinish} onCancel={vi.fn()} />);
    await user.click(screen.getByRole('button', {name:/Opción A1/i}));
    expect(screen.getByText('Sin evaluar')).toBeInTheDocument();
    expect(screen.queryByText('✗ Incorrecto')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:0,answers:[]}));
  });

  it('no muestra la corrección durante un simulacro', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    render(<TestInterface questions={sampleQuestions} mode="simulacro" onFinish={vi.fn()} onCancel={vi.fn()} />);
    await user.click(screen.getByRole('button', {name:/Opción A1/i}));
    expect(screen.queryByRole('button', {name:'Ver explicación'})).not.toBeInTheDocument();
    expect(screen.queryByText('✓ Correcto')).not.toBeInTheDocument();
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

      // Toggle Focus mode on and advance 5s — countdown must keep ticking and not reset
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

  it('persiste respuestas, posición y preguntas marcadas del simulacro tras remontar y limpia al finalizar', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    const onFinish = vi.fn();

    const firstRender = render(
      <TestInterface
        questions={sampleQuestions}
        mode="simulacro"
        activityContext={{ userId: 'user-draft-test', curriculum: 'gv_adm_c1_2026', sessionId: 'sess-draft-1' }}
        onFinish={onFinish}
        onCancel={vi.fn()}
      />,
    );

    // Answer Q1, flag Q1, move to Q2 and answer Q2
    await user.click(screen.getByRole('button', { name: /Opción A1/i }));
    await user.click(screen.getByRole('button', { name: /^Duda$/i }));
    await user.click(screen.getAllByRole('button', { name: /Siguiente/i })[0]);
    expect(screen.getByText('Segunda pregunta del examen')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Opción B2/i }));

    // Remount the saved session with the same Strict Mode effects as the application.
    firstRender.unmount();

    render(
      <TestInterface
        questions={sampleQuestions}
        mode="simulacro"
        activityContext={{ userId: 'user-draft-test', curriculum: 'gv_adm_c1_2026', sessionId: 'sess-draft-1' }}
        onFinish={onFinish}
        onCancel={vi.fn()}
      />,
      { reactStrictMode: true },
    );

    // Must restore position (Q2), 2 answered questions, and 1 flagged question
    expect(screen.getByText('Segunda pregunta del examen')).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', { name: 'Preguntas respondidas' });
    expect(progress).toHaveAttribute('aria-valuenow', '2');
    await user.click(screen.getByRole('button', { name: /Mapa de preguntas/i }));
    expect(screen.getByText('Con duda: 1')).toBeInTheDocument();

    // Finish clears the draft and submits both restored answers
    await user.click(screen.getAllByRole('button', { name: /Siguiente/i })[0]);
    await user.click(screen.getAllByRole('button', { name: /^Finalizar$/i })[0]);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0].answers).toHaveLength(2);
    expect(onFinish.mock.calls[0][0].score).toBe(2);
    expect(onFinish.mock.calls[0][0].flaggedQuestionIds).toEqual(['q1']);
    expect(window.sessionStorage.length).toBe(0);
  });
});




describe('integrated practice navigation', () => {
  it('requires confirmation before leaving via the persistent shell', async () => {
    const onCancel = vi.fn();
    const onDismissExitRequest = vi.fn();
    const onFinish = vi.fn();
    const user = userEvent.setup();
    const props = {questions: sampleQuestions, mode: 'standard' as const, onCancel, onFinish, integrated: true, onDismissExitRequest};
    const screenView = render(<TestInterface {...props}/>);
    await user.click(screen.getByRole('button', {name:/Opción A1/i}));
    screenView.rerender(<TestInterface {...props} navigationExitRequested/>);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name:'Seguir en el test'}));
    expect(onDismissExitRequest).toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();
    screenView.rerender(<TestInterface {...props} navigationExitRequested={false}/>);
    expect(screen.queryByRole('button', {name:'Finalizar y evaluar'})).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', {name:'Salir',exact:true}));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', {name:'Salir sin guardar'})).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name:'Finalizar y ver resultados'}));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });
});


describe('Guided practice in the shared workspace',()=>{
  it('omits redundant coaching notices and keeps correction and the saved draft available',async()=>{
    const user=userEvent.setup();
    const context={userId:'gold-ui-student',curriculum:'gv_adm_c1_2026',sessionId:'gold-ui-session'};
    window.localStorage.removeItem('kuantia.gold-practice.v1:gold-ui-student:gold-ui-session');
    const props={questions:sampleQuestions.map((q,i)=>({...q,id:String(i+1)})),mode:'custom' as const,sessionTitle:'GOLD-LEARNING · Comprobación dirigida',goldGuided:true,goldAiEnabled:true,integrated:true,activityContext:context,onFinish:vi.fn(),onCancel:vi.fn(),onDismissExitRequest:vi.fn()};
    const view=render(<TestInterface {...props}/>);
    expect(screen.getByTestId('practice-session-title')).toHaveTextContent('Comprobación dirigida');
    expect(screen.getByTestId('practice-session-title')).not.toHaveTextContent('GOLD-LEARNING');
    expect(view.container.querySelector('.q-practice-inline')).not.toBeNull();
    expect(screen.queryByText(/Al terminar, tu profesor/)).not.toBeInTheDocument();
    const wrong=screen.getByRole('button',{name:/Opción B1/i});
    await waitFor(()=>expect(wrong).toBeEnabled());
    await user.click(wrong);
    expect(screen.getByText('✗ Incorrecto')).toBeInTheDocument();
    expect(screen.queryByText(/Podrás pedir un ejemplo práctico/)).not.toBeInTheDocument();
    view.rerender(<TestInterface {...props} navigationExitRequested/>);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button',{name:'Pausar y salir'}));
    expect(props.onCancel).toHaveBeenCalledOnce();expect(props.onFinish).not.toHaveBeenCalled();
    view.unmount();
    const resumed=render(<TestInterface {...props}/>);
    expect(screen.getByText('✗ Incorrecto')).toBeInTheDocument();
    resumed.unmount();window.localStorage.removeItem('kuantia.gold-practice.v1:gold-ui-student:gold-ui-session');
  });
});

describe('APRENDIZAJE-01 answer presentation', () => {
  const seed = Array.from({length: 100}, (_,i) => 'training-'+i).find(id =>
    presentOptions(sampleQuestions[0],id).findIndex(x=>x.option.id==='a')!==0 &&
    presentOptions(sampleQuestions[1],id).findIndex(x=>x.option.id==='b')!==1)!;
  const display = (q:Question) => presentOptions(q,seed);
  const position = (q:Question) => display(q).findIndex(x=>x.option.id===q.correctAnswer);

  it('uses sequential visible letters and both keyboard shortcuts while submitting canonical answer IDs', async () => {
    window.scrollTo=vi.fn();
    const onFinish=vi.fn();
    const user=userEvent.setup();
    const view=render(<TestInterface questions={sampleQuestions.slice(0,2)} mode="standard"
      answerOrderSeed={seed} onFinish={onFinish} onCancel={vi.fn()} localOnly/>);
    const assertPresentation=(q:Question)=>{
      const buttons=[...view.container.querySelectorAll('.q-answer-stack > button')];
      expect(buttons.map(b=>b.textContent?.replace(/\s+/g,''))).toEqual(display(q).map(x=>(x.label.toUpperCase()+x.option.text).replace(/\s+/g,'')));
    };
    assertPresentation(sampleQuestions[0]);
    fireEvent.keyDown(window,{key:display(sampleQuestions[0])[position(sampleQuestions[0])].label});
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();
    fireEvent.keyDown(window,{key:'ArrowRight'});
    assertPresentation(sampleQuestions[1]);
    fireEvent.keyDown(window,{key:String(position(sampleQuestions[1])+1)});
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();
    fireEvent.keyDown(window,{key:'ArrowLeft'});
    expect(screen.getByRole('group',{name:new RegExp(display(sampleQuestions[0])[position(sampleQuestions[0])].label.toUpperCase()+'[.] Opción A1.*Respuesta correcta')})).toBeInTheDocument();
    fireEvent.keyDown(window,{key:'ArrowRight'});
    await user.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:2,answerOrderSeed:seed,answers:[
      expect.objectContaining({questionId:'q1',selectedOption:'a',correctOption:'a',isCorrect:true}),
      expect.objectContaining({questionId:'q2',selectedOption:'b',correctOption:'b',isCorrect:true})
    ]}));
  });

  it('preserves the presentation and canonical answer when resuming an existing simulacro', async () => {
    window.sessionStorage.clear();
    const user=userEvent.setup();
    const onFinish=vi.fn();
    const questions=sampleQuestions.slice(0,2);
    const props={questions,mode:'simulacro' as const,answerOrderSeed:seed,localOnly:true,onFinish,onCancel:vi.fn()};
    const view=render(<TestInterface {...props}/>);
    fireEvent.keyDown(window,{key:String(position(questions[0])+1)});
    fireEvent.keyDown(window,{key:'ArrowRight'});
    fireEvent.keyDown(window,{key:display(questions[1])[position(questions[1])].label});
    view.unmount();
    const resumed=render(<TestInterface {...props} answerOrderSeed="different-seed"/>);
    expect(screen.getByText(questions[1].text)).toBeInTheDocument();
    expect([...resumed.container.querySelectorAll('.q-answer-stack > button')].map(b=>b.textContent?.replace(/\s+/g,'')))
      .toEqual(display(questions[1]).map(x=>(x.label.toUpperCase()+x.option.text).replace(/\s+/g,'')));
    expect(screen.getByRole('progressbar',{name:'Preguntas respondidas'})).toHaveAttribute('aria-valuenow','2');
    await user.click(screen.getAllByRole('button',{name:/^Finalizar$/i})[0]);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({score:2,answerOrderSeed:seed}));
  });

  it('renders persistent annotations on the canonical option even when its visible position moves', async () => {
    const question=sampleQuestions[0];
    const user=userEvent.setup();
    const view=render(<TestInterface questions={[question]} mode="standard" answerOrderSeed={seed} localOnly
      supportMode={{showMarks:true,showNotes:false}}
      studyData={{highlights:{q1_ans_0:[{id:'original-mark',startIndex:0,endIndex:6,type:'free',color:'yellow'}]},notes:{}}}
      onFinish={vi.fn()} onCancel={vi.fn()}/>);
    const answer=screen.getByRole('button',{name:/Opción A1/});
    expect(answer.querySelector('.border-yellow-500')).not.toBeNull();
    const marked=answer.querySelector('.border-yellow-500');
    expect(marked?.textContent).toBe('Opción');
    const another=screen.getByRole('button',{name:/Opción B1/});
    expect(another.querySelector('.border-yellow-500')).toBeNull();
    await user.click(answer);
    expect(screen.getByText('✓ Correcto')).toBeInTheDocument();
    expect(view.container.querySelector('.q-answer-stack .border-yellow-500')?.textContent).toBe('Opción');
  });
});

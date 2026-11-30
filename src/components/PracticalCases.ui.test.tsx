import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
const api = vi.hoisted(() => ({ getQuestionCase: vi.fn(), getCaseAssets: vi.fn(), startCaseQuestions: vi.fn(), getPracticalCases: vi.fn() }));
vi.mock('../lib/practicalCases', () => api);
const mission = vi.hoisted(() => vi.fn());
vi.mock('../lib/c1TrainingProgressApi', async importOriginal => ({ ...await importOriginal<typeof import('../lib/c1TrainingProgressApi')>(), loadC1MasteryMission: mission }));
import PracticalCaseContext from './PracticalCaseContext';
import PracticalCaseSelector from './PracticalCaseSelector';
import TestInterface from './TestInterface';
import TestSelection from './TestSelection';
import type { PracticalCase } from '../lib/practicalCases';
const case1: PracticalCase = {id:'c1',case_number:1,curriculum_key:'org',title:'OSANEBI',statement:'Enunciado original completo',source_title:'Original.pdf',source_pages:[102,103]};
const case2: PracticalCase = {...case1,id:'c2',case_number:2,title:'KIROLAK',statement:'Segundo enunciado'};
beforeEach(() => { vi.resetAllMocks(); api.getCaseAssets.mockResolvedValue([]); });
describe('practical cases UI', () => {
  it('keeps draft statement marks across questions, isolates cases, supports clearing and forgets them on exit', async () => {
    api.getQuestionCase.mockImplementation(async (id: string) => id === '5614' ? case2 : case1);
    const storageWrite = vi.spyOn(Storage.prototype, 'setItem');
    const { container, rerender, unmount } = render(<PracticalCaseContext questionId="5608" />);
    await screen.findByText(case1.statement);
    const highlight = async () => {
      const textNode = container.querySelector('.highlightable-text')!.firstChild!.firstChild;
      const selection = vi.spyOn(window, 'getSelection').mockReturnValue({
        isCollapsed: false, anchorNode: textNode, focusNode: textNode, anchorOffset: 0, focusOffset: 9,
        getRangeAt: () => ({ getBoundingClientRect: () => ({ top: 100, left: 100, width: 70, height: 20 }) }),
        removeAllRanges: vi.fn(),
      } as unknown as Selection);
      try {
        const btn = await waitFor(() => {
          fireEvent(document, new Event('selectionchange'));
          return screen.getByRole('button', { name: 'Borrador · Amarillo' });
        });
        fireEvent.click(btn);
      } finally {
        selection.mockRestore();
      }
    };
    await highlight();
    expect(container.querySelectorAll('.border-dashed')).toHaveLength(1);
    rerender(<PracticalCaseContext questionId="5609" />);
    await screen.findByRole('button', { name: 'Limpiar subrayado del enunciado' });
    expect(container.querySelectorAll('.border-dashed')).toHaveLength(1);
    rerender(<PracticalCaseContext questionId="5614" />);
    await screen.findByText(case2.statement);
    expect(container.querySelector('.border-dashed')).toBeNull();
    rerender(<PracticalCaseContext questionId="5608" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Limpiar subrayado del enunciado' }));
    expect(container.querySelector('.border-dashed')).toBeNull();
    await highlight();
    expect(container.querySelectorAll('.border-dashed')).toHaveLength(1);
    expect(storageWrite).not.toHaveBeenCalled();
    unmount();
    const next = render(<PracticalCaseContext questionId="5608" />);
    await screen.findByText(case1.statement);
    expect(next.container.querySelector('.border-dashed')).toBeNull();
    storageWrite.mockRestore();
  });
  it('leaves official questions available without a practical-case lookup, even with a numeric ID', () => {
    const question={id:'5608',number:460,text:'Pregunta oficial independiente',practiceSource:'official' as const,options:[{id:'a' as const,text:'Respuesta oficial'}],correctAnswer:'a' as const,explanation:'Explicación',syllabus:'specific' as const,category:'Ley',questionScope:'specific' as const};
    render(<TestInterface questions={[question]} mode="standard" onFinish={vi.fn()} onCancel={vi.fn()} activityContext={{userId:'learner',curriculum:'official',sessionId:'s2'}} />);
    expect(screen.getByRole('button',{name:/Respuesta oficial/})).toBeEnabled();
    expect(api.getQuestionCase).not.toHaveBeenCalled();
  });
  it('shows the mode only when the assigned curriculum has cases', async () => {
    api.getPracticalCases.mockResolvedValueOnce([case1]).mockResolvedValueOnce([]);
    const props={lawOptions:[],onStart:vi.fn(),onStartChallenge:vi.fn(),onStartLawTest:vi.fn(),onStartCustomTest:vi.fn(),onStartCustomPractice:vi.fn(),initialSyllabus:null,userId:'learner'};
    const {rerender}=render(<TestSelection {...props} curriculum="org" />);
    expect(await screen.findByRole('button',{name:'Casos prácticos'})).toBeInTheDocument();
    rerender(<TestSelection {...props} curriculum="other" />);
    await waitFor(()=>expect(screen.queryByRole('button',{name:'Casos prácticos'})).not.toBeInTheDocument());
  });
  it('keeps the C1 practical library visible when no cases have been published', async () => {
    api.getPracticalCases.mockResolvedValue([]);
    const props={lawOptions:[],onStart:vi.fn(),onStartChallenge:vi.fn(),onStartLawTest:vi.fn(),onStartCustomTest:vi.fn(),onStartCustomPractice:vi.fn(),initialSyllabus:null,userId:'learner'};
    render(<TestSelection {...props} curriculum="gv_adm_c1_2026" />);
    fireEvent.click(screen.getByRole('button',{name:'Casos prácticos'}));
    expect(await screen.findByText(/Todavía no hay casos publicados/)).toBeInTheDocument();
    expect(props.onStartChallenge).not.toHaveBeenCalled();
  });
  it('launches a mastery mission rather than another configurable test', async () => {
    api.getPracticalCases.mockResolvedValue([]);
    const question={id:'5608',number:1,text:'Pregunta de misión',options:[{id:'a',text:'A'}],correctAnswer:'a',explanation:'Fundamento',syllabus:'specific',category:'Tema 30',questionScope:'specific'};
    mission.mockResolvedValue({total:1,mastered:0,fresh:1,reinforce:0,waiting:0,due:0,batch:[question]});
    const props={lawOptions:[],onStart:vi.fn(),onStartChallenge:vi.fn(),onStartLawTest:vi.fn(),onStartCustomTest:vi.fn(),onStartCustomPractice:vi.fn(),initialSyllabus:null,userId:'learner'};
    render(<TestSelection {...props} curriculum="gv_adm_c1_2026" />);
    fireEvent.click(screen.getByRole('button',{name:'Desafío'}));
    expect(screen.getByRole('heading',{name:'Desafío C1'})).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button',{name:/Continuar desafío/}));
    expect(props.onStartChallenge).toHaveBeenCalledWith([question],'Desafío C1 · Dominio del banco');
    expect(props.onStartCustomPractice).not.toHaveBeenCalled();
    expect(screen.queryByRole('button',{name:'20 preguntas del programa'})).not.toBeInTheDocument();
  });
  it('opens C1 guided study without recording a scored session and reuses the practice engine on demand', async () => {
    const c={...case1,curriculum_key:'gv_adm_c1_2026',source_title:'Material propio',source_pages:[]};
    const question={id:'5608',number:1,text:'Pregunta de estudio',options:[{id:'a' as const,text:'Primera opción'},{id:'b' as const,text:'Segunda opción'}],correctAnswer:'a' as const,explanation:'Fundamento de estudio',syllabus:'specific' as const,category:'Tema 30',questionScope:'specific' as const};
    api.startCaseQuestions.mockResolvedValue([question]); api.getQuestionCase.mockResolvedValue(c);
    const onStart=vi.fn();
    render(<PracticalCaseSelector cases={[c]} curriculum="gv_adm_c1_2026" onStart={onStart} />);
    expect(screen.queryByText('Material propio')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Estudiar caso 1 OSANEBI'}));
    expect(await screen.findByText('Modo estudio · sin puntuación')).toBeInTheDocument();
    expect(await screen.findByText(c.statement)).toBeInTheDocument();
    expect(screen.getByText(/Fuente: Material propio/)).toBeInTheDocument();
    expect(screen.getByText(/Primera opción · Correcta/)).toBeInTheDocument();
    expect(onStart).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Practicar este caso'}));
    expect(onStart).toHaveBeenCalledWith([question],'Caso 1 · OSANEBI');
  });
    it.each(['standard','simulacro','custom'] as const)('requires context in the existing %s engine before allowing an answer', async mode => {
    let finish!: (c: PracticalCase) => void;
    api.getQuestionCase.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
    const question={id:'5608',number:460,text:'Pregunta dependiente',options:[{id:'a' as const,text:'Respuesta primera'},{id:'b' as const,text:'Respuesta segunda'}],correctAnswer:'a' as const,explanation:'Explicación',syllabus:'specific' as const,category:'Procesos',questionScope:'specific' as const};
    render(<TestInterface questions={[question]} mode={mode} onFinish={vi.fn()} onCancel={vi.fn()} activityContext={{userId:'learner',curriculum:'org',sessionId:'s1'}} />);
    expect(screen.getByRole('button',{name:/Respuesta primera/})).toBeDisabled();
    await act(async()=>{finish(case1);});
    expect(await screen.findByText('Enunciado original completo')).toBeInTheDocument();
    expect(screen.getByRole('button',{name:/Respuesta primera/})).toBeEnabled();
  });
  it('groups C1 cases by verified IDs, filters by subject and keeps source metadata off cards', async () => {
    const c1={...case1,id:'ba9dd8b0-c665-5261-811f-60cd753d41fb',curriculum_key:'gv_adm_c1_2026',title:'Gastos'};
    const c2={...case2,id:'56f8a424-062b-51c0-90f7-c0697c578f70',curriculum_key:'gv_adm_c1_2026',title:'Empleo'};
    const other={...c1,id:'unknown',case_number:99,title:'Caso nuevo'};
    render(<PracticalCaseSelector cases={[c1,c2,other]} curriculum="gv_adm_c1_2026" onStart={vi.fn()}/>);
    expect(screen.getByRole('region',{name:'Gestión presupuestaria'})).toHaveTextContent('Gastos');
    expect(screen.getByRole('region',{name:'Empleo público'})).toHaveTextContent('Empleo');
    expect(screen.getByRole('region',{name:'Otros casos'})).toHaveTextContent('Caso nuevo');
    expect(screen.queryByText(/Original.pdf/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox',{name:'Filtrar por materia'}),{target:{value:'empleo'}});
    expect(screen.queryByRole('region',{name:'Gestión presupuestaria'})).not.toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Practicar caso 2 Empleo'})).toBeEnabled();
    fireEvent.change(screen.getByRole('combobox',{name:'Filtrar por materia'}),{target:{value:'all'}});
    expect(screen.getByRole('region',{name:'Gestión presupuestaria'})).toBeInTheDocument();
  });
  it('starts one case or all cases through the supplied existing engine callback', async () => {
    const onStart=vi.fn(); api.startCaseQuestions.mockResolvedValue([{id:'5608'}]);
    render(<PracticalCaseSelector cases={[case1,case2]} curriculum="org" onStart={onStart} />);
    fireEvent.click(screen.getByRole('button',{name:/Todos los casos/}));
    await waitFor(()=>expect(onStart).toHaveBeenCalledWith([{id:'5608'}],'Todos los casos prácticos'));
    fireEvent.click(screen.getByRole('button',{name:/Caso 1 OSANEBI/}));
    await waitFor(()=>expect(api.startCaseQuestions).toHaveBeenLastCalledWith('org',[case1]));
  });
  it('replaces the context at a case boundary and removes it for unrelated questions', async () => {
    api.getQuestionCase.mockResolvedValueOnce(case1).mockResolvedValueOnce(case2).mockResolvedValueOnce(null);
    const {rerender}=render(<PracticalCaseContext questionId="5608" />);
    expect(await screen.findByText('Enunciado original completo')).toBeInTheDocument();
    rerender(<PracticalCaseContext questionId="5614" />);
    expect(await screen.findByText('Segundo enunciado')).toBeInTheDocument();
    expect(screen.queryByText('Enunciado original completo')).not.toBeInTheDocument();
    rerender(<PracticalCaseContext questionId="other" />);
    await waitFor(()=>expect(screen.queryByRole('region',{name:'Enunciado del caso práctico'})).not.toBeInTheDocument());
  });
  it('ignores a stale context response after moving to another question', async () => {
    let finish!: (c: PracticalCase) => void;
    api.getQuestionCase.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;})).mockResolvedValueOnce(case2);
    const {rerender}=render(<PracticalCaseContext questionId="5608" />);
    rerender(<PracticalCaseContext questionId="5614" />);
    expect(await screen.findByText('Segundo enunciado')).toBeInTheDocument();
    finish(case1);
    await waitFor(()=>expect(screen.queryByText('Enunciado original completo')).not.toBeInTheDocument());
  });
  it('keeps answers blocked until original assets load and supports retry after errors', async () => {
    api.getQuestionCase.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(case1);
    const ready=vi.fn();
    render(<PracticalCaseContext questionId="5608" onStatusChange={ready} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido comprobar');
    expect(ready).not.toHaveBeenCalledWith('5608',true);
    fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
    await screen.findByText('Enunciado original completo');
    expect(ready).toHaveBeenLastCalledWith('5608',true);
  });
});

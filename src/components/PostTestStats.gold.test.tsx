import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import PostTestStats from './PostTestStats';
import type {FinishedTestPayload,Question} from '../types';

vi.mock('./GoldAiMistakeReview',()=>({default:({mistakes}:{mistakes:{question:Question}[]})=><section aria-label="GOLD AI errores">{mistakes.map(m=><p key={m.question.id}>Ayuda GOLD AI para {m.question.id}</p>)}</section>}));
vi.mock('../hooks/useStudyAnnotations',()=>({useStudyAnnotations:()=>({highlightsMap:{},notesMap:{},addHighlight:vi.fn(),removeHighlight:vi.fn()})}));
const questions:Question[]=Array.from({length:3},(_,i)=>({id:String(i+1),number:i+1,text:'Pregunta del bloque '+(i+1),options:[{id:'a',text:'Respuesta correcta'},{id:'b',text:'Respuesta incorrecta'}],correctAnswer:'a',explanation:'Explicación del bloque',syllabus:'specific',category:'Tema '+(i+1),questionScope:'specific'}));
const payload=(allCorrect=false):FinishedTestPayload=>({score:allCorrect?3:1,flaggedQuestionIds:['1'],answers:questions.slice(0,allCorrect?3:2).map((q,i)=>({questionId:q.id,selectedOption:allCorrect||i===0?'a':'b',correctOption:'a',isCorrect:allCorrect||i===0,answeredAt:'2026-12-05T10:00:00Z',responseTimeMs:1000,timeToFirstSelectionMs:500,changedAnswer:false}))} as FinishedTestPayload);
function setup(allCorrect=false,ai=false){
 const next=vi.fn(),home=vi.fn(),stats=vi.fn(),restart=vi.fn(),start=vi.fn();
 const view=render(<PostTestStats payload={payload(allCorrect)} questions={questions} mode="custom" curriculum="gv_adm_c1_2026" goldAiEnabled={ai} userId="learner" goldAiSessionId="saved-session" goldContinuation={<section aria-label="Continuación del profesor"><button onClick={next}>Continuar aprendiendo</button></section>} onGoHome={home} onGoBack={vi.fn()} onOpenStats={stats} onOpenSettings={vi.fn()} onRestart={restart} onStartNextSession={start}/>);
 return {...view,next,home,stats,restart,start};
}
afterEach(cleanup);
describe('GOLD block completion menu',()=>{
 it('puts the protected continuation first and keeps conventional metrics and settings collapsed',()=>{
  const {container,next,restart,start}=setup();
  const button=screen.getByRole('button',{name:'Continuar aprendiendo'}),details=container.querySelector('details')!;
  expect(details).not.toHaveAttribute('open');
  expect(details.querySelector('summary')).toHaveTextContent('Ver resultado del bloque');
  expect(button.compareDocumentPosition(details)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByRole('button',{name:'Volver a test'})).toBeNull();
  expect(screen.getByRole('button',{name:/Configurar/}).closest('details')).toBe(details);
  fireEvent.click(button);expect(next).toHaveBeenCalledOnce();expect(restart).not.toHaveBeenCalled();expect(start).not.toHaveBeenCalled();
 });
 it('reviews errors, unanswered and flagged questions without leaving GOLD or launching another test',()=>{
  const {home,next,restart,start}=setup();
  fireEvent.click(screen.getByRole('button',{name:'Revisar respuestas'}));
  expect(screen.getByText('Pregunta del bloque 2')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab',{name:'En blanco (1)'}));
  expect(screen.getByText('Pregunta del bloque 3')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab',{name:'Con duda (1)'}));
  expect(screen.getByText('Pregunta del bloque 1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Ver explicación'}));
  expect(screen.getByText('Explicación del bloque')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Cerrar revisión'}));
  expect(screen.queryByRole('heading',{name:'Revisión de preguntas'})).toBeNull();
  for(const callback of [home,next,restart,start])expect(callback).not.toHaveBeenCalled();
 });
 it('makes AI help visible before the itinerary without opening the review',()=>{
  setup(false,true);
  const ai=screen.getByRole('region',{name:'GOLD AI errores'});
  const journey=screen.getByRole('region',{name:'Continuación del profesor'});
  expect(ai.compareDocumentPosition(journey)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText('Ayuda GOLD AI para 2')).toBeInTheDocument();
  expect(screen.queryByText('Ayuda GOLD AI para 1')).toBeNull();
  expect(screen.queryByText('Ayuda GOLD AI para 3')).toBeNull();
  expect(screen.queryByRole('heading',{name:'Revisión de preguntas'})).toBeNull();
 });
 it('does not present GOLD AI for an all-correct session',()=>{
  setup(true,true);expect(screen.queryByRole('region',{name:'GOLD AI errores'})).toBeNull();
 });
 it('can review correct answers too and returns to GOLD using the existing navigation',()=>{
  const {home,stats}=setup(true);
  fireEvent.click(screen.getByRole('button',{name:'Revisar respuestas'}));
  expect(screen.getByText('Pregunta del bloque 1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Volver a GOLD-LEARNING'}));
  expect(home).toHaveBeenCalledOnce();expect(stats).not.toHaveBeenCalled();
 });
 it('preserves access to statistics inside the result detail',()=>{
  const {container,stats,next}=setup();
  fireEvent.click(container.querySelector('summary')!);
  expect(container.querySelector('details')).toHaveAttribute('open');
  fireEvent.click(screen.getByRole('button',{name:'Ver mis estadísticas'}));
  expect(stats).toHaveBeenCalledOnce();expect(next).not.toHaveBeenCalled();
 });
});

import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import PostTestStats from './PostTestStats';
import type {FinishedTestPayload,PracticeMode,Question} from '../types';

const {call,permission}=vi.hoisted(()=>({call:vi.fn(),permission:vi.fn()}));
vi.mock('../lib/goldAiTutorApi',()=>({callGoldAi:call,checkGoldAiPermission:permission,checkGoldAiAccess:permission,isGoldAiBankQuestion:(id:string)=>/^[1-9]\d{0,14}$/.test(id)}));
vi.mock('../hooks/useStudyAnnotations',()=>({useStudyAnnotations:()=>({highlightsMap:{},notesMap:{},addHighlight:vi.fn(),removeHighlight:vi.fn()})}));
const questions:Question[]=Array.from({length:3},(_,i)=>({id:String(i+1),number:i+1,text:'Pregunta del bloque '+(i+1),options:[{id:'a',text:'Respuesta correcta'},{id:'b',text:'Respuesta incorrecta'}],correctAnswer:'a',explanation:'Explicación del bloque',syllabus:'specific',category:'Tema '+(i+1),questionScope:'specific'}));
const payload=(allCorrect=false):FinishedTestPayload=>({score:allCorrect?3:1,flaggedQuestionIds:['1'],answers:questions.slice(0,allCorrect?3:2).map((q,i)=>({questionId:q.id,selectedOption:allCorrect||i===0?'a':'b',correctOption:'a',isCorrect:allCorrect||i===0,answeredAt:'2026-12-05T10:00:00Z',responseTimeMs:1000,timeToFirstSelectionMs:500,changedAnswer:false}))} as FinishedTestPayload);
function setup(allCorrect=false,ai=false,options:{payload?:FinishedTestPayload;mode?:PracticeMode;syncing?:boolean;withoutJourney?:boolean}={}){
 const next=vi.fn(),home=vi.fn(),stats=vi.fn(),restart=vi.fn(),start=vi.fn();
 const view=render(<PostTestStats payload={options.payload??payload(allCorrect)} questions={questions} mode={options.mode??"custom"} syncingSession={options.syncing} curriculum="gv_adm_c1_2026" goldAiEnabled={ai} userId="learner" goldAiSessionId="saved-session" goldContinuation={options.withoutJourney?undefined:<section aria-label="Continuación del profesor"><button onClick={next}>Continuar aprendiendo</button></section>} onGoHome={home} onGoBack={vi.fn()} onOpenStats={stats} onOpenSettings={vi.fn()} onRestart={restart} onStartNextSession={start}/>);
 return {...view,next,home,stats,restart,start};
}
beforeEach(()=>{call.mockReset();call.mockResolvedValue({status:'available'});permission.mockReset();permission.mockResolvedValue(true);});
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
 it('opens a single integrated question review before the itinerary and probes only the current error',async()=>{
  setup(false,true);
  const tutor=await screen.findByRole('region',{name:'Preparador GOLD AI'});
  const review=screen.getByRole('region',{name:'Revisión de preguntas'});
  const journey=screen.getByRole('region',{name:'Continuación del profesor'});
  expect(review.compareDocumentPosition(journey)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(review).getByText('Pregunta del bloque 2')).toBeInTheDocument();
  expect(review.contains(tutor)).toBe(true);
  expect(screen.getAllByText('Pregunta del bloque 2')).toHaveLength(1);
  expect(screen.queryByLabelText('Elige un error')).toBeNull();
  expect(call.mock.calls.map(c=>c[1])).toEqual([{action:'probe',sessionId:'saved-session',questionId:'2'}]);
  fireEvent.click(screen.getByRole('tab',{name:'En blanco (1)'}));
  expect(screen.getByText('Pregunta del bloque 3')).toBeInTheDocument();
  expect(screen.queryByRole('region',{name:'Preparador GOLD AI'})).toBeNull();
  fireEvent.click(screen.getByRole('tab',{name:'Con duda (1)'}));
  expect(screen.getByText('Pregunta del bloque 1')).toBeInTheDocument();
  expect(screen.queryByRole('region',{name:'Preparador GOLD AI'})).toBeNull();
  expect(call).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button',{name:'Cerrar revisión'}));
  expect(screen.queryByRole('region',{name:'Revisión de preguntas'})).toBeNull();
 });
 it('changes the practical help together with normal question navigation without paying for a probe',async()=>{
  const twoWrong=payload(false);
  twoWrong.answers=twoWrong.answers.map(a=>({...a,selectedOption:'b',isCorrect:false}));
  twoWrong.score=0;
  setup(false,true,{payload:twoWrong,withoutJourney:true});
  await screen.findByRole('button',{name:'Explícamelo de otra manera'});
  expect(screen.getByText('Pregunta del bloque 1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Siguiente'}));
  await screen.findByRole('button',{name:'Explícamelo de otra manera'});
  expect(screen.getByText('Pregunta del bloque 2')).toBeInTheDocument();
  expect(screen.queryByText('Pregunta del bloque 1')).toBeNull();
  expect(call.mock.calls.map(c=>c[1])).toEqual([{action:'probe',sessionId:'saved-session',questionId:'1'},{action:'probe',sessionId:'saved-session',questionId:'2'}]);
 });
 it('keeps the tutor hidden without individual permission',async()=>{
  permission.mockResolvedValue(false);setup(false,true);
  await waitFor(()=>expect(permission).toHaveBeenCalledWith('learner'));
  fireEvent.click(screen.getByRole('button',{name:'Revisar respuestas'}));
  expect(screen.queryByRole('region',{name:'Preparador GOLD AI'})).toBeNull();
  expect(call).not.toHaveBeenCalled();
 });
 it('waits for saved session before asking for availability',async()=>{
  setup(false,true,{syncing:true});
  await screen.findByText(/Guardando tus respuestas/);
  expect(call).not.toHaveBeenCalled();
 });
 it('does not present GOLD AI for an all-correct session or a simulation',()=>{
  const v=setup(true,true);expect(screen.queryByRole('region',{name:'Preparador GOLD AI'})).toBeNull();v.unmount();
  setup(false,true,{mode:'simulacro'});
  expect(screen.queryByRole('region',{name:'Preparador GOLD AI'})).toBeNull();expect(call).not.toHaveBeenCalled();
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

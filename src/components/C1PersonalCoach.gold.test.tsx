import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import C1PersonalCoach from './C1PersonalCoach';
import type {CoachTodayPlan} from '../lib/c1PersonalCoach';
import type {GoldCoachPlan} from '../lib/goldCoachPlan';
import type {Question} from '../types';
const {normal,pilot,access}=vi.hoisted(()=>({normal:vi.fn(),pilot:vi.fn(),access:vi.fn()}));
vi.mock('../lib/c1TrainingProgressApi',()=>({loadC1PersonalCoach:normal}));
vi.mock('../lib/goldCoachApi',()=>({loadGoldPersonalCoach:pilot,checkGoldPilotAccess:access}));
vi.mock('../lib/practicalCases',()=>({startCaseQuestions:vi.fn()}));
const q=(id:string):Question=>({id,number:null,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const ordinary:CoachTodayPlan={kind:'practice',title:'Entrenador habitual',description:'Sesión habitual',theory:[q('1')],case:null,caseQuestionCount:0,study:null,todayCount:0,budget:20,estimatedMinutes:1,practicalUnavailable:false};
const gold:GoldCoachPlan={...ordinary,title:'Aprendizaje dirigido',theory:[q('2')],gold:{eligible:2,families:2,reasons:{repair:1,confirm:0,discover:0,retention:0},manual:{topicNumber:11,anchor:'T11-E01-R001',versionId:'v1'}}};
const studyGold:GoldCoachPlan={...gold,kind:'study',title:'Repasa antes de practicar',description:'Revisa el apartado recomendado',study:{topicNumber:11,anchor:'T11-E01-R001'},todayCount:2,gold:{...gold.gold,intervention:{key:'episode-1',family:'GF-T11-TEST',questionId:'2',failures:2,lastErrorAt:1,manual:gold.gold.manual!}}};
afterEach(()=>{cleanup();vi.resetAllMocks();sessionStorage.clear();});
function setup(allowed=true){access.mockResolvedValue(allowed);normal.mockResolvedValue(ordinary);pilot.mockResolvedValue(gold);const start=vi.fn(),study=vi.fn();render(<C1PersonalCoach userId="test-user" minutes={20} onMinutes={vi.fn()} disabled={false} examNear={false} onStart={start} onStudy={study}/>);return {start,study};}
async function toggle(){fireEvent.click(await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'}));}
describe('FF-04 protected coach flow',()=>{
 it('labels the study intervention explicitly and opens the recommended anchor',async()=>{
  const {start,study}=setup();pilot.mockResolvedValue(studyGold);
  await screen.findByText('Entrenador habitual');await toggle();
  fireEvent.click(await screen.findByRole('button',{name:'Estudiar apartado recomendado'}));
  await waitFor(()=>expect(study).toHaveBeenCalledWith(11,'T11-E01-R001'));
  expect(start).not.toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:'Continuar entrenando'})).toBeNull();
 });
 it('allows practice after review or deferral using the exact episode and fresh authorization',async()=>{
  const {start,study}=setup();
  pilot.mockImplementation(async (_id:string,_minutes:number,deferred?:ReadonlySet<string>)=>deferred?.has('episode-1')?gold:studyGold);
  await screen.findByText('Entrenador habitual');await toggle();
  fireEvent.click(await screen.findByRole('button',{name:'Practicar ahora'}));
  await waitFor(()=>expect(start).toHaveBeenCalledWith([q('2')],'GOLD-LEARNING · Aprendizaje dirigido'));
  expect(pilot).toHaveBeenLastCalledWith('test-user',20,new Set(['episode-1']));
  expect(study).not.toHaveBeenCalled();
 });
 it('does not silently skip a newly selected study intervention',async()=>{
  const {start,study}=setup();pilot.mockResolvedValue(studyGold);
  await screen.findByText('Entrenador habitual');await toggle();await screen.findByText('Repasa antes de practicar');
  const next={...studyGold,gold:{...studyGold.gold,intervention:{...studyGold.gold.intervention!,key:'episode-2'}}};
  pilot.mockResolvedValue(next);
  fireEvent.click(screen.getByRole('button',{name:'Practicar ahora'}));
  await waitFor(()=>expect(pilot).toHaveBeenCalledTimes(2));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Practicar ahora'})).toBeEnabled());
  expect(start).not.toHaveBeenCalled();expect(study).not.toHaveBeenCalled();
 });
 it('does not invent a practice session when no eligible questions are due',async()=>{
  setup();pilot.mockResolvedValue({...studyGold,theory:[]});
  await screen.findByText('Entrenador habitual');await toggle();
  await screen.findByRole('button',{name:'Estudiar apartado recomendado'});
  expect(screen.queryByRole('button',{name:'Practicar ahora'})).toBeNull();
  expect(screen.getByText(/No hay preguntas pendientes disponibles/)).toBeInTheDocument();
 });
 it('hides the experimental switch and ignores stale local preference without server authorization',async()=>{
  sessionStorage.setItem('kuantia.gold-learning.pilot:test-user','1');
  setup(false);await screen.findByText('Entrenador habitual');
  await waitFor(()=>expect(access).toHaveBeenCalledWith('test-user'));
  expect(screen.queryByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeNull();
  expect(pilot).not.toHaveBeenCalled();
 });
 it('does not launch a previously loaded plan after revocation',async()=>{
  const {start}=setup();await screen.findByText('Entrenador habitual');await toggle();
  await screen.findByText('Aprendizaje dirigido');
  pilot.mockRejectedValue(Error('Acceso GOLD-LEARNING no autorizado.'));
  fireEvent.click(screen.getByRole('button',{name:'Empezar'}));
  await screen.findByRole('alert');expect(start).not.toHaveBeenCalled();
 });
 it('refreshes access on focus and removes the pilot switch when revoked',async()=>{
  setup();await screen.findByText('Entrenador habitual');await toggle();await screen.findByText('Aprendizaje dirigido');
  access.mockResolvedValue(false);fireEvent(window,new Event('focus'));
  await waitFor(()=>expect(screen.queryByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeNull());
  await screen.findByText('Entrenador habitual');
 });
 it('defaults to normal, switches explicitly, and launches existing test callback',async()=>{
  const {start}=setup();await screen.findByText('Entrenador habitual');expect(pilot).not.toHaveBeenCalled();
  await toggle();await screen.findByText('Aprendizaje dirigido');
  fireEvent.click(screen.getByRole('button',{name:'Empezar'}));
  await waitFor(()=>expect(start).toHaveBeenCalledWith([q('2')],'GOLD-LEARNING · Aprendizaje dirigido'));
  expect(pilot).toHaveBeenCalledTimes(2);
 });
 it('opens the current published manual via existing reader callback and can switch back',async()=>{
  const {study}=setup();await screen.findByText('Entrenador habitual');await toggle();
  fireEvent.click(await screen.findByRole('button',{name:/Repasar en el manual/}));
  await waitFor(()=>expect(study).toHaveBeenCalledWith(11,'T11-E01-R001'));
  await waitFor(()=>expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(false));
  await toggle();await screen.findByText('Entrenador habitual');
 });
 it('does not silently fall back on pilot error',async()=>{
  const {start}=setup();await screen.findByText('Entrenador habitual');const normalCalls=normal.mock.calls.length;pilot.mockRejectedValue(Error('unavailable'));
  await toggle();await screen.findByRole('alert');expect(start).not.toHaveBeenCalled();
  expect(normal.mock.calls.length).toBe(normalCalls);expect(screen.queryByRole('button',{name:'Empezar'})).toBeNull();
 });
});

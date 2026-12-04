import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import C1PersonalCoach from './C1PersonalCoach';
import type {CoachTodayPlan} from '../lib/c1PersonalCoach';
import type {GoldCoachPlan} from '../lib/goldCoachPlan';
import type {GoldJourney,GoldLaunch} from '../lib/goldJourneyApi';
import type {Question} from '../types';
import type {ReactNode} from 'react';
const m=vi.hoisted(()=>({normal:vi.fn(),access:vi.fn(),load:vi.fn(),begin:vi.fn(),launch:vi.fn(),manual:vi.fn(),get:vi.fn(),review:vi.fn(),advance:vi.fn()}));
vi.mock('../lib/c1TrainingProgressApi',()=>({loadC1PersonalCoach:m.normal}));
vi.mock('../lib/goldCoachApi',()=>({checkGoldPilotAccess:m.access}));
vi.mock('../lib/practicalCases',()=>({startCaseQuestions:vi.fn()}));
vi.mock('../lib/goldJourneyApi',()=>({
 readGoldChoice:(id:string)=>(sessionStorage.getItem('kuantia.gold-learning.pilot:'+id)??localStorage.getItem('kuantia.gold-learning.pilot:'+id))==='1',
 saveGoldChoice:(id:string,v:boolean)=>{sessionStorage.setItem('kuantia.gold-learning.pilot:'+id,v?'1':'0');localStorage.setItem('kuantia.gold-learning.pilot:'+id,v?'1':'0');},
 loadGuidedGoldCoach:m.load,beginGoldJourney:m.begin,launchGoldJourney:m.launch,verifyGoldManual:m.manual,getGoldJourney:m.get,reviewGoldJourney:m.review,advanceGoldJourney:m.advance,
 journeyManual:()=>null,sameGoldManual:()=>false
}));
const q=(id:string):Question=>({id,number:null,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const ordinary:CoachTodayPlan={kind:'practice',title:'Entrenador habitual',description:'Sesión habitual',theory:[q('1')],case:null,caseQuestionCount:0,study:null,todayCount:0,budget:20,estimatedMinutes:1,practicalUnavailable:false};
const gold:GoldCoachPlan={...ordinary,title:'Aprendizaje dirigido',theory:[q('2')],gold:{eligible:2,families:2,reasons:{repair:1,confirm:0,discover:0,retention:0},manual:{topicNumber:11,anchor:'T11-E01-R001',versionId:'v1'}}};
const studyGold:GoldCoachPlan={...gold,kind:'study',title:'Repasa antes de practicar',study:{topicNumber:11,anchor:'T11-E01-R001'},gold:{...gold.gold,intervention:{key:'episode-1',family:'GF-T11-TEST',questionId:'2',failures:2,lastErrorAt:1,manual:gold.gold.manual!}}};
const j:GoldJourney={id:'journey-1',kind:'mixed',phase:'ready',focus_question_id:null,family:null,topic_number:null,manual_version_id:null,manual_anchor:null,question_ids:[2],round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};
const launch:GoldLaunch={journeyId:j.id,sessionId:'session-1',startedAt:'2026-12-04T10:00:00Z',questions:[q('2')],title:'GOLD-LEARNING · Aprendizaje dirigido'};
beforeEach(()=>{m.normal.mockResolvedValue(ordinary);m.access.mockResolvedValue(true);m.load.mockResolvedValue({journey:null,plan:gold});m.begin.mockResolvedValue(j);m.launch.mockResolvedValue({journey:{...j,phase:'practicing',session_id:launch.sessionId},launch});m.manual.mockResolvedValue(gold.gold.manual);});
afterEach(()=>{cleanup();vi.resetAllMocks();sessionStorage.clear();localStorage.clear();});
function setup(children?:ReactNode){const start=vi.fn(),study=vi.fn(),guided=vi.fn();render(<C1PersonalCoach userId="test-user" minutes={20} onMinutes={vi.fn()} disabled={false} examNear={false} onStart={start} onGoldStart={guided} onStudy={study}>{children}</C1PersonalCoach>);return {start,study,guided};}
async function toggle(){fireEvent.click(await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'}));}
describe('FF-04 guided protected coach',()=>{
 it('makes the guided itinerary the primary experience and collapses ordinary tests until explicitly opened',async()=>{
  setup(<div>Tests convencionales</div>);await screen.findByText('Entrenador habitual');expect(screen.getByText('Tests convencionales')).toBeInTheDocument();
  await toggle();await screen.findByRole('list',{name:'Fases de tu itinerario'});expect(screen.queryByText('Tests convencionales')).toBeNull();
  const other=screen.getByRole('button',{name:/Otros modos de práctica/});expect(other).toHaveAttribute('aria-expanded','false');
  fireEvent.click(other);expect(screen.getByText('Tests convencionales')).toBeInTheDocument();expect(other).toHaveAttribute('aria-expanded','true');
  fireEvent.click(other);expect(screen.queryByText('Tests convencionales')).toBeNull();await toggle();expect(await screen.findByText('Tests convencionales')).toBeInTheDocument();
 });
 it('presents the actual objective and upcoming phases without claiming it is already saved',async()=>{
  m.load.mockResolvedValue({journey:null,plan:{...studyGold,gold:{...studyGold.gold,objectiveLabel:'Derechos fundamentales'}}});setup();await toggle();
  expect(await screen.findByRole('heading',{name:'Derechos fundamentales'})).toBeInTheDocument();expect(screen.getByText(/Propuesta · se guardará/)).toBeInTheDocument();
  expect(screen.getByRole('listitem',{current:'step'})).toHaveTextContent('Estudio dirigido');expect(m.begin).not.toHaveBeenCalled();
 });
 it('hides the experimental switch and ignores persisted preference without authorization',async()=>{
  localStorage.setItem('kuantia.gold-learning.pilot:test-user','1');m.access.mockResolvedValue(false);setup();
  await screen.findByText('Entrenador habitual');await waitFor(()=>expect(m.access).toHaveBeenCalledWith('test-user'));
  expect(screen.queryByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeNull();expect(m.load).not.toHaveBeenCalled();
 });
 it('defaults to normal and launches only the server-issued session after explicit opt-in',async()=>{
  const {start,guided}=setup();await screen.findByText('Entrenador habitual');expect(m.load).not.toHaveBeenCalled();
  await toggle();fireEvent.click(await screen.findByRole('button',{name:'Comenzar aprendizaje'}));
  await waitFor(()=>expect(guided).toHaveBeenCalledWith(launch));expect(start).not.toHaveBeenCalled();
  expect(m.load).toHaveBeenCalledTimes(2);expect(m.begin).toHaveBeenCalledWith('test-user',gold);
 });
 it('persists the selected study before opening its exact anchor',async()=>{
  m.load.mockResolvedValue({journey:null,plan:studyGold});m.begin.mockResolvedValue({...j,kind:'focus',phase:'reading'});
  const {study,guided}=setup();await toggle();fireEvent.click(await screen.findByRole('button',{name:'Estudiar apartado recomendado'}));
  await waitFor(()=>expect(study).toHaveBeenCalledWith(11,'T11-E01-R001'));expect(m.begin).toHaveBeenCalledWith('test-user',studyGold);expect(guided).not.toHaveBeenCalled();
 });
 it('does not silently skip a newly selected intervention',async()=>{
  m.load.mockResolvedValue({journey:null,plan:studyGold});const {guided,study}=setup();await toggle();await screen.findByText('Repasa antes de practicar');
  m.load.mockResolvedValue({journey:null,plan:{...studyGold,gold:{...studyGold.gold,intervention:{...studyGold.gold.intervention!,key:'episode-2'}}}});
  fireEvent.click(screen.getByRole('button',{name:'Estudiar apartado recomendado'}));
  await waitFor(()=>expect(m.load).toHaveBeenCalledTimes(2));expect(m.begin).not.toHaveBeenCalled();expect(guided).not.toHaveBeenCalled();expect(study).not.toHaveBeenCalled();
 });
 it('does not launch if authorization is revoked after rendering',async()=>{
  const {guided}=setup();await toggle();await screen.findByText('Aprendizaje dirigido');m.load.mockRejectedValue(Error('Acceso denegado'));
  fireEvent.click(screen.getByRole('button',{name:'Comenzar aprendizaje'}));await screen.findByRole('alert');expect(guided).not.toHaveBeenCalled();
 });
 it('refreshes permission on focus and removes the guided UI after revocation',async()=>{
  setup();await toggle();await screen.findByText('Aprendizaje dirigido');m.access.mockResolvedValue(false);fireEvent(window,new Event('focus'));
  await waitFor(()=>expect(screen.queryByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeNull());await screen.findByText('Entrenador habitual');
 });
 it('does not silently fall back to ordinary questions on guided error',async()=>{
  setup();await screen.findByText('Entrenador habitual');const calls=m.normal.mock.calls.length;m.load.mockRejectedValue(Error('unavailable'));
  await toggle();await screen.findByRole('alert');expect(m.normal.mock.calls.length).toBe(calls);expect(m.begin).not.toHaveBeenCalled();
 });
 it('restores a pending server-issued session after closing the application',async()=>{
  localStorage.setItem('kuantia.gold-learning.pilot:test-user','1');const pending={...j,phase:'practicing' as const,session_id:launch.sessionId};
  m.load.mockResolvedValue({journey:pending,plan:null});const {guided}=setup();
  fireEvent.click(await screen.findByRole('button',{name:'Continuar práctica'}));await waitFor(()=>expect(guided).toHaveBeenCalledWith(launch));
  expect(m.begin).not.toHaveBeenCalled();expect(m.launch).toHaveBeenCalledWith('test-user',pending);
 });
 it('can return to the ordinary coach without modifying the saved itinerary',async()=>{
  setup();await toggle();await screen.findByText('Aprendizaje dirigido');await toggle();await screen.findByText('Entrenador habitual');expect(m.advance).not.toHaveBeenCalled();
 });
});

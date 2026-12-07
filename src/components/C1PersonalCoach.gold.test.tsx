import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import C1PersonalCoach from './C1PersonalCoach';
import type {CoachTodayPlan} from '../lib/c1PersonalCoach';
import {buildGoldCoachPlan,type GoldCoachPlan,type GoldEligible} from '../lib/goldCoachPlan';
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
const planningNow=Date.parse('2026-12-05T10:00:00Z');
const dailyGold=(now=planningNow,minutes=20)=>{
 const metadata:GoldEligible[]=Array.from({length:34},(_,i)=>({id:String(i+2),family:'GF-T'+String(i+1).padStart(2,'0')+'-NEW',topicNumber:i+1,versionId:'v1',manualAnchor:'T'+String(i+1).padStart(2,'0')+'-E01-R001',historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false}));
 return buildGoldCoachPlan(metadata.map(item=>q(item.id)),metadata,[],minutes,now);
};
beforeEach(()=>{m.normal.mockResolvedValue(ordinary);m.access.mockResolvedValue(true);m.load.mockResolvedValue({journey:null,plan:gold});m.begin.mockResolvedValue(j);m.launch.mockResolvedValue({journey:{...j,phase:'practicing',session_id:launch.sessionId},launch});m.manual.mockResolvedValue(gold.gold.manual);});
afterEach(()=>{cleanup();vi.resetAllMocks();sessionStorage.clear();localStorage.clear();});
function setup(children?:ReactNode,disabled=false){const start=vi.fn(),study=vi.fn(),guided=vi.fn(),onMinutes=vi.fn();render(<C1PersonalCoach userId="test-user" minutes={20} onMinutes={onMinutes} disabled={disabled} examNear={false} onStart={start} onGoldStart={guided} onStudy={study}>{children}</C1PersonalCoach>);return {start,study,guided,onMinutes};}
async function toggle(){fireEvent.click(await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'}));}
describe('FF-04 guided protected coach',()=>{
 it('exposes an authorized GOLD shortcut without hiding ordinary tests or loading a second coach',async()=>{
  sessionStorage.setItem('kuantia.gold-learning.pilot:test-user','1');const open=vi.fn();
  const view=render(<C1PersonalCoach userId="test-user" minutes={20} disabled={false} examNear={false} onStart={vi.fn()} onStudy={vi.fn()} onGoldOpen={open} integratedGold goldAllowed><div>Tests convencionales</div></C1PersonalCoach>);
  await screen.findByText('Entrenador habitual');
  expect(screen.getByText('Tests convencionales')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Continuar aprendizaje'}));expect(open).toHaveBeenCalledOnce();
  expect(screen.queryByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeNull();expect(m.load).not.toHaveBeenCalled();
  view.rerender(<C1PersonalCoach userId="test-user" minutes={20} disabled={false} examNear={false} onStart={vi.fn()} onStudy={vi.fn()} onGoldOpen={open} integratedGold goldAllowed={false}><div>Tests convencionales</div></C1PersonalCoach>);
  expect(screen.queryByRole('button',{name:'Continuar aprendizaje'})).toBeNull();expect(screen.getByText('Tests convencionales')).toBeInTheDocument();
 });
 it('makes the guided itinerary the primary experience and collapses ordinary tests until explicitly opened',async()=>{
  setup(<div>Tests convencionales</div>);await screen.findByText('Entrenador habitual');expect(screen.getByText('Tests convencionales')).toBeInTheDocument();
  await toggle();await screen.findByRole('button',{name:'Empezar'});expect(screen.queryByText('Tests convencionales')).toBeNull();
  const other=screen.getByRole('button',{name:/Otros modos de práctica/});expect(other).toHaveAttribute('aria-expanded','false');
  fireEvent.click(other);expect(screen.getByText('Tests convencionales')).toBeInTheDocument();expect(other).toHaveAttribute('aria-expanded','true');
  fireEvent.click(other);expect(screen.queryByText('Tests convencionales')).toBeNull();await toggle();expect(await screen.findByText('Tests convencionales')).toBeInTheDocument();
 });
 it('keeps the mode control inside the same daily-session surface in both modes',async()=>{
  setup();await screen.findByText('Entrenador habitual');
  const standard=screen.getByRole('region',{name:'Tu sesión de hoy'});
  expect(within(standard).getByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).not.toBeChecked();
  await toggle();
  await screen.findByRole('button',{name:'Empezar'});
  const guided=screen.getByRole('region',{name:'Tu sesión de hoy'});
  expect(within(guided).getByRole('heading',{name:'Tu sesión de hoy'})).toBeInTheDocument();
  expect(within(guided).getByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeChecked();
  expect(guided).toHaveClass('q-daily-plan');
 });
 it('renders the visual switch in both modes and preserves keyboard focus and the saved choice',async()=>{
   setup();await screen.findByText('Entrenador habitual');
   const off=await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'});
   expect(off).toHaveClass('q-coach-switch-input');
   expect(off.nextElementSibling).toHaveClass('q-coach-switch-track');
   expect(off.nextElementSibling?.firstElementChild).toHaveClass('q-coach-switch-thumb');
   expect(off).not.toBeChecked();
   off.focus();fireEvent.click(off);
   const on=await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'});
   expect(on).toBeChecked();expect(on).toHaveFocus();
   expect(localStorage.getItem('kuantia.gold-learning.pilot:test-user')).toBe('1');
   fireEvent.click(on);
   const restored=await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'});
   expect(restored).not.toBeChecked();expect(restored).toHaveFocus();
   expect(localStorage.getItem('kuantia.gold-learning.pilot:test-user')).toBe('0');
 });
 it('keeps the visual switch disabled when the coach is locked',async()=>{
   setup(undefined,true);
   const control=await screen.findByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'});
   expect(control).toBeDisabled();expect(control).not.toBeChecked();
   expect(control.nextElementSibling).toHaveClass('q-coach-switch-track');
 });
 it('presents the actual objective and upcoming phases without claiming it is already saved',async()=>{
  m.load.mockResolvedValue({journey:null,plan:{...studyGold,gold:{...studyGold.gold,objectiveLabel:'Derechos fundamentales'}}});setup();await toggle();
  expect(await screen.findByRole('heading',{name:'Derechos fundamentales'})).toBeInTheDocument();expect(screen.queryByRole('list',{name:'Fases de tu itinerario'})).toBeNull();
  expect(screen.getByRole('button',{name:'Empezar lectura'})).toBeInTheDocument();expect(m.begin).not.toHaveBeenCalled();
 });
 it('hides the experimental switch and ignores persisted preference without authorization',async()=>{
  localStorage.setItem('kuantia.gold-learning.pilot:test-user','1');m.access.mockResolvedValue(false);setup();
  await screen.findByText('Entrenador habitual');await waitFor(()=>expect(m.access).toHaveBeenCalledWith('test-user'));
  expect(screen.queryByRole('checkbox',{name:'Activar GOLD-LEARNING experimental'})).toBeNull();expect(m.load).not.toHaveBeenCalled();
 });
 it('defaults to normal and launches only the server-issued session after explicit opt-in',async()=>{
  const {start,guided}=setup();await screen.findByText('Entrenador habitual');expect(m.load).not.toHaveBeenCalled();
  await toggle();fireEvent.click(await screen.findByRole('button',{name:'Empezar'}));
  await waitFor(()=>expect(guided).toHaveBeenCalledWith(launch));expect(start).not.toHaveBeenCalled();
  expect(m.load).toHaveBeenCalledTimes(2);expect(m.begin).toHaveBeenCalledWith('test-user',gold);
 });
 it('persists the selected study before opening its exact anchor',async()=>{
  m.load.mockResolvedValue({journey:null,plan:studyGold});m.begin.mockResolvedValue({...j,kind:'focus',phase:'reading'});
  const {study,guided}=setup();await toggle();fireEvent.click(await screen.findByRole('button',{name:'Empezar lectura'}));
  await waitFor(()=>expect(study).toHaveBeenCalledWith(11,'T11-E01-R001'));expect(m.begin).toHaveBeenCalledWith('test-user',studyGold);expect(guided).not.toHaveBeenCalled();
 });
 it('opens the exact last-topic target through the authorized journey and describes the expanded scope',async()=>{
  const manual={topicNumber:34,anchor:'T34-E02-R073',versionId:'manual-34'};
  const plan={...studyGold,study:{topicNumber:34,anchor:manual.anchor},gold:{...studyGold.gold,manual,
   intervention:{...studyGold.gold.intervention!,family:'GF-T34-TEST',manual}}};
  m.load.mockResolvedValue({journey:null,plan});m.begin.mockResolvedValue({...j,kind:'focus',phase:'reading'});m.manual.mockResolvedValue(manual);
  const {study,guided}=setup();await toggle();
  expect(await screen.findByText('Modo piloto · Temas 1–34 · Material disponible.')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button',{name:'Empezar lectura'}));
  await waitFor(()=>expect(study).toHaveBeenCalledWith(34,'T34-E02-R073'));
  expect(m.begin).toHaveBeenCalledWith('test-user',plan);expect(guided).not.toHaveBeenCalled();
 });
 it('does not silently skip a newly selected intervention',async()=>{
  m.load.mockResolvedValue({journey:null,plan:studyGold});const {guided,study}=setup();await toggle();await screen.findByRole('button',{name:'Empezar lectura'});
  m.load.mockResolvedValue({journey:null,plan:{...studyGold,gold:{...studyGold.gold,intervention:{...studyGold.gold.intervention!,key:'episode-2'}}}});
  fireEvent.click(screen.getByRole('button',{name:'Empezar lectura'}));
  await waitFor(()=>expect(m.load).toHaveBeenCalledTimes(2));expect(m.begin).not.toHaveBeenCalled();expect(guided).not.toHaveBeenCalled();expect(study).not.toHaveBeenCalled();
 });
 it('renders the real daily proposal accessibly and sends only its current block when it is accepted',async()=>{
  const plan=dailyGold(),block=plan.gold.planner!.blocks[0];
  m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});
  const {guided}=setup();await toggle();
  const summary=await screen.findByRole('region',{name:'Tu progreso de aprendizaje'});
  expect(within(summary).getByRole('heading',{name:'Tu recorrido'})).toBeInTheDocument();
  expect(within(summary).queryByRole('list',{name:'Reparto del tiempo'})).toBeNull();
  expect(summary.closest('details')).not.toHaveAttribute('open');
  expect(within(summary).queryByRole('button')).toBeNull();
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Empezar'}));
  await waitFor(()=>expect(guided).toHaveBeenCalledWith(launch));
  expect(m.begin).toHaveBeenCalledWith('test-user',plan);
  expect(m.begin.mock.calls[0][1].theory.map((item:Question)=>item.id)).toEqual(block.questionIds);
  expect(block.questionIds.length).toBeLessThan(plan.gold.planner!.blocks.flatMap(b=>b.questionIds).length);
 });
 it('shows a recalculated daily proposal before starting when the study day changed during preflight',async()=>{
  const original=dailyGold(),tomorrow=dailyGold(planningNow+86400000);
  m.load.mockResolvedValue({journey:null,plan:original,dailyPlan:original.gold.planner});
  const {guided,study}=setup();await toggle();
  const begin=await screen.findByRole('button',{name:'Empezar'});
  m.load.mockResolvedValue({journey:null,plan:tomorrow,dailyPlan:tomorrow.gold.planner});
  fireEvent.click(begin);
  await waitFor(()=>expect(m.load).toHaveBeenCalledTimes(2));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Empezar'})).toBeEnabled());
  expect(m.begin).not.toHaveBeenCalled();expect(guided).not.toHaveBeenCalled();expect(study).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Empezar'}));
  await waitFor(()=>expect(m.begin).toHaveBeenCalledWith('test-user',tomorrow));
  expect(m.begin).toHaveBeenCalledTimes(1);
 });
 it('does not launch if authorization is revoked after rendering',async()=>{
  const {guided}=setup();await toggle();await screen.findByText('Tu próxima práctica');m.load.mockRejectedValue(Error('Acceso denegado'));
  fireEvent.click(screen.getByRole('button',{name:'Empezar'}));await screen.findByRole('alert');expect(guided).not.toHaveBeenCalled();
 });
 it('refreshes permission on focus and removes the guided UI after revocation',async()=>{
  setup();await toggle();await screen.findByText('Tu próxima práctica');m.access.mockResolvedValue(false);fireEvent(window,new Event('focus'));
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
 it('keeps the active daily overview visible while resuming the saved session',async()=>{
  localStorage.setItem('kuantia.gold-learning.pilot:test-user','1');
  const pending={...j,phase:'practicing' as const,session_id:launch.sessionId},dailyPlan=dailyGold().gold.planner;
  m.load.mockResolvedValue({journey:pending,plan:null,dailyPlan});
  const {guided}=setup();
  const summary=await screen.findByRole('region',{name:'Tu progreso de aprendizaje'});
  expect(within(summary).getByText(/Tu actividad sigue guardada/)).toBeInTheDocument();
  expect(within(summary).queryByText(/^Siguiente:/)).toBeNull();
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Continuar práctica'}));
  await waitFor(()=>expect(guided).toHaveBeenCalledWith(launch));
  expect(screen.getByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(m.begin).not.toHaveBeenCalled();
 });
 it('keeps the daily goal separate from the conventional trainer when switching between modes',async()=>{
  m.load.mockImplementation(async(_userId:string,minutes:number)=>{
   const plan=dailyGold(planningNow,minutes);return {journey:null,plan,dailyPlan:plan.gold.planner};
  });
  const {onMinutes}=setup();
  expect(await screen.findByRole('combobox',{name:'Tiempo por sesión'})).toHaveValue('20');
  await toggle();
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox',{name:'Tiempo del plan diario'}),{target:{value:'10'}});
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(m.load).toHaveBeenLastCalledWith('test-user',10,expect.any(Object));expect(onMinutes).not.toHaveBeenCalled();
  await toggle();
  expect(await screen.findByRole('combobox',{name:'Tiempo por sesión'})).toHaveValue('20');
  await toggle();
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(m.load).toHaveBeenLastCalledWith('test-user',10,expect.any(Object));expect(onMinutes).not.toHaveBeenCalled();
  expect(m.begin).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
 });
 it('can return to the ordinary coach without modifying the saved itinerary',async()=>{
  setup();await toggle();await screen.findByText('Tu próxima práctica');await toggle();await screen.findByText('Entrenador habitual');expect(m.advance).not.toHaveBeenCalled();
 });
});

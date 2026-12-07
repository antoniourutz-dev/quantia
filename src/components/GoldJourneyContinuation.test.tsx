import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import GoldPilotCoach from './GoldPilotCoach';
import {GoldLearningContinuity} from '../lib/goldLearningContinuity';
import {buildGoldCoachPlan,type GoldEligible} from '../lib/goldCoachPlan';
import {buildGoldGuidedRoutePlan} from '../lib/goldGuidedRoute';
import type {Question} from '../types';
import type {GoldJourney,GoldLaunch} from '../lib/goldJourneyApi';
const m=vi.hoisted(()=>({get:vi.fn(),load:vi.fn(),review:vi.fn(),verify:vi.fn(),launch:vi.fn(),advance:vi.fn(),begin:vi.fn(),retry:vi.fn()}));
const manual={topicNumber:11,versionId:'v1',anchor:'T11-E01-R001'};
vi.mock('../lib/goldJourneyApi',()=>({
 getGoldJourney:m.get,loadGuidedGoldCoach:m.load,beginGoldJourney:m.begin,verifyGoldManual:m.verify,verifyGoldRouteManual:m.verify,reviewGoldJourney:m.review,launchGoldJourney:m.launch,advanceGoldJourney:m.advance,
 journeyManual:(j:GoldJourney)=>j.kind==='focus'?{topicNumber:j.topic_number,versionId:j.manual_version_id,anchor:j.manual_anchor}:null,
 sameGoldManual:(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
}));
vi.mock('../lib/quantia/sessionStatsApi',()=>({retryPendingPracticeSessionsInCloud:m.retry}));
vi.mock('../lib/goldTeachingApi',()=>({loadGoldTeachingSupport:vi.fn()}));
const reading:GoldJourney={id:'j1',kind:'focus',phase:'reading',focus_question_id:2,family:'GF-T11-TEST',topic_number:11,manual_version_id:'v1',manual_anchor:manual.anchor,question_ids:[2,3],round:1,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};
const practicing:GoldJourney={...reading,phase:'practicing',session_id:'s1',launched_at:'2026-12-04T10:00:00Z'};
const feedback:GoldJourney={...practicing,phase:'feedback',correct_count:1,answered_count:2,revisit_after:'2026-12-05T10:00:00Z'};
const launch:GoldLaunch={journeyId:'j1',sessionId:'s1',startedAt:practicing.launched_at!,questions:[],title:'GOLD-LEARNING · Comprobación dirigida'};
const state=(journey:GoldJourney|null)=>({journey,deferred_focus_ids:[]});
const planned=(minutes:number,done=0)=>{
 const metadata:GoldEligible[]=Array.from({length:16+done},(_,i)=>({id:String(i+10),family:'GF-T11-F'+i,topicNumber:11,versionId:'v1',manualAnchor:manual.anchor,historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false}));
 const questions:Question[]=metadata.map(({id})=>({id,number:null,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
 const at='2026-12-05T10:00:00Z';
 const activity=metadata.slice(0,done).map((x,i)=>({questionId:x.id,sessionId:'done-'+i,answeredAt:at,isCorrect:true}));
 return buildGoldCoachPlan(questions,metadata,activity,minutes,Date.parse(at));
};
beforeEach(()=>{localStorage.clear();sessionStorage.clear();m.get.mockResolvedValue(state(reading));m.verify.mockResolvedValue(manual);m.review.mockResolvedValue({...reading,phase:'ready'});m.launch.mockResolvedValue({journey:practicing,launch});m.advance.mockResolvedValue(state({...reading,id:'j2',round:2}));m.retry.mockResolvedValue({synced:1,pending:0});});
afterEach(()=>{cleanup();vi.resetAllMocks();localStorage.clear();sessionStorage.clear();});
function props(){return {userId:'u1',minutes:20 as const,disabled:false,onGoldStart:vi.fn(),onStudy:vi.fn(),onReturn:vi.fn()};}
function guided(deferred=false){
 const metadata:GoldEligible[]=[10,11].map(id=>({id:String(id),family:'F1',topicNumber:11,versionId:'v1',manualAnchor:manual.anchor,historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false}));
 const questions:Question[]=metadata.map(q=>({id:q.id,number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
 const now=Date.parse('2026-12-05T10:00:00Z'),base=buildGoldCoachPlan(questions,metadata,[],20,now);
 const result=buildGoldGuidedRoutePlan(base,questions,metadata,[],now,deferred?new Set(['10']):new Set());
 result.gold.planner!.estimatedCompletedMinutes=100;return result;
}
describe('Ordered guided route UI',()=>{
 it('continues directly to another block of an already reviewed section after a perfect result',async()=>{
  const p=props(),continuity=new GoldLearningContinuity(),next={...reading,id:'j2'};
  m.get.mockResolvedValue(state({...feedback,correct_count:2,reviewed_at:'2026-12-04T10:00:00Z'}));
  m.advance.mockResolvedValue(state(null));
  m.load.mockResolvedValue({journey:null,plan:guided()});
  m.begin.mockResolvedValue(next);
  m.review.mockResolvedValue({...next,phase:'ready'});
  m.launch.mockResolvedValue({journey:{...next,phase:'practicing',session_id:'s2'},launch:{...launch,journeyId:'j2',sessionId:'s2'}});
  render(<GoldPilotCoach {...p} continuous continuity={continuity} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Continuar aprendiendo'}));
  await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith({...launch,journeyId:'j2',sessionId:'s2'}));
  expect(m.review).toHaveBeenCalledWith('u1','j2',false);
  expect(p.onStudy).not.toHaveBeenCalled();expect(p.onReturn).not.toHaveBeenCalled();
 });
 it('continues directly to a new section after a confirmed block and does not skip its reading',async()=>{
  const p=props(),target={...manual,anchor:'T11-E01-R002'},next={...reading,id:'j2',manual_anchor:target.anchor};
  m.get.mockResolvedValue(state({...feedback,correct_count:2,reviewed_at:'2026-12-04T10:00:00Z'}));
  m.advance.mockResolvedValue(state(null));m.load.mockResolvedValue({journey:null,plan:guided()});
  m.begin.mockResolvedValue(next);m.verify.mockResolvedValue(target);
  render(<GoldPilotCoach {...p} continuous surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Continuar aprendiendo'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,target.anchor,'v1'));
  expect(m.review).not.toHaveBeenCalled();expect(p.onReturn).not.toHaveBeenCalled();
 });
 it('opens the exact published reading directly for a repair, without returning to the dashboard',async()=>{
  const p=props();m.get.mockResolvedValue(state(feedback));m.advance.mockResolvedValue(state({...reading,id:'j2',round:2}));
  render(<GoldPilotCoach {...p} continuous surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Reforzar este conocimiento'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,manual.anchor,'v1'));
  expect(p.onReturn).not.toHaveBeenCalled();expect(m.review).not.toHaveBeenCalled();
 });
 it('keeps main progress compact even when the last activity is awaiting continuation',async()=>{
  const plan=guided();m.load.mockResolvedValue({journey:feedback,plan:null,dailyPlan:plan.gold.planner});
  render(<GoldPilotCoach {...props()}/>);await screen.findByRole('button',{name:'Reforzar este conocimiento'});
  expect(screen.queryByText(/aciertos confirmados/)).toBeNull();expect(screen.getByRole('region',{name:'Tu progreso de aprendizaje'}).querySelectorAll('dt')).toHaveLength(2);
 });
 it('opens the saved manual first even after the daily goal, then requires explicit reading confirmation before practice',async()=>{
  const plan=guided(),p=props();m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});m.begin.mockResolvedValue(reading);
  const view=render(<GoldPilotCoach {...p}/>);
  fireEvent.click(await screen.findByRole('button',{name:'Estudiar este apartado'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,manual.anchor));expect(m.begin).toHaveBeenCalledWith('u1',plan);expect(p.onGoldStart).not.toHaveBeenCalled();
  view.rerender(<GoldPilotCoach {...p} surface="manual" manual={manual}/>);
  fireEvent.click(await screen.findByRole('button',{name:/He revisado el apartado/}));
  await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));expect(m.review).toHaveBeenCalledWith('u1','j1',true);
 });
 it('keeps reading available for a deferred section without creating a test or changing topic',async()=>{
  const plan=guided(true),p=props();m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});
  render(<GoldPilotCoach {...p}/>);fireEvent.click(await screen.findByRole('button',{name:'Seguir estudiando este apartado'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,manual.anchor));expect(m.begin).not.toHaveBeenCalled();expect(m.launch).not.toHaveBeenCalled();expect(m.verify).toHaveBeenCalledWith('u1',plan.gold.manual);
 });
});
describe('Gold guided continuation',()=>{
 it('reserves the result area when a different saved session requires safe itinerary recovery',async()=>{
  m.get.mockResolvedValue(state({...feedback,session_id:'newer-session'}));
  render(<GoldPilotCoach {...props()} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  await screen.findByRole('button',{name:'Volver a mi aprendizaje'});
  expect(screen.getByTestId('gold-result-layout')).toHaveClass('min-h-[22rem]');
  expect(screen.queryByRole('button',{name:'Continuar aprendiendo'})).toBeNull();
  expect(m.advance).not.toHaveBeenCalled();
 });
 it('keeps results in the reserved layout while saving and validating, without presenting the old practicing snapshot',async()=>{
  const p=props(),continuity=new GoldLearningContinuity();continuity.remember(practicing);
  let resolve!:(value:ReturnType<typeof state>)=>void;
  m.get.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  const view=render(<GoldPilotCoach {...p} disabled surface="results" expectedJourneyId="j1" expectedSessionId="s1" continuity={continuity}/>);
  expect(screen.getByText('Guardando respuestas…')).toHaveAttribute('role','status');
  const layout=screen.getByTestId('gold-result-layout');expect(layout).toHaveClass('gold-result-layout');
  expect(screen.queryByRole('button',{name:'Continuar práctica'})).toBeNull();
  view.rerender(<GoldPilotCoach {...p} surface="results" expectedJourneyId="j1" expectedSessionId="s1" continuity={continuity}/>);
  expect(screen.getByText('Preparando tu itinerario…')).toBeInTheDocument();expect(layout).toHaveClass('gold-result-layout');
  expect(screen.queryByRole('button',{name:'Continuar práctica'})).toBeNull();
  resolve(state(feedback));await screen.findByRole('button',{name:'Reforzar este conocimiento'});
  expect(screen.getByTestId('gold-result-layout')).toBe(layout);expect(layout).toHaveClass('gold-result-layout');
 });
 it('keeps the proposal on screen while the saved reading destination is being prepared',async()=>{
  const plan=guided(),p=props(),continuity=new GoldLearningContinuity();
  m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});m.begin.mockResolvedValue(reading);
  let release!:()=>void;const pending=new Promise<void>(r=>{release=r;});
  render(<GoldPilotCoach {...p} continuity={continuity} prepareSurface={()=>pending}/>);
  const button=await screen.findByRole('button',{name:'Estudiar este apartado'});fireEvent.click(button);
  expect(button).toHaveAttribute('aria-busy','true');expect(button).toHaveTextContent('Preparando…');
  expect(screen.getByText('Preparando el siguiente paso…')).toHaveAttribute('role','status');
  await waitFor(()=>expect(m.begin).toHaveBeenCalledOnce());
  expect(button).toBeDisabled();expect(screen.queryByText('Repasa antes de practicar')).toBeNull();
  expect(continuity.snapshot()?.phase).toBe('reading');expect(p.onStudy).not.toHaveBeenCalled();
  release();await waitFor(()=>expect(p.onStudy).toHaveBeenCalledOnce());
 });
 it('keeps confirmed results on screen instead of showing the mismatched-session fallback during a transition to reading',async()=>{
  m.get.mockResolvedValue(state(feedback));const p=props(),continuity=new GoldLearningContinuity();
  let release!:()=>void;const pending=new Promise<void>(r=>{release=r;});
  render(<GoldPilotCoach {...p} surface="results" expectedJourneyId="j1" expectedSessionId="s1" continuity={continuity} prepareSurface={surface=>surface==='manual'?pending:Promise.resolve()}/>);
  const button=await screen.findByRole('button',{name:'Reforzar este conocimiento'});fireEvent.click(button);
  await waitFor(()=>expect(m.advance).toHaveBeenCalledOnce());
  expect(button).toBeDisabled();expect(screen.queryByText(/recuperar la recomendación actual/)).toBeNull();
  expect(button).toHaveAttribute('aria-busy','true');expect(button).toHaveTextContent('Preparando…');
  expect(p.onStudy).not.toHaveBeenCalled();expect(continuity.snapshot()?.phase).toBe('reading');
  release();await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,manual.anchor));expect(p.onReturn).not.toHaveBeenCalled();
 });
 it('leaves the reading bar stable until the issued practice and its destination are ready',async()=>{
  const p=props(),continuity=new GoldLearningContinuity();let release!:()=>void;
  const pending=new Promise<void>(r=>{release=r;});
  render(<GoldPilotCoach {...p} surface="manual" manual={manual} continuity={continuity} prepareSurface={()=>pending}/>);
  const button=await screen.findByRole('button',{name:/He revisado el apartado/});fireEvent.click(button);
  await waitFor(()=>expect(m.launch).toHaveBeenCalled());
  expect(button).toHaveAttribute('aria-busy','true');expect(button).toHaveTextContent('Preparando…');
  expect(screen.getByText('Lectura guiada')).toBeInTheDocument();expect(screen.queryByRole('button',{name:'Continuar práctica'})).toBeNull();
  expect(p.onGoldStart).not.toHaveBeenCalled();release();await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));
 });
 it('renders the compact itinerary immediately from a same-shell snapshot but requires a fresh server response before acting',async()=>{
  const continuity=new GoldLearningContinuity();continuity.remember(reading);
  let resolve!: (value:ReturnType<typeof state>)=>void;
  m.get.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  render(<GoldPilotCoach {...props()} surface="manual" manual={manual} continuity={continuity}/>);
  const button=screen.getByRole('button',{name:/He revisado el apartado/});
  expect(button).toBeDisabled();fireEvent.click(button);expect(m.review).not.toHaveBeenCalled();
  resolve(state(reading));await waitFor(()=>expect(button).toBeEnabled());
 });
 it('does not navigate to practice before the destination is prepared',async()=>{
  const p=props();let release!:()=>void;
  const continuity=new GoldLearningContinuity();
  const pending=new Promise<void>(r=>{release=r;});
  const load=vi.fn(()=>pending);
  const prepare=vi.fn((surface:Parameters<GoldLearningContinuity['prepare']>[0])=>continuity.prepare(surface,load));
  render(<GoldPilotCoach {...p} surface="manual" manual={manual} continuity={continuity} prepareSurface={prepare}/>);
  fireEvent.click(await screen.findByRole('button',{name:/He revisado el apartado/}));
  await waitFor(()=>expect(m.launch).toHaveBeenCalled());expect(p.onGoldStart).not.toHaveBeenCalled();
  // Both speculative and explicit calls share the real controller promise.
  release();await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));expect(load).toHaveBeenCalledTimes(1);
 });

 it('opens the same protected test directly from the matching manual after explicit reading confirmation',async()=>{
  const p=props();render(<GoldPilotCoach {...p} surface="manual" manual={manual}/>);
  fireEvent.click(await screen.findByRole('button',{name:/He revisado el apartado/}));
  await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));expect(m.review).toHaveBeenCalledWith('u1','j1',true);expect(m.verify).toHaveBeenCalled();
 });
 it('keeps only a compact reading bar and does not repeat the five-phase itinerary',async()=>{
  const locate=vi.fn(()=>true);render(<GoldPilotCoach {...props()} surface="manual" manual={{...manual,onLocate:locate}}/>);
  expect(await screen.findByTestId('gold-reader-bar')).toBeInTheDocument();expect(screen.queryByRole('list',{name:'Fases de tu itinerario'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Ir al apartado'}));expect(locate).toHaveBeenCalled();expect(m.review).not.toHaveBeenCalled();
  expect(screen.queryByRole('region',{name:'Tu progreso de aprendizaje'})).toBeNull();
 });
 it('enables a verified saved practice before the optional daily overview resolves',async()=>{
  const p=props(),plan=guided();
  let resolve!: (value:{journey:typeof practicing;plan:null;dailyPlan:typeof plan.gold.planner})=>void;
  m.load.mockImplementation((_user:string,_minutes:number,options:{onSavedJourney:(j:typeof practicing)=>void})=>{
    options.onSavedJourney(practicing);
    return new Promise(r=>{resolve=r;});
  });
  render(<GoldPilotCoach {...p} surface="coach"/>);
  const button=await screen.findByRole('button',{name:'Continuar práctica'});
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));
  expect(m.begin).not.toHaveBeenCalled();
  resolve({journey:practicing,plan:null,dailyPlan:plan.gold.planner});
 });
 it('continues a saved session without creating a replacement when its optional daily overview is unavailable',async()=>{
  m.load.mockResolvedValue({journey:practicing,plan:null});
  const p=props();render(<GoldPilotCoach {...p} surface="coach"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Continuar práctica'}));
  await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));
  expect(m.launch).toHaveBeenCalledWith('u1',practicing);expect(m.begin).not.toHaveBeenCalled();
  expect(screen.queryByRole('region',{name:'Tu progreso de aprendizaje'})).toBeNull();
 });
 it('replaces the daily proposal after a budget change and blocks the old proposal while reloading',async()=>{
  const initial=planned(20),longer=planned(30),p={...props(),onMinutes:vi.fn()};
  m.load.mockResolvedValue({journey:null,plan:initial,dailyPlan:initial.gold.planner});
  render(<GoldPilotCoach {...p} surface="coach"/>);
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  let resolve!:(model:{journey:null;plan:ReturnType<typeof planned>;dailyPlan:ReturnType<typeof planned>['gold']['planner']})=>void;
  m.load.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
  fireEvent.change(screen.getByRole('combobox',{name:'Tiempo del plan diario'}),{target:{value:'30'}});
  expect(screen.queryByRole('region',{name:'Tu progreso de aprendizaje'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Comenzar bloque'})).toBeNull();
  await waitFor(()=>expect(m.load).toHaveBeenLastCalledWith('u1',30,expect.any(Object)));
  resolve({journey:null,plan:longer,dailyPlan:longer.gold.planner});
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(m.begin).not.toHaveBeenCalled();expect(p.onGoldStart).not.toHaveBeenCalled();
  expect(p.onMinutes).not.toHaveBeenCalled();
 });
 it('restores a selected ten-minute goal after remount and isolates it from another account and the ordinary session duration',async()=>{
  m.load.mockImplementation(async(_userId:string,minutes:number)=>{
   const plan=planned(minutes);return {journey:null,plan,dailyPlan:plan.gold.planner};
  });
  const p={...props(),onMinutes:vi.fn()},first=render(<GoldPilotCoach {...p} surface="coach"/>);
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox',{name:'Tiempo del plan diario'}),{target:{value:'10'}});
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(m.load).toHaveBeenLastCalledWith('u1',10,expect.any(Object));
  expect(screen.getByText('Objetivo guardado en este navegador.')).toBeInTheDocument();
  first.unmount();
  const second=render(<GoldPilotCoach {...p} minutes={20} surface="coach"/>);
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toHaveValue('10');
  expect(m.load).toHaveBeenLastCalledWith('u1',10,expect.any(Object));
  second.rerender(<GoldPilotCoach {...p} userId="u2" minutes={20} surface="coach"/>);
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toHaveValue('20');
  expect(m.load).toHaveBeenLastCalledWith('u2',20,expect.any(Object));
  second.rerender(<GoldPilotCoach {...p} userId="u1" minutes={20} surface="coach"/>);
  expect(await screen.findByRole('region',{name:'Tu progreso de aprendizaje'})).toBeInTheDocument();
  expect(m.load).toHaveBeenLastCalledWith('u1',10,expect.any(Object));
  expect(p.onMinutes).not.toHaveBeenCalled();
  expect(m.begin).not.toHaveBeenCalled();expect(m.review).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
 });
 it('does not record reading if the target is missing from the rendered document',async()=>{
  render(<GoldPilotCoach {...props()} surface="manual" manual={{...manual,hasRenderedTarget:()=>false}}/>);
  fireEvent.click(await screen.findByRole('button',{name:/He revisado el apartado/}));await screen.findByRole('alert');expect(m.review).not.toHaveBeenCalled();
 });
 it('does not claim the manual was read when opened or deliberately deferred',async()=>{
  const p=props();render(<GoldPilotCoach {...p} surface="manual" manual={manual}/>);
  await screen.findByText(/Lectura guiada/);expect(m.review).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Aplazar lectura y practicar'}));await waitFor(()=>expect(m.review).toHaveBeenCalledWith('u1','j1',false));
 });
 it('never shows the continuation on another manual or version',async()=>{
  render(<GoldPilotCoach {...props()} surface="manual" manual={{...manual,versionId:'v2'}}/>);
  await waitFor(()=>expect(m.get).toHaveBeenCalled());expect(screen.queryByRole('button',{name:/He revisado/})).toBeNull();expect(m.review).not.toHaveBeenCalled();
 });
 it('does not advance while answers are syncing or not yet confirmed',async()=>{
  m.get.mockResolvedValue(state(practicing));const p=props();
  const {rerender}=render(<GoldPilotCoach {...p} surface="results" disabled expectedJourneyId="j1" expectedSessionId="s1"/>);
  expect(screen.getByText('Guardando respuestas…')).toBeInTheDocument();expect(m.get).not.toHaveBeenCalled();
  rerender(<GoldPilotCoach {...p} surface="results" expectedJourneyId="j1" expectedSessionId="s1" syncFailed/>);
  fireEvent.click(await screen.findByRole('button',{name:'Reintentar sincronización'}));
  await waitFor(()=>expect(m.retry).toHaveBeenCalledWith('u1'));expect(m.advance).not.toHaveBeenCalled();expect(p.onGoldStart).not.toHaveBeenCalled();
 });
 it('uses confirmed results to recommend a second intervention and opens the correct manual',async()=>{
  m.get.mockResolvedValue(state(feedback));const p=props();render(<GoldPilotCoach {...p} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  expect(await screen.findByText('1/2 aciertos confirmados')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Reforzar este conocimiento'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,manual.anchor));expect(m.advance).toHaveBeenCalledWith('u1','j1');
 });
 it('advances to the next objective without claiming mastery',async()=>{
  m.get.mockResolvedValue(state({...feedback,correct_count:2}));m.advance.mockResolvedValue(state(null));const p=props();
  render(<GoldPilotCoach {...p} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  expect(await screen.findByText(/no una certificación de dominio/)).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Continuar aprendiendo'}));
  await waitFor(()=>expect(p.onReturn).toHaveBeenCalledTimes(1));
 });
 it('reports the original family separately from complementary section questions',async()=>{
  m.get.mockResolvedValue(state({...feedback,focus_question_ids:[2],evidence:[{question_id:'2',correct:false},{question_id:'3',correct:true}]}));
  render(<GoldPilotCoach {...props()} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  expect(await screen.findByText('Conocimiento objetivo:')).toBeInTheDocument();
  expect(screen.getByText('Conocimiento objetivo:').parentElement).toHaveTextContent('0/1 aciertos');
  expect(screen.getByText('Otros conocimientos del apartado:').parentElement).toHaveTextContent('1/1 aciertos');
  expect(screen.getByText(/no demuestran por sí solas/)).toBeInTheDocument();
 });
 it('does not present a complementary error as a failure of the original target',async()=>{
  m.get.mockResolvedValue(state({...feedback,focus_question_ids:[2],evidence:[{question_id:'2',correct:true},{question_id:'3',correct:false}]}));
  render(<GoldPilotCoach {...props()} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  expect(await screen.findByText(/Has acertado las preguntas asignadas del conocimiento objetivo/)).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Reforzar el apartado'})).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Reforzar este conocimiento'})).toBeNull();
 });
 it('never advances another session from stale results',async()=>{
  m.get.mockResolvedValue(state(feedback));render(<GoldPilotCoach {...props()} surface="results" expectedJourneyId="j1" expectedSessionId="stale"/>);
  await screen.findByRole('button',{name:'Volver a mi aprendizaje'});expect(screen.queryByRole('button',{name:'Reforzar este conocimiento'})).toBeNull();
 });
 it.each(['closed','invalidated'] as const)('returns to GOLD from a %s result without retrying the same closed journey',async phase=>{
  m.get.mockResolvedValue(state({...feedback,phase}));const p=props();
  render(<GoldPilotCoach {...p} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Volver a mi aprendizaje'}));
  expect(p.onReturn).toHaveBeenCalledOnce();expect(m.advance).not.toHaveBeenCalled();expect(m.get).toHaveBeenCalledOnce();
 });
 it('keeps the confirmed result and phases behind a disclosure after finishing a block',async()=>{
  m.get.mockResolvedValue(state({...feedback,correct_count:2}));
  const {container}=render(<GoldPilotCoach {...props()} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  const button=await screen.findByRole('button',{name:'Continuar aprendiendo'});
  const detail=container.querySelector('details')!;
  expect(detail).not.toHaveAttribute('open');
  expect(detail.querySelector('summary')).toHaveTextContent('Ver seguimiento del aprendizaje');
  expect(screen.getByText('2/2 aciertos confirmados').closest('details')).toBe(detail);
  expect(button.compareDocumentPosition(detail)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(detail.querySelector('summary')!);
  expect(detail).toHaveAttribute('open');expect(m.advance).not.toHaveBeenCalled();
 });
});

describe('Continuar aprendiendo after the daily goal',()=>{
 it('puts the only primary action before the collapsed progress and goal settings',async()=>{
  const plan=planned(20,36);
  m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});
  const {container}=render(<GoldPilotCoach {...props()} onMinutes={vi.fn()}/>);
  const button=await screen.findByRole('button',{name:'Continuar aprendiendo'});
  const disclosures=container.querySelectorAll('details');
  expect(disclosures[0].querySelector('summary')).toHaveTextContent('Ver mi progreso');
  for(const detail of disclosures)expect(detail).not.toHaveAttribute('open');
  expect(button.compareDocumentPosition(disclosures[0])&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText('Objetivo de hoy cumplido')).toBeInTheDocument();
  expect(screen.queryByRole('list',{name:'Fases de tu itinerario'})).toBeNull();
  expect(screen.getByRole('region',{name:'Tu progreso de aprendizaje'}).closest('details')).toBe(disclosures[0]);
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'}).closest('details')).not.toHaveAttribute('open');
  fireEvent.click(disclosures[0].querySelector('summary')!);
  expect(disclosures[0]).toHaveAttribute('open');
  expect(m.begin).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
 });
 it.each([20,60] as const)('starts a freshly revalidated extra block without increasing the %i-minute goal',async minutes=>{
  const plan=planned(minutes,36),p={...props(),minutes,onMinutes:vi.fn()};
  m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});
  const ready:GoldJourney={...reading,kind:'mixed',phase:'ready',question_ids:plan.theory.map(x=>Number(x.id)),focus_question_id:null,family:null,topic_number:null,manual_version_id:null,manual_anchor:null};
  m.begin.mockResolvedValue(ready);
  render(<GoldPilotCoach {...p}/>);
  const button=await screen.findByRole('button',{name:'Continuar aprendiendo'});
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toBeInTheDocument();
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toHaveValue(String(minutes));
  fireEvent.click(button);fireEvent.click(button);
  await waitFor(()=>expect(p.onGoldStart).toHaveBeenCalledWith(launch));
  expect(m.begin).toHaveBeenCalledTimes(1);expect(m.begin).toHaveBeenCalledWith('u1',plan);
  expect(m.load).toHaveBeenLastCalledWith('u1',minutes,expect.any(Object));expect(p.onMinutes).not.toHaveBeenCalled();
 });
 it('preserves the goal and offers retry if preparing an additional block fails',async()=>{
  const plan=planned(20,36);m.load.mockResolvedValue({journey:null,plan,dailyPlan:plan.gold.planner});
  const p={...props(),onMinutes:vi.fn()};render(<GoldPilotCoach {...p}/>);
  const button=await screen.findByRole('button',{name:'Continuar aprendiendo'});
  m.load.mockRejectedValueOnce(Error('Sin conexión'));fireEvent.click(button);
  await screen.findByRole('alert');expect(m.begin).not.toHaveBeenCalled();expect(p.onGoldStart).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
  expect(await screen.findByRole('button',{name:'Continuar aprendiendo'})).toBeEnabled();
  expect(screen.getByRole('combobox',{name:'Tiempo del plan diario'})).toHaveValue('20');
 });
});

describe('GL-TEMA-02/03 scoped selector and safe continuation',()=>{
 const choices=[{topicNumber:11,title:'Prevención'},{topicNumber:30,title:'Acto administrativo'}];
 const topicPlan=()=>{
  const anchor='T30-E01-R001',versionId='v30';
  const metadata:GoldEligible[]=[30,31].map(id=>({id:String(id),family:'GF-T30-TEST',topicNumber:30,versionId,manualAnchor:anchor,historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false}));
  const questions:Question[]=metadata.map(q=>({id:q.id,number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
  const now=Date.parse('2026-12-05T10:00:00Z');
  const plan=buildGoldGuidedRoutePlan(buildGoldCoachPlan(questions,metadata,[],20,now),questions,metadata,[],now);
  plan.gold.topicChoices=choices;
  return plan;
 };
 it('switches between a real topic and the integral plan, without creating an assignment',async()=>{
  const full=guided(),selected=topicPlan(),p=props(),continuity=new GoldLearningContinuity();
  m.load.mockImplementation(async(_u,_m,options)=>({journey:null,plan:options?.topicNumber===30?selected:full,topicChoices:choices}));
  const view=render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
  const selector=await screen.findByRole('button',{name:/¿Qué quieres estudiar\?/});
  await waitFor(()=>expect(selector).toBeEnabled());
  expect(selector).toHaveTextContent('Formación integral');
  fireEvent.click(selector);
  fireEvent.click(screen.getByRole('button',{name:/^Tema 30\s*Acto administrativo$/}));
  await waitFor(()=>expect(m.load).toHaveBeenLastCalledWith('u1',20,expect.objectContaining({topicNumber:30})));
  await waitFor(()=>expect(selector).not.toBeDisabled());
  expect(selector).toHaveTextContent('Tema 30 · Acto administrativo');expect(continuity.studyTopic('u1')).toBe(30);
  expect(m.begin).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
  view.unmount();
  render(<GoldPilotCoach {...p} continuous continuity={new GoldLearningContinuity()}/>);
  const restored=await screen.findByRole('button',{name:/¿Qué quieres estudiar\?/});expect(restored).toHaveTextContent('Tema 30');
  await waitFor(()=>expect(restored).not.toBeDisabled());
  fireEvent.click(restored);
  fireEvent.click(screen.getByRole('button',{name:'Formación integral · Todos los temas'}));
  await waitFor(()=>expect(restored).not.toBeDisabled());
  expect(m.load.mock.lastCall?.[2]).not.toHaveProperty('topicNumber');
  expect(restored).toHaveTextContent('Formación integral');
 });
 it('queues the chosen topic while a saved assignment is active and starts it only after the confirmed block closes',async()=>{
  const p=props(),continuity=new GoldLearningContinuity();
  m.load.mockResolvedValue({journey:reading,plan:null,topicChoices:choices});
  const view=render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
  const selector=await screen.findByRole('button',{name:/¿Qué quieres estudiar\?/});
  await waitFor(()=>expect(selector).toBeEnabled());
  fireEvent.click(selector);
  fireEvent.click(screen.getByRole('button',{name:/^Tema 30\s*Acto administrativo$/}));
  await screen.findByRole('button',{name:'Retomar lectura'});
  expect(screen.getByText(/El cambio se aplicará cuando termine el bloque activo/)).toBeInTheDocument();
  expect(m.begin).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
  expect(continuity.studyTopic('u1')).toBe(30);
  view.unmount();
  const next=topicPlan(),target=next.gold.manual!;
  const newJourney={...reading,id:'j30',topic_number:30,manual_anchor:target.anchor,manual_version_id:target.versionId,focus_question_id:Number(next.gold.intervention!.questionId),family:next.gold.intervention!.family};
  m.get.mockResolvedValue(state({...feedback,correct_count:2}));
  m.advance.mockResolvedValue(state(null));m.load.mockResolvedValue({journey:null,plan:next,topicChoices:choices});
  m.begin.mockResolvedValue(newJourney);m.verify.mockResolvedValue(target);
  render(<GoldPilotCoach {...p} continuous continuity={continuity} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Continuar aprendiendo'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(30,target.anchor,target.versionId));
  expect(m.load).toHaveBeenLastCalledWith('u1',20,{topicNumber:30,includeDailyPlan:false});
  expect(m.advance).toHaveBeenCalledWith('u1','j1');
 });
 it('finishes the existing second round before applying a queued scope',async()=>{
  const p=props(),continuity=new GoldLearningContinuity();continuity.selectStudyTopic('u1',30);
  m.get.mockResolvedValue(state(feedback));m.advance.mockResolvedValue(state({...reading,id:'j2',round:2}));
  render(<GoldPilotCoach {...p} continuous continuity={continuity} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
  fireEvent.click(await screen.findByRole('button',{name:'Reforzar este conocimiento'}));
  await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(11,manual.anchor,'v1'));
  expect(m.load).not.toHaveBeenCalled();expect(continuity.studyTopic('u1')).toBe(30);
 });
 it('does not auto-open a concurrently created assignment outside the requested topic',async()=>{
  const p=props(),continuity=new GoldLearningContinuity();continuity.selectStudyTopic('u1',30);
  const plan=topicPlan();m.load.mockResolvedValue({journey:null,plan,topicChoices:choices});m.begin.mockResolvedValue(reading);
  render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
  fireEvent.click(await screen.findByRole('button',{name:'Estudiar tema 30'}));
  await screen.findByRole('button',{name:'Retomar lectura'});
  expect(p.onStudy).not.toHaveBeenCalled();expect(p.onGoldStart).not.toHaveBeenCalled();
 });
});

describe('GL-TEMA-04 hierarchical scope selector',()=>{
 const choices=[{topicNumber:30,title:'Acto administrativo'}];
 const sections=[
   {epigraph:'E01',title:'1. Concepto',knowledge:[{anchor:'T30-E01-R001',title:'Definición'},{anchor:'T30-E01-R002',title:'Rasgos'}]},
   {epigraph:'E02',title:'2. Eficacia',knowledge:[{anchor:'T30-E02-R003',title:'Efectos'}]},
 ];
 const makePlan=(anchor='T30-E01-R001')=>{
   const metadata:GoldEligible[]=[30,31].map(id=>({id:String(id),family:'GF-T30-TEST',topicNumber:30,versionId:'v30',manualAnchor:anchor,historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false}));
   const questions:Question[]=metadata.map(q=>({id:q.id,number:null,text:'Pregunta',options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
   const now=Date.parse('2026-12-05T10:00:00Z');
   const p=buildGoldGuidedRoutePlan(buildGoldCoachPlan(questions,metadata,[],20,now),questions,metadata,[],now);
   p.gold.topicChoices=choices;p.gold.sectionChoices=sections;return p;
 };
 it('chooses a published epigraph then its exact rule and restores both after reload',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();continuity.selectStudyTopic('u1',30);
   m.load.mockImplementation(async(_u,_m,o)=>({journey:null,plan:makePlan(o?.anchor),topicChoices:choices,sectionChoices:sections}));
   const view=render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   fireEvent.click(await screen.findByText('Más opciones de estudio',{selector:'summary'}));
   const section=await screen.findByRole('combobox',{name:'Apartado de estudio'});
   fireEvent.change(section,{target:{value:'E01'}});
   const knowledge=await screen.findByRole('combobox',{name:'Conocimiento concreto'});
   await waitFor(()=>expect(knowledge).toBeEnabled());
   expect(screen.getByText('Más opciones de estudio',{selector:'summary'}).closest('details')).toHaveAttribute('open');
   fireEvent.change(knowledge,{target:{value:'T30-E01-R002'}});
   await waitFor(()=>expect(m.load).toHaveBeenLastCalledWith('u1',20,expect.objectContaining({topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'})));
   await waitFor(()=>expect(knowledge).toBeEnabled());
   expect(continuity.studySelection('u1')).toEqual({topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   expect(m.begin).not.toHaveBeenCalled();view.unmount();
   render(<GoldPilotCoach {...p} continuous continuity={new GoldLearningContinuity()}/>);
   fireEvent.click(await screen.findByText('Más opciones de estudio',{selector:'summary'}));
   const restored=await screen.findByRole('combobox',{name:'Conocimiento concreto'});expect(restored).toHaveValue('T30-E01-R002');
   await waitFor(()=>expect(restored).toBeEnabled());
   const sectionAgain=screen.getByRole('combobox',{name:'Apartado de estudio'});
   fireEvent.change(sectionAgain,{target:{value:'E02'}});
   await waitFor(()=>expect(sectionAgain).toBeEnabled());
   expect(screen.getByRole('combobox',{name:'Conocimiento concreto'})).toHaveValue('');
   expect(m.load.mock.lastCall?.[2]).not.toHaveProperty('anchor');
 });
 it('keeps the active assignment and propagates the detailed scope after it closes',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();
   continuity.selectStudySelection('u1',{topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   const plan=makePlan('T30-E01-R002'),target=plan.gold.manual!;
   const next={...reading,id:'rule2',topic_number:30,manual_anchor:target.anchor,manual_version_id:target.versionId,focus_question_id:Number(plan.gold.intervention!.questionId),family:plan.gold.intervention!.family};
   m.get.mockResolvedValue(state({...feedback,correct_count:2}));
   m.advance.mockResolvedValue(state(null));m.load.mockResolvedValue({journey:null,plan,topicChoices:choices,sectionChoices:sections});
   m.begin.mockResolvedValue(next);m.verify.mockResolvedValue(target);
   render(<GoldPilotCoach {...p} continuous continuity={continuity} surface="results" expectedJourneyId="j1" expectedSessionId="s1"/>);
   fireEvent.click(await screen.findByRole('button',{name:'Continuar aprendiendo'}));
   await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(30,'T30-E01-R002','v30'));
   expect(m.load).toHaveBeenLastCalledWith('u1',20,{topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002',includeDailyPlan:false});
 });
 it('allows reading an already checked rule without creating another practice session',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();
   continuity.selectStudySelection('u1',{topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   const plan=makePlan('T30-E01-R002');
   plan.kind='waiting';plan.theory=[];plan.gold.intervention=null;
   plan.gold.route={...plan.gold.route!,stage:'complete',checkedSections:1};
   m.load.mockResolvedValue({journey:null,plan,topicChoices:choices,sectionChoices:sections});
   m.verify.mockResolvedValue(plan.gold.manual);
   render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   fireEvent.click(await screen.findByRole('button',{name:'Consultar este conocimiento'}));
   await waitFor(()=>expect(p.onStudy).toHaveBeenCalledWith(30,'T30-E01-R002','v30'));
   expect(m.begin).not.toHaveBeenCalled();expect(m.launch).not.toHaveBeenCalled();
 });
 it('does not auto-open an assignment from a different rule in the same topic',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();
   continuity.selectStudySelection('u1',{topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   const plan=makePlan('T30-E01-R002');
   m.load.mockResolvedValue({journey:null,plan,topicChoices:choices,sectionChoices:sections});
   m.begin.mockResolvedValue({...reading,topic_number:30,manual_version_id:'v30',manual_anchor:'T30-E01-R001',focus_question_id:Number(plan.gold.intervention!.questionId)});
   render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   fireEvent.click(await screen.findByRole('button',{name:'Estudiar este apartado'}));
   await screen.findByRole('button',{name:'Retomar lectura'});
   expect(p.onStudy).not.toHaveBeenCalled();expect(p.onGoldStart).not.toHaveBeenCalled();
 });
});

describe('GL-TEMA-05 map navigation',()=>{
 it('requests the authorized knowledge map, then queues a topic selected from the map without replacing the active assignment',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();
   const counts={total:1,unseen:0,difficulty:1,initial:0,needsConfirmation:0,variedSpaced:0,reviewDue:1,deferred:0,reviewDeferred:0,availableDifficulty:1,linkedQuestions:1,answeredQuestions:1};
   const map={overall:counts,topics:[{topicNumber:30,title:'Acto administrativo',counts}]};
   m.load.mockResolvedValue({journey:reading,plan:null,topicChoices:[{topicNumber:30,title:'Acto administrativo'}],knowledgeMap:map});
   render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   fireEvent.click(await screen.findByText('Más opciones de estudio',{selector:'summary'}));
   const toggle=await screen.findByText('Mapa de conocimientos',{selector:'summary'});
   fireEvent.click(toggle);
   fireEvent.click(await screen.findByRole('button',{name:'Estudiar tema 30'}));
   await waitFor(()=>expect(m.load).toHaveBeenLastCalledWith('u1',20,expect.objectContaining({topicNumber:30,includeKnowledgeMap:true})));
   await screen.findByRole('button',{name:'Retomar lectura'});
   expect(continuity.studyTopic('u1')).toBe(30);
   expect(m.begin).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
 });
});

describe('GL-TEMA-06 review mode continuity',()=>{
 const overview={dayKey:'2026-12-05',daysToExam:null,examPriority:false,observed:4,due:3,available:2,deferred:1,blockedToday:0,activeBlocked:1,limitedEvidence:2,repeatedOnly:1,dueVariantAvailable:1,dates:[{day:'2026-12-06',count:1}],later:0,afterExam:0};
 it('queues review mode behind the saved assignment and saves the exam date only on explicit action',async()=>{
   const p=props(),continuity=new GoldLearningContinuity(),choices=[{topicNumber:11,title:'Prevención'}];
   m.load.mockResolvedValue({journey:reading,plan:null,topicChoices:choices,reviewOverview:overview});
   render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   fireEvent.click(await screen.findByText('Más opciones de estudio',{selector:'summary'}));
   fireEvent.click(await screen.findByRole('button',{name:'Activar modo repaso'}));
   await waitFor(()=>expect(m.load).toHaveBeenLastCalledWith('u1',20,expect.objectContaining({reviewOnly:true,includeKnowledgeMap:true})));
   await screen.findByRole('button',{name:'Retomar lectura'});
   expect(continuity.studySelection('u1')).toEqual({topicNumber:null,reviewOnly:true});
   fireEvent.click(screen.getByText('Calendario de repasos',{selector:'summary'}));
   const date=screen.getByLabelText('Fecha de examen');
   fireEvent.change(date,{target:{value:'2027-01-15'}});
   expect(continuity.studySelection('u1').examDay).toBeUndefined();
   fireEvent.click(screen.getByRole('button',{name:'Guardar fecha'}));
   await waitFor(()=>expect(continuity.studySelection('u1').examDay).toBe('2027-01-15'));
   expect(m.begin).not.toHaveBeenCalled();expect(m.advance).not.toHaveBeenCalled();
 });
 it('rejects a concurrently returned nonmatching mixed practice even in the global review mode',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();continuity.selectStudySelection('u1',{topicNumber:null,reviewOnly:true});
   const plan=planned(20);plan.gold.reviewOnly=true;
   m.load.mockResolvedValue({journey:null,plan,reviewOverview:overview});
   m.begin.mockResolvedValue({...reading,kind:'mixed',phase:'ready',question_ids:[999]});
   render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   fireEvent.click(await screen.findByRole('button',{name:'Comenzar repaso'}));
   await screen.findByRole('button',{name:'Continuar práctica'});
   expect(p.onGoldStart).not.toHaveBeenCalled();expect(p.onStudy).not.toHaveBeenCalled();
 });
});

describe('GOLD simple topic entry',()=>{
 it('starts whole-topic learning when choosing a new topic, retaining the exam date but not advanced scope or review mode',async()=>{
   const p=props(),continuity=new GoldLearningContinuity();
   continuity.selectStudySelection('u1',{topicNumber:11,epigraph:'E01',anchor:'T11-E01-R001',reviewOnly:true,examDay:'2027-01-15'});
   const choices=[{topicNumber:11,title:'Prevención'},{topicNumber:30,title:'Acto administrativo'}];
   const plan=guided();m.load.mockResolvedValue({journey:null,plan,topicChoices:choices,sectionChoices:[]});
   render(<GoldPilotCoach {...p} continuous continuity={continuity}/>);
   const selector=await screen.findByRole('button',{name:/¿Qué quieres estudiar\?/});
  await waitFor(()=>expect(selector).toBeEnabled());
   expect(screen.getByText('Más opciones de estudio').closest('details')).not.toHaveAttribute('open');
   fireEvent.click(selector);
  fireEvent.click(screen.getByRole('button',{name:/^Tema 30\s*Acto administrativo$/}));
   await waitFor(()=>expect(m.load).toHaveBeenLastCalledWith('u1',20,expect.objectContaining({topicNumber:30,examDay:'2027-01-15'})));
   expect(continuity.studySelection('u1')).toEqual({topicNumber:30,examDay:'2027-01-15'});
   expect(m.begin).not.toHaveBeenCalled();
 });
});

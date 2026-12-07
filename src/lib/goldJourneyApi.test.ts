import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {GoldJourney} from './goldJourneyApi';
import {buildGoldCoachPlan,type GoldEligible} from './goldCoachPlan';
import type {Question} from '../types';
const m=vi.hoisted(()=>({rpc:vi.fn(),from:vi.fn(),session:vi.fn(),origin:vi.fn(),access:vi.fn(),plan:vi.fn(),rows:vi.fn(),body:vi.fn(),map:vi.fn()}));
vi.mock('./supabaseClient',()=>({getSafeSupabaseSession:m.session,supabase:{rpc:m.rpc,from:m.from}}));
vi.mock('./questionOriginPreference',()=>({getQuestionOriginContext:m.origin,allowedQuestionOrigins:()=>['own']}));
vi.mock('./goldCoachApi',()=>({checkGoldPilotAccess:m.access,loadGoldSequentialCoach:m.plan}));
vi.mock('../features/studyTopics/studyTopicsApi',()=>({getStudyVersionBody:m.body}));
vi.mock('./quantiaMappers',()=>({mapQuestion:m.map}));
import {getGoldJourney,loadGuidedGoldCoach,launchGoldJourney,reviewGoldJourney,verifyGoldManual,verifyGoldRouteManual,beginGoldJourney} from './goldJourneyApi';
const j:GoldJourney={id:'j1',kind:'focus',phase:'practicing',focus_question_id:2,family:'GF-T11-TEST',topic_number:11,manual_version_id:'v1',manual_anchor:'T11-E01-R001',question_ids:[3,2],round:1,reviewed_at:null,deferred_at:null,session_id:'s1',launched_at:'2026-12-04T10:00:00Z',answered_count:null,correct_count:null,revisit_after:null};
const row=(id:number)=>({id,audit_metadata:{gold_families_v1:{canonical_family_key:j.family,source_version_id:j.manual_version_id,rule_id:j.manual_anchor}}});
const state=(journey:GoldJourney|null)=>({data:{journey,deferred_focus_ids:['5']},error:null});
const planned=()=>{
 const metadata:GoldEligible[]=Array.from({length:12},(_,i)=>({id:String(i+10),family:'GF-T11-F'+i,topicNumber:11,versionId:'v1',manualAnchor:'T11-E01-R001',historicalSignal:'unknown',direct:true,reserved:false,inCase:false,assessment:false}));
 const questions:Question[]=metadata.map(({id})=>({id,number:null,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'}));
 return buildGoldCoachPlan(questions,metadata,[],20,Date.parse('2026-12-05T10:00:00Z'));
};
beforeEach(()=>{
 vi.resetAllMocks();localStorage.clear();m.session.mockResolvedValue({user:{id:'u1'}});m.origin.mockResolvedValue({userId:'u1',preference:'own'});m.access.mockResolvedValue(true);m.rpc.mockResolvedValue(state(j));
 m.plan.mockResolvedValue({kind:'practice'});m.body.mockResolvedValue('### Título <a id="T11-E01-R001"></a>');
 m.rows.mockResolvedValue({data:[row(2),row(3)],error:null});m.map.mockImplementation(r=>({id:String(r.id),correctAnswer:'a'}));
 const chain={select:vi.fn(),in:vi.fn()};chain.select.mockReturnValue(chain);chain.in.mockReturnValueOnce(chain).mockImplementation((field:string)=>field==='id'?chain:m.rows());m.from.mockReturnValue(chain);
});
describe('GOLD journey API',()=>{
 it('verifies reading-only route targets against current publication and revocation without recording progress',async()=>{
  const target={topicNumber:11,versionId:'v1',anchor:'T11-E01-R001'};
  expect(await verifyGoldRouteManual('u1',target)).toEqual(target);expect(m.rpc).not.toHaveBeenCalled();
  m.access.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await expect(verifyGoldRouteManual('u1',target)).rejects.toThrow('no autorizado');expect(m.rpc).not.toHaveBeenCalled();
 });
 it('restores the saved journey and adds the daily overview without proposing its active families again',async()=>{
  const plan=planned();m.plan.mockResolvedValue(plan);
  expect(await loadGuidedGoldCoach('u1',20)).toEqual({journey:{...j,objective_label:'Título'},plan:null,dailyPlan:plan.gold.planner});
  expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5','3','2']));
  expect(m.rpc).toHaveBeenCalledTimes(1);expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',expect.objectContaining({p_action:'get'}));
 });
 it('publishes the verified saved journey before the optional full-bank overview finishes',async()=>{
  const plan=planned(),onSavedJourney=vi.fn();
  let resolve!: (value:typeof plan)=>void;
  m.plan.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  const pending=loadGuidedGoldCoach('u1',20,{onSavedJourney});
  await vi.waitFor(()=>expect(onSavedJourney).toHaveBeenCalledWith({...j,objective_label:'Título'}));
  expect(m.plan).toHaveBeenCalledTimes(1);
  resolve(plan);
  expect((await pending).dailyPlan).toEqual(plan.gold.planner);
 });
 it('skips the optional full-bank read when an action only needs to resume an existing journey',async()=>{
  expect(await loadGuidedGoldCoach('u1',20,{includeDailyPlan:false})).toEqual({journey:{...j,objective_label:'Título'},plan:null});
  expect(m.plan).not.toHaveBeenCalled();
 });
 it('keeps the existing session resumable when only the optional planning bank is unavailable',async()=>{
  m.plan.mockRejectedValue(Error('bank unavailable'));
  expect(await loadGuidedGoldCoach('u1',20)).toEqual({journey:{...j,objective_label:'Título'},plan:null});
  expect(m.access).toHaveBeenCalledTimes(2);
  expect(m.rpc.mock.calls.map(call=>call[1].p_action)).toEqual(['get']);
 });
 it('still rejects revocation or account change when the optional overview fails',async()=>{
  m.plan.mockRejectedValue(Error('bank unavailable'));
  m.access.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await expect(loadGuidedGoldCoach('u1',20)).rejects.toThrow('no autorizado');
  m.access.mockResolvedValue(true);
  m.plan.mockImplementationOnce(()=>{m.origin.mockResolvedValue({userId:'other',preference:'own'});throw Error('bank unavailable');});
  await expect(loadGuidedGoldCoach('u1',20)).rejects.toThrow('usuario activo ha cambiado');
 });
 it('requests a fresh compact index on explicit retry without bypassing the server journey read',async()=>{
  m.rpc.mockResolvedValue(state(null));
  await loadGuidedGoldCoach('u1',20,{freshIndex:true});
  expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',expect.objectContaining({p_action:'get'}));
  expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5']),{freshIndex:true});
 });
 it('applies server-persisted focus deferrals when choosing the next objective',async()=>{
  m.rpc.mockResolvedValue(state(null));await loadGuidedGoldCoach('u1',20);expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5']));
 });
 it('rejects an incorrect account or revoked access rather than using ordinary data',async()=>{
  await expect(getGoldJourney('u2')).rejects.toThrow();expect(m.rpc).not.toHaveBeenCalled();
  m.rpc.mockResolvedValue({data:null,error:Error('denied')});await expect(launchGoldJourney('u1',j)).rejects.toThrow('denied');expect(m.from).not.toHaveBeenCalled();
 });
 it('hydrates exactly the server-issued questions in their original order and retains the session ID',async()=>{
  const result=await launchGoldJourney('u1',j);expect(result.launch?.questions.map(q=>q.id)).toEqual(['3','2']);expect(result.launch?.sessionId).toBe('s1');
  expect(m.from).toHaveBeenCalledWith('gold_training_questions_v1');expect(m.from).not.toHaveBeenCalledWith('preguntas');
 });
 it('requests the new section-aware assignment and preserves its order and focus subset',async()=>{
  m.rpc.mockResolvedValue(state({...j,focus_question_ids:[2]}));
  m.rows.mockResolvedValue({data:[row(2),{...row(3),audit_metadata:{gold_families_v1:{...row(3).audit_metadata.gold_families_v1,canonical_family_key:'GF-T11-COMPLEMENT'}}}],error:null});
  const result=await launchGoldJourney('u1',j);
  expect(result.launch?.questions.map(q=>q.id)).toEqual(['3','2']);
  expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',expect.objectContaining({p_action:'launch_section',p_journey_id:'j1'}));
 });
 it('rejects complementary questions outside the exact section or assigned focus classification',async()=>{
  m.rpc.mockResolvedValue(state({...j,focus_question_ids:[2]}));
  await expect(launchGoldJourney('u1',j)).rejects.toThrow(/objetivo ha cambiado/);
 });
 it('uses the section-aware begin action without sending arbitrary complementary question IDs',async()=>{
  await beginGoldJourney('u1',{kind:'study',gold:{intervention:{questionId:'2'}}} as Parameters<typeof beginGoldJourney>[1]);
  expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',expect.objectContaining({p_action:'begin_study_section',p_focus_id:2}));
 });
 it('starts and hydrates exactly the first executable daily block, not all questions reserved for the day',async()=>{
  const plan=planned(),daily=plan.gold.planner!,block=daily.blocks.find(b=>b.id===daily.nextBlockId)!;
  expect(daily.blocks.length).toBeGreaterThan(1);
  expect(plan.theory.map(q=>q.id)).toEqual(block.questionIds);
  expect(plan.theory.length).toBeLessThanOrEqual(5);
  const ready:GoldJourney={...j,kind:'mixed',phase:'ready',focus_question_id:null,family:null,topic_number:null,manual_version_id:null,manual_anchor:null,question_ids:block.questionIds.map(Number),session_id:null,launched_at:null};
  const started={...ready,phase:'practicing' as const,session_id:'planned-session',launched_at:'2026-12-05T10:01:00Z'};
  m.rpc.mockResolvedValueOnce(state(ready)).mockResolvedValueOnce(state(started));
  m.rows.mockResolvedValue({data:[...block.questionIds].reverse().map(id=>row(Number(id))),error:null});
  const saved=await beginGoldJourney('u1',{...plan,theory:plan.theory.map(q=>({id:q.id,planningOnly:true as const}))});
  expect(m.from).not.toHaveBeenCalled();
  expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',{
   p_action:'begin_practice',p_origins:['own'],p_question_ids:block.questionIds.map(Number),
  });
  const sent=m.rpc.mock.calls[m.rpc.mock.calls.length-1][1].p_question_ids;
  expect(sent).not.toContain(Number(daily.blocks[1].questionIds[0]));
  const result=await launchGoldJourney('u1',saved);
  expect(result.launch?.questions.map(q=>q.id)).toEqual(block.questionIds);
  expect(result.launch?.sessionId).toBe('planned-session');
 });
 it('rejects incomplete or substituted protected questions',async()=>{
  m.rows.mockResolvedValue({data:[row(2)],error:null});await expect(launchGoldJourney('u1',j)).rejects.toThrow(/cambiado/);
 });
 it('does not launch when the server has already confirmed the result',async()=>{
  m.rpc.mockResolvedValue(state({...j,phase:'feedback'}));expect((await launchGoldJourney('u1',j)).launch).toBeNull();expect(m.from).not.toHaveBeenCalled();
 });
 it('checks authorization again after hydration',async()=>{
  m.access.mockResolvedValue(false);await expect(launchGoldJourney('u1',j)).rejects.toThrow(/no autorizado/);
 });
 it('requires the real manual anchor and sends an explicit reading confirmation',async()=>{
  expect(await verifyGoldManual('u1',j)).toEqual({topicNumber:11,versionId:'v1',anchor:'T11-E01-R001'});
  m.rpc.mockResolvedValue(state({...j,phase:'ready'}));await reviewGoldJourney('u1','j1',true);expect(m.rpc).toHaveBeenLastCalledWith('gold_journey_v1',expect.objectContaining({p_action:'review',p_journey_id:'j1',p_reviewed:true}));
  m.body.mockResolvedValue('### Otro apartado');await expect(verifyGoldManual('u1',j)).rejects.toThrow(/cambiado/);
 });
});

describe('GL-TEMA-02/03 scoped journey loading',()=>{
 it('forwards the selected topic and returns its catalog after the authoritative journey read',async()=>{
  const plan=planned();plan.gold.topicChoices=[{topicNumber:11,title:'Prevención'}];
  m.rpc.mockResolvedValue(state(null));m.plan.mockResolvedValue(plan);
  const loaded=await loadGuidedGoldCoach('u1',20,{topicNumber:11,freshIndex:true});
  expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',expect.objectContaining({p_action:'get'}));
  expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5']),{freshIndex:true,topicNumber:11});
  expect(loaded.topicChoices).toEqual(plan.gold.topicChoices);
 });
 it('does not replace a saved active assignment when another topic is selected',async()=>{
  const plan=planned();m.plan.mockResolvedValue(plan);
  const saved=await loadGuidedGoldCoach('u1',20,{topicNumber:30});
  expect(saved.journey?.id).toBe(j.id);expect(saved.plan).toBeNull();
  expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5','3','2']),{topicNumber:30});
  expect(m.rpc.mock.calls.map(call=>call[1].p_action)).toEqual(['get']);
 });
});

describe('GL-TEMA-04 scoped journey API',()=>{
 it('passes the requested epigraph and anchor through both overview and fresh planning',async()=>{
   const plan=planned();const sectionChoices=[{epigraph:'E01',title:'Conceptos',knowledge:[{anchor:'T11-E01-R001',title:'Regla'}]}];
   plan.gold.sectionChoices=sectionChoices;m.plan.mockResolvedValue(plan);
   const options={topicNumber:11,epigraph:'E01',anchor:'T11-E01-R001'};
   const active=await loadGuidedGoldCoach('u1',20,options);
   expect(active.journey?.id).toBe(j.id);expect(active.sectionChoices).toEqual(sectionChoices);
   expect(m.plan).toHaveBeenLastCalledWith('u1',20,new Set(),new Set(['5','3','2']),options);
   m.rpc.mockResolvedValue(state(null));
   const next=await loadGuidedGoldCoach('u1',20,options);
   expect(next.sectionChoices).toEqual(sectionChoices);
   expect(m.plan).toHaveBeenLastCalledWith('u1',20,new Set(),new Set(['5']),options);
 });
});

describe('GL-TEMA-05 map overview',()=>{
 it('separates server review deferrals from active assignment exclusions',async()=>{
   const p=planned();
   const counts={total:0,unseen:0,difficulty:0,initial:0,needsConfirmation:0,variedSpaced:0,reviewDue:0,deferred:0,reviewDeferred:0,availableDifficulty:0,linkedQuestions:0,answeredQuestions:0};
   p.gold.knowledgeMap={overall:counts,topics:[]};m.plan.mockResolvedValue(p);
   const result=await loadGuidedGoldCoach('u1',20,{includeKnowledgeMap:true,topicNumber:11});
   expect(result.knowledgeMap).toEqual(p.gold.knowledgeMap);
   expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5','3','2']),{topicNumber:11,mapDeferredFocusIds:new Set(['5'])});
 });
});

describe('GL-TEMA-06 review-mode journey',()=>{
 it('reuses the existing active assignment before preparing the optional calendar',async()=>{
   const p=planned();p.gold.reviewOnly=true;m.plan.mockResolvedValue(p);
   const result=await loadGuidedGoldCoach('u1',20,{reviewOnly:true,examDay:'2026-12-12',includeKnowledgeMap:true,topicNumber:11});
   expect(result.journey?.id).toBe(j.id);expect(result.plan).toBeNull();
   expect(m.plan).toHaveBeenCalledWith('u1',20,new Set(),new Set(['5','3','2']),{topicNumber:11,reviewOnly:true,examDay:'2026-12-12',mapDeferredFocusIds:new Set(['5'])});
   expect(m.rpc.mock.calls.map(call=>call[1].p_action)).toEqual(['get']);
 });
 it('saves an explicitly accepted review as ordinary protected mixed practice',async()=>{
   const p=planned();p.kind='practice';p.gold.reviewOnly=true;p.gold.intervention=null;
   const ids=p.theory.map(q=>Number(q.id));m.rpc.mockResolvedValue(state({...j,kind:'mixed',question_ids:ids,phase:'ready'}));
   const saved=await beginGoldJourney('u1',p);
   expect(saved.question_ids).toEqual(ids);expect(m.rpc).toHaveBeenCalledWith('gold_journey_v1',expect.objectContaining({p_action:'begin_practice',p_question_ids:ids}));
 });
});

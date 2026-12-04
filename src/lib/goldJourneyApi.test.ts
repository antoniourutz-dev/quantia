import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {GoldJourney} from './goldJourneyApi';
const m=vi.hoisted(()=>({rpc:vi.fn(),from:vi.fn(),session:vi.fn(),origin:vi.fn(),access:vi.fn(),plan:vi.fn(),rows:vi.fn(),body:vi.fn(),map:vi.fn()}));
vi.mock('./supabaseClient',()=>({getSafeSupabaseSession:m.session,supabase:{rpc:m.rpc,from:m.from}}));
vi.mock('./questionOriginPreference',()=>({getQuestionOriginContext:m.origin,allowedQuestionOrigins:()=>['own']}));
vi.mock('./goldCoachApi',()=>({checkGoldPilotAccess:m.access,loadGoldPersonalCoach:m.plan}));
vi.mock('../features/studyTopics/studyTopicsApi',()=>({getStudyVersionBody:m.body}));
vi.mock('./quantiaMappers',()=>({mapQuestion:m.map}));
import {getGoldJourney,loadGuidedGoldCoach,launchGoldJourney,reviewGoldJourney,verifyGoldManual,beginGoldJourney} from './goldJourneyApi';
const j:GoldJourney={id:'j1',kind:'focus',phase:'practicing',focus_question_id:2,family:'GF-T11-TEST',topic_number:11,manual_version_id:'v1',manual_anchor:'T11-E01-R001',question_ids:[3,2],round:1,reviewed_at:null,deferred_at:null,session_id:'s1',launched_at:'2026-12-04T10:00:00Z',answered_count:null,correct_count:null,revisit_after:null};
const row=(id:number)=>({id,audit_metadata:{gold_families_v1:{canonical_family_key:j.family,source_version_id:j.manual_version_id,rule_id:j.manual_anchor}}});
const state=(journey:GoldJourney|null)=>({data:{journey,deferred_focus_ids:['5']},error:null});
beforeEach(()=>{
 vi.resetAllMocks();localStorage.clear();m.session.mockResolvedValue({user:{id:'u1'}});m.origin.mockResolvedValue({userId:'u1',preference:'own'});m.access.mockResolvedValue(true);m.rpc.mockResolvedValue(state(j));
 m.plan.mockResolvedValue({kind:'practice'});m.body.mockResolvedValue('### Título <a id="T11-E01-R001"></a>');
 m.rows.mockResolvedValue({data:[row(2),row(3)],error:null});m.map.mockImplementation(r=>({id:String(r.id),correctAnswer:'a'}));
 const chain={select:vi.fn(),in:vi.fn()};chain.select.mockReturnValue(chain);chain.in.mockReturnValueOnce(chain).mockImplementation((field:string)=>field==='id'?chain:m.rows());m.from.mockReturnValue(chain);
});
describe('GOLD journey API',()=>{
 it('restores existing journey without rebuilding the question bank',async()=>{
  expect(await loadGuidedGoldCoach('u1',20)).toEqual({journey:{...j,objective_label:'Título'},plan:null});expect(m.plan).not.toHaveBeenCalled();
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

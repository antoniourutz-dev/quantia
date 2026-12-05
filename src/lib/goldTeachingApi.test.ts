import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {GoldJourney} from './goldJourneyApi';
const m=vi.hoisted(()=>({session:vi.fn(),origin:vi.fn(),get:vi.fn(),access:vi.fn(),from:vi.fn(),rows:vi.fn(),activity:vi.fn(),map:vi.fn()}));
vi.mock('./supabaseClient',()=>({getSafeSupabaseSession:m.session,supabase:{from:m.from}}));
vi.mock('./questionOriginPreference',()=>({getQuestionOriginContext:m.origin,allowedQuestionOrigins:()=>['own']}));
vi.mock('./goldJourneyApi',()=>({getGoldJourney:m.get,journeyManual:(j:GoldJourney)=>j.manual_version_id&&j.manual_anchor?{versionId:j.manual_version_id,anchor:j.manual_anchor,topicNumber:j.topic_number}:null}));
vi.mock('./goldCoachApi',()=>({checkGoldPilotAccess:m.access}));
vi.mock('./quantia/sessionStatsApi',()=>({getCloudQuestionActivityRows:m.activity}));
vi.mock('./quantiaMappers',()=>({mapQuestion:m.map}));
import {loadGoldTeachingSupport} from './goldTeachingApi';
const j:GoldJourney={id:'j',kind:'focus',phase:'reading',focus_question_id:1,family:'GF-T01-TEST',topic_number:1,manual_version_id:'v',manual_anchor:'T01-E01-R001',question_ids:[1,2],focus_question_ids:[1],round:2,reviewed_at:null,deferred_at:null,session_id:null,launched_at:null,answered_count:null,correct_count:null,revisit_after:null};
const row=(id:number)=>({id,pregunta:id===1?'Señale la afirmación incorrecta:':'¿Qué plazo?',explicacion:'Explicación '+id,ley_referencia:'Referencia',audit_metadata:{gold_families_v1:{canonical_family_key:id===1?j.family:'GF-T01-OTHER',source_version_id:j.manual_version_id,rule_id:j.manual_anchor}}});
beforeEach(()=>{
 vi.resetAllMocks();m.session.mockResolvedValue({user:{id:'u'}});m.origin.mockResolvedValue({userId:'u',preference:'own'});m.access.mockResolvedValue(true);m.get.mockResolvedValue({journey:j,deferred_focus_ids:[]});
 const chain={select:vi.fn(),in:vi.fn()};chain.select.mockReturnValue(chain);chain.in.mockImplementation(field=>field==='id'?chain:m.rows());m.from.mockReturnValue(chain);
 m.rows.mockResolvedValue({data:[row(1),row(2)],error:null});m.map.mockImplementation(r=>({id:String(r.id),text:r.pregunta,explanation:r.explicacion,correctAnswer:'a'}));
 m.activity.mockResolvedValue([{user_id:'u',session_id:'s',question_id:'1',surface:'test',is_correct:false,answered_at:'2025-01-01T10:00:00Z'}]);
});
describe('GOLD teaching access and source contract',()=>{
 it('reads only exact server-issued protected questions and owner-scoped activity',async()=>{
  expect(await loadGoldTeachingSupport('u','j','reading')).toMatchObject({basis:'recorded_error',focus:true,explanation:'Explicación 1'});
  expect(m.from).toHaveBeenCalledWith('gold_training_questions_v1');expect(m.activity).toHaveBeenCalledWith('gv_adm_c1_2026','u');
 });
 it('rejects a foreign user before reading the journey',async()=>{
  await expect(loadGoldTeachingSupport('foreign','j','reading')).rejects.toThrow();expect(m.get).not.toHaveBeenCalled();expect(m.from).not.toHaveBeenCalled();
 });
 it('rejects stale journey or phase before reading protected questions',async()=>{
  await expect(loadGoldTeachingSupport('u','old','reading')).rejects.toThrow();await expect(loadGoldTeachingSupport('u','j','feedback')).rejects.toThrow();expect(m.from).not.toHaveBeenCalled();
 });
 it('rejects material outside the exact manual and focus classification',async()=>{
  m.rows.mockResolvedValue({data:[row(1),{...row(2),audit_metadata:{gold_families_v1:{canonical_family_key:'other',source_version_id:'wrong',rule_id:j.manual_anchor}}}],error:null});
  await expect(loadGoldTeachingSupport('u','j','reading')).rejects.toThrow();
 });
 it('rejects incomplete or duplicated material',async()=>{
  m.rows.mockResolvedValue({data:[row(1)],error:null});await expect(loadGoldTeachingSupport('u','j','reading')).rejects.toThrow();
  m.rows.mockResolvedValue({data:[row(1),row(1)],error:null});await expect(loadGoldTeachingSupport('u','j','reading')).rejects.toThrow();
 });
 it('rechecks permission and origin after loading',async()=>{
  m.access.mockResolvedValue(false);await expect(loadGoldTeachingSupport('u','j','reading')).rejects.toThrow();
  m.access.mockResolvedValue(true);m.origin.mockResolvedValueOnce({userId:'u',preference:'own'}).mockResolvedValueOnce({userId:'u',preference:'all'});
  await expect(loadGoldTeachingSupport('u','j','reading')).rejects.toThrow();
 });
 it('never treats another account activity as a learner error',async()=>{
  m.activity.mockResolvedValue([{user_id:'other',session_id:'s',question_id:'1',surface:'test',is_correct:false,answered_at:'2025-01-01T10:00:00Z'}]);
  expect(await loadGoldTeachingSupport('u','j','reading')).toMatchObject({basis:'target',explanation:null});
 });
 it('never reads historical errors or explanations for a first reading',async()=>{
  m.get.mockResolvedValue({journey:{...j,round:1},deferred_focus_ids:[]});
  expect(await loadGoldTeachingSupport('u','j','reading')).toMatchObject({basis:'target',explanation:null});expect(m.activity).not.toHaveBeenCalled();
 });
 it('uses only confirmed result evidence in feedback',async()=>{
  m.get.mockResolvedValue({journey:{...j,phase:'feedback',evidence:[{question_id:'1',correct:true},{question_id:'2',correct:false}]},deferred_focus_ids:[]});
  expect(await loadGoldTeachingSupport('u','j','feedback')).toMatchObject({basis:'confirmed_result',focus:false,explanation:'Explicación 2'});expect(m.activity).not.toHaveBeenCalled();
 });
});

import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {Question} from '../types';
const mocks=vi.hoisted(()=>({session:vi.fn(),from:vi.fn(),activity:vi.fn(),questions:vi.fn(),practical:vi.fn(),origin:vi.fn(),origins:vi.fn(),catalog:vi.fn(),body:vi.fn(),map:vi.fn(),range:vi.fn()}));
vi.mock('./supabaseClient',()=>({getSafeSupabaseSession:mocks.session,supabase:{from:mocks.from}}));
vi.mock('./c1TrainingProgressApi',()=>({loadC1ConceptActivity:mocks.activity}));
vi.mock('./quantia/questionQueries',()=>({getQuestionSnapshotFromTables:mocks.questions}));
vi.mock('./c1QuestionKind',()=>({loadC1PracticalQuestionIds:mocks.practical}));
vi.mock('./questionOriginPreference',()=>({getQuestionOriginContext:mocks.origin,allowedQuestionOrigins:mocks.origins}));
vi.mock('../features/studyTopics/studyTopicsApi',()=>({listStudyTopics:mocks.catalog,getStudyVersionBody:mocks.body}));
vi.mock('./quantiaMappers',()=>({mapQuestion:mocks.map}));
import {loadGoldPersonalCoach} from './goldCoachApi';
import {GOLD_CURRICULUM,GOLD_OPPOSITION} from './goldCoachPlan';
const user='test-user',anchor='T11-E01-R001',versionId='manual-v1';
const question=(id:string):Question=>({id,number:null,text:'Pregunta '+id,options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const row=(id:number,extra:Record<string,unknown>={})=>({id,curriculum_key:GOLD_CURRICULUM,opposition_id:GOLD_OPPOSITION,study_topic_id:'topic-11',audit_status:'approved',private_owner_user_id:null,question_origin:'own',audit_metadata:{gold_families_v1:{release:'GOLD-FAMILIES-T11-0.1.0',map_version:'GOLD-MAP-0.5.0',activation_status:'staged',link_status:'direct',source_version_id:versionId,canonical_family_key:'GF-T11-SYNTHETIC',rule_id:anchor}},...extra});
beforeEach(()=>{
 vi.resetAllMocks();
 mocks.session.mockResolvedValue({user:{id:user}});
 mocks.origin.mockResolvedValue({userId:user,preference:'own'});
 mocks.origins.mockReturnValue(['own']);
 mocks.activity.mockResolvedValue([]);
 mocks.questions.mockResolvedValue([question('1'),question('2')]);
 mocks.practical.mockResolvedValue(new Set());
 mocks.catalog.mockResolvedValue([{id:'topic-11',topicNumber:11,status:'published',documents:[{kind:'manual',current:{id:versionId,status:'published'}}]}]);
 mocks.body.mockResolvedValue('### Título <a id="'+anchor+'"></a>');
 mocks.map.mockImplementation((r:{id:number})=>question(String(r.id)));
 const chain={select:vi.fn(),eq:vi.fn(),is:vi.fn(),in:vi.fn(),order:vi.fn(),range:mocks.range};
 for(const fn of [chain.select,chain.eq,chain.is,chain.in,chain.order])fn.mockReturnValue(chain);
 mocks.from.mockReturnValue(chain);
 mocks.range.mockResolvedValue({data:[row(1),row(2)],error:null,count:2});
});
describe('GL-04 authenticated loader contract',()=>{
 it('uses the owner-scoped activity reader and a confirmed reader heading',async()=>{
   const p=await loadGoldPersonalCoach(user,20);
   expect(mocks.activity).toHaveBeenCalledWith(user);
   expect(mocks.questions).toHaveBeenCalledWith({curriculum:GOLD_CURRICULUM,maxQuestions:5000,questionScope:'all',contentKind:'theory'});
   expect(p.gold.eligible).toBe(2);expect(p.theory).toHaveLength(1);
   expect(p.gold.manual).toEqual({topicNumber:11,anchor,versionId});
 });
 it('rejects another authenticated user before querying',async()=>{
   await expect(loadGoldPersonalCoach('other',20)).rejects.toThrow();
   expect(mocks.activity).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
 });
 it('intersects the authorized snapshot and rejects changed options or answers',async()=>{
   mocks.questions.mockResolvedValue([question('1')]);
   mocks.map.mockImplementation((r:{id:number})=>({...question(String(r.id)),correctAnswer:'b'}));
   const p=await loadGoldPersonalCoach(user,20);expect(p.kind).toBe('empty');expect(p.theory).toEqual([]);
 });
 it('does not treat a failed history read as no learning',async()=>{
   mocks.activity.mockRejectedValue(Error('history unavailable'));
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('history unavailable');
 });
 it('rejects incomplete bank read',async()=>{
   mocks.range.mockResolvedValue({data:[row(1)],error:null,count:2});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('Lectura incompleta');
 });
 it('hides an unverified manual anchor without breaking the executable session',async()=>{
   mocks.body.mockResolvedValue('### Otro apartado');
   const p=await loadGoldPersonalCoach(user,20);expect(p.gold.manual).toBeNull();expect(p.theory).toHaveLength(1);
 });
 it('rejects an account or preference change during the read',async()=>{
   mocks.origin.mockResolvedValueOnce({userId:user,preference:'own'}).mockResolvedValueOnce({userId:user,preference:'all'});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('contexto de estudio ha cambiado');
 });
});

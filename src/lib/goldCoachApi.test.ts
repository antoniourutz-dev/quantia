import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import type {Question} from '../types';
const mocks=vi.hoisted(()=>({session:vi.fn(),from:vi.fn(),activity:vi.fn(),questions:vi.fn(),practical:vi.fn(),origin:vi.fn(),origins:vi.fn(),catalog:vi.fn(),body:vi.fn(),map:vi.fn(),range:vi.fn(),access:vi.fn(),select:vi.fn(),not:vi.fn(),filter:vi.fn()}));
vi.mock('./supabaseClient',()=>({getSafeSupabaseSession:mocks.session,supabase:{from:mocks.from}}));
vi.mock('./c1TrainingProgressApi',()=>({loadC1ConceptActivity:mocks.activity}));
vi.mock('./quantia/questionQueries',()=>({getQuestionSnapshotFromTables:mocks.questions}));
vi.mock('./c1QuestionKind',()=>({loadC1PracticalQuestionIds:mocks.practical}));
vi.mock('./questionOriginPreference',()=>({getQuestionOriginContext:mocks.origin,allowedQuestionOrigins:mocks.origins}));
vi.mock('../features/studyTopics/studyTopicsApi',()=>({listStudyTopics:mocks.catalog,getStudyVersionBody:mocks.body}));
vi.mock('./quantiaMappers',()=>({mapQuestion:mocks.map}));
import {checkGoldPilotAccess,loadGoldPersonalCoach,loadGoldSequentialCoach,GOLD_PLANNING_COLUMNS,GOLD_PLANNING_INDEX_TTL_MS,clearGoldPlanningIndex} from './goldCoachApi';
import {GOLD_CURRICULUM,GOLD_OPPOSITION} from './goldCoachPlan';
const user='test-user',anchor='T11-E01-R001',versionId='manual-v1';
const question=(id:string):Question=>({id,number:null,text:'Pregunta '+id,options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const row=(id:number,extra:Record<string,unknown>={})=>({id,curriculum_key:GOLD_CURRICULUM,opposition_id:GOLD_OPPOSITION,study_topic_id:'topic-11',audit_status:'approved',private_owner_user_id:null,question_origin:'own',audit_metadata:{gold_families_v1:{release:'GOLD-FAMILIES-T11-0.1.0',map_version:'GOLD-MAP-0.5.0',activation_status:'staged',link_status:'direct',source_version_id:versionId,canonical_family_key:'GF-T11-SYNTHETIC',rule_id:anchor}},...extra});
const now=Date.parse('2026-12-05T12:00:00Z'),day=86400000;
const familyRow=(id:number,family='GF-T11-F'+id,rule=anchor)=>row(id,{audit_metadata:{gold_families_v1:{...row(id).audit_metadata.gold_families_v1,canonical_family_key:family,rule_id:rule}}});
const topicCatalog=(topic:number)=>({id:'topic-'+topic,topicNumber:topic,status:'published',documents:[{kind:'manual',current:{id:'manual-'+topic,status:'published'}}]});
const topicRow=(id:number,topic:number)=>{
 const prefix='T'+String(topic).padStart(2,'0');
 return row(id,{study_topic_id:'topic-'+topic,audit_metadata:{gold_families_v1:{...row(id).audit_metadata.gold_families_v1,
  release:'GOLD-FAMILIES-'+prefix+'-0.1.0',source_version_id:'manual-'+topic,canonical_family_key:'GF-'+prefix+'-F'+id,rule_id:prefix+'-E01-R001'}}});
};
const answer=(questionId:string,days:number,isCorrect:boolean,sessionId:string)=>({questionId,sessionId,isCorrect,answeredAt:new Date(now-days*day).toISOString()});
beforeEach(()=>{
 clearGoldPlanningIndex();
 vi.resetAllMocks();
 vi.spyOn(Date,'now').mockReturnValue(now);
 mocks.session.mockResolvedValue({user:{id:user}});
 mocks.origin.mockResolvedValue({userId:user,preference:'own'});
 mocks.origins.mockReturnValue(['own']);
 mocks.activity.mockResolvedValue([]);
 mocks.questions.mockResolvedValue([question('1'),question('2')]);
 mocks.practical.mockResolvedValue(new Set());
 mocks.catalog.mockResolvedValue([{id:'topic-11',topicNumber:11,status:'published',documents:[{kind:'manual',current:{id:versionId,status:'published'}}]}]);
 mocks.body.mockResolvedValue('### Título <a id="'+anchor+'"></a>');
 mocks.map.mockImplementation((r:{id:number})=>question(String(r.id)));
 const chain={select:mocks.select,eq:vi.fn(),is:vi.fn(),in:vi.fn(),order:vi.fn(),not:mocks.not,filter:mocks.filter,range:mocks.range};
 for(const fn of [chain.select,chain.eq,chain.is,chain.in,chain.order,chain.not,chain.filter])fn.mockReturnValue(chain);
 mocks.access.mockResolvedValue({data:{enabled:true},error:null});
 mocks.from.mockImplementation((table:string)=>{
   if(table==='gold_pilot_access_v1')return {select:()=>({single:mocks.access})};
   if(table==='gold_training_questions_v1')return chain;
   throw Error('Unexpected raw bank access: '+table);
 });
 mocks.range.mockResolvedValue({data:[row(1),row(2)],error:null,count:2});
});
afterEach(()=>{clearGoldPlanningIndex();vi.restoreAllMocks();});
describe('GL-04 authenticated loader contract',()=>{
 it('loads the ordered guided route through the protected bank without requiring previous failures',async()=>{
  const p=await loadGoldSequentialCoach(user,20);
  expect(p.kind).toBe('study');expect(p.gold.route).toMatchObject({stage:'learning',topicNumber:11,checkedSections:0});
  expect(p.gold.objectiveLabel).toBe('Título');expect(p.theory.map(q=>q.id)).toEqual(['2','1']);
  expect(mocks.from).not.toHaveBeenCalledWith('preguntas');
 });
 it('projects only protected planning metadata and checks executable content on the server',async()=>{
  const p=await loadGoldSequentialCoach(user,20);
  expect(mocks.select).toHaveBeenCalledWith(GOLD_PLANNING_COLUMNS,{count:'exact'});
  expect(GOLD_PLANNING_COLUMNS.split(',')).toEqual(['id','study_topic_id','curriculum_key','opposition_id','audit_status','private_owner_user_id','question_origin','audit_metadata']);
  expect(mocks.select).not.toHaveBeenCalledWith('*',expect.anything());
  expect(mocks.not.mock.calls).toEqual(['pregunta','opcion_a','opcion_b','opcion_c','opcion_d'].map(column=>[column,'match','^[[:space:]]*$']));
  expect(mocks.filter).toHaveBeenCalledWith('respuesta_correcta','imatch','^[[:space:]]*[a-d1-4][[:space:]]*$');
  expect(mocks.map).not.toHaveBeenCalled();
  expect(p.theory).toEqual([{id:'2',planningOnly:true},{id:'1',planningOnly:true}]);
 });
 it('keeps the same route, evidence and question IDs with a compact index and full question bodies',async()=>{
  mocks.range.mockResolvedValue({data:[familyRow(1),familyRow(2),familyRow(3),familyRow(4)],error:null,count:4});
  mocks.activity.mockResolvedValue([answer('1',0,true,'s1'),answer('2',0,false,'s2')]);
  const full=await loadGoldPersonalCoach(user,20,new Set(),new Set(),true);
  mocks.map.mockClear();
  const compact=await loadGoldSequentialCoach(user,20);
  expect(compact).toEqual({...full,theory:full.theory.map(q=>({id:q.id,planningOnly:true}))});
  expect(mocks.map).not.toHaveBeenCalled();
 });
 it('fails closed if the compact projection is unavailable',async()=>{
  mocks.range.mockResolvedValue({data:null,error:Error('projection unavailable'),count:null});
  await expect(loadGoldSequentialCoach(user,20)).rejects.toThrow('projection unavailable');
  expect(mocks.select).not.toHaveBeenCalledWith('*',expect.anything());
  expect(mocks.from).not.toHaveBeenCalledWith('preguntas');
 });
 it('reuses all four pages of the 1971-item compact index but recalculates from confirmed activity',async()=>{
  mocks.catalog.mockResolvedValue(Array.from({length:34},(_,i)=>topicCatalog(i+1)));
  const rows=Array.from({length:1971},(_,i)=>topicRow(i+1,i%34+1));
  mocks.range.mockImplementation(async(start:number,end:number)=>({data:rows.slice(start,end+1),error:null,count:rows.length}));
  mocks.body.mockImplementation(async(version:string)=>'### Título <a id="T'+version.replace('manual-','').padStart(2,'0')+'-E01-R001"></a>');
  const first=await loadGoldSequentialCoach(user,20);
  expect(first.gold.eligible).toBe(1971);
  expect(mocks.range.mock.calls).toEqual([[0,499],[500,999],[1000,1499],[1500,1999]]);
  mocks.activity.mockResolvedValue(first.theory.map(q=>answer(q.id,0,true,'confirmed')));
  const next=await loadGoldSequentialCoach(user,20);
  expect(next.gold.eligible).toBe(1971);
  expect(next.gold.planner?.signature).not.toBe(first.gold.planner?.signature);
  expect(next.theory.every(q=>!first.theory.some(old=>old.id===q.id))).toBe(true);
  expect(mocks.range).toHaveBeenCalledTimes(4);
  expect(mocks.activity).toHaveBeenCalledTimes(2);
  expect(mocks.access).toHaveBeenCalledTimes(4);
 });
 it('deduplicates concurrent protected index requests without sharing authorization or plans',async()=>{
  let finish!:(value:{data:ReturnType<typeof row>[];error:null;count:number})=>void;
  mocks.range.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  const first=loadGoldSequentialCoach(user,20),second=loadGoldSequentialCoach(user,30);
  await vi.waitFor(()=>expect(mocks.activity).toHaveBeenCalledTimes(2));
  await vi.waitFor(()=>expect(mocks.range).toHaveBeenCalledTimes(1));
  finish({data:[row(1),row(2)],error:null,count:2});
  const [a,b]=await Promise.all([first,second]);
  expect(a.budget).toBe(20);expect(b.budget).toBe(30);
  expect(mocks.range).toHaveBeenCalledTimes(1);
  expect(mocks.access).toHaveBeenCalledTimes(4);
 });
 it('refreshes the index at its TTL boundary and on explicit retry',async()=>{
  await loadGoldSequentialCoach(user,20);
  vi.mocked(Date.now).mockReturnValue(now+GOLD_PLANNING_INDEX_TTL_MS-1);
  await loadGoldSequentialCoach(user,20);
  expect(mocks.range).toHaveBeenCalledTimes(1);
  vi.mocked(Date.now).mockReturnValue(now+GOLD_PLANNING_INDEX_TTL_MS);
  await loadGoldSequentialCoach(user,20);
  expect(mocks.range).toHaveBeenCalledTimes(2);
  await loadGoldSequentialCoach(user,20,new Set(),new Set(),{freshIndex:true});
  expect(mocks.range).toHaveBeenCalledTimes(3);
 });
 it('invalidates the index when the account or question-origin preference changes',async()=>{
  await loadGoldSequentialCoach(user,20);
  mocks.origin.mockResolvedValue({userId:user,preference:'external'});
  mocks.origins.mockReturnValue(['academy','official']);
  mocks.range.mockResolvedValue({data:[row(3,{question_origin:'academy'})],error:null,count:1});
  expect((await loadGoldSequentialCoach(user,20)).theory.map(q=>q.id)).toEqual(['3']);
  mocks.session.mockResolvedValue({user:{id:'another-user'}});
  mocks.origin.mockResolvedValue({userId:'another-user',preference:'external'});
  mocks.range.mockResolvedValue({data:[row(4,{question_origin:'academy'})],error:null,count:1});
  expect((await loadGoldSequentialCoach('another-user',20)).theory.map(q=>q.id)).toEqual(['4']);
  expect(mocks.range).toHaveBeenCalledTimes(3);
 });
 it('invalidates the index when a manual version or practical exclusion changes',async()=>{
  await loadGoldSequentialCoach(user,20);
  mocks.catalog.mockResolvedValue([topicCatalog(11)]);
  mocks.range.mockResolvedValue({data:[topicRow(3,11),topicRow(4,11)],error:null,count:2});
  expect((await loadGoldSequentialCoach(user,20)).gold.manual?.versionId).toBe('manual-11');
  mocks.practical.mockResolvedValue(new Set(['3']));
  const next=await loadGoldSequentialCoach(user,20);
  expect(next.theory.map(q=>q.id)).toEqual(['4']);
  expect(mocks.range).toHaveBeenCalledTimes(3);
 });
 it('denies a warm-index request after revocation and fetches again after access is restored',async()=>{
  await loadGoldSequentialCoach(user,20);
  mocks.access.mockResolvedValue({data:{enabled:false},error:null});
  await expect(loadGoldSequentialCoach(user,20)).rejects.toThrow('no autorizado');
  expect(mocks.range).toHaveBeenCalledTimes(1);
  mocks.access.mockResolvedValue({data:{enabled:true},error:null});
  await loadGoldSequentialCoach(user,20);
  expect(mocks.range).toHaveBeenCalledTimes(2);
 });
 it('does not retain an incomplete or failed protected snapshot',async()=>{
  mocks.range.mockResolvedValueOnce({data:[row(1)],error:null,count:2});
  await expect(loadGoldSequentialCoach(user,20)).rejects.toThrow('Lectura incompleta');
  expect((await loadGoldSequentialCoach(user,20)).gold.eligible).toBe(2);
  expect(mocks.range).toHaveBeenCalledTimes(2);
 });
 it('does not replace a missing guided manual with practice or a different topic',async()=>{
  mocks.body.mockResolvedValue('### Otro apartado');
  await expect(loadGoldSequentialCoach(user,20)).rejects.toThrow('No se puede verificar el apartado');
 });
 it('does not move a missing first section behind a later valid heading',async()=>{
  mocks.range.mockResolvedValue({data:[familyRow(1,'GF-T11-F1'),familyRow(2,'GF-T11-F2','T11-E02-R002')],error:null,count:2});
  mocks.body.mockResolvedValue('### Segundo apartado <a id="T11-E02-R002"></a>');
  await expect(loadGoldSequentialCoach(user,20)).rejects.toThrow('No se puede verificar el apartado');
 });
 it('uses the owner-scoped activity reader and a confirmed reader heading',async()=>{
   const p=await loadGoldPersonalCoach(user,20);
   expect(mocks.activity).toHaveBeenCalledWith(user,{confirmedOnly:true});
   expect(mocks.questions).not.toHaveBeenCalled();
   expect(mocks.from).toHaveBeenCalledWith('gold_training_questions_v1');
   expect(mocks.from).not.toHaveBeenCalledWith('preguntas');
   expect(mocks.access).toHaveBeenCalledTimes(2);
   expect(p.gold.eligible).toBe(2);expect(p.theory).toHaveLength(1);
   expect(p.gold.manual).toEqual({topicNumber:11,anchor,versionId});
 });
 it.each([12,24,25,26,33,34])('loads an executable plan and exact manual for topic %i',async topic=>{
   mocks.catalog.mockResolvedValue([topicCatalog(topic)]);
   mocks.range.mockResolvedValue({data:[topicRow(1,topic)],error:null,count:1});
   const rule='T'+String(topic).padStart(2,'0')+'-E01-R001';
   mocks.body.mockResolvedValue('### Título <a id="'+rule+'"></a>');
   const p=await loadGoldPersonalCoach(user,20);
   expect(p.kind).toBe('practice');expect(p.theory.map(q=>q.id)).toEqual(['1']);
   expect(p.gold.manual).toEqual({topicNumber:topic,anchor:rule,versionId:'manual-'+topic});
   expect(p.gold.planner?.topics.find(t=>t.topicNumber===topic)).toMatchObject({availableFamilies:1,plannedQuestions:1});
   expect(mocks.access).toHaveBeenCalledTimes(2);
 });
 it.each([1506,1971])('reads all %i protected rows beyond 1000 and includes every topic',async count=>{
   mocks.catalog.mockResolvedValue(Array.from({length:34},(_,i)=>topicCatalog(i+1)));
   const rows=Array.from({length:count},(_,i)=>topicRow(i+1,i%34+1));
   mocks.range.mockImplementation(async(start:number,end:number)=>({data:rows.slice(start,end+1),error:null,count:rows.length}));
   mocks.body.mockImplementation(async(version:string)=>'### Título <a id="T'+version.replace('manual-','').padStart(2,'0')+'-E01-R001"></a>');
   const p=await loadGoldPersonalCoach(user,20);
   expect(mocks.range.mock.calls).toEqual([[0,499],[500,999],[1000,1499],[1500,1999]]);
   expect(p.gold.eligible).toBe(count);expect(p.gold.families).toBe(count);
   expect(p.gold.planner?.topics).toHaveLength(34);
   expect(p.gold.planner?.topics.every(topic=>topic.availableFamilies>=Math.floor(count/34))).toBe(true);
   expect(p.gold.planner?.topics.reduce((total,t)=>total+t.availableFamilies,0)).toBe(count);
   expect(mocks.questions).not.toHaveBeenCalled();
 });
 it('starts remaining protected pages concurrently and assembles the complete snapshot',async()=>{
   const rows=Array.from({length:1501},(_,i)=>familyRow(i+1));
   let release!:()=>void;
   const slow=new Promise<void>(resolve=>{release=resolve;});
   mocks.range.mockImplementation(async(start:number,end:number)=>{
     if(start===500)await slow;
     return {data:rows.slice(start,end+1),error:null,count:rows.length};
   });
   const pending=loadGoldPersonalCoach(user,20);
   await vi.waitFor(()=>expect(mocks.range.mock.calls).toEqual([[0,499],[500,999],[1000,1499],[1500,1999]]));
   release();
   expect((await pending).gold.eligible).toBe(1501);
 });
 it('rejects a later page error without returning a partial plan or using the ordinary bank',async()=>{
   const first=Array.from({length:500},(_,i)=>familyRow(i+1));
   mocks.range.mockResolvedValueOnce({data:first,error:null,count:1001})
    .mockResolvedValueOnce({data:null,error:Error('later page unavailable'),count:null});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('later page unavailable');
   expect(mocks.questions).not.toHaveBeenCalled();
 });
 it('excludes unpublished manuals, topics outside the syllabus and reserved or case questions from the expanded pool',async()=>{
   mocks.catalog.mockResolvedValue([topicCatalog(34),topicCatalog(35),{...topicCatalog(12),status:'draft'},
    {...topicCatalog(24),documents:[{kind:'manual',current:{id:'manual-24',status:'draft'}}]}]);
   const reserved=topicRow(2,34),privateRow=topicRow(3,34);
   const rows=[topicRow(1,34),{...reserved,audit_metadata:{...reserved.audit_metadata,normative_reservations:['pending']}},
    {...privateRow,private_owner_user_id:user},topicRow(4,34),topicRow(5,35),topicRow(6,12),topicRow(7,24)];
   mocks.practical.mockResolvedValue(new Set(['4']));
   mocks.range.mockResolvedValue({data:rows,error:null,count:rows.length});
   mocks.body.mockResolvedValue('### Título <a id="T34-E01-R001"></a>');
   const p=await loadGoldPersonalCoach(user,20);
   expect(p.gold.eligible).toBe(1);expect(p.theory.map(q=>q.id)).toEqual(['1']);
   expect(p.gold.manual?.topicNumber).toBe(34);
 });
 it('rejects another authenticated user before querying',async()=>{
   await expect(loadGoldPersonalCoach('other',20)).rejects.toThrow();
   expect(mocks.activity).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
 });
 it('does not request the ordinary bank when the protected pool is empty',async()=>{
   mocks.range.mockResolvedValue({data:[],error:null,count:0});
   const p=await loadGoldPersonalCoach(user,20);expect(p.kind).toBe('empty');expect(p.theory).toEqual([]);
   expect(mocks.questions).not.toHaveBeenCalled();
 });
 it('denies a disabled or ungranted user before reading the bank or activity',async()=>{
   mocks.access.mockResolvedValue({data:{enabled:false},error:null});
   expect(await checkGoldPilotAccess(user)).toBe(false);
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('no autorizado');
   expect(mocks.activity).not.toHaveBeenCalled();
   expect(mocks.from).not.toHaveBeenCalledWith('gold_training_questions_v1');
 });
 it('rejects a revoked grant before returning an already-read plan',async()=>{
   mocks.access.mockResolvedValueOnce({data:{enabled:true},error:null}).mockResolvedValueOnce({data:{enabled:false},error:null});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('no autorizado');
 });
 it('fails closed on a permissions or protected bank error',async()=>{
   mocks.access.mockResolvedValueOnce({data:null,error:Error('access unavailable')});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('access unavailable');
   mocks.range.mockResolvedValue({data:null,error:Error('bank unavailable'),count:null});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('bank unavailable');
   expect(mocks.questions).not.toHaveBeenCalled();
 });
 it('rejects malformed or duplicate protected rows rather than returning a partial plan',async()=>{
   mocks.range.mockResolvedValue({data:[row(1),row(1)],error:null,count:2});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('inconsistente');
 });
 it('keeps only locally validated mapped questions as defense in depth',async()=>{
   mocks.range.mockResolvedValue({data:[row(1),row(2,{audit_status:'pending'})],error:null,count:2});
   const p=await loadGoldPersonalCoach(user,20);expect(p.gold.eligible).toBe(1);expect(p.theory).toEqual([question('1')]);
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
 it('rebuilds the daily allocation when a teaching manual is unavailable instead of keeping its reserved rounds',async()=>{
   const rows=[familyRow(1,'GF-T11-REPAIR'),familyRow(2,'GF-T11-REPAIR'),
    ...Array.from({length:10},(_,i)=>familyRow(i+3,'GF-T11-NEW'+i,'T11-E02-R002'))];
   mocks.range.mockResolvedValue({data:rows,error:null,count:rows.length});
   mocks.activity.mockResolvedValue([answer('1',3,false,'failed-1'),answer('1',2,false,'failed-2')]);
   const before=await loadGoldPersonalCoach(user,20);
   expect(before.kind).toBe('study');
   const initial=before.gold.planner!;
   expect(initial.blocks[0].mode).toBe('study');
   mocks.body.mockResolvedValue('### Otro apartado');
   const after=await loadGoldPersonalCoach(user,20),replanned=after.gold.planner!;
   expect(after.kind).toBe('practice');expect(after.gold.manual).toBeNull();expect(after.gold.intervention).toBeNull();
   expect(replanned.blocks.every(block=>block.mode==='practice')).toBe(true);
   expect(replanned.signature).not.toBe(initial.signature);
   expect(replanned.lanes.find(l=>l.kind==='repair')!.plannedMinutes).toBeLessThan(initial.lanes.find(l=>l.kind==='repair')!.plannedMinutes);
   expect(replanned.lanes.find(l=>l.kind==='advance')!.plannedMinutes).toBeGreaterThan(initial.lanes.find(l=>l.kind==='advance')!.plannedMinutes);
   expect(replanned.plannedMinutes+replanned.estimatedCompletedMinutes).toBeLessThanOrEqual(20);
   expect(after.theory.map(q=>q.id)).toEqual(replanned.blocks[0].questionIds);
   expect(after.gold.memory?.selectedDue).toBe(1);
 });
 it('returns only the current block while retaining the rest of the daily proposal',async()=>{
   const rows=Array.from({length:14},(_,i)=>familyRow(i+1));
   mocks.range.mockResolvedValue({data:rows,error:null,count:rows.length});
   const p=await loadGoldPersonalCoach(user,20),daily=p.gold.planner!;
   expect(daily.blocks.length).toBeGreaterThan(1);
   expect(p.theory.map(q=>q.id)).toEqual(daily.blocks.find(block=>block.id===daily.nextBlockId)!.questionIds);
   expect(p.theory).toHaveLength(5);
   expect(p.estimatedMinutes).toBe(10);
   expect(new Set(p.theory.map(q=>q.id)).size).toBe(p.theory.length);
 });
 it('recomputes the remaining daily budget and resets accounting at the next study day',async()=>{
   const rows=Array.from({length:14},(_,i)=>familyRow(i+1));
   mocks.range.mockResolvedValue({data:rows,error:null,count:rows.length});
   mocks.activity.mockResolvedValue([answer('1',0,true,'today')]);
   const first=await loadGoldPersonalCoach(user,20),shorter=await loadGoldPersonalCoach(user,10);
   expect(first.gold.planner).toMatchObject({budgetMinutes:20,estimatedCompletedMinutes:2,remainingMinutes:18,answeredToday:1});
   expect(shorter.gold.planner).toMatchObject({budgetMinutes:10,estimatedCompletedMinutes:2,remainingMinutes:8});
   expect(shorter.gold.planner!.signature).not.toBe(first.gold.planner!.signature);
   vi.mocked(Date.now).mockReturnValue(now+day);
   const tomorrow=await loadGoldPersonalCoach(user,20);
   expect(tomorrow.gold.planner).toMatchObject({budgetMinutes:20,estimatedCompletedMinutes:0,remainingMinutes:20,answeredToday:0});
   expect(tomorrow.gold.planner!.dayKey).not.toBe(first.gold.planner!.dayKey);
   expect(tomorrow.gold.planner!.signature).not.toBe(first.gold.planner!.signature);
 });
 it('rejects an account or preference change during the read',async()=>{
   mocks.origin.mockResolvedValueOnce({userId:user,preference:'own'}).mockResolvedValueOnce({userId:user,preference:'all'});
   await expect(loadGoldPersonalCoach(user,20)).rejects.toThrow('contexto de estudio ha cambiado');
 });
});

describe('GL-TEMA-01 scoped planning',()=>{
 it('starts in the selected topic, shares the protected index and preserves the integral route',async()=>{
  mocks.catalog.mockResolvedValue([topicCatalog(1),topicCatalog(30)]);
  mocks.range.mockResolvedValue({data:[topicRow(1,1),topicRow(30,30)],error:null,count:2});
  mocks.body.mockImplementation(async(version:string)=>'### Título <a id="T'+version.replace('manual-','').padStart(2,'0')+'-E01-R001"></a>');
  const scoped=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30});
  expect(scoped.gold.eligible).toBe(1);
  expect(scoped.gold.manual?.topicNumber).toBe(30);
  expect(scoped.theory.map(q=>q.id)).toEqual(['30']);
  const full=await loadGoldSequentialCoach(user,20);
  expect(full.gold.eligible).toBe(2);
  expect(full.gold.manual?.topicNumber).toBe(1);
  expect(mocks.range).toHaveBeenCalledTimes(1);
 });
 it('uses shared confirmed history and never substitutes another topic when the selected one is empty',async()=>{
  mocks.catalog.mockResolvedValue([topicCatalog(1),topicCatalog(30)]);
  mocks.range.mockResolvedValue({data:[topicRow(1,1),topicRow(30,30)],error:null,count:2});
  mocks.body.mockImplementation(async(version:string)=>'### Título <a id="T'+version.replace('manual-','').padStart(2,'0')+'-E01-R001"></a>');
  mocks.activity.mockResolvedValue([answer('30',0,true,'confirmed')]);
  const scoped=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30});
  expect(scoped.gold.route?.checkedSections).toBe(1);
  const empty=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:29});
  expect(empty.gold.eligible).toBe(0);
  expect(empty.gold.route?.stage).toBe('unavailable');
  expect(empty.theory).toEqual([]);
  expect(mocks.activity).toHaveBeenCalledWith(user,{confirmedOnly:true});
 });
 it('rejects invalid topic numbers',async()=>{
  for(const topicNumber of [0,35,1.5,NaN])await expect(loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber})).rejects.toThrow('Tema GOLD no válido');
  expect(mocks.range).not.toHaveBeenCalled();
 });
});

describe('GL-TEMA-02 published topic choices',()=>{
 it('exposes only published topics with eligible material, including while planning one topic',async()=>{
  mocks.catalog.mockResolvedValue([{...topicCatalog(1),title:'Constitución'},{...topicCatalog(30),title:'Acto administrativo'},topicCatalog(29),{...topicCatalog(3),status:'draft'}]);
  mocks.range.mockResolvedValue({data:[topicRow(1,1),topicRow(30,30),topicRow(3,3)],error:null,count:3});
  mocks.body.mockImplementation(async(version:string)=>'### Título <a id="T'+version.replace('manual-','').padStart(2,'0')+'-E01-R001"></a>');
  const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30});
  expect(p.gold.topicChoices).toEqual([{topicNumber:1,title:'Constitución'},{topicNumber:30,title:'Acto administrativo'}]);
  expect(p.gold.planner?.topics.map(t=>t.topicNumber)).toEqual([30]);
  expect(p.theory.map(q=>q.id)).toEqual(['30']);
 });
});

describe('GL-TEMA-04 published epigraphs and knowledge',()=>{
 const detailRow=(id:number,rule:string)=>{const r=topicRow(id,30);return {...r,audit_metadata:{gold_families_v1:{...r.audit_metadata.gold_families_v1,rule_id:rule}}};};
 const body='## 1. Concepto (E01)\n### 1.1. Definición <a id="T30-E01-R001"></a>'+'\x60R001\x60'+
 '\n### 1.2. Rasgos <a id="T30-E01-R002"></a>\n### Sin preguntas <a id="T30-E01-R009"></a>'+
 '\n## 2. Eficacia (E02)\n**2.1. Efectos** <a id="T30-E02-R003"></a>';
 beforeEach(()=>{
   mocks.catalog.mockResolvedValue([topicCatalog(30),topicCatalog(1)]);
   mocks.range.mockResolvedValue({data:[topicRow(1,1),detailRow(30,'T30-E01-R001'),detailRow(31,'T30-E01-R002'),detailRow(32,'T30-E02-R003')],error:null,count:4});
   mocks.body.mockImplementation(async(version:string)=>version==='manual-30'?body:'### Constitución <a id="T01-E01-R001"></a>');
 });
 it('lists only linked published rules in manual order, and preserves the same catalog within a detail',async()=>{
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30,epigraph:'E02'});
   expect(p.gold.sectionChoices).toEqual([
    {epigraph:'E01',title:'1. Concepto',knowledge:[{anchor:'T30-E01-R001',title:'1.1. Definición'},{anchor:'T30-E01-R002',title:'1.2. Rasgos'}]},
    {epigraph:'E02',title:'2. Eficacia',knowledge:[{anchor:'T30-E02-R003',title:'2.1. Efectos'}]},
   ]);
   expect(p.gold.eligible).toBe(1);expect(p.theory.map(q=>q.id)).toEqual(['32']);
   expect(mocks.body).toHaveBeenCalledTimes(1);
 });
 it('isolates the selected rule and rebuilds from shared evidence without silently widening scope',async()=>{
   const scope={topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'};
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),scope);
   expect(p.gold.manual?.anchor).toBe(scope.anchor);expect(p.theory.map(q=>q.id)).toEqual(['31']);
   mocks.activity.mockResolvedValue([answer('31',0,true,'confirmed')]);
   const checked=await loadGoldSequentialCoach(user,20,new Set(),new Set(),scope);
   expect(checked.gold.route).toMatchObject({stage:'complete',checkedSections:1,totalSections:1});
   expect(checked.gold.manual?.anchor).toBe(scope.anchor);expect(checked.theory).toEqual([]);
   const topic=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30});
   expect(topic.gold.route?.checkedSections).toBe(1);expect(topic.gold.manual?.anchor).toBe('T30-E01-R001');
   const stale=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{...scope,anchor:'T30-E01-R009'});
   expect(stale.gold.route?.stage).toBe('unavailable');expect(stale.theory).toEqual([]);
   expect(mocks.range).toHaveBeenCalledTimes(1);
 });
 it('preserves a real manual heading grouping two epigraphs without inventing separate titles',async()=>{
   const r1=detailRow(30,'T30-E02-R001'),r2=detailRow(31,'T30-E03-R002'),r3=detailRow(32,'T30-E04-R003');
   mocks.range.mockResolvedValue({data:[r1,r2,r3],error:null,count:3});
   mocks.body.mockResolvedValue('## 2. Producción y contenido (E02 y E03)\n### Producción <a id="T30-E02-R001"></a>\n### Contenido <a id="T30-E03-R002"></a>\n## 3. Motivación (E04)\n### Regla <a id="T30-E04-R003"></a>');
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30,epigraph:'E02+E03'});
   expect(p.gold.sectionChoices?.[0]).toEqual({epigraph:'E02+E03',title:'2. Producción y contenido',knowledge:[{anchor:'T30-E02-R001',title:'Producción'},{anchor:'T30-E03-R002',title:'Contenido'}]});
   expect(p.gold.eligible).toBe(2);
   const exact=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30,epigraph:'E02+E03',anchor:'T30-E03-R002'});
   expect(exact.theory.map(q=>q.id)).toEqual(['31']);
 });
 it('rejects mismatched identifiers and duplicate anchors are never selectable',async()=>{
   await expect(loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30,epigraph:'E02',anchor:'T30-E01-R002'})).rejects.toThrow('Ámbito de estudio');
   mocks.body.mockResolvedValue(body+'\n### Duplicado <a id="T30-E01-R002"></a>');
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   expect(p.gold.route?.stage).toBe('unavailable');
   expect(p.gold.sectionChoices?.flatMap(s=>s.knowledge).some(k=>k.anchor==='T30-E01-R002')).toBe(false);
 });
});

describe('GL-TEMA-05 shared map',()=>{
 it('keeps global family counts and evidence stable when planning an individual rule, with no extra manual fetches',async()=>{
   mocks.catalog.mockResolvedValue([{...topicCatalog(1),title:'Constitución'},{...topicCatalog(30),title:'Acto administrativo'},topicCatalog(29)]);
   const second=topicRow(31,30);second.audit_metadata.gold_families_v1.rule_id='T30-E01-R002';
   mocks.range.mockResolvedValue({data:[topicRow(1,1),topicRow(30,30),second],error:null,count:3});
   mocks.body.mockImplementation(async(version:string)=>version==='manual-30'?'## 1. Concepto (E01)\n### Definición <a id="T30-E01-R001"></a>\n### Rasgos <a id="T30-E01-R002"></a>':'### Constitución <a id="T01-E01-R001"></a>');
   mocks.activity.mockResolvedValue([answer('1',3,false,'s1'),answer('30',3,true,'s2')]);
   const options={mapDeferredFocusIds:new Set<string>()};
   const integral=await loadGoldSequentialCoach(user,20,new Set(),new Set(),options);
   const detail=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{...options,topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   const g=integral.gold.knowledgeMap!,d=detail.gold.knowledgeMap!;
   expect(g.overall).toMatchObject({total:3,unseen:1,difficulty:1,initial:1,reviewDue:2});
   expect(d.overall).toEqual(g.overall);expect(d.topics).toEqual(g.topics);
   expect(d.topics.find(t=>t.topicNumber===29)?.counts.total).toBe(0);
   expect(d.detail?.sections[0].rules.map(r=>[r.anchor,r.counts.total,r.counts.answeredQuestions])).toEqual([['T30-E01-R001',1,1],['T30-E01-R002',1,0]]);
   expect(detail.gold.eligible).toBe(1);expect(mocks.range).toHaveBeenCalledTimes(1);expect(mocks.body).toHaveBeenCalledTimes(2);
 });
});

describe('GL-TEMA-06 scoped review calendar and blocks',()=>{
 it('uses the full family schedule across rules but assigns only due questions from the requested rule',async()=>{
   mocks.catalog.mockResolvedValue([topicCatalog(1),topicCatalog(30)]);
   const first=topicRow(30,30),variant=topicRow(31,30);
   variant.audit_metadata.gold_families_v1.canonical_family_key=first.audit_metadata.gold_families_v1.canonical_family_key;
   variant.audit_metadata.gold_families_v1.rule_id='T30-E01-R002';
   mocks.range.mockResolvedValue({data:[topicRow(1,1),first,variant,topicRow(32,30)],error:null,count:4});
   mocks.body.mockImplementation(async(version:string)=>version==='manual-30'?'## 1. Concepto (E01)\n### Definición <a id="T30-E01-R001"></a>\n### Rasgos <a id="T30-E01-R002"></a>':'### Constitución <a id="T01-E01-R001"></a>');
   mocks.activity.mockResolvedValue([answer('30',3,true,'s1'),answer('1',3,false,'s2')]);
   const options={reviewOnly:true as const,topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002',examDay:'2026-12-10'};
   const review=await loadGoldSequentialCoach(user,20,new Set(),new Set(),options);
   expect(review.gold.reviewOnly).toBe(true);
   expect(review.gold.reviewOverview).toMatchObject({observed:1,available:1,limitedEvidence:1,dueVariantAvailable:1,examPriority:true});
   expect(review.theory.map(q=>q.id)).toEqual(['31']);
   expect(review.kind).toBe('practice');expect(review.gold.route).toBeUndefined();
   const global=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{reviewOnly:true});
   expect(global.theory.map(q=>q.id)).toContain('1');expect(global.theory.map(q=>q.id)).not.toContain('32');
   expect(mocks.body).toHaveBeenCalledTimes(1);expect(mocks.range).toHaveBeenCalledTimes(1);
   const full=await loadGoldSequentialCoach(user,20);
   expect(full.gold.reviewOnly).toBeUndefined();expect(full.gold.route).toBeDefined();
 });
 it('does not replace an unavailable or unseen rule with a discovery block',async()=>{
   mocks.catalog.mockResolvedValue([topicCatalog(30)]);
   mocks.range.mockResolvedValue({data:[topicRow(30,30)],error:null,count:1});
   mocks.body.mockResolvedValue('### Definición <a id="T30-E01-R001"></a>');
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{reviewOnly:true,topicNumber:30});
   expect(p.kind).toBe('waiting');expect(p.theory).toEqual([]);expect(p.gold.reviewOverview?.available).toBe(0);
   const empty=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{reviewOnly:true,topicNumber:30,epigraph:'E01',anchor:'T30-E01-R009'});
   expect(empty.kind).toBe('empty');expect(empty.theory).toEqual([]);
 });
});

describe('GL-TEMA-QA canonical evidence across scopes',()=>{
 it('does not re-teach a correct redundant unit or offer an early review after selecting a different rule',async()=>{
   mocks.catalog.mockResolvedValue([topicCatalog(30)]);
   const first=topicRow(30,30),second=topicRow(31,30);
   const g=first.audit_metadata.gold_families_v1,h=second.audit_metadata.gold_families_v1;
   Object.assign(g,{redundancy_candidate:{group_id:'same-unit'}});
   Object.assign(h,{canonical_family_key:g.canonical_family_key,rule_id:'T30-E01-R002',redundancy_candidate:{group_id:'same-unit'}});
   mocks.range.mockResolvedValue({data:[first,second],error:null,count:2});
   mocks.body.mockResolvedValue('## Concepto (E01)\n### Definición <a id="T30-E01-R001"></a>\n### Rasgos <a id="T30-E01-R002"></a>');
   mocks.activity.mockResolvedValue([answer('30',0,true,'s1')]);
   const options={topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'};
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),options);
   expect(p.gold.route).toMatchObject({stage:'complete',checkedSections:1,totalSections:1});
   expect(p.theory).toEqual([]);
   mocks.activity.mockResolvedValue([answer('30',3,true,'s1')]);
   const due=await loadGoldSequentialCoach(user,20,new Set(),new Set(),options);
   expect(due.gold.route?.stage).toBe('review');
   expect(due.theory.map(q=>q.id)).toEqual(['31']);
   const deferred=await loadGoldSequentialCoach(user,20,new Set(),new Set(['30']),options);
   expect(deferred.theory).toEqual([]);
 });
 it('still requires correction of a local failed item despite a related correct response',async()=>{
   mocks.catalog.mockResolvedValue([topicCatalog(30)]);
   const first=topicRow(30,30),second=topicRow(31,30);
   const g=first.audit_metadata.gold_families_v1,h=second.audit_metadata.gold_families_v1;
   Object.assign(g,{redundancy_candidate:{group_id:'same-unit'}});
   Object.assign(h,{canonical_family_key:g.canonical_family_key,rule_id:'T30-E01-R002',redundancy_candidate:{group_id:'same-unit'}});
   mocks.range.mockResolvedValue({data:[first,second],error:null,count:2});
   mocks.body.mockResolvedValue('## Concepto (E01)\n### Definición <a id="T30-E01-R001"></a>\n### Rasgos <a id="T30-E01-R002"></a>');
   mocks.activity.mockResolvedValue([answer('30',2,true,'s1'),answer('31',1,false,'s2')]);
   const p=await loadGoldSequentialCoach(user,20,new Set(),new Set(),{topicNumber:30,epigraph:'E01',anchor:'T30-E01-R002'});
   expect(p.kind).toBe('study');expect(p.theory.map(q=>q.id)).toEqual(['31']);
 });
});

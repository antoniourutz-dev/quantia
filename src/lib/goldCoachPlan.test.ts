import {describe,it,expect} from 'vitest';
import type {Question} from '../types';
import {goldEligibleRow,hasGoldManualAnchor,goldManualHeading,goldTeachingSection,buildGoldCoachPlan,GOLD_CURRICULUM,GOLD_OPPOSITION,type GoldEligible,type GoldManual} from './goldCoachPlan';
const manual:GoldManual={topicId:'topic-11',topicNumber:11,versionId:'manual-v1'};
const g={release:'GOLD-FAMILIES-T11-0.1.0',map_version:'GOLD-MAP-0.5.0',activation_status:'staged',link_status:'direct',source_version_id:manual.versionId,canonical_family_key:'GF-T11-SYNTHETIC',rule_id:'T11-E01-R001'};
const row=(patch:Record<string,unknown>={},gold:Record<string,unknown>={},audit:Record<string,unknown>={})=>({id:1,curriculum_key:GOLD_CURRICULUM,opposition_id:GOLD_OPPOSITION,study_topic_id:manual.topicId,audit_status:'approved',private_owner_user_id:null,question_origin:'own',...patch,audit_metadata:{...audit,gold_families_v1:{...g,...gold}}});
const topicFixture=(topicNumber:number)=>{
 const prefix='T'+String(topicNumber).padStart(2,'0');
 const current={topicNumber,topicId:'topic-'+topicNumber,versionId:'manual-'+topicNumber};
 return {manual:current,row:row({study_topic_id:current.topicId},{release:'GOLD-FAMILIES-'+prefix+'-0.1.0',source_version_id:current.versionId,canonical_family_key:'GF-'+prefix+'-SYNTHETIC',rule_id:prefix+'-E01-R001'})};
};
const eligible=(id:string,family='GF-T11-SYNTHETIC'):GoldEligible=>({...goldEligibleRow(row({id}),manual,new Set())!,family});
const q=(id:string):Question=>({id,number:null,text:'Pregunta '+id,options:[],correctAnswer:'a',explanation:'',syllabus:'specific',category:null,questionScope:'specific'});
const now=Date.parse('2026-12-03T12:00:00Z'),day=86400000;
const e=(questionId:string,days:number,isCorrect:boolean,sessionId='s')=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});
describe('GL-04 guarded adapter',()=>{
 it('maps only explicit staged release and exact manual version',()=>expect(goldEligibleRow(row(),manual,new Set())).toMatchObject({id:'1',family:g.canonical_family_key,manualAnchor:g.rule_id,versionId:manual.versionId,operation:null}));
 it('rejects private, wrong opposition, unapproved and outside topic rows',()=>{
  for(const patch of [{private_owner_user_id:'another-user'},{opposition_id:'wrong'},{audit_status:'pending'},{study_topic_id:'wrong'},{curriculum_key:'other'}])
   expect(goldEligibleRow(row(patch),manual,new Set())).toBeNull();
  for(const topic of [0,35,12.5,NaN]){
   const fixture=topicFixture(topic);
   expect(goldEligibleRow(fixture.row,fixture.manual,new Set())).toBeNull();
  }
 });
 it.each([12,24,25,26,33,34])('admits topic %i only with its own release, family and published manual version',topic=>{
  const fixture=topicFixture(topic),prefix='T'+String(topic).padStart(2,'0');
  const item=goldEligibleRow(fixture.row,fixture.manual,new Set());
  expect(item).toMatchObject({topicNumber:topic,family:'GF-'+prefix+'-SYNTHETIC',manualAnchor:prefix+'-E01-R001',versionId:fixture.manual.versionId});
  expect(goldEligibleRow(fixture.row,{...fixture.manual,versionId:'old'},new Set())).toBeNull();
  expect(goldEligibleRow({...fixture.row,audit_metadata:{gold_families_v1:g}},fixture.manual,new Set())).toBeNull();
  expect(goldEligibleRow(fixture.row,fixture.manual,new Set(['1']))).toBeNull();
 });
 it('rejects stale map, manual version, release and invalid anchor',()=>{
  for(const patch of [{map_version:'old'},{source_version_id:'old'},{release:'other'},{rule_id:'T10-E01-R001'},{link_status:'partial'}])
    expect(goldEligibleRow(row({},patch),manual,new Set())).toBeNull();
 });
 it('excludes case, regulatory and other explicit reservation flags',()=>{
  expect(goldEligibleRow(row(),manual,new Set(['1']))).toBeNull();
  expect(goldEligibleRow(row({},{normative_reservation:'pending'}),manual,new Set())).toBeNull();
  expect(goldEligibleRow(row({},{documentary_reservation:'pending'}),manual,new Set())).toBeNull();
  expect(goldEligibleRow(row({},{},{regulatory_reserve:'pending'}),manual,new Set())).toBeNull();
  expect(goldEligibleRow(row({},{},{usage_kind:'assessment'}),manual,new Set())).toBeNull();
 });
 it('only accepts an actual reader heading anchor',()=>{
  expect(hasGoldManualAnchor('### Título <a id="T11-E01-R001"></a>','T11-E01-R001')).toBe(true);
  expect(hasGoldManualAnchor('text <a id="T11-E01-R001"></a>','T11-E01-R001')).toBe(false);
  expect(hasGoldManualAnchor('### Título <a id="T11-E01-R002"></a>','T11-E01-R001')).toBe(false);
 });
 it.each([
  ['T33-E01-R069','Art.59 Ley3/2022 — actos y recursos (nueva regla R069)',''],
  ['T33-E02-R070','Tramitación de revisión (apoyo didáctico, R070)',''],
  ['T33-E02-R071','Funcionamiento consultivo (Ley9/2004, arts.26–27, R071)',''],
  ['T34-E02-R073','Acción de regreso: garantías de decisión (R073)','`R073`'],
 ])('accepts the exact immutable bold title for %s', (anchor,title,code)=>{
  const body='Texto anterior.\r\n\r\n**'+title+'** <a id="'+anchor+'"></a>'+code+'\r\n\r\nContenido.';
  expect(hasGoldManualAnchor(body,anchor)).toBe(true);
  expect(goldManualHeading(body,anchor)).toBe(title);
 });
 it('rejects duplicate anchors, ordinary paragraphs, inline emphasis and mismatched rule codes',()=>{
  const anchor='T34-E02-R073',tag='<a id="'+anchor+'"></a>',heading='### Título '+tag;
  for(const body of [heading+'\n'+heading,heading+'\nTexto '+tag,'Texto '+tag,'Texto **Título** '+tag,
   '**Título** '+tag+' texto adicional','**Título** '+tag+'`R072`','**   ** '+tag,'**Título** '+tag+tag]){
   expect(hasGoldManualAnchor(body,anchor)).toBe(false);
   expect(goldManualHeading(body,anchor)).toBeNull();
  }
 });
 it('uses only authorized IDs and builds an executable theory plan',()=>{
  const plan=buildGoldCoachPlan([q('1'),q('2')],[eligible('1'),eligible('2'),eligible('3','other')],[],10,now);
  expect(plan.theory).toHaveLength(1);expect(plan.theory[0].id).toBe('1');
  expect(plan.gold.eligible).toBe(2);expect(plan.gold.families).toBe(1);expect(plan.gold.manual?.anchor).toBe(g.rule_id);
  expect(plan.case).toBeNull();expect(plan.kind).toBe('practice');
 });
 it('uses the independent variant of a failed family',()=>{
  const plan=buildGoldCoachPlan([q('1'),q('2')],[eligible('1'),eligible('2')],[e('1',2,false)],10,now);
  expect(plan.theory.map(q=>q.id)).toEqual(['2']);expect(plan.gold.reasons.repair).toBe(1);
 });
 it('selects a teaching strategy from the exact repeatedly failed question, not the next practice variant',()=>{
  const failed={...q('1'),text:'¿Qué órgano ejerce esta función?'};
  const alternative={...q('2'),text:'¿Qué plazo corresponde?'};
  const plan=buildGoldCoachPlan([failed,alternative],[eligible('1'),eligible('2')],[e('1',2,false,'a'),e('1',1,false,'b')],10,now);
  expect(plan.kind).toBe('study');
  expect(plan.gold.intervention).toMatchObject({questionId:'1',diagnosis:{kind:'competence'}});
 });
 it('prioritizes an older due family instead of repeatedly recommending another manual',()=>{
  const questions=[q('1'),q('2')];
  const items=[eligible('1','GF-T11-A'),eligible('2','GF-T11-B')];
  const plan=buildGoldCoachPlan(questions,items,[e('1',2,false,'a'),e('1',1,false,'b'),e('2',10,true,'c')],10,now);
  expect(plan.kind).toBe('practice');expect(plan.theory[0].id).toBe('2');expect(plan.gold.memory?.selectedDue).toBe(1);expect(plan.gold.planner?.blocks.some(b=>b.kind==='repair')).toBe(true);
 });
 it('keeps server-deferred families out of the block even when the memory schedule is due',()=>{
  const plan=buildGoldCoachPlan([q('1'),q('2')],[eligible('1','GF-T11-A'),eligible('2','GF-T11-B')],[e('1',5,false,'a')],10,now,new Set(),new Set(['1']));
  expect(plan.theory.map(q=>q.id)).toEqual(['2']);expect(plan.gold.memory).toMatchObject({due:0,selectedDue:0,deferred:1});
 });
 it('never pads with excluded or unclassified items',()=>{
  const plan=buildGoldCoachPlan([q('1'),q('2')],[eligible('1')],[e('1',0,true)],10,now);
  expect(plan.kind).toBe('waiting');expect(plan.theory).toEqual([]);
  expect(buildGoldCoachPlan([q('1')],[],[],10,now).kind).toBe('empty');
 });
 it('reopens repeated-item retention after three days without changing conventional stats',()=>{
  const plan=buildGoldCoachPlan([q('1')],[eligible('1')],[e('1',6,true,'a'),e('1',3,true,'b')],10,now);
  expect(plan.theory.map(q=>q.id)).toEqual(['1']);expect(plan.gold.reasons.retention).toBe(1);
  expect(buildGoldCoachPlan([q('1')],[eligible('1')],[e('1',6,true,'a'),e('1',2,true,'b')],10,now).theory).toEqual([]);
 });
 it('does not reopen a teaching intervention already answered today',()=>{
  const plan=buildGoldCoachPlan([q('1'),q('2')],[eligible('1','GF-T11-A'),eligible('2','GF-T11-B')],
   [e('1',2,false,'a'),e('1',1,false,'b'),e('1',0,false,'c')],10,now);
  expect(plan.kind).toBe('practice');expect(plan.theory.map(q=>q.id)).toEqual(['2']);expect(plan.gold.intervention).toBeNull();
 });
 it('executes only the next planned block, preserving the rest for later',()=>{
  const items=Array.from({length:12},(_,i)=>eligible(String(i+1),'GF-T11-'+i));
  const plan=buildGoldCoachPlan(items.map(x=>q(x.id)),items,[],30,now);
  expect(plan.gold.planner?.blocks.length).toBeGreaterThan(1);
  expect(plan.theory.map(q=>q.id)).toEqual(plan.gold.planner?.blocks[0].questionIds);
  expect(plan.theory.length).toBeLessThanOrEqual(5);expect(plan.estimatedMinutes).toBe(10);
 });
 it('reserves the same independent section shape as the server, with focus answered last',()=>{
  const focus=eligible('10','GF-T11-A');
  const items=[focus,eligible('2','GF-T11-A'),eligible('3','GF-T11-A'),eligible('4','GF-T11-A'),
   eligible('5','GF-T11-B'),eligible('6','GF-T11-C'),eligible('7','GF-T11-D')];
  expect(goldTeachingSection(items,focus)).toEqual(['2','3','5','6','10']);
 });
});

describe('GOLD coach after the daily goal',()=>{
 it.each([20,60])('proposes an executable next block at %i minutes even when the student has worked for 72 estimated minutes',minutes=>{
  const items=Array.from({length:60},(_,i)=>eligible(String(i+1),'GF-T11-EXTRA-'+i));
  const activity=items.slice(0,36).map((x,i)=>e(x.id,0,true,'today-'+i));
  const plan=buildGoldCoachPlan(items.map(x=>q(x.id)),items,activity,minutes,now);
  expect(plan.kind).toBe('practice');expect(plan.budget).toBe(minutes);
  expect(plan.gold.planner).toMatchObject({additionalMode:true,estimatedCompletedMinutes:72,budgetMinutes:minutes,remainingMinutes:0});
  expect(plan.theory.map(x=>x.id)).toEqual(plan.gold.planner?.blocks[0].questionIds);
  expect(plan.theory.every(x=>Number(x.id)>36)).toBe(true);
 });
});

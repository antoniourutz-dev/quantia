import { describe,it,expect } from 'vitest';
import { parseStudyAtlas } from '../studyTopics/atlas';
import t01 from '../studyTopics/fixtures/T01_ESKEMA_v0.6.json';
import t12 from './fixtures/T12_source_excerpt.json';
import { activityFor,bankSelection,bindConcept,gradeMultiCase } from './atlasLearningAdapter';
import { conceptKey,learningPlan,localDay,projectLearning,type ActivityRef,type EvidenceEvent } from './learningEngine';

const a01=parseStudyAtlas(t01,{topicId:t01.topic_id,topicCode:t01.topic_code})!;
const a12=parseStudyAtlas(t12,{topicId:t12.topic_id,topicCode:t12.topic_code})!;
const chair=bindConcept(a12,{id:'chair',sheetId:'T12-ESK-009',anchor:'T12-E01-R010',label:'Asiento'});
const keyboard=bindConcept(a12,{id:'keyboard',sheetId:'T12-ESK-009',anchor:'T12-E01-R010',label:'Teclado'});
const windowPoint=bindConcept(a12,{id:'window',sheetId:'T12-ESK-010',anchor:'T12-E01-R011',label:'Ventana'});
const constitution=bindConcept(a01,{id:'guarantees',sheetId:'T01-ESK-001',anchor:'T01-E01-R010',label:'Garantías art. 53.1'});
const activity=(id:string,kind:ActivityRef['kind'],pool:ActivityRef['pool']='practice',assessment:ActivityRef['assessment']='objective')=>activityFor(chair,{id,version:'1',kind,pool,assessment});
const recall=activity('r1','recall'),recognition=activity('e1','recognition'),self=activity('self','recall','practice','self');
const delayed1=activity('d1','delayed','reserved'),delayed2=activity('d2','delayed','reserved'),delayed3=activity('d3','delayed','reserved'),delayed4=activity('d4','delayed','reserved'),transfer=activity('t1','transfer','reserved');
const catalog=[recall,recognition,self,delayed1,delayed2,delayed3,delayed4,transfer];
const day=(n:number)=>new Date(Date.UTC(2026,11,n,12)).toISOString();
const event=(a:ActivityRef,id:string,n:number,result:EvidenceEvent['result']='pass',assisted=false):EvidenceEvent=>({id,attemptId:id,activityId:a.id,activityVersion:a.version,concept:a.concept,at:day(n),result,assisted});
const project=(events:EvidenceEvent[],now=day(30))=>projectLearning(catalog,events,now)[0];
describe('Common pedagogy kernel',()=>{
 it('binds distinct real topics and sub-concepts without special-casing topic numbers',()=>{
  expect(a01).toBeTruthy();expect(a12).toBeTruthy();
  expect(chair.ref.anchor).toBe(keyboard.ref.anchor);
  expect(conceptKey(chair.ref)).not.toBe(conceptKey(keyboard.ref));
  expect(conceptKey(chair.ref)).not.toBe(conceptKey(constitution.ref));
  const other=activityFor(constitution,{id:'r1',version:'1',kind:'recall',assessment:'objective',pool:'practice'});
  const states=projectLearning([...catalog,other],[event(recall,'a',1,'fail'),event(other,'b',1)],day(1));
  expect(states.find(s=>s.concept.topic===a01.topic_code)?.lastObjectiveResult).toBe('pass');
  expect(states.find(s=>s.concept.topic===a12.topic_code)?.lastObjectiveResult).toBe('fail');
 });
 it('never promotes recognition, self-ratings or assisted attempts to mastery or a review schedule',()=>{
  const s=project([event(recognition,'a',1),event(self,'b',1),event(recall,'c',1,'pass',true)]);
  expect(s.dueDay).toBeNull();expect(s.selfAttempts).toBe(1);expect(s.lastObjectiveResult).toBeNull();
  expect(s.counts.recall.firstUnassistedPasses).toBe(0);
 });
 it('moves through 1,3,7,14 successive calendar days only with new due reserved passes',()=>{
  const events=[event(recall,'a',1),event(delayed1,'b',2),event(delayed2,'c',5),event(delayed3,'d',12),event(delayed4,'e',26)];
  expect(project(events.slice(0,1)).dueDay).toBe('2026-12-02');
  expect(project(events.slice(0,2)).dueDay).toBe('2026-12-05');
  expect(project(events.slice(0,3)).dueDay).toBe('2026-12-12');
  expect(project(events.slice(0,4)).dueDay).toBe('2026-12-26');
  expect(project(events).dueDay).toBe('2027-01-09');
  expect(project(events).delayedIndependentPasses).toBe(4);
 });
 it('does not extend intervals on early or previously seen items',()=>{
  const events=[event(recall,'a',1),event(delayed1,'b',1),event(delayed1,'c',2)];
  const s=project(events);
  expect(s.stage).toBe(0);expect(s.dueDay).toBe('2026-12-02');expect(s.delayedIndependentPasses).toBe(0);
  expect(learningPlan(catalog,[s],day(2))[0].activity?.id).toBe('d2');
 });
 it('failure resets schedule and repeated success does not erase the weakness',()=>{
  const events=[event(recall,'a',1),event(delayed1,'b',2),event(delayed2,'c',5,'fail'),event(delayed2,'d',5)];
  const s=project(events);expect(s.stage).toBe(0);expect(s.dueDay).toBe('2026-12-06');expect(s.lastObjectiveResult).toBe('fail');
  expect(learningPlan(catalog,[s],day(5))[0].reason).toBe('recent-error');
 });
 it('deduplicates idempotent delivery and rejects conflicting or duplicated attempts',()=>{
  const e=event(recall,'a',1);
  expect(project([e,e]).counts.recall.attempts).toBe(1);
  expect(()=>project([e,{...e,result:'fail'}])).toThrow('Conflicting');
  expect(()=>project([e,{...e,id:'different'}])).toThrow('Duplicate concept');
  expect(project([event(delayed1,'b',2),e])).toEqual(project([e,event(delayed1,'b',2)]));
 });
 it('isolates version identities and rejects unknown activities and future events',()=>{
  const e=event(recall,'a',1);
  expect(()=>project([{...e,activityVersion:'2'}])).toThrow('Unknown');
  expect(()=>project([{...e,concept:{...e.concept,atlasVersion:'9.0'}}])).toThrow('Unknown');
  expect(()=>projectLearning(catalog,[e],day(0))).toThrow('Invalid evidence');
 });
 it('uses the learner calendar and does not infer a 24h interval across DST',()=>{
  expect(localDay('2026-03-28T23:30:00.000Z','Europe/Madrid')).toBe('2026-03-29');
  expect(localDay('2026-03-29T22:30:00.000Z','Europe/Madrid')).toBe('2026-03-30');
  expect(()=>localDay('2026-02-31T12:00:00.000Z','Europe/Madrid')).toThrow();
 });
 it('separates first independent transfer from repeated or assisted answers',()=>{
  expect(project([event(transfer,'a',1),event(transfer,'b',2)]).transferIndependentPasses).toBe(1);
  expect(project([event(transfer,'a',1,'pass',true),event(transfer,'b',2)]).transferIndependentPasses).toBe(0);
 });
 it('reports exhausted reserved pool without presenting old items as independent',()=>{
  const reduced=[recall,delayed1];const s=projectLearning(reduced,[event(recall,'a',1),event(delayed1,'b',2)],day(5));
  expect(learningPlan(reduced,s,day(5))[0]).toMatchObject({reason:'due',activity:null});
 });
 it('grades omissions, false alarms and rule selection separately',()=>{
  const targets=[{id:'chair',concept:chair.ref,violation:true,expectedRuleId:'1.e'},{id:'keyboard',concept:keyboard.ref,violation:true,expectedRuleId:'1.c'},{id:'window',concept:windowPoint.ref,violation:false}];
  const r=gradeMultiCase(targets,[{targetId:'chair',ruleId:'1.c'},{targetId:'window',ruleId:'2.c'}]);
  expect(r).toMatchObject({detected:1,correctRules:0,omitted:1,falseAlarms:1,wrongRules:1});
  expect(()=>gradeMultiCase(targets,[{targetId:'chair',ruleId:'1.e'},{targetId:'chair',ruleId:'1.e'}])).toThrow();
 });
 it('uses the actual published reader bridge and rejects draft or stale manual versions',()=>{
  const ctx={atlasRowStatus:'published',manualRowStatus:'published',currentManualId:a12.source.document_id,currentManualVersionId:a12.source.version_id};
  expect(bankSelection(a12,chair,ctx)).toEqual({anchor:chair.ref.anchor,title:'Art. '+chair.article,versionId:a12.source.version_id,version:a12.source.version,limit:10,mode:'ready'});
  expect(bankSelection(a12,chair,{...ctx,atlasRowStatus:'draft'})).toBeNull();
  expect(bankSelection(a12,chair,{...ctx,currentManualVersionId:'obsolete'})).toBeNull();
  expect(bankSelection(a01,chair,ctx)).toBeNull();
 });
});

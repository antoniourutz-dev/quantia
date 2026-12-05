import {describe,it,expect} from 'vitest';
import {buildGoldKnowledgeProfile,summarizeGoldKnowledge} from './goldKnowledgeProfile';
import {findGoldStudyIntervention,rankGoldCandidates,type PriorityQuestion,type PriorityCandidate} from './goldStudyPriority';
import type {ScoredActivity} from './c1CaseProgress';
const now=Date.parse('2026-12-05T12:00:00Z'),day=86400000;
const q=(id:string,extra:Partial<PriorityQuestion>={}):PriorityQuestion=>({id,family:'GF-T01-test',direct:true,reserved:false,inCase:false,assessment:false,historicalSignal:'unknown',manualAnchor:'T01-E01-R001',...extra});
const a=(questionId:string,sessionId:string,days:number,isCorrect:boolean):ScoredActivity=>({questionId,sessionId,answeredAt:new Date(now-days*day).toISOString(),isCorrect});
describe('GOLD 2.0 knowledge model',()=>{
 it('distinguishes unseen, initial and varied spaced evidence',()=>{
  const questions=[q('a',{operation:'reconocimiento'}),q('b',{operation:'aplicacion'}),q('c',{family:'GF-T02-unseen'})];
  const p=buildGoldKnowledgeProfile(questions,[a('a','s1',3,true)],now);
  expect(p.map(f=>f.status)).toEqual(['initial','unseen']);
  expect(buildGoldKnowledgeProfile(questions,[a('a','s1',3,true),a('b','s2',1,true)],now)[0].status).toBe('varied_spaced');
 });
 it('keeps repeated correct or redundant variants as initial evidence, not mastery',()=>{
  const questions=[q('a',{redundancyGroup:'same'}),q('b',{redundancyGroup:'same'})];
  const p=buildGoldKnowledgeProfile(questions,[a('a','s1',4,true),a('a','s2',2,true),a('b','s3',1,true)],now)[0];
  expect(p).toMatchObject({status:'initial',availableIndependentUnits:1,independentCorrectUnits:1,observedSessions:3,transferVerified:false});
 });
 it('reopens difficulties and excludes future, reserved and malformed attempts',()=>{
  const questions=[q('a'),q('b',{reserved:true}),q('c',{assessment:true})];
  const p=buildGoldKnowledgeProfile(questions,[a('a','s1',2,true),a('a','s2',1,false),a('a','s3',-1,true),a('b','s4',3,true),a('c','s5',3,true)],now);
  expect(p).toHaveLength(1);expect(p[0]).toMatchObject({status:'difficulty',reviewDue:true,independentWrongUnits:1});
  expect(summarizeGoldKnowledge(p,new Set(['GF-T01-test']))).toMatchObject({difficulty:1,reviewDue:0,deferred:1});
 });
 it('does not count an unobserved family as due',()=>{
  expect(buildGoldKnowledgeProfile([q('a')],[],now)[0]).toMatchObject({status:'unseen',lastEvidenceAt:null,reviewDue:false});
 });
 it('detects distinct independent errors in separate sessions and one section',()=>{
  const intervention=findGoldStudyIntervention([q('a'),q('b')],[a('a','s1',2,false),a('b','s2',1,false)],now);
  expect(intervention).toMatchObject({basis:'family_errors',failures:2,questionId:'b'});
 });
 it('does not infer persistent family errors from the same session, redundant units, other sections or corrected items',()=>{
  expect(findGoldStudyIntervention([q('a'),q('b')],[a('a','s1',2,false),a('b','s1',2,false)],now)).toBeNull();
  expect(findGoldStudyIntervention([q('a',{redundancyGroup:'g'}),q('b',{redundancyGroup:'g'})],[a('a','s1',2,false),a('b','s2',1,false)],now)).toBeNull();
  expect(findGoldStudyIntervention([q('a'),q('b',{manualAnchor:'T01-E01-R002'})],[a('a','s1',2,false),a('b','s2',1,false)],now)).toBeNull();
  expect(findGoldStudyIntervention([q('a'),q('b')],[a('a','s1',2,false),a('b','s2',1,false),a('a','s3',0,true)],now)).toBeNull();
 });
 it('retains the original same-item streak behavior',()=>{
  expect(findGoldStudyIntervention([q('a')],[a('a','s1',2,false),a('a','s2',1,false)],now)).toMatchObject({basis:'item_streak',failures:2});
 });
 it('prioritizes an eligible due review while keeping discovery in the block',()=>{
  const candidate=(family:string,reason:PriorityCandidate['reason'],reviewDueAt?:number):PriorityCandidate=>({family,questionId:family,reason,reviewDueAt,historicalSignal:'unknown',lastAnsweredAt:null});
  const ranked=rankGoldCandidates([candidate('repair','repair'),candidate('due','retention',now-1),candidate('new','discover')],3);
  expect(ranked.map(c=>c.family)).toEqual(['due','repair','new']);
 });
});

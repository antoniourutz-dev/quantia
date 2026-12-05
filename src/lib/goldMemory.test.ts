import {describe,it,expect} from 'vitest';
import {buildGoldMemory} from './goldMemory';
import type {FamilyQuestion} from './goldFamilyEvidence';
import type {ScoredActivity} from './c1CaseProgress';
const start=Date.parse('2026-10-01T10:00:00Z'),day=86400000;
const q=(id:string,extra:Partial<FamilyQuestion>={}):FamilyQuestion=>({id,family:'f',direct:true,reserved:false,inCase:false,assessment:false,...extra});
const a=(id:string,sessionId:string,d:number,isCorrect=true):ScoredActivity=>({questionId:id,sessionId,answeredAt:new Date(start+d*day).toISOString(),isCorrect});
const model=(qs:FamilyQuestion[],events:ScoredActivity[],d:number)=>buildGoldMemory(qs,events,start+d*day).get('f');
describe('GOLD-MEMORY experimental review ladder',()=>{
 it('starts a one-day review after a first correct answer or error',()=>{
  expect(model([q('a')],[a('a','1',0)],1)).toMatchObject({intervalDays:1,due:true,successfulRetrievals:1});
  expect(model([q('a')],[a('a','1',0,false)],0.9)).toMatchObject({intervalDays:1,due:false,successfulRetrievals:0});
 });
 it('does not move the review date for early correct repetitions',()=>{
  expect(model([q('a')],[a('a','1',0),a('a','2',0.5)],1)).toMatchObject({nextReviewAt:start+day,successfulRetrievals:1,due:true});
 });
 it('counts only one successful retrieval per family and session',()=>{
  expect(model([q('a'),q('b')],[a('a','1',0),a('b','1',0.1)],2)).toMatchObject({successfulRetrievals:1,independentUnits:2,intervalDays:1,variedAcrossSessions:false});
 });
 it('caps repeated questions and redundant variants at three days',()=>{
  const qs=[q('a',{redundancyGroup:'g',operation:'reconocimiento'}),q('b',{redundancyGroup:'g',operation:'aplicacion'})];
  expect(model(qs,[a('a','1',0),a('b','2',1),a('a','3',4),a('b','4',7)],10)).toMatchObject({intervalDays:3,independentUnits:1,variedAcrossSessions:false,due:true});
 });
 it('reaches seven, fourteen and thirty days only after spaced independent evidence',()=>{
  const qs=[q('a',{operation:'reconocimiento'}),q('b',{operation:'aplicacion'})],events=[a('a','1',0),a('b','2',1),a('a','3',4),a('b','4',11),a('a','5',25)];
  expect(model(qs,events.slice(0,3),4)?.intervalDays).toBe(7);
  expect(model(qs,events.slice(0,4),11)?.intervalDays).toBe(14);
  expect(model(qs,events,25)).toMatchObject({intervalDays:30,nextReviewAt:start+55*day,variedAcrossSessions:true});
 });
 it('caps different items without varied cognitive evidence at seven days',()=>{
  const events=[a('a','1',0),a('b','2',1),a('a','3',4),a('b','4',11)];
  expect(model([q('a'),q('b')],events,11)).toMatchObject({intervalDays:7,variedAcrossSessions:false});
 });
 it('resets the ladder on relapse and does not erase an unresolved error with another item',()=>{
  const events=[a('a','1',0),a('b','2',1),a('a','3',4),a('a','4',11,false),a('b','5',12)];
  expect(model([q('a'),q('b')],events,12)).toMatchObject({intervalDays:1,successfulRetrievals:0,unresolvedErrors:1});
  expect(model([q('a'),q('b')],[...events,a('a','6',13)],13)).toMatchObject({intervalDays:1,successfulRetrievals:1,unresolvedErrors:0});
 });
 it('ignores future, invalid, excluded and unobserved evidence',()=>{
  const qs=[q('a'),q('b',{reserved:true}),q('c',{assessment:true})];
  expect(model(qs,[a('a','1',2),a('a','',0),a('b','2',0),a('c','3',0)],1)).toBeUndefined();
 });
 it('resolves conflicting duplicate observations conservatively regardless of order',()=>{
  const qs=[q('a')],events=[a('a','1',0),a('a','1',0,false)];
  expect(model(qs,events,1)).toEqual(model(qs,[...events].reverse(),1));
  expect(model(qs,events,1)).toMatchObject({lastOutcome:'incorrect',successfulRetrievals:0});
 });
});
